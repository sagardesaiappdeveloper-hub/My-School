import type { Translations } from '../i18n';

interface ConfirmModalProps {
  t: Translations;
  itemName: string;
  extraNote?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({ t, itemName, extraNote, onConfirm, onCancel }: ConfirmModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090412]/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E5B84B]/30 bg-[#1A0F30] p-6">
        <h3 className="font-display text-xl font-semibold text-[#FAF5E9]">
          {t.confirmDelete.title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#C7BBD6]">
          <span className="font-medium text-[#F2CF73]">{itemName}</span> — {extraNote ?? t.confirmDelete.body}
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#E5B84B]/25 px-4 py-2 text-xs font-medium text-[#C7BBD6] hover:bg-[#2B1A4D] hover:text-[#FAF5E9] cursor-pointer whitespace-nowrap"
          >
            {t.confirmDelete.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer whitespace-nowrap"
          >
            {t.confirmDelete.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}
