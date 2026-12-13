import type { EventView } from './search-params';

interface ViewToggleProps {
  value: EventView;
  onChange: (view: EventView) => void;
}

export function ViewToggle({ value, onChange }: ViewToggleProps) {
  const option = (view: EventView, label: string) => (
    <button
      type="button"
      aria-pressed={value === view}
      onClick={() => onChange(view)}
      className={`px-4 py-1.5 text-sm font-semibold transition ${
        value === view ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div role="group" aria-label="Results view" className="inline-flex overflow-hidden rounded-lg ring-1 ring-slate-300">
      {option('list', 'List view')}
      {option('map', 'Map view')}
    </div>
  );
}