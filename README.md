# SkillSwap — Peer Skill Exchange & Time-Credit Platform

**Roll Number:** `2601030153`

A responsive peer-to-peer skill exchange platform where students teach what they know, learn what they need, and pay each other in time credits instead of money.

## Implemented Features

1. **Skill Marketplace**
   - 14 peer-led skill offers across 6 categories (`Programming`, `Languages`, `Music`, `Design`, `Academics`, `Career`) and 3 skill levels (`Beginner`, `Intermediate`, `Advanced`).
   - Combined search by skill title or mentor name, category and level filters, and sorting by rating, credit cost, or open slots.
   - Automatic `Fully Booked` state when no open future slots remain, and self-booking prevention.
   - Personalized **Recommended for You** suggestions based on categories a member has booked before.

2. **Credit Wallet & Reconciled Ledger**
   - Every member starts with **10 credits**.
   - Balances are derived directly from `startingCredits + sum(ledgerEntries)` so wallet balance and transaction history always reconcile.
   - Full transaction ledger (`booking`, `refund`, `earning`) with timestamps, booking references, running balance, and **CSV export**.

3. **Session Booking & Validation**
   - Multiple time slots over the next 7 days (1 learner per slot) with immediate credit deduction and unique `SS-xxxx` booking confirmation IDs.
   - Enforces all 5 validation rules with clear error messages:
     1. Insufficient credit balance
     2. Taken or past time slots
     3. Maximum 3 active `Booked` sessions per learner
     4. Time overlap with existing active sessions
     5. Self-booking own skill offers

4. **My Sessions, 2-Hour Refund Rule & Ratings**
   - List and 7-day Calendar views with status filtering (`Booked`, `Completed`, `Cancelled`).
   - Cancellation allowed only while `Booked`: 100% refund if ≥ 2 hours before start, or 50% rounded-down refund (`Math.floor(cost * 0.5)`) if < 2 hours before start; reopens the time slot immediately.
   - One-time `1–5` star rating and optional review note on `Completed` sessions, updating the offer's average rating live.

5. **Mentor Desk & Leaderboard**
   - Create new skill offers with validated fields (title, description, category, level, `30`/`60`m duration, `1–5` credit cost, and at least 1 non-overlapping future slot).
   - View learner bookings sorted by start time and mark `Booked` sessions `Completed` only after their scheduled start time (transferring credits to the mentor's wallet).
   - Top Mentors Leaderboard ranked by completed sessions and average ratings.

6. **Persistence & Controls**
   - All offers, bookings, ledger entries, ratings, active member selection, and theme preference (`light`/`dark`) persist across page reloads in `localStorage`.
   - Includes a **Reset Demo** button to restore initial sample data anytime.

## Tech Stack & Local Development

- **Stack:** React 18, TypeScript, Vite, Lucide Icons, Vitest
- **Persistence:** Browser `localStorage` (no sign-in required)

```bash
npm install
npm test        # Run all 12 domain engine tests
npm run build   # Type-check & build production bundle to dist/
npm run dev     # Start local dev server
```

## Short Submission Note

- **Completed Features:** All 5 core modules (Marketplace, Credit Wallet, Session Booking, My Sessions, Mentor Desk), all 5 booking blocks, 2-hour floor-rounded cancellation refunds, one-time ratings, real-time checks, `localStorage` persistence, Reset Demo, plus optional enhancements (personalized recommendations, calendar view, CSV ledger export, mentor leaderboard, and dark mode).
- **AI Tools Used:** Built with Antigravity AI coding assistant.
- **Known Issues:** Data is stored client-side in browser `localStorage` (scoped per browser/device, which meets the standalone frontend specification).
