# FINAL CUT: The Last Screening

A cinematic, real-time multiplayer survival-trivia party game for Australian secondary Media students (Years 9–12). A sinister Projectionist has locked the audience inside a decaying picture palace for the final screening of the night. Answer well and you survive; answer badly and you're sent to the Cutting Room. Lose there and you become a ghost who keeps playing, can come back, and can still win the race to the exit.

- **Projector display**: `/display/?room=CODE`. This is the show itself.
- **Student controller**: `/`. Students use a phone, tablet or Chromebook with no app and no account.
- **Teacher control booth**: `/host/`
- **Question bank editor**: `/editor/`

## Get your own copy (free, about 5 minutes)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/jvagnoni1-cyber/final-cut)

1. Click the button and sign in to Render with a GitHub account.
2. Type a **teacher PIN** when asked, then click **Apply**.
3. When it says **Live**, open `your-link/host` to run a game. Students go to `your-link`.

Free sites sleep after 15 minutes unused and take about a minute to wake, so open it a few minutes before class.

## Quick start

```bash
npm install
npm start            # http://localhost:3000  (PORT=… to change)
```

1. Open `http://<your-computer>:3000/host/` on the teacher laptop, choose levels and settings, then press **Open the doors**.
2. Click **Open projector screen**, put it on the projector and press **Roll film**. That click enables sound; F is full screen.
3. Students scan the QR code, or visit the address and type the room code.
4. To rehearse alone, use **Test game → Add bots**, then press **Start the film**.

The server prints LAN addresses on start-up. Students must be on the same network, or the server must be hosted (see below).

### Configuration

| Env var | Purpose |
|---|---|
| `PORT` | Port to listen on (default 3000). |
| `TEACHER_PIN` | If set, the host booth, room creation and the question editor require this PIN. **Set it whenever students can reach the server.** |
| `PUBLIC_URL` | Public base URL shown on the projector and in the QR code (for example `https://finalcut.myschool.edu.au`). It is detected automatically otherwise. |
| `SSL_KEY`, `SSL_CERT` | Serve HTTPS directly. Most hosts terminate TLS for you, so these are usually unnecessary. |

### Deploying (HTTPS + WebSockets)

The game is a single Node process with no build step and no external database. Any host that supports long-lived WebSocket connections works, for example Render, Railway, Fly.io, a school VM behind nginx, or Docker:

```bash
docker build -t final-cut .
docker run -p 3000:3000 -e TEACHER_PIN=1234 -v finalcut-data:/app/data final-cut
```

Keep `/app/data` on a persistent volume, because it holds the question bank, session history and room snapshots. Run **one** instance: rooms live in memory, so don't load-balance across several replicas.

## How a game runs

```
LOBBY → INTRO → [ ROUND_INTRO → (TWIST → DIRECTORS_PICK) → QUESTION ⇄ REVEAL
                → CHALLENGE_INTRO → CHALLENGE → CHALLENGE_REVEAL → (SECOND TAKE) → RESULTS ] × reels
      → FINALE_INTRO → FINALE_QUESTION ⇄ FINALE_REVEAL → WINNER
```

- **Short / Standard / Extended** modes run 3, 5 or 7 reels, alternating 2 and 3 questions per reel. Standard takes roughly 18–22 minutes.
- **At risk.** A wrong or missing answer puts a living player at risk for that reel's challenge. Players whose phone was disconnected and who never answered are excused.
- **The Cutting Room.** *Everyone* plays every minigame. At-risk players who score under 50% are cut, worst first. Safe players play for bonus points, and ghosts play for reel fragments.
- **Never everyone.** The Projectionist always keeps at least a third of the living cast (minimum 1), so the game can't get stuck with nobody alive.
- **Ghosts** keep answering at half points. Each correct answer, or an 80%+ minigame, earns a reel fragment, and **3 fragments bring a ghost back to life**.
- **Twists** (each can be disabled):
  - **Double Feature**: two linked questions at double points.
  - **Director's Cut**: a random student picks one of two topic reels, and one is secretly harder.
  - **Second Take**: the doomed get one more question to save themselves.
  - **Silent Film**: a picture-only question.
  - **Plot Twist**: one of three rules changes for the round's challenge: *Everyone at risk*, *Ghost writers* (80%+ revives) or *Mercy edit* (at most one cut).
- **The Final Screening.** Everyone, living or dead, races along a 10–12-frame film strip to the EXIT.
  - Select-all category questions move you one step per correct pick, and any wrong pick means no move. Rapid single answers move you two steps.
  - The leading survivor starts 3 frames ahead and other survivors start 1 frame ahead.
  - **The leader is in the spotlight** and only moves on a *perfect* answer.
  - Ghosts drift +1 step whenever they score.
