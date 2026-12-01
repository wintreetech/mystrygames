import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url: process.env.DATABASE_URL ?? "postgresql://mysteryvault:mysteryvault@localhost:5432/mysteryvault" },
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
});
