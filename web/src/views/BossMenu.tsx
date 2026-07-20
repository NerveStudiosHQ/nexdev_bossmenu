import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FiRefreshCw, FiArrowUpRight, FiArrowDownLeft, FiUsers, FiSearch,
  FiCreditCard, FiUserPlus, FiUserCheck, FiUserX, FiDollarSign,
  FiBriefcase, FiGrid, FiChevronUp, FiHash,
} from 'react-icons/fi';
import Shell, { Section } from '../components/Shell';
import Button from '../components/Button';
import Select from '../components/Select';
import { confirm } from '../components/confirm';
import { fetchNui, type BossData, type Candidate, type Employee, type Grade } from '../nui';
import { t } from '../locale';
import { fadeUp, slideVariants, staggerContainer, useCountUp } from '../utils/motion';

type Tab = 'overview' | 'employees' | 'hire';
const TAB_ORDER: Tab[] = ['overview', 'employees', 'hire'];

type Props = {
  title: string;
  job: string;
  icon?: string;
  data: BossData;
};

function money(n: number): string {
  return `$${(n ?? 0).toLocaleString()}`;
}

export default function BossMenu({ title, job, icon, data }: Props) {
  const [tab, setTab] = useState<Tab>('overview');
  const [dir, setDir] = useState<1 | -1>(1);
  const opts = data.options ?? {};

  const changeTab = (next: Tab) => {
    setDir(TAB_ORDER.indexOf(next) >= TAB_ORDER.indexOf(tab) ? 1 : -1);
    setTab(next);
  };

  // If a tab gets disabled by config, fall back to overview.
  useEffect(() => {
    if (tab === 'employees' && opts.employees === false) setTab('overview');
    if (tab === 'hire' && opts.hire === false) setTab('overview');
  }, [tab, opts.employees, opts.hire]);

  const online = data.employees.filter((e) => e.online).length;

  const nav = [
    { id: 'overview',  label: t('boss.tabs.overview'),  icon: <FiGrid /> },
    ...(opts.employees !== false
      ? [{ id: 'employees', label: t('boss.tabs.employees'), icon: <FiUsers />, count: data.employees.length }]
      : []),
    ...(opts.hire !== false
      ? [{ id: 'hire', label: t('boss.tabs.hire'), icon: <FiUserPlus /> }]
      : []),
  ];

  return (
    <Shell
      title={title}
      subtitle={t('boss.subtitle')}
      icon={icon ? <img src={icon} alt="" className="w-full h-full object-contain" /> : <FiBriefcase />}
      iconBare={!!icon}
      badge={job}
      nav={nav}
      activeNav={tab}
      onNav={(id) => changeTab(id as Tab)}
      onClose={() => fetchNui('close')}
      headerRight={
        <div className="flex items-center gap-2 shrink-0">
          {opts.balance !== false && (
            <div className="h-11 px-4 rounded-ox border border-[#373a40] bg-[#25262b] flex items-center gap-2.5">
              <FiCreditCard className="w-4 h-4 text-zinc-400" />
              <span className="text-[15px] font-bold text-white tabular-nums">{money(data.balance)}</span>
            </div>
          )}
          <button
            onClick={() => fetchNui('boss:refresh')}
            title={t('common.refresh')}
            className="w-11 h-11 rounded-ox border border-[#373a40] bg-[#25262b] hover:bg-[#2c2e33] hover:border-[#5c5f66] flex items-center justify-center text-zinc-300 hover:text-white transition-colors"
          >
            <FiRefreshCw className="w-4 h-4" />
          </button>
        </div>
      }
      sidebarFooter={
        <div className="rounded-ox bg-[#1a1b1e] border border-[#2c2e33] p-3">
          <div className="text-[13px] font-semibold text-zinc-300">{t('boss.employees')}</div>
          <div className="mt-2 flex items-center gap-2 rounded-ox-sm bg-[#25262b] border border-[#373a40] px-2.5 py-1.5 text-[13px] font-semibold text-zinc-200">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80]" />
            <span className="tabular-nums">{t('boss.online_count', `${online} / ${data.employees.length}`)}</span>
          </div>
        </div>
      }
    >
      <AnimatePresence mode="wait" custom={dir}>
        <motion.div key={tab} custom={dir} variants={slideVariants} initial="hidden" animate="show" exit="exit">
          {tab === 'overview'  && <Overview data={data} online={online} />}
          {tab === 'employees' && <Employees data={data} />}
          {tab === 'hire'      && <Hire />}
        </motion.div>
      </AnimatePresence>
    </Shell>
  );
}

