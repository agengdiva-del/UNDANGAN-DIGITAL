import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, ShieldAlert } from 'lucide-react';
import type { AuditLog, EventConfig, Guest } from '../types';
import { downloadCsv, formatDateTimeId, getActionLabel, getRsvpLabel } from '../utils/format';

interface DashboardViewProps {
  event: EventConfig;
  guests: Guest[];
  logs: AuditLog[];
  isAdmin: boolean;
  onUpdateCateringTarget: (target: number) => Promise<void>;
}

type LogFilter = 'semua' | 'check_in' | 'duplikat' | 'benefit' | 'walk_in';

export function DashboardView({
  event,
  guests,
  logs,
  isAdmin,
  onUpdateCateringTarget,
}: DashboardViewProps) {
  const [logFilter, setLogFilter] = useState<LogFilter>('semua');
  const [targetDraft, setTargetDraft] = useState(String(event.cateringTarget));

  const stats = useMemo(() => {
    const totalInvitations = guests.length;
    const checkedIn = guests.filter((g) => g.checkedIn).length;
    const notCheckedIn = totalInvitations - checkedIn;
    const duplicateRejected = logs.filter(
      (l) => l.action === 'duplicate_rejected' || l.action === 'not_found_rejected',
    ).length;
    const mealClaimedHeads = guests.reduce(
      (sum, g) => sum + (g.mealClaimed ? 1 + g.plusOneCount : 0),
      0,
    );
    const merchClaimed = guests.filter((g) => g.merchClaimed).length;
    const vipClaimed = guests.filter((g) => g.vipClaimed).length;
    const walkInCount = guests.filter((g) => g.isWalkIn).length;
    const confirmedHeads = guests.reduce(
      (sum, g) => sum + (g.rsvpStatus === 'hadir' ? 1 + g.plusOneCount : 0),
      0,
    );
    const portionDelta = event.cateringTarget - mealClaimedHeads;

    return {
      totalInvitations,
      checkedIn,
      notCheckedIn,
      duplicateRejected,
      mealClaimedHeads,
      merchClaimed,
      vipClaimed,
      walkInCount,
      confirmedHeads,
      portionDelta,
    };
  }, [guests, logs, event.cateringTarget]);

  const chartData = [
    { name: 'Undangan', jumlah: stats.totalInvitations, color: '#141715' },
    { name: 'Hadir', jumlah: stats.checkedIn, color: '#074133' },
    { name: 'Belum Hadir', jumlah: stats.notCheckedIn, color: '#6D736F' },
    { name: 'Nasi Kotak', jumlah: stats.mealClaimedHeads, color: '#9C7838' },
    { name: 'Bingkisan', jumlah: stats.merchClaimed, color: '#B45309' },
    { name: 'Duplikat', jumlah: stats.duplicateRejected, color: '#B91C1C' },
  ];

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (logFilter === 'check_in') return log.action === 'check_in';
      if (logFilter === 'duplikat') {
        return log.action === 'duplicate_rejected' || log.action === 'not_found_rejected';
      }
      if (logFilter === 'benefit') {
        return log.action === 'claim_meal' || log.action === 'claim_merch' || log.action === 'claim_vip';
      }
      if (logFilter === 'walk_in') return log.action === 'walk_in_created';
      return true;
    });
  }, [logs, logFilter]);

  const handleExportGuests = () => {
    downloadCsv(
      'daftar-tamu-tahlil-hajatan.csv',
      [
        'Kode',
        'Nama',
        'Keterangan',
        'Area',
        'Tempat',
        'Kuota Keluarga',
        'Jumlah Ikut',
        'Konfirmasi',
        'Sudah Hadir',
        'Waktu Hadir',
        'Petugas',
        'Voucher Makan',
        'Bingkisan',
        'Ruang Keluarga',
        'Datang Langsung',
      ],
      guests.map((g) => [
        g.code,
        g.name,
        g.organization,
        g.zone,
        g.tableNumber,
        g.plusOneQuota,
        g.plusOneCount,
        getRsvpLabel(g.rsvpStatus),
        g.checkedIn ? 'Ya' : 'Belum',
        g.checkedInAt,
        g.checkedInBy,
        g.mealClaimed ? 'Diklaim' : 'Belum',
        g.merchClaimed ? 'Diklaim' : 'Belum',
        g.vipClaimed ? 'Masuk' : 'Belum',
        g.isWalkIn ? 'Ya' : 'Tidak',
      ]),
    );
  };

  const handleExportLogs = () => {
    downloadCsv(
      'log-audit-undangan-digital.csv',
      ['Waktu', 'Kode', 'Nama Tamu', 'Aksi', 'Status', 'Zona', 'Petugas', 'Sumber', 'Keterangan'],
      logs.map((l) => [
        l.timestamp,
        l.guestCode,
        l.guestName,
        getActionLabel(l.action),
        l.result,
        l.zone,
        l.officerName,
        l.source === 'offline_sync' ? 'Antrean Offline' : 'Online',
        l.details,
      ]),
    );
  };

  const handleTargetSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(targetDraft);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100000) return;
    await onUpdateCateringTarget(Math.round(parsed));
  };

  return (
    <div className="space-y-8">
      {/* Header & Exports */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-ink">Dashboard & Log Audit</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Pantau kehadiran real-time, selisih porsi konsumsi, dan percobaan duplikat QR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportGuests}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg border border-line bg-surface text-xs font-semibold text-ink hover:bg-canvas transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Tamu CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportLogs}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-ink/90 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Audit CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-surface border border-line rounded-xl p-5">
          <p className="text-xs text-ink-muted">Total Undangan</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-ink mt-2">{stats.totalInvitations}</p>
          <p className="text-xs text-ink-muted mt-1 tabular-nums">{stats.walkInCount} tamu Walk-in</p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-5">
          <p className="text-xs text-ink-muted">Sudah Hadir</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-valid mt-2">{stats.checkedIn}</p>
          <p className="text-xs text-ink-muted mt-1 tabular-nums">
            {stats.totalInvitations > 0
              ? `${Math.round((stats.checkedIn / stats.totalInvitations) * 100)}% dari daftar`
              : '0%'}
          </p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-5">
          <p className="text-xs text-ink-muted">Belum Hadir</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-ink mt-2">{stats.notCheckedIn}</p>
          <p className="text-xs text-ink-muted mt-1 tabular-nums">{stats.confirmedHeads} kursi RSVP hadir</p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-5">
          <p className="text-xs text-ink-muted">Ditolak / Duplikat</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-danger mt-2">{stats.duplicateRejected}</p>
          <p className="text-xs text-ink-muted mt-1">Percobaan ulang QR</p>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-surface border border-line rounded-xl p-5">
          <p className="text-xs text-ink-muted">Selisih Porsi</p>
          <p
            className={`text-3xl font-semibold font-mono tabular-nums mt-2 ${
              stats.portionDelta < 0 ? 'text-danger' : 'text-ink'
            }`}
          >
            {stats.portionDelta >= 0 ? `+${stats.portionDelta}` : stats.portionDelta}
          </p>
          <p className="text-xs text-ink-muted mt-1 tabular-nums">
            {stats.mealClaimedHeads}/{event.cateringTarget} porsi terklaim
          </p>
        </div>
      </section>

      {/* Chart & Catering Target */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-surface border border-line rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-sm font-semibold text-ink">Ringkasan Kehadiran & Benefit</h2>
            <span className="text-xs text-ink-muted tabular-nums">Diperbarui langsung</span>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#52524E', fontSize: 12 }} axisLine={{ stroke: '#E5E5E0' }} />
                <YAxis allowDecimals={false} tick={{ fill: '#52524E', fontSize: 12 }} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E5E5E0',
                    boxShadow: 'none',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="jumlah" radius={[6, 6, 0, 0]} maxBarSize={48}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-surface border border-line rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink">Kontrol Porsi Nasi Kotak</h2>
            <p className="text-xs text-ink-muted mt-1 leading-relaxed">
              Selisih dihitung dari target porsi nasi kotak dikurangi voucher makan yang sudah diambil (termasuk keluarga yang ikut).
            </p>
            <dl className="mt-5 space-y-3 text-sm border-y border-line py-4">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Target Nasi Kotak</dt>
                <dd className="font-mono font-semibold tabular-nums text-ink">{event.cateringTarget} porsi</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Voucher Diambil</dt>
                <dd className="font-mono font-semibold tabular-nums text-ink">{stats.mealClaimedHeads} porsi</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Bingkisan / Berkat</dt>
                <dd className="font-mono font-semibold tabular-nums text-ink">{stats.merchClaimed} paket</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Ruang Keluarga</dt>
                <dd className="font-mono font-semibold tabular-nums text-ink">{stats.vipClaimed} tamu</dd>
              </div>
            </dl>
          </div>

          <form onSubmit={handleTargetSave} className="mt-5 space-y-2.5">
            <label htmlFor="catering-target" className="block text-xs font-medium text-ink">
              Ubah Target Porsi
            </label>
            <div className="flex gap-2">
              <input
                id="catering-target"
                type="number"
                min={0}
                max={100000}
                value={targetDraft}
                onChange={(e) => setTargetDraft(e.target.value)}
                disabled={!isAdmin}
                className="flex-1 min-h-[42px] rounded-lg border border-line bg-canvas px-3 py-1.5 text-sm font-mono tabular-nums text-ink disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={!isAdmin}
                className="min-h-[42px] px-4 py-1.5 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-ink/90 disabled:opacity-40 whitespace-nowrap"
              >
                Simpan
              </button>
            </div>
            {!isAdmin && (
              <p className="text-[11px] text-ink-muted">Hanya Admin yang dapat mengubah target porsi.</p>
            )}
          </form>
        </div>
      </section>

      {/* Audit Log */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">Log Audit Aktivitas</h2>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-canvas rounded-lg border border-line w-fit">
            {(
              [
                ['semua', 'Semua'],
                ['check_in', 'Check-In'],
                ['duplikat', 'Duplikat'],
                ['benefit', 'Benefit'],
                ['walk_in', 'Walk-in'],
              ] as [LogFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setLogFilter(key)}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  logFilter === key ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-surface border border-line rounded-2xl overflow-hidden">
          {filteredLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-ink-muted flex flex-col items-center gap-2">
              <ShieldAlert className="w-6 h-6 opacity-50" />
              <span>Belum ada catatan aktivitas pada filter ini.</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line bg-canvas/70 text-xs font-medium text-ink-muted">
                    <th className="py-3 px-4">Waktu</th>
                    <th className="py-3 px-4">Aksi & Status</th>
                    <th className="py-3 px-4">Tamu</th>
                    <th className="py-3 px-4">Petugas</th>
                    <th className="py-3 px-4">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-xs sm:text-sm">
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-canvas/40">
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-ink-muted whitespace-nowrap">
                        {formatDateTimeId(log.timestamp)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-semibold text-xs ${
                            log.result === 'valid'
                              ? 'text-valid'
                              : log.result === 'warning'
                                ? 'text-warning'
                                : log.result === 'rejected'
                                  ? 'text-danger'
                                  : 'text-ink'
                          }`}
                        >
                          {getActionLabel(log.action)}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-medium text-ink">{log.guestName}</span>
                        {log.guestCode && (
                          <span className="ml-1.5 font-mono text-xs text-ink-muted">{log.guestCode}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">
                        {log.officerName}
                        {log.source === 'offline_sync' && (
                          <span className="ml-1.5 text-warning font-medium">· Sync</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-ink-muted min-w-[220px]">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
