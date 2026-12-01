import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { getChannels, onChannelsChanged, removeChannel, saveChannel } from "./channels";

type Listener = (changes: Record<string, chrome.storage.StorageChange>) => void;

/** Minimal in-memory stand-in for one chrome.storage area. */
function createAreaFake(initial: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = structuredClone(initial);
  const listeners = new Set<Listener>();
  const notify = (changes: Record<string, chrome.storage.StorageChange>) => {
    for (const listener of listeners) listener(changes);
  };

  return {
    data,
    get: vi.fn(async (key: string) => (key in data ? { [key]: structuredClone(data[key]) } : {})),
    set: vi.fn(async (items: Record<string, unknown>) => {
      const changes: Record<string, chrome.storage.StorageChange> = {};
      for (const [key, value] of Object.entries(items)) {
        changes[key] = { oldValue: data[key], newValue: structuredClone(value) };
        data[key] = structuredClone(value);
      }
      notify(changes);
    }),
    remove: vi.fn(async (key: string) => {
      if (!(key in data)) return;
      const oldValue = data[key];
      delete data[key];
      notify({ [key]: { oldValue } });
    }),
    onChanged: {
      addListener: (listener: Listener) => listeners.add(listener),
      removeListener: (listener: Listener) => listeners.delete(listener),
    },
  };
}

let local: ReturnType<typeof createAreaFake>;
let sync: ReturnType<typeof createAreaFake>;

function useStorage(
  areas: { local?: Record<string, unknown>; sync?: Record<string, unknown> } = {},
) {
  local = createAreaFake(areas.local);
  sync = createAreaFake(areas.sync);
  vi.stubGlobal("chrome", { storage: { local, sync } });
}

beforeEach(() => useStorage());
afterEach(() => vi.unstubAllGlobals());

describe("getChannels", () => {
  it("returns {} when nothing is stored", async () => {
    expect(await getChannels()).toEqual({});
    expect(local.set).not.toHaveBeenCalled();
  });

  it("returns mappings from local storage", async () => {
    useStorage({ local: { channels: { someyt: "sometw" } } });
    expect(await getChannels()).toEqual({ someyt: "sometw" });
  });

  it("drops invalid entries", async () => {
    useStorage({ local: { channels: { someyt: "sometw", "bad name": "sometw", other: 42 } } });
    expect(await getChannels()).toEqual({ someyt: "sometw" });
  });

  it("ignores sync storage once local storage has mappings", async () => {
    useStorage({
      local: { channels: { someyt: "sometw" } },
      sync: { channels: { oldyt: "oldtw" } },
    });
    expect(await getChannels()).toEqual({ someyt: "sometw" });
    expect(sync.get).not.toHaveBeenCalled();
    expect(sync.data.channels).toEqual({ oldyt: "oldtw" });
  });
});

describe("migration from sync storage", () => {
  it("moves object mappings to local storage and clears sync", async () => {
    useStorage({ sync: { channels: { someyt: "sometw" } } });
    expect(await getChannels()).toEqual({ someyt: "sometw" });
    expect(local.data.channels).toEqual({ someyt: "sometw" });
    expect(sync.data).not.toHaveProperty("channels");
  });

  it("converts the original JSON string format", async () => {
    useStorage({ sync: { channels: JSON.stringify({ someyt: "sometw" }) } });
    expect(await getChannels()).toEqual({ someyt: "sometw" });
    expect(local.data.channels).toEqual({ someyt: "sometw" });
    expect(sync.data).not.toHaveProperty("channels");
  });

  it("treats a corrupt JSON string as empty", async () => {
    useStorage({ sync: { channels: "{not json" } });
    expect(await getChannels()).toEqual({});
    expect(local.data.channels).toEqual({});
    expect(sync.data).not.toHaveProperty("channels");
  });

  it("happens only once", async () => {
    useStorage({ sync: { channels: { someyt: "sometw" } } });
    await getChannels();
    await getChannels();
    expect(sync.get).toHaveBeenCalledTimes(1);
  });

  it("leaves other sync data alone", async () => {
    useStorage({ sync: { channels: { someyt: "sometw" }, other: 1 } });
    await getChannels();
    expect(sync.data).toEqual({ other: 1 });
  });
});

describe("saveChannel", () => {
  it("adds a mapping to local storage", async () => {
    await saveChannel("someyt", "sometw");
    expect(local.data.channels).toEqual({ someyt: "sometw" });
    expect(sync.set).not.toHaveBeenCalled();
  });

  it("removes the mapping when the Twitch name is empty", async () => {
    useStorage({ local: { channels: { someyt: "sometw", other: "othertw" } } });
    await saveChannel("someyt", "");
    expect(local.data.channels).toEqual({ other: "othertw" });
  });

  it("replaces the previous key on rename in one write", async () => {
    useStorage({ local: { channels: { oldyt: "sometw" } } });
    await saveChannel("newyt", "sometw", "oldyt");
    expect(local.data.channels).toEqual({ newyt: "sometw" });
    expect(local.set).toHaveBeenCalledTimes(1);
  });

  it("keeps migrated mappings when adding the first new one", async () => {
    useStorage({ sync: { channels: { someyt: "sometw" } } });
    await saveChannel("other", "othertw");
    expect(local.data.channels).toEqual({ someyt: "sometw", other: "othertw" });
  });
});

describe("removeChannel", () => {
  it("removes a mapping", async () => {
    useStorage({ local: { channels: { someyt: "sometw", other: "othertw" } } });
    await removeChannel("someyt");
    expect(local.data.channels).toEqual({ other: "othertw" });
  });

  it("does not write when the mapping is missing", async () => {
    useStorage({ local: { channels: { other: "othertw" } } });
    await removeChannel("someyt");
    expect(local.set).not.toHaveBeenCalled();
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

  it("ignores changes in sync storage", async () => {
    const callback = vi.fn();
    onChannelsChanged(callback);
    await sync.set({ channels: { someyt: "sometw" } });
    expect(callback).not.toHaveBeenCalled();
  });
});
