# BC-Hacks-2026
Team MATD -> BC Hacks submission

## AI Pet Companion

Tamagotchi-style AI friend for children (Next.js App Router, JavaScript).

```bash
npm install
npm run dev   # http://localhost:3000
```

- `components/`, `app/page.js`, `app/layout.js`, `app/globals.css`: Dev A (UI, `ui` branch)
- `lib/`, `app/api/`: Dev B (AI & logic, `logic` branch)
- `public/pet/`: designer's art
- `lib/contract.js`: shared, change only after agreeing together

The OpenAI key goes in `.env.local` (gitignored) and in Vercel's Environment Variables. Never commit it.
