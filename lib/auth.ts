import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { NextRequest } from "next/server";
import { AppError } from "./errors";

export const AUTH_COOKIE_NAME = "qltc_session";

const BCRYPT_SALT_ROUNDS = 10;

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET || process.env.AUTH_SECRET;
  if (!secret) {
    console.warn(
      "[WARN] Biến môi trường JWT_SECRET chưa được cấu hình. Đang sử dụng fallback secret. Hãy cấu hình JWT_SECRET trong Netlify Dashboard để tăng tính bảo mật."
    );
    return "ql-thu-chi-default-production-jwt-secret-key-2026";
  }
  return secret;
}

function getJwtExpiresInSeconds(): number {
  const raw = process.env.JWT_EXPIRES_IN_SECONDS;
  const parsed = raw ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60 * 60 * 24 * 7; // mặc định 7 ngày
}

export interface SessionPayload {
  sub: string; // userId
  email: string;
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(plainPassword: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

export function signSessionToken(payload: SessionPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: getJwtExpiresInSeconds() });
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (typeof decoded === "object" && decoded && "sub" in decoded && "email" in decoded) {
      return { sub: String(decoded.sub), email: String((decoded as Record<string, unknown>).email) };
    }
    return null;
  } catch {
    return null;
  }
}

export function getAuthCookieMaxAgeSeconds(): number {
  return getJwtExpiresInSeconds();
}

/**
 * Lấy userId hiện tại từ cookie HTTP-only trong một Route Handler (app/api/**\/route.ts).
 * Không bao giờ tin userId do client tự gửi trong body/query — luôn suy ra từ JWT đã ký.
 */
export function getUserIdFromRequest(request: NextRequest): string | null {
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = verifySessionToken(token);
  return payload?.sub ?? null;
}

export function requireUserId(request: NextRequest): string {
  const userId = getUserIdFromRequest(request);
  if (!userId) {
    throw AppError.unauthorized();
  }
  return userId;
}
