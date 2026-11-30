import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { getChannels, onChannelsChanged, removeChannel, saveChannel } from "./channels";

type Listener = (changes: Record<string, chrome.storage.StorageChange>) => void;

/** Minimal in-memory stand-in for chrome.storage.sync. */
function createStorageFake(initial: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = structuredClone(initial);
  const listeners = new Set<Listener>();

  return {
    data,
    sync: {
      get: vi.fn(async (key: string) => (key in data ? { [key]: structuredClone(data[key]) } : {})),
      set: vi.fn(async (items: Record<string, unknown>) => {
        const changes: Record<string, chrome.storage.StorageChange> = {};
        for (const [key, value] of Object.entries(items)) {
          changes[key] = { oldValue: data[key], newValue: structuredClone(value) };
          data[key] = structuredClone(value);
        }
        for (const listener of listeners) listener(changes);
      }),
      onChanged: {
        addListener: (listener: Listener) => listeners.add(listener),
        removeListener: (listener: Listener) => listeners.delete(listener),
      },
    },
  };
}

let storage: ReturnType<typeof createStorageFake>;

function useStorage(initial?: Record<string, unknown>) {
  storage = createStorageFake(initial);
  vi.stubGlobal("chrome", { storage: { sync: storage.sync } });
}

beforeEach(() => useStorage());
afterEach(() => vi.unstubAllGlobals());

describe("getChannels", () => {
  it("returns {} when nothing is stored", async () => {
    expect(await getChannels()).toEqual({});
  });

  it("returns stored object mappings", async () => {
    useStorage({ channels: { someyt: "sometw" } });
    expect(await getChannels()).toEqual({ someyt: "sometw" });
  });

  it("migrates the old JSON string format and writes the object back", async () => {
    useStorage({ channels: JSON.stringify({ someyt: "sometw" }) });
    expect(await getChannels()).toEqual({ someyt: "sometw" });
    expect(storage.data.channels).toEqual({ someyt: "sometw" });
  });

  it("treats a corrupt JSON string as empty", async () => {
    useStorage({ channels: "{not json" });
    expect(await getChannels()).toEqual({});
    expect(storage.data.channels).toEqual({});
  });

  it("drops invalid entries", async () => {
    useStorage({ channels: { someyt: "sometw", "bad name": "sometw", other: 42 } });
    expect(await getChannels()).toEqual({ someyt: "sometw" });
  });
});

describe("saveChannel", () => {
  it("adds a mapping", async () => {
    await saveChannel("someyt", "sometw");
    expect(storage.data.channels).toEqual({ someyt: "sometw" });
  });

  it("removes the mapping when the Twitch name is empty", async () => {
    useStorage({ channels: { someyt: "sometw", other: "othertw" } });
    await saveChannel("someyt", "");
    expect(storage.data.channels).toEqual({ other: "othertw" });
  });

  it("replaces the previous key on rename in one write", async () => {
    useStorage({ channels: { oldyt: "sometw" } });
    await saveChannel("newyt", "sometw", "oldyt");
    expect(storage.data.channels).toEqual({ newyt: "sometw" });
    expect(storage.sync.set).toHaveBeenCalledTimes(1);
  });
});

describe("removeChannel", () => {
  it("removes a mapping", async () => {
    useStorage({ channels: { someyt: "sometw", other: "othertw" } });
    await removeChannel("someyt");
    expect(storage.data.channels).toEqual({ other: "othertw" });
  });

  it("does not write when the mapping is missing", async () => {
    useStorage({ channels: { other: "othertw" } });
    await removeChannel("someyt");
    expect(storage.sync.set).not.toHaveBeenCalled();
  });
});

describe("onChannelsChanged", () => {
  it("reports new mappings until unsubscribed", async () => {
    const callback = vi.fn();
    const unsubscribe = onChannelsChanged(callback);

    await saveChannel("someyt", "sometw");
    expect(callback).toHaveBeenLastCalledWith({ someyt: "sometw" });

    unsubscribe();
    await saveChannel("other", "othertw");
    expect(callback).toHaveBeenCalledTimes(1);
  });
});
