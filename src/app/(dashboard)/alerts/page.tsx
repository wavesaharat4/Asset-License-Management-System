"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BellRing,
  Eye,
  Mail,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
} from "lucide-react";
import type { AlertLogRecord } from "@/types/itam";
import { formatThaiDate, formatThaiDateTime } from "@/lib/utils";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { TablePagination, usePagination } from "@/components/ui/TablePagination";
import { EmailPreviewModal } from "@/components/alerts/EmailPreviewModal";

interface CronSummary {
  scannedCandidates: number;
  alertsDispatched: number;
  alertsSkippedDuplicate: number;
  alertsFailed: number;
  mockModeCount: number;
}

export default function AlertsPage() {
  const [logs, setLogs] = useState<AlertLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runSummary, setRunSummary] = useState<CronSummary | null>(null);
  const [previewLog, setPreviewLog] = useState<AlertLogRecord | null>(null);

  const [recipientInput, setRecipientInput] = useState("");
  const [recipientSource, setRecipientSource] = useState<"database" | "env">(
    "env"
  );
  const [envDefault, setEnvDefault] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  const logsPagination = usePagination(logs, 10);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/alerts/settings");
      if (!res.ok) return;
      const data = await res.json();
      setRecipientInput(data.alertRecipientEmail || "");
      setRecipientSource(data.source === "database" ? "database" : "env");
      setEnvDefault(data.envDefault || "");
    } catch {
      // Ignore transient settings load errors
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/alerts");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load alerts");
      setLogs(data.logs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
    loadSettings();
  }, [loadLogs, loadSettings]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    const confirmed = await confirmAction({
      title: "ยืนยันการบันทึกอีเมลรับแจ้งเตือน?",
      text: recipientInput,
      confirmText: "บันทึกการตั้งค่า",
      variant: "primary",
    });
    if (!confirmed) return;

    setSavingSettings(true);
    setSettingsMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/alerts/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alertRecipientEmail: recipientInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save recipient");
      setRecipientInput(data.alertRecipientEmail || "");
      setRecipientSource(data.source);
      setEnvDefault(data.envDefault || "");
      setSettingsMsg("Saved (บันทึกแล้ว)");
      await showSuccess("บันทึกการตั้งค่าอีเมลสำเร็จ");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError("บันทึกการตั้งค่าไม่สำเร็จ", msg);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleResetSettings() {
    const confirmed = await confirmAction({
      title: "รีเซ็ตอีเมลกลับเป็นค่าเริ่มต้น (.env)?",
      text: envDefault ? `ค่าเริ่มต้น: ${envDefault}` : undefined,
      confirmText: "ยืนยันรีเซ็ต",
      variant: "warning",
    });
    if (!confirmed) return;

    setSavingSettings(true);
    setSettingsMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/alerts/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetToEnv: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reset setting");
      setRecipientInput(data.alertRecipientEmail || "");
      setRecipientSource(data.source);
      setEnvDefault(data.envDefault || "");
      setSettingsMsg("Reset to .env default");
      await showSuccess("รีเซ็ตเป็นค่าเริ่มต้นสำเร็จ");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError("รีเซ็ตไม่สำเร็จ", msg);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleRunCheckNow() {
    const confirmed = await confirmAction({
      title: "ยืนยันการตรวจสอบวันหมดอายุและส่งแจ้งเตือน?",
      text: "ระบบจะสแกนรายการที่ใกล้หมดอายุใน 30 / 15 / 7 วัน",
      confirmText: "เริ่มตรวจสอบ",
      variant: "primary",
    });
    if (!confirmed) return;

    setRunning(true);
    setError(null);
    setRunSummary(null);
    try {
      const res = await fetch("/api/cron/check-expiry", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to run expiry check");
      setRunSummary(data.summary);
      await loadLogs();
      await showSuccess(
        "ตรวจสอบวันหมดอายุเสร็จสิ้น",
        `ส่งแจ้งเตือน ${data.summary?.alertsDispatched ?? 0} รายการ`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError("ตรวจสอบไม่สำเร็จ", msg);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Expiry Alerts
          </h1>
          <p className="text-sm text-slate-200 mt-0.5">
            Automated 30 / 15 / 7-day notices (แจ้งเตือนล่วงหน้าถึง IT และผู้ถือครอง)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadLogs}
            className="btn-secondary text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            disabled={running}
            onClick={handleRunCheckNow}
            className="btn-primary"
          >
            <Play className="h-4 w-4" />
            {running ? "Running..." : "Run Expiry Check"}
          </button>
        </div>
      </div>

      {/* Recipient Email Config */}
      <form onSubmit={handleSaveSettings} className="surface-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-indigo-300" />
            <h2 className="text-sm font-semibold text-white">
              Primary IT Recipient (ALERT_RECIPIENT_EMAIL)
            </h2>
          </div>
          <Badge variant={recipientSource === "database" ? "indigo" : "slate"}>
            {recipientSource === "database" ? "Database" : ".env Default"}
          </Badge>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            required
            value={recipientInput}
            onChange={(e) => setRecipientInput(e.target.value)}
            placeholder="saharat@bmsp.tech (comma-separated)"
            className="input-dark flex-1"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={savingSettings}
              className="btn-primary shrink-0"
            >
              <Save className="h-4 w-4" />
              {savingSettings ? "Saving..." : "Save"}
            </button>
            {recipientSource === "database" && (
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleResetSettings}
                title={`Reset to .env (${envDefault})`}
                className="btn-secondary text-xs shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
          <span>
            ระบบจะส่งแจ้งเตือนไปยังอีเมลนี้ร่วมกับอีเมลผู้ถือครองอุปกรณ์/ซอฟต์แวร์อัตโนมัติ
          </span>
          {settingsMsg && (
            <span className="font-semibold text-emerald-300">
              {settingsMsg}
            </span>
          )}
        </div>
      </form>

      {runSummary && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200 flex flex-wrap items-center gap-4">
          <span className="font-semibold flex items-center gap-1.5">
            <BellRing className="h-4 w-4 text-emerald-300" />
            Result:
          </span>
          <span>Scanned: {runSummary.scannedCandidates}</span>
          <span>Sent: {runSummary.alertsDispatched}</span>
          <span>Skipped (Duplicate): {runSummary.alertsSkippedDuplicate}</span>
          <span>Failed: {runSummary.alertsFailed}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="surface-card p-10 text-center text-sm text-slate-200">
          Loading...
        </div>
      ) : logs.length === 0 ? (
        <EmptyState
          title="No alert logs yet"
          description="Click 'Run Expiry Check' to scan for 30 / 15 / 7-day expirations."
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0d1322] border-b border-slate-800 text-xs font-medium text-slate-200">
                <tr>
                  <th className="px-4 py-3">Sent At</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Threshold</th>
                  <th className="px-4 py-3">Expiry Date</th>
                  <th className="px-4 py-3">Recipients &amp; Status</th>
                  <th className="px-4 py-3 text-right">Email</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {logsPagination.paginatedItems.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-800/35 transition-colors"
                  >
                    <td className="px-4 py-3 text-xs text-slate-200 whitespace-nowrap">
                      {formatThaiDateTime(log.sent_at)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          log.target_type === "HARDWARE_WARRANTY"
                            ? "indigo"
                            : "purple"
                        }
                      >
                        {log.target_type === "HARDWARE_WARRANTY"
                          ? "Hardware"
                          : "Software"}
                      </Badge>
                      <div className="font-medium text-slate-100 mt-1">
                        {log.target_name}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          log.threshold_days === 7
                            ? "rose"
                            : log.threshold_days === 15
                              ? "amber"
                              : "sky"
                        }
                      >
                        {log.threshold_days}d
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-100">
                      {formatThaiDate(log.expiry_date)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs text-slate-100 max-w-xs truncate">
                        {log.recipient_email}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <Badge
                          variant={log.status === "SENT" ? "emerald" : "rose"}
                        >
                          {log.status}
                        </Badge>
                        {log.is_mock && <Badge variant="amber">Mock</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setPreviewLog(log)}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Preview
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={logsPagination.page}
            pageSize={logsPagination.pageSize}
            totalItems={logsPagination.totalItems}
            totalPages={logsPagination.totalPages}
            onPageChange={logsPagination.setPage}
            onPageSizeChange={logsPagination.setPageSize}
          />
        </div>
      )}

      <EmailPreviewModal
        open={Boolean(previewLog)}
        onClose={() => setPreviewLog(null)}
        log={previewLog}
      />
    </div>
  );
}
