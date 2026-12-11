import { describe, expect, it } from "vitest";
import { childPasswordProblem } from "../src/password.js";

describe("childPasswordProblem", () => {
  it.each(["les123", "Maruska7", "a1b2c3", "žluťák9"])("accepts %s", (pw) => {
    expect(childPasswordProblem(pw)).toBeNull();
  });
  it.each(["ab12", "abcdef", "123456", "les 123", ""])("rejects %s", (pw) => {
    expect(childPasswordProblem(pw)).not.toBeNull();
  });
});
