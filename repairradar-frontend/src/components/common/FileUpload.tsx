import * as React from 'react';
import { ImagePlus, Trash2, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface UploadedFilePreview {
  file: File;
  previewUrl: string;
  id: string;
}

export function FileUpload({
  files,
  onChange,
  maxFiles = 3,
  maxSizeMb = 5,
  disabled = false,
}: {
  files: UploadedFilePreview[];
  onChange: (files: UploadedFilePreview[]) => void;
  maxFiles?: number;
  maxSizeMb?: number;
  disabled?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const handleSelect = (incoming: FileList | null) => {
    if (!incoming || disabled) return;
    setError(null);

    const remaining = maxFiles - files.length;
    if (remaining <= 0) {
      setError(`Maximum of ${maxFiles} evidence images allowed.`);
      return;
    }

    const accepted: UploadedFilePreview[] = [];
    const rejectedMessages: string[] = [];

    Array.from(incoming)
      .slice(0, remaining)
      .forEach((file) => {
        if (!file.type.startsWith('image/')) {
          rejectedMessages.push(`${file.name} is not a supported image.`);
          return;
        }
        if (file.size > maxSizeMb * 1024 * 1024) {
          rejectedMessages.push(`${file.name} exceeds ${maxSizeMb} MB limit.`);
          return;
        }
        accepted.push({
          file,
          previewUrl: URL.createObjectURL(file),
          id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        });
      });

    if (incoming.length > remaining) {
      rejectedMessages.push(`Only ${remaining} additional image${remaining === 1 ? '' : 's'} can be added.`);
    }

    if (rejectedMessages.length > 0) {
      setError(rejectedMessages.join(' '));
    }

    if (accepted.length > 0) {
      onChange([...files, ...accepted]);
    }

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleRemove = (id: string) => {
    const target = files.find((item) => item.id === id);
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    onChange(files.filter((item) => item.id !== id));
    setError(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
        <span className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
          Evidence Images ({files.length}/{maxFiles})
        </span>
        <span className="font-mono text-[11px] text-[var(--text-muted)]">
          PNG, JPG, WEBP · Max {maxSizeMb}MB
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          handleSelect(e.dataTransfer.files);
        }}
        className={cn(
          'flex flex-col items-center justify-center rounded-[8px] border border-dashed border-[#E2E2E5] bg-[#FAFAFB] px-4 py-6 text-center transition-colors',
          !disabled && 'hover:border-[#212121] cursor-pointer',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
        onClick={() => !disabled && files.length < maxFiles && inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          disabled={disabled || files.length >= maxFiles}
          onChange={(e) => handleSelect(e.target.files)}
          className="sr-only"
          aria-label="Upload machine fault evidence images"
        />
        <ImagePlus className="mb-2 h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
        <p className="text-sm font-medium text-[var(--text-primary)]">
          {files.length >= maxFiles
            ? `Maximum ${maxFiles} evidence images attached`
            : 'Attach machine fault photos (optional)'}
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Click to browse or drag images here
        </p>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 text-xs text-[#DC2626]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {files.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {files.map((item) => (
            <div
              key={item.id}
              className="group relative overflow-hidden rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface)]"
            >
              <img
                src={item.previewUrl}
                alt={`Evidence preview: ${item.file.name}`}
                className="aspect-[4/3] w-full object-cover"
              />
              <div className="flex items-center justify-between gap-1 border-t border-[var(--border-subtle)] px-2 py-1.5">
                <span className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                  {item.file.name}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemove(item.id)}
                  aria-label={`Remove ${item.file.name}`}
                  className="rounded-[4px] p-1 text-[var(--text-muted)] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
