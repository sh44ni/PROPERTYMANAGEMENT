import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

interface Config {
  bucket: string;
  client: S3Client;
}

let config: Config | undefined;

export function storage() {
  if (config) return config;
  const endpoint = process.env.R2_ENDPOINT;
  const bucket = process.env.R2_BUCKET;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) throw new Error('R2 storage is not configured');
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.r2.cloudflarestorage.com') || url.pathname !== '/') {
    throw new Error('R2_ENDPOINT must be the account-level HTTPS S3 endpoint');
  }
  config = {
    bucket,
    client: new S3Client({
      endpoint,
      region: 'auto',
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey },
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      maxAttempts: 3,
    }),
  };
  return config;
}

export async function headObject(key: string) {
  const { bucket, client } = storage();
  try {
    return await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
  } catch (error) {
    if (typeof error === 'object' && error && '$metadata' in error
       && (error.$metadata as { httpStatusCode?: number }).httpStatusCode === 404) return null;
    throw error;
  }
}

export async function signRead(key: string, downloadFilename?: string) {
  const { bucket, client } = storage();
  const disposition = downloadFilename ? 'attachment; filename="' + downloadFilename.replace(/[^a-zA-Z0-9_.-]/g, '-') + '"' : undefined;
  return getSignedUrl(client, new GetObjectCommand({
    Bucket: bucket, Key: key, ResponseContentDisposition: disposition,
  }), { expiresIn: 120 });
}

export async function readObject(key: string, maxBytes: number) {
  const { bucket, client } = storage();
  const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!response.Body) throw new Error('File is empty');
  if (!response.ContentLength || response.ContentLength > maxBytes) {
    (response.Body as { destroy?: () => void }).destroy?.();
    throw new Error('File exceeds the supported size');
  }
  return Buffer.from(await response.Body.transformToByteArray());
}

export async function writePdf(key: string, bytes: Buffer, filename: string, sha256: string) {
  const { bucket, client } = storage();
  try {
    await client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: bytes,
      ContentType: 'application/pdf',
      ContentDisposition: 'inline; filename="' + filename + '"',
      CacheControl: 'private, no-store',
      Metadata: { sha256 },
      IfNoneMatch: '*',
    }));
  } catch (error) {
    if (typeof error !== 'object' || !error || !('$metadata' in error)
       || (error.$metadata as { httpStatusCode?: number }).httpStatusCode !== 412) throw error;
  }
}
