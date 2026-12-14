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
  Settings,
} from "lucide-react";
import type { AlertLogRecord } from "@/types/itam";
import { formatThaiDate, formatThaiDateTime } from "@/lib/utils";
import { getCached, setCached } from "@/lib/client-cache";
import { confirmAction, showError, showSuccess } from "@/lib/swal";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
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
  const cachedLogs = getCached<AlertLogRecord[]>("/api/alerts");
  const [logs, setLogs] = useState<AlertLogRecord[]>(() => cachedLogs ?? []);
  const [loading, setLoading] = useState(() => !cachedLogs);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runSummary, setRunSummary] = useState<CronSummary | null>(null);
  const [previewLog, setPreviewLog] = useState<AlertLogRecord | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [recipientInput, setRecipientInput] = useState("");
  const [recipientSource, setRecipientSource] = useState<"database" | "env">(
    "env"
  );
  const [envDefault, setEnvDefault] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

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
    if (!getCached<AlertLogRecord[]>("/api/alerts")) {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch("/api/alerts");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load alerts");
      const list = data.logs || [];
      setLogs(list);
      setCached("/api/alerts", list);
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
      title: "Save alert recipient email settings?",
      text: recipientInput,
      confirmText: "Save Settings",
      variant: "primary",
    });
    if (!confirmed) return;

    setSavingSettings(true);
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
      setSettingsOpen(false);
      await showSuccess("Alert email settings saved");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError("Failed to Save Settings", msg);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleResetSettings() {
    const confirmed = await confirmAction({
      title: "Reset recipient email to .env default?",
      text: envDefault ? `Default: ${envDefault}` : undefined,
      confirmText: "Confirm Reset",
      variant: "warning",
    });
    if (!confirmed) return;

    setSavingSettings(true);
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
      setSettingsOpen(false);
      await showSuccess("Reset to default successfully");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError("Reset Failed", msg);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleRunCheckNow() {
    const confirmed = await confirmAction({
      title: "Run expiry check and dispatch alerts?",
      text: "The system will scan items expiring in 30 / 15 / 7 days.",
      confirmText: "Run Check",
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
        "Expiry check completed",
        `Dispatched ${data.summary?.alertsDispatched ?? 0} alert(s)`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      await showError("Expiry Check Failed", msg);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="page-shell">
      <div className="page-header">
        <div>
          <h1 className="page-title">Expiry Alerts</h1>
          <p className="page-subtitle">
            Automated 30 / 15 / 7-day expiry notices for IT and asset holders
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="btn-secondary text-xs"
            title={
              recipientInput
                ? `Primary IT Recipient: ${recipientInput}`
                : "Configure alert recipient email"
            }
          >
            <Settings className="h-3.5 w-3.5" />
            Alert Settings
          </button>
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

      {runSummary && (
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/80 backdrop-blur-sm px-4 py-3 text-xs text-emerald-900 flex flex-wrap items-center gap-4 tabular-nums">
          <span className="font-semibold flex items-center gap-1.5">
            <BellRing className="h-4 w-4 text-emerald-600" />
            Result:
          </span>
          <span>Scanned: {runSummary.scannedCandidates}</span>
          <span>Sent: {runSummary.alertsDispatched}</span>
          <span>Skipped (Duplicate): {runSummary.alertsSkippedDuplicate}</span>
          <span>Failed: {runSummary.alertsFailed}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200/90 bg-rose-50/85 backdrop-blur-sm px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="surface-card p-10 text-center text-sm text-slate-600">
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
              <thead className="bg-white/50 border-b border-slate-200/60 text-xs font-semibold text-slate-700">
                <tr>
                  <th className="px-4 py-3">Sent At</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Threshold</th>
                  <th className="px-4 py-3">Expiry Date</th>
                  <th className="px-4 py-3">Recipients &amp; Status</th>
                  <th className="px-4 py-3 text-right">Email</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50">
                {logsPagination.paginatedItems.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-white/70 transition-colors"
                  >
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatThaiDateTime(log.sent_at)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          log.target_type === "HARDWARE_WARRANTY"
                            ? "sky"
                            : log.target_type === "OFFICE_ASSET_WARRANTY"
                              ? "emerald"
                              : "indigo"
                        }
                      >
                        {log.target_type === "HARDWARE_WARRANTY"
                          ? "Hardware"
                          : log.target_type === "OFFICE_ASSET_WARRANTY"
                            ? "Office Asset"
                            : "Software"}
                      </Badge>
                      <div className="font-medium text-slate-900 mt-1">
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
                        className="tabular-nums"
                      >
                        {log.threshold_days}d
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 tabular-nums">
                      {formatThaiDate(log.expiry_date)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs text-slate-700 max-w-xs truncate">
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

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Alert Recipient Settings"
        subtitle="Configure primary IT email address(es) for automated expiry notifications"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 text-xs">
            <span className="text-slate-600 font-medium">Current Source</span>
            <Badge variant={recipientSource === "database" ? "sky" : "slate"}>
              {recipientSource === "database"
                ? "Custom (Database)"
                : ".env Default"}
            </Badge>
          </div>

          <div>
            <label
              htmlFor="alertRecipientEmail"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Primary IT Recipient Email(s) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="alertRecipientEmail"
                type="text"
                required
                value={recipientInput}
                onChange={(e) => setRecipientInput(e.target.value)}
                placeholder="it@bmsp.tech, admin@bmsp.tech"
                className="input-dark pl-9"
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Use commas to separate multiple email addresses. Alerts are sent here automatically along with the assigned asset or license holders.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200/80">
            <div>
              {recipientSource === "database" && (
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={handleResetSettings}
                  title={`Reset to .env (${envDefault})`}
                  className="btn-secondary text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset to Default
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSettings}
                className="btn-primary"
              >
                <Save className="h-4 w-4" />
                {savingSettings ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <EmailPreviewModal
        open={Boolean(previewLog)}
        onClose={() => setPreviewLog(null)}
        log={previewLog}
      />
    </div>
  );
}
