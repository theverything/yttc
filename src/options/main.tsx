import { render } from "preact";
import { useState } from "preact/hooks";
import { isValidUsername, normalizeUsername } from "../shared/username";
import { useChannels } from "../ui/useChannels";

type SaveFn = (yt: string, tw: string, previousYt?: string) => Promise<void>;

function MappingRow(props: {
  youtube?: string;
  twitch?: string;
  save: SaveFn;
  remove?: (yt: string) => Promise<void>;
}) {
  const { youtube: original, remove } = props;
  const isNew = original === undefined;
  const [youtube, setYoutube] = useState(original ?? "");
  const [twitch, setTwitch] = useState(props.twitch ?? "");
  const [error, setError] = useState<string | null>(null);

  async function onSave() {
    const yt = normalizeUsername(youtube.replace(/^@/, ""));
    const tw = normalizeUsername(twitch);
    if (!isValidUsername(yt)) {
      setError("Invalid YouTube handle (3-25 chars, a-z 0-9 _ -)");
      return;
    }
    if (!isValidUsername(tw)) {
      setError("Invalid Twitch username (3-25 chars, a-z 0-9 _ -)");
      return;
    }
    setError(null);
    await props.save(yt, tw, original);
    if (isNew) {
      setYoutube("");
      setTwitch("");
    }
  }

  return (
    <div class="row">
      <input
        type="text"
        class="form-input"
        placeholder={isNew ? "youtube handle" : undefined}
        aria-label="YouTube handle"
        aria-invalid={error !== null}
        value={youtube}
        onInput={(e) => setYoutube(e.currentTarget.value)}
      />
      <input
        type="text"
        class="form-input"
        placeholder={isNew ? "twitch username" : undefined}
        aria-label="Twitch username"
        aria-invalid={error !== null}
        value={twitch}
        onInput={(e) => setTwitch(e.currentTarget.value)}
      />
      <button type="button" class="btn btn-success" onClick={() => void onSave()}>
        {isNew ? "Add" : "Save"}
      </button>
      {remove && original !== undefined ? (
        <button type="button" class="btn btn-error" onClick={() => void remove(original)}>
          Remove
        </button>
      ) : (
        <span />
      )}
      {error && (
        <p class="status status-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Options() {
  const { channels, save, remove } = useChannels();

  return (
    <main class="options">
      <h1>Channel Map</h1>
      <div class="row">
        <h2>YouTube Handle</h2>
        <h2>Twitch Username</h2>
      </div>
      {channels === null ? (
        <p class="message">Loading...</p>
      ) : (
        <>
          {Object.entries(channels)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([yt, tw]) => (
              <MappingRow
                key={`${yt}:${tw}`}
                youtube={yt}
                twitch={tw}
                save={save}
                remove={remove}
              />
            ))}
          <MappingRow save={save} />
        </>
      )}
    </main>
  );
}

render(<Options />, document.getElementById("root")!);
