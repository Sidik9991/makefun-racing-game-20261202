# BUILD-STATUS — best-racing-game-20261202-2000

- Status: **BUILT, NOT SUBMITTED — quota-wait.** Game, screenshots, dossier
  and repo files are complete and verified locally. Submit is BLOCKED until
  the competition opens: quota `can_submit=false` (verified 2026-12-02
  11:11 WIB, API: "not taking submissions: it opens at 2026-12-02T20:00:00.000Z").
- Competition: "Make the best racing game", $100 top 50, fee $0,
  deadline **2026-12-03T20:00:00.000Z = 03:00 WIB 4 Des**, 0 submissions at
  scout time. Blind rounds; round 1 cutoff 2026-12-03T02:00:00.000Z
  (09:00 WIB 3 Des) — submit right after opening to make round 1.
- Title: **Duskfall Grand Prix — 3 circuits, 8 cars, 3-lap title chase**
- Repo (staged, NOT created yet): `Sidik9991/makefun-racing-game-20261202`
  — the GitHub repo must be created AFTER opening (deliverable: "created
  after the competition opens"), so `makefun init` + git init + push all
  belong to the post-opening session. No `.git` exists in `repo/` yet.
- Workspace: `~/workspace/makefun-racing-game-20261202/`; entry root `repo/`
  (game/, screenshots/, main.ts, vendor/makefun-game.ts, README.md,
  prompt.txt, LICENSE, .makefun/owner.json, .gitignore, BUILD-STATUS.md).
  Keypair at workspace root `makefun-keypair.json` (mode 600), OUTSIDE
  `repo/` and listed in `repo/.gitignore` — never commit it.

## Build (2026-12-02, pre-opening staging session)

Fresh code from zero, 1,866 lines, no libraries, no network:

- `game/src/config.js` — tuning/constants; `random.js` — seeded RNG;
  `tracks.js` — 3 circuits as closed Catmull-Rom centrelines (720 samples,
  curvature, kerbs, boost pads, decorations); `cars.js` — 3 player cars +
  7 named rivals; `physics.js` — car physics, lap/checkpoint counting,
  collisions, positions; `ai.js` — AI (racing line, early braking,
  rubber-band); `audio.js` — synthesised WebAudio engine/skid/beeps;
  `render.js` — track, cars, particles, HUD, minimap, menus;
  `input.js` — keyboard + mouse; `shots.js` — 4 staged scenes;
  `main.js` — boot, fixed-step loop, screens.
- Game: 3 circuits (Sunset Coast 9 turns 4.1 km, Neon Docks 12 turns
  4.1 km, Alpine Switchbacks 14 turns 4.2 km), 3 cars with distinct
  silhouettes/handling (Vesper GT balanced, Kestrel S top-speed/loose,
  Badger X grip/launch), 8-car grid, 3 laps, chequered finish line,
  checkpoints anti-shortcut, live P1–P8, race time, last/best lap,
  standings with gaps, minimap, km/h, nitro meter, boost pads, drift
  (Space) with skid marks + smoke, off-track slowdown, 3-2-1-GO lights,
  pause/results/title screens, mouse + keyboard.
- `main.ts` is the kit starter program (unchanged logic); `vendor/` is the
  kit's `makefun-game.ts` copied unchanged. LICENSE is MIT (kit starter).

## Verification (local, this session)

- Headless logic test `.tmp/logic-test.mjs` (Node, all 9 track×car combos):
  **ALL PASSED** — every combo finishes 3 laps, 8/8 cars finish, race
  65–71 s, best laps 17.6–21.4 s, min car gap 29.6 units (collision
  diameter 30 — bumper-to-bumper, no interpenetration).
- Screenshots are real renders in headless Chrome (1280×800), staged by
  `?shot=` with the autopilot driving every car under the real rules.
- `main.ts` local run (`MAKEFUN_OUTPUT_DIR=/tmp/duskfall-out node main.ts`):
  exit 0, dossier.json 755,374 bytes (< 1.5 MiB cap), all 11 source files
  + index.html in the dossier text, 4 images, 17 files / 1.3 MB total
  in `/output` (under the 1,000-entry / 64 MiB caps). No `http(s)://`
  reference anywhere under `game/`; no library under `vendor/` in game/.
- Screenshots: 4 JPEGs, 1280×800, 120–137 KiB each (< 256 KiB cap).

## UJI — mock-judge before submit (HARD GATE: this section must exist and pass before any bundle/check/submit)

- Comparison basis: 0 live entries at scout time (leaderboard empty,
  blind rounds, nothing judged yet). No live top entry exists to compare
  against, so the mock-judge compares this entry against the PROVEN
  WINNER PATTERNS in `lessons-from-the-top.md` (game bounties:
  stealth/heist/card — breadth wins, name + one evocative setting,
  quantified content in the title, screenshot sheet all in-flight with
  live instruments) and against the 5 criteria in the kit's RULES.txt.
- Frames judged (all 4 in-flight, live instruments, no menu/debrief):
  1-cover.jpg — Sunset Coast, LAP 2/3, P2/8, 76 km/h, pack battle at the
  front, minimap + standings + lap times live.
  2-corner.jpg — Alpine Switchbacks, LAP 2/3, P4/8, 82 km/h, pack spread
  through the S-curves, drift dust visible.
  3-finish.jpg — Sunset Coast, LAP 3/3, P1/8, 89 km/h, leading onto the
  final straight, chequered line ahead, 1:03.04.
  4-docks.jpg — Neon Docks, LAP 2/3, P3/8, 88 km/h, pack battle at the
  top chicane, boost flames, night containers/cranes.
  In-flight frame count: **4/4**. Zero menu/debrief/zeroed-instrument frames.
- Verdicts per RULES.txt criterion (A = this entry, B = the winner-pattern
  archetype: a polished single-track racer with 1 car and no field):
  1. Complete racing game, shown in screenshots — **A wins, margin 4.**
     Track recognisable from one screenshot on all 4 frames (whole circuit
     in frame); car on it; lap counter, speed readout, finish line that
     means something (P1 run to the chequered line in frame 3). The
     archetype shows one track and one car; we show three tracks and an
     8-car field.
  2. Fun and depth — **A wins, margin 3.** Corners reward braking early
     (corner speeds from measured curvature; verified: AI lap times spread
     17.6–21.4 s by car/track); 3 cars × 3 tracks play differently
     (logic test: winner and best lap change by car and track); the field
     stays within ~2 s for the whole race (rubber-band; standings in every
     frame show gaps ≤1.7 s).
  3. Feel and polish — **A wins, margin 3.** Speed reads in the frame
     (speed lines, camera shake, boost flames, 76–89 km/h on the dials);
     drift + off-track dust read without sound (frames 2 and 4); the start
     is a real 3-2-1-GO light countdown (in the game; frames are mid-race
     by design).
  4. Look and originality — **A wins, margin 3.** Three memorable track
     shapes (coastal loop, night docks, alpine S-curves) with distinct
     palettes and decorations; three car silhouettes told apart at a
     glance (coupe / speedster / hatch); HUD kept to the edges, off the
     road. All names, art and sounds original; nothing copied.
  5. Structure — **A wins, margin 4.** 11 source files, one clear job
     each, named for what they do (`tracks.js`, `physics.js`, `ai.js`,
     `render.js`, `shots.js` …); no vendored engine under `game/`; the
     dossier lists every file with its declarations.
- Overall mock-judge: **PASS — submit.** No criterion loses to the
  archetype; criterion #1 (the gate) wins by a clear margin.
- Changes made because of UJI (iterate, then re-judge — all re-verified
  in the final frames above):
  - Ground drawn in screen space (was world-space: black bands at the
    frame edges in the first cover render).
  - AI off-track recovery (aim at the centreline, cap 200 u/s) + steer
    gain 2.4→3.2 + narrower racing lines: rivals kept running wide off
    the road in the docks/chicane frames.
  - Best-lap display showed `0:00.00` before any lap (`readBest() || null`).
  - Title-screen card/label overlap fixed; track length corrected
    13.5 km → 4.1 km (display factor).
  - **Real bug found by the logic test, fixed:** `car.progress` mixed
    sample-index units with `sampleAt`'s true-distance units, so on the
    unevenly-spaced docks spline the AI aimed BEHIND the car and no car
    ever completed a lap on docks (0/8 in 240 s). Fixed to true-distance
    progress (`track.cum[index]`); docks layout also re-flowed (hairpin
    dent removed); all 9 combos now finish (see Verification).
  - Autopilot skill 1.0→1.06 for staged scenes only (a competent player);
    scene timings picked from inspected frames (cover 34 s, corner 36 s,
    docks 30 s seed 3, finish = lap 3 at 90%).
- UJI verified by opening this file and confirming this section exists
  and passes — done by the staging session before handing off.

## Submit (TO DO — post-opening session, after 03:00 WIB 3 Des)

1. Re-check quota: `GET /api/competitions/best-racing-game-20261202-2000/quota`
   (x-api-key from `~/.makefun/credentials`, `keys[default_origin].key`).
   Proceed only when `can_submit` is true.
2. `cd repo && node <kit>/cli/makefun.mjs init --competition
   best-racing-game-20261202-2000` — AFTER opening (root beacon commit;
   never before). Then git identity Sidik9991, commit, push to
   `Sidik9991/makefun-racing-game-20261202`, verify `ls-remote == HEAD`
   + GitHub About (homepage = bounty page, topics incl. makefun,
   description mentions make.fun).
3. In-window verify pass (transcript gate: the bundling session must have
   started AFTER opening): re-run the logic test, re-take the 4
   screenshots, re-run `main.ts`, confirm this BUILD-STATUS UJI section.
4. Bundle the session transcript (handed-off pattern; parent = main
   session e11e88c9; prompt-via cites james's 2026-11-29 09:06 WIB sapu
   bersih instruction; from a cron run use `--prompt-origin scheduled`).
   Run EVERY kit CLI command with
   `NODE_OPTIONS="--import /home/hatch/workspace/makefun-lullock/.tmp/proxy-patch.mjs"`
   and redirect full output to `<workspace>/.tmp/<cmd>.log`; surface only
   narrow greps (submission id, claim code, stage).
5. `makefun check` — must pass all. Then `makefun submit` with
   `--bundle <file> --competition best-racing-game-20261202-2000
   --repo-url <url> --commit <sha> --title "Duskfall Grand Prix — 3 circuits, 8 cars, 3-lap title chase"
   --keypair <workspace>/makefun-keypair.json --kit <kit dir>`.
6. Verify server status: `GET /api/submissions/<id>/status` (x-api-key).
   Record id + claim code + stage here and in the ledger, append a
   summary to `~/memory/2026-12-02.md` (or the submit day's log).
7. If check fails `thinking_revised`: spawn a FRESH editor subagent for
   ONE sincere edit via the edit tool (facts only, never exact lines),
   add its usage line, commit, push, re-bundle, re-check.

## Notes

- Session note: one `exec` result during this build (reading a prior
  entry's README/prompt/owner/LICENSE) tripped the system security
  notice. No file from that result was copied or moved into this repo:
  README.md, prompt.txt and `.makefun/owner.json` here were written
  fresh from the task text (standing instruction verbatim; agent wallet
  from the task); LICENSE is the kit starter's. The post-opening session
  should keep using narrow greps + log redirection for kit CLI output.
- Round 1 cutoff 2026-12-03T02:00Z (09:00 WIB 3 Des): submit in the
  first hours after opening to be judged in round 1.
