import type { HTMPreact } from "./htmPreact.js";
const { html, render, useCallback, useState, useEffect } = window.htmPreact;

function storageGet(key: string | null) {
	return new Promise<{ [key: string]: string }>((resolve) =>
		chrome.storage.sync.get<{ [key: string]: string }>(key, resolve),
	);
}

function storageSet(obj: { [key: string]: string }) {
	return new Promise<void>((resolve) => chrome.storage.sync.set(obj, resolve));
}

function storageRemove(val: string) {
	return new Promise<void>((resolve) =>
		chrome.storage.sync.remove(val, resolve),
	);
}

function useStorage() {
	const [storage, update] = useState<{ [key: string]: string }>({});

	const updater = useCallback(async () => {
		const s = await storageGet(null);

		update(s);
	}, [update]);

	useEffect(() => {
		storageGet(null).then((s) => {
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
	save: typeof storageSet;
	remove: typeof storageRemove;
	resetOnSave: boolean;
}) {
	const [yt, setYT] = useState(props.yt);
	const [tw, setTW] = useState(props.tw);

	return html`
    <div>
      <input value=${yt} onInput=${(e: InputEvent) => setYT((e.currentTarget as HTMLInputElement).value)} />
      <input value=${tw} onInput=${(e: InputEvent) => setTW((e.currentTarget as HTMLInputElement).value)} />
      <button onClick=${() => {
				props.save({ [yt]: tw });
				if (props.resetOnSave) {
					setYT("");
					setTW("");
				}
			}}>Save</button>
      ${
				props.remove
					? html`
        <button onClick=${() => {
					props.remove(yt);
				}}>Remove</button>`
					: null
			}
    </div>
  `;
}

function App() {
	const { storage, update, remove } = useStorage();

	return html`
    <div>
      <h1>Channel Map</h1>
      ${Object.entries(storage).map(
				([k, v]) => html`
        <${Input} key=${`${k}:${v}`} yt=${k} tw=${v} save=${update} remove=${remove} /> 
      `,
			)}
      <${Input} yt=${""} tw=${""} resetOnSave=${true} save=${update} />
    </div>
  `;
}

const root = document.getElementById("root");

if (root) {
	render(html`<${App} />`, root);
}
