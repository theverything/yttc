import { describe, expect, it, vi } from "vite-plus/test";
import { parseHandleFromHref, resolveYouTubeHandle, videoIdFromUrl } from "./youtube";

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

describe("videoIdFromUrl", () => {
  it.each([
    ["https://www.youtube.com/watch?v=jNQXAC9IVRw", "jNQXAC9IVRw"],
    ["https://www.youtube.com/watch?t=10&v=jNQXAC9IVRw&list=x", "jNQXAC9IVRw"],
    ["https://www.youtube.com/live/jNQXAC9IVRw?si=abc", "jNQXAC9IVRw"],
    ["https://www.youtube.com/shorts/jNQXAC9IVRw", "jNQXAC9IVRw"],
    ["https://m.youtube.com/watch?v=jNQXAC9IVRw", "jNQXAC9IVRw"],
  ])("reads the ID from %s", (href, id) => {
    expect(videoIdFromUrl(href)).toBe(id);
  });

  it.each([
    "https://www.youtube.com/watch?v=short",
    "https://www.youtube.com/watch",
    "https://www.youtube.com/@somechannel",
    "https://www.youtube.com/",
    "https://example.com/watch?v=jNQXAC9IVRw",
    "not a url",
  ])("returns null for %s", (href) => {
    expect(videoIdFromUrl(href)).toBeNull();
  });
});

describe("resolveYouTubeHandle", () => {
  const video = "https://www.youtube.com/watch?v=jNQXAC9IVRw";

  function fakeFetch(response: Response | Error) {
    return vi.fn<typeof fetch>(async () => {
      if (response instanceof Error) throw response;
      return response;
    });
  }

  function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), { status });
  }

  it("uses the handle in the page URL without fetching", async () => {
    const fetchFn = fakeFetch(json({}));
    expect(await resolveYouTubeHandle("https://www.youtube.com/@SomeChannel/live", fetchFn)).toBe(
      "somechannel",
    );
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("asks oEmbed for video pages", async () => {
    const fetchFn = fakeFetch(json({ author_url: "https://www.youtube.com/@SomeChannel" }));
    expect(await resolveYouTubeHandle(video, fetchFn)).toBe("somechannel");

    const input = fetchFn.mock.calls[0]?.[0];
    expect(typeof input).toBe("string");
    const requested = new URL(input as string);
    expect(requested.origin + requested.pathname).toBe("https://www.youtube.com/oembed");
    expect(requested.searchParams.get("url")).toBe(video);
    expect(requested.searchParams.get("format")).toBe("json");
  });

  it("returns null when oEmbed fails", async () => {
    expect(await resolveYouTubeHandle(video, fakeFetch(json({}, 404)))).toBeNull();
    expect(await resolveYouTubeHandle(video, fakeFetch(new TypeError("offline")))).toBeNull();
    expect(
      await resolveYouTubeHandle(video, fakeFetch(new Response("<html>", { status: 200 }))),
    ).toBeNull();
  });

  it("returns null when the channel has no handle", async () => {
    const fetchFn = fakeFetch(json({ author_url: "https://www.youtube.com/channel/UCabcdefgh" }));
    expect(await resolveYouTubeHandle(video, fetchFn)).toBeNull();
  });

  it("returns null for pages that are neither handles nor videos", async () => {
    const fetchFn = fakeFetch(json({}));
    expect(
      await resolveYouTubeHandle("https://www.youtube.com/feed/subscriptions", fetchFn),
    ).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
