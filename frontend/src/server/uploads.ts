import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { database, inTransaction } from './db';
import { bodyObject, data, fail, intId, noContent } from './http';
import {
  addFilter, addSearch, find, insert, listPayload, number, remove, rows, textValue, toClient, whereSql,
} from './records';
import type { Filters, Row } from './records';
import { singleContract } from './finance';
import { headObject, storage } from './storage';

const maximumSize = 25 * 1024 * 1024;
const assetTypes: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
  heic: 'image/heic', heif: 'image/heif', pdf: 'application/pdf',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv', txt: 'text/plain',
};

function ext(name: string) {
  return (name.match(/\.([a-z0-9]+)$/i)?.[1] ?? '').toLowerCase();
}

function contentType(name: string) {
  const extension = ext(name);
  return Object.hasOwn(assetTypes, extension) ? assetTypes[extension] : 'application/octet-stream';
}

function filename(value: string) {
  const extension = ext(value);
  const basename = value.slice(0, value.length - extension.length - 1).replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '').slice(0, 100) || 'file';
  return extension ? basename + '.' + extension : 'file';
}

function disposition(name: string, download: boolean) {
  const inline = /^(?:image\/|application\/pdf$)/.test(contentType(name));
  return (download || !inline ? 'attachment' : 'inline') + '; filename="' + filename(name) + '"';
}

export function fileKey(path: string) {
  let relative = path.replace(/\\/g, '/').trim().replace(/^\/+/, '');
  const legacyAddress = /^https?:\/\/(?:v2\.)?telalalbidaya\.cloud\/(?:uploads\/|api\/v1\/storage\/)([^?#]+)/i.exec(relative);
  if (legacyAddress) {
    try { relative = decodeURIComponent(legacyAddress[1]); } catch { relative = legacyAddress[1]; }
  }
  if (relative.startsWith('api/v1/storage/')) relative = relative.slice('api/v1/storage/'.length);
  const upload = relative.indexOf('/uploads/');
  if (upload !== -1) relative = relative.slice(upload + '/uploads/'.length);
  if (relative.startsWith('uploads/')) relative = relative.slice('uploads/'.length);
  if (!relative || relative.length > 850 || /[\u0000-\u001f:]/.test(relative)
    || relative.split('/').some((segment) => !segment || segment === '.' || segment === '..')) {
    fail(404, 'File not found');
  }
  return 'files/' + relative;
}

async function redirectFile(path: string, download = false, originalName?: string) {
  const key = fileKey(path);
  const deleted = await rows('SELECT 1 FROM deleted_storage_objects WHERE object_key=$1', [key]);
  if (deleted.length || !await headObject(key)) fail(404, 'File not found');
  const { client, bucket } = storage();
  const name = originalName && ext(originalName) ? originalName : key.split('/').pop() ?? 'file';
  const url = await getSignedUrl(client, new GetObjectCommand({
    Bucket: bucket,
    Key: key,
    ResponseContentDisposition: disposition(name, download),
    ResponseContentType: contentType(name),
    ResponseCacheControl: 'private, no-store',
  }), { expiresIn: 120 });
  return new NextResponse(null, { status: 307, headers: { Location: url, 'Cache-Control': 'private, no-store' } });
}

async function uploadLocation(target: string, fields: Row) {
  if (target === '/storage/upload') {
    const entity = textValue(fields.entity || 'general');
    const id = textValue(fields.entityId);
    if (!/^[A-Za-z0-9_-]{1,48}$/.test(entity) || id && !/^\d{1,10}$/.test(id)) {
      fail(400, 'Invalid upload destination');
    }
    return entity + (id ? '/' + id : '');
  }
  if (target === '/documents') {
    const id = textValue(fields.projectId);
    if (!id) return 'documents';
    await find('projects', intId(id));
    return 'projects/' + id;
  }
  const project = /^\/projects\/([1-9]\d*)\/documents$/.exec(target);
  if (project) {
    await find('projects', intId(project[1]));
    return 'projects/' + project[1];
  }
  const contract = /^\/contracts\/sale\/([1-9]\d*)\/attachments$/.exec(target);
  if (contract) {
    await find('sale_contracts', intId(contract[1]));
    return 'contracts/' + contract[1];
  }
  return fail(400, 'Invalid upload destination');
}

async function createUploadIntent(body: Row, userId: number) {
  const requestedName = textValue(body.filename);
  if (!Object.hasOwn(assetTypes, ext(requestedName))) fail(415, 'Unsupported file type');
  const requestedSize = number(body.size);
  if (!Number.isInteger(requestedSize) || requestedSize < 1 || requestedSize > maximumSize) {
    fail(413, 'File must be between 1 byte and 25 MB');
  }
  const fields = body.fields && typeof body.fields === 'object' && !Array.isArray(body.fields) ? body.fields as Row : {};
  for (const value of Object.values(fields)) {
    if (typeof value !== 'string' || value.length > 300) fail(422, 'Invalid upload fields');
  }
  const target = textValue(body.target);
  const dir = await uploadLocation(target, fields);
  const id = randomUUID();
  const name = filename(requestedName);
  const key = 'files/' + dir + '/' + id + '_' + name;
  const type = contentType(name);
  await database().query(
    'INSERT INTO storage_uploads(id,user_id,object_key,filename,content_type,expected_size,upload_target,fields,expires_at)'
      + ' VALUES($1,$2,$3,$4,$5,$6,$7,$8,now()+interval \'15 minutes\')',
    [id, userId, key, name, type, requestedSize, target, JSON.stringify(fields)],
  );

  const { bucket, client } = storage();
  const uploadUrl = await getSignedUrl(client, new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: type,
    ContentDisposition: disposition(name, false),
    IfNoneMatch: '*',
  }), { expiresIn: 120, signableHeaders: new Set(['content-type', 'content-disposition', 'if-none-match']) });
  return { id, uploadUrl, headers: {
    'Content-Type': type, 'Content-Disposition': disposition(name, false), 'If-None-Match': '*',
  } };
}

