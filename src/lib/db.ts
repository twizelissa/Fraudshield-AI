import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import path from "path";

declare global {
  var prismaGlobal: PrismaClient | undefined;
}

function getOrCreatePrismaClient(): PrismaClient {
  if (globalThis.prismaGlobal) {
    return globalThis.prismaGlobal;
  }

  // On Vercel serverless, /var/task is read-only; use /tmp if SQLite fallback is ever invoked.
  const dbPath = process.env.VERCEL
    ? path.join("/tmp", "fraudshield-fallback.db")
    : path.resolve(process.cwd(), "prisma/dev.db");

  const adapter = new PrismaBetterSqlite3({
    url: `file:${dbPath}`,
  });
  const client = new PrismaClient({ adapter });
  globalThis.prismaGlobal = client;
  return client;
}

// Lazy proxy so importing storage.ts on serverless platforms with Supabase configured
// never opens SQLite eagerly at module load time.
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getOrCreatePrismaClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
