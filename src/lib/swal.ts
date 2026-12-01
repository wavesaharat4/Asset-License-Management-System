"use client";

import Swal from "sweetalert2";

type ConfirmVariant = "primary" | "warning" | "danger";

interface ConfirmActionOptions {
  title: string;
  text?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmVariant;
}

function getSwalTarget(): HTMLElement {
  if (typeof document === "undefined") {
    throw new Error("SweetAlert2 can only be used in the browser");
  }
  return (
    (document.querySelector("dialog[open]") as HTMLElement | null) ??
    document.body
  );
}

const BASE_SWAL_OPTIONS = {
  background: "#111827",
  color: "#f1f5f9",
  cancelButtonColor: "#334155",
  customClass: {
    popup: "swal-dark-popup",
  },
};

export async function confirmAction({
  title,
  text,
  confirmText = "ยืนยัน",
  cancelText = "ยกเลิก",
  variant = "primary",
}: ConfirmActionOptions): Promise<boolean> {
  const iconMap: Record<ConfirmVariant, "question" | "warning"> = {
    primary: "question",
    warning: "warning",
    danger: "warning",
  };
  const colorMap: Record<ConfirmVariant, string> = {
    primary: "#4f46e5",
    warning: "#d97706",
    danger: "#e11d48",
  };

  const result = await Swal.fire({
    ...BASE_SWAL_OPTIONS,
    target: getSwalTarget(),
    icon: iconMap[variant],
    title,
    text,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: colorMap[variant],
    reverseButtons: true,
    focusCancel: variant === "danger",
  });

  return result.isConfirmed;
}

export async function showSuccess(
  title: string,
  text?: string
): Promise<void> {
  await Swal.fire({
    ...BASE_SWAL_OPTIONS,
    target: getSwalTarget(),
    icon: "success",
    title,
    text,
    confirmButtonColor: "#4f46e5",
    confirmButtonText: "ตกลง",
    timer: 2200,
    timerProgressBar: true,
  });
}

export async function showError(title: string, text?: string): Promise<void> {
  await Swal.fire({
    ...BASE_SWAL_OPTIONS,
    target: getSwalTarget(),
    icon: "error",
    title,
    text,
    confirmButtonColor: "#e11d48",
    confirmButtonText: "ตกลง",
  });
}
