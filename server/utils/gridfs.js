import mongoose from 'mongoose';
import { Readable } from 'node:stream';

function getBucket() {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('MongoDB connection is not ready.');
  }
  return new mongoose.mongo.GridFSBucket(db, { bucketName: 'civicfix_files' });
}

export function uploadBufferToGridFS({ buffer, filename, contentType, metadata = {} }) {
  return new Promise((resolve, reject) => {
    const bucket = getBucket();
    const uploadStream = bucket.openUploadStream(filename, {
      contentType,
      metadata,
    });

    Readable.from(buffer)
      .pipe(uploadStream)
      .on('error', reject)
      .on('finish', () => {
        resolve({
          fileId: uploadStream.id.toString(),
          filename: uploadStream.filename,
        });
      });
  });
}

export async function findGridFSFile(fileId) {
  const bucket = getBucket();
  const objectId = new mongoose.Types.ObjectId(fileId);
  const files = await bucket.find({ _id: objectId }).toArray();
  return files[0] || null;
}

export function openGridFSDownloadStream(fileId) {
  const bucket = getBucket();
  const objectId = new mongoose.Types.ObjectId(fileId);
  return bucket.openDownloadStream(objectId);
}
