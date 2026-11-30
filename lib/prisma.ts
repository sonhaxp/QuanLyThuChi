import { PrismaClient } from "@prisma/client";

function getResolvedDatabaseUrl(): string {
  // 1. Netlify DB environment variable (được Netlify tự inject khi bật Netlify Database)
  if (process.env.NETLIFY_DATABASE_URL) {
    return process.env.NETLIFY_DATABASE_URL;
  }

  // 2. Helper của @netlify/database (đọc cấu hình Netlify DB lúc build/runtime)
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getConnectionString } = require("@netlify/database") as {
      getConnectionString: () => string | undefined;
    };
    const url = getConnectionString();
    if (url) return url;
  } catch {
    // Không chạy trong môi trường Netlify, bỏ qua.
  }

  // 3. DATABASE_URL tường minh (local Postgres / Neon / CI)
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }

  throw new Error(
    "Không tìm thấy chuỗi kết nối database. Hãy khai báo DATABASE_URL trong .env hoặc bật Netlify Database."
  );
}

declare global {
  var __prisma: PrismaClient | undefined;
}

export const prisma =
  global.__prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url: getResolvedDatabaseUrl(),
      },
    },
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  global.__prisma = prisma;
}

export default prisma;
