import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type SelectOption<T extends string | number> = {
  value: T;
  label: string;
  hint?: string;
};

type Props<T extends string | number> = {
  value: T | null;
  options: SelectOption<T>[];
  onChange: (v: T) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Maximum height in pixels for the dropdown panel. */
  maxPanelHeight?: number;
};

// ---------------------------------------------------------------------------
// Portaled select that won't get clipped by an `overflow-hidden` parent. The
// panel is fixed-positioned to the viewport, anchored to the trigger's
// bounding box, and auto-flips above the trigger when there isn't enough
// room below.
// ---------------------------------------------------------------------------
export default function Select<T extends string | number>({
  value,
  options,
  onChange,
  placeholder = 'Select…',
  disabled,
  className = '',
  maxPanelHeight = 280,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [flipUp, setFlipUp] = useState(false);

  const selected = options.find((o) => o.value === value) ?? null;

  // Recompute placement when opening / on window resize / on scroll.
  useLayoutEffect(() => {
    if (!open) return;
    const compute = () => {
      const t = triggerRef.current;
      if (!t) return;
      const r = t.getBoundingClientRect();
      setRect(r);
      const spaceBelow = window.innerHeight - r.bottom;
      const need = Math.min(maxPanelHeight, Math.max(120, options.length * 36 + 16));
      setFlipUp(spaceBelow < need + 12 && r.top > need + 12);
    };
    compute();
    window.addEventListener('resize', compute);
    window.addEventListener('scroll', compute, true);
    return () => {
      window.removeEventListener('resize', compute);
      window.removeEventListener('scroll', compute, true);
    };
  }, [open, options.length, maxPanelHeight]);

  // Close on outside click / escape.
  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t)) return;
      if (triggerRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const panel = (() => {
    if (!open || !rect) return null;
    const width = rect.width;
    const left = rect.left;
    const top = flipUp ? Math.max(8, rect.top - 6) : rect.bottom + 6;
    const transform = flipUp ? 'translateY(-100%)' : 'none';

    return createPortal(
      <div
        ref={panelRef}
        style={{
          position: 'fixed',
          left,
          top,
          width,
          transform,
          maxHeight: maxPanelHeight,
          zIndex: 10000,
        }}
        className="bg-ink-100 border border-white/20 rounded-md shadow-panel overflow-y-auto py-1 animate-fade-in text-white"
      >
        {options.length === 0 && (
          <div className="px-3 py-2 text-xs text-white opacity-60">No options.</div>
        )}
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              type="button"
              key={String(o.value)}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
              className={[
                'w-full text-left px-3 py-2 text-sm transition-colors text-white',
                'flex items-center justify-between gap-3',
                active ? 'bg-white/15' : 'hover:bg-white/10',
              ].join(' ')}
            >
              <span className="truncate">{o.label}</span>
              {o.hint && <span className="text-xs text-white opacity-60 shrink-0">{o.hint}</span>}
            </button>
          );
        })}
      </div>,
      document.body,
    );
  })();

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={[
          'w-full inline-flex items-center justify-between gap-2',
          'bg-black/60 border border-white/15 rounded-md px-3 py-2 text-sm text-white',
          'hover:border-white/40 focus:outline-none focus:border-white/60',
          'disabled:opacity-40 disabled:cursor-not-allowed',
          open ? 'border-white/60' : '',
          className,
        ].join(' ')}
      >
        <span className={['truncate text-left flex-1', selected ? '' : 'opacity-50'].join(' ')}>
          {selected ? selected.label : placeholder}
        </span>
        <Caret open={open} />
      </button>
      {panel}
    </>
  );
}

function Caret({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      className={['transition-transform duration-150', open ? 'rotate-180' : ''].join(' ')}
      aria-hidden
    >
      <path
        d="M3 4.5 L6 7.5 L9 4.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
