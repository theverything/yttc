import { isValidUsername } from "./username";

/** YouTube handle → Twitch username. */
export type Channels = Record<string, string>;

const KEY = "channels";

/** Keeps only string pairs where both names are valid. */
function sanitize(value: unknown): Channels {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const channels: Channels = {};
  for (const [yt, tw] of Object.entries(value)) {
    if (typeof tw === "string" && isValidUsername(yt) && isValidUsername(tw)) {
      channels[yt] = tw;
    }
  }
  return channels;
}

/**
 * Reads the saved mappings. Older versions stored them as a JSON string; that
 * format is converted once and written back as an object.
 */
export async function getChannels(): Promise<Channels> {
  const stored = (await chrome.storage.sync.get<{ [KEY]?: unknown }>(KEY))[KEY];

  if (typeof stored === "string") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(stored);
    } catch {
      parsed = {};
    }
    const channels = sanitize(parsed);
    await chrome.storage.sync.set({ [KEY]: channels });
    return channels;
  }

  return sanitize(stored);
}

async function setChannels(channels: Channels): Promise<void> {
  await chrome.storage.sync.set({ [KEY]: channels });
}

/**
 * Saves a mapping; an empty Twitch name removes it. Pass `previousYt` when the
 * YouTube handle was edited so the old entry is replaced in the same write.
 */
export async function saveChannel(yt: string, tw: string, previousYt?: string): Promise<void> {
  const channels = await getChannels();
  if (previousYt && previousYt !== yt) delete channels[previousYt];
  if (tw) {
    channels[yt] = tw;
  } else {
    delete channels[yt];
  }
  await setChannels(channels);
}

export async function removeChannel(yt: string): Promise<void> {
  const channels = await getChannels();
  if (!(yt in channels)) return;
  delete channels[yt];
  await setChannels(channels);
}

/** Calls `callback` with the new mappings whenever they change. Returns an unsubscribe function. */
export function onChannelsChanged(callback: (channels: Channels) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>) => {
    const change = changes[KEY];
    if (change && typeof change.newValue !== "string") callback(sanitize(change.newValue));
  };
  chrome.storage.sync.onChanged.addListener(listener);
  return () => chrome.storage.sync.onChanged.removeListener(listener);
}
