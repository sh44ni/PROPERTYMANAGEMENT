import { createHash, createHmac, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { jwtVerify, SignJWT } from 'jose';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { database } from './db';
import { bodyObject, fail, requireSameOrigin } from './http';
import { escapeHtml } from '@/lib/pdf/htmlEscape';

const accessSeconds = 15 * 60;
const refreshSeconds = 7 * 24 * 60 * 60;
const issuer = 'telal-serverless';
const emailInput = z.string().trim().toLowerCase().max(254);
const passwordInput = z.string().max(255);
const credentials = z.object({ email: emailInput, password: passwordInput });
const fakePassword = '$2b$12$15YJnAS56yN8dO4D7zWtOfI7hYRmdKhFTBlzi2IGQKPFW4C6W1fOW';
type TokenType = 'access' | 'refresh' | 'reset';

interface UserRow {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  created_at: Date | null;
  password_hash: string;
}

const userFields = 'id, name, email, is_active, created_at, password_hash';

export function serverlessEnabled() {
  return process.env.TELAL_RUNTIME === 'serverless' || Boolean(process.env.VERCEL);
}

function secret() {
  const value = process.env.TELAL_AUTH_SECRET;
  if (!value || value.length < 32) throw new Error('TELAL_AUTH_SECRET must have at least 32 characters');
  return Buffer.from(value);
}

function fingerprint(user: UserRow) {
  return createHash('sha256').update(user.password_hash).digest('hex');
}

function publicUser(user: UserRow) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isActive: user.is_active,
    createdAt: user.created_at?.toISOString() ?? '',
  };
}

function token(user: UserRow, kind: TokenType, seconds: number) {
  return new SignJWT({ kind, fp: fingerprint(user) })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(issuer)
    .setSubject(String(user.id))
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
    .sign(secret());
}

async function userForToken(raw: string | undefined | null, kind: TokenType) {
  if (!raw) return null;
  const key = secret();
  const payload = await jwtVerify(raw, key, { algorithms: ['HS256'], issuer })
    .then(({ payload }) => payload).catch(() => null);
  if (!payload || payload.kind !== kind || !payload.sub || !/^[1-9]\d{0,9}$/.test(payload.sub)
      || Number(payload.sub) > 2_147_483_647) return null;

  const { rows } = await database().query<UserRow>(
    'SELECT ' + userFields + ' FROM users WHERE id = $1 AND is_active',
    [Number(payload.sub)],
  );
  const user = rows[0];
  return user && payload.fp === fingerprint(user) ? user : null;
}

export async function getServerlessUser(raw: string | undefined | null) {
  const user = await userForToken(raw, 'access');
  return user ? publicUser(user) : null;
}

function cookieSettings() {
  return { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };
}

async function setCookies(response: NextResponse, user: UserRow) {
  const [access, refresh] = await Promise.all([
    token(user, 'access', accessSeconds),
    token(user, 'refresh', refreshSeconds),
  ]);
  response.cookies.set('access_token', access, { ...cookieSettings(), maxAge: accessSeconds });
  response.cookies.set('refresh_token', refresh, { ...cookieSettings(), maxAge: refreshSeconds });
  return response;
}

export function logoutV1() {
  const response = NextResponse.json({ ok: true });
  for (const cookie of ['access_token', 'refresh_token', 'telal_session', 'telal_is_demo']) {
    response.cookies.set(cookie, '', { ...cookieSettings(), maxAge: 0 });
  }
  return response;
}

async function throttle(request: NextRequest, action: string) {
  const ip = process.env.VERCEL ? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() : 'local';
  const key = createHmac('sha256', secret()).update(action + ':' + (ip ?? 'unknown')).digest('hex');
  const { rows } = await database().query<{ attempts: number }>(
    `INSERT INTO auth_rate_limits (bucket, window_start, attempts) VALUES ($1, statement_timestamp(), 1)
     ON CONFLICT (bucket) DO UPDATE SET
         attempts = CASE WHEN auth_rate_limits.window_start < statement_timestamp() - interval '60 seconds'
                         THEN 1 ELSE least(auth_rate_limits.attempts + 1, 11) END,
         window_start = CASE WHEN auth_rate_limits.window_start < statement_timestamp() - interval '60 seconds'
                             THEN statement_timestamp() ELSE auth_rate_limits.window_start END
     RETURNING attempts`, [key],
  );
  if (rows[0].attempts > 10) fail(429, 'Too many requests. Please try again later.');
}

