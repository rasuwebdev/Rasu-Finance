
'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Download, Plus, Wallet, TrendingUp, TrendingDown,
  PiggyBank, Target, CreditCard, LayoutDashboard, LogOut,
  CalendarDays, Filter, Trash2
} from 'lucide-react';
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

type Period = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

const money = (n: number) =>
  new Intl.NumberFormat('en-LK', {
    style: 'currency',
    currency: 'LKR',
    maximumFractionDigits: 2
  }).format(Number.isFinite(n) ? n : 0);

const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());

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

const incomeCategories = [
  'Design work',
  'Social media promotion',
  'YouTube',
  'Other income'
];

const expenseCategories = categories.filter(
  c => !incomeCategories.includes(c)
);

function dateString(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0')
  ].join('-');
}

function getRange(
  period: Period,
  selectedDate: string,
  customStart: string,
  customEnd: string
) {
  const selected = new Date(`${selectedDate}T12:00:00`);
  let start = new Date(selected);
  let end = new Date(selected);

  if (period === 'weekly') {
    const mondayOffset = (selected.getDay() + 6) % 7;
    start.setDate(selected.getDate() - mondayOffset);
    end = new Date(start);
    end.setDate(start.getDate() + 6);
  }

  if (period === 'monthly') {
    start = new Date(
      selected.getFullYear(),
      selected.getMonth(),
      1,
      12
    );
    end = new Date(
      selected.getFullYear(),
      selected.getMonth() + 1,
      0,
      12
    );
  }

  if (period === 'yearly') {
    start = new Date(selected.getFullYear(), 0, 1, 12);
    end = new Date(selected.getFullYear(), 11, 31, 12);
  }

  if (period === 'custom') {
    return {
      start: customStart,
      end: customEnd
    };
  }

  return {
    start: dateString(start),
    end: dateString(end)
  };
}

