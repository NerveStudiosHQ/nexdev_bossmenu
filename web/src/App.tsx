import { useEffect, useRef, useState } from 'react';
import { fetchNui, onNuiMessage, type AdminData, type BossData, type NuiMessage } from './nui';
import BossMenu from './views/BossMenu';
import AdminPanel from './views/AdminPanel';

type View = null | 'boss' | 'admin';

// Matches the fade-out animation duration in tailwind.config.js.
const EXIT_MS = 180;

const EMPTY_BOSS: BossData = {
  balance: 0,
  employees: [],
  grades: [],
  options: { balance: true, withdraw: true, deposit: true, employees: true, hire: true },
  maxTx: 250000,
};

export default function App() {
  const [view, setView] = useState<View>(null);
  const [exiting, setExiting] = useState(false);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [title, setTitle] = useState('Boss Menu');
  const [bossJob, setBossJob] = useState<string>('');
  const [bossData, setBossData] = useState<BossData>(EMPTY_BOSS);
  const [adminData, setAdminData] = useState<AdminData>({ jobs: [], locations: [] });

  const beginExit = () => {
    if (!view || exiting) return;
    setExiting(true);
    if (exitTimer.current) clearTimeout(exitTimer.current);
    exitTimer.current = setTimeout(() => {
      setView(null);
      setExiting(false);
    }, EXIT_MS);
  };

  useEffect(() => {
    const off = onNuiMessage((msg: NuiMessage) => {
      switch (msg.action) {
        case 'show': {
          if (exitTimer.current) { clearTimeout(exitTimer.current); exitTimer.current = null; }
          setExiting(false);

          setTitle(msg.data.title);
          if (msg.data.view === 'boss') {
            setBossJob(msg.data.job);
            setBossData(EMPTY_BOSS);
            setView('boss');
          } else if (msg.data.view === 'admin') {
            setAdminData({ jobs: [], locations: [] });
            setView('admin');
          }
          break;
        }
        case 'hide':
          beginExit();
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
      if (e.key === 'Escape' && view && !exiting) fetchNui('close');
    };
    window.addEventListener('keydown', keyHandler);

    return () => {
      off();
      window.removeEventListener('keydown', keyHandler);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, exiting]);

  useEffect(() => () => {
    if (exitTimer.current) clearTimeout(exitTimer.current);
  }, []);

  return (
    <div className="h-full w-full relative font-sans">
      {view && (
        <div
          className={[
            'absolute inset-0 flex items-center justify-center pointer-events-none',
            exiting ? 'animate-fade-out' : 'animate-fade-in',
          ].join(' ')}
        >
          <div className="pointer-events-auto">
            {view === 'boss' && (
              <BossMenu title={title} job={bossJob} data={bossData} />
            )}
            {view === 'admin' && (
              <AdminPanel title={title} data={adminData} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
