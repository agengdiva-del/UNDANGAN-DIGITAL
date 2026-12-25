import { useMemo, useState } from 'react';
import { Database, Plus, QrCode, Search, Trash2, X } from 'lucide-react';
import type { AccessZone, Guest } from '../types';
import { getGuestAccessSummary, getRsvpLabel } from '../utils/format';

interface GuestListViewProps {
  guests: Guest[];
  isAdmin: boolean;
  canWriteCloud: boolean;
  cloudSeeded: boolean;
  onSeedCloudDemo: () => Promise<void>;
  seeding: boolean;
  onAddGuest: (payload: {
    name: string;
    organization: string;
    zone: AccessZone;
    plusOneQuota: number;
    tableNumber: string;
    isWalkIn: boolean;
  }) => Promise<void>;
  onDeleteGuest: (guest: Guest) => Promise<void>;
  onUpdateGuestZone: (guest: Guest, zone: AccessZone) => Promise<void>;
  onViewTicket: (guestId: string) => void;
  onSendToScanner: (code: string) => void;
}

type FilterKey = 'semua' | 'siap' | 'checked_in' | 'pending' | 'vip' | 'walk_in';

const FILTER_TABS: { key: FilterKey; label: string }[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'siap', label: 'Siap Hadir' },
  { key: 'checked_in', label: 'Sudah Hadir' },
  { key: 'pending', label: 'Belum Jawab' },
  { key: 'vip', label: 'Keluarga & Sesepuh' },
  { key: 'walk_in', label: 'Datang Langsung' },
];

