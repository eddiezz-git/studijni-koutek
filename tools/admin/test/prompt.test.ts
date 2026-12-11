import { describe, expect, it } from "vitest";
import { checkChildPassword } from "../src/prompt.js";

describe("checkChildPassword", () => {
  it.each(["les123", "Tonicka7"])("accepts %s", (pw) => {
    expect(() => checkChildPassword(pw)).not.toThrow();
  });
  it.each(["482915", "abcdef", "ab1", "les 123"])("rejects %s", (pw) => {
    expect(() => checkChildPassword(pw)).toThrow();
  });
});
