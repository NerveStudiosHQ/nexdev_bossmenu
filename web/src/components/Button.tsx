import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { t } from '../locale';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
  variant?: Variant;
  loading?: boolean;
  loadingLabel?: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => unknown | Promise<unknown>;
  children?: ReactNode;
};

const CLASS: Record<Variant, string> = {
  primary: 'nex-btn-primary',
  secondary: 'nex-btn',
  ghost: 'nex-btn-ghost',
  danger: 'nex-btn-danger',
};

export default function Button({
  variant = 'primary',
  className = '',
  loading: loadingProp,
  loadingLabel,
  onClick,
  children,
  disabled,
  ...rest
}: Props) {
  const [busy, setBusy] = useState(false);
  const isLoading = loadingProp ?? busy;
  const isDisabled = disabled || isLoading;

  // When an onClick returns a promise we drive a local "busy" state so the
  // button shows a spinner and locks until the round-trip resolves.
  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!onClick || isDisabled) return;
    const result = onClick(e);
    if (result instanceof Promise) {
      setBusy(true);
      try { await result; } finally { setBusy(false); }
    }
  };

  return (
    <button
      {...rest}
      disabled={isDisabled}
      onClick={handleClick}
      className={[CLASS[variant], isLoading ? 'pointer-events-none' : '', className].join(' ')}
    >
      {/* Render children as DIRECT flex children of the button so the icon and
          label sit in a row (the button class provides `inline-flex … gap-2`).
          Wrapping them in a plain element would let Tailwind preflight's
          `svg { display:block }` drop the label onto its own line. */}
      {isLoading ? (
        <>
          <Spinner />
          {loadingLabel ?? t('common.working')}
        </>
      ) : (
        children
      )}
    </button>
  );
}

function Spinner() {
  return (
    <span
      className="inline-block w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin shrink-0"
      aria-hidden
    />
  );
}
