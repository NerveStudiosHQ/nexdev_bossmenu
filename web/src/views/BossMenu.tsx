import { useEffect, useMemo, useState } from 'react';
import Panel from '../components/Panel';
import Button from '../components/Button';
import Select from '../components/Select';
import { confirm } from '../components/confirm';
import { fetchNui, type BossData, type Candidate, type Employee } from '../nui';

type Tab = 'overview' | 'employees' | 'hire';

type Props = {
  title: string;
  job: string;
  data: BossData;
};

function formatMoney(n: number): string {
  return `$${(n ?? 0).toLocaleString()}`;
}

export default function BossMenu({ title, data }: Props) {
  const [tab, setTab] = useState<Tab>('overview');
  const opts = data.options ?? {};

  // If a tab gets disabled by config, fall back to overview.
  useEffect(() => {
    if (tab === 'employees' && opts.employees === false) setTab('overview');
    if (tab === 'hire' && opts.hire === false) setTab('overview');
  }, [tab, opts.employees, opts.hire]);

  return (
    <Panel
      title={title}
      subtitle="Society management"
      width="w-[720px]"
      footer={
        <>
          <Button variant="ghost" onClick={() => fetchNui('boss:refresh')}>Refresh</Button>
          <Button variant="primary" onClick={() => fetchNui('close')}>Close</Button>
        </>
      }
    >
      <Tabs current={tab} setTab={setTab} options={opts} />

      <div className="mt-5">
        {tab === 'overview'  && <Overview data={data} />}
        {tab === 'employees' && <Employees data={data} />}
        {tab === 'hire'      && <Hire />}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------
function Tabs({
  current, setTab, options,
}: {
  current: Tab;
  setTab: (t: Tab) => void;
  options: BossData['options'];
}) {
  const tabs: { id: Tab; label: string; visible: boolean }[] = [
    { id: 'overview',  label: 'Overview',  visible: true },
    { id: 'employees', label: 'Employees', visible: options.employees !== false },
    { id: 'hire',      label: 'Hire',      visible: options.hire !== false },
  ];

  return (
    <div className="flex items-center gap-1 border-b border-white/10">
      {tabs.filter(t => t.visible).map((t) => (
        <button
          key={t.id}
          onClick={() => setTab(t.id)}
          className={[
            'px-4 py-2 text-sm font-medium rounded-t-md transition-colors text-white',
            current === t.id
              ? 'bg-white/10 border-b-2 border-white'
              : 'hover:bg-white/5 border-b-2 border-transparent',
          ].join(' ')}
        >
          {t.label}
        </button>
      ))}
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
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Society Balance" value={formatMoney(data.balance)} emphasis />
        <Stat label="Employees"       value={String(data.employees.length)} />
        <Stat label="Max Per Tx"      value={formatMoney(maxTx)} />
      </div>

      {(allowWithdraw || allowDeposit) && (
        <div className="grid grid-cols-2 gap-4">
          {allowWithdraw && (
            <AmountAction
              label="Withdraw"
              hint={`Move funds from society to your wallet (max ${formatMoney(maxTx)} per tx).`}
              value={withdrawAmt}
              setValue={setWithdrawAmt}
              max={maxTx}
              cta="Withdraw"
              onSubmit={onWithdraw}
            />
          )}
          {allowDeposit && (
            <AmountAction
              label="Deposit"
              hint={`Move funds from your wallet to the society.`}
              value={depositAmt}
              setValue={setDepositAmt}
              max={maxTx}
              cta="Deposit"
              onSubmit={onDeposit}
            />
          )}
        </div>
      )}
    </div>
  );
}

function AmountAction({
  label, hint, value, setValue, max, cta, onSubmit,
}: {
  label: string; hint: string;
  value: string; setValue: (v: string) => void;
  max: number; cta: string;
  onSubmit: () => Promise<void> | void;
}) {
  return (
    <div className="bg-black/40 border border-white/10 rounded-lg p-4 space-y-3 hover:border-white/20 transition-colors">
      <div>
        <div className="font-semibold text-base">{label}</div>
        <div className="text-xs text-white mt-1">{hint}</div>
      </div>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Amount"
        className="w-full bg-black/60 border border-white/15 rounded-md px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-white/40"
      />
      <div className="flex justify-end">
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
    const next = employees.find(e => e.identifier === selected.identifier) ?? null;
    setSelected(next);
  }, [employees]);

  if (employees.length === 0) {
    return (
      <div className="py-12 text-center text-white text-sm">
        No employees currently in this society.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-5 gap-4 min-h-[300px]">
      <div className="col-span-3 max-h-[420px] overflow-y-auto -mx-2 px-2">
        <table className="w-full text-sm">
          <thead className="text-[10px] uppercase text-white sticky top-0 bg-ink-50">
            <tr className="border-b border-white/10">
              <th className="text-left py-2 px-2">Name</th>
              <th className="text-left py-2 px-2">Grade</th>
              <th className="text-left py-2 px-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((e) => (
              <tr
                key={e.identifier}
                onClick={() => setSelected(e)}
                className={[
                  'border-b border-white/5 cursor-pointer transition-colors',
                  selected?.identifier === e.identifier
                    ? 'bg-white/10'
                    : 'hover:bg-white/5',
                ].join(' ')}
              >
                <td className="py-2 px-2 truncate max-w-[200px]">{e.name}</td>
                <td className="py-2 px-2 text-white">
                  {e.grade_label || `Grade ${e.grade}`}
                </td>
                <td className="py-2 px-2">
                  <span
                    className={[
                      'inline-flex items-center gap-2 text-[11px] px-2 py-0.5 rounded-md text-white',
                      e.online ? 'bg-white/15' : 'bg-white/5',
                    ].join(' ')}
                  >
                    <StatusArrow online={e.online} />
                    {e.online ? 'Online' : 'Offline'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="col-span-2 bg-black/40 border border-white/10 rounded-lg p-4">
        {selected ? (
          <EmployeeActions
            employee={selected}
            grades={grades}
            onChange={() => { /* server pushes refresh via boss:data */ }}
          />
        ) : (
          <div className="text-sm text-white">
            Select an employee from the list to promote, demote, or fire them.
          </div>
        )}
      </div>
    </div>
  );
}

function EmployeeActions({
  employee, grades, onChange,
}: {
  employee: Employee;
  grades: BossData['grades'];
  onChange: () => void;
}) {
  const [grade, setGrade] = useState<number>(employee.grade);

  // Re-sync when a different employee is selected.
  useEffect(() => { setGrade(employee.grade); }, [employee.identifier]);

  const onPromote = async () => {
    await fetchNui('boss:promote', { identifier: employee.identifier, grade });
    onChange();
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
    onChange();
  };

  const sorted = useMemo(() => [...grades].sort((a, b) => a.grade - b.grade), [grades]);

  return (
    <div className="space-y-4">
      <div>
        <div className="font-semibold text-lg leading-tight">{employee.name}</div>
        <div className="text-xs text-white mt-1">
          Current grade: {employee.grade_label || `Grade ${employee.grade}`}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-[10px] uppercase text-white">Set Grade</div>
        <Select
          value={grade}
          onChange={(v) => setGrade(v)}
          options={sorted.map((g) => ({
            value: g.grade,
            label: `${g.grade} — ${g.label}`,
            hint: g.isboss ? 'boss' : undefined,
          }))}
        />
        <div className="pt-2 flex justify-end">
          <Button variant="primary" onClick={onPromote}>Apply</Button>
        </div>
      </div>

      <div className="border-t border-white/10 pt-4">
        <Button variant="danger" onClick={onFire} className="w-full">Fire Employee</Button>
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
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-white">
          Players within hiring distance of you.
        </div>
        <Button variant="ghost" onClick={refresh}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </Button>
      </div>

      <div className="max-h-[360px] overflow-y-auto -mx-2 px-2">
        {players.length === 0 ? (
          <div className="py-12 text-center text-white text-sm">
            No nearby candidates. Have them stand next to you and refresh.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-[10px] uppercase text-white">
              <tr className="border-b border-white/10">
                <th className="text-left py-2 px-2">Name</th>
                <th className="text-left py-2 px-2">Current Job</th>
                <th className="text-right py-2 px-2"></th>
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.identifier} className="border-b border-white/5 hover:bg-white/5">
                  <td className="py-2 px-2 truncate max-w-[220px]">{p.name}</td>
                  <td className="py-2 px-2 text-white">{p.job}</td>
                  <td className="py-2 px-2 text-right">
                    <Button
                      variant="primary"
                      onClick={async () => {
                        await fetchNui('boss:hire', { identifier: p.identifier });
                        refresh();
                      }}
                    >
                      Hire
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Misc
// ---------------------------------------------------------------------------
function Stat({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className="bg-black/40 border border-white/10 rounded-md px-3 py-2 transition-colors hover:border-white/20">
      <div className="text-[10px] uppercase text-white">{label}</div>
      <div className={emphasis ? 'text-2xl font-semibold mt-1 tabular-nums text-white' : 'text-base mt-1 tabular-nums text-white'}>
        {value}
      </div>
    </div>
  );
}

// Right-pointing chevron arrow. Filled white (with a black stroke for
// definition) when the player is online, hollow outline when offline — same
// silhouette so the eye lines up between rows.
function StatusArrow({ online }: { online: boolean }) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      aria-hidden
      className="shrink-0"
    >
      <path
        d="M 2.5 1.25 L 7.25 5 L 2.5 8.75 Z"
        fill={online ? '#ffffff' : 'none'}
        stroke={online ? '#000000' : '#ffffff'}
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}
