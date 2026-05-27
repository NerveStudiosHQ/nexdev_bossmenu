import type { ReactNode } from 'react';

type Props = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
};

export default function Panel({ title, subtitle, children, footer, width = 'w-[520px]' }: Props) {
  return (
    <div
      className={`${width} bg-ink-50 text-white border border-white/10 shadow-panel rounded-2xl overflow-hidden`}
    >
      <header className="px-6 pt-5 pb-4 border-b border-white/10">
        <h1 className="text-2xl font-semibold text-white">{title}</h1>
        {subtitle && <p className="text-sm text-white mt-1">{subtitle}</p>}
      </header>
      <div className="px-6 py-5">{children}</div>
      {footer && (
        <footer className="px-6 py-4 bg-black/40 border-t border-white/10 flex items-center gap-3 justify-end">
          {footer}
        </footer>
      )}
    </div>
  );
}
