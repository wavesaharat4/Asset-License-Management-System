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
  const openDialogs = document.querySelectorAll("dialog[open]");
  if (openDialogs.length > 0) {
    return openDialogs[openDialogs.length - 1] as HTMLElement;
  }
  return document.body;
}

function waitForCommit(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 20);
  });
}

const BASE_SWAL_OPTIONS = {
  background: "rgba(255, 255, 255, 0.92)",
  color: "#0f172a",
  cancelButtonColor: "#64748b",
  backdrop: "rgba(15, 23, 42, 0.25)",
  customClass: {
    popup: "swal-clean-popup",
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
    primary: "#0f172a",
    warning: "#d97706",
    danger: "#e11d48",
  };

  await waitForCommit();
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
  await waitForCommit();
  await Swal.fire({
    ...BASE_SWAL_OPTIONS,
    target: getSwalTarget(),
    icon: "success",
    title,
    text,
    confirmButtonColor: "#0f172a",
    confirmButtonText: "ตกลง",
    timer: 2200,
    timerProgressBar: true,
  });
}

export async function showError(title: string, text?: string): Promise<void> {
  await waitForCommit();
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
