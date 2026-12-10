import { describe, expect, it } from "vitest";
import { checkPin } from "../src/prompt.js";

describe("checkPin", () => {
  it("accepts a 6-digit PIN", () => {
    expect(() => checkPin("482915")).not.toThrow();
  });
  it.each(["12345", "1234567", "abcdef", "111111", "123456", "654321", "345678"])("rejects %s", (pin) => {
    expect(() => checkPin(pin)).toThrow();
  });
});
