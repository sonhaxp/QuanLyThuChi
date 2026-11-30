import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { loginSchema } from "@/lib/validation/auth.schema";
import { verifyPassword, signSessionToken, AUTH_COOKIE_NAME, getAuthCookieMaxAgeSeconds } from "@/lib/auth";

export const POST = withErrorHandling(async (request: Request) => {
  const body = await request.json();
  const input = loginSchema.parse(body);

  const user = await prisma.user.findUnique({ where: { email: input.email } });
  // Không phân biệt rõ "sai email" hay "sai mật khẩu" để tránh lộ thông tin tài khoản tồn tại.
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw AppError.unauthorized("Email hoặc mật khẩu không đúng.");
  }

  const token = signSessionToken({ sub: user.id, email: user.email });
  const response = jsonOk({ id: user.id, email: user.email, name: user.name });
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: getAuthCookieMaxAgeSeconds(),
  });
  return response;
});
