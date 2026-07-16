import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FiMapPin, FiRefreshCw, FiPlusCircle, FiTrash2, FiNavigation,
  FiSearch, FiMap, FiBriefcase, FiZap, FiEdit2, FiSave, FiX,
  FiImage, FiExternalLink, FiCrosshair,
} from 'react-icons/fi';
import Panel from '../components/Panel';
import Button from '../components/Button';
import Select from '../components/Select';
import { confirm } from '../components/confirm';
import { fetchNui, type AdminData, type LocationRow } from '../nui';
import { t } from '../locale';
import { fadeUp, spring, staggerContainer, useCountUp } from '../utils/motion';
import { openExternal } from '../utils/misc';

type Props = {
  title: string;
  data: AdminData;
};

const FIVEMANAGE_URL = 'https://fivemanage.com';

export default function AdminPanel({ title, data }: Props) {
  const [selectedJob, setSelectedJob] = useState<string>('');
  const [newLabel, setNewLabel] = useState('');
  const [newIcon, setNewIcon] = useState('');
  const [filter, setFilter] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);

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
    await fetchNui('admin:place', {
      job: selectedJob,
      label: newLabel.trim() || undefined,
      icon: newIcon.trim() || undefined,
    });
    setNewLabel('');
    setNewIcon('');
  };

  return (
    <Panel
      title={title}
      subtitle={t('admin.subtitle')}
      badge={t('admin.badge')}
      width="w-[800px]"
      footer={
        <Button variant="ghost" onClick={() => fetchNui('admin:refresh')}>
          <FiRefreshCw className="w-3.5 h-3.5" /> {t('common.refresh')}
        </Button>
      }
    >
      <motion.div variants={staggerContainer(0.06, 0.02)} initial="hidden" animate="show" className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          {/* Place card */}
          <motion.div variants={fadeUp} className="nex-card-interactive p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <IconPreview url={newIcon} fallback={<FiNavigation />} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[14px] text-nex-bright leading-tight">{t('admin.place_title')}</div>
                <div className="text-[11px] text-nex-muted mt-0.5">{t('admin.place_desc')}</div>
              </div>
            </div>

            <Select
              value={selectedJob || null}
              onChange={(v) => setSelectedJob(v)}
              placeholder={data.jobs.length === 0 ? t('admin.no_jobs') : t('admin.pick_job')}
              disabled={data.jobs.length === 0}
              options={data.jobs.map((j) => ({ value: j.name, label: j.label, hint: j.name }))}
              maxPanelHeight={320}
            />

            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder={t('admin.label_placeholder')}
              className="nex-input text-[12px] !py-1.5"
              maxLength={80}
            />

            <input
              type="url"
              value={newIcon}
              onChange={(e) => setNewIcon(e.target.value)}
              placeholder={t('admin.icon_placeholder')}
              className="nex-input text-[12px] !py-1.5 font-mono"
              maxLength={255}
            />

            <button
              type="button"
              onClick={() => openExternal(FIVEMANAGE_URL)}
              className="inline-flex items-center gap-1.5 text-[11px] text-nex-muted hover:text-nex-accent-soft transition-colors"
            >
              <FiExternalLink className="w-3 h-3" /> {t('admin.host_icons')}
            </button>

            <div className="flex justify-end">
              <Button variant="primary" onClick={onPlace} disabled={!selectedJob}>
                <FiPlusCircle className="w-3.5 h-3.5" /> {t('admin.place_here')}
              </Button>
            </div>
          </motion.div>

          {/* Stats card */}
          <motion.div variants={fadeUp} className="nex-card p-4">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-nex-bright">
              <FiMap className="w-3.5 h-3.5 text-nex-accent-soft" /> {t('admin.live_counts')}
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <StatTile icon={<FiMapPin />} label={t('admin.locations')} value={locCount} />
              <StatTile icon={<FiBriefcase />} label={t('admin.eligible_jobs')} value={jobCount} />
            </div>
          </motion.div>
        </div>

        {/* Existing locations */}
        <motion.div variants={fadeUp}>
          <div className="flex items-center justify-between mb-2.5">
            <div className="nex-section-header">{t('admin.existing')}</div>
            <div className="relative">
              <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-nex-dim pointer-events-none" />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={t('admin.filter_placeholder')}
                className="nex-input !py-1.5 !pl-8 w-52 text-[12px]"
              />
            </div>
          </div>

          <div className="max-h-[340px] overflow-y-auto -mx-1 px-1 scrollbar-hide">
            {filtered.length === 0 ? (
              <div className="py-12 text-center">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-white/[0.04] border border-nex-border grid place-items-center text-nex-muted mb-4 animate-float">
                  <FiMapPin className="w-6 h-6" />
                </div>
                <div className="text-[14px] font-semibold text-nex-subtle">
                  {data.locations.length === 0 ? t('admin.no_locations_title') : t('admin.no_matches_title')}
                </div>
                <div className="text-[12px] text-nex-muted mt-1">
                  {data.locations.length === 0 ? t('admin.no_locations_body') : t('admin.no_matches_body')}
                </div>
              </div>
            ) : (
              <motion.div variants={staggerContainer(0.035, 0.02)} initial="hidden" animate="show" className="space-y-1.5">
                <AnimatePresence initial={false}>
                  {filtered.map((l) => (
                    <LocationItem
                      key={l.id}
                      loc={l}
                      jobs={data.jobs}
                      isEditing={editingId === l.id}
                      onEdit={() => setEditingId((prev) => (prev === l.id ? null : l.id))}
                      onCancelEdit={() => setEditingId(null)}
                    />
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

function IconPreview({ url, size = 'md', fallback }: { url?: string; size?: 'sm' | 'md'; fallback?: ReactNode }) {
  const px = size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';
  const svgPx = size === 'sm' ? '[&>svg]:w-3.5 [&>svg]:h-3.5' : '[&>svg]:w-4 [&>svg]:h-4';
  const clean = (url || '').trim();
  const isUrl = clean.length > 0 && (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('/'));
  return (
    <span className={`shrink-0 inline-flex items-center justify-center ${px} rounded-nex-sm overflow-hidden text-nex-accent bg-nex-accent-dim border border-nex-border-bright ${svgPx}`}>
      {isUrl ? (
        <img src={clean} alt="" className="w-full h-full object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
      ) : (
        fallback ?? <FiImage />
      )}
    </span>
  );
}

function LocationItem({
  loc, jobs, isEditing, onEdit, onCancelEdit,
}: {
  loc: LocationRow;
  jobs: { name: string; label: string }[];
  isEditing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
}) {
  return (
    <motion.div
      layout
      variants={fadeUp}
      initial="hidden"
      animate="show"
      exit={{ opacity: 0, x: -16, transition: { duration: 0.15 } }}
      className="nex-card hover:border-nex-border-light transition-colors overflow-hidden"
    >
      <div className="px-3.5 py-2.5 flex items-center gap-3">
        <IconPreview url={loc.icon} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold text-nex-bright truncate">{loc.label || loc.job}</div>
          <div className="text-[11px] text-nex-muted font-mono truncate">{loc.job}</div>
        </div>
        <div className="hidden sm:block text-right shrink-0">
          <div className="text-[11px] text-nex-subtle font-mono tabular-nums">
            {loc.x.toFixed(1)}, {loc.y.toFixed(1)}, {loc.z.toFixed(1)}
          </div>
          <div className="text-[10px] text-nex-dim font-mono tabular-nums">
            {loc.distance !== undefined ? t('admin.distance_away', loc.distance.toFixed(1)) : '—'}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => fetchNui('admin:teleport', { id: loc.id })}
            className="nex-btn-ghost p-2 hover:!text-nex-accent-soft"
            title={t('admin.teleport')}
          >
            <FiZap className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onEdit}
            className={`nex-btn-ghost p-2 ${isEditing ? '!text-nex-accent-soft' : ''}`}
            title={isEditing ? t('admin.close_editor') : t('admin.edit')}
          >
            <FiEdit2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={async () => {
              const ok = await confirm({
                title: t('admin.delete_confirm_title', loc.id),
                body: t('admin.delete_confirm_body', loc.label || loc.job, `${loc.x.toFixed(1)}, ${loc.y.toFixed(1)}, ${loc.z.toFixed(1)}`),
                confirmLabel: t('common.delete'),
                danger: true,
              });
              if (!ok) return;
              await fetchNui('admin:delete', { id: loc.id });
            }}
            className="nex-btn-ghost p-2 hover:!text-nex-danger"
            title={t('admin.delete_location')}
          >
            <FiTrash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {isEditing && (
          <motion.div
            key="editor"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="border-t border-nex-border bg-black/30"
          >
            <EditDrawer
              loc={loc}
              jobs={jobs}
              onCancel={onCancelEdit}
              onSaved={onCancelEdit}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function EditDrawer({
  loc, jobs, onCancel, onSaved,
}: {
  loc: LocationRow;
  jobs: { name: string; label: string }[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [job, setJob] = useState<string>(loc.job);
  const [label, setLabel] = useState<string>(loc.label || '');
  const [icon, setIcon] = useState<string>(loc.icon || '');
  const [useMyCoords, setUseMyCoords] = useState(false);

  const dirty =
    job !== loc.job ||
    label !== (loc.label || '') ||
    icon !== (loc.icon || '') ||
    useMyCoords;

  const onSave = async () => {
    if (!dirty) return;
    await fetchNui('admin:update', {
      id: loc.id,
      job: job !== loc.job ? job : undefined,
      label: label !== (loc.label || '') ? label : undefined,
      icon: icon !== (loc.icon || '') ? icon : undefined,
      useMyCoords: useMyCoords || undefined,
    });
    onSaved();
  };

  return (
    <div className="px-3.5 py-3 space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <div className="nex-label mb-1">{t('admin.job')}</div>
          <Select
            value={job}
            onChange={(v) => setJob(v)}
            options={jobs.map((j) => ({ value: j.name, label: j.label, hint: j.name }))}
            maxPanelHeight={260}
          />
        </div>
        <div>
          <div className="nex-label mb-1">{t('admin.label')}</div>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={t('admin.label_default_placeholder')}
            className="nex-input text-[12px] !py-1.5"
            maxLength={80}
          />
        </div>
      </div>

      <div>
        <div className="nex-label mb-1">{t('admin.icon_url')}</div>
        <input
          type="url"
          value={icon}
          onChange={(e) => setIcon(e.target.value)}
          placeholder={t('admin.icon_clear_placeholder')}
          className="nex-input text-[12px] !py-1.5 font-mono"
          maxLength={255}
        />
      </div>

      <label className="flex items-center gap-2 text-[12px] text-nex-subtle cursor-pointer select-none">
        <input
          type="checkbox"
          checked={useMyCoords}
          onChange={(e) => setUseMyCoords(e.target.checked)}
          className="accent-nex-accent"
        />
        <FiCrosshair className="w-3.5 h-3.5 text-nex-accent-soft" />
        {t('admin.move_coords')}
      </label>

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>
          <FiX className="w-3.5 h-3.5" /> {t('common.cancel')}
        </Button>
        <Button variant="primary" onClick={onSave} disabled={!dirty}>
          <FiSave className="w-3.5 h-3.5" /> {t('common.save')}
        </Button>
      </div>
    </div>
  );
}

function StatTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <motion.div
      initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring}
      className="rounded-nex bg-black/40 border border-nex-border px-3 py-2.5"
    >
      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-nex-bright [&>svg]:w-3.5 [&>svg]:h-3.5">
        <span className="text-nex-accent-soft inline-flex">{icon}</span>
        {label}
      </div>
      <div className="mt-1 text-[22px] font-extrabold text-nex-bright tabular-nums">{value}</div>
    </motion.div>
  );
}