// ---------------------------------------------------------------------------
// Overview — stat cards + treasury
// ---------------------------------------------------------------------------
function Overview({ data, online }: { data: BossData; online: number }) {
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
      {/* Stat cards */}
      <motion.div variants={fadeUp} className="grid grid-cols-3 gap-4">
        <StatCard icon={<FiCreditCard />} title={t('boss.balance')} value={`$${balance.toLocaleString()}`} wide />
        <StatCard icon={<FiUsers />} title={t('boss.employees')} value={String(data.employees.length)} hint={t('boss.online_count', online)} />
        <StatCard icon={<FiDollarSign />} title={t('boss.max_tx')} value={money(maxTx)} />
      </motion.div>

      {/* Treasury */}
      {(allowWithdraw || allowDeposit) && (
        <motion.div variants={fadeUp}>
          <Section title={t('boss.treasury')} icon={<FiCreditCard />}>
            <div className="grid grid-cols-2 gap-4">
              {allowWithdraw && (
                <AmountAction
                  tone="up"
                  icon={<FiArrowUpRight />}
                  label={t('boss.withdraw')}
                  hint={t('boss.withdraw_hint', money(maxTx))}
                  value={withdrawAmt}
                  setValue={setWithdrawAmt}
                  max={Math.min(maxTx, Math.max(0, data.balance))}
                  cta={t('boss.withdraw')}
                  onSubmit={onWithdraw}
                />
              )}
              {allowDeposit && (
                <AmountAction
                  tone="down"
                  icon={<FiArrowDownLeft />}
                  label={t('boss.deposit')}
                  hint={t('boss.deposit_hint')}
                  value={depositAmt}
                  setValue={setDepositAmt}
                  max={maxTx}
                  cta={t('boss.deposit')}
                  onSubmit={onDeposit}
                />
              )}
            </div>
          </Section>
        </motion.div>
      )}
    </motion.div>
  );
}

