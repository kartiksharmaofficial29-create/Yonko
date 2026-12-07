import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { AppButton } from './AppButton';

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  isLoading?: boolean;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isLoading = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size="sm"
      footer={
        <>
          <AppButton
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            {cancelLabel}
          </AppButton>
          <AppButton
            type="button"
            variant={variant === 'danger' ? 'danger' : 'primary'}
            isLoading={isLoading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </AppButton>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={
            variant === 'danger'
              ? 'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-[#FAFAFB] text-[#C9252B]'
              : 'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-[#FAFAFB] text-[#0F766E]'
          }
        >
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </div>
        <p className="text-sm leading-relaxed text-[var(--text-muted)]">{description}</p>
      </div>
    </Modal>
  );
}
