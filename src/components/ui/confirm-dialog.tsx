"use client";

import * as Dialog from "@radix-ui/react-dialog";

// The site's confirm dialog: for any single click that changes something the person would notice
// (removing, clearing, resetting). Cancel has focus; Esc and a click outside both cancel.

interface Props {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, description, confirmLabel, onConfirm, onCancel }: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-glass-scrim backdrop-blur-glass-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-glass-card-border bg-sun-surface p-6 shadow-glass-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <Dialog.Title className="font-display text-lg font-semibold text-sun-dark">{title}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm leading-relaxed text-sun-muted">{description}</Dialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close asChild>
              <button autoFocus className="rounded-full border border-glass-card-border px-4 py-2 text-sm font-semibold text-sun-dark hover:bg-sun-dark/5">
                Cancel
              </button>
            </Dialog.Close>
            <button
              onClick={onConfirm}
              className="rounded-full bg-sun-dark px-4 py-2 text-sm font-semibold text-sun-bg hover:opacity-85"
            >
              {confirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
