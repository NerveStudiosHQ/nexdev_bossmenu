import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FiMapPin, FiRefreshCw, FiPlusCircle, FiTrash2, FiNavigation,
  FiSearch, FiMap, FiBriefcase, FiZap, FiEdit2, FiSave, FiX,
  FiImage, FiExternalLink, FiCrosshair,
} from 'react-icons/fi';
import Shell, { Section } from '../components/Shell';
import Button from '../components/Button';
import Select from '../components/Select';
import { confirm } from '../components/confirm';
import { fetchNui, type AdminData, type LocationRow } from '../nui';
import { t } from '../locale';
import { fadeUp, staggerContainer, useCountUp } from '../utils/motion';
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
    <Shell
      title={title}
      subtitle={t('admin.subtitle')}
      icon={<FiMapPin />}
      badge={t('admin.badge')}
      width="w-[1020px]"
      height="h-auto"
      onClose={() => fetchNui('close')}
      headerRight={
        <button
          onClick={() => fetchNui('admin:refresh')}
          title={t('common.refresh')}
          className="w-11 h-11 rounded-ox border border-[#373a40] bg-[#25262b] hover:bg-[#2c2e33] hover:border-[#5c5f66] flex items-center justify-center text-zinc-300 hover:text-white transition-colors shrink-0"
        >
          <FiRefreshCw className="w-4 h-4" />
        </button>
      }
    >
      <div className="grid grid-cols-[340px_1fr] gap-5">
        {/* Left — place form + live counts */}
        <motion.div variants={staggerContainer(0.05, 0.02)} initial="hidden" animate="show" className="space-y-5">
          <motion.div variants={fadeUp}>
            <Section title={t('admin.place_title')} icon={<FiNavigation />}>
              <div className="space-y-3">
                <div className="flex items-start gap-3 rounded-ox bg-[#25262b] border border-[#373a40] p-3">
                  <IconPreview url={newIcon} fallback={<FiNavigation />} />
                  <div className="min-w-0 flex-1 text-[13px] text-zinc-400 leading-relaxed">
                    {t('admin.place_desc')}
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
                  className="ox-input"
                  maxLength={80}
                />

                <input
                  type="url"
                  value={newIcon}
                  onChange={(e) => setNewIcon(e.target.value)}
                  placeholder={t('admin.icon_placeholder')}
                  className="ox-input !text-[13px]"
                  maxLength={255}
                />

                <button
                  type="button"
                  onClick={() => openExternal(FIVEMANAGE_URL)}
                  className="inline-flex items-center gap-1.5 text-[13px] text-zinc-400 hover:text-white transition-colors"
                >
                  <FiExternalLink className="w-3.5 h-3.5" /> {t('admin.host_icons')}
                </button>

                <Button variant="primary" onClick={onPlace} disabled={!selectedJob} className="w-full">
                  <FiPlusCircle className="w-3.5 h-3.5" /> {t('admin.place_here')}
                </Button>
              </div>
            </Section>
          </motion.div>

          <motion.div variants={fadeUp}>
            <Section title={t('admin.live_counts')} icon={<FiMap />}>
              <div className="grid grid-cols-2 gap-3">
                <StatTile icon={<FiMapPin />} label={t('admin.locations')} value={locCount} />
                <StatTile icon={<FiBriefcase />} label={t('admin.eligible_jobs')} value={jobCount} />
              </div>
            </Section>
          </motion.div>
        </motion.div>

        {/* Right — searchable locations list */}
        <div className="min-w-0">
          <Section
            title={t('admin.existing')}
            icon={<FiMapPin />}
            right={
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="h-9 px-3 rounded-ox-sm bg-[#25262b] border border-[#373a40] flex items-center text-[13px] font-semibold text-zinc-300 tabular-nums">
                  {filtered.length} / {data.locations.length}
                </span>
                <div className="relative">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500 pointer-events-none" />
                  <input
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder={t('admin.filter_placeholder')}
                    className="ox-input !h-9 !pl-9 w-52 !text-[13px]"
                  />
                </div>
              </div>
            }
          >
            <div className="max-h-[440px] overflow-y-auto -m-1 p-1 scrollbar-hide">
              {filtered.length === 0 ? (
                <div className="py-14 text-center">
                  <div className="mx-auto w-16 h-16 rounded-full border border-[#373a40] bg-[#25262b] grid place-items-center text-zinc-600 mb-4">
                    <FiMap className="w-7 h-7" />
                  </div>
                  <div className="text-[15px] font-medium text-zinc-400">
                    {data.locations.length === 0 ? t('admin.no_locations_title') : t('admin.no_matches_title')}
                  </div>
                  <div className="text-[13px] text-zinc-500 mt-1">
                    {data.locations.length === 0 ? t('admin.no_locations_body') : t('admin.no_matches_body')}
                  </div>
                </div>
              ) : (
                <motion.div variants={staggerContainer(0.03, 0.02)} initial="hidden" animate="show" className="space-y-2">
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
          </Section>
        </div>
      </div>
    </Shell>
  );
}

