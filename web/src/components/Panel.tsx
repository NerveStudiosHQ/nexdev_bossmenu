import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { FiX } from 'react-icons/fi';
import { spring } from '../utils/motion';

type Props = {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  /** Skip the accent-gradient backdrop + glow on the icon container.
   *  Use when the icon is a transparent image and the gradient would bleed through. */
  iconBare?: boolean;
  /** Small text pill shown next to the title (e.g. the job name). */
  badge?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
  onClose?: () => void;
};

// The shared faux-glass surface every view sits inside. The entrance/exit
// spring lives on the App wrapper; this is the static (but luminous) shell:
// drifting edge-light, a soft accent glow bleeding from the header, an
// animated gradient icon badge, scrollable body, and a sunken footer bar.
export default function Panel({
  title, subtitle, icon, iconBare, badge, children, footer, width = 'w-[520px]', onClose,
}: Props) {
  return (
    <div
      className={`${width} max-w-[94vw] max-h-[90vh] nex-glass nex-edge-light text-nex-text rounded-[20px] overflow-hidden flex flex-col relative`}
    >
      {/* Accent glow bleeding down from the header */}
      <div
        className="absolute inset-x-0 top-0 h-40 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse 70% 100% at 30% 0%, rgb(var(--nex-accent-rgb) / 0.12), transparent 70%)' }}
      />

      <header className="relative px-6 pt-5 pb-4 border-b border-nex-border flex items-center gap-4">
        {icon && (
          <motion.div
            initial={{ scale: 0.6, opacity: 0, rotate: -12 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={spring}
            className={
              iconBare
                ? 'shrink-0 w-11 h-11 rounded-[13px] flex items-center justify-center overflow-hidden'
                : 'shrink-0 w-11 h-11 rounded-[13px] bg-gradient-accent flex items-center justify-center shadow-glow-accent text-accent-fg [&>svg]:w-[19px] [&>svg]:h-[19px]'
            }
          >
            {icon}
          </motion.div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <motion.h1
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="text-[21px] font-extrabold text-nex-bright tracking-tight leading-none truncate"
            >
              {title}
            </motion.h1>
            {badge && (
              <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.08em] text-nex-subtle bg-white/[0.06] border border-nex-border rounded-full px-2 py-0.5 font-mono">
                {badge}
              </span>
            )}
          </div>
          {subtitle && <p className="text-[12px] text-nex-muted mt-1.5 truncate">{subtitle}</p>}
        </div>

        {onClose && (
          <motion.button
            whileHover={{ rotate: 90 }}
            whileTap={{ scale: 0.9 }}
            transition={spring}
            onClick={onClose}
            title="Close (Esc)"
            className="shrink-0 nex-btn-ghost p-2"
          >
            <FiX className="w-4 h-4" />
          </motion.button>
        )}
      </header>

      <div className="relative flex-1 overflow-y-auto px-6 py-5">{children}</div>

      {footer && (
        <footer className="relative px-6 py-4 bg-black/40 border-t border-nex-border flex items-center gap-3 justify-end">
          {footer}
        </footer>
      )}
    </div>
  );
}