async function completeUpload(id: string, userId: number, status = 201) {
  if (!/^[0-9a-f-]{36}$/.test(id)) fail(422, 'Invalid upload ID');
  return data(await inTransaction(async (db) => {
    const [upload] = await rows('SELECT * FROM storage_uploads WHERE id=$1 AND user_id=$2 AND expires_at > now() FOR UPDATE', [id, userId], db);
    if (!upload) fail(404, 'Upload not found or expired');
    if (upload.completed_response) return upload.completed_response;
    const key = textValue(upload.object_key);
    const head = await headObject(key);
    if (!head) fail(409, 'Upload has not reached storage');
    if (head.ContentLength !== upload.expected_size || head.ContentType !== upload.content_type) {
      const { client, bucket } = storage();
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      fail(422, 'Uploaded file metadata does not match');
    }
    const path = key.slice('files/'.length);
    const target = textValue(upload.upload_target);
    const fields = upload.fields as Row;
    const contract = /^\/contracts\/sale\/([1-9]\d*)\/attachments$/.exec(target);
    const projectRoute = /^\/projects\/([1-9]\d*)\/documents$/.exec(target);
    let output;
    if (target === '/storage/upload') {
      output = { path, url: '/api/v1/storage/' + path, filename: upload.filename, size: upload.expected_size };
    } else if (contract) {
      const contractId = intId(contract[1]);
      await find('sale_contracts', contractId, db, true);
      await insert('sale_contract_attachments', {
        name: upload.filename, file_path: '/api/v1/storage/' + path,
        file_size: upload.expected_size, mime_type: upload.content_type,
        sale_contract_id: contractId, created_at: new Date(),
      }, db);
      output = await singleContract('sale', contractId, db);
    } else {
      const projectId = projectRoute?.[1] || textValue(fields.projectId);
      const project = projectId ? await find('projects', intId(projectId), db, true) : null;
      const stored = {
        name: upload.filename, file_path: path, file_size: upload.expected_size, mime_type: upload.content_type,
        doc_type: fields.docType || 'General Document', project_id: project?.id ?? null,
      };
      const doc = await insert('documents', {
        ...stored, category: project ? 'Project Documents' : fields.category || 'General',
        project_name: project?.name ?? null, uploaded_by: userId,
      }, db);
      const projectDoc = project ? await insert('project_documents', stored, db) : null;
      output = docOutput(projectRoute && projectDoc ? projectDoc : doc);
    }
    await db.query('UPDATE storage_uploads SET completed_response=$1 WHERE id=$2', [JSON.stringify(output), id]);
    return output;
  }), status);
}

