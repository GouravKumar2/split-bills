# Split Bills — Assessment INT-03

Friends share expenses on a trip. Anyone can pay, the app works out who owes whom.

- **Assessment ID:** INT-03 (jStack Full Stack Intern)
- **Database:** PostgreSQL (plain SQL with the `pg` library, no ORM)
- **Stack:** Node.js + Express (backend), React + Vite (frontend), JavaScript
- **Bonus features done:** Settle up, "who pays whom" suggestions, unit tests, mobile-friendly layout

## Project structure

```
backend/
  src/schema.sql   database tables
  src/seed.js      creates tables + 3 demo users (one command)
  src/money.js     split, balance and suggestion maths (pure functions)
  src/auth.js      POST /login + the JWT check middleware
  src/groups.js    all group / expense / settlement routes
  src/app.js       wires Express together + error handler
  src/server.js    starts the server
  test/            unit tests for money.js
frontend/
  src/api.js       fetch wrapper (adds the token, throws readable errors)
  src/money.js     paise <-> rupees helpers
  src/pages/       Login, Groups, Group pages
```

## How to run

You need **Node.js 18+** and a running **PostgreSQL**.

### 1. Create an empty database
```
createdb splitbills
```
(or use a free cloud one such as Neon / Supabase and copy its connection string).

### 2. Backend
```
cd backend
npm install
cp .env.example .env      # then edit DATABASE_URL (user/password) and JWT_SECRET
npm run seed              # creates the tables and 3 demo users
npm start                 # API on http://localhost:4000
```
Run the unit tests with `npm test`.

### 3. Frontend (in a second terminal)
```
cd frontend
npm install
npm run dev               # opens on http://localhost:5173
```
The Vite dev server forwards `/api/...` calls to the backend on port 4000.

### Demo logins
`amit@example.com`, `riya@example.com`, `karan@example.com` — password `password123` for all.
(`npm run seed` again wipes all data and starts fresh.)

## API

All routes except `/login` need the header `Authorization: Bearer <token>`.
All amounts are integer **paise** (90000 = ₹900.00).

| Method | Route | What it does |
|---|---|---|
| POST | `/login` | `{email, password}` returns `{token, user}` |
| GET | `/users` | the seeded users (for the "create group" form) |
| POST | `/groups` | `{name, memberIds}` creates a group (creator auto-added, min 2 members) |
| GET | `/groups` | groups I belong to |
| GET | `/groups/:id` | members + balances, expenses (newest first), settlements, suggestions |
| POST | `/groups/:id/expenses` | `{description, amount, paidBy}` splits equally among members |
| POST | `/groups/:id/settlements` | `{from, to, amount}` records a payment (bonus) |

Errors: `400` invalid input (body is `{ "error": "message" }`), `401` not logged in, `403` not a group member, `404` group not found.

## Assumptions

- Login is by email + password; passwords are stored hashed (bcrypt). No registration.
- Amount must be a whole number of paise from 100 (₹1) to 10,000,000 (₹1,00,000).
- Expenses are split equally among **all members**. Members can't be added after a group is created, so old expenses never change meaning.
- The "Mark as paid" button records exactly the suggested payment. Any member can record a payment between two members.
- Expenses and settlements can't be edited or deleted (kept simple).

## Answers to the questions

**1. How do you split an amount that doesn't divide equally, and why must the shares add up exactly?**
I use integer division. Every member gets `floor(amount / n)` paise, and the leftover paise (`amount % n`, always less than `n`) are handed out one each to the first few members. So ₹100.00 (10000 paise) among 3 is 3334 + 3333 + 3333. The shares must add up exactly because the expense total is what really got paid. If the shares added up to 1 paise more or less, money would appear or disappear, balances would no longer sum to zero, and people could never fully settle up.

**2. Do you store balances or calculate them from expenses each time? What is the trade-off?**
I calculate them every time from the expenses, their shares and the settlements. The advantage is that there is only one source of truth, so a balance can never get out of sync with the expenses. The disadvantage is speed: the work grows with the number of expenses, so a group with thousands of expenses would load slower. For a trip among friends that is tiny. If it ever got slow, I would store running balances and update them in the same database transaction as each new expense.

## What I skipped / would improve with more time

- Unequal splits (percentage or exact amounts), and editing or deleting expenses.
- Adding members to a group later.
- Backend integration tests for the routes (only the money maths has unit tests).
- Pagination for long expense lists, and refresh tokens instead of a plain 8-hour JWT.
