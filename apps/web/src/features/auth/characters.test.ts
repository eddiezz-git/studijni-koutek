import { describe, expect, it } from "vitest";
import { assignCharacters, pickerOrder } from "./characters";

const p = (studentId: string, avatar: string, grade: number) => ({ studentId, avatar, grade });

describe("assignCharacters", () => {
  it("uses the saved fox and rabbit avatars", () => {
    const m = assignCharacters([p("b", "🐰", 4), p("a", "🦊", 1)]);
    expect(m.get("a")).toBe("fox");
    expect(m.get("b")).toBe("rabbit");
  });

  it("gives free characters by grade, older child first", () => {
    const m = assignCharacters([p("y", "🦉", 1), p("x", "🐢", 4)]);
    expect(m.get("x")).toBe("fox");
    expect(m.get("y")).toBe("rabbit");
  });

  it("keeps the fox avatar and gives the rabbit to the other child", () => {
    const m = assignCharacters([p("older", "🦊", 4), p("younger", "🦉", 1)]);
    expect(m.get("older")).toBe("fox");
    expect(m.get("younger")).toBe("rabbit");
  });

  it("does not give one character twice", () => {
    const m = assignCharacters([p("a", "🦊", 4), p("b", "🦊", 1), p("c", "🐝", 2)]);
    expect(m.get("a")).toBe("fox");
    expect(m.get("c")).toBe("rabbit");
    expect(m.get("b")).toBeNull();
  });

  it("orders children stably", () => {
    expect(pickerOrder([p("b", "", 1), p("a", "", 1), p("c", "", 3)]).map((x) => x.studentId)).toEqual(["c", "a", "b"]);
  });
});
