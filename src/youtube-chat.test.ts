// @vitest-environment happy-dom
// Let iframes "load" (so happy-dom doesn't log an error for each one) but never
// navigate them, so tests stay offline.
// @vitest-environment-options {"settings":{"enableIframePageLoading":true,"navigation":{"disableChildFrameNavigation":true}}}
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { type ChatView, mountChat, unmountTwitchChat, waitForElement } from "./youtube-chat";

/** A trimmed-down copy of YouTube's live chat panel. */
const CHAT_HTML = `
  <ytd-live-chat-frame id="chat">
    <iframe id="chatframe"></iframe>
    <div id="show-hide-button"><button>Hide chat</button></div>
  </ytd-live-chat-frame>`;

function chatFrame(): Element {
  return document.querySelector("ytd-live-chat-frame")!;
}

function twitchIframe(): HTMLIFrameElement | null {
  return document.getElementById("yttc-twitch-chat") as HTMLIFrameElement | null;
}

function isHidden(id: string): boolean {
  return document.getElementById(id)!.hasAttribute("data-yttc-hidden");
}

function bar() {
  const element = document.getElementById("yttc-bar");
  return {
    element,
    label: element?.querySelector("span")?.textContent ?? null,
    button: element?.querySelector("button") ?? null,
  };
}

/** Mounts like the content script does: switching re-mounts with the picked view. */
function mountWithSwitching(twitch: string, view: ChatView, onSwitch = vi.fn()) {
  const show = (next: ChatView) => {
    onSwitch(next);
    mountChat(chatFrame(), twitch, next, show);
  };
  mountChat(chatFrame(), twitch, view, show);
  return onSwitch;
}

beforeEach(() => {
  document.documentElement.removeAttribute("dark");
  document.head.innerHTML = "";
  document.body.innerHTML = CHAT_HTML;
});

afterEach(() => {
  unmountTwitchChat();
  vi.useRealTimers();
});

describe("mountChat", () => {
  it("hides YouTube's chat and adds the Twitch iframe", () => {
    mountChat(chatFrame(), "sometwitch", "twitch", vi.fn());

    const iframe = document.getElementById("yttc-twitch-chat") as HTMLIFrameElement;
    expect(iframe.parentElement).toBe(chatFrame());
    expect(new URL(iframe.src).pathname).toBe("/embed/sometwitch/chat");
    expect(new URL(iframe.src).searchParams.get("parent")).toBe("www.youtube.com");

    expect(document.getElementById("chatframe")!.hasAttribute("data-yttc-hidden")).toBe(true);
    expect(document.getElementById("show-hide-button")!.hasAttribute("data-yttc-hidden")).toBe(
      true,
    );
    expect(document.getElementById("yttc-style")!.textContent).toContain("display: none");
  });

  it("keeps a single iframe when mounted twice", () => {
    mountChat(chatFrame(), "sometwitch", "twitch", vi.fn());
    mountChat(chatFrame(), "othertwitch", "twitch", vi.fn());

    const iframes = document.querySelectorAll("#yttc-twitch-chat");
    expect(iframes).toHaveLength(1);
    expect((iframes[0] as HTMLIFrameElement).src).toContain("/embed/othertwitch/chat");
    expect(document.querySelectorAll("#yttc-style")).toHaveLength(1);
  });

  it("encodes the username in the URL", () => {
    mountChat(chatFrame(), "a/b", "twitch", vi.fn());
    const iframe = document.getElementById("yttc-twitch-chat") as HTMLIFrameElement;
    expect(new URL(iframe.src).pathname).toBe("/embed/a%2Fb/chat");
  });
});