export async function legacyUpload(request: NextRequest, target: string, userId: number, status = 201) {
  const form = await request.formData().catch(() => null);
  if (!form) fail(400, 'Invalid multipart request');
  const file = form.get('file');
  if (!(file instanceof File)) fail(422, 'A file is required');
  const fields = Object.fromEntries([...form].filter(([, value]) => typeof value === 'string'));
  const intent = await createUploadIntent({ target, filename: file.name, size: file.size, fields }, userId);
  const saved = await fetch(intent.uploadUrl, {
    method: 'PUT', headers: intent.headers, body: file, redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (!saved.ok) fail(502, 'Could not store the file');
  return completeUpload(intent.id, userId, status);
}

function docOutput(row: Row) {
  return toClient({ ...row, created_at: row.created_at || '' });
}

async function deleteDocument(id: number, projectId?: number) {
  const key = await inTransaction(async (db) => {
    const table = projectId === undefined ? 'documents' : 'project_documents';
    const row = await find(table, id, db, true);
    if (projectId !== undefined && row.project_id !== projectId) fail(404, 'Document not found');
    const key = fileKey(textValue(row.file_path));
    await db.query('INSERT INTO deleted_storage_objects(object_key) VALUES($1) ON CONFLICT DO NOTHING', [key]);
    await db.query('DELETE FROM ' + (table === 'documents' ? 'project_documents' : 'documents') + ' WHERE file_path=$1', [row.file_path]);
    await remove(table, id, db);
    return key;
  });
  try {
    const { client, bucket } = storage();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    await database().query('UPDATE deleted_storage_objects SET deleted_at=now() WHERE object_key=$1', [key]);
  } catch {
    console.error('Document object deletion is pending');
  }
  return noContent();
}

export async function documentsRoute(request: NextRequest, args: string[], projectId?: number) {
  const [rawId, action, extra] = args;
  if (extra) return null;
  if (request.method === 'GET') {
    if (!rawId) {
      const query = request.nextUrl.searchParams;
      if (projectId !== undefined) {
        await find('projects', projectId);
        return data((await rows('SELECT * FROM project_documents WHERE project_id=$1 ORDER BY created_at DESC NULLS LAST, id DESC', [projectId])).map(docOutput));
      }
      const filters: Filters = { where: [], values: [] };
      addSearch(filters, ['name', 'project_name', 'doc_type'], query);
      if (query.get('category')) addFilter(filters, 'category=?', query.get('category'));
      if (query.get('projectId')) addFilter(filters, 'project_id=?', intId(query.get('projectId')));
      const result = await rows('SELECT * FROM documents' + whereSql(filters) + ' ORDER BY created_at DESC NULLS LAST, id DESC', filters.values);
      return NextResponse.json(listPayload(result.map(docOutput), query, { always: true }));
    }
    if (projectId === undefined && rawId === 'projects-summary' && !action) {
      const projects = await rows('SELECT p.id AS project_id, p.name AS project_name, ('
        + ' (SELECT count(*) FROM documents d WHERE d.project_id = p.id) +'
        + ' (SELECT count(*) FROM project_documents d WHERE d.project_id = p.id))::int AS doc_count'
        + ' FROM projects p ORDER BY p.id');
      return data(projects.map(toClient));
    }
    if (action === 'download' || action === 'view' && projectId === undefined) {
      const row = await find(projectId === undefined ? 'documents' : 'project_documents', intId(rawId));
      if (projectId !== undefined && row.project_id !== projectId) fail(404, 'Document not found');
      return redirectFile(textValue(row.file_path), action === 'download', textValue(row.name));
    }
  }
  if (rawId && !action && request.method === 'DELETE') return deleteDocument(intId(rawId), projectId);
  return null;
}

export async function storageRoute(request: NextRequest, args: string[], userId: number) {
  if (request.method === 'POST') {
    if (args.length === 1 && args[0] === 'sign-upload') return data(await createUploadIntent(await bodyObject(request), userId));
    if (args.length === 1 && args[0] === 'upload') return legacyUpload(request, '/storage/upload', userId, 200);
    if (args.length === 2 && args[0] === 'complete-upload') return completeUpload(args[1], userId);
  }
  if ((request.method === 'GET' || request.method === 'HEAD') && args.length) {
    if (args.length === 1 && args[0] === 'info') {
      const [result] = await rows('SELECT ' + ['properties', 'projects', 'customers', 'owners', 'rentals', 'rental_contracts',
        'sale_contracts', 'documents', 'transactions'].map((table) => '(SELECT count(*)::int FROM ' + table + ') AS ' + table).join(', '));
      return NextResponse.json({
        ...toClient(result), contracts: number(result.rental_contracts) + number(result.sale_contracts),
        engine: 'Next.js + PostgreSQL + Cloudflare R2', version: '2.4.0',
      });
    }
    return redirectFile(args.join('/'));
  }
  return null;
}
