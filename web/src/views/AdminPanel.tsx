import { useEffect, useMemo, useState } from 'react';
import Panel from '../components/Panel';
import Button from '../components/Button';
import Select from '../components/Select';
import { confirm } from '../components/confirm';
import { fetchNui, type AdminData } from '../nui';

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

  const onPlace = async () => {
    if (!selectedJob) return;
    await fetchNui('admin:place', { job: selectedJob });
  };

  return (
    <Panel
      title={title}
      subtitle="Place new boss menu access points or manage existing ones."
      width="w-[760px]"
      footer={
        <>
          <Button variant="ghost" onClick={() => fetchNui('admin:refresh')}>Refresh</Button>
          <Button variant="primary" onClick={() => fetchNui('close')}>Close</Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-black/40 border border-white/10 rounded-lg p-4 space-y-3">
          <div>
            <div className="font-semibold text-base">Place at my position</div>
            <div className="text-xs text-white mt-1">
              Drops a marker for the selected job at your current coordinates.
            </div>
          </div>

          <Select
            value={selectedJob || null}
            onChange={(v) => setSelectedJob(v)}
            placeholder={data.jobs.length === 0 ? 'No jobs available' : 'Pick a job…'}
            disabled={data.jobs.length === 0}
            options={data.jobs.map((j) => ({
              value: j.name,
              label: j.label,
              hint: j.name,
            }))}
            maxPanelHeight={320}
          />

          <div className="flex justify-end">
            <Button variant="primary" onClick={onPlace} disabled={!selectedJob}>
              Place
            </Button>
          </div>
        </div>

        <div className="bg-black/40 border border-white/10 rounded-lg p-4">
          <div className="font-semibold text-base">Stats</div>
          <div className="text-xs text-white mt-1">Live counts.</div>
          <div className="grid grid-cols-2 gap-2 mt-3">
            <MiniStat label="Locations" value={String(data.locations.length)} />
            <MiniStat label="Eligible Jobs" value={String(data.jobs.length)} />
          </div>
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between mb-2">
          <div className="text-[10px] uppercase text-white">
            Existing Locations
          </div>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter…"
            className="bg-black/60 border border-white/15 rounded-md px-3 py-1 text-xs w-48 focus:outline-none focus:border-white/40"
          />
        </div>

        <div className="max-h-[320px] overflow-y-auto -mx-2 px-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-white text-sm">
              No locations yet — place one above.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-[10px] uppercase text-white sticky top-0 bg-ink-50">
                <tr className="border-b border-white/10">
                  <th className="text-left py-2 px-2">#</th>
                  <th className="text-left py-2 px-2">Job</th>
                  <th className="text-left py-2 px-2">Coords</th>
                  <th className="text-left py-2 px-2 tabular-nums">Distance</th>
                  <th className="text-right py-2 px-2"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((l) => (
                  <tr key={l.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="py-2 px-2 font-semibold">{l.id}</td>
                    <td className="py-2 px-2">
                      <div className="text-white">{l.label || l.job}</div>
                      <div className="text-[11px] text-white">{l.job}</div>
                    </td>
                    <td className="py-2 px-2 text-white tabular-nums">
                      {l.x.toFixed(1)}, {l.y.toFixed(1)}, {l.z.toFixed(1)}
                    </td>
                    <td className="py-2 px-2 text-white tabular-nums">
                      {l.distance !== undefined ? `${l.distance.toFixed(1)} m` : '—'}
                    </td>
                    <td className="py-2 px-2 text-right space-x-2">
                      <Button
                        variant="ghost"
                        onClick={() => fetchNui('admin:waypoint', { id: l.id })}
                      >
                        GPS
                      </Button>
                      <Button
                        variant="danger"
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
                      >
                        Delete
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Panel>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-black/60 border border-white/10 rounded-md px-3 py-2">
      <div className="text-[10px] uppercase text-white">{label}</div>
      <div className="font-semibold text-xl mt-1 tabular-nums">{value}</div>
    </div>
  );
}
