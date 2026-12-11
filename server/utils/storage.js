import crypto from 'node:crypto';
import { uploadBufferToGridFS } from './gridfs.js';

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  );
}

async function uploadBufferToCloudinary({ buffer, filename, contentType, folder = 'civicfix' }) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const timestamp = Math.floor(Date.now() / 1000);
  const resourceType = contentType?.startsWith('video/')
    ? 'video'
    : contentType === 'application/pdf'
      ? 'raw'
      : 'image';

  const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

  const form = new FormData();
  form.append('file', new Blob([buffer], { type: contentType }), filename);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`,
    { method: 'POST', body: form },
  );

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.secure_url) {
    throw new Error(payload?.error?.message || 'Cloudinary upload failed.');
  }

  return {
    storage_provider: 'cloudinary',
    storage_bucket: folder,
    storage_path: payload.secure_url,
    url: payload.secure_url,
    public_id: payload.public_id || null,
  };
}

/**
 * Persists uploaded complaint media to Cloudinary (if configured) or MongoDB GridFS.
 * Always returns a permanent persisted URL/path and never temporary browser object URLs.
 */
export async function persistComplaintMediaFile({ buffer, filename, contentType, bucket, metadata = {} }) {
  if (isCloudinaryConfigured()) {
    try {
      return await uploadBufferToCloudinary({
        buffer,
        filename,
        contentType,
        folder: `civicfix/${bucket}`,
      });
    } catch (err) {
      console.warn('[Storage] Cloudinary upload failed, falling back to MongoDB GridFS:', err.message);
    }
  }

  const stored = await uploadBufferToGridFS({
    buffer,
    filename,
    contentType,
    metadata: { ...metadata, bucket },
  });

  return {
    storage_provider: 'gridfs',
    storage_bucket: bucket,
    storage_path: stored.fileId,
    url: `/api/media/${stored.fileId}`,
    public_id: stored.fileId,
  };
}
