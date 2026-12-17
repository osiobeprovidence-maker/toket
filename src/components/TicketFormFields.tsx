import { TicketFormValues } from '../types/ticket';

interface TicketFormFieldsProps {
  values: TicketFormValues;
  onChange: (next: TicketFormValues) => void;
  errors?: Partial<Record<keyof TicketFormValues, string>>;
}

const TICKET_TYPE_SUGGESTIONS = [
  'General Admission',
  'VIP Access',
  'Early Bird',
  'Backstage Pass',
  'Table Reservation',
  'Seated',
];

export function TicketFormFields({ values, onChange, errors = {} }: TicketFormFieldsProps) {
  const updateField = (field: keyof TicketFormValues, value: string) => {
    onChange({ ...values, [field]: value });
  };

  const inputBase =
    'w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] px-3.5 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] placeholder:text-[#646870]/70 dark:placeholder:text-[#9499A6]/60 focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none transition-colors';

  const labelBase =
    'block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1.5';

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="field-event-name" className={labelBase}>
          Event name
        </label>
        <input
          id="field-event-name"
          type="text"
          required
          value={values.eventName}
          onChange={(e) => updateField('eventName', e.target.value)}
          placeholder="e.g. Afrobeats Live"
          className={inputBase}
        />
        {errors.eventName && (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.eventName}</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="field-event-date" className={labelBase}>
            Event date
          </label>
          <input
            id="field-event-date"
            type="date"
            required
            value={values.eventDate}
            onChange={(e) => updateField('eventDate', e.target.value)}
            className={inputBase}
          />
          {errors.eventDate && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.eventDate}</p>
          )}
        </div>

        <div>
          <label htmlFor="field-event-time" className={labelBase}>
            Event time
          </label>
          <input
            id="field-event-time"
            type="time"
            required
            value={values.eventTime}
            onChange={(e) => updateField('eventTime', e.target.value)}
            className={inputBase}
          />
          {errors.eventTime && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.eventTime}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="field-venue" className={labelBase}>
            Venue
          </label>
          <input
            id="field-venue"
            type="text"
            required
            value={values.venue}
            onChange={(e) => updateField('venue', e.target.value)}
            placeholder="e.g. Eko Convention Centre"
            className={inputBase}
          />
          {errors.venue && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.venue}</p>
          )}
        </div>

        <div>
          <label htmlFor="field-city" className={labelBase}>
            City
          </label>
          <input
            id="field-city"
            type="text"
            required
            value={values.city}
            onChange={(e) => updateField('city', e.target.value)}
            placeholder="e.g. Lagos"
            className={inputBase}
          />
          {errors.city && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.city}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="field-ticket-type" className={labelBase}>
            Ticket type
          </label>
          <input
            id="field-ticket-type"
            type="text"
            list="ticket-type-options"
            required
            value={values.ticketType}
            onChange={(e) => updateField('ticketType', e.target.value)}
            placeholder="e.g. General Admission"
            className={inputBase}
          />
          <datalist id="ticket-type-options">
            {TICKET_TYPE_SUGGESTIONS.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
          {errors.ticketType && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.ticketType}</p>
          )}
        </div>

        <div>
          <label htmlFor="field-ticket-holder" className={labelBase}>
            Ticket holder
          </label>
          <input
            id="field-ticket-holder"
            type="text"
            required
            value={values.ticketHolder}
            onChange={(e) => updateField('ticketHolder', e.target.value)}
            placeholder="e.g. Amara Okafor"
            className={inputBase}
          />
          {errors.ticketHolder && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.ticketHolder}</p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="field-booking-ref" className={labelBase}>
          Booking reference
        </label>
        <input
          id="field-booking-ref"
          type="text"
          required
          value={values.bookingReference}
          onChange={(e) => updateField('bookingReference', e.target.value)}
          placeholder="e.g. ENT-ABL-8492"
          className={`${inputBase} font-mono`}
        />
        {errors.bookingReference && (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400">
            {errors.bookingReference}
          </p>
        )}
      </div>
    </div>
  );
}
