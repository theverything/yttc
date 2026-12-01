// Swaps YouTube's live chat for a Twitch chat iframe without removing any of
// YouTube's own elements, so restoring it is just un-hiding them. A small bar
// at the top of the chat panel switches between the two.

import { DARK_THEME_ATTR, isYouTubeDarkTheme } from "./shared/youtube";

const IFRAME_ID = "yttc-twitch-chat";
const BAR_ID = "yttc-bar";
const STYLE_ID = "yttc-style";
const HIDDEN_ATTR = "data-yttc-hidden";

/** YouTube's own chat parts inside `ytd-live-chat-frame` that we hide. */
const YOUTUBE_CHAT_PARTS = ["iframe#chatframe", "#show-hide-button"];

/** Which chat is visible in the panel. */
export type ChatView = "twitch" | "youtube";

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
  // Match YouTube's theme setting rather than the OS preference.
  if (isYouTubeDarkTheme()) url.searchParams.set("darkpopout", "");
  return url.toString();
}

// Light colors by default, dark ones when YouTube's dark theme is on. The
// background stays transparent so the bar sits on YouTube's own panel color.
const STYLES = `
[${HIDDEN_ATTR}] { display: none !important; }
#${BAR_ID} {
  --yttc-text: #0f0f0f;
  --yttc-text-muted: #606060;
  --yttc-divider: rgba(0, 0, 0, 0.1);
  --yttc-chip: rgba(0, 0, 0, 0.05);
  --yttc-chip-hover: rgba(0, 0, 0, 0.1);
  --yttc-focus: #065fd4;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 12px;
  border-bottom: 1px solid var(--yttc-divider);
  background: transparent;
  color: var(--yttc-text-muted);
  font: 500 12px/1.4 Roboto, Arial, sans-serif;
}
html[${DARK_THEME_ATTR}] #${BAR_ID} {
  --yttc-text: #f1f1f1;
  --yttc-text-muted: #aaaaaa;
  --yttc-divider: rgba(255, 255, 255, 0.2);
  --yttc-chip: rgba(255, 255, 255, 0.1);
  --yttc-chip-hover: rgba(255, 255, 255, 0.2);
  --yttc-focus: #3ea6ff;
}
#${BAR_ID} strong { color: var(--yttc-text); font-weight: 500; }
#${BAR_ID} button {
  border: 0;
  border-radius: 16px;
  padding: 5px 12px;
  background: var(--yttc-chip);
  color: var(--yttc-text);
  font: inherit;
  cursor: pointer;
  white-space: nowrap;
}
#${BAR_ID} button:hover { background: var(--yttc-chip-hover); }
#${BAR_ID} button:focus-visible { outline: 2px solid var(--yttc-focus); }
`;

let themeObserver: MutationObserver | null = null;

/** Reloads the Twitch chat with matching colors when YouTube's theme changes. */
function watchTheme(): void {
  if (themeObserver) return;
  themeObserver = new MutationObserver(() => {
    const iframe = document.getElementById(IFRAME_ID);
    const username = iframe?.dataset.twitchUsername;
    if (iframe instanceof HTMLIFrameElement && username) {
      const src = twitchChatUrl(username);
      if (iframe.src !== src) iframe.src = src;
    }
  });
  themeObserver.observe(document.documentElement, { attributeFilter: [DARK_THEME_ATTR] });
}

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = STYLES;
  document.head.append(style);
}

function setHidden(element: Element | null, hidden: boolean): void {
  if (!element) return;
  if (hidden) element.setAttribute(HIDDEN_ATTR, "");
  else element.removeAttribute(HIDDEN_ATTR);
}

function ensureIframe(chatFrame: Element, twitchUsername: string): HTMLIFrameElement {
  const src = twitchChatUrl(twitchUsername);
  let iframe = document.getElementById(IFRAME_ID);
  if (!(iframe instanceof HTMLIFrameElement)) {
    iframe = document.createElement("iframe");
    iframe.id = IFRAME_ID;
    iframe.style.flex = "auto";
    iframe.style.border = "0";
  }
  const frame = iframe as HTMLIFrameElement;
  frame.dataset.twitchUsername = twitchUsername;
  if (frame.src !== src) frame.src = src;
  if (frame.parentElement !== chatFrame) chatFrame.append(frame);
  return frame;
}

function ensureBar(chatFrame: Element): HTMLElement {
  let bar = document.getElementById(BAR_ID);
  if (!bar) {
    bar = document.createElement("div");
    bar.id = BAR_ID;
    bar.append(document.createElement("span"), document.createElement("button"));
    bar.querySelector("button")!.type = "button";
  }
  if (bar.parentElement !== chatFrame) chatFrame.prepend(bar);
  return bar;
}

function renderBar(
  bar: HTMLElement,
  view: ChatView,
  twitchUsername: string,
  onSwitch: (view: ChatView) => void,
): void {
  const label = bar.querySelector("span")!;
  const button = bar.querySelector("button")!;
  const strong = document.createElement("strong");
  if (view === "twitch") {
    strong.textContent = "Twitch chat";
    label.replaceChildren(strong, ` · ${twitchUsername}`);
    button.textContent = "Show YouTube chat";
  } else {
    strong.textContent = "YouTube chat";
    label.replaceChildren(strong);
    button.textContent = "Show Twitch chat";
  }
  button.onclick = () => onSwitch(view === "twitch" ? "youtube" : "twitch");
}

/**
 * Shows `view` in YouTube's chat panel, with a bar to switch to the other
 * chat. Safe to call repeatedly; the Twitch iframe is only created once Twitch
 * chat is shown. `onSwitch` is called with the view the user picks.
 */
export function mountChat(
  chatFrame: Element,
  twitchUsername: string,
  view: ChatView,
  onSwitch: (view: ChatView) => void,
): void {
  ensureStyle();
  watchTheme();
  const showTwitch = view === "twitch";

  for (const part of chatFrame.querySelectorAll(YOUTUBE_CHAT_PARTS.join(","))) {
    setHidden(part, showTwitch);
  }
  if (showTwitch) {
    setHidden(ensureIframe(chatFrame, twitchUsername), false);
  } else {
    setHidden(document.getElementById(IFRAME_ID), true);
  }

  renderBar(ensureBar(chatFrame), view, twitchUsername, onSwitch);
}

/** Removes the Twitch chat and the bar, and restores YouTube's chat exactly as it was. */
export function unmountTwitchChat(): void {
  themeObserver?.disconnect();
  themeObserver = null;
  document.getElementById(IFRAME_ID)?.remove();
  document.getElementById(BAR_ID)?.remove();
  for (const element of document.querySelectorAll(`[${HIDDEN_ATTR}]`)) {
    element.removeAttribute(HIDDEN_ATTR);
  }
}
