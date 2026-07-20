import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { fetchNui, onNuiMessage, type AdminData, type BossData, type NuiMessage } from './nui';
import { setLocale } from './locale';
import { applyAccent } from './utils/theme';
import { isEnvBrowser } from './utils/misc';
import BossMenu from './views/BossMenu';
import AdminPanel from './views/AdminPanel';

type View = null | 'boss' | 'admin';

const EMPTY_BOSS: BossData = {
  balance: 0,
  employees: [],
  grades: [],
  options: { balance: true, withdraw: true, deposit: true, employees: true, hire: true },
  maxTx: 250000,
};

// ── Browser-preview seed (vite dev only; never runs inside FiveM) ──────────
const MOCK_BOSS: BossData = {
  balance: 1284500,
  maxTx: 250000,
  options: { balance: true, withdraw: true, deposit: true, employees: true, hire: true },
  grades: [
    { grade: 0, name: 'recruit', label: 'Recruit', salary: 250, isboss: false },
    { grade: 1, name: 'officer', label: 'Officer', salary: 500, isboss: false },
    { grade: 2, name: 'sergeant', label: 'Sergeant', salary: 850, isboss: false },
    { grade: 3, name: 'boss', label: 'Boss', salary: 1500, isboss: true },
  ],
  employees: [
    { identifier: 'char1:a', name: 'Marcus Holloway', grade: 2, grade_name: 'sergeant', grade_label: 'Sergeant', online: true },
    { identifier: 'char1:b', name: 'Dana Reyes', grade: 1, grade_name: 'officer', grade_label: 'Officer', online: true },
    { identifier: 'char1:c', name: 'Theo Vance', grade: 0, grade_name: 'recruit', grade_label: 'Recruit', online: false },
    { identifier: 'char1:d', name: 'Priya Nadel', grade: 3, grade_name: 'boss', grade_label: 'Boss', online: true },
  ],
};

export default function App() {
  const [view, setView] = useState<View>(isEnvBrowser() ? 'boss' : null);

  // In-game the title always arrives with the `show` message before anything
  // renders; the browser-preview seed is dev-only.
  const [title, setTitle] = useState(isEnvBrowser() ? 'Vespucci Police Dept.' : '');
  const [bossJob, setBossJob] = useState<string>(isEnvBrowser() ? 'police' : '');
  const [bossIcon, setBossIcon] = useState<string | undefined>(undefined);
  const [bossData, setBossData] = useState<BossData>(isEnvBrowser() ? MOCK_BOSS : EMPTY_BOSS);
  const [adminData, setAdminData] = useState<AdminData>({ jobs: [], locations: [] });

  useEffect(() => {
    const off = onNuiMessage((msg: NuiMessage) => {
      switch (msg.action) {
        case 'show': {
          applyAccent(msg.data.accent);
          if (msg.data.locale) setLocale(msg.data.locale);
          setTitle(msg.data.title);
          if (msg.data.view === 'boss') {
            setBossJob(msg.data.job);
            setBossIcon(msg.data.icon);
            setBossData(EMPTY_BOSS);
            setView('boss');
          } else if (msg.data.view === 'admin') {
            setAdminData({ jobs: [], locations: [] });
            setView('admin');
          }
          break;
        }
        case 'hide':
          setView(null);
          break;
        case 'boss:data':
          setBossData(msg.data);
          break;
        case 'admin:data':
          setAdminData(msg.data);
          break;
      }
    });

    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && view) {
        if (isEnvBrowser()) setView(null);
        else fetchNui('close');
      }
    };
    window.addEventListener('keydown', keyHandler);

    return () => {
      off();
      window.removeEventListener('keydown', keyHandler);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  return (
    <div className="h-full w-full relative font-sans">
      <AnimatePresence>
        {view && (
          <motion.div
            key="overlay"
            className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/75"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <motion.div
              className="relative pointer-events-auto"
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 10, transition: { duration: 0.18, ease: 'easeIn' } }}
              transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.9 }}
            >
              {view === 'boss' && <BossMenu title={title} job={bossJob} icon={bossIcon} data={bossData} />}
              {view === 'admin' && <AdminPanel title={title} data={adminData} />}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