- **Tie-breaks**, in order: furthest past the exit line → fewest wrong finale picks → higher total score → fastest final answer → name. If nobody reaches the exit after the maximum number of finale questions, the furthest player wins under the same rules.
- **Scoring.** A correct answer earns 1000 points, plus 100 per difficulty level above 1, plus a speed bonus of at most 150. The speed bonus is deliberately small because devices and connections differ. Minigames are worth up to 600.

## Minigames (8, all mechanically different)

| Minigame | Mechanic | Content source |
|---|---|---|
| **Continuity Nightmare** | Tap the error in Take 2 of two procedurally drawn takes, with two tries. Errors range from vanished props to subtle colour shifts, screen-direction flips and costume or prop continuity. | Procedural; subtlety scales with level |
| **The Editing Room** | Drag storyboard shots into order (or tap to swap); partial credit for correct positions and correct adjacent pairs. The reveal plays the cut as a film. | `sequence` questions |
| **Sound Design Disaster** | A synthesised cue plays on the projector with an on-screen caption; replay on your own device with headphones. | `sound` questions |
| **The Missing Shot** | Choose the storyboard panel that completes a sequence. | `missing` questions |
| **Genre Panic** | Swipe convention cards off a hybrid-genre poster into the right genre bin. | `sort` questions |
| **Script Doctor** | Red-pen the weak rewrites one at a time. Strike the best draft and you're fired. | `script` questions |
| **Focus Pull** | A live depth-of-field simulation: turn the focus ring until the cued subject is sharp, then lock. Higher levels require a rack focus across 2–3 narrative cues. | Procedural |
| **The Unreliable Narrator** | Find the lie among three statements, then wager 1×/2×/3×. A wrong 3× costs 200 points. | `narrator` questions |

Every minigame module implements the same lifecycle: `create`, `publicView`, `playerView`, `input`, `isDone`, `score`, `reveal` and `bot`. Each is a pure function over plain JSON state, so rooms can be snapshotted and restored mid-challenge. See `server/minigames/common.js`.

## Question bank

- The seed bank is aligned to the WA SCSA Media Production and Analysis syllabuses: Year 11 ATAR (from 2026), Year 12 ATAR, and Year 12 General (from 2024). It has 396 live questions: Year 9 has 71, Year 10 has 66, Year 11 General has 63, Year 11 ATAR has 58, Year 12 General has 59 and Year 12 ATAR has 79.
  - Year 12 ATAR follows its two units, Media art and Power and persuasion. Year 12 General follows Entertainment and Representation and reality, and Year 11 ATAR follows Popular culture and Influence.
  - A further 37 harder questions (university film theory and obscure film history) sit in the editor's draft queue as optional extension material. Approve any of them to use them in games.
  - Year 11 General is not yet checked against its syllabus.
  - Updating the server upgrades an existing bank automatically. Seed questions you haven't edited are updated, and anything you edited or wrote yourself is left alone.
- Film examples span eras, countries and genres, with many women directors, including Alice Guy-Blaché, Lotte Reiniger, Ida Lupino, Agnès Varda, Chantal Akerman, Jane Campion, Jennifer Kent, Gillian Armstrong, Kathryn Bigelow, Céline Sciamma, Mati Diop and Chloé Zhao.
- Higher levels test thinking rather than obscurity. For example, Year 9 identifies a shot, Year 10 reads its effect, Year 11 analyses technique combinations and Year 12 interprets patterns, ideology and theory.
- Level descriptions are starting points, not syllabus claims. Align them to your current SCSA course documents using the editor.
- **Teacher controls:**
  - Choose year levels; selecting several gives a Mixed Levels game.
  - Set the content balance, which defaults to 25% trivia, 45% knowledge and 30% applied/analysis.
  - Switch off curriculum topics your class hasn't covered.
  - Restrict film-specific questions to the films you've studied.
  - Disable individual minigames or twists.
  - Use extended timers.
- **The editor** (`/editor/`) supports search and filters, typed forms with live storyboard and screenplay previews, bulk edits and deletes, CSV/JSON import and export, a "check bank for problems" validator and deleting session history.
  - The validator flags duplicates, all/none-of-the-above, double negatives, give-away answer lengths, missing explanations and malformed media.
  - **Imports land in the draft queue by default.** Only questions marked *reviewed* are used in games.
- **Fairness and variety:**
  - Questions are never repeated within a session, and questions from the last 3 sessions are avoided.
  - Answer positions are shuffled every time.
  - Difficulty ramps up across the game.
- The live bank is stored in `data/questions.json`, which is created from `server/content/seed-questions.js` on first run. To reset to the seed, delete that file.

## Classroom operation

