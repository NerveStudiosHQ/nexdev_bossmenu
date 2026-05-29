import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FiMapPin, FiRefreshCw, FiPlusCircle, FiTrash2, FiNavigation,
  FiSearch, FiMap, FiBriefcase, FiCrosshair,
} from 'react-icons/fi';
import Panel from '../components/Panel';
import Button from '../components/Button';
import Select from '../components/Select';
import { confirm } from '../components/confirm';
import { fetchNui, type AdminData } from '../nui';
import { fadeUp, spring, staggerContainer, useCountUp } from '../utils/motion';

type Props = {
  title: string;
  data: AdminData;
};

export default function AdminPanel({ title, data }: Props) {
  const [selectedJob, setSelectedJob] = useState<string>('');
  const [filter, setFilter] = useState('');

  useEffect(() => {
    if (!selectedJob && data.jobs.length > 0) setSelectedJob(data.jobs[0].name);
  }, [data.jobs, selectedJob]);

  const filtered = useMemo(() => {
    const f = filter.trim().toLowerCase();
    if (!f) return data.locations;
    return data.locations.filter((l) =>
      (l.label || l.job).toLowerCase().includes(f) || String(l.id).includes(f),
    );
  }, [filter, data.locations]);

  const locCount = useCountUp(data.locations.length, 700);
  const jobCount = useCountUp(data.jobs.length, 700);

  const onPlace = async () => {
    if (!selectedJob) return;
    await fetchNui('admin:place', { job: selectedJob });
  };

  return (
    <Panel
      title={title}
      subtitle="Place & manage boss-menu access points"
      icon={<FiMapPin />}
      badge="ADMIN"
      width="w-[800px]"
      onClose={() => fetchNui('close')}
      footer={
        <>
          <Button variant="ghost" onClick={() => fetchNui('admin:refresh')}>
            <FiRefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
          <Button variant="primary" onClick={() => fetchNui('close')}>Close</Button>
        </>
      }
    >
      <motion.div variants={staggerContainer(0.06, 0.02)} initial="hidden" animate="show" className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          {/* Place card */}
          <motion.div variants={fadeUp} className="nex-card-interactive p-4 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-nex-sm text-nex-accent bg-nex-accent-dim border border-nex-border-bright [&>svg]:w-4 [&>svg]:h-4">
                <FiCrosshair />
              </span>
              <div>
                <div className="font-semibold text-[14px] text-nex-bright leading-tight">Place at my position</div>
                <div className="text-[11px] text-nex-muted mt-0.5">Drops a marker for the selected job here.</div>
              </div>
            </div>

            <Select
              value={selectedJob || null}
              onChange={(v) => setSelectedJob(v)}
              placeholder={data.jobs.length === 0 ? 'No jobs available' : 'Pick a job…'}
              disabled={data.jobs.length === 0}
              options={data.jobs.map((j) => ({ value: j.name, label: j.label, hint: j.name }))}
              maxPanelHeight={320}
            />

            <div className="flex justify-end">
              <Button variant="primary" onClick={onPlace} disabled={!selectedJob}>
                <FiPlusCircle className="w-3.5 h-3.5" /> Place Here
              </Button>
            </div>
          </motion.div>

          {/* Stats card */}
          <motion.div variants={fadeUp} className="nex-card p-4">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-nex-muted">
              <FiMap className="w-3.5 h-3.5 text-nex-accent-soft" /> Live counts
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <StatTile icon={<FiMapPin />} label="Locations" value={locCount} />
              <StatTile icon={<FiBriefcase />} label="Eligible jobs" value={jobCount} />
            </div>
          </motion.div>
        </div>

        {/* Existing locations */}
        <motion.div variants={fadeUp}>
          <div className="flex items-center justify-between mb-2.5">
            <div className="nex-section-header uppercase tracking-[0.08em]">Existing Locations</div>
            <div className="relative">
              <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-nex-dim pointer-events-none" />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter…"
                className="nex-input !py-1.5 !pl-8 w-52 text-[12px]"
              />
            </div>
          </div>

          <div className="max-h-[300px] overflow-y-auto -mx-1 px-1 scrollbar-hide">
            {filtered.length === 0 ? (
              <div className="py-12 text-center">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-white/[0.04] border border-nex-border grid place-items-center text-nex-muted mb-4 animate-float">
                  <FiMapPin className="w-6 h-6" />
                </div>
                <div className="text-[14px] font-semibold text-nex-subtle">
                  {data.locations.length === 0 ? 'No locations yet' : 'No matches'}
                </div>
                <div className="text-[12px] text-nex-muted mt-1">
                  {data.locations.length === 0 ? 'Place one above to get started.' : 'Try a different filter.'}
                </div>
              </div>
            ) : (
              <motion.div variants={staggerContainer(0.035, 0.02)} initial="hidden" animate="show" className="space-y-1.5">
                <AnimatePresence initial={false}>
                  {filtered.map((l) => (
                    <motion.div
                      key={l.id}
                      layout
                      variants={fadeUp}
                      initial="hidden"
                      animate="show"
                      exit={{ opacity: 0, x: -16, transition: { duration: 0.15 } }}
                      className="nex-card px-3.5 py-2.5 flex items-center gap-3 hover:border-nex-border-light transition-colors"
                    >
                      <span className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-nex-sm bg-white/[0.05] border border-nex-border font-mono text-[12px] font-bold tabular-nums text-nex-bright">
                        {l.id}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-semibold text-nex-bright truncate">{l.label || l.job}</div>
                        <div className="text-[11px] text-nex-muted font-mono truncate">{l.job}</div>
                      </div>
                      <div className="hidden sm:block text-right shrink-0">
                        <div className="text-[11px] text-nex-subtle font-mono tabular-nums">
                          {l.x.toFixed(1)}, {l.y.toFixed(1)}, {l.z.toFixed(1)}
                        </div>
                        <div className="text-[10px] text-nex-dim font-mono tabular-nums">
                          {l.distance !== undefined ? `${l.distance.toFixed(1)} m away` : '—'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => fetchNui('admin:waypoint', { id: l.id })}
                          className="nex-btn-ghost p-2"
                          title="Set GPS waypoint"
                        >
                          <FiNavigation className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={async () => {
                            const ok = await confirm({
                              title: `Delete location #${l.id}?`,
                              body: `Job: ${l.label || l.job}\nCoords: ${l.x.toFixed(1)}, ${l.y.toFixed(1)}, ${l.z.toFixed(1)}`,
                              confirmLabel: 'Delete',
                              danger: true,
                            });
                            if (!ok) return;
                            await fetchNui('admin:delete', { id: l.id });
                          }}
                          className="nex-btn-ghost p-2 hover:!text-nex-danger"
                          title="Delete location"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </Panel>
  );
}

function StatTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <motion.div
      initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring}
      className="rounded-nex bg-black/40 border border-nex-border px-3 py-2.5"
    >
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-nex-muted [&>svg]:w-3 [&>svg]:h-3">
        <span className="text-nex-accent-soft inline-flex">{icon}</span>
        {label}
      </div>
      <div className="mt-1 text-[22px] font-extrabold text-nex-bright tabular-nums">{value}</div>
    </motion.div>
  );
}
