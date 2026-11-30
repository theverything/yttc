import type { HTMPreact } from "./htmPreact";
const {
  render,
  useCallback,
  useState,
  useEffect,
  h, // oxlint-disable-line no-unused-vars
} = window.htmPreact as HTMPreact;

interface Channels {
  [key: string]: string;
}

interface Settings {
  channels?: string;
  autoEnable?: boolean;
}

function storageGet(key: null) {
  return new Promise<Settings>((resolve) => chrome.storage.sync.get<Settings>(key, resolve));
}

function storageSet(obj: Settings) {
  return new Promise<void>((resolve) => chrome.storage.sync.set(obj, resolve));
}

function storageRemove(val: string) {
  return new Promise<void>((resolve) => chrome.storage.sync.remove(val, resolve));
}

function parseChannels(settings: Settings): Channels {
  return JSON.parse(settings.channels ?? "{}") as Channels;
}

function useStorage() {
  const [storage, update] = useState<Settings>({});

  const updater = useCallback(async () => {
    const s = await storageGet(null);

    update(s);
  }, [update]);

  useEffect(() => {
    void storageGet(null).then((s) => {
      update(s);
      chrome.storage.sync.onChanged.addListener(updater);
    });

    return () => {
      chrome.storage.sync.onChanged.removeListener(updater);
    };
  }, [update]);

  return { storage, update: storageSet, remove: storageRemove };
}

function Input(props: {
  yt: string;
  tw: string;
  save: (yt: string, tw: string) => void;
  remove?: (yt: string) => void;
  resetOnSave: boolean;
}) {
  const [yt, setYT] = useState(props.yt);
  const [tw, setTW] = useState(props.tw);

  return (
    <div class="row">
      <input
        type="text"
        class="form-input"
        value={yt}
        onInput={(e: InputEvent) => setYT((e.currentTarget as HTMLInputElement).value)}
      />
      <input
        type="text"
        class="form-input"
        value={tw}
        onInput={(e: InputEvent) => setTW((e.currentTarget as HTMLInputElement).value)}
      />
      <button
        type="button"
        class="btn btn-success"
        onClick={() => {
          props.save(yt, tw);
          if (props.resetOnSave) {
            setYT("");
            setTW("");
          }
        }}
      >
        Save
      </button>
      {props.remove ? (
        <button
          type="button"
          class="btn btn-error"
          onClick={() => {
            props.remove?.(yt);
          }}
        >
          Remove
        </button>
      ) : null}
    </div>
  );
}

function App() {
  const { storage, update } = useStorage();
  const updateChannel = useCallback(
    (yt: string, tw: string) => {
      const channels = parseChannels(storage);

      channels[yt] = tw;

      void update({
        ...storage,
        channels: JSON.stringify(channels),
      });
    },
    [storage, update],
  );
  const removeChannel = useCallback(
    (yt: string) => {
      const channels = parseChannels(storage);

      delete channels[yt];

      void update({ ...storage, channels: JSON.stringify(channels) });
    },
    [storage, update],
  );

  return (
    <div class="container">
      <h1>Channel Map</h1>
      <div class="row">
        <h2>YouTube Username</h2>
        <h2>Twitch Username</h2>
      </div>
      {Object.entries(parseChannels(storage)).map(([k, v]) => (
        <Input
          key={`${k}:${v}`}
          yt={k}
          tw={v}
          save={updateChannel}
          remove={removeChannel}
          resetOnSave={false}
        />
      ))}
      <Input yt={""} tw={""} resetOnSave save={updateChannel} />
      {/* <div class="row">
				<label htmlFor="autoEnable">Auto Enable Twitch Chat</label>
				<input
					id="autoEnable"
					type="checkbox"
					checked={storage.autoEnable}
					onClick={(e) =>
						update({ ...storage, autoEnable: e.currentTarget.checked })
					}
				/>
			</div> */}
    </div>
  );
}

const root = document.getElementById("root");

if (root) {
  render(<App />, root);
}
