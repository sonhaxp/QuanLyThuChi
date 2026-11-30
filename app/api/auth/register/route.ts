import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";
import { withErrorHandling, jsonOk } from "@/lib/http";
import { registerSchema } from "@/lib/validation/auth.schema";
import { hashPassword, signSessionToken, AUTH_COOKIE_NAME, getAuthCookieMaxAgeSeconds } from "@/lib/auth";
import { seedDefaultDataForUser } from "@/lib/services/onboarding.service";

export const POST = withErrorHandling(async (request: Request) => {
  const body = await request.json();
  const input = registerSchema.parse(body);

  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw AppError.conflict("Email này đã được đăng ký.");
  }

  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: { email: input.email, name: input.name, passwordHash },
  });

  await seedDefaultDataForUser(user.id);

  const token = signSessionToken({ sub: user.id, email: user.email });
  const response = jsonOk({ id: user.id, email: user.email, name: user.name }, 201);
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: getAuthCookieMaxAgeSeconds(),
  });
  return response;
});
