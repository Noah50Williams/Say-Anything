# Say Anything! — starter project

A mobile-first multiplayer party-game starter built with React, Vite, and Supabase.

## Included
- Create a four-letter room code and join an existing room
- 3–8 player lobby
- Rotating judge
- Judge chooses one of three randomly selected prompts
- Non-judge players submit answers
- Players allocate two prediction tokens (split or stack)
- Judge locks in the winning answer
- Basic leaderboard and automatic score calculation
- Supabase Realtime room updates

## Important prototype note
This is a **development starter**, not a secure public launch build. The included SQL policies allow anonymous users to read and update the entire JSON game state. That means private answers are not protected from a determined player, and a modified client could tamper with scores. Before sharing publicly, move game actions into validated Supabase RPC functions or an Edge Function, enforce player/host/judge permissions server-side, and reveal answers only at the correct phase.

The current prototype also uses a simple shared-row update approach. Simultaneous updates can overwrite one another; robust turn/action RPCs should be added before release.

## Setup

### 1. Create the Supabase table
1. Open your Supabase project.
2. Open **SQL Editor**.
3. Choose **New query**.
4. Open `supabase/setup.sql`, copy all of it, paste it into the SQL editor, and run it.

### 2. Add the project keys
1. In Supabase, open **Project Settings → API** (or **Connect**).
2. Copy the Project URL.
3. Copy the publishable key (or legacy anon key).
4. In the project folder, duplicate `.env.example` and rename the copy to `.env`.
5. Fill in the values:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

Do not use a `service_role` or secret key in this file.

### 3. Run locally
Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open the local address Vite prints.

### 4. Deploy
Push the project to a GitHub repository, import that repository into Vercel, and add the two environment variables from `.env` in Vercel Project Settings → Environment Variables. Deploy.

## Game rules currently implemented
- 3–8 players.
- The judge rotates each round.
- The judge chooses one prompt from three choices.
- The judge does not submit an answer.
- Every other player submits one answer.
- Each player other than the judge gets two prediction tokens and may split or stack them.
- The judge privately selects a favorite answer while the other players place prediction tokens.
- The answer author gets 1 point; each token correctly placed on the winning answer earns 1 point; the judge earns 1 point per token on the winning answer, capped at 3.

## Known next-build tasks
- Protect the judge's private pick and answer/vote state server-side before public release.
- Prevent duplicate/invalid actions and handle ties.
- Add host controls for ending a game and removing players.
- Add robust private answer handling, secure scoring, reconnection, and simultaneous action handling.
- Add a full question bank and moderation/reporting controls.
