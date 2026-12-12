import { useState } from 'react';
import { api } from '../api/client';
import type { EventItem } from '../api/types';
import type { AdminActions } from '../components/EventCard';
import { EventFormDialog } from '../components/EventFormDialog';
import { AddSeatsDialog, ConfirmDialog } from '../components/SmallDialogs';
import { useToast } from '../components/Toast';

type Dialog =
  | { kind: 'create' }
  | { kind: 'edit'; event: EventItem }
  | { kind: 'delete'; event: EventItem }
  | { kind: 'seats'; event: EventItem }
  | null;

/**
 * Encapsulates every admin catalogue operation (create, edit, delete, add seats)
 * and the dialogs that drive them, so any page can offer them.
 */
export function useEventAdmin(onChanged: () => void) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const notify = useToast();
  const close = () => setDialog(null);
  const done = (message: string) => {
    notify(message);
    close();
    onChanged();
  };

  const actions: AdminActions & { onCreate: () => void } = {
    onCreate: () => setDialog({ kind: 'create' }),
    onEdit: (event) => setDialog({ kind: 'edit', event }),
    onDelete: (event) => setDialog({ kind: 'delete', event }),
    onAddSeats: (event) => setDialog({ kind: 'seats', event }),
  };

  let dialogs = null;
  if (dialog?.kind === 'create') {
    dialogs = (
      <EventFormDialog
        onClose={close}
        onSubmit={async (input) => {
          const created = await api.createEvent(input);
          done(`Created “${created.name}”`);
        }}
      />
    );
  } else if (dialog?.kind === 'edit') {
    const { event } = dialog;
    dialogs = (
      <EventFormDialog
        event={event}
        onClose={close}
        onSubmit={async (input) => {
          await api.updateEvent(event.id, input);
          done(`Saved “${input.name}”`);
        }}
      />
    );
  } else if (dialog?.kind === 'delete') {
    const { event } = dialog;
    dialogs = (
      <ConfirmDialog
        title="Delete event?"
        message={`“${event.name}” and all of its bookings will be permanently removed.`}
        confirmLabel="Delete event"
        onClose={close}
        onConfirm={async () => {
          await api.deleteEvent(event.id);
          done(`Deleted “${event.name}”`);
        }}
      />
    );
  } else if (dialog?.kind === 'seats') {
    const { event } = dialog;
    dialogs = (
      <AddSeatsDialog
        event={event}
        onClose={close}
        onSubmit={async (seats) => {
          await api.addSeats(event.id, seats);
          done(`Added ${seats} seats to “${event.name}”`);
        }}
      />
    );
  }

  return { actions, dialogs };
}
