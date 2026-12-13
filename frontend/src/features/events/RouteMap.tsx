import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { Point } from './directions';

interface RouteMapProps {
  venue: Point;
  origin: Point | null;
  path?: [number, number][];
  onPick: (point: Point) => void;
}

const venueIcon = L.divIcon({ className: 'event-pin', html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 28] });

export function RouteMap({ venue, origin, path, onPick }: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onPick);

  useEffect(() => {
    onPickRef.current = onPick;
  });

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current).setView([venue.lat, venue.lng], 14);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => onPickRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [venue.lat, venue.lng]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    L.marker([venue.lat, venue.lng], { icon: venueIcon, alt: 'Venue' }).addTo(layer);
    if (!origin) return;
    L.circleMarker([origin.lat, origin.lng], { radius: 8 }).addTo(layer);
    if (path) L.polyline(path, { weight: 5 }).addTo(layer);
    const points: L.LatLngTuple[] = path ?? [
      [origin.lat, origin.lng],
      [venue.lat, venue.lng],
    ];
    map.fitBounds(L.latLngBounds(points), { padding: [24, 24] });
  }, [venue.lat, venue.lng, origin, path]);

  return (
    <div ref={containerRef} role="region" aria-label="Route map" className="isolate h-72 w-full overflow-hidden rounded-lg" />
  );
}