export default function Home() {
  // AUTHENTICATION
  const [session, setSession] = useState<any>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // MAIN DATA
  const [tab, setTab] = useState('Dashboard');
  const [tx, setTx] = useState<Tx[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // DASHBOARD PERIOD
  const [period, setPeriod] = useState<Period>('monthly');
  const [selectedDate, setSelectedDate] = useState(today());
  const [customStart, setCustomStart] = useState(today());
  const [customEnd, setCustomEnd] = useState(today());

  // TRANSACTION FILTERS
  const [transactionType, setTransactionType] = useState('all');
  const [transactionCategory, setTransactionCategory] = useState('all');
  const [transactionStart, setTransactionStart] = useState('');
  const [transactionEnd, setTransactionEnd] = useState('');

  // TRANSACTION FORM
  const [kind, setKind] = useState<'income' | 'expense'>('income');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Design work');
  const [source, setSource] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today());

  // GOALS
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('0');
  const [goalDate, setGoalDate] = useState('');

  // DEBTS
  const [person, setPerson] = useState('');
  const [direction, setDirection] = useState<'i_owe' | 'owed_to_me'>('i_owe');
  const [debtAmount, setDebtAmount] = useState('');
  const [dueDate, setDueDate] = useState('');

  // BUDGETS
  const [budgetCategory, setBudgetCategory] = useState('Food');
  const [budgetLimit, setBudgetLimit] = useState('');
  const [budgetMonth, setBudgetMonth] = useState(monthNow());

  // AUTH INITIALIZATION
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

  // LOAD DATABASE
  async function load() {
    const client = supabase;
    if (!client || !session?.user) return;

    setLoading(true);
    const uid = session.user.id;

    const [a, b, c, d] = await Promise.all([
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
        .eq('user_id', uid)
    ]);

    if (a.error || b.error || c.error || d.error) {
      setMessage(
        [a.error, b.error, c.error, d.error]
          .filter(Boolean)
          .map(x => x?.message)
          .join(' | ')
      );
    }

    setTx((a.data || []) as Tx[]);
    setGoals((b.data || []) as Goal[]);
    setDebts((c.data || []) as Debt[]);
    setBudgets((d.data || []) as Budget[]);
    setLoading(false);
  }

  useEffect(() => {
    if (session) void load();
  }, [session]);

  // DATE RANGE AND DASHBOARD CALCULATIONS
  const dateRange = useMemo(
    () => getRange(period, selectedDate, customStart, customEnd),
    [period, selectedDate, customStart, customEnd]
  );

  const filteredTx = useMemo(() => {
    if (dateRange.start > dateRange.end) return [];

    return tx.filter(t =>
      t.occurred_on >= dateRange.start &&
      t.occurred_on <= dateRange.end
    );
  }, [tx, dateRange]);

  const income = filteredTx
    .filter(t => t.kind === 'income')
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const expense = filteredTx
    .filter(t => t.kind === 'expense')
    .reduce((sum, t) => sum + Number(t.amount), 0);

  // Monthly savings target is always based on the FULL selected month's income.
  const selectedMonth = selectedDate.slice(0, 7);

  const monthlyIncome = tx
    .filter(t =>
      t.kind === 'income' &&
      t.occurred_on.startsWith(selectedMonth)
    )
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const monthlySavings = monthlyIncome * 0.20;

  // Other periods display a proportional planning estimate.
  const periodSavingsEstimate =
    period === 'monthly'
      ? monthlySavings
      : income * 0.20;

  const balance = income - periodSavingsEstimate - expense;

  const periodLabels: Record<Period, string> = {
    daily: 'Daily overview',
    weekly: 'Weekly overview',
    monthly: 'Monthly overview',
    yearly: 'Yearly overview',
    custom: 'Custom date range'
  };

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

    if (error) setAuthMsg(error.message);
  }

  // SIGN UP
  async function signUp() {
    const client = supabase;
    if (!client) return;

    if (!email.trim() || password.length < 6) {
      setAuthMsg('Enter a valid email and a password of at least 6 characters.');
      return;
    }

    setAuthLoading(true);
    setAuthMsg('Creating your account...');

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
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/`
      }
    });

    setAuthLoading(false);

    if (error) {
      setAuthMsg(error.message);
    } else if (data.session) {
      setAuthMsg('Account created successfully!');
    } else {
      setAuthMsg('Registration successful! Check your email to confirm your account.');
    }
  }

  // ADD TRANSACTION
  async function addTx(e: React.FormEvent) {
    e.preventDefault();

    const client = supabase;
    if (!client || !session) return;

    if (Number(amount) <= 0 || !Number.isFinite(Number(amount))) {
      setMessage('Enter a valid amount greater than zero.');
      return;
    }

    const { error } = await client.from('transactions').insert({
      user_id: session.user.id,
      kind,
      amount: Number(amount),
      category,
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
    setMessage('Transaction saved successfully.');
    await load();
  }

  // DELETE TRANSACTION
  async function removeTx(id: string) {
    const client = supabase;
    if (!client || !confirm('Delete this transaction?')) return;

    const { error } = await client
      .from('transactions')
      .delete()
      .eq('id', id)
      .eq('user_id', session.user.id);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage('Transaction deleted.');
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
      setGoalDate('');
      setMessage('Goal saved.');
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
      setDueDate('');
      setMessage('Debt record saved.');
      await load();
    }
  }

  // ADD BUDGET
  async function addBudget(e: React.FormEvent) {
    e.preventDefault();

    const client = supabase;
    if (!client || !session) return;

    const { error } = await client.from('budgets').upsert({
      user_id: session.user.id,
      month: budgetMonth,
      category: budgetCategory,
      limit_amount: Number(budgetLimit)
    }, {
      onConflict: 'user_id,month,category'
    });

    if (error) {
      setMessage(error.message);
    } else {
      setBudgetLimit('');
      setMessage('Budget saved.');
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

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(budgets),
      'Budgets'
    );

    XLSX.writeFile(wb, 'Rasu-Finance-Manager-2027.xlsx');
  }

  // PDF EXPORT
  function exportPDF() {
    const doc = new jsPDF();

    doc.setFontSize(17);
    doc.text('Rasu Finance Manager 2027', 14, 16);

    doc.setFontSize(10);
    doc.text(
      `Period: ${dateRange.start} to ${dateRange.end}`,
      14,
      24
    );

    doc.text(`Income: ${money(income)}`, 14, 31);
    doc.text(`Expenses: ${money(expense)}`, 14, 37);
    doc.text(`Savings estimate: ${money(periodSavingsEstimate)}`, 14, 43);
    doc.text(`Balance: ${money(balance)}`, 14, 49);

    autoTable(doc, {
      startY: 56,
      head: [['Date', 'Type', 'Category', 'Amount', 'Note']],
      body: filteredTx.map(t => [
        t.occurred_on,
        t.kind,
        t.category,
        money(Number(t.amount)),
        t.note || ''
      ])
    });

    doc.save('Rasu-Finance-2027.pdf');
  }

  // SUPABASE CONFIGURATION
  if (!supabase) {
    return (
      <main className="min-h-screen grid place-items-center p-6">
        <div className="panel max-w-lg">
          <h1 className="text-2xl font-bold">Connect your Supabase project</h1>
          <p className="muted mt-2">
            Configure NEXT_PUBLIC_SUPABASE_URL and
            NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment.
          </p>
        </div>
      </main>
    );
  }

  // AUTH CHECK
  if (authChecking) {
    return (
      <main className="min-h-screen grid place-items-center">
        <p className="muted">Checking authentication...</p>
      </main>
    );
  }

  // LOGIN SCREEN
  if (!session) {
    return (
      <main className="min-h-screen grid place-items-center p-5">
        <form className="panel w-full max-w-md space-y-4" onSubmit={signIn}>
          <div className="w-12 h-12 rounded-xl bg-blue-900 text-white grid place-items-center">
            <Wallet />
          </div>

          <h1 className="text-2xl font-bold">Rasu Finance Manager 2027</h1>
          <p className="muted">
            Your finances, organized in Sri Lankan Rupees.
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

          <button className="btn w-full" type="submit" disabled={authLoading}>
            {authLoading ? 'Please wait...' : 'Sign in'}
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
            <p className="text-sm break-words" role="status">{authMsg}</p>
          )}
        </form>
      </main>
    );
  }

  const nav = [
    ['Dashboard', LayoutDashboard],
    ['Transactions', Wallet],
    ['Budgets', CreditCard],
    ['Goals', Target],
    ['Debts', CreditCard]
  ] as const;

  const transactionList = tx.filter(t => {
    if (transactionType !== 'all' && t.kind !== transactionType) return false;
    if (transactionCategory !== 'all' && t.category !== transactionCategory) return false;
    if (transactionStart && t.occurred_on < transactionStart) return false;
    if (transactionEnd && t.occurred_on > transactionEnd) return false;
    return true;
  });

  return (
    <main className="min-h-screen">
      {/* HEADER */}
      <header className="bg-white border-b px-4 md:px-5 py-4 flex flex-wrap gap-3 items-center justify-between">
        <div>
          <h1 className="font-bold text-lg">Rasu Finance Manager 2027</h1>
          <p className="text-xs muted">Personal finance · LKR</p>
        </div>

        <div className="flex flex-wrap gap-2">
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
            title="Sign out"
            onClick={async () => {
              if (supabase) await supabase.auth.signOut();
            }}
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 md:p-6 grid md:grid-cols-[190px_1fr] gap-5">
        {/* NAVIGATION */}
        <aside className="panel h-fit flex md:flex-col gap-1 overflow-x-auto">
          {nav.map(([n, Icon]) => (
            <button
              key={n}
              onClick={() => setTab(n)}
              className={`navbtn flex items-center gap-3 whitespace-nowrap ${
                tab === n ? 'active' : ''
              }`}
            >
              <Icon size={17} />
              {n}
            </button>
          ))}
        </aside>

        <section className="space-y-5">
          {/* PAGE TITLE */}
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold">{tab}</h2>
              <p className="muted text-sm">
                {tab === 'Dashboard'
                  ? 'Your complete financial overview'
                  : `Manage your ${tab.toLowerCase()}`}
              </p>
            </div>

            {loading && <span className="muted text-sm">Updating...</span>}
          </div>

          {message && (
            <div className="panel text-sm">
              {message}
              <button className="float-right" onClick={() => setMessage('')}>×</button>
            </div>
          )}

          {/* DASHBOARD */}
          {tab === 'Dashboard' && (
            <>
              {/* PERIOD SELECTOR */}
              <div className="panel space-y-4">
                <div className="flex items-center gap-2">
                  <CalendarDays size={20} />
                  <h3 className="font-bold">Financial overview</h3>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {([
                    ['Daily', 'daily'],
                    ['Weekly', 'weekly'],
                    ['Monthly', 'monthly'],
                    ['Yearly', 'yearly'],
                    ['Custom', 'custom']
                  ] as const).map(([label, value]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPeriod(value)}
                      className={`navbtn border rounded-lg ${
                        period === value ? 'active' : ''
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {period === 'custom' ? (
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="text-sm">
                      Start date
                      <input
                        className="field mt-1"
                        type="date"
                        value={customStart}
                        onChange={e => setCustomStart(e.target.value)}
                      />
                    </label>

                    <label className="text-sm">
                      End date
                      <input
                        className="field mt-1"
                        type="date"
                        min={customStart}
                        value={customEnd}
                        onChange={e => setCustomEnd(e.target.value)}
                      />
                    </label>
                  </div>
                ) : (
                  <label className="block text-sm">
                    {period === 'daily' ? 'Select day' :
                      period === 'weekly' ? 'Select a date in the week' :
                      period === 'monthly' ? 'Select a month date' :
                      'Select a year date'}
                    <input
                      className="field mt-1"
                      type="date"
                      value={selectedDate}
                      onChange={e => setSelectedDate(e.target.value)}
                    />
                  </label>
                )}

                <p className="muted text-sm">
                  {periodLabels[period]}: {dateRange.start} to {dateRange.end}
                </p>
              </div>

              {/* FINANCIAL CARDS */}
              <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {[
                  ['Income', income, TrendingUp],
                  ['Expenses', expense, TrendingDown],
                  ['20% Savings Target', periodSavingsEstimate, PiggyBank],
                  ['Available Balance', balance, Wallet]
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

              {/* SAVINGS CALCULATION */}
              <div className="panel">
                <h3 className="font-bold mb-3">
                  Monthly savings calculation · {selectedMonth}
                </h3>

                <div className="flex justify-between py-2">
                  <span className="muted">Total income for selected month</span>
                  <b>{money(monthlyIncome)}</b>
                </div>

                <div className="flex justify-between py-2">
                  <span className="muted">Savings target (20%)</span>
                  <b className="text-green-700">{money(monthlySavings)}</b>
                </div>

                <div className="flex justify-between py-2">
                  <span className="muted">Expenses in selected dashboard period</span>
                  <b>{money(expense)}</b>
                </div>

                <hr className="my-2" />

                <div className="flex justify-between py-2">
                  <b>Period balance after savings estimate</b>
                  <b>{money(balance)}</b>
                </div>

                <p className="text-xs muted mt-2">
                  Your actual savings target is 20% of the full month's income.
                  For non-monthly views, the savings card is a 20% estimate
                  based on income in the selected period. The monthly
                  calculation above always shows the full monthly target.
                </p>
              </div>

              {/* RECENT TRANSACTIONS */}
              <div className="panel">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="font-bold">Transactions in this period</h3>
                  <span className="muted text-xs">{filteredTx.length} records</span>
                </div>

                {filteredTx.slice(0, 10).map(t => (
                  <div
                    className="flex justify-between gap-3 py-2 border-b last:border-0 text-sm"
                    key={t.id}
                  >
                    <div>
                      <b>{t.category}</b>
                      <p className="muted text-xs">
                        {t.occurred_on} · {t.source || t.note || t.kind}
                      </p>
                    </div>

                    <b className={
                      t.kind === 'income' ? 'text-green-700' : 'text-red-600'
                    }>
                      {t.kind === 'income' ? '+' : '−'}{money(Number(t.amount))}
                    </b>
                  </div>
                ))}

                {!filteredTx.length && (
                  <p className="muted text-sm">
                    No transactions found in this period.
                  </p>
                )}
              </div>

              {/* ADD TRANSACTION */}
              <div className="panel">
                <h3 className="font-bold mb-3">Add transaction</h3>
                <TxForm {...{
                  kind, setKind, amount, setAmount,
                  category, setCategory, source, setSource,
                  note, setNote, date, setDate, addTx
                }} />
              </div>
            </>
          )}

          {/* TRANSACTIONS */}
          {tab === 'Transactions' && (
            <>
              <div className="panel">
                <h3 className="font-bold mb-3">Record income or expense</h3>
                <TxForm {...{
                  kind, setKind, amount, setAmount,
                  category, setCategory, source, setSource,
                  note, setNote, date, setDate, addTx
                }} />
              </div>

              <div className="panel space-y-3">
                <div className="flex items-center gap-2">
                  <Filter size={18} />
                  <h3 className="font-bold">Filter transactions</h3>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <select
                    className="field"
                    value={transactionType}
                    onChange={e => setTransactionType(e.target.value)}
                  >
                    <option value="all">All types</option>
                    <option value="income">Income</option>
                    <option value="expense">Expenses</option>
                  </select>

                  <select
                    className="field"
                    value={transactionCategory}
                    onChange={e => setTransactionCategory(e.target.value)}
                  >
                    <option value="all">All categories</option>
                    {categories.map(c => <option key={c}>{c}</option>)}
                  </select>

                  <input
                    className="field"
                    type="date"
                    aria-label="From date"
                    value={transactionStart}
                    onChange={e => setTransactionStart(e.target.value)}
                  />

                  <input
                    className="field"
                    type="date"
                    aria-label="To date"
                    value={transactionEnd}
                    onChange={e => setTransactionEnd(e.target.value)}
                  />
                </div>

                <button
                  className="border rounded-lg px-3 py-2 text-sm"
                  onClick={() => {
                    setTransactionType('all');
                    setTransactionCategory('all');
                    setTransactionStart('');
                    setTransactionEnd('');
                  }}
                >
                  Clear filters
                </button>
              </div>

              <div className="panel overflow-x-auto">
                <div className="flex justify-between mb-3">
                  <h3 className="font-bold">All transactions</h3>
                  <span className="muted text-xs">{transactionList.length} records</span>
                </div>

                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Category</th>
                      <th>Source / Note</th>
                      <th>Amount</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {transactionList.map(t => (
                      <tr key={t.id}>
                        <td>{t.occurred_on}</td>
                        <td>{t.kind}</td>
                        <td>{t.category}</td>
                        <td>{t.source || t.note || '—'}</td>
                        <td className={
                          t.kind === 'income' ? 'text-green-700' : 'text-red-600'
                        }>
                          {money(Number(t.amount))}
                        </td>
                        <td>
                          <button
                            className="danger"
                            onClick={() => removeTx(t.id)}
                            title="Delete transaction"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {!transactionList.length && (
                  <p className="muted text-sm mt-3">No records found.</p>
                )}
              </div>
            </>
          )}

          {/* GOALS */}
          {tab === 'Goals' && (
            <>
              <form
                className="panel grid sm:grid-cols-2 gap-3"
                onSubmit={addGoal}
              >
                <h3 className="sm:col-span-2 font-bold">Create financial goal</h3>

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

                <button className="btn sm:col-span-2">Add goal</button>
              </form>

              <div className="grid md:grid-cols-2 gap-3">
                {goals.map(g => {
                  const percentage = Math.min(
                    100,
                    Math.round(
                      Number(g.saved_amount) /
                      Math.max(1, Number(g.target_amount)) * 100
                    )
                  );

                  return (
                    <div className="panel" key={g.id}>
                      <div className="flex justify-between">
                        <b>{g.name}</b>
                        <span className="pill">{percentage}%</span>
                      </div>

                      <p className="muted text-sm mt-2">
                        {money(Number(g.saved_amount))} of {money(Number(g.target_amount))}
                      </p>

                      <div className="h-2 bg-slate-100 rounded-full mt-3 overflow-hidden">
                        <div
                          className="h-full bg-blue-700"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>

                      {g.target_date && (
                        <p className="muted text-xs mt-2">
                          Target date: {g.target_date}
                        </p>
                      )}
                    </div>
                  );
                })}

                {!goals.length && (
                  <p className="muted text-sm">No goals created yet.</p>
                )}
              </div>
            </>
          )}

          {/* DEBTS */}
          {tab === 'Debts' && (
            <>
              <form
                className="panel grid sm:grid-cols-2 gap-3"
                onSubmit={addDebt}
              >
                <h3 className="sm:col-span-2 font-bold">Add debt record</h3>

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

                <button className="btn sm:col-span-2">Save debt</button>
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
                    </tr>
                  </thead>

                  <tbody>
                    {debts.map(d => (
                      <tr key={d.id}>
                        <td>{d.person}</td>
                        <td>{d.direction === 'i_owe' ? 'I owe' : 'Owed to me'}</td>
                        <td>{money(Number(d.amount))}</td>
                        <td>{money(Number(d.paid_amount))}</td>
                        <td>{money(Number(d.amount) - Number(d.paid_amount))}</td>
                        <td>{d.due_date || '—'}</td>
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

          {/* BUDGETS */}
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
                  {expenseCategories.map(c => <option key={c}>{c}</option>)}
                </select>

                <input
                  className="field"
                  type="number"
                  min="0"
                  placeholder="Limit (Rs.)"
                  required
                  value={budgetLimit}
                  onChange={e => setBudgetLimit(e.target.value)}
                />

                <button className="btn sm:col-span-3">Save budget</button>
              </form>

              <div className="grid md:grid-cols-2 gap-3">
                {budgets.map(b => {
                  const spent = tx
                    .filter(t =>
                      t.kind === 'expense' &&
                      t.occurred_on.startsWith(b.month) &&
                      t.category === b.category
                    )
                    .reduce((sum, t) => sum + Number(t.amount), 0);

                  const limit = Number(b.limit_amount);
                  const percentage = Math.min(
                    100,
                    spent / Math.max(1, limit) * 100
                  );

                  return (
                    <div className="panel" key={b.id}>
                      <div className="flex justify-between">
                        <b>{b.category}</b>
                        <span className="muted text-xs">{b.month}</span>
                      </div>

                      <p className="mt-2 text-sm">
                        Spent {money(spent)} / {money(limit)}
                      </p>

                      <div className="h-2 bg-slate-100 rounded-full mt-2 overflow-hidden">
                        <div
                          className={`h-full ${
                            spent > limit ? 'bg-red-600' : 'bg-blue-700'
                          }`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>

                      <p className="muted text-xs mt-2">
                        {spent > limit
                          ? `Over budget by ${money(spent - limit)}`
                          : `Remaining ${money(limit - spent)}`}
                      </p>
                    </div>
                  );
                })}

                {!budgets.length && (
                  <p className="muted text-sm">No budgets created yet.</p>
                )}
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
  const options = p.kind === 'income'
    ? incomeCategories
    : expenseCategories;

  return (
    <form
      onSubmit={p.addTx}
      className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3"
    >
      <select
        className="field"
        value={p.kind}
        onChange={e => {
          const nextKind = e.target.value as 'income' | 'expense';
          p.setKind(nextKind);
          p.setCategory(
            nextKind === 'income' ? 'Design work' : 'Food'
          );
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
        {options.map((c: string) => (
          <option key={c}>{c}</option>
        ))}
      </select>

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
