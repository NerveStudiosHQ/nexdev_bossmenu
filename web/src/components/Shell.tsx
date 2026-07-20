import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { FiX } from 'react-icons/fi';
import { t } from '../locale';
import { spring } from '../utils/motion';

export type NavItem = {
  id: string;
  label: string;
  icon: ReactNode;
  count?: number;
};

type Props = {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  /** Skip the tile chrome when the icon is a transparent image. */
  iconBare?: boolean;
  /** Small pill next to the title (e.g. the job name). */
  badge?: ReactNode;
  /** Extra controls rendered in the header, left of the close button. */
  headerRight?: ReactNode;
  /** Sidebar navigation. Omit for a single-screen shell. */
  nav?: NavItem[];
  activeNav?: string;
  onNav?: (id: string) => void;
  /** Pinned to the bottom of the sidebar (e.g. a live summary). */
  sidebarFooter?: ReactNode;
  onClose?: () => void;
  width?: string;
  height?: string;
  children: ReactNode;
};

// Full application shell (crafting-bench spec): a large solid #1a1b1e panel
// with a #141517 header band, optional #141517 sidebar navigation, and a
// scrollable content region. Views render inside the content area.
export default function Shell({
  title, subtitle, icon, iconBare, badge, headerRight,
  nav, activeNav, onNav, sidebarFooter, onClose,
  width = 'w-[1060px]', height = 'h-[660px]', children,
}: Props) {
  return (
    <div className={`${width} ${height} max-w-[96vw] max-h-[92vh] ox-panel overflow-hidden flex flex-col`}>
      {/* Header band */}
      <header className="px-6 py-4 flex items-center gap-4 border-b border-[#2c2e33] bg-[#141517] rounded-t-[12px] shrink-0">
        {icon && (
          <div
            className={
              iconBare
                ? 'shrink-0 w-12 h-12 rounded-ox flex items-center justify-center overflow-hidden'
                : 'shrink-0 w-12 h-12 rounded-ox bg-[#25262b] border border-[#373a40] flex items-center justify-center text-white [&>svg]:w-5 [&>svg]:h-5'
            }
          >
            {icon}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-[21px] font-bold text-white leading-tight truncate">{title}</h1>
            {badge && (
              <span className="shrink-0 text-[13px] font-semibold text-white bg-[#25262b] border border-[#373a40] rounded-ox-sm px-2.5 py-1">
                {badge}
              </span>
            )}
          </div>
          {subtitle && <p className="text-[13px] text-zinc-400 mt-0.5 font-medium truncate">{subtitle}</p>}
        </div>

        {headerRight}

        {onClose && (
          <motion.button
            whileTap={{ scale: 0.9 }}
            transition={spring}
            onClick={onClose}
            title={t('common.close_esc')}
            className="w-11 h-11 rounded-ox border border-[#373a40] bg-[#25262b] hover:bg-[#2c2e33] hover:border-[#5c5f66] flex items-center justify-center text-zinc-300 hover:text-white transition-colors shrink-0"
          >
            <FiX className="w-4 h-4" />
          </motion.button>
        )}
      </header>

      {/* Body: optional sidebar + content */}
      <div className="flex flex-1 min-h-0">
        {nav && nav.length > 0 && (
          <aside className="w-[216px] shrink-0 border-r border-[#2c2e33] bg-[#141517] rounded-bl-[12px] p-3 flex flex-col gap-1">
            {nav.map((item) => {
              const active = item.id === activeNav;
              return (
                <button
                  key={item.id}
                  onClick={() => onNav?.(item.id)}
                  className={`relative w-full h-11 px-3 rounded-ox flex items-center gap-2.5 text-[14px] font-semibold transition-colors [&_svg]:w-4 [&_svg]:h-4 ${
                    active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#1a1b1e]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="shell-nav-pill"
                      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                      className="absolute inset-0 rounded-ox bg-[#25262b] border border-[#373a40]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-2.5 flex-1 min-w-0">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span className="relative z-10 px-2 py-0.5 rounded-full bg-[#2c2e33] border border-[#373a40] text-[11px] font-semibold text-zinc-300 tabular-nums">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
            {sidebarFooter && <div className="mt-auto pt-3">{sidebarFooter}</div>}
          </aside>
        )}

        <div className="flex-1 min-w-0 overflow-y-auto px-7 py-6">{children}</div>
      </div>
    </div>
  );
}

/**
 * Bordered section on the panel body: same #1a1b1e tone as the body (no color
 * shift), structured by its border and a header band with a hairline divider.
 * Raised elements inside (cards, chips, controls) are #25262b — one uniform
 * two-tone scheme across the whole menu.
 */
export function Section({ title, icon, right, children, bodyClassName = 'p-4' }: {
  title: ReactNode;
  icon?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <section className="rounded-ox-lg border border-[#2c2e33] bg-[#1a1b1e] overflow-hidden">
      <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-[#2c2e33]">
        <span className="flex items-center gap-2.5 text-[15px] font-semibold text-zinc-200 min-w-0">
          {icon && (
            <span className="w-8 h-8 rounded-ox-sm bg-[#25262b] border border-[#373a40] flex items-center justify-center text-white [&>svg]:w-4 [&>svg]:h-4 shrink-0">
              {icon}
            </span>
          )}
          <span className="truncate">{title}</span>
        </span>
        {right}
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}
