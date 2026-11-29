# Design mockups

Reference mockups from the team. They show **look and layout**. Where a mockup and a team decision disagree, **the decision wins** (see the table below and `lib/contract.js`). These are JPG mockups: the real sprites and icons still need to be exported as PNGs (issues #27, #34).

| File | What it shows | Issue |
|---|---|---|
| `kid-pet.jpg` | Kid device, Pet tab with the bee, Glow/Friend bars, small call icon, and the "Take care of Lumo" legend | #27, #30 |
| `kid-pet-family.jpg` | Kid device, Family screen: call buttons, messages from parents, quick replies | #32 [Later] |
| `kid-tasks.jpg` | Kid device, Tasks tab: "Today 2/3 done" checklist | #29 |
| `kid-games.jpg` | Kid device, Games tab: **Catch the Glow** (3×3 tap the light, Score / Best) | #28 |
| `kid-chat.jpg` | Kid device, Chat tab: "Ask Lumo", Talk pill, chips | (kept current design) |
| `lumo-sprite-sheet.jpg` | Lumo the bee: 32×32 sprite, palette, 6 expressions, 2-frame animations | #27 |
| `hungry.jpg` | Lumo hungry (dim peach belly, apple thought bubble) | #27 |
| `app-logo.jpg` | "Lumo Family" app icon, logo lockup, tagline "Little tasks. Big glow." | #34 |
| `parent-home.jpg` | Parent app home: child's Lumo card, Glow/Friend, today's tasks, location card | #16, #18, #19 |
| `parent-tasks.jpg` | Parent app tasks: approve, quick add, custom task form | #20 |
| `parent-location.jpg` | Parent app "Where's Lumo?" map (mock only) | #23 |

## Decisions: what we kept vs. changed from the mockups

| Mockup shows | Decision |
|---|---|
| Pet tab bars at the **bottom**, no numbers | **Keep current:** bars at the top with numbers, Call pill at the bottom |
| Middle button **SLEEP** toggle ("press again to wake"), Play "costs Glow" | **Keep NAP** (one press), Play is free |
| "Feed · Glow goes up" (legend) | **Glow grows only from parent tasks.** Feed / Nap / Play give **Friendship** |
| **Call Mum** and **Call Dad** | **One connected parent** (`contacts[0]`) |
| Family messages + quick replies | **[Later]** (#32) |
| Chat: Talk pill at the top, chips "7 × 8?", "A joke", "Sky?" | **Keep current:** Hold to talk at the bottom, chips 😂 Joke / 🥱 Bored / 👋 Hi! |
| Games: Catch the Glow | **Build now** (#28). Dev B's Cloud Float later (#31) |
| Expressions Happy, Curious, Sleepy, Sad, Excited, Angry | **Keep the contract moods.** Files: Curious → `talking.png`, Happy/Sad/Excited/Sleepy keep their names, Idle → `idle.png`, `hungry.png` from `hungry.jpg` (pet only, no bubble); Angry unused |
| Parent app: Lumo points + Level 4, several children, points/icons/times per task | **Not now:** no points or levels, one child, simple task titles (#33 [Later]) |
| Location map, "Safe at school" | **Mock data only**, no real location (#23) |
| Physical device | **Concept only** for the pitch; the demo is a software prototype (#42) |

## Sprites in the app (public/pet/)

The 7 PNGs are cut from these JPGs as 32×32 letter grids in `scripts/sprites/grids/` and built with `node scripts/sprites/build.mjs`. The big Lumo and `hungry.jpg` crop cleanly. The 5 small expressions were blurry in the JPG and are **hand-fixed approximations**.

**Still needed from the designer:**
- Exact 32×32 PNGs with transparent backgrounds (no scaling, no JPG), using only the 8 palette colours, for: `idle`, `happy`, `sad`, `sleepy`, `excited`, `talking` (Curious), `hungry`.
- **Two frames** for each animation: `idle-1/2`, `sleep-1/2`, `happy-1/2` (dance). The sheet shows only one frame each.
