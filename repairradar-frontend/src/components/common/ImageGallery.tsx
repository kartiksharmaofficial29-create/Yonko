import * as React from 'react';
import { Expand } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { API_BASE_URL } from '@/api/client';
import type { FaultReportEvidence } from '@/types';

export function ImageGallery({ images }: { images?: (FaultReportEvidence | any)[] }) {
  const [selected, setSelected] = React.useState<any | null>(null);

  if (!images || images.length === 0) {
    return (
      <p className="rounded-[8px] border border-dashed border-[#E2E2E5] bg-[#FAFAFB] px-4 py-5 text-xs text-[#8E8E93]">
        No evidence photographs attached to this work order.
      </p>
    );
  }

  const resolveImageUrl = (imgObj: any) => {
    const raw = imgObj?.image || imgObj?.image_url || '';
    if (!raw) return '';
    if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('blob:')) {
      return raw;
    }
    return `${API_BASE_URL}${raw.startsWith('/') ? '' : '/'}${raw}`;
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {images.map((item, idx) => {
          const src = resolveImageUrl(item);
          const name = item.original_filename || item.filename || `Evidence #${idx + 1}`;
          return (
            <button
              key={item.id ?? idx}
              type="button"
              onClick={() => setSelected({ ...item, resolvedSrc: src, name })}
              className="group relative overflow-hidden rounded-[8px] border border-[#EEEEEE] bg-[#F7F7F8] text-left focus-visible:ring-2 focus-visible:ring-[#212121]"
            >
              <img
                src={src}
                alt={name}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              <div className="p-2 border-t border-[#EEEEEE] bg-white text-[11px] font-mono text-[#737373] truncate">
                {name}
              </div>
              <span className="absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-[4px] bg-[#212121]/80 text-white opacity-85 transition-opacity group-hover:opacity-100">
                <Expand className="h-3 w-3" aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>

      <Modal
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.name ?? 'Evidence Inspection'}
        size="xl"
      >
        {selected && (
          <div className="overflow-hidden rounded-[4px] border border-[#2E332D] bg-[#0C0D0B] p-2 flex items-center justify-center">
            <img
              src={selected.resolvedSrc}
              alt={selected.name}
              className="max-h-[75vh] w-auto max-w-full object-contain"
            />
          </div>
        )}
      </Modal>
    </>
  );
}
