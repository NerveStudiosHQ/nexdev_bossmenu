import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion } from 'framer-motion';
import { FiAlertTriangle, FiHelpCircle, FiX } from 'react-icons/fi';
import { t } from '../locale';

export type ConfirmOptions = {
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

// ---------------------------------------------------------------------------
// Imperative confirm() — mounts a portaled, animated modal in-NUI and resolves
// with the user's choice. Replaces window.confirm so we never lock CEF on a
// native browser dialog. The promise resolves once the exit animation
// completes (~150ms) and the tree is torn down.
// ---------------------------------------------------------------------------
export function confirm(opts: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    const destroy = () => {
      // Defer to next tick so React finishes its current render before we
      // tear the tree down.
      setTimeout(() => {
        try { root.unmount(); } catch { /* already gone */ }
        host.remove();
      }, 0);
    };

    root.render(<ConfirmRoot opts={opts} resolve={resolve} destroy={destroy} />);
  });
}

function ConfirmRoot({
  opts, resolve, destroy,
}: {
  opts: ConfirmOptions;
  resolve: (v: boolean) => void;
  destroy: () => void;
}) {
  const [open, setOpen] = useState(true);
  const resultRef = useRef(false);

  const close = (v: boolean) => {
    resultRef.current = v;
    setOpen(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(false); }
      else if (e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); close(true); }
    };
    // Capture phase so we beat the App-level Escape handler that would
    // otherwise close the whole menu underneath us.
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, []);

  return (
    <AnimatePresence onExitComplete={() => { resolve(resultRef.current); destroy(); }}>
      {open && (
        <div className="fixed inset-0 flex items-center justify-center" style={{ zIndex: 20000 }}>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-black/80"
            onMouseDown={(e) => e.target === e.currentTarget && close(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6, transition: { duration: 0.14, ease: 'easeIn' } }}
            transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.7 }}
            className="relative w-[440px] max-w-[92vw] ox-panel overflow-hidden"
            style={opts.danger ? { borderColor: 'rgba(248,113,113,0.35)' } : undefined}
          >
            <button onClick={() => close(false)} className="absolute top-3 right-3 ox-btn-ghost p-1.5">
              <FiX className="w-4 h-4" />
            </button>

            <div className="px-6 pt-7 pb-5 text-center">
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 380, damping: 20, delay: 0.05 }}
                className={[
                  'mx-auto w-12 h-12 rounded-full flex items-center justify-center mb-4 border',
                  opts.danger
                    ? 'bg-red-500/10 text-red-300 border-red-500/30'
                    : 'bg-[#25262b] text-white border-[#373a40]',
                ].join(' ')}
              >
                {opts.danger ? <FiAlertTriangle className="w-5 h-5" /> : <FiHelpCircle className="w-5 h-5" />}
              </motion.div>

              <h3 className="text-[16px] font-bold text-white tracking-tight">{opts.title}</h3>
              {opts.body && (
                <p className="text-[13px] text-zinc-400 mt-2 leading-relaxed whitespace-pre-line">{opts.body}</p>
              )}
            </div>

            <div className="px-5 pb-5 flex gap-2.5">
              <button onClick={() => close(false)} className="ox-btn flex-1">
                {opts.cancelLabel ?? t('common.cancel')}
              </button>
              <button
                onClick={() => close(true)}
                className={(opts.danger ? 'ox-btn-danger' : 'ox-btn-primary') + ' flex-1'}
                autoFocus
              >
                {opts.confirmLabel ?? t('common.confirm')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
