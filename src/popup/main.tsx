import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { getChannels, saveChannel } from "../shared/channels";
import { isValidUsername, normalizeUsername } from "../shared/username";
import { readYouTubeHandle, resolveYouTubeHandle } from "../shared/youtube";

type Status = { kind: "success" | "error"; text: string } | null;

type PageState =
  | { kind: "loading" }
  | { kind: "not-youtube" }
  | { kind: "ready"; tabId: number; youtubeHandle: string; twitchUsername: string };

async function loadPageState(): Promise<PageState> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url?.startsWith("https://www.youtube.com/")) return { kind: "not-youtube" };

  // From the URL or YouTube's oEmbed endpoint first; read the page only as a fallback.
  let youtubeHandle = await resolveYouTubeHandle(tab.url);
  if (!youtubeHandle) {
    try {
      const [result] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: readYouTubeHandle,
      });
      youtubeHandle = result?.result ?? null;
    } catch (error) {
      console.error("Could not read YouTube channel from page:", error);
    }
  }
  if (!youtubeHandle) return { kind: "not-youtube" };

  const channels = await getChannels();
  return {
    kind: "ready",
    tabId: tab.id,
    youtubeHandle,
    twitchUsername: channels[youtubeHandle] ?? "",
  };
}

function MappingForm(props: { tabId: number; youtubeHandle: string; twitchUsername: string }) {
  const [twitch, setTwitch] = useState(props.twitchUsername);
  const [status, setStatus] = useState<Status>(null);

  useEffect(() => {
    if (status?.kind !== "success") return;
    const timer = setTimeout(() => setStatus(null), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  async function persist(): Promise<boolean> {
    const twitchUsername = normalizeUsername(twitch);
    if (twitchUsername && !isValidUsername(twitchUsername)) {
      setStatus({ kind: "error", text: "Invalid username (3-25 chars, a-z 0-9 _ -)" });
      return false;
    }
    await saveChannel(props.youtubeHandle, twitchUsername);
    return true;
  }

  async function onSave() {
    if (await persist()) setStatus({ kind: "success", text: "Saved!" });
  }

  async function onApply() {
    if (!(await persist())) return;
    await chrome.scripting.executeScript({
      target: { tabId: props.tabId },
      files: ["content.js"],
    });
    window.close();
  }

  return (
    <>
      <p class="channel-name">
        YouTube: <strong>@{props.youtubeHandle}</strong>
      </p>
      <label for="twitch-input">Twitch channel</label>
      <input
        id="twitch-input"
        class="form-input"
        type="text"
        placeholder="twitch username"
        value={twitch}
        aria-invalid={status?.kind === "error"}
        onInput={(e) => setTwitch(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void onSave();
        }}
      />
      <div class="actions">
        <button type="button" class="btn btn-primary" onClick={() => void onSave()}>
          Save
        </button>
        <button type="button" class="btn" onClick={() => void onApply()}>
          Save &amp; apply
        </button>
      </div>
      <p class={`status ${status ? `status-${status.kind}` : ""}`} role="status">
        {status?.text}
      </p>
    </>
  );
}

function Popup() {
  const [page, setPage] = useState<PageState>({ kind: "loading" });

  useEffect(() => {
    void loadPageState().then(setPage);
  }, []);

  return (
    <>
      <h1>YTTC</h1>
      {page.kind === "loading" && <p class="message">Loading...</p>}
      {page.kind === "not-youtube" && (
        <p class="message">Open a YouTube video page to add a channel mapping.</p>
      )}
      {page.kind === "ready" && (
        <MappingForm
          tabId={page.tabId}
          youtubeHandle={page.youtubeHandle}
          twitchUsername={page.twitchUsername}
        />
      )}
      <div class="footer">
        <button
          type="button"
          class="link"
          onClick={() => {
            void chrome.runtime.openOptionsPage();
            window.close();
          }}
        >
          Manage all mappings
        </button>
      </div>
    </>
  );
}

render(<Popup />, document.getElementById("root")!);