describe("chat switcher bar", () => {
  it("shows a bar above the Twitch chat", () => {
    mountChat(chatFrame(), "sometwitch", "twitch", vi.fn());

    expect(chatFrame().firstElementChild).toBe(bar().element);
    expect(bar().label).toBe("Twitch chat · sometwitch");
    expect(bar().button?.textContent).toBe("Show YouTube chat");
  });

  it("switches to YouTube chat and back", () => {
    const onSwitch = mountWithSwitching("sometwitch", "twitch");

    bar().button!.click();
    expect(onSwitch).toHaveBeenLastCalledWith("youtube");
    expect(isHidden("chatframe")).toBe(false);
    expect(isHidden("show-hide-button")).toBe(false);
    expect(isHidden("yttc-twitch-chat")).toBe(true);
    expect(bar().label).toBe("YouTube chat");
    expect(bar().button?.textContent).toBe("Show Twitch chat");

    bar().button!.click();
    expect(onSwitch).toHaveBeenLastCalledWith("twitch");
    expect(isHidden("chatframe")).toBe(true);
    expect(isHidden("yttc-twitch-chat")).toBe(false);
    expect(bar().label).toBe("Twitch chat · sometwitch");
    expect(document.querySelectorAll("#yttc-twitch-chat, #yttc-bar")).toHaveLength(2);
  });

  it("does not load Twitch chat until it is shown", () => {
    mountWithSwitching("sometwitch", "youtube");
    expect(twitchIframe()).toBeNull();
    expect(isHidden("chatframe")).toBe(false);
    expect(bar().button?.textContent).toBe("Show Twitch chat");

    bar().button!.click();
    expect(twitchIframe()?.src).toContain("/embed/sometwitch/chat");
  });
});

describe("theme", () => {
  const darkParam = () => new URL(twitchIframe()!.src).searchParams.has("darkpopout");

  it("loads light Twitch chat when YouTube uses its light theme", () => {
    mountChat(chatFrame(), "sometwitch", "twitch", vi.fn());
    expect(darkParam()).toBe(false);
  });

  it("loads dark Twitch chat when YouTube uses its dark theme", () => {
    document.documentElement.setAttribute("dark", "");
    mountChat(chatFrame(), "sometwitch", "twitch", vi.fn());
    expect(darkParam()).toBe(true);
  });

  it("follows YouTube theme changes while mounted", async () => {
    mountChat(chatFrame(), "sometwitch", "twitch", vi.fn());

    document.documentElement.setAttribute("dark", "");
    await Promise.resolve(); // MutationObserver callbacks run as microtasks
    expect(darkParam()).toBe(true);

    document.documentElement.removeAttribute("dark");
    await Promise.resolve();
    expect(darkParam()).toBe(false);
  });

  it("styles the bar from YouTube's dark attribute", () => {
    mountChat(chatFrame(), "sometwitch", "twitch", vi.fn());
    expect(document.getElementById("yttc-style")!.textContent).toContain("html[dark] #yttc-bar");
  });
});

describe("unmountTwitchChat", () => {
  it.each<ChatView>(["twitch", "youtube"])("restores YouTube's chat exactly (%s view)", (view) => {
    const before = chatFrame().outerHTML;
    mountChat(chatFrame(), "sometwitch", view, vi.fn());
    unmountTwitchChat();

    expect(chatFrame().outerHTML).toBe(before);
    expect(twitchIframe()).toBeNull();
    expect(bar().element).toBeNull();
  });

  it("does nothing when nothing is mounted", () => {
    const before = document.body.innerHTML;
    unmountTwitchChat();
    expect(document.body.innerHTML).toBe(before);
  });
});

describe("waitForElement", () => {
  it("resolves immediately when the element exists", async () => {
    expect(await waitForElement(["ytd-live-chat-frame"])).toBe(chatFrame());
  });

  it("tries selectors in order", async () => {
    expect(await waitForElement(["#missing", "#chatframe"])).toBe(
      document.getElementById("chatframe"),
    );
  });

  it("resolves when the element is added later", async () => {
    document.body.innerHTML = "";
    const pending = waitForElement(["ytd-live-chat-frame"]);
    document.body.innerHTML = CHAT_HTML;
    expect(await pending).toBe(chatFrame());
  });

  it("resolves null after the timeout", async () => {
    vi.useFakeTimers();
    document.body.innerHTML = "";
    const pending = waitForElement(["ytd-live-chat-frame"], { timeoutMs: 1000 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(await pending).toBeNull();
  });
});