async function userByEmail(email: string) {
  const { rows } = await database().query<UserRow>(
    'SELECT ' + userFields + ' FROM users WHERE lower(email) = $1 ORDER BY id LIMIT 1',
    [email],
  );
  return rows[0];
}

function validate<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) fail(422, 'Invalid request fields');
  return result.data;
}

export async function loginV1(request: NextRequest) {
  requireSameOrigin(request);
  await throttle(request, 'login');
  const body = validate(credentials, await bodyObject(request));
  const user = await userByEmail(body.email);
  const matches = await bcrypt.compare(body.password, user?.password_hash ?? fakePassword);
  if (!user || !matches) fail(401, 'Invalid email or password');
  if (!user.is_active) fail(401, 'Account disabled');
  return setCookies(NextResponse.json({ user: publicUser(user) }), user);
}

async function changePassword(user: UserRow, password: string) {
  if (password.length < 8 || bcrypt.truncates(password)) {
    fail(400, 'Password must be at least 8 characters and at most 72 UTF-8 bytes');
  }
  const hash = await bcrypt.hash(password, 12);
  const result = await database().query(
    'UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2 AND password_hash = $3 AND is_active',
    [hash, user.id, user.password_hash],
  );
  if (!result.rowCount) fail(400, 'This password change has expired');
  return setCookies(NextResponse.json({ ok: true }), { ...user, password_hash: hash });
}

export async function authRoute(request: NextRequest, action: string) {
  if (action === 'me' && request.method === 'GET') {
    const user = await getServerlessUser(request.cookies.get('access_token')?.value);
    if (!user) fail(401, 'Not authenticated');
    return NextResponse.json(user);
  }
  if (request.method !== 'POST') return null;
  requireSameOrigin(request);
  switch (action) {
    case 'login':
      return loginV1(request);
    case 'logout':
      return logoutV1();
    case 'refresh': {
      const user = await userForToken(request.cookies.get('refresh_token')?.value, 'refresh');
      if (!user) fail(401, 'Invalid refresh token');
      return setCookies(NextResponse.json({ ok: true }), user);
    }
    case 'forgot-password': {
      await throttle(request, action);
      const { email } = validate(z.object({ email: emailInput }), await bodyObject(request));
      const user = await userByEmail(email);
      if (user?.is_active && process.env.RESEND_API_KEY && process.env.TELAL_ORIGIN) {
        const url = new URL('/reset-password', process.env.TELAL_ORIGIN);
        url.searchParams.set('token', await token(user, 'reset', accessSeconds));
        try {
          const { Resend } = await import('resend');
          await new Resend(process.env.RESEND_API_KEY).emails.send({
            from: process.env.FROM_EMAIL ?? 'Telal Al-Bidaya <no-reply@telalalbidaya.cloud>',
            to: [user.email],
            subject: 'Reset your Telal Property Management password',
            html: '<p>Hello ' + escapeHtml(user.name) + ',</p><p>This link expires in 15 minutes:</p>'
              + '<p><a href="' + escapeHtml(url.href) + '">Reset Password</a></p>',
          });
        } catch {
          console.error('Password reset email delivery failed');
        }
      }
      return NextResponse.json({ ok: true });
    }
    case 'reset-password': {
      await throttle(request, action);
      const body = validate(z.object({
        token: z.string().max(2048),
        password: passwordInput,
        confirmPassword: passwordInput,
      }), await bodyObject(request));
      if (body.password !== body.confirmPassword) fail(400, 'Passwords do not match');
      const user = await userForToken(body.token, 'reset');
      if (!user) fail(400, 'Invalid or expired reset token');
      await changePassword(user, body.password);
      return NextResponse.json({ ok: true });
    }
    case 'change-password': {
      const user = await userForToken(request.cookies.get('access_token')?.value, 'access');
      if (!user) fail(401, 'Not authenticated');
      const body = validate(z.object({
        old_password: passwordInput,
        new_password: passwordInput,
      }), await bodyObject(request));
      if (!await bcrypt.compare(body.old_password, user.password_hash)) fail(400, 'Invalid old password');
      return changePassword(user, body.new_password);
    }
    default:
      return null;
  }
}
