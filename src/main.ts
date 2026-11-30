function validateUsername(username: string): boolean {
  // Validate username format (alphanumeric + underscores + hyphens, 3-25 chars)
  return /^[a-z0-9_-]{3,25}$/.test(username);
}

function getYoutubeUserName() {
  const anchor: HTMLAnchorElement | null = document.querySelector(
    "ytd-video-owner-renderer a.yt-simple-endpoint.style-scope.yt-formatted-string",
  );

  if (anchor) {
    const username = anchor.href.replace("https://www.youtube.com/@", "").toLowerCase();
    if (validateUsername(username)) {
      return username;
    }
  }

  return null;
}

function isDarkMode() {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches;
}

function renderTwitchChat(username: string) {
  const youtubeChatFrame = document.querySelector("ytd-live-chat-frame");

  if (!youtubeChatFrame) {
    return;
  }

  youtubeChatFrame.replaceChildren();

  const url = `https://www.twitch.tv/embed/${username}/chat?parent=www.youtube.com${isDarkMode() ? "&darkpopout" : ""}`;

  youtubeChatFrame.insertAdjacentHTML(
    "afterbegin",
    `<iframe id="twitch_iframe" style="flex: auto;" src="${url}"></iframe>`,
  );
}

async function getTwitchUserName(youtubeUserName: string): Promise<string> {
  return new Promise((resolve) => {
    chrome.storage.sync.get<{ channels?: string }>(["channels"], (result) => {
      try {
        const channels = JSON.parse(result.channels ?? "{}");
        const twitchUsername = channels[youtubeUserName] as string;
        // Validate Twitch username
        if (twitchUsername && validateUsername(twitchUsername)) {
          resolve(twitchUsername);
        } else {
          resolve("");
        }
      } catch (error) {
        console.error("Error parsing Twitch username from storage:", error);
        resolve("");
      }
    });
  });
}

async function main() {
  const youtubeUserName = getYoutubeUserName();

  if (!youtubeUserName) {
    return;
  }

  const twitchUsername = await getTwitchUserName(youtubeUserName);

  if (twitchUsername) {
    renderTwitchChat(twitchUsername);
  }
}

void main();
