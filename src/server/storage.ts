import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { assetKey } from "@/content/model";
import { AppError } from "./security";

let storage: S3Client | undefined;
export type AssetKind = "cover" | "exhibit";
const mimetypes = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" } as const;
const limitBytes = 4 * 1024 * 1024;

function bucket() {
  const { STORAGE_ENDPOINT, STORAGE_BUCKET, STORAGE_ACCESS_KEY, STORAGE_SECRET_KEY } = process.env;
  if (!STORAGE_BUCKET || !STORAGE_ACCESS_KEY || !STORAGE_SECRET_KEY) throw new AppError("Object storage is unavailable until configured.", 503);
  storage ??= new S3Client({
    endpoint: STORAGE_ENDPOINT || undefined, region: process.env.STORAGE_REGION ?? "us-east-1",
    forcePathStyle: process.env.STORAGE_PATH_STYLE === "true",
    credentials: { accessKeyId: STORAGE_ACCESS_KEY, secretAccessKey: STORAGE_SECRET_KEY },
  });
  return { client: storage, Bucket: STORAGE_BUCKET };
}

export function imageFormat(bytes: Buffer) {
  if (bytes.length < 16) return null;
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && bytes.toString("ascii", 12, 16) === "IHDR") return "png";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpg";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

export async function uploadImage(request: Request, kind: AssetKind) {
  const { client, Bucket } = bucket();
  const reader = request.body?.getReader();
  if (!reader) throw new AppError("Provide an image.");
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.byteLength;
      if (total > limitBytes) throw new AppError("Image exceeds 4 MB.", 413);
      chunks.push(chunk.value);
    }
  } finally { await reader.cancel().catch(() => undefined); }
  const Body = Buffer.concat(chunks);
  const format = imageFormat(Body);
  if (!format || request.headers.get("content-type") !== mimetypes[format]) throw new AppError("Upload a valid PNG, JPEG or WebP image.", 415);
  const key = `${randomUUID()}.${format}`;
  await client.send(new PutObjectCommand({ Bucket, Key: `mysteryvault/${kind}/${key}`, Body, ContentType: mimetypes[format] }));
  return key;
}

export async function assetResponse(kind: AssetKind, key: string) {
  if (!assetKey.safeParse(key).success) throw new AppError("Image not found.", 404);
  const { client, Bucket } = bucket();
  try {
    const item = await client.send(new GetObjectCommand({ Bucket, Key: `mysteryvault/${kind}/${key}` }));
    const file = item.Body?.transformToWebStream();
    if (!file) throw new AppError("Image not found.", 404);
    const format = key.split(".").at(-1) as keyof typeof mimetypes;
    return new Response(file as ReadableStream, { headers: { "Content-Type": mimetypes[format],
      "Cache-Control": kind === "cover" ? "public, max-age=86400, immutable" : "private, no-store",
      "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    if (error instanceof Error && (error.name === "NoSuchKey" || error.name === "NotFound")) throw new AppError("Image not found.", 404);
    throw error;
  }
}
