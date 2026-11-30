import type { Opening } from '../lib/openings';

/** Dropdown for choosing which opening the trainer or the builder works on. */
export function OpeningSelect({
  label,
  value,
  options,
  emptyLabel,
  onChange,
}: {
  label: string;
  value: string | null;
  options: Opening[];
  /** Label of the "no specific opening" choice. */
  emptyLabel: string;
  onChange: (id: string | null) => void;
}) {
  return (
    <label className="opening-select">
      <span className="muted small">{label}</span>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">{emptyLabel}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}
