import { PrismaClient } from "@prisma/client";
import { withConnectTimeout } from "./db-url";
import { withReadRetry } from "./db-retry";

function createClient() {
  return new PrismaClient({
    datasourceUrl: withConnectTimeout(process.env.DATABASE_URL),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  }).$extends({
    query: {
      $allModels: {
        $allOperations({ operation, args, query }) {
          return withReadRetry(operation, () => query(args));
        },
      },
    },
  });
}

type Db = ReturnType<typeof createClient>;

const globalForPrisma = globalThis as unknown as { prisma?: Db };
export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
