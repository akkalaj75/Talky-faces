# Talky Faces

![Talky Faces: give your AI voice chat a face](docs/images/social-preview.png)

A Chrome extension (Manifest V3) that gives AI voice chats an animated talking character. The face moves its
mouth in time with the voice, blinks, listens, and (for the full-body character) gestures and dances.

- Works on ChatGPT, Claude and Grok (chatgpt.com, claude.ai, grok.com)
- 65+ original, all-ages characters: people, jobs, animals, robots, fantasy friends, and a full-body dancer
- Use your own photo: tap the mouth and it talks (kept on your device, never uploaded)
- Optional "Stay in character": sends one short message so the AI talks like the character
- Private: runs locally, no account, no analytics, no servers

> Independent project. Not affiliated with, endorsed by or sponsored by OpenAI, Anthropic or xAI.
> ChatGPT, Claude and Grok are trademarks of their respective owners.

## The cast

![65+ original characters](docs/images/cast.png)

![How it works](docs/images/how-it-works.png)

_Illustrations of the characters. Real screenshots of the extension are coming._

## Install from source

Requires [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/akkalaj75/talky-faces.git
cd talky-faces
npm install
npm run build
```

Then in Chrome open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and select this
folder (the one containing `manifest.json`). Open a supported chat site, refresh it, and click the 🎭 button.

## Scripts

| Command | What it does |
|---|---|
| `npm run build` | Bundles `src/` into `dist/` |
| `npm run watch` | Rebuilds on every change |
| `npm run typecheck` | Builds, then runs the TypeScript checker |
| `npm run package` | Builds and writes `store-package.zip` for the Chrome Web Store |

## How it works

- `src/hook.ts` runs in the page (MAIN world) and measures how loud the site's voice audio is (WebRTC streams,
  audio elements, Web Audio, speech synthesis). It also notices when the microphone is active.
- `src/overlay.ts` draws the Shadow DOM overlay, the picker, and the three.js render loop.
- `src/character.ts` builds the procedural characters; `src/roster.ts` is the cast.
- `src/photo.ts` is the talking-photo effect; `src/sites.ts` is the optional stay-in-character helper.

Audio detection depends on how each site plays sound and can break when a site changes. If a face stops moving,
open DevTools, set the console filter to `avatar-ext` and open an issue with what you see.

## Add a character

Add one line to `src/roster.ts` (see the existing `mk(...)` entries), then `npm run build`.

## Website and store files

- `website/`: the landing page and privacy policy. A GitHub Pages workflow publishes it (see below).
- `store/`: Chrome Web Store listing text, privacy policy and a submission checklist.

## GitHub setup

- **Pages:** Settings > Pages > Source: **GitHub Actions**. The site then deploys from `website/` on every push.
- **Releases:** push a tag like `v0.3.0` and a workflow attaches `store-package.zip` to a GitHub Release.

## License

MIT. See [LICENSE](LICENSE).
