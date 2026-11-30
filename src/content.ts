// Injected into a YouTube video page by the popup's "Save & apply" button.
// Replaces the live chat panel with the mapped Twitch channel's chat.
import { getChannels } from "./shared/channels";
import { readYouTubeHandle } from "./shared/youtube";

function isDarkMode(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function renderTwitchChat(twitchUsername: string): void {
  const chatFrame = document.querySelector("ytd-live-chat-frame");
  if (!chatFrame) return;

  const url = new URL(`https://www.twitch.tv/embed/${encodeURIComponent(twitchUsername)}/chat`);
  url.searchParams.set("parent", "www.youtube.com");
  if (isDarkMode()) url.searchParams.set("darkpopout", "");

  const iframe = document.createElement("iframe");
  iframe.id = "twitch_iframe";
  iframe.style.flex = "auto";
  iframe.src = url.toString();

  chatFrame.replaceChildren(iframe);
}

async function main(): Promise<void> {
  const youtubeHandle = readYouTubeHandle();
  if (!youtubeHandle) return;

  const twitchUsername = (await getChannels())[youtubeHandle];
  if (twitchUsername) renderTwitchChat(twitchUsername);
}

void main();
