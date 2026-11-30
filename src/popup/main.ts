function validateUsername(username: string): boolean {
  return /^[a-z0-9_-]{3,25}$/.test(username);
}

async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab ?? null;
}

async function getYouTubeChannelName(tabId: number): Promise<string | null> {
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => {
      const anchor = document.querySelector(
        "ytd-video-owner-renderer a.yt-simple-endpoint.style-scope.yt-formatted-string",
      ) as HTMLAnchorElement | null;
      if (anchor) {
        const username = anchor.href.replace("https://www.youtube.com/@", "").toLowerCase();
        if (/^[a-z0-9_-]{3,25}$/.test(username)) return username;
      }
      return null;
    },
  });
  return (results[0]?.result as string | null) ?? null;
}

async function getChannels(): Promise<Record<string, string>> {
  return new Promise((resolve) => {
    chrome.storage.sync.get(["channels"], (result) => {
      try {
        resolve(
          JSON.parse((result.channels as string | undefined) ?? "{}") as Record<string, string>,
        );
      } catch {
        resolve({});
      }
    });
  });
}

async function saveMapping(ytUsername: string, twUsername: string): Promise<void> {
  const channels = await getChannels();
  if (twUsername) {
    channels[ytUsername] = twUsername;
  } else {
    delete channels[ytUsername];
  }
  return new Promise((resolve) => {
    chrome.storage.sync.set({ channels: JSON.stringify(channels) }, resolve);
  });
}

async function main() {
  const optionsLink = document.getElementById("options-link")!;
  optionsLink.addEventListener("click", () => {
    void chrome.runtime.openOptionsPage();
    window.close();
  });

  const loadingEl = document.getElementById("loading")!;
  const notYoutubeEl = document.getElementById("not-youtube")!;
  const mappingFormEl = document.getElementById("mapping-form")!;
  const ytChannelEl = document.getElementById("yt-channel")!;
  const twInput = document.getElementById("tw-input") as HTMLInputElement;
  const saveBtn = document.getElementById("save-btn") as HTMLButtonElement;
  const applyBtn = document.getElementById("apply-btn") as HTMLButtonElement;
  const statusMsg = document.getElementById("status-msg")!;

  const tab = await getActiveTab();

  loadingEl.hidden = true;

  if (!tab?.id || !tab.url?.startsWith("https://www.youtube.com")) {
    notYoutubeEl.hidden = false;
    return;
  }

  const tabId = tab.id;
  const ytUsername = await getYouTubeChannelName(tabId).catch((error: unknown) => {
    console.error("Could not read YouTube channel from page:", error);
    return null;
  });

  if (!ytUsername) {
    notYoutubeEl.hidden = false;
    return;
  }

  const channels = await getChannels();
  ytChannelEl.textContent = `@${ytUsername}`;
  twInput.value = channels[ytUsername] ?? "";
  mappingFormEl.hidden = false;

  const persist = async (): Promise<boolean> => {
    const twUsername = twInput.value.trim().toLowerCase();
    if (twUsername && !validateUsername(twUsername)) {
      statusMsg.textContent = "Invalid username (3-25 chars, a-z 0-9 _ -)";
      statusMsg.style.color = "#e85600";
      return false;
    }
    await saveMapping(ytUsername, twUsername);
    return true;
  };

  saveBtn.addEventListener("click", async () => {
    if (!(await persist())) return;
    statusMsg.textContent = "Saved!";
    statusMsg.style.color = "#32b643";
    setTimeout(() => {
      statusMsg.textContent = "";
    }, 2000);
  });

  applyBtn.addEventListener("click", async () => {
    if (!(await persist())) return;
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["main.js"],
    });
    window.close();
  });
}

void main();
