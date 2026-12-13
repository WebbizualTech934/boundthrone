import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

export interface StoredFile {
  key: string;
  url: string;
}

export interface StorageProvider {
  saveFile(buffer: Buffer, filename: string, contentType: string): Promise<StoredFile>;
  deleteFile(key: string): Promise<void>;
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
}

class LocalStorageProvider implements StorageProvider {
  private baseDir: string;

  constructor() {
    const dir = process.env.LOCAL_UPLOAD_DIR || ".data/uploads";
    this.baseDir = path.isAbsolute(dir)
      ? dir
      : path.join(/*turbopackIgnore: true*/ process.cwd(), dir);
  }

  async saveFile(buffer: Buffer, filename: string): Promise<StoredFile> {
    await fs.mkdir(this.baseDir, { recursive: true });
    const prefix = crypto.randomBytes(6).toString("hex");
    const safeName = `${prefix}-${sanitizeFilename(filename)}`;
    const fullPath = path.join(this.baseDir, safeName);
    await fs.writeFile(fullPath, buffer);
    return {
      key: safeName,
      url: `/api/uploads/${encodeURIComponent(safeName)}`,
    };
  }

  async deleteFile(key: string): Promise<void> {
    const safeKey = path.basename(key);
    const fullPath = path.join(this.baseDir, safeKey);
    await fs.unlink(fullPath).catch(() => {});
  }
}

class S3StorageProvider implements StorageProvider {
  private client: S3Client;
  private bucket: string;
  private publicBaseUrl: string;

  constructor() {
    this.bucket = process.env.S3_BUCKET || "";
    this.publicBaseUrl = (process.env.S3_PUBLIC_BASE_URL || "").replace(/\/$/, "");
    this.client = new S3Client({
      region: process.env.S3_REGION || "us-east-1",
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: Boolean(process.env.S3_ENDPOINT),
      credentials:
        process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
          ? {
              accessKeyId: process.env.S3_ACCESS_KEY_ID,
              secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
            }
          : undefined,
    });
  }

  async saveFile(buffer: Buffer, filename: string, contentType: string): Promise<StoredFile> {
    const prefix = crypto.randomBytes(6).toString("hex");
    const key = `bound-throne/${prefix}-${sanitizeFilename(filename)}`;
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      })
    );
    const url = this.publicBaseUrl
      ? `${this.publicBaseUrl}/${key}`
      : `https://${this.bucket}.s3.amazonaws.com/${key}`;
    return { key, url };
  }

  async deleteFile(key: string): Promise<void> {
    await this.client
      .send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: key,
        })
      )
      .catch(() => {});
  }
}

let cachedProvider: StorageProvider | null = null;

export function getStorageProvider(): StorageProvider {
  if (cachedProvider) return cachedProvider;
  const driver = (process.env.STORAGE_DRIVER || "local").toLowerCase();
  if (driver === "s3" && process.env.S3_BUCKET) {
    cachedProvider = new S3StorageProvider();
  } else {
    cachedProvider = new LocalStorageProvider();
  }
  return cachedProvider;
}

export function getLocalUploadDir(): string {
  const dir = process.env.LOCAL_UPLOAD_DIR || ".data/uploads";
  return path.isAbsolute(dir)
    ? dir
    : path.join(/*turbopackIgnore: true*/ process.cwd(), dir);
}

