// Injected into a YouTube page by the popup's "Save & apply" button. Replaces
// the live chat with the mapped Twitch channel's chat, and keeps doing so as
// you navigate between videos in the same tab (until the page reloads). A bar
// above the chat switches back to YouTube chat; that choice also lasts for the
// rest of the tab session.
import { getChannels } from "./shared/channels";
import { CHAT_FRAME_SELECTORS, readYouTubeHandle, resolveYouTubeHandle } from "./shared/youtube";
import { type ChatView, mountChat, unmountTwitchChat, waitForElement } from "./youtube-chat";

declare global {
  // Every injection runs a fresh copy of this script in the same isolated
  // world. The first copy registers itself here and owns all state; later
  // copies only ask it to show Twitch chat again.
  var __yttc: { showTwitch: () => void } | undefined;
}

let currentRun = 0;
let preferredView: ChatView = "twitch";

async function apply(): Promise<void> {
  const run = ++currentRun;
  const isStale = () => run !== currentRun;

  const handle = (await resolveYouTubeHandle(location.href)) ?? readYouTubeHandle();
  const twitchUsername = handle ? (await getChannels())[handle] : undefined;
  if (isStale()) return;
  if (!twitchUsername) {
    unmountTwitchChat();
    return;
  }

  const chatFrame = await waitForElement(CHAT_FRAME_SELECTORS);
  if (isStale()) return;
  if (!chatFrame) {
    unmountTwitchChat();
    console.info("[YTTC] No live chat on this page; leaving it unchanged.");
    return;
  }

  const show = (view: ChatView) => {
    preferredView = view;
    mountChat(chatFrame, twitchUsername, view, show);
  };
  show(preferredView);
}

if (globalThis.__yttc) {
  globalThis.__yttc.showTwitch();
} else {
  // "Save & apply" means "show Twitch chat", even after switching to YouTube chat.
  const showTwitch = () => {
    preferredView = "twitch";
    void apply();
  };
  globalThis.__yttc = { showTwitch };
  // YouTube navigates between videos without reloading the page.
  document.addEventListener("yt-navigate-finish", () => {
    unmountTwitchChat();
    void apply();
  });
  showTwitch();
}
