const VARIANT_MAP = {
  approved: 'badge-green',
  easy: 'badge-green',
  student: 'badge-green',
  pending: 'badge-amber',
  medium: 'badge-amber',
  rejected: 'badge-coral',
  hard: 'badge-coral',
  teacher: 'badge-blue',
  ngo: 'badge-purple',
};

export default function StatusBadge({ value, label }) {
  const key = String(value || '').toLowerCase();
  const variant = VARIANT_MAP[key] || 'badge-green';
  return <span className={`status-badge ${variant}`}>{label || value}</span>;
}
