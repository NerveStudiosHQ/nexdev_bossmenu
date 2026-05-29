import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion } from 'framer-motion';
import { FiAlertTriangle, FiHelpCircle, FiX } from 'react-icons/fi';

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
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: opts.danger
                ? 'radial-gradient(ellipse 500px 400px at 50% 50%, rgba(248,113,113,0.16), transparent 65%)'
                : 'radial-gradient(ellipse 500px 400px at 50% 50%, rgb(var(--nex-accent-rgb) / 0.08), transparent 65%)',
            }}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6, transition: { duration: 0.14, ease: 'easeIn' } }}
            transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.7 }}
            className="relative w-[440px] max-w-[92vw] bg-gradient-panel rounded-nex-lg overflow-hidden text-nex-text"
            style={{
              boxShadow: opts.danger
                ? '0 30px 60px -12px rgba(0,0,0,0.85), 0 0 0 1px rgba(248,113,113,0.30), 0 0 40px -8px rgba(248,113,113,0.40), inset 0 1px 0 rgba(255,255,255,0.05)'
                : '0 30px 60px -12px rgba(0,0,0,0.85), 0 0 0 1px rgb(var(--nex-accent-rgb) / 0.18), 0 0 40px -8px rgb(var(--nex-accent-rgb) / 0.18), inset 0 1px 0 rgba(255,255,255,0.05)',
            }}
          >
            <span className={`absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent ${opts.danger ? 'via-nex-danger' : 'via-nex-accent'} to-transparent pointer-events-none`} />

            <button onClick={() => close(false)} className="absolute top-3 right-3 nex-btn-ghost p-1.5">
              <FiX className="w-4 h-4" />
            </button>

            <div className="px-6 pt-7 pb-5 text-center">
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 380, damping: 20, delay: 0.05 }}
                className={[
                  'mx-auto w-12 h-12 rounded-full flex items-center justify-center mb-4',
                  opts.danger ? 'bg-nex-danger-dim text-nex-danger' : 'bg-nex-accent-dim text-nex-accent-soft',
                ].join(' ')}
                style={{
                  boxShadow: opts.danger
                    ? '0 0 24px -2px rgba(248,113,113,0.45), inset 0 0 0 1px rgba(248,113,113,0.30)'
                    : '0 0 24px -2px rgb(var(--nex-accent-rgb) / 0.30), inset 0 0 0 1px rgb(var(--nex-accent-rgb) / 0.20)',
                }}
              >
                {opts.danger ? <FiAlertTriangle className="w-5 h-5" /> : <FiHelpCircle className="w-5 h-5" />}
              </motion.div>

              <h3 className="text-[15px] font-semibold text-nex-bright tracking-tight">{opts.title}</h3>
              {opts.body && (
                <p className="text-[12px] text-nex-subtle mt-2 leading-relaxed whitespace-pre-line">{opts.body}</p>
              )}
            </div>

            <div className="px-5 pb-5 flex gap-2">
              <button onClick={() => close(false)} className="nex-btn flex-1">
                {opts.cancelLabel ?? 'Cancel'}
              </button>
              <button
                onClick={() => close(true)}
                className={(opts.danger ? 'nex-btn-danger' : 'nex-btn-primary') + ' flex-1'}
                autoFocus
              >
                {opts.confirmLabel ?? 'Confirm'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
