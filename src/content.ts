// Injected into a YouTube page by the popup's "Save & apply" button. Replaces
// the live chat with the mapped Twitch channel's chat, and keeps doing so as
// you navigate between videos in the same tab (until the page reloads).
import { getChannels } from "./shared/channels";
import { CHAT_FRAME_SELECTORS, readYouTubeHandle, resolveYouTubeHandle } from "./shared/youtube";
import { mountTwitchChat, unmountTwitchChat, waitForElement } from "./youtube-chat";

declare global {
  // Set once per page (isolated world) so repeat injections don't add listeners.
  var __yttcInstalled: boolean | undefined;
}

let currentRun = 0;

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

  mountTwitchChat(chatFrame, twitchUsername);
}

if (!globalThis.__yttcInstalled) {
  globalThis.__yttcInstalled = true;
  // YouTube navigates between videos without reloading the page.
  document.addEventListener("yt-navigate-finish", () => {
    unmountTwitchChat();
    void apply();
  });
}

void apply();