function IconPreview({ url, size = 'md', fallback }: { url?: string; size?: 'sm' | 'md'; fallback?: ReactNode }) {
  const px = size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  const svgPx = size === 'sm' ? '[&>svg]:w-3.5 [&>svg]:h-3.5' : '[&>svg]:w-4 [&>svg]:h-4';
  const clean = (url || '').trim();
  const isUrl = clean.length > 0 && (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('/'));
  return (
    <span className={`shrink-0 inline-flex items-center justify-center ${px} rounded-ox overflow-hidden text-white bg-[#1a1b1e] border border-[#2c2e33] ${svgPx}`}>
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
      className="ox-card ox-card-hover overflow-hidden"
    >
      <div className="px-3.5 py-2.5 flex items-center gap-3">
        <IconPreview url={loc.icon} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[14px] font-semibold text-white truncate">{loc.label || loc.job}</span>
            <span className="text-[11px] font-semibold text-zinc-500 tabular-nums shrink-0">#{loc.id}</span>
          </div>
          <div className="text-[12px] text-zinc-400 truncate">{loc.job}</div>
        </div>
        <div className="hidden sm:block text-right shrink-0">
          <div className="text-[12px] text-zinc-300 tabular-nums">
            {loc.x.toFixed(1)}, {loc.y.toFixed(1)}, {loc.z.toFixed(1)}
          </div>
          <div className="text-[11px] text-zinc-500 tabular-nums">
            {loc.distance !== undefined ? t('admin.distance_away', loc.distance.toFixed(1)) : '—'}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <SquareAction title={t('admin.teleport')} onClick={() => fetchNui('admin:teleport', { id: loc.id })}>
            <FiZap className="w-3.5 h-3.5" />
          </SquareAction>
          <SquareAction title={isEditing ? t('admin.close_editor') : t('admin.edit')} onClick={onEdit} active={isEditing}>
            <FiEdit2 className="w-3.5 h-3.5" />
          </SquareAction>
          <SquareAction
            title={t('admin.delete_location')}
            danger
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
          >
            <FiTrash2 className="w-3.5 h-3.5" />
          </SquareAction>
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
            className="border-t border-[#2c2e33] bg-[#1a1b1e]"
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

/** Square bordered icon action (crafting header-button pattern, compact). */
function SquareAction({ children, title, onClick, active, danger }: {
  children: ReactNode; title: string; onClick: () => void; active?: boolean; danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`w-9 h-9 rounded-ox-sm border flex items-center justify-center transition-colors ${
        danger
          ? 'border-[#2c2e33] bg-[#1a1b1e] text-zinc-400 hover:text-red-300 hover:border-red-500/40 hover:bg-red-500/10'
          : active
          ? 'border-[#5c5f66] bg-[#2c2e33] text-white'
          : 'border-[#2c2e33] bg-[#1a1b1e] text-zinc-400 hover:text-white hover:border-[#5c5f66] hover:bg-[#2c2e33]'
      }`}
    >
      {children}
    </button>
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
          <div className="ox-label !mb-1">{t('admin.job')}</div>
          <Select
            value={job}
            onChange={(v) => setJob(v)}
            options={jobs.map((j) => ({ value: j.name, label: j.label, hint: j.name }))}
            maxPanelHeight={260}
          />
        </div>
        <div>
          <div className="ox-label !mb-1">{t('admin.label')}</div>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={t('admin.label_default_placeholder')}
            className="ox-input"
            maxLength={80}
          />
        </div>
      </div>

      <div>
        <div className="ox-label !mb-1">{t('admin.icon_url')}</div>
        <input
          type="url"
          value={icon}
          onChange={(e) => setIcon(e.target.value)}
          placeholder={t('admin.icon_clear_placeholder')}
          className="ox-input !text-[13px]"
          maxLength={255}
        />
      </div>

      <label className="flex items-center gap-2 text-[13px] text-zinc-300 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={useMyCoords}
          onChange={(e) => setUseMyCoords(e.target.checked)}
        />
        <FiCrosshair className="w-3.5 h-3.5 text-zinc-400" />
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

function StatTile({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return (
    <div className="ox-card px-4">
      <div className="divide-y divide-[#2c2e33]">
        <div className="flex justify-between items-center py-2.5">
          <h3 className="text-[13px] font-semibold text-zinc-300">{label}</h3>
          <div className="w-8 h-8 rounded-ox-sm bg-[#1a1b1e] border border-[#2c2e33] flex items-center justify-center text-white [&>svg]:w-3.5 [&>svg]:h-3.5">
            {icon}
          </div>
        </div>
        <div className="py-3">
          <div className="text-[24px] font-bold text-white tabular-nums leading-none">{value}</div>
        </div>
      </div>
    </div>
  );
}
