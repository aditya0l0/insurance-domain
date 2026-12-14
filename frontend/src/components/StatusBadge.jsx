const VARIANT_CLASSES = {
  UP: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  DOWN: 'bg-rose-100 text-rose-800 border-rose-200',
  CHECKING: 'bg-amber-100 text-amber-800 border-amber-200',
};

const DOT_CLASSES = {
  UP: 'bg-emerald-500',
  DOWN: 'bg-rose-500',
  CHECKING: 'bg-amber-500 animate-pulse',
};

export default function StatusBadge({ status }) {
  const normalized = status === 'UP' || status === 'DOWN' ? status : 'CHECKING';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${VARIANT_CLASSES[normalized]}`}
    >
      <span className={`h-2 w-2 rounded-full ${DOT_CLASSES[normalized]}`} aria-hidden="true" />
      {normalized}
    </span>
  );
}
