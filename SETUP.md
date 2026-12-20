# Personal Finance Manager 2027 (LKR)

A Next.js + Supabase starter application for irregular income, daily expenses, 20% monthly savings planning, budgets, goals, debts and Excel/PDF exports.

## 1. Install prerequisites
- Install Node.js LTS (20.9+ recommended): https://nodejs.org/
- Install Visual Studio Code: https://code.visualstudio.com/
- Create a free Supabase project: https://supabase.com/dashboard

## 2. Create the cloud database
1. Open your Supabase project.
2. Go to SQL Editor -> New query.
3. Paste and run the complete `supabase/schema.sql` file.
4. In Authentication -> Providers, enable Email. For easiest initial testing, you may disable email confirmation; enable it before public production use.

## 3. Configure the application
1. Open this folder in VS Code.
2. Copy `.env.example` to `.env.local`.
3. In Supabase -> Project Settings -> API, copy Project URL and the publishable/anon key into `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

Never put a Supabase `service_role` key in a browser application or commit secrets to GitHub.

## 4. Run locally
Open VS Code terminal in this folder and run:

```bash
npm install
npm run dev
```

Open http://localhost:3000, create an account and sign in.

## 5. Deploy to Vercel
1. Push the project to a private GitHub repository.
2. Import the repository at https://vercel.com/new.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` under Vercel Project -> Settings -> Environment Variables.
4. Deploy. Add the deployed URL to Supabase Authentication -> URL Configuration -> Site URL and Redirect URLs.

## Savings calculation
The app calculates the monthly target as 20% of all income transactions whose dates fall in the current calendar month. It does not transfer money or treat the target as an actual bank transfer. Available balance = current-month income - 20% target - current-month expenses.

## Important limitations / next improvements
- This starter includes email/password authentication, RLS-protected cloud records, transaction entry/deletion, monthly budgets, goal creation, debt recording, and Excel/PDF exports.
- Debt repayment editing, goal contribution editing, transaction editing, actual savings-transfer reconciliation, recurring expenses, multi-month/year filters and charts should be added before treating this as a fully featured accounting product.
- Set a strong password, enable email confirmation, configure backups in Supabase, and test account isolation before storing sensitive financial records.
