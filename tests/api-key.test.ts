import { describe, expect, it } from "vitest";
import { generateApiKey, getBearerApiKey, hashApiKey } from "../lib/api-key";

describe("API key helpers", () => {
  it("generates unique random keys and hashes them without retaining plaintext", () => {
    const first = generateApiKey();
    const second = generateApiKey();

    expect(first).toMatch(/^qltc_[a-f0-9]{64}$/);
    expect(second).not.toBe(first);
    expect(hashApiKey(first)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashApiKey(first)).not.toBe(first);
  });

  it("extracts a bearer key and rejects malformed authorization headers", () => {
    expect(getBearerApiKey("Bearer qltc_example")).toBe("qltc_example");
    expect(getBearerApiKey("Basic qltc_example")).toBeNull();
    expect(getBearerApiKey("Bearer first second")).toBeNull();
    expect(getBearerApiKey(null)).toBeNull();
  });
});
