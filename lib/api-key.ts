import { createHash, randomBytes } from "node:crypto";

export function generateApiKey(): string {
  return `qltc_${randomBytes(32).toString("hex")}`;
}

export function hashApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex");
}

export function getBearerApiKey(authorization: string | null): string | null {
  const match = authorization?.trim().match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}
