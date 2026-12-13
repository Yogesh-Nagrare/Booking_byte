import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { EventItem } from '../../api/types';
import type { Located } from './maps';

interface EventsMapProps {
  events: Located<EventItem>[];
  selectedId?: string | null;
  onSelect: (event: EventItem) => void;
}

const INDIA_CENTER: L.LatLngTuple = [22.5, 79];

const pinIcon = (selected: boolean) =>
  L.divIcon({
    className: `event-pin${selected ? ' event-pin--selected' : ''}`,
    html: '<span></span>',
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  });

/** Thin Leaflet wrapper. jsdom cannot render maps, so tests stub it and it is checked in the browser. */
export function EventsMap({ events, selectedId = null, onSelect }: EventsMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef(new Map<string, L.Marker>());
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current).setView(INDIA_CENTER, 4);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const markers = markersRef.current;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markers.clear();
    };
  }, []);

  // Redraw pins whenever the events change, and fit the view around them.
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersRef.current.clear();
    for (const event of events) {
      const marker = L.marker([event.latitude, event.longitude], {
        icon: pinIcon(false),
        title: event.name,
        alt: event.name,
      })
        .on('click', () => onSelectRef.current(event))
        .addTo(layer);
      markersRef.current.set(event.id, marker);
    }
    if (events.length > 0) {
      const bounds = L.latLngBounds(events.map((e): L.LatLngTuple => [e.latitude, e.longitude]));
      map.fitBounds(bounds.pad(0.2), { maxZoom: 14 });
    }
  }, [events]);

  // Highlight the selected pin without moving the map.
  useEffect(() => {
    markersRef.current.forEach((marker, id) => marker.setIcon(pinIcon(id === selectedId)));
  }, [events, selectedId]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Events map"
      className="isolate h-[420px] w-full overflow-hidden rounded-2xl ring-1 ring-slate-200"
    />
  );
}