// Swaps YouTube's live chat for a Twitch chat iframe without removing any of
// YouTube's own elements, so restoring it is just un-hiding them.

const IFRAME_ID = "yttc-twitch-chat";
const STYLE_ID = "yttc-style";
const HIDDEN_ATTR = "data-yttc-hidden";

/** YouTube's own chat parts inside `ytd-live-chat-frame` that we hide. */
const YOUTUBE_CHAT_PARTS = ["iframe#chatframe", "#show-hide-button"];

/** Resolves with the first element matching one of `selectors`, or null after `timeoutMs`. */
export function waitForElement(
  selectors: readonly string[],
  { timeoutMs = 10_000 }: { timeoutMs?: number } = {},
): Promise<Element | null> {
  const find = () => {
    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element) return element;
    }
    return null;
  };

  const found = find();
  if (found) return Promise.resolve(found);

  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      const element = find();
      if (element) finish(element);
    });
    const timer = setTimeout(() => finish(null), timeoutMs);
    function finish(element: Element | null) {
      observer.disconnect();
      clearTimeout(timer);
      resolve(element);
    }
    observer.observe(document.documentElement, { childList: true, subtree: true });
  });
}

function twitchChatUrl(twitchUsername: string): string {
  const url = new URL(`https://www.twitch.tv/embed/${encodeURIComponent(twitchUsername)}/chat`);
  url.searchParams.set("parent", "www.youtube.com");
  if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
    url.searchParams.set("darkpopout", "");
  }
  return url.toString();
}

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `[${HIDDEN_ATTR}] { display: none !important; }`;
  document.head.append(style);
}

/** Hides YouTube's chat inside `chatFrame` and shows the Twitch chat in its place. */
export function mountTwitchChat(chatFrame: Element, twitchUsername: string): void {
  ensureStyle();
  for (const part of chatFrame.querySelectorAll(YOUTUBE_CHAT_PARTS.join(","))) {
    part.setAttribute(HIDDEN_ATTR, "");
  }

  const src = twitchChatUrl(twitchUsername);
  const existing = document.getElementById(IFRAME_ID);
  if (existing instanceof HTMLIFrameElement) {
    if (existing.src !== src) existing.src = src;
    if (existing.parentElement !== chatFrame) chatFrame.append(existing);
    return;
  }

  const iframe = document.createElement("iframe");
  iframe.id = IFRAME_ID;
  iframe.style.flex = "auto";
  iframe.style.border = "0";
  iframe.src = src;
  chatFrame.append(iframe);
}

/** Removes the Twitch chat and restores YouTube's chat exactly as it was. */
export function unmountTwitchChat(): void {
  document.getElementById(IFRAME_ID)?.remove();
  for (const element of document.querySelectorAll(`[${HIDDEN_ATTR}]`)) {
    element.removeAttribute(HIDDEN_ATTR);
  }
}
