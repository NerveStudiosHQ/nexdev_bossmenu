import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FiBriefcase, FiRefreshCw, FiArrowUpRight, FiArrowDownLeft, FiUsers,
  FiCreditCard, FiUserPlus, FiUserCheck, FiUserX, FiDollarSign, FiChevronUp,
} from 'react-icons/fi';
import Panel from '../components/Panel';
import Button from '../components/Button';
import Select from '../components/Select';
import { confirm } from '../components/confirm';
import { fetchNui, type BossData, type Candidate, type Employee } from '../nui';
import { fadeUp, slideVariants, spring, staggerContainer, useCountUp } from '../utils/motion';

type Tab = 'overview' | 'employees' | 'hire';
const TAB_ORDER: Tab[] = ['overview', 'employees', 'hire'];

type Props = {
  title: string;
  job: string;
  data: BossData;
};

function money(n: number): string {
  return `$${(n ?? 0).toLocaleString()}`;
}

export default function BossMenu({ title, job, data }: Props) {
  const [tab, setTab] = useState<Tab>('overview');
  const [dir, setDir] = useState<1 | -1>(1);
  const opts = data.options ?? {};

  const changeTab = (t: Tab) => {
    setDir(TAB_ORDER.indexOf(t) >= TAB_ORDER.indexOf(tab) ? 1 : -1);
    setTab(t);
  };

  // If a tab gets disabled by config, fall back to overview.
  useEffect(() => {
    if (tab === 'employees' && opts.employees === false) setTab('overview');
    if (tab === 'hire' && opts.hire === false) setTab('overview');
  }, [tab, opts.employees, opts.hire]);

  return (
    <Panel
      title={title}
      subtitle="Society management"
      icon={<FiBriefcase />}
      badge={job}
      width="w-[760px]"
      onClose={() => fetchNui('close')}
      footer={
        <>
          <Button variant="ghost" onClick={() => fetchNui('boss:refresh')}>
            <FiRefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
          <Button variant="primary" onClick={() => fetchNui('close')}>Close</Button>
        </>
      }
    >
      <Tabs current={tab} onChange={changeTab} options={opts} employees={data.employees.length} />

      <div className="mt-5 min-h-[330px]">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div key={tab} custom={dir} variants={slideVariants} initial="hidden" animate="show" exit="exit">
            {tab === 'overview'  && <Overview data={data} />}
            {tab === 'employees' && <Employees data={data} />}
            {tab === 'hire'      && <Hire />}
          </motion.div>
        </AnimatePresence>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Tabs — animated sliding pill (shared layout)
// ---------------------------------------------------------------------------
function Tabs({
  current, onChange, options, employees,
}: {
  current: Tab;
  onChange: (t: Tab) => void;
  options: BossData['options'];
  employees: number;
}) {
  const tabs: { id: Tab; label: string; icon: React.ReactNode; count?: number; visible: boolean }[] = [
    { id: 'overview',  label: 'Overview',  icon: <FiCreditCard />, visible: true },
    { id: 'employees', label: 'Employees', icon: <FiUsers />, count: employees, visible: options.employees !== false },
    { id: 'hire',      label: 'Hire',      icon: <FiUserPlus />, visible: options.hire !== false },
  ];

  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-[13px] bg-black/35 border border-nex-border">
      {tabs.filter((t) => t.visible).map((t) => {
        const active = current === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className="relative px-3.5 py-1.5 rounded-[10px] text-[13px] font-semibold tracking-tight"
          >
            {active && (
              <motion.span
                layoutId="boss-tab-pill"
                transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                className="absolute inset-0 rounded-[10px] border border-white/15"
                style={{
                  background: 'linear-gradient(180deg, rgb(var(--nex-accent-rgb) / 0.16), rgb(var(--nex-accent-rgb) / 0.05))',
                  boxShadow: '0 0 0 1px rgb(var(--nex-accent-rgb) / 0.22), 0 6px 18px -8px rgb(var(--nex-accent-rgb) / 0.5)',
                }}
              />
            )}
            <span className={`relative z-10 inline-flex items-center gap-2 [&>svg]:w-3.5 [&>svg]:h-3.5 ${active ? 'text-nex-bright' : 'text-nex-muted hover:text-nex-text'}`}>
              <span className={active ? 'text-nex-accent-soft inline-flex' : 'inline-flex'}>{t.icon}</span>
              {t.label}
              {t.count !== undefined && (
                <span className="ml-0.5 px-1.5 py-px rounded-full bg-black/40 border border-nex-border text-[10px] font-semibold text-nex-subtle tabular-nums">
                  {t.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Overview (balance + withdraw + deposit)
// ---------------------------------------------------------------------------
function Overview({ data }: { data: BossData }) {
  const [withdrawAmt, setWithdrawAmt] = useState<string>('');
  const [depositAmt, setDepositAmt]   = useState<string>('');

  const maxTx = Math.max(1, data.maxTx ?? 250000);
  const allowWithdraw = data.options.withdraw !== false;
  const allowDeposit  = data.options.deposit !== false;

  const balance = useCountUp(data.balance ?? 0, 900);

  const onWithdraw = async () => {
    const amount = Math.floor(Number(withdrawAmt));
    if (!Number.isFinite(amount) || amount <= 0) return;
    await fetchNui('boss:withdraw', { amount });
    setWithdrawAmt('');
  };

  const onDeposit = async () => {
    const amount = Math.floor(Number(depositAmt));
    if (!Number.isFinite(amount) || amount <= 0) return;
    await fetchNui('boss:deposit', { amount });
    setDepositAmt('');
  };

  return (
    <motion.div className="space-y-5" variants={staggerContainer(0.06, 0.02)} initial="hidden" animate="show">
      {/* Hero balance + key stats */}
      <motion.div variants={fadeUp} className="grid grid-cols-12 gap-3">
        <BalanceCard value={balance} />
        <div className="col-span-4 grid grid-rows-2 gap-3">
          <MiniStat icon={<FiUsers />} label="Employees" value={String(data.employees.length)} />
          <MiniStat icon={<FiDollarSign />} label="Max / Tx" value={money(maxTx)} />
        </div>
      </motion.div>

      {(allowWithdraw || allowDeposit) && (
        <motion.div variants={fadeUp} className="grid grid-cols-2 gap-4">
          {allowWithdraw && (
            <AmountAction
              tone="up"
              icon={<FiArrowUpRight />}
              label="Withdraw"
              hint={`Society → your wallet · max ${money(maxTx)} per tx`}
              value={withdrawAmt}
              setValue={setWithdrawAmt}
              max={Math.min(maxTx, Math.max(0, data.balance))}
              cta="Withdraw"
              onSubmit={onWithdraw}
            />
          )}
          {allowDeposit && (
            <AmountAction
              tone="down"
              icon={<FiArrowDownLeft />}
              label="Deposit"
              hint="Your wallet → the society account"
              value={depositAmt}
              setValue={setDepositAmt}
              max={maxTx}
              cta="Deposit"
              onSubmit={onDeposit}
            />
          )}
        </motion.div>
      )}
    </motion.div>
  );
}

function BalanceCard({ value }: { value: number }) {
  return (
    <div className="col-span-8 relative nex-card overflow-hidden p-5">
      <div
        className="absolute -right-10 -top-10 w-44 h-44 rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgb(var(--nex-accent-rgb) / 0.18), transparent 70%)' }}
      />
      <div className="relative flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-nex-muted">
        <FiCreditCard className="w-3.5 h-3.5 text-nex-accent-soft" />
        Society Balance
      </div>
      <div className="relative mt-2 text-[40px] leading-none font-extrabold text-nex-bright tabular-nums" style={{ textShadow: '0 2px 24px rgb(var(--nex-accent-rgb) / 0.35)' }}>
        ${value.toLocaleString()}
      </div>
      <div className="relative mt-3 h-1 rounded-full bg-white/[0.06] overflow-hidden">
        <motion.div
          className="h-full rounded-full bg-gradient-accent"
          initial={{ width: '0%' }}
          animate={{ width: '100%' }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  );
}

function MiniStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="nex-card px-4 py-3 flex flex-col justify-center">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-nex-muted [&>svg]:w-3 [&>svg]:h-3">
        <span className="text-nex-accent-soft inline-flex">{icon}</span>
        {label}
      </div>
      <div className="mt-1 text-[18px] font-bold text-nex-bright tabular-nums truncate">{value}</div>
    </div>
  );
}

function AmountAction({
  tone, icon, label, hint, value, setValue, max, cta, onSubmit,
}: {
  tone: 'up' | 'down';
  icon: React.ReactNode;
  label: string; hint: string;
  value: string; setValue: (v: string) => void;
  max: number; cta: string;
  onSubmit: () => Promise<void> | void;
}) {
  // Quick-set chips, filtered to what's actually affordable for this action.
  const chips = useMemo(
    () => [1000, 10000, 100000].filter((c) => c <= max),
    [max],
  );

  return (
    <div className="nex-card-interactive p-4 space-y-3">
      <div className="flex items-center gap-2.5">
        <span className={`inline-flex items-center justify-center w-8 h-8 rounded-nex-sm border [&>svg]:w-4 [&>svg]:h-4 ${
          tone === 'up'
            ? 'text-nex-accent bg-nex-accent-dim border-nex-border-bright'
            : 'text-nex-success bg-nex-success-dim border-nex-success/30'
        }`}>
          {icon}
        </span>
        <div className="min-w-0">
          <div className="font-semibold text-[14px] text-nex-bright leading-tight">{label}</div>
          <div className="text-[11px] text-nex-muted mt-0.5 truncate">{hint}</div>
        </div>
      </div>

      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') onSubmit(); }}
        placeholder="0"
        className="nex-input text-[15px]"
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {chips.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setValue(String(c))}
            className="px-2 py-1 rounded-nex-sm text-[11px] font-semibold text-nex-subtle bg-white/[0.04] border border-nex-border hover:border-nex-border-bright hover:text-nex-bright transition-colors tabular-nums"
          >
            ${c >= 1000 ? `${c / 1000}k` : c}
          </button>
        ))}
        {max > 0 && (
          <button
            type="button"
            onClick={() => setValue(String(max))}
            className="px-2 py-1 rounded-nex-sm text-[11px] font-semibold text-nex-subtle bg-white/[0.04] border border-nex-border hover:border-nex-border-bright hover:text-nex-bright transition-colors"
          >
            Max
          </button>
        )}
      </div>

      <div className="flex justify-end pt-0.5">
        <Button variant="primary" onClick={onSubmit}>{cta}</Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Employees
// ---------------------------------------------------------------------------
function Employees({ data }: { data: BossData }) {
  const employees = data.employees;
  const grades = data.grades;

  // Selected employee for the right-side action pane.
  const [selected, setSelected] = useState<Employee | null>(null);

  // When the underlying list refreshes, re-pick the same identifier if it
  // still exists; otherwise drop the selection.
  useEffect(() => {
    if (!selected) return;
    const next = employees.find((e) => e.identifier === selected.identifier) ?? null;
    setSelected(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees]);

  if (employees.length === 0) {
    return <EmptyState icon={<FiUsers />} title="No employees" body="Nobody is employed in this society yet." />;
  }

  return (
    <div className="grid grid-cols-5 gap-4">
      <div className="col-span-3 max-h-[420px] overflow-y-auto -mx-1 px-1 scrollbar-hide">
        <motion.div variants={staggerContainer(0.035, 0.02)} initial="hidden" animate="show" className="space-y-1.5">
          {employees.map((e) => {
            const active = selected?.identifier === e.identifier;
            return (
              <motion.button
                key={e.identifier}
                variants={fadeUp}
                onClick={() => setSelected(e)}
                whileTap={{ scale: 0.99 }}
                className={`relative w-full text-left rounded-nex px-3 py-2.5 flex items-center gap-3 border transition-colors ${
                  active ? 'border-transparent' : 'border-nex-border bg-white/[0.015] hover:bg-white/[0.04] hover:border-nex-border-light'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="emp-active"
                    transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                    className="absolute inset-0 rounded-nex border border-white/25"
                    style={{
                      background: 'linear-gradient(120deg, rgb(var(--nex-accent-rgb) / 0.16), rgb(var(--nex-accent-rgb) / 0.04))',
                      boxShadow: '0 0 0 1px rgb(var(--nex-accent-rgb) / 0.25), 0 10px 28px -14px rgb(var(--nex-accent-rgb) / 0.6)',
                    }}
                  />
                )}
                <Avatar name={e.name} online={e.online} />
                <div className="relative z-10 min-w-0 flex-1">
                  <div className={`text-[13px] font-semibold truncate ${active ? 'text-nex-bright' : 'text-nex-text'}`}>{e.name}</div>
                  <div className="text-[11px] text-nex-muted truncate">{e.grade_label || `Grade ${e.grade}`}</div>
                </div>
                <StatusBadge online={e.online} />
              </motion.button>
            );
          })}
        </motion.div>
      </div>

      <div className="col-span-2 nex-card p-4">
        <AnimatePresence mode="wait">
          {selected ? (
            <motion.div
              key={selected.identifier}
              initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <EmployeeActions employee={selected} grades={grades} />
            </motion.div>
          ) : (
            <motion.div
              key="placeholder"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="h-full flex items-center text-[12px] text-nex-muted leading-relaxed"
            >
              Select an employee to promote, demote, or fire them.
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function EmployeeActions({ employee, grades }: { employee: Employee; grades: BossData['grades'] }) {
  const [grade, setGrade] = useState<number>(employee.grade);

  // Re-sync when a different employee is selected.
  useEffect(() => { setGrade(employee.grade); }, [employee.identifier, employee.grade]);

  const sorted = useMemo(() => [...grades].sort((a, b) => a.grade - b.grade), [grades]);
  const dirty = grade !== employee.grade;

  const onApply = async () => {
    if (!dirty) return;
    await fetchNui('boss:promote', { identifier: employee.identifier, grade });
  };

  const onFire = async () => {
    const ok = await confirm({
      title: `Fire ${employee.name}?`,
      body: 'They will be set to unemployed. This cannot be undone from here.',
      confirmLabel: 'Fire',
      cancelLabel: 'Keep',
      danger: true,
    });
    if (!ok) return;
    await fetchNui('boss:fire', { identifier: employee.identifier });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Avatar name={employee.name} online={employee.online} size="lg" />
        <div className="min-w-0">
          <div className="font-bold text-[15px] text-nex-bright leading-tight truncate">{employee.name}</div>
          <div className="text-[11px] text-nex-muted mt-0.5">{employee.grade_label || `Grade ${employee.grade}`}</div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="nex-label flex items-center gap-1.5"><FiChevronUp className="w-3 h-3" /> Set Grade</div>
        <Select
          value={grade}
          onChange={(v) => setGrade(v)}
          options={sorted.map((g) => ({
            value: g.grade,
            label: `${g.grade} — ${g.label}`,
            hint: g.isboss ? 'boss' : undefined,
          }))}
        />
        <div className="pt-1 flex justify-end">
          <Button variant="primary" onClick={onApply} disabled={!dirty}>
            <FiUserCheck className="w-3.5 h-3.5" /> {dirty ? 'Apply' : 'No change'}
          </Button>
        </div>
      </div>

      <div className="border-t border-nex-border pt-4">
        <Button variant="danger" onClick={onFire} className="w-full">
          <FiUserX className="w-4 h-4" /> Fire Employee
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hire
// ---------------------------------------------------------------------------
function Hire() {
  const [players, setPlayers] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = async () => {
    setLoading(true);
    const res = await fetchNui<{ ok: boolean; players: Candidate[] }>('boss:hireList');
    setPlayers(res?.players ?? []);
    setLoading(false);
  };

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[12px] text-nex-muted">
          <span className="inline-flex w-1.5 h-1.5 rounded-full bg-nex-success animate-glow-pulse" />
          Players within hiring distance of you.
        </div>
        <Button variant="ghost" onClick={refresh} loading={loading} loadingLabel="Scanning…">
          <FiRefreshCw className="w-3.5 h-3.5" /> Refresh
        </Button>
      </div>

      <div className="max-h-[360px] overflow-y-auto -mx-1 px-1 scrollbar-hide">
        {players.length === 0 ? (
          <EmptyState icon={<FiUserPlus />} title="No nearby candidates" body="Have them stand next to you, then refresh." />
        ) : (
          <motion.div variants={staggerContainer(0.04, 0.02)} initial="hidden" animate="show" className="space-y-1.5">
            {players.map((p) => (
              <motion.div
                key={p.identifier}
                variants={fadeUp}
                className="nex-card px-3 py-2.5 flex items-center gap-3 hover:border-nex-border-light transition-colors"
              >
                <Avatar name={p.name} online />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-semibold text-nex-text truncate">{p.name}</div>
                  <div className="text-[11px] text-nex-muted truncate">{p.job}</div>
                </div>
                <Button
                  variant="primary"
                  onClick={async () => { await fetchNui('boss:hire', { identifier: p.identifier }); refresh(); }}
                >
                  <FiUserPlus className="w-3.5 h-3.5" /> Hire
                </Button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Misc
// ---------------------------------------------------------------------------
function Avatar({ name, online, size = 'md' }: { name: string; online?: boolean; size?: 'md' | 'lg' }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';
  const dim = size === 'lg' ? 'w-11 h-11 text-[14px]' : 'w-9 h-9 text-[12px]';
  return (
    <span className={`relative z-10 shrink-0 ${dim} rounded-[10px] grid place-items-center font-bold text-nex-bright bg-white/[0.06] border border-nex-border`}>
      {initials}
      <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#0f0f13] ${online ? 'bg-nex-success' : 'bg-nex-dim'}`} />
    </span>
  );
}

function StatusBadge({ online }: { online: boolean }) {
  return (
    <span className={`relative z-10 inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
      online ? 'text-nex-success bg-nex-success-dim border-nex-success/30' : 'text-nex-dim bg-white/[0.03] border-nex-border'
    }`}>
      <span className={`w-1.5 h-1.5 rounded-full ${online ? 'bg-nex-success animate-glow-pulse' : 'bg-nex-dim'}`} />
      {online ? 'Online' : 'Offline'}
    </span>
  );
}

function EmptyState({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="py-14 text-center">
      <div className="mx-auto w-14 h-14 rounded-2xl bg-white/[0.04] border border-nex-border grid place-items-center text-nex-muted mb-4 [&>svg]:w-6 [&>svg]:h-6 animate-float">
        {icon}
      </div>
      <div className="text-[14px] font-semibold text-nex-subtle">{title}</div>
      <div className="text-[12px] text-nex-muted mt-1">{body}</div>
    </div>
  );
}
