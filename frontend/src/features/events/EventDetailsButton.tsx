import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { apiRequest } from '../../api/client';
import type { EventItem } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { Modal } from '../../components/ui/Modal';
import { TextField } from '../../components/ui/TextField';
import { getErrorMessage } from '../../lib/errors';
import { useAuth } from '../auth/useAuth';
import './details.css';
import { LevelPath } from './LevelPath';
import { ImageUploadField } from './ImageUploadField';

interface Day {
  title: string;
  note: string;
  imageUrl: string | null;
}

export interface Details {
  description: string;
  imageUrl: string | null;
  days: Day[];
}

export function DetailsForm({ eventId, initial, onDone }: { eventId: string; initial: Details; onDone: () => void }) {
  const [description, setDescription] = useState(initial.description);
  const [imageUrl, setImageUrl] = useState(initial.imageUrl ?? '');
  const [days, setDays] = useState(initial.days.map((d) => ({ ...d, imageUrl: d.imageUrl ?? '' })));
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: () =>
      apiRequest<Details>(`/events/${eventId}/details`, { method: 'PUT', body: { description, imageUrl, days } }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['event-details', eventId] });
      onDone();
    },
  });
  const setDay = (index: number, patch: Partial<{ title: string; note: string; imageUrl: string }>) =>
    setDays((current) => current.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      {save.isError && <ErrorBanner message={getErrorMessage(save.error)} />}
      <label className="block text-sm font-semibold">
        Description
        <textarea rows={4} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <ImageUploadField label="Cover image" value={imageUrl} onChange={setImageUrl} />
      {days.map((day, i) => (
        <fieldset key={i} className="details__day space-y-2">
          <legend className="px-1 text-sm font-semibold">{`Day ${i + 1}`}</legend>
          <TextField label="Title" required maxLength={80} value={day.title} onChange={(e) => setDay(i, { title: e.target.value })} />
          <TextField label="Note" maxLength={300} value={day.note} onChange={(e) => setDay(i, { note: e.target.value })} />
          <ImageUploadField label="Day image" value={day.imageUrl} onChange={(v) => setDay(i, { imageUrl: v })} />
          <Button variant="secondary" onClick={() => setDays((current) => current.filter((_, x) => x !== i))}>
            Remove day
          </Button>
        </fieldset>
      ))}
      <Button variant="secondary" disabled={days.length >= 14} onClick={() => setDays([...days, { title: '', note: '', imageUrl: '' }])}>
        Add day
      </Button>
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          Save details
        </Button>
      </div>
    </form>
  );
}


export function useEventDetails(eventId: string) {
  return useQuery({
    queryKey: ['event-details', eventId],
    queryFn: () => apiRequest<Details>(`/events/${eventId}/details`),
    retry: false,
  });
}



function DetailsDialog({ event, onClose }: { event: EventItem; onClose: () => void }) {
  const { isAdmin } = useAuth();
  const [editing, setEditing] = useState(false);
  const { data, isError, error } = useEventDetails(event.id);

  return (
    <Modal title={event.name} onClose={onClose}>
      <div className="details max-h-[75vh] space-y-4 overflow-x-hidden overflow-y-auto p-1 pr-2">
        {isError && <ErrorBanner message={getErrorMessage(error)} />}
        {!data && !isError && <p>Loading…</p>}
        {data && editing && <DetailsForm eventId={event.id} initial={data} onDone={() => setEditing(false)} />}
        {data && !editing && (
          <>
            {data.imageUrl && <img className="details__cover" src={data.imageUrl} alt={event.name} />}
            <p className="whitespace-pre-line">{data.description || 'No description yet.'}</p>
            {data.days.length > 0 && <LevelPath days={data.days} />}
            <div className="flex justify-end gap-3">
              {isAdmin && (
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  Edit details
                </Button>
              )}
              <Button variant="secondary" onClick={onClose}>
                Close
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

interface EventDetailsButtonProps {
  event: EventItem;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function EventDetailsButton({ event, open: controlledOpen, onOpenChange }: EventDetailsButtonProps) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = controlledOpen ?? innerOpen;
  const setOpen = onOpenChange ?? setInnerOpen;
  return (
    <>
      <Button variant="secondary" className="mt-2 w-fit" aria-label={`View details of ${event.name}`} onClick={() => setOpen(true)}>
        View details
      </Button>
      {open && <DetailsDialog event={event} onClose={() => setOpen(false)} />}
    </>
  );
}
