# Market-readiness verdict, Bhaaag (2026-11-28)

Premium review seat (Opus). Based on `docs/reviews/market-readiness-evidence-2026-11-28.md` (Haiku), with
spot checks of `PRODUCT.md`, `docs/sessions/2026-11-25.md`, `docs/spikes/ultra-look.md`, `src/` greps for
slow-mo and haptics, and the lobby how-to strip. No build, test or device run was done for this review, so
every number below comes from the logs. Not verified: what the live URL serves today, and any frame time
on a real phone.

## 1. Verdict

**No, Bhaaag is not market ready.** The idea is strong and the engine work underneath is solid (about 1,000
tests, tiers, a leaderboard). But a stranger who opens the link today would hit a bug before they hit the fun.

The three biggest reasons:

1. **The first two minutes break.** The default level, Nagarkot Home, is the first thing every player sees.
   On the owner's iPhone on 2026-11-25 the hero got stuck on a wall, the camera went inside the houses, and
   a ladder looked climbable but was only decoration. The hero also stands on thin air in places
   (2026-11-20). Cards T351 and T352 are still DRAFT.
2. **Nothing is finished to the end, because the scope keeps growing.** The plan said one level and one mode.
   In 22 days it gained 12 amendments: 2 modes, 9 level entries (7 of them hidden and rough), a builder, a
   leaderboard, remote config, sprint, ladders, and a horse-and-bike hunting spike. The queue has 44 open
   cards and 18 done. Every part is "playable-rough", so the whole is rough.
3. **It has never been tested the way the market will test it.** No first-time player other than the owner
   has played it. No frame time has ever been measured on a phone. The success test in `PRODUCT.md`
   ("finishes in under 2 minutes, retries instantly") has never been measured. The live site was last
   pushed on 2026-11-20 and is behind `main`.

Smaller gaps that a player feels at once: no music, no haptics, a slow-motion setting that exists in the
config but is never used, no speed lines, no medals, no loading screen, and a text strip instead of a tutorial.

## 2. Performance vs polish: does market ready cost speed?

**Mostly no.** Most of what makes a game feel finished costs almost no frame time and very few bytes. The
real risk is not polish. It is that the game has no measured frame time, so nobody yet knows how much room
is left.

The budgets as written (`PRODUCT.md`, ADR 0009):

| Budget | Limit | Last measured | State |
|---|---|---|---|
| Initial JS chunk (gzip) | 255,000 B | 256,152 B on `main` (2026-11-25) | **Already over by about 1.2 KB** |
| Total JS (gzip) | about 600 KB | not measured | unknown |
| Low tier triangles | 60k | about 68k (SwiftShader, 2026-11-18) | **Over by about 13%** |
| Low / Medium / High draw calls | 55 / 70 / 85 | 22-28 on Low | plenty of room |
| Runtime textures | Low 150 KB, Medium 300 KB, High 600 KB | broke Low once on 2026-11-20, fixed | at the edge on Low |
| Frame time | 4 ms JS at 4x CPU throttle; tier drops to Low above 20 ms | never measured on a device | unknown |

three.js alone is about 45% of the JS and zod about 88 KB (minified), so the game code itself is not the problem.

**Nearly free polish (do these first):**
- **Sound and music.** The sound effects are made in code (`src/adapters/audio/sfx.ts`), so they cost 0
  bytes of files. One music loop is an audio file of about 300-500 KB. Load it after the first tap and it
  never touches the JS chunk or the frame time.
