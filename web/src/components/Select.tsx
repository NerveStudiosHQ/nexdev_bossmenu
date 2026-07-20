import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FiCheck, FiChevronDown } from 'react-icons/fi';
import { t } from '../locale';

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
  placeholder,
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
    if (!rect) return null;
    const width = rect.width;
    const left = rect.left;
    const top = flipUp ? Math.max(8, rect.top - 6) : rect.bottom + 6;
    const transform = flipUp ? 'translateY(-100%)' : 'none';

    return createPortal(
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, y: flipUp ? 6 : -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: flipUp ? 6 : -6, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            style={{
              position: 'fixed',
              left,
              top,
              width,
              transform,
              maxHeight: maxPanelHeight,
              zIndex: 10000,
            }}
            className="overflow-y-auto bg-[#25262b] border border-[#373a40] rounded-ox shadow-modal"
          >
            {options.length === 0 && (
              <div className="px-3.5 py-2.5 text-[13px] text-zinc-500">{t('common.no_options')}</div>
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
                    'w-full text-left px-3.5 py-2.5 text-[14px] font-medium transition-colors',
                    'flex items-center justify-between gap-3',
                    active ? 'bg-[#2c2e33] text-white' : 'text-zinc-300 hover:bg-[#2c2e33] hover:text-white',
                  ].join(' ')}
                >
                  <span className="truncate">{o.label}</span>
                  <span className="flex items-center gap-2 shrink-0">
                    {o.hint && <span className="text-[12px] text-zinc-500 tabular-nums">{o.hint}</span>}
                    {active && <FiCheck className="w-3.5 h-3.5 text-white" />}
                  </span>
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>,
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
          'w-full inline-flex items-center justify-between gap-2 ox-input cursor-pointer',
          'hover:border-[#5c5f66]',
          open ? '!border-white/45' : '',
          disabled ? 'opacity-50 cursor-not-allowed' : '',
          className,
        ].join(' ')}
      >
        <span className={['truncate text-left flex-1', selected ? 'text-white' : 'text-zinc-500 font-normal'].join(' ')}>
          {selected ? selected.label : placeholder ?? t('common.select')}
        </span>
        <FiChevronDown className={['w-4 h-4 text-zinc-400 transition-transform duration-200 shrink-0', open ? 'rotate-180' : ''].join(' ')} />
      </button>
      {panel}
    </>
  );
}