export function GuestListView({
  guests,
  isAdmin,
  canWriteCloud,
  cloudSeeded,
  onSeedCloudDemo,
  seeding,
  onAddGuest,
  onDeleteGuest,
  onUpdateGuestZone,
  onViewTicket,
  onSendToScanner,
}: GuestListViewProps) {
  const [filter, setFilter] = useState<FilterKey>('semua');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [org, setOrg] = useState('');
  const [zone, setZone] = useState<AccessZone>('Reguler');
  const [quota, setQuota] = useState(1);
  const [tableNumber, setTableNumber] = useState('');
  const [isWalkIn, setIsWalkIn] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Guest | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (filter === 'siap' && (g.checkedIn || g.rsvpStatus !== 'hadir')) return false;
      if (filter === 'checked_in' && !g.checkedIn) return false;
      if (filter === 'pending' && g.rsvpStatus !== 'pending') return false;
      if (filter === 'vip' && g.zone === 'Reguler') return false;
      if (filter === 'walk_in' && !g.isWalkIn) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.code.toLowerCase().includes(q) ||
        g.organization.toLowerCase().includes(q) ||
        g.tableNumber.toLowerCase().includes(q)
      );
    });
  }, [guests, filter, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    await onAddGuest({
      name: name.trim(),
      organization: org.trim(),
      zone,
      plusOneQuota: quota,
      tableNumber: tableNumber.trim(),
      isWalkIn,
    });
    setName('');
    setOrg('');
    setZone('Reguler');
    setQuota(1);
    setTableNumber('');
    setIsWalkIn(false);
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-ink">Daftar Tamu & Kuota</h1>
          <p className="text-sm text-ink-muted mt-0.5 tabular-nums">
            {guests.length} undangan terdaftar ·{' '}
            {guests.reduce((sum, g) => sum + 1 + g.plusOneCount, 0)} total kursi (termasuk pendamping).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && canWriteCloud && !cloudSeeded && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void onSeedCloudDemo()}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-brass text-brass text-xs font-semibold hover:bg-brass/5 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <Database className="w-4 h-4 shrink-0" />
              <span>{seeding ? 'Memuat...' : 'Muat 12 Tamu Demo ke Cloud'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-ink/90 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Tambah Tamu</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-line pb-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-canvas rounded-lg border border-line w-fit">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                filter === tab.key ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, kode, meja..."
            className="w-full min-h-[42px] rounded-lg border border-line bg-surface pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-2 focus-visible:outline-ink"
          />
        </div>
      </div>

      {/* Guest Table */}
      <div className="bg-surface border border-line rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-ink">Tidak ada tamu yang sesuai filter.</p>
            <p className="text-xs text-ink-muted mt-1">Ubah kata kunci pencarian atau pilih filter lain.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-canvas/70 text-xs font-medium text-ink-muted">
                  <th className="py-3 px-4">Tamu & Instansi</th>
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-4">Zona</th>
                  <th className="py-3 px-4 text-right">+1</th>
                  <th className="py-3 px-4">RSVP</th>
                  <th className="py-3 px-4">Status & Benefit</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {filtered.map((guest) => {
                  const summary = getGuestAccessSummary(guest);
                  return (
                    <tr key={guest.id} className="hover:bg-canvas/40 transition-colors">
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <p className="font-semibold text-ink">
                          {guest.name}
                          {guest.isWalkIn && (
                            <span className="ml-2 text-xs font-medium text-warning">· Walk-in</span>
                          )}
                        </p>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {guest.organization || 'Tamu Undangan'}
                          {guest.tableNumber ? ` · Meja ${guest.tableNumber}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-medium text-ink tabular-nums whitespace-nowrap">
                        {guest.code}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          aria-label={`Ubah zona untuk ${guest.name}`}
                          value={guest.zone}
                          onChange={(e) => void onUpdateGuestZone(guest, e.target.value as AccessZone)}
                          className="min-h-[34px] rounded-md border border-line bg-surface px-2 py-1 text-xs font-medium text-ink"
                        >
                          <option value="Reguler">Tamu Umum</option>
                          <option value="VIP">Keluarga / Sesepuh</option>
                          <option value="Backstage">Panitia</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-ink whitespace-nowrap">
                        {guest.plusOneCount}/{guest.plusOneQuota}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-ink-muted whitespace-nowrap">
                        {getRsvpLabel(guest.rsvpStatus)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            summary.tone === 'valid'
                              ? 'text-valid'
                              : summary.tone === 'warning'
                                ? 'text-warning'
                                : summary.tone === 'danger'
                                  ? 'text-danger'
                                  : 'text-ink-muted'
                          }`}
                        >
                          {summary.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onViewTicket(guest.id)}
                            className="min-h-[36px] px-2.5 py-1 rounded-md border border-line text-xs font-medium text-ink hover:bg-canvas transition-colors"
                          >
                            Tiket
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendToScanner(guest.code)}
                            title="Pindai kode ini"
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md border border-line text-ink hover:bg-canvas transition-colors"
                            aria-label={`Pindai ${guest.name}`}
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(guest)}
                              title="Hapus tamu"
                              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md border border-line text-danger hover:bg-red-50 transition-colors"
                              aria-label={`Hapus ${guest.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Guest Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg bg-surface rounded-t-3xl sm:rounded-2xl border border-line p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink">Tambah Tamu Baru</h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-canvas text-ink-muted"
                aria-label="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="add-name" className="block text-xs font-medium text-ink mb-1.5">
                  Nama Lengkap *
                </label>
                <input
                  id="add-name"
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-line bg-canvas px-3.5 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="add-org" className="block text-xs font-medium text-ink mb-1.5">
                  Instansi / Perusahaan
                </label>
                <input
                  id="add-org"
                  type="text"
                  maxLength={120}
                  value={org}
                  onChange={(e) => setOrg(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-line bg-canvas px-3.5 py-2 text-sm text-ink"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="add-zone" className="block text-xs font-medium text-ink mb-1.5">
                    Zona
                  </label>
                  <select
                    id="add-zone"
                    value={zone}
                    onChange={(e) => setZone(e.target.value as AccessZone)}
                    className="w-full min-h-[44px] rounded-lg border border-line bg-canvas px-2.5 py-2 text-sm text-ink"
                  >
                    <option value="Reguler">Reguler</option>
                    <option value="VIP">VIP</option>
                    <option value="Backstage">Backstage</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="add-quota" className="block text-xs font-medium text-ink mb-1.5">
                    Kuota +1
                  </label>
                  <select
                    id="add-quota"
                    value={quota}
                    onChange={(e) => setQuota(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-lg border border-line bg-canvas px-2.5 py-2 text-sm text-ink"
                  >
                    {[0, 1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="add-table" className="block text-xs font-medium text-ink mb-1.5">
                    Meja
                  </label>
                  <input
                    id="add-table"
                    type="text"
                    maxLength={24}
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="C-12"
                    className="w-full min-h-[44px] rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={isWalkIn}
                  onChange={(e) => setIsWalkIn(e.target.checked)}
                  className="w-4 h-4 accent-ink"
                />
                <span>Tandai sebagai tamu Walk-in</span>
              </label>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="flex-1 min-h-[46px] rounded-lg border border-line text-sm font-medium text-ink hover:bg-canvas"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-lg bg-ink text-white text-sm font-semibold hover:bg-ink/90"
                >
                  Simpan Tamu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-surface rounded-2xl border border-line p-6 space-y-4">
            <h2 className="text-base font-semibold text-ink">Hapus {confirmDelete.name}?</h2>
            <p className="text-sm text-ink-muted">
              Kode tiket <span className="font-mono text-ink">{confirmDelete.code}</span> akan dihapus dari daftar tamu.
            </p>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="flex-1 min-h-[44px] rounded-lg border border-line text-sm font-medium text-ink"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirmDelete;
                  setConfirmDelete(null);
                  void onDeleteGuest(target);
                }}
                className="flex-1 min-h-[44px] rounded-lg bg-danger text-white text-sm font-semibold hover:bg-red-800"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
