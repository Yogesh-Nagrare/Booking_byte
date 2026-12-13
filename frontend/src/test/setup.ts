import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { vi } from 'vitest';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// jsdom cannot render Leaflet maps. Tests use this stub: one button per pin.
vi.mock('../features/events/EventsMap', async () => {
  const { createElement } = await import('react');
  type Pin = { id: string; name: string };
  return {
    EventsMap: ({ events, onSelect }: { events: Pin[]; onSelect: (event: Pin) => void }) =>
      createElement(
        'div',
        { 'data-testid': 'events-map' },
        events.map((e) => createElement('button', { key: e.id, onClick: () => onSelect(e) }, `Pin ${e.name}`)),
      ),
  };
});