- **Joining:** room code plus QR. There are no accounts. Names go through a blocklist, and the teacher can rename or remove anyone. There is no chat, no uploads and no student-to-student messaging. Emotes are six fixed words, rate-limited.
- **Reconnection:** a refresh or dropped connection rejoins the same player automatically via a token stored on the device. Games carry on without disconnected players.
- **Persistence:** rooms are snapshotted on every phase change. After a server restart, rooms come back **paused** and students reconnect as themselves. Rooms idle for 4 hours are closed and their snapshots deleted.
- **Timing:** all timers, scoring and validation are server-authoritative. Clients sync their clocks to the server so the countdown matches on every screen. No correct answer or solution is sent to any controller before the reveal, and the test suite checks this.
- **Teacher controls:**
  - Start, pause/resume, skip, +15 s, force finale, end to lobby, and close the room (which deletes the session).
  - Review answers live, and use **Accept too** to accept an extra answer during a reveal (scores and at-risk flags are recalculated).
  - On the projector, keyboard shortcuts work when it is opened from the booth.
- **Accessibility and comfort:**
  - Answers are identified by letter, shape and colour together, so they are colour-blind safe.
  - Subtitles are always available, and a muted game remains fully playable because every sound has a caption.
  - Reduced-motion and simplified (low-spec) modes are available.
  - Optional narration uses the browser's built-in voice.
  - Separate music and effects volumes are available.
- **Privacy:** only a temporary name and avatar are kept, and only for the life of the room. Session history stores question IDs, levels and player *counts*, never names. The teacher can delete it.

## Architecture

```
server/
  index.js          HTTP + Socket.IO, REST API for the editor, QR codes, room lifecycle, restore
  room.js           players, moderation, coalesced broadcasts to 3 audiences, bots, snapshots
  game.js           the state machine: phases, timers, scoring, cuts, ghosts, twists, finale, stats
  bank.js           question storage, validation, balanced/de-duplicated selection, CSV
  visual.js         procedurally illustrated shot-size / angle / lighting questions
  lines.js          the Projectionist's voice lines
  minigames/        8 independent modules + shared lifecycle contract
  content/          seed question bank
public/
  display/          projector: 5 connected SVG sets, camera moves, cast, phase renderers
  play/             student controller
  host/             teacher booth
  editor/           question bank editor
  shared/           character art, scene/storyboard renderers, synthesised audio, networking
test/game.test.mjs  end-to-end + unit tests
scripts/            Playwright screenshot capture of every phase (dev tool)
```

**Why no React or PixiJS?** The brief recommended them, but I chose dependency-light ES modules with SVG and CSS:

- **No build step**, so teachers or IT staff can deploy with `npm start`.
- **Crisp text at any projector resolution.** Legibility matters more than sprite throughput here.
- **The same renderers run in the editor's live previews and on phones.**

The display still uses a fixed 1920×1080 stage with layered environments, camera pushes, whip-pans, film burns and a cast of animated characters. All art, characters, music and sound effects are original. Everything is generated in code with no external assets.

## Testing

```bash
npm test
```

There are 15 tests, which take about 40 seconds. Simulated students are real Socket.IO clients that use only the player protocol.

- **Full games:** 2-player, 8-player and 32-player games complete, and the 8-player game includes disconnect/reconnect, a late join, a silent player, pause/extend/resume and skip.
- **Teacher actions:** a bots-only Mixed Levels game completes; force-finale, rename, profanity rejection, remove and return-to-lobby all work; and the answer override re-scores correctly.
- **Restart recovery:** a room survives a server restart, a student reconnects as themselves after it, and the game then finishes.
- **Content:** each year level has 40+ questions and the seed bank has zero validator issues; the validator detects problems; CSV round-trips; and imports land in the draft queue.
- **Minigames:** every minigame builds at every level, scores within 0–1, rejects malformed input and never leaks its solution.
- **Fairness rules:** cuts are capped; revivals and Mercy Edit work; finale tie-breaks are deterministic; and disconnected players are excused.

`node scripts/capture-screens.mjs <outdir> y10 0.4` runs a bot game in a real browser and screenshots every phase on the projector and on a phone. It expects a server on port 3999.

## Not done yet / ideas

- **AI-assisted question drafting** isn't implemented. The draft queue and the import→review workflow are ready for it, but no generation endpoint exists.
- **Narration** uses the browser's own speech voice. There are no prerecorded voice files.
- **Sound** is synthesised. The Foley cues are stylised rather than recordings.
- **More minigames** could be added, such as boom-mic positioning, storyboarding, colour grading or lighting decisions. Each would be one file in `server/minigames/` plus a board and control in the two clients.
- **Cosmetics and unlockables** don't exist yet.
- **Running at scale:** the server is a single process with JSON-file storage. That's fine for a school, but it isn't designed for many simultaneous schools.
- **Field testing** has only been done with simulated clients, at up to 32 players. Test it on your school Wi-Fi with a real class before an important lesson.
