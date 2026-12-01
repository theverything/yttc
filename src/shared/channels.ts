import { isValidUsername, normalizeUsername } from "./username";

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

// ---- Export / import ----

const EXPORT_FORMAT = "yttc-channels";

/** The backup file: mappings sorted by YouTube handle, with a format marker. */
export function serializeChannels(channels: Channels): string {
  const sorted = Object.fromEntries(
    Object.entries(channels).sort(([a], [b]) => a.localeCompare(b)),
  );
  return `${JSON.stringify(
    { format: EXPORT_FORMAT, version: 1, exportedAt: new Date().toISOString(), channels: sorted },
    null,
    2,
  )}\n`;
}

export type ParsedImport = { channels: Channels; skipped: number };

/**
 * Reads a backup file. Accepts the exported format or a plain
 * `{ "youtube-handle": "twitch-name" }` object. Names are normalized like the
 * options page does (lowercase, leading `@` dropped); invalid entries are
 * skipped and counted. Throws when the text is not a mappings file at all.
 */
export function parseChannelsFile(text: string): ParsedImport {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("This file isn't valid JSON.");
  }

  const isObject = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === "object" && !Array.isArray(value);
  if (!isObject(data)) throw new Error("This file doesn't contain YTTC mappings.");

  const entries = data.format === EXPORT_FORMAT ? data.channels : data;
  if (!isObject(entries)) throw new Error("This file doesn't contain YTTC mappings.");

  const channels: Channels = {};
  let skipped = 0;
  for (const [rawYt, rawTw] of Object.entries(entries)) {
    const yt = normalizeUsername(rawYt.replace(/^@/, ""));
    const tw = typeof rawTw === "string" ? normalizeUsername(rawTw) : "";
    if (isValidUsername(yt) && isValidUsername(tw)) {
      channels[yt] = tw;
    } else {
      skipped++;
    }
  }
  return { channels, skipped };
}

export type ImportSummary = { added: number; updated: number; unchanged: number };

/** Merges `incoming` into the saved mappings in one write; existing handles take the imported name. */
export async function importChannels(incoming: Channels): Promise<ImportSummary> {
  const channels = await getChannels();
  const summary: ImportSummary = { added: 0, updated: 0, unchanged: 0 };
  for (const [yt, tw] of Object.entries(incoming)) {
    if (!(yt in channels)) summary.added++;
    else if (channels[yt] === tw) summary.unchanged++;
    else summary.updated++;
    channels[yt] = tw;
  }
  if (summary.added || summary.updated) await setChannels(channels);
  return summary;
}
