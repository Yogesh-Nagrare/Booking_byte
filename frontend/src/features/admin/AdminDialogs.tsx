import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { addSeats, createEvent, deleteEvent, updateEvent } from '../../api/events';
import type { EventCategory, EventItem } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import { TextField } from '../../components/ui/TextField';
import { useToast } from '../../components/ui/useToast';
import { getErrorMessage } from '../../lib/errors';
import { rupeesToPaise } from '../../lib/money';
import { CATEGORIES, categoryLabel } from '../events/categories';

function useAdminAction<T>(action: (input: T) => Promise<unknown>, message: string, onClose: () => void) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  return useMutation({
    mutationFn: action,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      showToast({ message });
      onClose();
    },
  });
}

/** datetime-local inputs need local time without a zone. */
const toLocalInput = (iso: string) => {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function EventFormDialog({ event, onClose }: { event?: EventItem; onClose: () => void }) {
  const save = useAdminAction(
    (data: FormData) => {
      const text = (key: string) => String(data.get(key) ?? '').trim();
      const optionalNumber = (key: string) => (text(key) === '' ? null : Number(text(key)));
      const payload = {
        code: text('code'),
        name: text('name'),
        venue: text('venue'),
        category: text('category') as EventCategory,
        startsAt: new Date(text('startsAt')).toISOString(),
        pricePaise: rupeesToPaise(Number(text('price'))),
        address: text('address') || null,
        latitude: optionalNumber('latitude'),
        longitude: optionalNumber('longitude'),
      };
      return event ? updateEvent(event.id, payload) : createEvent({ ...payload, capacity: Number(text('capacity')) });
    },
    'Event saved.',
    onClose,
  );
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    save.mutate(new FormData(e.currentTarget));
  };

  return (
    <Modal title={event ? `Edit ${event.name}` : 'Add event'} onClose={onClose}>
      <form onSubmit={submit} className="max-h-[70vh] space-y-3 overflow-y-auto p-1">
        {save.isError && <ErrorBanner message={getErrorMessage(save.error)} />}
        <TextField label="Code" name="code" required minLength={3} maxLength={20} pattern="[A-Za-z0-9\-]+" defaultValue={event?.code} />
        <TextField label="Name" name="name" required minLength={2} maxLength={120} defaultValue={event?.name} />
        <TextField label="Venue" name="venue" required minLength={2} maxLength={120} defaultValue={event?.venue} />
        <SelectField label="Category" name="category" defaultValue={event?.category ?? 'CONCERT'}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{categoryLabel(c)}</option>
          ))}
        </SelectField>
        <TextField label="Starts at" name="startsAt" type="datetime-local" required defaultValue={event && toLocalInput(event.startsAt)} />
        <TextField label="Price (₹)" name="price" type="number" min={0} max={100000} step="0.01" required defaultValue={event && event.pricePaise / 100} />
        {!event && <TextField label="Capacity" name="capacity" type="number" min={1} max={100000} required />}
        <TextField label="Address" name="address" maxLength={200} defaultValue={event?.address ?? ''} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Latitude" name="latitude" type="number" step="any" min={-90} max={90} defaultValue={event?.latitude ?? ''} />
          <TextField label="Longitude" name="longitude" type="number" step="any" min={-180} max={180} defaultValue={event?.longitude ?? ''} />
        </div>
        <p className="text-xs text-slate-500">
          Location is optional. Enter both coordinates (right-click a spot in Google Maps to copy them) or leave both empty.
        </p>
        <Button type="submit" loading={save.isPending} className="w-full">Save event</Button>
      </form>
    </Modal>
  );
}

export function DeleteEventDialog({ event, onClose }: { event: EventItem; onClose: () => void }) {
  const remove = useAdminAction(() => deleteEvent(event.id), 'Event deleted.', onClose);
  return (
    <Modal title={`Delete ${event.name}?`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-slate-600">This cannot be undone.</p>
        {remove.isError && <ErrorBanner message={getErrorMessage(remove.error)} />}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>Keep event</Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(undefined)}>Yes, delete</Button>
        </div>
      </div>
    </Modal>
  );
}

export function AddSeatsDialog({ event, onClose }: { event: EventItem; onClose: () => void }) {
  const add = useAdminAction((seats: number) => addSeats(event.id, seats), 'Seats added.', onClose);
  return (
    <Modal title={`Add seats to ${event.name}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate(Number(new FormData(e.currentTarget).get('seats')));
        }}
      >
        {add.isError && <ErrorBanner message={getErrorMessage(add.error)} />}
        <TextField label="Seats to add" name="seats" type="number" min={1} max={100000} required />
        <Button type="submit" loading={add.isPending} className="w-full">Add seats</Button>
      </form>
    </Modal>
  );
}