- **Juice.** Slow motion (`slowmoScale` 0.35, `slowmoSec` 0.4) is already in `src/core/config.ts` and
  just needs switching on. Camera shake and FOV kick already exist. Speed lines, a landing grade ("Clean
  roll!") and a death freeze cost a few hundred bytes and a fraction of a millisecond. Phone vibration costs
  nothing, but it works on Android only. iPhones ignore it.
- **Onboarding and UI.** The lobby, hints, loading screen, medals and finish screen are all HTML and CSS.
  They cost no GPU time and a few KB.

**Polish that costs frame time or bytes (do these later, High tier only):**
- **The "ultra" look:** physical materials, soft shadows, ambient occlusion (GTAO), bloom and smoothing
  (SMAA). The spike says this is fine on an iPhone 13 at best and too heavy for Low Android. It also adds to
  the initial chunk unless it is lazy-loaded.
- **Real 3D models (GLB).** One hero of 5-10k triangles is cheap next to the 110-170k tier caps. The cost is
  bytes, because the model and its textures must fit the texture caps, plus a loader.
- **More houses, clutter and particles.** Each one adds triangles, and Low is already over.

The rule to follow is simple: anything that is HTML, sound or a short code effect can go on every tier.
Anything that adds pixels, lights or triangles goes on High only, after a phone measurement shows room.

## 3. What makes an awesome game, applied to Bhaaag

An awesome small game does one thing that feels great, makes it easy to read, celebrates it with juice, and
gives you a reason to try once more. For Bhaaag:

- **The one loop to bet on:** *aim, fire the hook, slide, brake, land at speed, carry the speed into the next
  roof. If you die, you are back in under a second.* That 10-30 second loop over Newari rooftops at golden
  hour is the game. Nobody else has it. Everything else either serves it or waits.
- **Readable:** the gold, cream and terracotta colour language is already the right idea. Keep it strict.
- **Juicy at five moments:** fire, attach, release, land, die. Today only landing and death get a little
  feedback (a dust ring and a small shake).
- **One more try:** Classic is a time trial with a leaderboard, which is the right hook. It needs medal
  times and a finish screen that puts "retry" under your thumb.
- **First minute without friction:** this is where Bhaaag loses players today (section 1).

**Keep, freeze, hide, cut:**
- **Keep and polish:** Classic on Nagarkot Home, the time trial and the leaderboard.
- **Freeze (no new work, stays visible):** Dragon Chase. The owner's phone test says it loads and plays.
- **Hide for v1 (owner's call):** Hay Run. It is parkour-first, its jump edges are touch-only, the bot cannot
  test it, and it has never been checked on a device. It pulls the game away from the zipline. Keep the
  builder off the public lobby too.
- **Leave hidden:** Home Street, Valley Run, Nagarkot Run, Cloud Village and the L1 Descent. They are fine as
  future content packs once v1 ships.
- **Park:** the hunting spikes (horse, bike, bow, rifle, trails, two-phase) and the ultra look. They are a
  different game (see the flags below).
- **Rethink:** the climbable ladders. They are a new mechanic. For v1, taking the ladder decor off the default
  level removes the broken promise at a fraction of the cost. The owner chose "make them climbable" on
  2026-11-25, so only the owner can change that.

## 4. The finish line: market-ready v1

Ranked. "Art" means models, images or audio from outside the code.

| # | Item | Size | Art? | Check (testable) |
|---|---|---|---|---|
| 1 | **Fix the first two minutes of Nagarkot Home**: stuck on wall edges (T352), camera inside geometry (T351), standing on thin air, and the ladder problem (remove or make climbable, owner's call) | M | No | 5 first-time players on an iPhone 13 each play 10 minutes with zero "stuck", "camera in wall" or "floating" moments, and at least 4 of 5 reach the finish |
| 2 | **Measure frame time on real phones**: an `?fps` overlay showing frame ms and tier, logged in `docs/verify-log.md` | S | No | On iPhone 13 at High, a full run of Nagarkot Home averages 16.7 ms or less (60 fps). On a low-cost Android at Low, it averages 33 ms or less (30 fps) and the tier never drops |
| 3 | **Juice at the five moments**: switch on slow motion at death and near misses, speed lines and FOV at fast slides, a landing grade, Android vibration, and a stronger death and instant-retry beat | S-M | No | The initial chunk grows by 1 KB or less (or the code is lazy-loaded). Asked "was that landing good?", 4 of 5 testers answer correctly without looking at the time |
| 4 | **Teach by doing**: the first anchor pulses with "tap here", the first too-fast slide prompts "hold to brake", and a loading screen shows icon hints (the owner's lobby order, waiting on their reference images) | S-M | Owner's reference images | A first-time player on an iPhone 13 fires the first hook within 15 s of pressing PLAY and brakes on purpose within the first run, without reading any text |
| 5 | **A reason to retry**: bronze, silver and gold times on Classic, plus a finish screen with your time, the next medal, your leaderboard place and a big Retry button | S | No (inline SVG) | After finishing, a player sees the next medal target and is back in a run within 5 s. At least 3 of 5 testers retry without being asked |
| 6 | **Music and a sound mix**: one free (CC0) looping track with a local flavour, loaded after the first tap, with a mute that is remembered | S | Free audio | The initial JS chunk is unchanged. Music starts within 2 s of the first tap on an iPhone, and mute survives a reload |
| 7 | **Hero-model swap** (planned in a separate session; not redone here) | M-L | Yes, a free or CC-BY rigged GLB | The hero GLB loads lazily, is 10k triangles or fewer and 300 KB or less, and item 2's frame times still hold on the iPhone 13. Testers stop calling the hero "a mannequin" |
| 8 | **Ship it and keep it current**: push `main` to gh-pages after every item above, and share the link with 10 strangers | S | No | The live URL reaches the PLAY button within 5 s on an iPhone 13 over 4G, and its build matches `main` |

**Why the hero swap is 7th:** the player looks at the hero all the time, so it is the most visible geometry
gap. But a beautiful hero in a level where you get stuck still loses the player. Fix what breaks the loop
(items 1-2), then what makes it feel good (3-6), then what makes it look good (7).

**Where the ultra look ranks: outside v1, after item 8.** The spike was done on the horse and bike riders,
not on the zipline hero or the rooftops. It also needs a High-only "Ultra" tier and a change to the locked
"stock materials only" rule. One cheap part, the environment-map lighting on High, could ride along with
item 7 if item 2's numbers leave room.

## 5. Habits for a beginner with big ideas

1. **Write the finish line before you build, and put new ideas on a "later" list.** Here every good idea
   became an amendment: 12 in 22 days. The non-goals were lifted piece by piece until nobody could say what
   v1 was. Card T346 ("amend PRODUCT.md") is still open.
2. **Finish one thing before starting the next.** 44 open cards against 18 done, 7 hidden rough levels, and
   a hunting spike started while the default level still had stuck bugs. A rule that helps: never more than
   one "rough" item at a time.
3. **Watch a stranger play on a phone every week, and say nothing.** The only tester so far is the owner, who
   knows every control. The success test has never been measured. Five strangers will teach you more than
   any review, this one included.
4. **Ship to the live link every week.** gh-pages has not moved since 2026-11-20, and PR #61 sits unmerged.
   A game that only lives on a LAN preview is not a product yet.
5. **A spike answers one question by a date, then gets merged or deleted.** The two-phase question is
   unanswered, the ultra look is uncommitted, and `claude/bhaaag-hero-spikes-0a5eiv` is unmerged with no PR.
   Spikes are cheap to start and expensive to leave lying around.

## Flags against `PRODUCT.md`

- **Hero-model swap and ultra look go against written rules.** The non-goals say "no GLB hero model
  (procedural primitives and stock materials)", lean-scope item 4 drops the GLB pipeline, and a locked
  decision says "stock materials only". Both need an owner amendment before they ship.
- **The hunting spikes (horse, bike, bow, rifle, camp, trails) are outside the purpose.** The purpose is a
  zipline rooftop game with exactly two modes. They are dev-only today, so nothing is broken yet, but
  shipping them would mean a new game.
- **Budgets are already broken on `main`:** the initial chunk is about 1.2 KB over the 255,000 B cap, and
  Low triangles are about 68k against a 60k cap.
- **`Users` is "UNCONFIRMED" and the success test is "PROPOSED".** "Market ready" cannot be judged against
  a market that is not named.

## Decisions only the owner can make

1. Who the player is and where they find the game: shared links, web game portals, or social media (the
   PR #61 branch is called `instagram-ready`). Then confirm the success test.
2. The initial-chunk cap: raise it a little, or pay for lazy-loading. The owner said on 2026-11-27 that
   lazy-loading is not needed now, but the cap is already broken, so the two decisions clash.
3. Hide Hay Run for v1, or keep it in the default row.
4. Ladders for v1: climbable (the owner's 2026-11-25 choice) or removed.
5. Amend the non-goals for the GLB hero (item 7) and, later, the High-only ultra tier.
6. Park the hunting spikes until v1 ships.
7. Merge PR #61, and finish the cut-off "remove aim" instruction from 2026-11-25.
