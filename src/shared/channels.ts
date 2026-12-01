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

// Mappings live in local storage: YTTC is used as an unpacked extension, whose
// ID differs per install folder, so sync storage could not share them anyway.
// Local storage also has no 8 KB per-item limit.
function storage(): chrome.storage.StorageArea {
  return chrome.storage.local;
}

/** Older versions stored mappings in sync storage, at first as a JSON string. */
function parseLegacy(value: unknown): Channels {
  if (typeof value !== "string") return sanitize(value);
  try {
    return sanitize(JSON.parse(value));
  } catch {
    return {};
  }
}

/**
 * Moves mappings saved by older versions from sync storage to local storage,
 * once. Returns them, or null when there was nothing to move.
 */
async function migrateFromSync(): Promise<Channels | null> {
  const legacy = (await chrome.storage.sync.get<{ [KEY]?: unknown }>(KEY))[KEY];
  if (legacy === undefined) return null;
  const channels = parseLegacy(legacy);
  await storage().set({ [KEY]: channels });
  await chrome.storage.sync.remove(KEY);
  return channels;
}

/** Reads the saved mappings, moving them over from older versions' storage if needed. */
export async function getChannels(): Promise<Channels> {
  const stored = (await storage().get<{ [KEY]?: unknown }>(KEY))[KEY];
  if (stored !== undefined) return sanitize(stored);
  return (await migrateFromSync()) ?? {};
}

async function setChannels(channels: Channels): Promise<void> {
  await storage().set({ [KEY]: channels });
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
    if (change) callback(sanitize(change.newValue));
  };
  storage().onChanged.addListener(listener);
  return () => storage().onChanged.removeListener(listener);
}
