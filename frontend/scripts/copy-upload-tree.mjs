import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, readdir } from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const flags = new Set(process.argv.slice(2).filter((value) => value.startsWith('--')));
const [snapshot, backendRoot, frontendRoot] = process.argv.slice(2).filter((value) => !value.startsWith('--'));
if (!snapshot || !backendRoot || !frontendRoot || [...flags].some((flag) => !['--copy', '--replace-changed'].includes(flag))) {
  console.error('Usage: node scripts/copy-upload-tree.mjs <sqlite snapshot> <backend uploads> <frontend uploads> [--copy] [--replace-changed]');
  process.exit(2);
}

const mediaTypes = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
  heic: 'image/heic', heif: 'image/heif', pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

async function checksum(stream) {
  const hash = createHash('sha256');
  for await (const bytes of stream) hash.update(bytes);
  return hash.digest('hex');
}

async function collect(root, subfolder = '', result = new Map()) {
  const entries = await readdir(path.join(root, subfolder), { withFileTypes: true });
  for (const entry of entries) {
    const relative = [subfolder, entry.name].filter(Boolean).join('/');
    const source = path.join(root, relative);
    if (entry.isDirectory()) await collect(root, relative, result);
    else if (entry.isFile()) {
      const size = (await lstat(source)).size;
      result.set(relative, { source, size, digest: await checksum(createReadStream(source)) });
    } else {
      console.error('Unsupported filesystem entry at ' + relative);
      process.exitCode = 1;
    }
  }
  return result;
}

function resolveLegacyKey(value) {
  let relative = value.replace(/\\/g, '/').trim().replace(/^\/+/, '');
  const legacyAddress = /^https?:\/\/(?:v2\.)?telalalbidaya\.cloud\/(?:uploads\/|api\/v1\/storage\/)([^?#]+)/i.exec(relative);
  if (legacyAddress) {
    try { relative = decodeURIComponent(legacyAddress[1]); } catch { relative = legacyAddress[1]; }
  }
  if (relative.startsWith('api/v1/storage/')) relative = relative.slice('api/v1/storage/'.length);
  const marker = relative.indexOf('/uploads/');
  if (marker !== -1) relative = relative.slice(marker + '/uploads/'.length);
  if (relative.startsWith('uploads/')) relative = relative.slice('uploads/'.length);
  if (!relative || relative.length > 850 || /[\u0000-\u001f:]/.test(relative)
    || relative.startsWith('data:') || relative.split('/').some((segment) => !segment || segment === '.' || segment === '..')) return null;
  return relative;
}

const referenceColumns = {
  documents: ['file_path'], project_documents: ['file_path'], sale_contract_attachments: ['file_path'],
  customers: ['id_front_1', 'id_back_1', 'id_front_2', 'id_back_2'],
  owners: ['id_front_1', 'id_back_1', 'id_front_2', 'id_back_2'],
  projects: ['cover_image'], properties: ['images'],
  project_progress_updates: ['images'], transactions: ['receipt_image'],
};

const backend = await collect(backendRoot);
const frontend = await collect(frontendRoot);
const manifest = new Map([...backend].map(([relative, info]) => ['files/' + relative, info]));
const conflicts = [];
for (const [relative, info] of frontend) {
  const key = 'files/' + relative;
  const canonical = backend.get(relative);
  if (canonical && canonical.digest !== info.digest) {
    manifest.set('legacy-frontend/' + relative, info);
    conflicts.push(relative);
  } else if (!canonical) {
    manifest.set(key, info);
  }
}
const sqlite = new DatabaseSync(snapshot, { readOnly: true });
const missing = [];
const unresolved = [];
let externalReferences = 0;
for (const [table, fields] of Object.entries(referenceColumns)) {
  for (const row of sqlite.prepare('SELECT id,' + fields.join(',') + ' FROM ' + table).iterate()) {
    for (const field of fields) {
      let values = [row[field]];
      if (field === 'images' && typeof row[field] === 'string') {
        try {
          const parsed = JSON.parse(row[field]);
          if (Array.isArray(parsed)) values = parsed;
        } catch {}
      }
      for (const value of values) {
        if (typeof value !== 'string' || !value.trim()) continue;
        const key = resolveLegacyKey(value);
        if (!key) {
          if (/^(?:https?:|data:)/i.test(value) && !/\/uploads\//i.test(value)) externalReferences++;
          else unresolved.push({ table, id: row.id, field });
        } else if (!manifest.has('files/' + key)) {
          missing.push({ table, id: row.id, field });
        }
      }
    }
  }
}
sqlite.close();
console.log(JSON.stringify({
  backendFiles: backend.size, frontendFiles: frontend.size, objects: manifest.size,
  conflicts, missing, unresolved, externalReferences,
}, null, 2));
if (missing.length || unresolved.length || process.exitCode) {
  console.error('Resolve missing or unrecognized references before copying files.');
  process.exit(1);
}

if (flags.has('--copy')) {
  const { R2_ENDPOINT: endpoint, R2_BUCKET: bucket, R2_ACCESS_KEY_ID: accessKeyId, R2_SECRET_ACCESS_KEY: secretAccessKey } = process.env;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) throw new Error('R2 environment variables are required');
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.r2.cloudflarestorage.com') || url.pathname !== '/') {
    throw new Error('R2_ENDPOINT must be the account-level HTTPS S3 endpoint');
  }
  const s3 = new S3Client({
    endpoint, region: 'auto', forcePathStyle: true, credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
  });
  let copied = 0;
  let verified = 0;
  for (const [key, item] of manifest) {
    const target = { Bucket: bucket, Key: key };
    const head = await s3.send(new HeadObjectCommand(target)).catch((error) => {
      if (error.$metadata?.httpStatusCode === 404) return null;
      throw error;
    });
    const current = head ? await s3.send(new GetObjectCommand({ ...target, IfMatch: head.ETag })) : null;
    if (current && current.ContentLength === item.size && await checksum(current.Body) === item.digest) {
      verified++;
      continue;
    }
    current?.Body?.destroy();
    if (head && !flags.has('--replace-changed')) throw new Error('Existing object differs: ' + key);
    const extension = path.extname(key).slice(1).toLowerCase();
    const contentType = Object.hasOwn(mediaTypes, extension) ? mediaTypes[extension] : 'application/octet-stream';
    const safeName = path.basename(key).replace(/[^a-z0-9._-]/gi, '_').slice(-160) || 'file';
    const inline = contentType.startsWith('image/') || contentType === 'application/pdf';
    await s3.send(new PutObjectCommand({
      ...target, Body: createReadStream(item.source), ContentLength: item.size,
      ContentType: contentType, ContentDisposition: (inline ? 'inline' : 'attachment') + '; filename="' + safeName + '"',
      CacheControl: 'private, no-store', Metadata: { sha256: item.digest },
      ...(head ? { IfMatch: head.ETag } : { IfNoneMatch: '*' }),
    }));
    const saved = await s3.send(new GetObjectCommand(target));
    if (saved.ContentLength !== item.size || await checksum(saved.Body) !== item.digest) {
      saved.Body?.destroy();
      throw new Error('Copied object did not verify: ' + key);
    }
    copied++;
  }
  console.log(JSON.stringify({ copied, alreadyVerified: verified, total: manifest.size }));
}
