import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/db/client";

const globalDatabase = globalThis as typeof globalThis & { mysteryVaultDb?: PrismaClient };

export function database() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Database configuration is required.");
  if (!globalDatabase.mysteryVaultDb) {
    globalDatabase.mysteryVaultDb = new PrismaClient({
      adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 5000, max: 10 }),
    });
  }
  return globalDatabase.mysteryVaultDb;
}
