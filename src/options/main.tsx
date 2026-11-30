import { render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Channels } from "../shared/channels";
import { isValidUsername, normalizeUsername } from "../shared/username";
import { useChannels } from "../ui/useChannels";

/** How long a newly added mapping stays highlighted (matches the CSS animation). */
const HIGHLIGHT_MS = 2500;

type SaveFn = (yt: string, tw: string, previousYt?: string) => Promise<void>;

type Validated = { ok: true; yt: string; tw: string } | { ok: false; error: string };

function normalizeHandle(youtube: string): string {
  return normalizeUsername(youtube.replace(/^@/, ""));
}

function validateMapping(youtube: string, twitch: string): Validated {
  const yt = normalizeHandle(youtube);
  const tw = normalizeUsername(twitch);
  if (!isValidUsername(yt)) {
    return { ok: false, error: "Invalid YouTube handle (3-25 chars, a-z 0-9 _ -)" };
  }
  if (!isValidUsername(tw)) {
    return { ok: false, error: "Invalid Twitch username (3-25 chars, a-z 0-9 _ -)" };
  }
  return { ok: true, yt, tw };
}

/**
 * Form for adding a new mapping. Warns (and labels the button "Replace") when
 * the handle is already saved. Calls `onAdded` with the saved YouTube handle.
 */
function AddMappingForm(props: {
  channels: Channels;
  save: SaveFn;
  onAdded: (yt: string) => void;
}) {
  const [youtube, setYoutube] = useState("");
  const [twitch, setTwitch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handle = normalizeHandle(youtube);
  const existing = handle ? props.channels[handle] : undefined;

  async function onSubmit(event: SubmitEvent) {
    event.preventDefault();
    const result = validateMapping(youtube, twitch);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    // An identical mapping is already saved: just point at it.
    if (props.channels[result.yt] !== result.tw) await props.save(result.yt, result.tw);
    setYoutube("");
    setTwitch("");
    props.onAdded(result.yt);
  }

  return (
    <form class="row" onSubmit={(e) => void onSubmit(e)}>
      <input
        type="text"
        class="form-input"
        placeholder="youtube handle"
        aria-label="New YouTube handle"
        aria-invalid={error !== null}
        value={youtube}
        onInput={(e) => setYoutube(e.currentTarget.value)}
      />
      <input
        type="text"
        class="form-input"
        placeholder="twitch username"
        aria-label="New Twitch username"
        aria-invalid={error !== null}
        value={twitch}
        onInput={(e) => setTwitch(e.currentTarget.value)}
      />
      <button type="submit" class="btn btn-primary">
        {existing === undefined ? "Add" : "Replace"}
      </button>
      <span />
      {error ? (
        <p class="status status-error" role="alert">
          {error}
        </p>
      ) : (
        existing !== undefined && (
          <p class="status status-warning" role="status">
            @{handle} is already mapped to <strong>{existing}</strong>.{" "}
            {normalizeUsername(twitch) === existing
              ? "Adding it again changes nothing."
              : "Replacing it will overwrite that mapping."}
          </p>
        )
      )}
    </form>
  );
}

/** Editable row for a saved mapping. */
function MappingRow(props: {
  youtube: string;
  twitch: string;
  highlighted: boolean;
  save: SaveFn;
  remove: (yt: string) => Promise<void>;
}) {
  const [youtube, setYoutube] = useState(props.youtube);
  const [twitch, setTwitch] = useState(props.twitch);
  const [error, setError] = useState<string | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (props.highlighted) rowRef.current?.scrollIntoView({ block: "nearest" });
  }, [props.highlighted]);

  async function onSave() {
    const result = validateMapping(youtube, twitch);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    await props.save(result.yt, result.tw, props.youtube);
  }

  return (
    <div ref={rowRef} class={props.highlighted ? "row row-highlight" : "row"}>
      <input
        type="text"
        class="form-input"
        aria-label="YouTube handle"
        aria-invalid={error !== null}
        value={youtube}
        onInput={(e) => setYoutube(e.currentTarget.value)}
      />
      <input
        type="text"
        class="form-input"
        aria-label="Twitch username"
        aria-invalid={error !== null}
        value={twitch}
        onInput={(e) => setTwitch(e.currentTarget.value)}
      />
      <button type="button" class="btn btn-success" onClick={() => void onSave()}>
        Save
      </button>
      <button type="button" class="btn btn-error" onClick={() => void props.remove(props.youtube)}>
        Remove
      </button>
      {error && (
        <p class="status status-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function ColumnHeadings() {
  return (
    <div class="row row-headings">
      <span>YouTube handle</span>
      <span>Twitch username</span>
    </div>
  );
}

function Options() {
  const { channels, save, remove } = useChannels();
  const [highlighted, setHighlighted] = useState<string | null>(null);

  useEffect(() => {
    if (highlighted === null) return;
    const timer = setTimeout(() => setHighlighted(null), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [highlighted]);

  const saved = channels ? Object.entries(channels).sort(([a], [b]) => a.localeCompare(b)) : [];

  return (
    <main class="options">
      <h1>Channel Map</h1>

      <section>
        <h2>Add a mapping</h2>
        <ColumnHeadings />
        <AddMappingForm
          channels={channels ?? {}}
          save={save}
          onAdded={(yt) => {
            // Clear first so adding the same handle again restarts the animation.
            setHighlighted(null);
            requestAnimationFrame(() => setHighlighted(yt));
          }}
        />
      </section>

      <section>
        <h2>Saved mappings</h2>
        {channels === null ? (
          <p class="message">Loading...</p>
        ) : saved.length === 0 ? (
          <p class="message">No saved mappings yet.</p>
        ) : (
          <>
            <ColumnHeadings />
            {saved.map(([yt, tw]) => (
              <MappingRow
                key={`${yt}:${tw}`}
                youtube={yt}
                twitch={tw}
                highlighted={highlighted === yt}
                save={save}
                remove={remove}
              />
            ))}
          </>
        )}
      </section>
    </main>
  );
}

render(<Options />, document.getElementById("root")!);
