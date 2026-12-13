import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '../lib/cn.ts';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-gradient-to-b from-brand-400 to-brand-500 text-white shadow-[0_5px_0_var(--color-ans-sun-dark)] hover:brightness-110 active:translate-y-[3px] active:shadow-[0_2px_0_var(--color-ans-sun-dark)]',
  secondary:
    'bg-white text-night-900 shadow-[0_5px_0_#cbd5e1] hover:bg-slate-50 active:translate-y-[3px] active:shadow-[0_2px_0_#cbd5e1]',
  ghost: 'border border-white/15 bg-white/5 text-white hover:bg-white/10',
  danger: 'border border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25',
};

const SIZES: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-sm rounded-xl',
  md: 'px-5 py-2.5 text-base rounded-2xl',
  lg: 'px-8 py-4 text-xl rounded-2xl',
};

export function buttonClasses(variant: Variant = 'primary', size: Size = 'md', extra?: string): string {
  return cn(
    'inline-flex items-center justify-center gap-2 font-display font-extrabold tracking-wide transition select-none',
    'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0',
    VARIANTS[variant],
    SIZES[size],
    extra,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}

interface LinkButtonProps {
  to: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}

export function LinkButton({ to, variant = 'primary', size = 'md', className, children }: LinkButtonProps) {
  return (
    <Link to={to} className={buttonClasses(variant, size, className)}>
      {children}
    </Link>
  );
}
