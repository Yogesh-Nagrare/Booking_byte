import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { SelectField } from '../../components/ui/SelectField';
import { TextField } from '../../components/ui/TextField';
import { CATEGORIES, categoryLabel } from './categories';
import type { EventFilterState } from './search-params';

interface EventFiltersProps {
  value: EventFilterState;
  onApply: (next: EventFilterState) => void;
  onReset: () => void;
}

const RADIUS_OPTIONS = ['5', '10', '25', '50', '100', '500'];
const DEFAULT_RADIUS = '25';
const round4 = (n: number): string => String(Number(n.toFixed(4)));

export function EventFilters({ value, onApply, onReset }: EventFiltersProps) {
  const [draft, setDraft] = useState(value);
  const [locationError, setLocationError] = useState<string | null>(null);
  const set = <K extends keyof EventFilterState>(key: K, next: EventFilterState[K]) =>
    setDraft((current) => ({ ...current, [key]: next }));
  const hasLocation = draft.lat !== '';

  const findMe = () => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError('Your browser does not support location.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        onApply({
          ...draft,
          lat: round4(coords.latitude),
          lng: round4(coords.longitude),
          radiusKm: draft.radiusKm || DEFAULT_RADIUS,
          sort: 'distance',
          page: 1,
        }),
      () => setLocationError('Could not get your location. Allow location access and try again.'),
      { timeout: 10_000 },
    );
  };

  const clearLocation = () =>
    onApply({
      ...draft,
      lat: '',
      lng: '',
      radiusKm: '',
      sort: draft.sort === 'distance' ? 'date' : draft.sort,
      page: 1,
    });

  return (
    <form
      role="search"
      aria-label="Filter events"
      onSubmit={(e) => {
        e.preventDefault();
        onApply({ ...draft, q: draft.q.trim(), page: 1 });
      }}
      className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <TextField
            label="Search"
            type="search"
            placeholder="Name, venue or code"
            value={draft.q}
            onChange={(e) => set('q', e.target.value)}
          />
        </div>
        <SelectField
          label="Category"
          value={draft.category}
          onChange={(e) => set('category', e.target.value as EventFilterState['category'])}
        >
          <option value="">All categories</option>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {categoryLabel(category)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Sort by"
          value={draft.sort}
          onChange={(e) => set('sort', e.target.value as EventFilterState['sort'])}
        >
          <option value="date">Soonest first</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          {hasLocation && <option value="distance">Nearest first</option>}
        </SelectField>
        <TextField label="From date" type="date" value={draft.from} onChange={(e) => set('from', e.target.value)} />
        <TextField label="To date" type="date" value={draft.to} onChange={(e) => set('to', e.target.value)} />
        <TextField
          label="Min price (₹)"
          type="number"
          min={0}
          inputMode="decimal"
          value={draft.minPrice}
          onChange={(e) => set('minPrice', e.target.value)}
        />
        <TextField
          label="Max price (₹)"
          type="number"
          min={0}
          inputMode="decimal"
          value={draft.maxPrice}
          onChange={(e) => set('maxPrice', e.target.value)}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <Button variant="secondary" onClick={findMe}>
          Use my location
        </Button>
        {hasLocation && (
          <>
            <div className="w-40">
              <SelectField
                label="Radius (km)"
                value={draft.radiusKm || DEFAULT_RADIUS}
                onChange={(e) => set('radiusKm', e.target.value)}
              >
                {RADIUS_OPTIONS.map((km) => (
                  <option key={km} value={km}>
                    {km}
                  </option>
                ))}
              </SelectField>
            </div>
            <Button variant="secondary" onClick={clearLocation}>
              Clear location
            </Button>
          </>
        )}
        {locationError && (
          <p role="alert" className="text-sm text-red-600">
            {locationError}
          </p>
        )}
      </div>

      <div className="mt-4 flex justify-end gap-3">
        <Button variant="secondary" onClick={onReset}>
          Reset
        </Button>
        <Button type="submit">Apply filters</Button>
      </div>
    </form>
  );
}