/** Crafting-spec stat card: header band + divider + big tabular value. */
function StatCard({ icon, title, value, hint, wide }: {
  icon: React.ReactNode; title: string; value: string; hint?: string; wide?: boolean;
}) {
  return (
    <div className="ox-card ox-card-hover px-4">
      <div className="divide-y divide-[#2c2e33]">
        <div className="flex justify-between items-center py-3">
          <h3 className="text-[14px] font-semibold text-zinc-300 truncate">{title}</h3>
          <div className="w-10 h-10 rounded-ox bg-[#1a1b1e] border border-[#2c2e33] flex items-center justify-center text-white [&>svg]:w-4 [&>svg]:h-4 shrink-0">
            {icon}
          </div>
        </div>
        <div className="py-4">
          <div className={`${wide ? 'text-[30px]' : 'text-[26px]'} font-bold text-white tabular-nums leading-none truncate`}>
            {value}
          </div>
          {hint && (
            <div className="mt-2 text-[13px] font-medium text-zinc-400 tabular-nums">{hint}</div>
          )}
        </div>
      </div>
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
    <div className="ox-card p-4 space-y-3.5">
      <div className="flex items-center gap-3">
        <span className={`inline-flex items-center justify-center w-10 h-10 rounded-ox border [&>svg]:w-4 [&>svg]:h-4 shrink-0 ${
          tone === 'up'
            ? 'text-white bg-[#1a1b1e] border-[#2c2e33]'
            : 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30'
        }`}>
          {icon}
        </span>
        <div className="min-w-0">
          <div className="font-semibold text-[15px] text-white leading-tight">{label}</div>
          <div className="text-[13px] text-zinc-400 mt-0.5 truncate">{hint}</div>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="relative flex-1">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-zinc-500">$</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') onSubmit(); }}
            placeholder="0"
            className="ox-input !pl-7 tabular-nums"
          />
        </div>
        <Button variant="primary" onClick={onSubmit} className="shrink-0">{cta}</Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {chips.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setValue(String(c))}
            className="h-8 px-2.5 rounded-ox-sm text-[13px] font-semibold text-zinc-300 bg-[#1a1b1e] border border-[#2c2e33] hover:border-[#5c5f66] hover:text-white transition-colors tabular-nums"
          >
            ${c >= 1000 ? `${c / 1000}k` : c}
          </button>
        ))}
        {max > 0 && (
          <button
            type="button"
            onClick={() => setValue(String(max))}
            className="h-8 px-2.5 rounded-ox-sm text-[13px] font-semibold text-zinc-300 bg-[#1a1b1e] border border-[#2c2e33] hover:border-[#5c5f66] hover:text-white transition-colors"
          >
            {t('common.max')}
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Employees — searchable roster + detail pane inside one layered section
// ---------------------------------------------------------------------------
function Employees({ data }: { data: BossData }) {
  const employees = data.employees;
  const grades = data.grades;

  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Employee | null>(null);

  // When the underlying list refreshes, re-pick the same identifier if it
  // still exists; otherwise drop the selection.
  useEffect(() => {
    if (!selected) return;
    const next = employees.find((e) => e.identifier === selected.identifier) ?? null;
    setSelected(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((e) =>
      e.name.toLowerCase().includes(q) || (e.grade_label || '').toLowerCase().includes(q),
    );
  }, [employees, query]);

  return (
    <Section
      title={t('boss.roster')}
      icon={<FiUsers />}
      right={
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="h-9 px-3 rounded-ox-sm bg-[#25262b] border border-[#373a40] flex items-center text-[13px] font-semibold text-zinc-300 tabular-nums">
            {filtered.length} / {employees.length}
          </span>
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('boss.search_employees')}
              className="ox-input !h-9 !pl-9 w-56 !text-[13px]"
            />
          </div>
        </div>
      }
    >
      {employees.length === 0 ? (
        <EmptyState icon={<FiUsers />} title={t('boss.no_employees_title')} body={t('boss.no_employees_body')} />
      ) : (
        <div className="grid grid-cols-5 gap-4">
          <div className="col-span-3 max-h-[400px] overflow-y-auto -m-1 p-1 scrollbar-hide">
            {filtered.length === 0 ? (
              <div className="py-12 text-center text-[14px] text-zinc-500">{t('admin.no_matches_title')}</div>
            ) : (
              <motion.div variants={staggerContainer(0.03, 0.02)} initial="hidden" animate="show" className="space-y-2">
                {filtered.map((e) => {
                  const active = selected?.identifier === e.identifier;
                  return (
                    <motion.button
                      key={e.identifier}
                      variants={fadeUp}
                      onClick={() => setSelected(e)}
                      whileTap={{ scale: 0.99 }}
                      className={`relative w-full text-left rounded-ox px-3.5 py-3 flex items-center gap-3 border transition-colors ${
                        active ? 'border-transparent' : 'border-[#373a40] bg-[#25262b] hover:bg-[#2c2e33] hover:border-[#5c5f66]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="emp-active"
                          transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                          className="absolute inset-0 rounded-ox bg-[#2c2e33] border border-[#5c5f66]"
                        />
                      )}
                      <Avatar name={e.name} online={e.online} />
                      <div className="relative z-10 min-w-0 flex-1">
                        <div className={`text-[14px] font-semibold truncate ${active ? 'text-white' : 'text-zinc-200'}`}>{e.name}</div>
                        <div className="mt-1">
                          <span className="inline-flex items-center rounded-ox-sm bg-[#1a1b1e] border border-[#2c2e33] px-1.5 py-0.5 text-[12px] font-medium text-zinc-400">
                            {e.grade_label || t('common.grade', e.grade)}
                          </span>
                        </div>
                      </div>
                      <StatusBadge online={e.online} />
                    </motion.button>
                  );
                })}
              </motion.div>
            )}
          </div>

          <div className="col-span-2 ox-card p-4 self-start">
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
                  className="py-10 text-center"
                >
                  <div className="mx-auto w-12 h-12 rounded-full border border-[#373a40] bg-[#1a1b1e] grid place-items-center text-zinc-600 mb-3">
                    <FiUserCheck className="w-5 h-5" />
                  </div>
                  <div className="text-[13px] text-zinc-500 leading-relaxed">{t('boss.select_employee')}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
    </Section>
  );
}

function EmployeeActions({ employee, grades }: { employee: Employee; grades: Grade[] }) {
  const [grade, setGrade] = useState<number>(employee.grade);

  // Re-sync when a different employee is selected.
  useEffect(() => { setGrade(employee.grade); }, [employee.identifier, employee.grade]);

  const sorted = useMemo(() => [...grades].sort((a, b) => a.grade - b.grade), [grades]);
  const chosen = sorted.find((g) => g.grade === grade);
  const dirty = grade !== employee.grade;

  const onApply = async () => {
    if (!dirty) return;
    await fetchNui('boss:promote', { identifier: employee.identifier, grade });
  };

  const onFire = async () => {
    const ok = await confirm({
      title: t('boss.fire_confirm_title', employee.name),
      body: t('boss.fire_confirm_body'),
      confirmLabel: t('boss.fire'),
      cancelLabel: t('boss.keep'),
      danger: true,
    });
    if (!ok) return;
    await fetchNui('boss:fire', { identifier: employee.identifier });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-ox bg-[#1a1b1e] border border-[#2c2e33] p-3">
        <Avatar name={employee.name} online={employee.online} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="font-bold text-[15px] text-white leading-tight truncate">{employee.name}</div>
          <div className="text-[13px] text-zinc-400 mt-0.5 truncate">{employee.grade_label || t('common.grade', employee.grade)}</div>
        </div>
        <StatusBadge online={employee.online} />
      </div>

      <div className="space-y-2.5">
        <div className="ox-label flex items-center gap-1.5 !mb-0"><FiChevronUp className="w-3.5 h-3.5" /> {t('boss.set_grade')}</div>
        <Select
          value={grade}
          onChange={(v) => setGrade(v)}
          options={sorted.map((g) => ({
            value: g.grade,
            label: `${g.grade} — ${g.label}${g.isboss ? ' ★' : ''}`,
            hint: g.salary > 0 ? money(g.salary) : undefined,
          }))}
        />
        {chosen && chosen.salary > 0 && (
          <div className="flex items-center justify-between rounded-ox bg-[#1a1b1e] border border-[#2c2e33] px-3 py-2.5 text-[13px]">
            <span className="text-zinc-400 font-medium">{t('boss.salary')}</span>
            <span className="text-white font-semibold tabular-nums">{money(chosen.salary)}</span>
          </div>
        )}
        <Button variant="primary" onClick={onApply} disabled={!dirty} className="w-full">
          <FiUserCheck className="w-3.5 h-3.5" /> {dirty ? t('common.apply') : t('boss.no_change')}
        </Button>
      </div>

      <div className="ox-divider" />

      <Button variant="danger" onClick={onFire} className="w-full">
        <FiUserX className="w-4 h-4" /> {t('boss.fire_employee')}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hire — live nearby candidates in a layered section
// ---------------------------------------------------------------------------
function Hire() {
  const [players, setPlayers] = useState<Candidate[]>([]);
  const [query, setQuery] = useState('');

  const refresh = async () => {
    const res = await fetchNui<{ ok: boolean; players: Candidate[] }>('boss:hireList');
    setPlayers(res?.players ?? []);
  };

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return players;
    return players.filter((p) => p.name.toLowerCase().includes(q) || p.job.toLowerCase().includes(q));
  }, [players, query]);

  return (
    <Section
      title={t('boss.tabs.hire')}
      icon={<FiUserPlus />}
      right={
        <div className="relative shrink-0">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500 pointer-events-none" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('boss.search_candidates')}
            className="ox-input !h-9 !pl-9 w-56 !text-[13px]"
          />
        </div>
      }
    >
      <div className="flex items-center gap-2.5 rounded-ox bg-[#25262b] border border-[#373a40] px-3.5 py-2.5 text-[13px] font-medium text-zinc-300 mb-4">
        <span className="inline-flex w-2 h-2 rounded-full bg-[#4ade80] animate-pulse" />
        {t('boss.hire_nearby')}
      </div>

      <div className="max-h-[360px] overflow-y-auto -m-1 p-1 scrollbar-hide">
        {filtered.length === 0 ? (
          <EmptyState icon={<FiUserPlus />} title={t('boss.no_candidates_title')} body={t('boss.no_candidates_body')} />
        ) : (
          <motion.div variants={staggerContainer(0.04, 0.02)} initial="hidden" animate="show" className="grid grid-cols-2 gap-3">
            {filtered.map((p) => (
              <motion.div
                key={p.identifier}
                variants={fadeUp}
                className="ox-card ox-card-hover p-4 flex items-center gap-3"
              >
                <Avatar name={p.name} online />
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold text-white truncate">{p.name}</div>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <span className="inline-flex items-center rounded-ox-sm bg-[#1a1b1e] border border-[#2c2e33] px-1.5 py-0.5 text-[12px] font-medium text-zinc-300 truncate">
                      {p.job}
                    </span>
                    <span className="inline-flex items-center gap-0.5 rounded-ox-sm bg-[#1a1b1e] border border-[#2c2e33] px-1.5 py-0.5 text-[12px] font-medium text-zinc-400 tabular-nums shrink-0">
                      <FiHash className="w-3 h-3" />{p.source}
                    </span>
                  </div>
                </div>
                <Button
                  variant="primary"
                  className="!h-9 !px-3 !text-[13px] shrink-0"
                  onClick={async () => { await fetchNui('boss:hire', { identifier: p.identifier }); refresh(); }}
                >
                  <FiUserPlus className="w-3.5 h-3.5" /> {t('boss.hire')}
                </Button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Misc
// ---------------------------------------------------------------------------
function Avatar({ name, online, size = 'md' }: { name: string; online?: boolean; size?: 'md' | 'lg' }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';
  const dim = size === 'lg' ? 'w-11 h-11 text-[14px]' : 'w-10 h-10 text-[13px]';
  return (
    <span className={`relative z-10 shrink-0 ${dim} rounded-ox grid place-items-center font-bold text-white bg-[#1a1b1e] border border-[#2c2e33]`}>
      {initials}
      <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#25262b] ${online ? 'bg-[#4ade80]' : 'bg-[#5c5f66]'}`} />
    </span>
  );
}

function StatusBadge({ online }: { online: boolean }) {
  return (
    <span className={`relative z-10 inline-flex items-center gap-1.5 text-[12px] font-semibold px-2.5 py-1 rounded-full border shrink-0 ${
      online ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' : 'text-zinc-500 bg-[#1a1b1e] border-[#2c2e33]'
    }`}>
      <span className={`w-1.5 h-1.5 rounded-full ${online ? 'bg-[#4ade80]' : 'bg-[#5c5f66]'}`} />
      {online ? t('common.online') : t('common.offline')}
    </span>
  );
}

function EmptyState({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="py-14 text-center">
      <div className="mx-auto w-16 h-16 rounded-full border border-[#373a40] bg-[#25262b] grid place-items-center text-zinc-600 mb-4 [&>svg]:w-7 [&>svg]:h-7">
        {icon}
      </div>
      <div className="text-[15px] font-medium text-zinc-400">{title}</div>
      <div className="text-[13px] text-zinc-500 mt-1">{body}</div>
    </div>
  );
}
