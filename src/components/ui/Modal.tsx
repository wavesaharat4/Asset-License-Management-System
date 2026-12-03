"use client";

import React, { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = "max-w-2xl",
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pointerDownOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  function isPointerOutside(e: React.PointerEvent<HTMLDialogElement>): boolean {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    // Ignore pointer events while a SweetAlert2 overlay is active or targeted
    if (
      (e.target instanceof Element && e.target.closest(".swal2-container")) ||
      dialog.querySelector(".swal2-container") ||
      document.querySelector(".swal2-container")
    ) {
      return false;
    }
    // Native <dialog> backdrop clicks always have e.target === dialog
    if (e.target !== dialog) {
      return false;
    }
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (document.querySelector(".swal2-container")) return;
        onClose();
      }}
      onPointerDown={(e) => {
        pointerDownOutsideRef.current = isPointerOutside(e);
      }}
      onPointerUp={(e) => {
        if (pointerDownOutsideRef.current && isPointerOutside(e)) {
          onClose();
        }
        pointerDownOutsideRef.current = false;
      }}
      className={`w-full ${maxWidthClass}`}
    >
      <div className="w-full rounded-2xl bg-white/85 backdrop-blur-2xl text-slate-800 shadow-[0_24px_60px_rgba(15,23,42,0.14)] border border-white/90 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/70 px-6 py-4 bg-white/50">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-slate-900">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-600 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300/90 bg-white/85 text-slate-700 hover:border-slate-400 hover:bg-white hover:text-slate-900 shadow-sm transition-colors shrink-0"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
      </div>
    </dialog>
  );
}
