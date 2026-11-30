import { describe, expect, it } from "vite-plus/test";
import { parseHandleFromHref } from "./youtube";

describe("parseHandleFromHref", () => {
  it("reads the handle from a channel URL", () => {
    expect(parseHandleFromHref("https://www.youtube.com/@somechannel")).toBe("somechannel");
  });

  it("lowercases the handle", () => {
    expect(parseHandleFromHref("https://www.youtube.com/@SomeChannel")).toBe("somechannel");
  });

  it("ignores a trailing path", () => {
    expect(parseHandleFromHref("https://www.youtube.com/@some-channel/videos")).toBe(
      "some-channel",
    );
  });

  it("accepts youtube.com without www", () => {
    expect(parseHandleFromHref("https://youtube.com/@somechannel")).toBe("somechannel");
  });

  it("returns null for /channel/ ID URLs", () => {
    expect(parseHandleFromHref("https://www.youtube.com/channel/UCabcdefghijklmnop")).toBeNull();
  });

  it("returns null for other hosts", () => {
    expect(parseHandleFromHref("https://example.com/@somechannel")).toBeNull();
  });

  it("returns null for invalid handles and URLs", () => {
    expect(parseHandleFromHref("https://www.youtube.com/@a.b")).toBeNull();
    expect(parseHandleFromHref("not a url")).toBeNull();
  });
});
