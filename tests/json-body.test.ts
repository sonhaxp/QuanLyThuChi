import { describe, expect, it } from "vitest";
import { readJsonObject } from "../lib/json-body";

function jsonRequest(body: string, contentType = "application/json"): Request {
  return new Request("http://localhost/api/bank-notification", {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  });
}

describe("bank notification JSON payload", () => {
  it("accepts JSON objects, including nested values", async () => {
    await expect(readJsonObject(jsonRequest('{"amount":100,"meta":{"source":"bank"}}'))).resolves.toEqual({
      amount: 100,
      meta: { source: "bank" },
    });
  });

  it("rejects malformed JSON, non-object JSON, and non-JSON content types", async () => {
    await expect(readJsonObject(jsonRequest("{"))).rejects.toMatchObject({ status: 422 });
    await expect(readJsonObject(jsonRequest("null"))).rejects.toMatchObject({ status: 422 });
    await expect(readJsonObject(jsonRequest("{}", "text/plain"))).rejects.toMatchObject({ status: 415 });
  });

  it("rejects payloads larger than 1 MB", async () => {
    await expect(readJsonObject(jsonRequest("x".repeat(1_048_577)))).rejects.toMatchObject({
      status: 413,
    });
  });
});
