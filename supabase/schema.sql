-- Run this entire script in Supabase SQL Editor.
create table if not exists public.transactions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check (kind in ('income','expense')), amount numeric(14,2) not null check (amount > 0),
 category text not null, source text, note text, occurred_on date not null default current_date, created_at timestamptz not null default now()
);
create table if not exists public.budgets (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 month text not null, category text not null, limit_amount numeric(14,2) not null check(limit_amount >= 0), unique(user_id,month,category)
);
create table if not exists public.goals (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null, target_amount numeric(14,2) not null check(target_amount > 0), saved_amount numeric(14,2) not null default 0 check(saved_amount >= 0), target_date date, note text
);
create table if not exists public.debts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 person text not null, direction text not null check(direction in ('i_owe','owed_to_me')),
 amount numeric(14,2) not null check(amount > 0), paid_amount numeric(14,2) not null default 0 check(paid_amount >= 0), due_date date, note text
);
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.goals enable row level security;
alter table public.debts enable row level security;
create policy "own transactions" on public.transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own budgets" on public.budgets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own goals" on public.goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own debts" on public.debts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
