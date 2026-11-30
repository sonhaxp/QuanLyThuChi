import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  requireUserId: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ requireUserId: mocks.requireUserId }));
vi.mock("@/lib/prisma", () => ({
  prisma: { bankNotificationLog: { findMany: mocks.findMany } },
}));

import { GET } from "@/app/api/bank-notification/route";

function request(query = "") {
  return new NextRequest(`http://localhost/api/bank-notification${query}`);
}

describe("GET bank notification logs", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requireUserId.mockReturnValue("user-1");
    mocks.findMany.mockResolvedValue([]);
  });

  it("requires a logged-in user", async () => {
    mocks.requireUserId.mockImplementation(() => { throw AppError.unauthorized(); });
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it("filters by session user and returns a bounded page in stable order", async () => {
    const logs = Array.from({ length: 21 }, (_, index) => ({
      id: `log-${index}`,
      receivedAt: new Date("2026-01-01T00:00:00Z"),
      payload: { index },
    }));
    mocks.findMany.mockResolvedValue(logs);
    const response = await GET(request("?page=2&userId=other-user"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      select: { id: true, payload: true, receivedAt: true, status: true, reason: true, transactionId: true },
      orderBy: [{ receivedAt: "desc" }, { id: "desc" }],
      skip: 20,
      take: 21,
    });
    expect(body.data.page).toBe(2);
    expect(body.data.logs).toHaveLength(20);
    expect(body.data.logs[0].payload).toEqual({ index: 0 });
    expect(body.data.hasMore).toBe(true);
  });

  it("defaults to page one and rejects invalid pages", async () => {
    const response = await GET(request());
    expect((await response.json()).data).toEqual({ logs: [], page: 1, hasMore: false });
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 0 }));

    mocks.findMany.mockClear();
    expect((await GET(request("?page=0"))).status).toBe(422);
    expect((await GET(request("?page=abc"))).status).toBe(422);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
});
