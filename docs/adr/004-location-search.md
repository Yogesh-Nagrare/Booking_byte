# ADR-004: Location search without PostGIS

Status: accepted

- Events have optional address, latitude and longitude. A DB CHECK enforces "both or neither, in range".
- Nearby search computes Haversine distance in SQL for upcoming events with coordinates, within radiusKm
  (default 25, max 500), then applies the other filters to that id set.
- Distance ordering is sorted and paged in application code over the radius-limited set. Fine for thousands of events.
  PostGIS with a GiST index is the upgrade path if the dataset grows.
- Rejected: client-side filtering (breaks pagination and totals), geocoding services (external dependency and API keys).