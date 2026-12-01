// Everything YTTC knows about YouTube's URLs and page structure lives here,
// so a YouTube change should only need edits in this file.

import { isValidUsername, normalizeUsername } from "./username";

/**
 * YouTube marks its dark theme with a `dark` attribute on `<html>`. This
 * follows YouTube's own Appearance setting, which can differ from the OS theme.
 */
export const DARK_THEME_ATTR = "dark";

export function isYouTubeDarkTheme(): boolean {
  return document.documentElement.hasAttribute(DARK_THEME_ATTR);
}

/** YouTube's live chat panel, most specific first. */
export const CHAT_FRAME_SELECTORS = [
  "ytd-watch-flexy ytd-live-chat-frame#chat",
  "ytd-live-chat-frame",
] as const;

function isYouTubeHost(hostname: string): boolean {
  return (
    hostname === "www.youtube.com" || hostname === "youtube.com" || hostname === "m.youtube.com"
  );
}

function parseUrl(href: string): URL | null {
  try {
    return new URL(href);
  } catch {
    return null;
  }
}

/**
 * Extracts the channel handle from a YouTube URL such as
 * `https://www.youtube.com/@Name/videos`. Returns null for other URL shapes
 * (for example `/channel/UC…`) and non-YouTube hosts.
 */
export function parseHandleFromHref(href: string): string | null {
  const url = parseUrl(href);
  if (!url || !isYouTubeHost(url.hostname)) return null;

  const match = /^\/@([^/]+)/.exec(url.pathname);
  if (!match?.[1]) return null;

  const handle = normalizeUsername(decodeURIComponent(match[1]));
  return isValidUsername(handle) ? handle : null;
}

/** Video ID from `/watch?v=ID`, `/live/ID` or `/shorts/ID` URLs, else null. */
export function videoIdFromUrl(href: string): string | null {
  const url = parseUrl(href);
  if (!url || !isYouTubeHost(url.hostname)) return null;

  const id =
    url.pathname === "/watch"
      ? url.searchParams.get("v")
      : /^\/(?:live|shorts)\/([^/]+)/.exec(url.pathname)?.[1];

  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

/**
 * Resolves the channel handle for a YouTube page without reading its DOM:
 * from the URL itself (`/@handle/…`), or from YouTube's public oEmbed endpoint
 * for video pages. Returns null when neither works.
 */
export async function resolveYouTubeHandle(
  pageUrl: string,
  fetchFn: typeof fetch = fetch,
): Promise<string | null> {
  const fromUrl = parseHandleFromHref(pageUrl);
  if (fromUrl) return fromUrl;

  const videoId = videoIdFromUrl(pageUrl);
  if (!videoId) return null;

  const oembed = new URL("https://www.youtube.com/oembed");
  oembed.searchParams.set("url", `https://www.youtube.com/watch?v=${videoId}`);
  oembed.searchParams.set("format", "json");

  try {
    const response = await fetchFn(oembed.toString());
    if (!response.ok) return null;
    const data = (await response.json()) as { author_url?: unknown };
    return typeof data.author_url === "string" ? parseHandleFromHref(data.author_url) : null;
  } catch {
    return null;
  }
}

/**
 * Fallback: reads the handle of the current video's channel from the page.
 *
 * Must stay self-contained: the popup passes it to
 * `chrome.scripting.executeScript({ func })`, which serializes the function
 * source and runs it in the page, so it cannot reference anything outside its
 * own body (imports, module constants or helpers).
 */
export function readYouTubeHandle(): string | null {
  const selectors = [
    '#owner a[href^="/@"]',
    'ytd-video-owner-renderer a[href^="/@"]',
    'ytd-channel-name a[href^="/@"]',
  ];
  for (const selector of selectors) {
    const anchor = document.querySelector<HTMLAnchorElement>(selector);
    if (!anchor) continue;

    const match = /^\/@([^/]+)/.exec(new URL(anchor.href, location.href).pathname);
    if (!match?.[1]) continue;

    const handle = decodeURIComponent(match[1]).trim().toLowerCase();
    if (/^[a-z0-9_-]{3,25}$/.test(handle)) return handle;
  }
  return null;
}
