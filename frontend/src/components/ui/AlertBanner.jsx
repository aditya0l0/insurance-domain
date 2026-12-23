const VARIANT_STYLES = {
  success: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    role: 'status',
  },
  error: {
    container: 'border-rose-200 bg-rose-50 text-rose-800',
    role: 'alert',
  },
  warning: {
    container: 'border-amber-200 bg-amber-50 text-amber-900',
    role: 'alert',
  },
  info: {
    container: 'border-sky-200 bg-sky-50 text-sky-900',
    role: 'status',
  },
};

export default function AlertBanner({
  variant = 'info',
  message,
  children,
  actionLabel,
  onAction,
  onDismiss,
  className = '',
}) {
  const content = message ?? children;
  if (!content) return null;

  const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.info;

  return (
    <div
      role={styles.role}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${styles.container} ${className}`.trim()}
    >
      <div className="min-w-0 flex-1">{content}</div>
      {(actionLabel || onDismiss) && (
        <div className="flex shrink-0 items-center gap-2">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="rounded-lg border border-current/25 bg-white/80 px-3 py-1 text-xs font-semibold transition hover:bg-white"
            >
              {actionLabel}
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="rounded-md px-2 py-1 text-xs font-medium opacity-75 transition hover:opacity-100"
            >
              Dismiss
            </button>
          )}
        </div>
      )}
    </div>
  );
}
