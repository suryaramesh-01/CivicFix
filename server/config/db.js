import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';

let memoryServer = null;

export async function connectDatabase() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/civicfix';
  const allowFallback = process.env.USE_MEMORY_MONGO_FALLBACK !== 'false';

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    console.log(`[MongoDB] Connected to ${uri}`);
    return { mode: 'external', uri };
  } catch (err) {
    if (!allowFallback) {
      throw err;
    }

    console.warn(`[MongoDB] Could not connect to ${uri}. Starting local embedded MongoDB (mongod)...`);
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbDir = process.env.MONGO_DATA_DIR
      ? path.resolve(process.env.MONGO_DATA_DIR)
      : path.resolve(process.cwd(), '.mongo-data');
    fs.mkdirSync(dbDir, { recursive: true });

    try {
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbName: 'civicfix',
          dbPath: dbDir,
          storageEngine: 'wiredTiger',
        },
      });
    } catch {
      memoryServer = await MongoMemoryServer.create({
        instance: { dbName: 'civicfix' },
      });
    }

    const memUri = memoryServer.getUri('civicfix');
    await mongoose.connect(memUri);
    console.log(`[MongoDB] Connected to embedded mongod at ${memUri}`);
    return { mode: 'embedded', uri: memUri };
  }
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
