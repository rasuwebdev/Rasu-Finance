
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Download, Plus, Wallet, TrendingUp, TrendingDown, PiggyBank, Target, CreditCard, LayoutDashboard, LogOut, Eye, EyeOff } from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

type Tx = {
  id: string;
  kind: 'income' | 'expense';
  amount: number;
  category: string;
  source: string | null;
  note: string | null;
  occurred_on: string;
};

type Goal = {
  id: string;
  name: string;
  target_amount: number;
  saved_amount: number;
  target_date: string | null;
  note: string | null;
  completed_at?: string | null;
};

type Debt = {
  id: string;
  person: string;
  direction: 'i_owe' | 'owed_to_me';
  amount: number;
  paid_amount: number;
  due_date: string | null;
  note: string | null;
};

type Budget = {
  id: string;
  month: string;
  category: string;
  limit_amount: number;
};

const money = (n: number) =>
  new Intl.NumberFormat('en-LK', {
    style: 'currency',
    currency: 'LKR',
    maximumFractionDigits: 2
  }).format(n);

// Use the user's local calendar date (Sri Lanka), not UTC.
const today = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const monthNow = () => today().slice(0, 7);

const categories = [
  'Design work',
  'Social media promotion',
  'YouTube',
  'Other income',
  'Food',
  'Transport',
  'Mobile & internet',
  'University',
  'Shopping',
  'Bills',
  'Personal',
  'Other expense'
];

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState('Dashboard');
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'Daily' | 'Weekly' | 'Monthly' | 'Yearly' | 'Custom'>('Monthly');
  const [analyticsFrom, setAnalyticsFrom] = useState(today().slice(0, 7) + '-01');
  const [analyticsTo, setAnalyticsTo] = useState(today());
  const [tx, setTx] = useState<Tx[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [customCategories, setCustomCategories] = useState<{ id: string; name: string; kind: 'income' | 'expense' }[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [showLifetimeTotals, setShowLifetimeTotals] = useState(false);

  const [kind, setKind] = useState<'income' | 'expense'>('income');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Design work');
  const [source, setSource] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today());
  const [newCategory, setNewCategory] = useState('');

  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('0');
  const [goalDate, setGoalDate] = useState('');

  const [person, setPerson] = useState('');
  const [direction, setDirection] = useState<'i_owe' | 'owed_to_me'>('i_owe');
  const [debtAmount, setDebtAmount] = useState('');
  const [dueDate, setDueDate] = useState('');

  const [budgetCategory, setBudgetCategory] = useState('Food');
  const [budgetLimit, setBudgetLimit] = useState('');
  const [budgetMonth, setBudgetMonth] = useState(monthNow());

  // AUTHENTICATION
  useEffect(() => {
    if (!supabase) {
      setAuthChecking(false);
      return;
    }

    let mounted = true;
    const client = supabase;

    async function initializeAuth() {
      const { data, error } = await client.auth.getSession();

      if (!mounted) return;

      if (error) {
        setAuthMsg(error.message);
        setSession(null);
      } else if (data.session?.user.is_anonymous) {
        await client.auth.signOut();
        if (mounted) setSession(null);
      } else {
        setSession(data.session);
      }

      if (mounted) setAuthChecking(false);
    }

    void initializeAuth();

    const {
      data: { subscription }
    } = client.auth.onAuthStateChange((_event, newSession) => {
      if (newSession?.user.is_anonymous) {
        setSession(null);
        void client.auth.signOut();
        return;
      }

      setSession(newSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // LOAD DATABASE RECORDS
  async function load() {
    const client = supabase;

    if (!client || !session?.user) return;

    setLoading(true);

    const uid = session.user.id;

    const [a, b, c, d, e] = await Promise.all([
      client.from('transactions')
        .select('*')
        .eq('user_id', uid)
        .order('occurred_on', { ascending: false }),

      client.from('goals')
        .select('*')
        .eq('user_id', uid),

      client.from('debts')
        .select('*')
        .eq('user_id', uid),

      client.from('budgets')
        .select('*')
        .eq('user_id', uid),

      client.from('categories')
        .select('id,name,kind')
        .eq('user_id', uid)
        .order('name')
    ]);

    if (a.error || b.error || c.error || d.error || e.error) {
      setMessage(
        [a.error, b.error, c.error, d.error, e.error]
          .filter(Boolean)
          .map(x => x?.message)
          .join(' | ')
      );
    }

    setTx((a.data || []) as Tx[]);
    setGoals((b.data || []) as Goal[]);
    setDebts((c.data || []) as Debt[]);
    setBudgets((d.data || []) as Budget[]);
    setCustomCategories((e.data || []) as { id: string; name: string; kind: 'income' | 'expense' }[]);

    setLoading(false);
  }

  useEffect(() => {
    if (session) void load();
  }, [session]);

  // MONTHLY CALCULATIONS
  const currentTx = tx.filter(t =>
    t.occurred_on.startsWith(monthNow())
  );

  const income = currentTx
    .filter(t => t.kind === 'income')
    .reduce((s, t) => s + Number(t.amount), 0);

  const expense = currentTx
    .filter(t => t.kind === 'expense')
    .reduce((s, t) => s + Number(t.amount), 0);

  const savings = income * 0.20;
  const balance = income - savings - expense;

  // ALL-TIME totals: allocate 20% of each month's recorded income to savings.
  // Transfers between the user's own bank accounts should not be recorded as expenses.
  const allTimeIncomeByMonth = tx
    .filter(t => t.kind === 'income')
    .reduce((acc, t) => {
      const month = t.occurred_on.slice(0, 7);
      acc[month] = (acc[month] || 0) + Number(t.amount);
      return acc;
    }, {} as Record<string, number>);
  const allTimeIncome = Object.values(allTimeIncomeByMonth)
    .reduce((sum, value) => sum + value, 0);
  const allTimeExpense = tx
    .filter(t => t.kind === 'expense')
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const allTimeSavings = Object.values(allTimeIncomeByMonth)
    .reduce((sum, monthlyIncome) => sum + monthlyIncome * 0.20, 0);
  const allTimeAvailable = allTimeIncome - allTimeExpense - allTimeSavings;

  const analyticsRange = (() => {
    const end = new Date();
    const start = new Date();
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    if (analyticsPeriod === 'Custom') return { from: analyticsFrom, to: analyticsTo };
    if (analyticsPeriod === 'Daily') return { from: today(), to: today() };
    if (analyticsPeriod === 'Weekly') {
      start.setDate(start.getDate() - 6);
    } else if (analyticsPeriod === 'Monthly') {
      start.setDate(1);
    } else {
      start.setMonth(0, 1);
    }
    return { from: iso(start), to: iso(end) };
  })();
  const analyticsTx = tx.filter(t => t.occurred_on >= analyticsRange.from && t.occurred_on <= analyticsRange.to);
  const analyticsIncome = analyticsTx.filter(t => t.kind === 'income').reduce((sum, t) => sum + Number(t.amount), 0);
  const analyticsExpense = analyticsTx.filter(t => t.kind === 'expense').reduce((sum, t) => sum + Number(t.amount), 0);
  const analyticsNet = analyticsIncome - analyticsExpense;
  const expenseByCategory = Object.entries(analyticsTx.filter(t => t.kind === 'expense').reduce((acc, t) => {
    acc[t.category] = (acc[t.category] || 0) + Number(t.amount);
    return acc;
  }, {} as Record<string, number>)).sort((a, b) => b[1] - a[1]);
  const maxCategoryExpense = Math.max(1, ...expenseByCategory.map(([, value]) => value));

  // SIGN IN
  async function signIn(e: React.FormEvent) {
    e.preventDefault();

    const client = supabase;
    if (!client) return;

    setAuthLoading(true);
    setAuthMsg('');

    const { error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password
    });

    setAuthLoading(false);

    if (error) {
      setAuthMsg(error.message);
    }
  }

  // CREATE ACCOUNT
  async function signUp() {
    const client = supabase;
    if (!client) return;

    if (!email.trim() || password.length < 6) {
      setAuthMsg('Enter a valid email and a password of at least 6 characters.');
      return;
    }

    setAuthLoading(true);
    setAuthMsg('Creating your account...');

    // Remove any existing anonymous session.
    const { data: current } = await client.auth.getSession();

    if (current.session?.user.is_anonymous) {
      const { error: logoutError } = await client.auth.signOut();

      if (logoutError) {
        setAuthMsg(logoutError.message);
        setAuthLoading(false);
        return;
      }
    }

    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password
    });

    setAuthLoading(false);

    if (error) {
      setAuthMsg(error.message);
      return;
    }

    if (data.session) {
      setAuthMsg('Account created successfully!');
    } else {
      setAuthMsg(
        'Registration successful! Check your email to confirm your account, then sign in.'
      );
    }
  }

  // ADD TRANSACTION
  async function addTx(e: React.FormEvent) {
    e.preventDefault();

    const client = supabase;
    if (!client || !session) return;

    const finalCategory = category === '__custom__' ? newCategory.trim() : category;
    if (!finalCategory) {
      setMessage('Please enter a category name.');
      return;
    }

    if (category === '__custom__') {
      const { error: categoryError } = await client.from('categories').upsert({
        user_id: session.user.id,
        name: finalCategory,
        kind
      }, { onConflict: 'user_id,name,kind' });
      if (categoryError) { setMessage(categoryError.message); return; }
    }

    const { error } = await client.from('transactions').insert({
      user_id: session.user.id,
      kind,
      amount: Number(amount),
      category: finalCategory,
      source: source || null,
      note: note || null,
      occurred_on: date
    });

    if (error) {
      setMessage(error.message);
      return;
    }

    setAmount('');
    setSource('');
    setNote('');
    setDate(today()); // Reset to today's date after every saved transaction.
    setNewCategory('');
    setMessage('Transaction saved.');

    await load();
  }

  // DELETE TRANSACTION
  async function removeTx(id: string) {
    const client = supabase;

    if (!client || !confirm('Delete this transaction?')) return;

    const { error } = await client
      .from('transactions')
      .delete()
      .eq('id', id);

    if (error) {
      setMessage(error.message);
    } else {
      await load();
    }
  }

  // ADD GOAL
  async function addGoal(e: React.FormEvent) {
    e.preventDefault();

    const client = supabase;
    if (!client || !session) return;

    const { error } = await client.from('goals').insert({
      user_id: session.user.id,
      name: goalName,
      target_amount: Number(goalTarget),
      saved_amount: Number(goalSaved),
      target_date: goalDate || null
    });

    if (error) {
      setMessage(error.message);
    } else {
      setGoalName('');
      setGoalTarget('');
      setGoalSaved('0');
      await load();
    }
  }

  // DELETE FINANCIAL GOAL
  async function removeGoal(id: string) {
    const client = supabase;
    if (!client || !session) return;

    if (!confirm('Are you sure you want to permanently delete this financial goal?')) {
      return;
    }

    const { error } = await client
      .from('goals')
      .delete()
      .eq('id', id)
      .eq('user_id', session.user.id);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage('Financial goal deleted successfully.');
      await load();
    }
  }

  // MARK FINANCIAL GOAL COMPLETE / REOPEN
  async function setGoalCompleted(id: string, completed: boolean) {
    const client = supabase;
    if (!client) return;
    const { error } = await client.from('goals')
      .update({ completed_at: completed ? new Date().toISOString() : null })
      .eq('id', id)
      .eq('user_id', session.user.id);
    if (error) setMessage(error.message);
    else {
      setMessage(completed ? 'Goal marked as completed.' : 'Goal reopened.');
      await load();
    }
  }

  // ADD DEBT
  async function addDebt(e: React.FormEvent) {
    e.preventDefault();

    const client = supabase;
    if (!client || !session) return;

    const { error } = await client.from('debts').insert({
      user_id: session.user.id,
      person,
      direction,
      amount: Number(debtAmount),
      due_date: dueDate || null
    });

    if (error) {
      setMessage(error.message);
    } else {
      setPerson('');
      setDebtAmount('');
      await load();
    }
  }

  // DELETE DEBT
  async function removeDebt(id: string) {
    const client = supabase;
    if (!client || !session) return;

    if (!confirm('Are you sure you want to permanently delete this debt record?')) {
      return;
    }

    const { error } = await client
      .from('debts')
      .delete()
      .eq('id', id)
      .eq('user_id', session.user.id);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage('Debt record deleted successfully.');
      await load();
    }
  }

  // ADD BUDGET
  async function addBudget(e: React.FormEvent) {
    e.preventDefault();

    const client = supabase;
    if (!client || !session) return;

    const finalCategory = budgetCategory === '__custom__' ? newCategory.trim() : budgetCategory;
    if (!finalCategory) {
      setMessage('Please enter a category name.');
      return;
    }

    if (budgetCategory === '__custom__') {
      const { error: categoryError } = await client.from('categories').upsert({
        user_id: session.user.id,
        name: finalCategory,
        kind: 'expense'
      }, { onConflict: 'user_id,name,kind' });
      if (categoryError) { setMessage(categoryError.message); return; }
    }

    const { error } = await client.from('budgets').upsert({
      user_id: session.user.id,
      month: budgetMonth,
      category: finalCategory,
      limit_amount: Number(budgetLimit)
    }, {
      onConflict: 'user_id,month,category'
    });

    if (error) {
      setMessage(error.message);
    } else {
      setBudgetLimit('');
      setNewCategory('');
      await load();
    }
  }

  // DELETE BUDGET
  async function removeBudget(id: string) {
    const client = supabase;
    if (!client || !confirm('Delete this budget?')) return;

    const { error } = await client.from('budgets').delete().eq('id', id);
    if (error) setMessage(error.message);
    else {
      setMessage('Budget deleted.');
      await load();
    }
  }

  // EXCEL EXPORT
  function exportExcel() {
    const wb = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(tx),
      'Transactions'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(goals),
      'Goals'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(debts),
      'Debts'
    );

    XLSX.writeFile(wb, 'Personal-Finance-2027.xlsx');
  }

  // PDF EXPORT
  function exportPDF() {
    const doc = new jsPDF();

    doc.text('Personal Finance Manager 2027', 14, 16);

    doc.text(
      `Monthly income: ${money(income)} | Expenses: ${money(expense)} | 20% savings target: ${money(savings)}`,
      14,
      25
    );

    autoTable(doc, {
      startY: 32,
      head: [['Date', 'Type', 'Category', 'Amount', 'Note']],
      body: tx.map(t => [
        t.occurred_on,
        t.kind,
        t.category,
        money(Number(t.amount)),
        t.note || ''
      ])
    });

    doc.save('Personal-Finance-2027.pdf');
  }

  // SUPABASE CONFIGURATION CHECK
  if (!supabase) {
    return (
      <main className="min-h-screen grid place-items-center p-6">
        <div className="panel max-w-lg">
          <h1 className="text-2xl font-bold">
            Connect your Supabase project
          </h1>
          <p className="muted mt-2">
            Create a .env.local file using your Supabase project values.
            See SETUP.md.
          </p>
        </div>
      </main>
    );
  }

  // AUTHENTICATION CHECK
  if (authChecking) {
    return (
      <main className="min-h-screen grid place-items-center">
        <p className="muted">Checking authentication...</p>
      </main>
    );
  }

  // LOGIN AND REGISTRATION SCREEN
  if (!session) {
    return (
      <main className="min-h-screen grid place-items-center p-5">
        <form
          className="panel w-full max-w-md space-y-4"
          onSubmit={signIn}
        >
          <div className="w-12 h-12 rounded-xl bg-blue-900 text-white grid place-items-center">
            <Wallet />
          </div>

          <h1 className="text-2xl font-bold">
            Rasu Personal Finance Manager
          </h1>

          <p className="muted">
            Your 2027 finances, organized in Sri Lankan Rupees.
          </p>

          <label className="block text-sm">
            Email
            <input
              className="field mt-1"
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </label>

          <label className="block text-sm">
            Password
            <input
              className="field mt-1"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </label>

          <button
            className="btn w-full"
            type="submit"
            disabled={authLoading}
          >
            Sign in
          </button>

          <button
            type="button"
            className="w-full border rounded-lg p-2"
            onClick={signUp}
            disabled={authLoading}
          >
            Create account
          </button>

          {authMsg && (
            <p className="text-sm break-words" role="status">
              {authMsg}
            </p>
          )}
        </form>
      </main>
    );
  }

  // DASHBOARD
  const nav = [
    ['Dashboard', LayoutDashboard],
    ['All Income', TrendingUp],
    ['All Expenses', TrendingDown],
    ['Transactions', Wallet],
    ['Budgets', CreditCard],
    ['Goals', Target],
    ['Analytics', TrendingUp],
    ['Debts', CreditCard]
  ] as const;

  return (
    <main className="min-h-screen">
      <header className="app-header border-b px-5 py-4 flex items-center justify-between">
        <div>
          <h1 className="font-bold text-lg">
            Rasu Personal Finance Manager
          </h1>
          <p className="text-xs muted">
            2027 · Sri Lankan Rupees (LKR)
          </p>
        </div>

        <div className="flex gap-2">
          <button
            className="border rounded-lg px-3 py-2 text-sm flex gap-2 items-center"
            onClick={exportExcel}
          >
            <Download size={16} /> Excel
          </button>

          <button
            className="border rounded-lg px-3 py-2 text-sm flex gap-2 items-center"
            onClick={exportPDF}
          >
            <Download size={16} /> PDF
          </button>

          <button
            className="danger"
           onClick={async () => {
  if (!supabase) return;
  await supabase.auth.signOut();
}}
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 md:p-6 grid md:grid-cols-[190px_1fr] gap-5">
        <aside className="panel h-fit flex md:flex-col gap-1 overflow-x-auto">
          {nav.map(([n, I]) => (
            <button
              key={n}
              onClick={() => setTab(n)}
              className={`navbtn flex items-center gap-3 whitespace-nowrap ${tab === n ? 'active' : ''}`}
            >
              <I size={17} />
              {n}
            </button>
          ))}
        </aside>

        <section className="space-y-5">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold">{tab}</h2>
              <p className="muted text-sm">
                {tab === 'Dashboard'
                  ? 'Your monthly financial overview'
                  : `Manage your ${tab.toLowerCase()}`}
              </p>
            </div>

            {loading && (
              <span className="muted text-sm">Updating…</span>
            )}
          </div>

          {message && (
            <div className="panel text-sm">
              {message}
              <button
                className="float-right"
                onClick={() => setMessage('')}
              >
                ×
              </button>
            </div>
          )}

          {tab === 'Dashboard' && (
            <>
              <div className="panel space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold">All-time money overview</h3>
                    <p className="muted text-xs">Totals from all recorded transactions</p>
                  </div>
                  <button
                    type="button"
                    className="border rounded-lg p-2"
                    onClick={() => setShowLifetimeTotals(value => !value)}
                    aria-label={showLifetimeTotals ? 'Hide all-time totals' : 'Show all-time totals'}
                    title={showLifetimeTotals ? 'Hide totals' : 'Show totals'}
                  >
                    {showLifetimeTotals ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border p-4">
                    <div className="flex items-center gap-2 muted text-sm">
                      <Wallet size={17} /> All money available (excluding savings)
                    </div>
                    <div className="stat mt-3">
                      {showLifetimeTotals ? money(allTimeAvailable) : '••••••••'}
                    </div>
                  </div>
                  <div className="rounded-xl border p-4">
                    <div className="flex items-center gap-2 muted text-sm">
                      <PiggyBank size={17} /> All-time savings (20% allocation)
                    </div>
                    <div className="stat mt-3">
                      {showLifetimeTotals ? money(allTimeSavings) : '••••••••'}
                    </div>
                  </div>
                </div>
                <p className="muted text-xs">
                  Savings are estimated as 20% of each month's recorded income. This is an allocation estimate, not a live HNB bank balance.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {[
                  ['Income this month', income, TrendingUp],
                  ['Expenses this month', expense, TrendingDown],
                  ['20% savings target', savings, PiggyBank],
                  ['Available after target', balance, Wallet]
                ].map(([label, val, Icon]: any) => (
                  <div className="panel" key={label}>
                    <div className="flex justify-between muted text-sm">
                      <span>{label}</span>
                      <Icon size={18} />
                    </div>
                    <div className="stat mt-3">{money(val)}</div>
                  </div>
                ))}
              </div>

              <div className="grid lg:grid-cols-2 gap-4">
                <div className="panel">
                  <h3 className="font-bold mb-3">
                    Monthly savings calculation
                  </h3>

                  <div className="flex justify-between py-2">
                    <span className="muted">Total income</span>
                    <b>{money(income)}</b>
                  </div>

                  <div className="flex justify-between py-2">
                    <span className="muted">Savings target (20%)</span>
                    <b className="text-green-700">{money(savings)}</b>
                  </div>

                  <div className="flex justify-between py-2">
                    <span className="muted">Expenses</span>
                    <b>{money(expense)}</b>
                  </div>

                  <hr className="my-2" />

                  <div className="flex justify-between py-2">
                    <b>Remaining balance</b>
                    <b>{money(balance)}</b>
                  </div>

                  <p className="text-xs muted mt-2">
                    This is a planning target. Record actual transfers
                    separately in your bank account; the target is not
                    automatically deducted from cash.
                  </p>
                </div>

                <div className="panel">
                  <h3 className="font-bold mb-3">
                    Recent transactions
                  </h3>

                  {tx.slice(0, 6).map(t => (
                    <div
                      className="flex justify-between py-2 border-b last:border-0 text-sm"
                      key={t.id}
                    >
                      <div>
                        <b>{t.category}</b>
                        <p className="muted text-xs">
                          {t.occurred_on}
                        </p>
                      </div>

                      <b className={
                        t.kind === 'income'
                          ? 'text-green-700'
                          : 'text-red-600'
                      }>
                        {t.kind === 'income' ? '+' : '−'}
                        {money(Number(t.amount))}
                      </b>
                    </div>
                  ))}

                  {!tx.length && (
                    <p className="muted text-sm">
                      No transactions yet. Add your first income or expense.
                    </p>
                  )}
                </div>
              </div>

              <div className="panel">
                <h3 className="font-bold mb-3">Add transaction</h3>
                <TxForm {...{
                  kind, setKind, amount, setAmount,
                  category, setCategory, source, setSource,
                  note, setNote, date, setDate, addTx,
                  customCategories, newCategory, setNewCategory
                }} />
              </div>
            </>
          )}

          {tab === 'All Income' && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="panel"><p className="muted text-sm">Total income (all time)</p><div className="stat mt-2">{money(allTimeIncome)}</div></div>
                <div className="panel"><p className="muted text-sm">Savings allocation (20%)</p><div className="stat mt-2">{money(allTimeSavings)}</div></div>
                <div className="panel"><p className="muted text-sm">After savings (80%)</p><div className="stat mt-2">{money(allTimeIncome - allTimeSavings)}</div></div>
              </div>
              <div className="panel overflow-x-auto">
                <h3 className="font-bold mb-3">Every income record and its 20% savings</h3>
                <table className="table">
                  <thead><tr><th>Date</th><th>Income source</th><th>Income</th><th>20% savings</th><th>After savings (80%)</th></tr></thead>
                  <tbody>
                    {tx.filter(t => t.kind === 'income').slice().sort((a, b) => b.occurred_on.localeCompare(a.occurred_on)).map(t => {
                      const amount = Number(t.amount);
                      const incomeDate = new Date(`${t.occurred_on}T00:00:00`).toLocaleDateString('en-LK', { day: '2-digit', month: 'short', year: 'numeric' });
                      return <tr key={t.id}><td>{incomeDate}</td><td>{t.source || t.category || '—'}</td><td className="text-green-700">{money(amount)}</td><td>{money(amount * 0.20)}</td><td>{money(amount * 0.80)}</td></tr>;
                    })}
                  </tbody>
                </table>
                {!tx.some(t => t.kind === 'income') && <p className="muted text-sm">No income records yet.</p>}
              </div>
            </div>
          )}

          {tab === 'All Expenses' && (
            <div className="space-y-4">
              <div className="panel"><p className="muted text-sm">Total expenses (all time)</p><div className="stat mt-2">{money(allTimeExpense)}</div></div>
              <div className="panel overflow-x-auto">
                <h3 className="font-bold mb-3">All expense records</h3>
                <table className="table">
                  <thead><tr><th>Date</th><th>Category</th><th>Merchant / note</th><th>Amount</th></tr></thead>
                  <tbody>
                    {tx.filter(t => t.kind === 'expense').map(t => <tr key={t.id}><td>{t.occurred_on}</td><td>{t.category}</td><td>{t.source || t.note || '—'}</td><td className="text-red-600">{money(Number(t.amount))}</td></tr>)}
                  </tbody>
                </table>
                {!tx.some(t => t.kind === 'expense') && <p className="muted text-sm">No expense records yet.</p>}
              </div>
            </div>
          )}

          {tab === 'Transactions' && (
            <>
              <div className="panel">
                <h3 className="font-bold mb-3">
                  Record income or expense
                </h3>

                <TxForm {...{
                  kind, setKind, amount, setAmount,
                  category, setCategory, source, setSource,
                  note, setNote, date, setDate, addTx,
                  customCategories, newCategory, setNewCategory
                }} />
              </div>

              <div className="panel overflow-x-auto">
                <h3 className="font-bold mb-3">All transactions</h3>

                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Category</th>
                      <th>Source / Note</th>
                      <th>Amount</th>
                      <th></th>
                    </tr>
                  </thead>

                  <tbody>
                    {tx.map(t => (
                      <tr key={t.id}>
                        <td>{t.occurred_on}</td>
                        <td>{t.kind}</td>
                        <td>{t.category}</td>
                        <td>{t.source || t.note || '—'}</td>
                        <td className={
                          t.kind === 'income'
                            ? 'text-green-700'
                            : 'text-red-600'
                        }>
                          {money(Number(t.amount))}
                        </td>
                        <td>
                          <button
                            className="danger"
                            onClick={() => removeTx(t.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {!tx.length && (
                  <p className="muted text-sm">No records found.</p>
                )}
              </div>
            </>
          )}

          {tab === 'Goals' && (
            <>
              <form
                className="panel grid sm:grid-cols-2 gap-3"
                onSubmit={addGoal}
              >
                <h3 className="sm:col-span-2 font-bold">
                  Create financial goal
                </h3>

                <input
                  className="field"
                  placeholder="Goal name (e.g. New drone)"
                  required
                  value={goalName}
                  onChange={e => setGoalName(e.target.value)}
                />

                <input
                  className="field"
                  type="number"
                  min="1"
                  placeholder="Target amount (Rs.)"
                  required
                  value={goalTarget}
                  onChange={e => setGoalTarget(e.target.value)}
                />

                <input
                  className="field"
                  type="number"
                  min="0"
                  placeholder="Already saved (Rs.)"
                  value={goalSaved}
                  onChange={e => setGoalSaved(e.target.value)}
                />

                <input
                  className="field"
                  type="date"
                  value={goalDate}
                  onChange={e => setGoalDate(e.target.value)}
                />

                <button className="btn sm:col-span-2">
                  Add goal
                </button>
              </form>

              <h3 className="font-bold">Active goals</h3>
              <div className="grid md:grid-cols-2 gap-3">
                {goals.filter(g => !g.completed_at).map(g => (
                  <div className="panel" key={g.id}>
                    <div className="flex justify-between gap-2">
                      <b>{g.name}</b>
                      <span className="pill">{Math.min(100, Math.round(Number(g.saved_amount) / Math.max(1, Number(g.target_amount)) * 100))}%</span>
                    </div>
                    <p className="muted text-sm mt-2">{money(Number(g.saved_amount))} of {money(Number(g.target_amount))}</p>
                    <div className="h-2 bg-[#292e39] rounded-full mt-3 overflow-hidden"><div className="h-full bg-blue-700" style={{ width: `${Math.min(100, Number(g.saved_amount) / Math.max(1, Number(g.target_amount)) * 100)}%` }} /></div>
                    {g.target_date && <p className="muted text-xs mt-2">Target date: {g.target_date}</p>}
                    <div className="flex flex-wrap gap-2 mt-3">
                      <button type="button" className="btn" onClick={() => setGoalCompleted(g.id, true)}>Mark as Completed</button>
                      <button type="button" className="danger" onClick={() => removeGoal(g.id)}>Delete</button>
                    </div>
                  </div>
                ))}
                {!goals.some(g => !g.completed_at) && <p className="muted text-sm">No active goals.</p>}
              </div>
              <h3 className="font-bold mt-5">Completed goals</h3>
              <div className="grid md:grid-cols-2 gap-3">
                {goals.filter(g => !!g.completed_at).map(g => (
                  <div className="panel" key={g.id}>
                    <div className="flex justify-between gap-2"><b>{g.name}</b><span className="pill">Completed</span></div>
                    <p className="muted text-sm mt-2">Target: {money(Number(g.target_amount))}</p>
                    <p className="muted text-xs mt-1">Completed: {new Date(g.completed_at as string).toLocaleDateString()}</p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      <button type="button" className="border rounded-lg px-3 py-2 text-sm" onClick={() => setGoalCompleted(g.id, false)}>Reopen goal</button>
                      <button type="button" className="danger" onClick={() => removeGoal(g.id)}>Delete</button>
                    </div>
                  </div>
                ))}
                {!goals.some(g => !!g.completed_at) && <p className="muted text-sm">No completed goals yet.</p>}
              </div>
            </>
          )}

          {tab === 'Analytics' && (
            <>
              <div className="panel space-y-3">
                <h3 className="font-bold">Choose reporting period</h3>
                <select className="field max-w-xs" value={analyticsPeriod} onChange={e => setAnalyticsPeriod(e.target.value as any)}>
                  <option>Daily</option><option>Weekly</option><option>Monthly</option><option>Yearly</option><option value="Custom">Custom date range</option>
                </select>
                {analyticsPeriod === 'Custom' && <div className="grid sm:grid-cols-2 gap-3 max-w-xl"><label className="text-sm">From<input className="field mt-1" type="date" value={analyticsFrom} onChange={e => setAnalyticsFrom(e.target.value)} /></label><label className="text-sm">To<input className="field mt-1" type="date" min={analyticsFrom} value={analyticsTo} onChange={e => setAnalyticsTo(e.target.value)} /></label></div>}
                <p className="muted text-xs">Showing {analyticsRange.from} to {analyticsRange.to}</p>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="panel"><p className="muted text-sm">Income</p><div className="stat mt-2">{money(analyticsIncome)}</div></div>
                <div className="panel"><p className="muted text-sm">Expenses</p><div className="stat mt-2">{money(analyticsExpense)}</div></div>
                <div className="panel"><p className="muted text-sm">Net cash flow</p><div className="stat mt-2">{money(analyticsNet)}</div></div>
              </div>
              <div className="panel">
                <h3 className="font-bold mb-3">Income vs expenses</h3>
                {[['Income', analyticsIncome], ['Expenses', analyticsExpense]].map(([label, value]) => (
                  <div className="mb-4" key={String(label)}><div className="flex justify-between text-sm mb-1"><span>{label}</span><b>{money(Number(value))}</b></div><div className="h-3 rounded-full bg-[#292e39] overflow-hidden"><div className="h-full bg-blue-700 rounded-full" style={{ width: `${Math.max(0, Number(value)) / Math.max(1, analyticsIncome, analyticsExpense) * 100}%` }} /></div></div>
                ))}
              </div>
              <div className="panel">
                <h3 className="font-bold mb-3">Expense by category</h3>
                {expenseByCategory.map(([name, value]) => <div className="mb-3" key={name}><div className="flex justify-between gap-3 text-sm mb-1"><span>{name}</span><b>{money(value)}</b></div><div className="h-2 rounded-full bg-[#292e39] overflow-hidden"><div className="h-full bg-blue-700 rounded-full" style={{ width: `${value / maxCategoryExpense * 100}%` }} /></div></div>)}
                {!expenseByCategory.length && <p className="muted text-sm">No expense records in this period.</p>}
              </div>
              <div className="panel overflow-x-auto"><h3 className="font-bold mb-3">Transactions in selected period</h3><table className="table"><thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Amount</th></tr></thead><tbody>{analyticsTx.map(t => <tr key={t.id}><td>{t.occurred_on}</td><td>{t.kind}</td><td>{t.category}</td><td>{money(Number(t.amount))}</td></tr>)}</tbody></table>{!analyticsTx.length && <p className="muted text-sm">No transactions in this period.</p>}</div>
            </>
          )}

          {tab === 'Debts' && (
            <>
              <form
                className="panel grid sm:grid-cols-2 gap-3"
                onSubmit={addDebt}
              >
                <h3 className="sm:col-span-2 font-bold">
                  Add debt record
                </h3>

                <input
                  className="field"
                  placeholder="Person / organization"
                  required
                  value={person}
                  onChange={e => setPerson(e.target.value)}
                />

                <select
                  className="field"
                  value={direction}
                  onChange={e => setDirection(e.target.value as any)}
                >
                  <option value="i_owe">I owe them</option>
                  <option value="owed_to_me">They owe me</option>
                </select>

                <input
                  className="field"
                  type="number"
                  min="1"
                  placeholder="Amount (Rs.)"
                  required
                  value={debtAmount}
                  onChange={e => setDebtAmount(e.target.value)}
                />

                <input
                  className="field"
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                />

                <button className="btn sm:col-span-2">
                  Save debt
                </button>
              </form>

              <div className="panel overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Person</th>
                      <th>Type</th>
                      <th>Amount</th>
                      <th>Paid</th>
                      <th>Outstanding</th>
                      <th>Due</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {debts.map(d => (
                      <tr key={d.id}>
                        <td>{d.person}</td>
                        <td>
                          {d.direction === 'i_owe' ? 'I owe' : 'Owed to me'}
                        </td>
                        <td>{money(Number(d.amount))}</td>
                        <td>{money(Number(d.paid_amount))}</td>
                        <td>
                          {money(Number(d.amount) - Number(d.paid_amount))}
                        </td>
                        <td>{d.due_date || '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="danger"
                            onClick={() => removeDebt(d.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {!debts.length && (
                  <p className="muted text-sm">No debts recorded.</p>
                )}
              </div>
            </>
          )}

          {tab === 'Budgets' && (
            <>
              <form
                className="panel grid sm:grid-cols-3 gap-3"
                onSubmit={addBudget}
              >
                <h3 className="sm:col-span-3 font-bold">
                  Set monthly category budget
                </h3>

                <input
                  className="field"
                  type="month"
                  value={budgetMonth}
                  onChange={e => setBudgetMonth(e.target.value)}
                />

                <select
                  className="field"
                  value={budgetCategory}
                  onChange={e => setBudgetCategory(e.target.value)}
                >
                  {categories
                    .filter(c =>
                      !c.toLowerCase().includes('income') &&
                      !['Design work', 'Social media promotion', 'YouTube'].includes(c)
                    )
                    .map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  {customCategories.filter(c => c.kind === 'expense').map(c => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                  <option value="__custom__">Other — add new category</option>
                </select>

                {budgetCategory === '__custom__' && (
                  <input className="field" placeholder="New expense category" required value={newCategory} onChange={e => setNewCategory(e.target.value)} />
                )}

                <input
                  className="field"
                  type="number"
                  min="0"
                  placeholder="Limit (Rs.)"
                  required
                  value={budgetLimit}
                  onChange={e => setBudgetLimit(e.target.value)}
                />

                <button className="btn sm:col-span-3">
                  Save budget
                </button>
              </form>

              <div className="grid md:grid-cols-2 gap-3">
                {budgets.map(b => {
                  const spent = tx
                    .filter(t =>
                      t.kind === 'expense' &&
                      t.occurred_on.startsWith(b.month) &&
                      t.category === b.category
                    )
                    .reduce((s, t) => s + Number(t.amount), 0);

                  return (
                    <div className="panel" key={b.id}>
                      <div className="flex justify-between items-center gap-2">
                        <b>{b.category}</b>
                        <div className="flex items-center gap-2">
                          <span className="muted text-xs">{b.month}</span>
                          <button type="button" className="danger" onClick={() => removeBudget(b.id)}>Delete</button>
                        </div>
                      </div>

                      <p className="mt-2 text-sm">
                        Spent {money(spent)} / {money(Number(b.limit_amount))}
                      </p>

                      <div className="h-2 bg-[#292e39] rounded-full mt-2 overflow-hidden">
                        <div
                          className={`h-full ${
                            spent > Number(b.limit_amount)
                              ? 'bg-red-600'
                              : 'bg-blue-700'
                          }`}
                          style={{
                            width: `${Math.min(
                              100,
                              spent / Math.max(1, Number(b.limit_amount)) * 100
                            )}%`
                          }}
                        />
                      </div>

                      <p className="muted text-xs mt-2">
                        {spent > Number(b.limit_amount)
                          ? `Over budget by ${money(spent - Number(b.limit_amount))}`
                          : `Remaining ${money(Number(b.limit_amount) - spent)}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

// TRANSACTION FORM
function TxForm(p: any) {
  return (
    <form
      onSubmit={p.addTx}
      className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3"
    >
      <select
        className="field"
        value={p.kind}
        onChange={e => {
          p.setKind(e.target.value);
          p.setCategory(
            e.target.value === 'income' ? 'Design work' : 'Food'
          );
          p.setNewCategory('');
        }}
      >
        <option value="income">Income</option>
        <option value="expense">Expense</option>
      </select>

      <input
        className="field"
        type="number"
        min="0.01"
        step="0.01"
        placeholder="Amount (Rs.)"
        required
        value={p.amount}
        onChange={e => p.setAmount(e.target.value)}
      />

      <select
        className="field"
        value={p.category}
        onChange={e => p.setCategory(e.target.value)}
      >
        {categories
          .filter((c: string) =>
            p.kind === 'income'
              ? ['Design work', 'Social media promotion', 'YouTube', 'Other income'].includes(c)
              : !['Design work', 'Social media promotion', 'YouTube', 'Other income'].includes(c)
          )
          .map((c: string) => (
            <option key={c} value={c}>{c}</option>
          ))}
        {(p.customCategories || []).filter((c: any) => c.kind === p.kind).map((c: any) => (
          <option key={c.id} value={c.name}>{c.name}</option>
        ))}
        <option value="__custom__">Other — add new category</option>
      </select>

      {p.category === '__custom__' && (
        <input className="field" placeholder="New category name" required value={p.newCategory} onChange={e => p.setNewCategory(e.target.value)} />
      )}

      <input
        className="field"
        placeholder={
          p.kind === 'income'
            ? 'Client / channel (optional)'
            : 'Merchant (optional)'
        }
        value={p.source}
        onChange={e => p.setSource(e.target.value)}
      />

      <input
        className="field"
        type="date"
        required
        value={p.date}
        onChange={e => p.setDate(e.target.value)}
      />

      <input
        className="field"
        placeholder="Note (optional)"
        value={p.note}
        onChange={e => p.setNote(e.target.value)}
      />

      <button className="btn flex items-center justify-center gap-2 lg:col-span-3">
        <Plus size={16} /> Save transaction
      </button>
    </form>
  );
}
