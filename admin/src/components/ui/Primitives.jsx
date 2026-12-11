import { forwardRef } from 'react';

const BUTTON_VARIANTS = {
  primary: 'bg-navy text-white hover:bg-deep dark:bg-gold dark:text-navy dark:hover:opacity-90 border-transparent',
  secondary: 'bg-surface text-ink border-border hover:bg-raised',
  danger: 'bg-red-700 text-white hover:bg-red-800 border-transparent',
  ghost: 'bg-transparent text-muted hover:text-ink hover:bg-raised border-transparent',
};

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', className = '', type = 'button', children, ...props },
  ref,
) {
  const sizes = size === 'sm' ? 'min-h-9 px-3 text-xs' : 'min-h-10 px-4 text-sm';
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-md border font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${sizes} ${BUTTON_VARIANTS[variant] ?? BUTTON_VARIANTS.primary} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
});

export const IconButton = forwardRef(function IconButton(
  { label, variant = 'secondary', className = '', type = 'button', children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-md border transition-colors disabled:opacity-50 ${BUTTON_VARIANTS[variant] ?? BUTTON_VARIANTS.secondary} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
});

export const Input = forwardRef(function Input({ className = '', ...props }, ref) {
  return (
    <input
      ref={ref}
      className={`w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70 disabled:opacity-60 ${className}`}
      {...props}
    />
  );
});

export const Textarea = forwardRef(function Textarea({ className = '', rows = 4, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={`w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70 disabled:opacity-60 ${className}`}
      {...props}
    />
  );
});

export const Select = forwardRef(function Select({ className = '', children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={`w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink disabled:opacity-60 ${className}`}
      {...props}
    >
      {children}
    </select>
  );
});

export const Checkbox = forwardRef(function Checkbox({ label, className = '', ...props }, ref) {
  return (
    <label className={`inline-flex items-center gap-2 text-sm text-ink cursor-pointer ${className}`}>
      <input ref={ref} type="checkbox" className="h-4 w-4 rounded border-border accent-navy dark:accent-gold" {...props} />
      <span>{label}</span>
    </label>
  );
});

export function Switch({ checked, onChange, label, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className="inline-flex items-center gap-2.5 text-sm text-ink disabled:opacity-50"
    >
      <span className={`relative inline-flex h-6 w-11 items-center rounded-full border border-border transition-colors ${checked ? 'bg-navy dark:bg-gold' : 'bg-raised'}`}>
        <span className={`inline-block h-4 w-4 transform rounded-full bg-white dark:bg-navy transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
      </span>
      {label && <span>{label}</span>}
    </button>
  );
}

export function Badge({ tone = 'neutral', className = '', children }) {
  const tones = {
    neutral: 'bg-raised text-ink border-border',
    info: 'bg-blue-50 text-blue-900 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800',
    success: 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
    warning: 'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
    danger: 'bg-red-50 text-red-900 border-red-200 dark:bg-red-950/60 dark:text-red-200 dark:border-red-800',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium ${tones[tone] ?? tones.neutral} ${className}`}>
      {children}
    </span>
  );
}

export function Card({ className = '', children }) {
  return (
    <div className={`rounded-lg border border-border bg-surface p-5 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1 border-b border-border pb-2">
      {tabs.map(tab => (
        <button
          key={tab.id}
          role="tab"
          type="button"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            value === tab.id
              ? 'bg-navy text-white dark:bg-gold dark:text-navy'
              : 'text-muted hover:bg-raised hover:text-ink'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
