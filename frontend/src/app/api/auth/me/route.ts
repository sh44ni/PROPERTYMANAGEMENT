import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { fetchAuthenticatedUser } from '@/lib/apiAuth';

export async function GET() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get('access_token')?.value;

  const user = await fetchAuthenticatedUser(accessToken);
  if (!user) {
    return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
  }

  return NextResponse.json(user);
}
