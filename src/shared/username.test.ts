import { describe, expect, it } from "vite-plus/test";
import { isValidUsername, normalizeUsername } from "./username";

describe("normalizeUsername", () => {
  it("trims and lowercases", () => {
    expect(normalizeUsername("  SomeName_1 ")).toBe("somename_1");
  });
});

describe("isValidUsername", () => {
  it.each(["abc", "some_name", "some-name", "a1b2c3", "x".repeat(25)])("accepts %s", (name) => {
    expect(isValidUsername(name)).toBe(true);
  });

  it.each(["", "ab", "x".repeat(26), "Upper", "with space", "dot.name", "@handle"])(
    "rejects %j",
    (name) => {
      expect(isValidUsername(name)).toBe(false);
    },
  );
});
