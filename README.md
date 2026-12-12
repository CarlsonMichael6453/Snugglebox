# Snugglebox

A small mystery-box game. Tap a box, meet a squishy friend, and fill a creature dex. Everything stays on the device: there is no account, no backend, and nothing to buy with real money.

The on-screen name lives in one place. Change `GAME_NAME` in [`src/config.ts`](src/config.ts) (the alternate title is Boxie Buddies). Drop rates, box cost, pity, and the free-box timer are in that same file.

## Play it in a browser

```bash
npm install
npx expo start --web
```

Expo prints a localhost URL (add `--port 43123` if you want a specific port). The dev server serves the game at `/`. The exported site uses `experiments.baseUrl` `/Snugglebox`, which matches the case-sensitive GitHub Pages path for the `Snugglebox` repo. The layout is a phone column with a bottom tab bar. At 980px and wider, the box and the dex sit side by side.

## Play it on a phone with Expo Go

1. Install [Expo Go](https://expo.dev/go) on your phone.
2. From this folder, run `npx expo start`.
3. Scan the QR code. iPhone uses the Camera app; Android can scan from inside Expo Go.
4. Phone and computer need to be on the same network. If the QR code fails, press `s` in the terminal to switch the connection mode, or use the browser build above.

This project only uses libraries that ship with Expo Go (SDK 58), so you do not need a custom dev build.

## Static web export

The app is a single-page bundle (`web.output: "single"`) with `experiments.baseUrl` set to `/Snugglebox`.

```bash
npx expo export -p web
```

`export` writes `dist/`. Asset URLs are prefixed with `/Snugglebox`, so host the folder at that path. [`.github/workflows/pages.yml`](.github/workflows/pages.yml) does this on every push to `main`: it runs `npx expo export -p web`, copies `index.html` to `404.html` so GitHub Pages serves the app for `/Snugglebox/collection`, and adds `.nojekyll` so underscore asset names are not ignored. After `main` is on GitHub, that workflow publishes [https://carlsonmichael6453.github.io/Snugglebox/](https://carlsonmichael6453.github.io/Snugglebox/).

For Netlify, [`public/_redirects`](public/_redirects) is copied into `dist` and sends every path to `index.html`.

## What you can do

- Tap the box. It shakes, glows in the rarity color, pops, and shows a card with the friend, a one-line description, and a tier badge.
- Rates are Common 60%, Rare 28%, Epic 10%, Legendary 2%. They are listed in the app.
- Two looks per friend. Pulling Mochi Bun also rolls a color. Rainbow, Midnight, and Sakura are rarer than the other seventeen colors. If two Mochi Buns in a row bring colors you already have, the next one bakes a new color (`MOCHI_COLOR_PITY`).
- Every open sprinkles ✦ 20, a new friend adds ✦ 60, and duplicates add more by rarity. A box costs ✦ 100. You start with ✦ 1100 plus a free box (about 30 boxes), and the next free box is ready four hours later.
- On average a box always pays back less than it costs, even when everything is a duplicate, so boxes never become endless. `logic.test.ts` checks this.
- Stardust also comes from today's gift (✦ 100 once a calendar day, on the home screen), snuggles (tap ♥ Snuggle on a friend you've met: ✦ 5 each for the first 5 a day), and one-time goals (the Goals button; 17 goals worth ✦ 2375 together). The album goals at 25, 50, 75 and 100% get a small celebration. In simulation, someone who checks in three times a day meets every friend in about nine days and finishes the album in about five weeks; once a day takes about two months.
- An Epic or Legendary is promised at least once every 20 opens: after 19 misses in a row, the 20th box is one.
- The Friends tab is the dex: color art for friends you have met, silhouettes for the rest, pose pips, duplicate counts, and an album percentage. Mochi colors have their own filter.
- Sound, music (an original lullaby, off until the player turns it on) and haptics can be turned off. Haptics use the phone's taptic engine and the browser vibration API when it exists; the switch is hidden where neither exists (iPhone Safari).
- Progress is stored with AsyncStorage (localStorage on web). Settings includes a reset button.
- Save codes: Settings > Back up your pals shows a one-line code (`src/game/saveCode.ts`). Pasting it under Settings, or "I have a save code" on the welcome screen, brings the collection back on any device. Nothing is sent anywhere. After 10 opens the home screen suggests making one once.
- Sharing: the reveal card has a Share link that uses the phone's share sheet, or copies the text and link on a computer.
- Home screen install: `public/manifest.json`, the icons and `public/index.html` let the game be added to a phone's home screen as an app, and give links a preview picture (`public/social-card.png`).

## Art

The creature pack is in `assets/creatures/`:

- `common/`, `rare/`, `epic/`, `legendary/` — `<slug>-1.webp` and `<slug>-2.webp`
- `mochi-colors/<color>-mochi.webp`
- `silhouettes/` — locked dex shapes, rebuilt with `python3 scripts/make_silhouettes.py`

`scripts/generate_sounds.py` rebuilds the tiny tones in `assets/sounds/` and the lullaby (`lullaby.mp3`, which needs ffmpeg). `scripts/make_web_extras.py` rebuilds the home screen icons and the link preview picture in `public/` from `assets/icon.png` (it needs Pillow and the fonts from `npm install`).

## The /Snugglebox/ path

The web build lives under `/Snugglebox/`. Besides `experiments.baseUrl` in `app.json`, that path is written out in `public/index.html`, `public/manifest.json` and `GAME_URL` in `src/config.ts`. If the game moves to its own domain, change all four.

## Project map

- `src/config.ts` — name, odds, cost, pity, timer
- `src/data/creatures.ts` — names and descriptions
- `src/game/logic.ts` — pulls, rewards, album math
- `src/app/` — Expo Router screens

Check the pull math with:

```bash
npx tsx src/game/logic.test.ts
npx tsx src/game/playerFeedback.test.ts
```

Every push to a branch other than `main`, and every pull request, runs [`.github/workflows/check.yml`](.github/workflows/check.yml): typecheck, both test files, a web export, and a smoke test that clicks through the built site in a phone-sized browser (`scripts/smoke-web.mjs`). It does not deploy.
