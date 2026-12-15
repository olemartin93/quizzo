# Quizzo! 🎉

Live multiplayer quiz battles that run entirely in the browser. Put the
questions on a big screen, everyone joins on their phone with a PIN or QR code,
and the fastest correct answers win.

- **No server, no accounts.** Hosted as a static site on GitHub Pages.
- **Real-time multiplayer over WebRTC.** The host's browser runs the game, and
  players connect to it directly, peer-to-peer.
- **Speed-based scoring**, calculated the moment each answer arrives, with
  latency compensation so players on slow Wi-Fi aren't punished.
- **Original synthesized soundtrack**: lobby, question and victory loops,
  plus sound effects, all generated live with the Web Audio API.
- **Question images**: upload your own, or search free, openly licensed
  images (no sign-in needed).
- **Strict TypeScript, React 19, Tailwind CSS v4, Vite**, tested with Vitest,
  Testing Library and Playwright.

## Playing

1. **Host**: open the site on a laptop or TV, choose *Host a game* and pick a
   quiz. A 6-digit PIN and a QR code appear.
2. **Players**: scan the QR code, or open the site and enter the PIN. Pick a
   nickname and a character.
3. The host presses **Start** (or Space/Enter). Each question has a 3‑2‑1
   countdown, a timer, and four coloured answer shapes on every phone
   (keys **1–4** work too).
4. After each question: the answer breakdown, the fastest player, personal
   results ("120 pts behind Fox"), and a scoreboard with rank changes.
5. The game ends on an animated podium. **Play again** restarts with the same
   players.

Players who lose their connection or reload the page rejoin automatically as
themselves. Late joiners can jump in mid-game. The host can remove a player by
clicking their name in the lobby.

### Scoring

| | Points |
|---|---|
| Correct answer | 1000 for an instant answer, falling linearly to 500 at the buzzer |
| Answer streak | +100 for each consecutive correct answer after the first (max +500) |
| Wrong / no answer | 0, and the streak resets |

Each answer is scored on the host as soon as it arrives. The host measures
each player's round-trip time with regular pings and trusts the reaction time
reported by the player's device, but only within that round trip (plus 250 ms).
Laggy connections are treated fairly, and a tampered client can't claim an
instant answer.

## Quizzes

Four sample quizzes are included. Use *Create quizzes* to build your own: 2–4
answers per question and a 5–120 s time limit. You can reorder, duplicate,
import and export quizzes.

Quizzes are saved in the host's browser (`localStorage`). To move or share a
quiz, **Export** it to a `.quizzo.json` file and **Import** it on the other
device.

### Images

Any question can have a picture, shown on the big screen and on players'
phones. In the editor, click **Add image** and choose one of these:

- **Search free images.** No account or API key is needed. This searches
  [Openverse](https://openverse.org) (openly licensed images, adult content
  filtered out) or [Wikimedia Commons](https://commons.wikimedia.org). If one
  is unavailable or has hit its free limit, the other is used automatically.
  The author and licence are saved with the quiz and shown under the image.
- **Upload** your own picture: choose a file, drag and drop it, or paste it.

Pictures are resized (to at most 800 px) and compressed to about 100 KB, then
stored inside the quiz. Quizzes keep working offline, survive broken links,
and export to a single file. If a site doesn't allow downloading a picked
image, the quiz links to it instead. Browsers give each site about 5 MB of
storage, which is room for roughly 40 images across all quizzes. Saving
explains what to do if it runs out.

## Development

Requires Node.js 22.18 or newer.

```bash
npm install
npm run dev          # http://localhost:5173
npm run typecheck    # strict TypeScript
npm test             # unit + component tests (Vitest)
npm run test:e2e     # end-to-end games in Chromium (Playwright)
npm run build        # production build in dist/
```

**Trying it alone:** add `?net=local` to the URL (e.g.
`http://localhost:5173/?net=local#/host`) and open players in other tabs of
the same browser. That mode links tabs with `BroadcastChannel` instead of WebRTC.

The first time, run `npx playwright install chromium` so the end-to-end tests
have a browser. They start a local PeerJS server and a Vite dev server
automatically. They cover a full three-player game, reconnecting after a
reload, adding images (with the image APIs mocked), and real WebRTC play
between separate browser contexts, including large images.

## Deploying to GitHub Pages

The workflow in `.github/workflows/deploy.yml` type-checks, runs all tests,
builds, and deploys every push to `main`.

One-time setup: in the repository, open **Settings → Pages** and set
**Source** to **GitHub Actions**. The site will be at
`https://<user>.github.io/<repo>/`.

The build uses relative asset paths and hash-based routes
(`#/play?pin=123456`), so it works from any sub-path and needs no 404 tricks.

### Networking options (optional)

Players find the host through a *signalling* server. Only the initial
handshake goes through it; game traffic flows directly between browsers. By
default Quizzo uses the free public [PeerJS](https://peerjs.com) server, so
there is nothing to configure.

Set these as GitHub repository **variables** (Settings → Secrets and variables →
Actions → Variables), or in `.env.local` for local dev. See `.env.example`.

| Variable | Purpose |
|---|---|
| `VITE_PEER_HOST`, `VITE_PEER_PORT`, `VITE_PEER_PATH`, `VITE_PEER_SECURE` | Use your own PeerJS server (`npx peer --port 9000`) instead of the public one |
| `VITE_TURN_URL`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL` | A TURN relay for strict school or office networks that block direct peer-to-peer connections |

Values in these variables are compiled into the public site, so only use
TURN credentials intended for browser use.

## Architecture

```
src/
  game/        engine.ts (authoritative state machine), scoring, protocol parsing, quiz validation
  net/         transports: PeerJS/WebRTC (online) and BroadcastChannel (same device)
  audio/       step sequencer, synth instruments, original tracks, sound effects, settings
  hooks/       useHostGame / usePlayerGame (connections, reconnects, timing)
  store/       quiz library in localStorage, import/export, sample quizzes
  lib/         image search (Openverse, Wikimedia Commons), image compression, editor form model
  components/  answer grid, timer, leaderboard, podium, confetti, QR code, …
  pages/       Home, Host setup/game, Player, Quiz library/editor
e2e/           Playwright end-to-end tests + local PeerJS server
```

- The game state machine runs on the host:
  `lobby → countdown → question → reveal → leaderboard → … → podium`.
  After every change the host sends each player only the view for their screen,
  so the correct answer never reaches a phone before the reveal.
- All network input is untrusted and parsed before use (`game/protocol.ts`).
- A question ends early when every connected player has answered.
- If the host closes the tab, the game ends for everyone. Players who drop
  mid-game keep their score and can rejoin.

Quizzo is an original, independent project with its own name, visual design,
answer shapes and colours, and music.
