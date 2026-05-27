import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

export type ConfirmOptions = {
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

// ---------------------------------------------------------------------------
// Imperative confirm() — mounts a portaled modal in-NUI and resolves with
// the user's choice. Replaces window.confirm so we never lock CEF on a
// native browser dialog.
// ---------------------------------------------------------------------------
export function confirm(opts: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    let settled = false;
    const cleanup = () => {
      // Defer to next tick so React finishes its current render before we
      // tear the tree down.
      setTimeout(() => {
        try { root.unmount(); } catch { /* already gone */ }
        host.remove();
      }, 0);
    };

    const finish = (result: boolean) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    root.render(
      <ConfirmModal
        opts={opts}
        onResolve={(v) => {
          finish(v);
          cleanup();
        }}
      />,
    );
  });
}

function ConfirmModal({
  opts, onResolve,
}: {
  opts: ConfirmOptions;
  onResolve: (v: boolean) => void;
}) {
  const [closing, setClosing] = useState(false);

  const finish = (v: boolean) => {
    if (closing) return;
    setClosing(true);
    // Wait for the fade-out keyframe before unmounting.
    setTimeout(() => onResolve(v), 160);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        finish(false);
      } else if (e.key === 'Enter') {
        e.stopPropagation();
        e.preventDefault();
        finish(true);
      }
    };
    // Capture phase so we beat the App-level Escape handler that would
    // otherwise close the whole menu underneath us.
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing]);

  return (
    <div
      className={[
        'fixed inset-0 flex items-center justify-center',
        closing ? 'animate-fade-out' : 'animate-fade-in',
      ].join(' ')}
      style={{ zIndex: 20000 }}
    >
      <div
        className="absolute inset-0 bg-black/70"
        onClick={() => finish(false)}
      />

      <div className="relative w-[420px] bg-ink-50 border border-white/15 rounded-2xl shadow-panel text-white overflow-hidden">
        <header className="px-5 pt-4 pb-3 border-b border-white/10">
          <div className="text-lg font-semibold text-white">{opts.title}</div>
        </header>

        {opts.body && (
          <div className="px-5 py-4 text-sm text-white whitespace-pre-line leading-relaxed">
            {opts.body}
          </div>
        )}

        <footer className="px-5 py-3 bg-black/40 border-t border-white/10 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => finish(false)}
            className="px-4 py-2 rounded-md text-sm border border-white/20 hover:bg-white/10 hover:border-white/40 text-white transition-colors"
          >
            {opts.cancelLabel ?? 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => finish(true)}
            className={[
              'px-4 py-2 rounded-md text-sm border text-white transition-colors',
              opts.danger
                ? 'border-white/60 hover:bg-white/20 hover:border-white'
                : 'border-white/40 hover:bg-white/20 hover:border-white/80',
            ].join(' ')}
            autoFocus
          >
            {opts.confirmLabel ?? 'Confirm'}
          </button>
        </footer>
      </div>
    </div>
  );
}
