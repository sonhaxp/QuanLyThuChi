import { withErrorHandling, jsonOk } from "@/lib/http";
import { AUTH_COOKIE_NAME } from "@/lib/auth";

export const POST = withErrorHandling(async () => {
  const response = jsonOk({ loggedOut: true });
  response.cookies.set(AUTH_COOKIE_NAME, "", { path: "/", maxAge: 0 });
  return response;
});
