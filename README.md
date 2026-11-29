# Lumo: an AI pet companion for kids

**BC Hacks 2026 · Team MATD**

Lumo is a Tamagotchi-style AI friend for children aged 6–10. Kids look after Lumo with three buttons, chat with it by voice, do real-life tasks their grown-up sets, and play short games. Today it's a **web app that simulates a handheld device**; a dedicated low-cost device is the vision.

> *Little tasks. Big glow.*

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Vitest (~1 s)
npm run lint
npm run build
```

**AI key (optional):** copy `.env.local.example` to `.env.local` and set `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`, default `gpt-4o-mini`). Restart `npm run dev` after changing it. **Never commit `.env.local`.** On Vercel, add the same variables under *Settings → Environment Variables* and redeploy. Without a key, chat uses friendly pre-written replies, so the demo still works.

**URL options:** `?speed=real` uses everyday timing (the default is demo timing, so changes are visible within a 3-minute demo) · `?reset=1` gives a fresh pet. Holding the **LUMO** logo for 5 s also resets the pet (both keep the parent's tasks and contact).

## What works today

| Area | What it does |
|---|---|
| **Device** | Handheld casing with three physical buttons: **Feed · Nap · Play** (each gives +3 Friendship, then rests for a few seconds). Tabs on the screen: **Pet · Tasks · Games · Chat**. |
| **Pet tab** | **Glow** and **Friend** bars (both drift down over time but never below 10), the pet with a mood badge (✨ Yay! · 💤 Zzz · 🍎 Snack? · 💧 Needs a hug), and a **Call** button for the one connected parent. |
| **Chat tab** | Message bubbles, three starter chips (😂 Joke · 🥱 Bored · 👋 Hi!), and **Hold to talk** (speech-to-text in Chrome/Edge/Safari; hold, speak, release). |
| **Chat backend** | `POST /api/chat`: OpenAI with a kid-safe prompt, a keyword fallback (also offline), and a privacy filter (phone numbers and emails are hidden before anything reaches the AI). It never fails from the app's point of view. |
| **Saving** | Everything is saved in the browser (`localStorage`) and **synced between tabs**, so a second window (the parent view) updates within ~1 s. |

**Coming next:** the Tasks tab ("I did it!" → Glow) with a reward celebration, the **Catch the Glow** game, and the parent page (`/parent`, PIN, tasks, daily summary, concern alerts). See the [open issues](https://github.com/tayo-ak/BC-Hacks-2026/issues); the parent app is tracked in #16.

## How the pet works (rules)

- **Glow** = real life: it grows **only from tasks set by a grown-up**.
- **Friendship** = time together: it grows from **Feed / Nap / Play** and from **mini-games**.
- Both bars slowly drift down but **never below 10**. The pet never dies.
- **Nap** is one press (a short nap). There are no levels, XP or points.
- The child can call **one connected parent**. Their phone number is never sent to the AI.

## Project structure

```
app/
  page.js                 the kid device (renders <PetApp />)
  api/chat/route.js       POST /api/chat (AI + fallback + privacy filter)
  parent/                 the grown-ups page at /parent (PIN, tasks, today's summary)
components/
  PetApp.jsx              calls usePet() once and wires the device
  Device.jsx              casing, Feed / Nap / Play, hidden logo-hold reset
  Screen.jsx              tabs + loading state
  icons.jsx               shared line icons
  tabs/                   PetTab, TasksTab, GamesTab, ChatTab (+ pet/, chat/ pieces)
  games/                  Catch the Glow, Cloud Float
  RewardBurst.jsx         the "+10 GLOW / FRIEND" celebration
lib/
  contract.js             the shared agreement: constants, timing, usePet() shape, chat API
  petEngine.js            ALL pet rules as pure functions (drift, care, moods, tasks, games)
  petStore.js             the live copy: 1 s clock, saving, tab sync (useSyncExternalStore)
  storage.js              localStorage load/save (defensive)
  usePet.js               the hook every screen uses
  useSpeech.js            speech-to-text for Hold to talk
  chatFallback.js         keyword replies + "needs a grown-up" detection
  prompt.js               Lumo's kid-safe system prompt
  activities.js           games + task ideas
  dayLog.js               today's summary for the parent (labels only, never the chat)
  parentPin.js            the demo-level parent PIN
tests/                    Vitest + React Testing Library (setup.js = shared jsdom stand-ins)
public/pet/               the designer's sprites go here (<mood>.png, idle.png)
```

`lib/contract.js` is the source of truth for both developers: read it before changing data or the chat API, and change it only after agreeing together.

## Team workflow

- **Dev A (UI):** `components/`, `app/page.js`, `app/layout.js`, `app/globals.css`, on the `ui` branch.
- **Dev B (AI & logic):** `lib/`, `app/api/`, on the `logic` branch.
- Work only on your own branch. Every 1–2 hours, pull `main` into it and open a **small PR into `main`**. Vercel redeploys `main` automatically, so `main` must always work.
- Before a PR: `npm test`, `npm run lint` and `npm run build` must pass.
- Design rules: palette CSS variables only (`app/globals.css`), Silkscreen font, Soft Alert red only for big/bold text or small accents, chat text at least 16px.

## Demo tips

- Present from **Chrome** on the Vercel (HTTPS) link or localhost. **Grant microphone permission beforehand** by holding *Hold to talk* once. The chips are the backup.
- Right before going on stage, **hold the LUMO logo for 5 s** (or open `?reset=1`) for a fresh pet.
- For the parent view, use two windows side by side in the same browser (it syncs automatically).
- The seeded parent contact uses a fictional 555 number, so don't tap **Call** on a laptop in front of judges.
- Lumo is a **software prototype that simulates the device**; hardware is shown only as a concept.
