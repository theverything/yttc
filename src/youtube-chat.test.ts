// @vitest-environment happy-dom
// Let iframes "load" (so happy-dom doesn't log an error for each one) but never
// navigate them, so tests stay offline.
// @vitest-environment-options {"settings":{"enableIframePageLoading":true,"navigation":{"disableChildFrameNavigation":true}}}
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { mountTwitchChat, unmountTwitchChat, waitForElement } from "./youtube-chat";

/** A trimmed-down copy of YouTube's live chat panel. */
const CHAT_HTML = `
  <ytd-live-chat-frame id="chat">
    <iframe id="chatframe"></iframe>
    <div id="show-hide-button"><button>Hide chat</button></div>
  </ytd-live-chat-frame>`;

function chatFrame(): Element {
  return document.querySelector("ytd-live-chat-frame")!;
}

beforeEach(() => {
  document.head.innerHTML = "";
  document.body.innerHTML = CHAT_HTML;
});

afterEach(() => {
  vi.useRealTimers();
});

describe("mountTwitchChat", () => {
  it("hides YouTube's chat and adds the Twitch iframe", () => {
    mountTwitchChat(chatFrame(), "sometwitch");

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
    mountTwitchChat(chatFrame(), "sometwitch");
    mountTwitchChat(chatFrame(), "othertwitch");

    const iframes = document.querySelectorAll("#yttc-twitch-chat");
    expect(iframes).toHaveLength(1);
    expect((iframes[0] as HTMLIFrameElement).src).toContain("/embed/othertwitch/chat");
    expect(document.querySelectorAll("#yttc-style")).toHaveLength(1);
  });

  it("encodes the username in the URL", () => {
    mountTwitchChat(chatFrame(), "a/b");
    const iframe = document.getElementById("yttc-twitch-chat") as HTMLIFrameElement;
    expect(new URL(iframe.src).pathname).toBe("/embed/a%2Fb/chat");
  });
});

describe("unmountTwitchChat", () => {
  it("restores YouTube's chat exactly", () => {
    const before = chatFrame().outerHTML;
    mountTwitchChat(chatFrame(), "sometwitch");
    unmountTwitchChat();

    expect(chatFrame().outerHTML).toBe(before);
    expect(document.getElementById("yttc-twitch-chat")).toBeNull();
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
