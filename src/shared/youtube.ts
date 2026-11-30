import { isValidUsername, normalizeUsername } from "./username";

/**
 * Extracts the channel handle from a YouTube URL such as
 * `https://www.youtube.com/@Name/videos`. Returns null for other URL shapes
 * (for example `/channel/UC…`) and non-YouTube hosts.
 */
export function parseHandleFromHref(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.hostname !== "www.youtube.com" && url.hostname !== "youtube.com") return null;

  const match = /^\/@([^/]+)/.exec(url.pathname);
  if (!match?.[1]) return null;

  const handle = normalizeUsername(decodeURIComponent(match[1]));
  return isValidUsername(handle) ? handle : null;
}

/**
 * Reads the handle of the current video's channel from the page.
 *
 * Must stay self-contained: the popup passes it to
 * `chrome.scripting.executeScript({ func })`, which serializes the function
 * source and runs it in the page, so it cannot reference anything outside its
 * own body (imports, module constants or helpers).
 */
export function readYouTubeHandle(): string | null {
  const anchor = document.querySelector<HTMLAnchorElement>(
    "ytd-video-owner-renderer a.yt-simple-endpoint.style-scope.yt-formatted-string",
  );
  if (!anchor) return null;

  const match = /^\/@([^/]+)/.exec(new URL(anchor.href).pathname);
  if (!match?.[1]) return null;

  const handle = decodeURIComponent(match[1]).trim().toLowerCase();
  return /^[a-z0-9_-]{3,25}$/.test(handle) ? handle : null;
}
