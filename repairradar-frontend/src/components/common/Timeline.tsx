import { formatDateTime } from '@/lib/utils';
import type { TicketActivity } from '@/types';

export function Timeline({ items }: { items?: TicketActivity[] }) {
  if (!items || items.length === 0) {
    return (
      <p className="text-xs text-[#737373]">
        No recorded activity events yet.
      </p>
    );
  }

  const formatActionTitle = (item: TicketActivity) => {
    if (item.action) return item.action;
    if (item.from_status && item.to_status) {
      return `Status changed: ${item.from_status} → ${item.to_status}`;
    }
    if (item.to_status && item.event_type === 'created') {
      return `Ticket created in ${item.to_status} status`;
    }
    if (item.event_type) {
      return item.event_type.replace(/_/g, ' ').toUpperCase();
    }
    return 'Work Order Event';
  };

  return (
    <ol className="relative space-y-4 border-l border-[#EEEEEE] pl-4">
      {items.map((item) => (
        <li key={item.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#F4C13E]"
          />
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xs font-semibold text-[#1A1A1A]">{formatActionTitle(item)}</p>
            <time
              dateTime={item.created_at}
              className="font-mono text-[10px] text-[#8E8E93]"
            >
              {formatDateTime(item.created_at)}
            </time>
          </div>
          <p className="mt-0.5 text-[11px] text-[#737373]">
            {item.actor_name || 'System'}
            {item.actor_role ? ` · ${item.actor_role}` : ''}
          </p>
          {item.note && (
            <p className="mt-1.5 rounded-[8px] border border-[#EEEEEE] bg-[#F7F7F8] px-2.5 py-1.5 text-xs leading-relaxed text-[#1A1A1A]">
              {item.note}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
