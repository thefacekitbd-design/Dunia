import React, { useRef, useState } from 'react';
import { Bell, Download, LogOut, RefreshCw, Trash2, Upload } from 'lucide-react';
import type { BangladeshCity, DuniaState, UserProfile } from '../types/dunia';
import { BANGLADESH_CITIES, formatBDT, todayStr } from '../lib/calculations';
import { DRIVE_LEDGER_FILENAME } from '../lib/driveSync';

interface SettingsViewProps {
  state: DuniaState;
  userEmail: string | null;
  driveFileId: string | null;
  lastSyncedAt: string | null;
  isSyncing: boolean;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onSyncNow: () => void;
  onReloadFromDrive: () => void;
  onRequestImportState: (imported: DuniaState) => void;
  onRequestLoadSample: () => void;
  onRequestResetDrive: () => void;
  onSignOut: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  userEmail,
  driveFileId,
  lastSyncedAt,
  isSyncing,
  onUpdateProfile,
  onSyncNow,
  onReloadFromDrive,
  onRequestImportState,
  onRequestLoadSample,
  onRequestResetDrive,
  onSignOut,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const handleDownloadBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dunia-backup-${todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as DuniaState;
        if (!parsed || typeof parsed !== 'object' || !parsed.profile || !Array.isArray(parsed.accounts)) {
          setImportError('Invalid Dunia JSON backup file.');
          return;
        }
        onRequestImportState(parsed);
      } catch {
        setImportError('Could not read JSON file. Please select a valid Dunia backup.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleEnableBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'granted') {
      onUpdateProfile({ browserNotificationsEnabled: !state.profile.browserNotificationsEnabled });
      return;
    }
    const perm = await Notification.requestPermission();
    onUpdateProfile({ browserNotificationsEnabled: perm === 'granted' });
  };

  const p = state.profile;

  return (
    <div className="space-y-6">
      {/* Google Drive Sync Card */}
      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ledger pb-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">Google Drive Sync</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Connected as <span className="font-medium text-ink">{userEmail || 'Google Account'}</span>
              <span className="mx-1.5">·</span>
              File: <span className="font-mono text-ink">{DRIVE_LEDGER_FILENAME}</span>
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {driveFileId ? `Last synced: ${lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString() : 'Ready'}` : 'Waiting for first sync'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isSyncing}
              className="flex items-center gap-1.5 rounded-md bg-ledger-green px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Syncing...' : 'Sync Now'}
            </button>
            <button
              type="button"
              onClick={onReloadFromDrive}
              disabled={isSyncing}
              className="rounded-md border border-ledger bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-ledger/40"
            >
              Reload from Drive
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center gap-1.5 rounded-md border border-ledger px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="flex items-center gap-1.5 rounded-md border border-ledger bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-ledger/40"
          >
            <Download className="h-3.5 w-3.5" /> Download JSON Backup
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-md border border-ledger bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-ledger/40"
          >
            <Upload className="h-3.5 w-3.5" /> Import JSON Backup
          </button>
          <input ref={fileRef} type="file" accept="application/json" onChange={handleFileChange} className="hidden" />
          <button
            type="button"
            onClick={onRequestLoadSample}
            className="rounded-md border border-ledger bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-ledger/40"
          >
            Load Sample Data
          </button>
          <button
            type="button"
            onClick={onRequestResetDrive}
            className="flex items-center gap-1.5 rounded-md border border-ledger-crimson/35 bg-ledger-crimson-soft px-3 py-1.5 text-xs font-medium text-ledger-crimson hover:opacity-90"
          >
            <Trash2 className="h-3.5 w-3.5" /> Reset &amp; Delete Drive File
          </button>
        </div>
        {importError && <p className="mt-2 text-xs text-ledger-crimson">{importError}</p>}
      </section>

      {/* Finance & Opportunity Assumptions */}
      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Finance &amp; Daily Assumptions (BDT)
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-ink-muted">Ledger Display Name</label>
            <input
              type="text"
              value={p.displayName}
              onChange={(e) => onUpdateProfile({ displayName: e.target.value })}
              className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">Monthly Income (৳)</label>
            <input
              type="number"
              min="0"
              value={p.monthlyIncome}
              onChange={(e) => onUpdateProfile({ monthlyIncome: Math.max(0, Number(e.target.value) || 0) })}
              className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Used for hourly rate: {formatBDT(p.monthlyIncome / Math.max(1, p.weeklyWorkHours * 4.33))}/hr
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">Weekly Work Hours</label>
            <input
              type="number"
              min="1"
              max="120"
              value={p.weeklyWorkHours}
              onChange={(e) => onUpdateProfile({ weeklyWorkHours: Math.max(1, Number(e.target.value) || 40) })}
              className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">Default Annual Return (%)</label>
            <input
              type="number"
              min="0"
              max="25"
              step="0.5"
              value={p.defaultReturnRate}
              onChange={(e) => onUpdateProfile({ defaultReturnRate: Math.max(0, Number(e.target.value) || 0) })}
              className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">Monthly No-Spend Target (days)</label>
            <input
              type="number"
              min="1"
              max="31"
              value={p.monthlyNoSpendTarget}
              onChange={(e) => onUpdateProfile({ monthlyNoSpendTarget: Math.max(1, Number(e.target.value) || 15) })}
              className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">Daily Discretionary Baseline (৳)</label>
            <input
              type="number"
              min="0"
              value={p.dailyDiscretionaryBaseline}
              onChange={(e) => onUpdateProfile({ dailyDiscretionaryBaseline: Math.max(0, Number(e.target.value) || 0) })}
              className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
          </div>
        </div>
      </section>

      {/* Islamic & Daily Targets */}
      <section className="rounded-lg border border-ledger bg-sheet p-5">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Prayer &amp; Daily Muhasabah Targets
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-ink-muted">City Preset</label>
            <select
              value={p.city}
              onChange={(e) => onUpdateProfile({ city: e.target.value as BangladeshCity })}
              className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 text-sm text-ink"
            >
              {Object.keys(BANGLADESH_CITIES).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">Visual Prayer Alert Lead (min)</label>
            <input
              type="number"
              min="0"
              max="60"
              value={p.prayerLeadMinutes}
              onChange={(e) => onUpdateProfile({ prayerLeadMinutes: Math.max(0, Number(e.target.value) || 0) })}
              className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">Daily Water Target (glasses)</label>
            <input
              type="number"
              min="1"
              max="20"
              value={p.dailyWaterTarget}
              onChange={(e) => onUpdateProfile({ dailyWaterTarget: Math.max(1, Number(e.target.value) || 8) })}
              className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">Daily Quran Target (min)</label>
            <input
              type="number"
              min="1"
              max="300"
              value={p.dailyQuranMinutesTarget}
              onChange={(e) => onUpdateProfile({ dailyQuranMinutesTarget: Math.max(1, Number(e.target.value) || 30) })}
              className="mt-1 w-full rounded-md border border-ledger bg-paper px-3 py-2 font-mono text-sm text-ink"
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-ledger pt-4">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Bell className="h-4 w-4 text-ledger-green" />
            <span>Optional silent browser notifications for due task reminders</span>
          </div>
          <button
            type="button"
            onClick={handleEnableBrowserNotifications}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
              p.browserNotificationsEnabled
                ? 'border-ledger-green bg-ledger-green-soft text-ledger-green'
                : 'border-ledger bg-paper text-ink hover:bg-ledger/40'
            }`}
          >
            {p.browserNotificationsEnabled ? 'Enabled' : 'Enable'}
          </button>
        </div>
      </section>
    </div>
  );
};
