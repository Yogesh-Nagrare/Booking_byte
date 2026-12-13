const eventDate = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

export const formatEventDate = (iso: string): string => eventDate.format(new Date(iso));

/** An event has started once its start time is now or earlier. */
export const hasStarted = (iso: string, now: Date = new Date()): boolean =>
  new Date(iso).getTime() <= now.getTime();