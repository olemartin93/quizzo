import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from './Logo.tsx';
import { AudioControls } from './AudioControls.tsx';

interface PageShellProps {
  title?: string;
  subtitle?: string;
  back?: { to: string; label: string };
  actions?: ReactNode;
  children: ReactNode;
}

/** Standard layout for the non-game pages. */
export function PageShell({ title, subtitle, back, actions, children }: PageShellProps) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col px-4 pb-16 sm:px-6">
      <header className="flex items-center justify-between py-5">
        <Logo size="sm" />
        <AudioControls />
      </header>
      {back && (
        <Link to={back.to} className="mb-2 self-start text-sm font-bold text-white/60 transition hover:text-white">
          ← {back.label}
        </Link>
      )}
      {title && (
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black sm:text-4xl">{title}</h1>
            {subtitle && <p className="mt-1 text-white/60">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      <main className="flex-1">{children}</main>
    </div>
  );
}

export function ErrorBanner({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="animate-pop-in rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 font-semibold text-rose-100">
      {children}
    </p>
  );
}
