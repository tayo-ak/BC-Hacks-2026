# Lumo: an AI pet companion for kids

**BC Hacks 2026 · Team MATD**

> *Little tasks. Big glow.*

Lumo is a Tamagotchi-style AI friend for children aged 6–10. Kids look after Lumo with three buttons, chat with it by voice, earn **Glow** by doing real-life tasks their parent sets, and spend it on a little extra screen time. Parents get a private page with today's tasks and a short summary, **never the chat itself**.

Today Lumo is a **web app that simulates a handheld device**. A dedicated low-cost device is the vision.

**Live demo:** https://bc-hacks-2026.vercel.app (kid device) · https://bc-hacks-2026.vercel.app/parent (parent page)

---

## Contents

- [Features](#features)
- [How Lumo works (the rules)](#how-lumo-works-the-rules)
- [Safety and privacy](#safety-and-privacy)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Using the app](#using-the-app)
- [Scripts](#scripts)
- [Testing](#testing)
- [Deploying](#deploying)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Team workflow](#team-workflow)
- [Demo tips](#demo-tips)
- [Troubleshooting](#troubleshooting)

---

## Features

| Area | What it does |
|---|---|
| **The device** | A handheld casing with three physical buttons: **Feed · Nap · Play** (each gives +3 Friendship, then rests for a few seconds). Tabs on the screen: **Pet · Tasks · Games · Chat**. |
| **Pet tab** | The **Glow** and **Friend** bars, Lumo the bee (32×32 pixel sprites, one per mood), a mood badge (✨ Yay! · 💤 Zzz · 🍎 Snack? · 💧 Needs a hug) and a **Call** button for the connected parent. |
| **Tasks tab** | Tasks set by the parent. **Tapping a task** sends it to the parent (⏳ *Waiting for your grown-up*). When the parent approves it, the child gets **+10 Glow** with a celebration. If the parent says *Not done*, a kind note appears and the child can try again. Each task counts once a day. |
| **Games tab** | Two mini-games: **Catch the Glow** (tap the light on a 3×3 grid) and **Cloud Float** (float Lumo through the gaps). Each round lasts 30 s, gives +10 Friendship and keeps a best score. |
| **Chat tab** | Message bubbles, three starter chips (😂 Joke · 🥱 Bored · 👋 Hi!) and **Hold to talk** (speech-to-text: hold, speak, release). Shows how many free chats are left today. |
| **AI chat** | `POST /api/chat`: OpenAI with a kid-safe prompt, a keyword fallback (also used when offline or without a key) and a privacy filter. It never fails from the app's point of view. |
| **Parent page** (`/parent`) | A 4-digit PIN. Add or remove today's tasks (with one-tap ideas). **Approve** the tasks the child ticked, or mark them **Not done** (so nobody earns Glow for a bed that wasn't made). See what's done today, the **topics** talked about, **Lumo's mood in chats**, and **alerts** (a worry spotted in chat, or "📞 Called you" when the child taps Call). |
| **Saving and sync** | Everything is saved in the browser and **synced between windows**, so the parent page updates within about a second. |

---

## How Lumo works (the rules)

- **Glow is a currency earned in real life.**
  - It only comes from parent tasks: **+10 per task, once the parent approves it**. Ticking a task only sends it to the parent.
  - It **never drifts down** on its own.
  - A new pet starts with **20 Glow** (kept low for the demo, so spending shows).
- **Free every day** (resets at local midnight):
  - **3 game rounds** (shared between both games)
  - **20 chat messages**
- **After the free ones run out:**
  - an extra game round costs **5 Glow**, paid when the round starts;
  - an extra chat message costs **1 Glow**.
- **Out of Glow:** nothing is sent or started. Lumo gently says *"We're out of Glow! Finish a task from your grown-up to earn more"*, with a **Go to Tasks** button.
- **Friendship is time together.**
  - It grows from **Feed / Nap / Play** and from games.
  - It slowly drifts down, but never below 10.
  - Only Friendship affects Lumo's mood. **The pet never dies.**
- **No levels, XP or points.** Nap is one press: a short nap.

All the Glow numbers live in one place: `GLOW` in `lib/contract.js`.

---

## Safety and privacy

- **Safety is always free:**
  - The **Call** button never costs Glow and is never blocked.
  - Worried messages ("I feel sad", "someone hurt me") are **always sent and free**, even at 0 Glow.
  - When Chat is out of Glow, a **📞 Call** link is shown right there.
- **Kid-safe AI:**
  - Short, simple replies.
  - Never asks for or repeats personal information.
  - Never pretends to be a person and never keeps secrets.
  - Refuses scary or dangerous topics kindly.
  - Points the child to a trusted grown-up when something sounds wrong.
- **Privacy filter:** phone numbers and email addresses are hidden **before** a message reaches the AI. The parent's phone number is never sent to the AI.
- **The parent sees labels, never the chat:**
  - a topic word from a fixed list;
  - a mood count;
  - an alert category with the time.

  The child's words are never stored for the parent.
- **The parent PIN is demo-level.** It's stored as a hash in this browser only. It keeps a child out; it isn't real security.

---

## Getting started

### Requirements

- **Node.js 20.9 or newer** (required by Next.js 16) and npm.
- **Chrome** (recommended), Edge or Safari for **Hold to talk**. Speech-to-text needs a microphone and a secure page (`localhost` or `https`).
- *Optional:* an **OpenAI API key** for real AI replies. Without one, Lumo uses friendly pre-written replies.

### Install and run

```bash
git clone https://github.com/tayo-ak/BC-Hacks-2026.git
cd BC-Hacks-2026
npm install
npm run dev
```

Then open:

- **Kid device:** http://localhost:3000
- **Parent page:** http://localhost:3000/parent. Open it in a second window of the same browser. The first time, you choose a 4-digit PIN.

To try a production build locally:

```bash
npm run build
npm start          # http://localhost:3000
```

---

## Configuration

**AI key (optional):**

```bash
cp .env.local.example .env.local
```

Then edit `.env.local`:

```
OPENAI_API_KEY=sk-...        # leave empty to use the pre-written replies
OPENAI_MODEL=                # optional, defaults to gpt-4o-mini
```

- **Restart `npm run dev`** after changing it.
- **Never commit `.env.local`.** It's git-ignored.
- The key is only used on the server and never reaches the browser.

**URL options:**

| Option | What it does |
|---|---|
| `?speed=real` | Everyday timing. The default is **demo timing**, so hunger, naps and Friendship drift are visible within a few minutes. |
| `?reset=1` | A fresh pet (keeps the parent's tasks and contact). Holding the **LUMO** logo for 5 s does the same. |

---

## Using the app

1. **Look after Lumo:** press **Feed**, **Nap** or **Play** on the device. Watch the Friend bar and the mood change.
2. **Do a task:** open **Tasks** and tap a task. It waits for the parent (⏳). On `/parent`, tap **Approve**: the kid device shows +10 Glow and a celebration. Or tap **Not done**: the kid sees a kind "try again" note.
3. **Play:** open **Games**, pick a game, press **Start**. The first 3 rounds a day are free; after that a round costs 5 Glow.
4. **Chat:** open **Chat**, tap a chip or hold **Hold to talk** and speak. The first 20 messages a day are free.
5. **Parent view:** in a second window, open `/parent` and enter your PIN. Add a task, then watch it appear on the kid device. Approve or send back the tasks the child ticked. Tap **Call** on the kid device, and "📞 Called you" appears under Alerts.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server at http://localhost:3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Run all tests once (Vitest) |
| `npm run lint` | ESLint (Next.js + React Hooks rules) |
| `node scripts/sprites/build.mjs` | Rebuild the pet sprites in `public/pet/` from the letter grids in `scripts/sprites/grids/` |

---

## Testing

```bash
npm test
```

There are about 380 tests (Vitest + React Testing Library + jsdom). They cover:

- the pet rules (`lib/petEngine.js`);
- the Glow currency, including that **safety messages and Call are never charged**;
- saving and syncing;
- the chat route, the fallback and the privacy filter;
- the kid-safe prompt;
- the parent page and PIN;
- both games;
- speech (with a fake speech engine);
- the sprites.

Timers and dates are faked, so the tests are fast and repeatable. Before opening a PR, `npm test`, `npm run lint` and `npm run build` must all pass.

---

## Deploying

The app is deployed on **Vercel**, which redeploys `main` automatically on every merge. Every PR also gets a preview link.

To deploy your own copy:

1. Import the GitHub repo into Vercel. It detects Next.js, so no settings are needed.
2. Optional: add `OPENAI_API_KEY` (and `OPENAI_MODEL`) under **Settings → Environment Variables** for Production and Preview, then **Redeploy**.
3. Set a **spending limit** on the OpenAI key, because the demo link is public.

---

## Tech stack

- **Next.js 16** (App Router) + **React 19**, plain JavaScript
- **CSS Modules** with a small pastel palette (`app/globals.css`), the **Silkscreen** pixel font and `cqw` units, so the screen scales on any device
- **OpenAI** (`gpt-4o-mini` by default) through a Next.js route handler
- **Web Speech API** for Hold to talk
- **localStorage** + the `storage` event for saving and syncing windows (no database)
- **Vitest**, **React Testing Library** and **jsdom** for tests
- **Vercel** for hosting

---

## Project structure

```
app/
  page.js                 the kid device (renders <PetApp />)
  api/chat/route.js       POST /api/chat (AI + fallback + privacy filter)
  parent/                 the parent page at /parent (PIN, tasks, today's summary)
  globals.css             the palette and page styles
components/
  PetApp.jsx              calls usePet() once and wires the device
  Device.jsx              casing, Feed / Nap / Play, hidden logo-hold reset
  Screen.jsx              tabs + loading state
  OutOfGlow.jsx           the "out of Glow" message (+ Go to Tasks / Call)
  RewardBurst.jsx         the "+10 GLOW / FRIEND" celebration
  icons.jsx               shared line icons
  tabs/                   PetTab, TasksTab, GamesTab, ChatTab (+ pet/, chat/ pieces)
  games/                  Catch the Glow, Cloud Float
lib/
  contract.js             the shared agreement: rules, GLOW numbers, usePet() shape, chat API
  petEngine.js            ALL pet rules as pure functions (care, moods, tasks, games, Glow)
  petStore.js             the live copy: 1 s clock, saving, window sync
  storage.js              localStorage load/save (defensive)
  usePet.js               the hook every screen uses
  useSpeech.js            speech-to-text for Hold to talk
  chatFallback.js         keyword replies + "needs a grown-up" detection
  prompt.js               Lumo's kid-safe system prompt
  activities.js           games + task ideas
  dayLog.js               today's summary for the parent (labels only, never the chat)
  parentPin.js            the demo-level parent PIN
public/pet/               Lumo's sprites (<mood>.png, idle.png), 32×32
scripts/sprites/          the sprite letter grids + build script
docs/design/              the designer's mockups and notes
tests/                    Vitest + React Testing Library
```

`lib/contract.js` is the source of truth for both developers. Read it before changing data or the chat API, and change it only after agreeing together.

---

## Team workflow

- **Dev A (UI):** `components/`, `app/page.js`, `app/layout.js`, `app/globals.css`, on the `ui` branch.
- **Dev B (AI & logic):** `lib/`, `app/api/`, `app/parent/`, on the `logic` branch.
- **Branches:** work only on your own branch. Every 1–2 hours, pull `main` into it and open a **small PR into `main`**. Vercel redeploys `main`, so `main` must always work.
- **Never commit the API key.** It lives in `.env.local` and in Vercel's settings.
- **Design rules:**
  - palette CSS variables only (`app/globals.css`);
  - the Silkscreen font;
  - Soft Alert red only for big or bold text and small accents;
  - chat text at least 16px.

---

## Demo tips

- **Use Chrome** on the Vercel (HTTPS) link or localhost. **Grant microphone permission beforehand** by holding *Hold to talk* once. The chips are the backup.
- **Right before going on stage,** hold the **LUMO** logo for 5 s (or open `?reset=1`) for a fresh pet with 20 Glow.
- **Parent view:** use two windows side by side in the same browser. **Choose the parent PIN beforehand** and tell the team.
- **Show the Glow loop:** tick a task on the kid device (⏳ waiting), **approve it on the parent page** (+10 Glow and a celebration on the kid device), play a paid round (−5), then show the gentle "out of Glow" message. Show **Not done** too: the kid gets a kind "try again" note, with no Glow for a bed that wasn't made.
- **Show safety:** at 0 Glow, say "I feel sad". It still goes through, and the Call button lights up.
- **The parent contact is fictional** (a 555 number). On a laptop, tapping **Call** only shows the "Called you" alert, so tap it to show the parent view, not to make a real call.
- **Lumo is a software prototype that simulates the device.** The hardware is shown only as a concept.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| **"I can't hear you"** or Hold to talk does nothing | Use Chrome, Edge or Safari on `localhost` or `https`, and allow the microphone (the lock icon in the address bar). Firefox has no speech-to-text, so use the chips. |
| **Chat gives generic replies** | No AI key, or the AI is unreachable, so the pre-written fallback is answering. Set `OPENAI_API_KEY` in `.env.local` (or Vercel) and restart or redeploy. |
| **The parent page doesn't update** | Both windows must be in the **same browser** (they share saved data). A private window doesn't share it. |
| **Forgot the parent PIN** | Tap **Forgot PIN?** on the PIN screen. It clears the PIN, the parent's tasks and today's summary, but keeps the Call contact. |
| **Want a completely fresh start** | Open `?reset=1`, or clear the site's data in the browser settings. |
| **`npm run dev` fails on an old Node** | Install Node.js 20.9 or newer. |
