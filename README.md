# YTTC — YouTube Twitch Chat

A Chrome extension for streamers who go live on YouTube and Twitch at the same
time. On a YouTube live stream, it swaps YouTube's live chat for the matching
Twitch channel's chat, so you can watch on YouTube and talk with the Twitch
chat.

You tell YTTC which Twitch channel belongs to which YouTube channel. After
that, one click in the toolbar puts the Twitch chat in place of YouTube's.

## Install

YTTC isn't on the Chrome Web Store. Build it and load it as an unpacked
extension.

**Requirements:** Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` and Corepack (it
ships with Node). The repository pins its pnpm version in `package.json`.

```sh
git clone https://github.com/theverything/yttc.git
cd yttc
corepack enable   # once, so `pnpm` uses the pinned version
pnpm install
pnpm build
```

Then in Chrome:

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the `dist/` folder.

After pulling changes, run `pnpm install && pnpm build` again and click the
reload icon on the extension's card.

> Your mappings are stored with the extension's ID, and an unpacked extension's
> ID depends on the folder it was loaded from. Keep loading the same `dist/`
> folder to keep your mappings, and use **Export** (below) before removing the
> extension or moving the folder.

## Use

### Map a channel and switch chats

1. Open a YouTube live stream.
2. Click the YTTC icon in the toolbar. The popup shows the stream's YouTube
   channel (for example `@somechannel`).
3. Type the Twitch username and click **Save & apply**.

The YouTube chat panel now shows the Twitch chat, with a bar on top:

- **Show YouTube chat** switches back to YouTube's chat; **Show Twitch chat**
  switches again. Switching is instant.
- Your choice holds for the rest of that tab: when you click through to another
  mapped live stream, YTTC shows the chat you last picked. Videos from unmapped
  channels get YouTube's chat back.
- Clicking **Save & apply** again always shows the Twitch chat.

The Twitch chat and the bar follow YouTube's own light or dark theme
(YouTube's **Appearance** setting), including when you change it.

YTTC only acts on a tab after you click **Save & apply** there, and only until
the page reloads. It doesn't run on YouTube pages you haven't applied it to.

### Manage mappings

Click **Manage all mappings** in the popup (or open the extension's options)
to see every mapping.

- **Add a mapping:** enter a YouTube handle and a Twitch username. If the handle
  is already saved, the form says so and the button reads **Replace**.
- **Saved mappings:** edit either name and click **Save**, or click **Remove**.
- **Backup:** **Export** downloads all mappings as a JSON file. **Import** adds
  the mappings from such a file: new handles are added, saved handles take the
  file's Twitch name, and nothing is removed.

Names are 3–25 characters of lowercase letters, digits, `_` and `-`. A leading
`@` on a YouTube handle is dropped.

### Limits

- It works on YouTube pages that have a live chat panel: live streams and
  premieres.
- Mappings use the channel's `@handle`. A channel without a handle can't be
  mapped.
- The Twitch chat embed works only on `www.youtube.com`, because Twitch allows
  its chat to be framed only by the sites it's told about.

## Permissions

| Permission  | Why                                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `activeTab` | Lets the popup read the current tab's address and run YTTC on that tab, only after you click the icon.                          |
| `scripting` | Injects the chat swap into the YouTube tab when you click **Save & apply**, and reads the channel name from the page if needed. |
| `storage`   | Saves your mappings on this computer (`chrome.storage.local`). They aren't synced.                                              |

To find a video's channel, the popup asks YouTube's public oEmbed endpoint
(`https://www.youtube.com/oembed`) about the open video. YTTC sends nothing
else anywhere.

## Development

The project uses [Vite+](https://viteplus.dev/) (`vp`), TypeScript 7 and
Preact 11. See `AGENTS.md` for more about Vite+.

| Command                   | What it does                                           |
| ------------------------- | ------------------------------------------------------ |
| `pnpm build` (`vp pack`)  | Builds the extension into `dist/`.                     |
| `pnpm check` (`vp check`) | Checks formatting, lint (type-aware) and types.        |
| `vp check --fix`          | Same, fixing what it can.                              |
| `vp test`                 | Runs the unit tests (Vitest; DOM tests use happy-dom). |

A pre-commit hook runs `vp check --fix` on staged files. `pnpm install` sets it
up.

### Layout

```
src/
  manifest.json        Extension manifest (copied to dist/)
  content.ts           Injected into YouTube: swaps the chat, follows navigation
  youtube-chat.ts      Mounts the Twitch chat and the switcher bar in YouTube's chat panel
  popup/               Toolbar popup (Preact)
  options/             Options page: mappings and backup (Preact)
  shared/
    channels.ts        Mapping storage, migration, export/import
    youtube.ts         Everything YTTC knows about YouTube's URLs and pages
    username.ts        Name validation
  ui/                  Shared stylesheet and the useChannels hook
  icons/
vite.config.ts         Build (one IIFE per script), lint and format settings
```

### How it works

- **Finding the channel:** first from the page address (`/@handle/…`), then from
  YouTube's oEmbed endpoint for `/watch`, `/live` and `/shorts` pages. Reading
  the page is only a fallback. All YouTube selectors live in
  `src/shared/youtube.ts`, so a YouTube redesign should need changes in one
  file.
- **Swapping the chat:** YTTC hides YouTube's chat iframe and controls instead
  of removing them, and adds the Twitch iframe and the switcher bar inside
  YouTube's `ytd-live-chat-frame`, so it keeps YouTube's sizing. Switching back
  only un-hides YouTube's chat. It follows YouTube's in-page navigation through
  the `yt-navigate-finish` event.
- **Build:** Chrome loads every script as a classic script, so `vp pack` bundles
  each entry into its own IIFE. Only the popup and options page may bundle a
  package (Preact); the build fails if anything else gets bundled.

## License

[MIT](LICENSE) © Jeffrey Horn
