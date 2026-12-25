import { useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertOctagon,
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Gift,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
  UtensilsCrossed,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { parseQrPayload } from '../lib/qrPayload';
import type { AccessZone, BenefitKey, Guest, OfflineActionItem, ScanOutcome } from '../types';
import { formatTimeId, getGuestAccessSummary } from '../utils/format';

interface ScannerViewProps {
  guests: Guest[];
  officerName: string;
  onOfficerNameChange: (name: string) => void;
  canWriteCloud: boolean;
  isOffline: boolean;
  simulateOffline: boolean;
  onToggleSimulateOffline: () => void;
  offlineQueue: OfflineActionItem[];
  onSyncQueue: () => Promise<void>;
  syncingQueue: boolean;
  initialQueryCode: string;
  onClearInitialQuery: () => void;
  onScanCode: (code: string) => Promise<ScanOutcome>;
  onClaimBenefit: (guest: Guest, benefit: BenefitKey) => Promise<void>;
  onCreateWalkIn: (payload: {
    name: string;
    organization: string;
    zone: AccessZone;
    plusOneQuota: number;
    tableNumber: string;
  }) => Promise<Guest | null>;
}

const SCANNER_REGION_ID = 'undangan-qr-camera-region';

export function ScannerView({
  guests,
  officerName,
  onOfficerNameChange,
  canWriteCloud,
  isOffline,
  simulateOffline,
  onToggleSimulateOffline,
  offlineQueue,
  onSyncQueue,
  syncingQueue,
  initialQueryCode,
  onClearInitialQuery,
  onScanCode,
  onClaimBenefit,
  onCreateWalkIn,
}: ScannerViewProps) {
  const [manualInput, setManualInput] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [claimingBenefit, setClaimingBenefit] = useState<BenefitKey | null>(null);
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInOrg, setWalkInOrg] = useState('');
  const [walkInZone, setWalkInZone] = useState<AccessZone>('Reguler');
  const [walkInQuota, setWalkInQuota] = useState(0);
  const [walkInTable, setWalkInTable] = useState('');
  const [walkInError, setWalkInError] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });

  // Live reference to the scanned guest so benefit toggles reflect immediately
  const activeGuest = useMemo(() => {
    if (!outcome?.guest) return null;
    return guests.find((g) => g.id === outcome.guest?.id) || outcome.guest;
  }, [outcome, guests]);

  const matchingGuests = useMemo(() => {
    const q = manualInput.trim().toLowerCase();
    if (!q) return [];
    return guests
      .filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          g.code.toLowerCase().includes(q) ||
          g.organization.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [guests, manualInput]);

  useEffect(() => {
    if (initialQueryCode) {
      setManualInput(initialQueryCode);
      onClearInitialQuery();
    }
  }, [initialQueryCode, onClearInitialQuery]);

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // Ignore scanner stop errors on unmount
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const executeScan = async (rawValue: string) => {
    const code = parseQrPayload(rawValue);
    if (!code) return;
    setBusy(true);
    try {
      const result = await onScanCode(code);
      setOutcome(result);
    } finally {
      setBusy(false);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Perangkat ini tidak mendukung akses kamera. Gunakan kolom pencarian manual di bawah.');
      return;
    }
    try {
      const instance = new Html5Qrcode(SCANNER_REGION_ID);
      scannerRef.current = instance;
      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const parsed = parseQrPayload(decodedText);
          const now = Date.now();
          if (parsed === lastScanRef.current.code && now - lastScanRef.current.at < 2500) {
            return;
          }
          lastScanRef.current = { code: parsed, at: now };
          void executeScan(parsed);
        },
        () => {
          // Ignore per-frame decode misses
        },
      );
      setCameraActive(true);
    } catch {
      setCameraError(
        'Izin kamera ditolak atau kamera tidak ditemukan. Gunakan pencarian manual berdasarkan nama atau kode tamu.',
      );
      await stopCamera();
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    await executeScan(manualInput);
  };

  const handleBenefitClick = async (benefit: BenefitKey) => {
    if (!activeGuest || !activeGuest.checkedIn) return;
    setClaimingBenefit(benefit);
    try {
      await onClaimBenefit(activeGuest, benefit);
    } finally {
      setClaimingBenefit(null);
    }
  };

  const handleWalkInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWalkInError(null);
    if (walkInName.trim().length < 2) {
      setWalkInError('Masukkan nama lengkap tamu (minimal 2 karakter).');
      return;
    }
    const created = await onCreateWalkIn({
      name: walkInName.trim(),
      organization: walkInOrg.trim(),
      zone: walkInZone,
      plusOneQuota: walkInQuota,
      tableNumber: walkInTable.trim(),
    });
    if (created) {
      setOutcome({
        status: 'valid',
        headline: 'TAMU WALK-IN TERDAFTAR & CHECK-IN',
        message: `${created.name} dicatat sebagai tamu Walk-in (${created.code}) dan otomatis masuk log audit.`,
        guest: created,
        scannedCode: created.code,
        timestamp: created.checkedInAt || new Date().toISOString(),
        queuedOffline: isOffline,
      });
      setWalkInName('');
      setWalkInOrg('');
      setWalkInTable('');
      setWalkInQuota(0);
      setShowWalkIn(false);
    }
  };

  const hasVipAccess = activeGuest ? activeGuest.zone === 'VIP' || activeGuest.zone === 'Backstage' : false;
  const guestSummary = activeGuest ? getGuestAccessSummary(activeGuest) : null;

  return (
    <div className="space-y-6">
      {/* Toolbar: Officer Identity, Offline Mode & Walk-in */}
      <section className="bg-surface border border-line rounded-2xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-ink">Pemindai QR &amp; Voucher Makan</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            {canWriteCloud
              ? 'Pencatatan kehadiran dan jatah makanan terhubung langsung ke server.'
              : 'Mode uji coba lokal — masuk sebagai Panitia untuk sinkronisasi online.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="officer-name" className="text-xs font-medium text-ink-muted whitespace-nowrap">
              Petugas:
            </label>
            <input
              id="officer-name"
              type="text"
              maxLength={60}
              value={officerName}
              onChange={(e) => onOfficerNameChange(e.target.value)}
              className="w-36 min-h-[40px] rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink focus-visible:outline-2 focus-visible:outline-ink"
            />
          </div>

          <button
            type="button"
            onClick={onToggleSimulateOffline}
            className={`inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
              isOffline
                ? 'border-warning bg-amber-50 text-warning'
                : 'border-line bg-surface text-ink hover:bg-canvas'
            }`}
          >
            {isOffline ? <WifiOff className="w-4 h-4 shrink-0" /> : <Wifi className="w-4 h-4 shrink-0 text-valid" />}
            <span>{simulateOffline ? 'Offline (Simulasi)' : isOffline ? 'Offline' : 'Online'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowWalkIn(true)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-ink/90 transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>Tamu Walk-in</span>
          </button>
        </div>
      </section>

      {/* Pending Offline Queue Banner */}
      {offlineQueue.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-amber-950">
            <AlertTriangle className="w-4 h-4 text-warning shrink-0" />
            <span className="text-sm font-medium tabular-nums">
              {offlineQueue.length} aksi tersimpan di antrean offline.
              {isOffline ? ' Menunggu koneksi kembali.' : ' Siap disinkronkan ke server.'}
            </span>
          </div>
          {!isOffline && (
            <button
              type="button"
              disabled={syncingQueue}
              onClick={onSyncQueue}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-1.5 rounded-lg bg-warning text-white text-xs font-semibold hover:bg-amber-800 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingQueue ? 'animate-spin' : ''}`} />
              <span>{syncingQueue ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}</span>
            </button>
          )}
        </div>
      )}

      {/* Main Split: Scanner Controls & Validation Output */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Camera + Manual Search */}
        <section className="lg:col-span-5 bg-surface border border-line rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Kamera QR Code</h2>
              {cameraActive ? (
                <button
                  type="button"
                  onClick={() => void stopCamera()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-danger text-danger text-xs font-semibold hover:bg-red-50 transition-colors"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  <span>Hentikan</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-ink/90 transition-colors"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Aktifkan Kamera</span>
                </button>
              )}
            </div>

            <div className="relative overflow-hidden rounded-xl border border-line bg-[#141413] min-h-[220px] flex items-center justify-center">
              <div id={SCANNER_REGION_ID} className="w-full" />
              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white/80">
                  <Camera className="w-8 h-8 mb-2 opacity-70" />
                  <p className="text-xs leading-relaxed max-w-[240px]">
                    Tekan Aktifkan Kamera untuk memindai QR Code tamu secara langsung.
                  </p>
                </div>
              )}
            </div>

            {cameraError && (
              <p className="text-xs text-danger font-medium leading-relaxed" role="alert">
                {cameraError}
              </p>
            )}
          </div>

          <div className="border-t border-line pt-5 space-y-3">
            <h2 className="text-sm font-semibold text-ink">Pencarian / Input Manual</h2>
            <form onSubmit={handleManualSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Nama atau kode (mis. UND-8K2M)"
                  className="w-full min-h-[46px] rounded-lg border border-line bg-canvas pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-2 focus-visible:outline-ink"
                />
              </div>
              <button
                type="submit"
                disabled={busy || !manualInput.trim()}
                className="min-h-[46px] px-4 py-2 rounded-lg bg-ink text-white text-sm font-semibold hover:bg-ink/90 transition-colors whitespace-nowrap disabled:opacity-50"
              >
                Periksa
              </button>
            </form>

            {matchingGuests.length > 0 && (
              <ul className="divide-y divide-line border border-line rounded-xl overflow-hidden bg-surface">
                {matchingGuests.map((guest) => (
                  <li key={guest.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setManualInput(guest.code);
                        void executeScan(guest.code);
                      }}
                      className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-canvas transition-colors"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="text-sm font-semibold text-ink truncate">{guest.name}</p>
                        <p className="text-xs text-ink-muted truncate">
                          {guest.code} <span aria-hidden="true">·</span> {guest.zone}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          guest.checkedIn ? 'text-warning' : 'text-valid'
                        }`}
                      >
                        {guest.checkedIn ? 'Sudah Scan' : 'Valid'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="pt-2">
              <p className="text-xs text-ink-muted mb-2">Uji cepat skenario validasi:</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void executeScan('UND-8K2M')}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-line bg-canvas text-xs font-medium text-ink hover:bg-surface transition-colors"
                >
                  Valid (UND-8K2M)
                </button>
                <button
                  type="button"
                  onClick={() => void executeScan('UND-4P9X')}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-xs font-semibold text-danger hover:bg-red-100 transition-colors"
                >
                  Duplikat (UND-4P9X)
                </button>
                <button
                  type="button"
                  onClick={() => void executeScan('UND-7T3Q')}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-xs font-semibold text-warning hover:bg-amber-100 transition-colors"
                >
                  Sebagian (UND-7T3Q)
                </button>
                <button
                  type="button"
                  onClick={() => void executeScan('FAKE-9999')}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-line bg-canvas text-xs font-medium text-ink-muted hover:bg-surface transition-colors"
                >
                  Kode Palsu
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Right: High-Contrast Result & Single-Use Benefit Claims */}
        <section className="lg:col-span-7 space-y-5">
          {!outcome ? (
            <div className="bg-surface border border-line rounded-2xl p-8 sm:p-12 text-center">
              <Search className="w-10 h-10 text-ink-subtle mx-auto mb-3 opacity-60" />
              <h2 className="text-lg font-semibold text-ink">Siap Memvalidasi Tiket</h2>
              <p className="text-sm text-ink-muted mt-1 max-w-md mx-auto leading-relaxed">
                Arahkan kamera ke QR Code tamu atau masukkan kode secara manual. Status valid (hijau), klaim sebagian
                (kuning), atau duplikat (merah) akan tampil dengan kontras tinggi di sini.
              </p>
            </div>
          ) : (
            <div
              role="status"
              aria-live="assertive"
              className={`rounded-2xl border-2 p-6 sm:p-8 ${
                outcome.status === 'valid'
                  ? 'bg-emerald-50 border-valid text-emerald-950'
                  : outcome.status === 'warning'
                    ? 'bg-amber-50 border-warning text-amber-950'
                    : 'bg-red-50 border-danger text-red-950'
              }`}
            >
              <div className="flex items-start gap-4">
                {outcome.status === 'valid' ? (
                  <CheckCircle2 className="w-9 h-9 text-valid shrink-0 mt-0.5" />
                ) : outcome.status === 'warning' ? (
                  <AlertTriangle className="w-9 h-9 text-warning shrink-0 mt-0.5" />
                ) : (
                  <AlertOctagon className="w-9 h-9 text-danger shrink-0 mt-0.5" />
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-mono uppercase tracking-wider font-semibold tabular-nums">
                    {outcome.scannedCode} <span aria-hidden="true">·</span> {formatTimeId(outcome.timestamp)}
                    {outcome.queuedOffline ? ' · ANTREAN OFFLINE' : ''}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-bold mt-1 leading-tight">{outcome.headline}</h2>
                  <p className="text-sm mt-2 leading-relaxed">{outcome.message}</p>

                  {outcome.status === 'duplicate' && outcome.previousScanAt && (
                    <div className="mt-4 rounded-xl bg-white/85 border border-red-200 px-4 py-3 text-sm text-red-950">
                      <p className="font-semibold">Riwayat Scan Pertama:</p>
                      <p className="mt-0.5 tabular-nums font-mono text-xs sm:text-sm">
                        Pukul {formatTimeId(outcome.previousScanAt)} · Petugas: {outcome.previousOfficer || 'Panitia'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Guest Details & Benefit Controls */}
          {activeGuest && (
            <div className="bg-surface border border-line rounded-2xl p-6 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-5 border-b border-line">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span className="font-mono font-semibold text-ink">{activeGuest.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-ink">{activeGuest.zone}</span>
                    {activeGuest.tableNumber && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Meja {activeGuest.tableNumber}</span>
                      </>
                    )}
                    {activeGuest.isWalkIn && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-warning font-semibold">Walk-in</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-2xl font-semibold text-ink mt-1">{activeGuest.name}</h3>
                  <p className="text-sm text-ink-muted">
                    {activeGuest.organization || 'Tamu Undangan'} <span aria-hidden="true">·</span> Pendamping:{' '}
                    <span className="tabular-nums font-medium text-ink">
                      {activeGuest.plusOneCount}/{activeGuest.plusOneQuota}
                    </span>
                  </p>
                </div>
                {guestSummary && (
                  <p
                    className={`text-sm font-semibold shrink-0 ${
                      guestSummary.tone === 'valid'
                        ? 'text-valid'
                        : guestSummary.tone === 'warning'
                          ? 'text-warning'
                          : 'text-danger'
                    }`}
                  >
                    {guestSummary.label}
                  </p>
                )}
              </div>

              <div>
                <h4 className="text-base font-semibold text-ink mb-3">
                  Ambil Jatah Makanan &amp; Bingkisan (Sekali Ambil)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Voucher Makanan */}
                  <button
                    type="button"
                    disabled={!activeGuest.checkedIn || activeGuest.mealClaimed || claimingBenefit !== null}
                    onClick={() => void handleBenefitClick('meal')}
                    className={`min-h-[108px] p-4 rounded-xl border-2 text-left flex flex-col justify-between transition-colors ${
                      activeGuest.mealClaimed
                        ? 'border-amber-300 bg-amber-50 text-amber-950 cursor-default'
                        : activeGuest.checkedIn
                          ? 'border-emerald-700/60 bg-surface hover:border-emerald-deep text-ink'
                          : 'border-line bg-canvas text-ink-subtle cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <UtensilsCrossed className="w-5 h-5" />
                      {activeGuest.mealClaimed ? (
                        <CheckCircle2 className="w-5 h-5 text-warning" />
                      ) : (
                        <Plus className="w-5 h-5 opacity-60" />
                      )}
                    </div>
                    <div className="mt-3">
                      <p className="text-sm font-bold tabular-nums">
                        Voucher Makan ({1 + activeGuest.plusOneCount} porsi)
                      </p>
                      <p className="text-xs mt-0.5 tabular-nums">
                        {activeGuest.mealClaimed
                          ? `Diambil ${formatTimeId(activeGuest.mealClaimedAt)}`
                          : claimingBenefit === 'meal'
                            ? 'Menyimpan...'
                            : 'Tandai Sudah Ambil'}
                      </p>
                    </div>
                  </button>

                  {/* Bingkisan / Berkat */}
                  <button
                    type="button"
                    disabled={!activeGuest.checkedIn || activeGuest.merchClaimed || claimingBenefit !== null}
                    onClick={() => void handleBenefitClick('merch')}
                    className={`min-h-[108px] p-4 rounded-xl border-2 text-left flex flex-col justify-between transition-colors ${
                      activeGuest.merchClaimed
                        ? 'border-amber-300 bg-amber-50 text-amber-950 cursor-default'
                        : activeGuest.checkedIn
                          ? 'border-line bg-surface hover:border-ink text-ink'
                          : 'border-line bg-canvas text-ink-subtle cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <Gift className="w-5 h-5" />
                      {activeGuest.merchClaimed ? (
                        <CheckCircle2 className="w-5 h-5 text-warning" />
                      ) : (
                        <Plus className="w-5 h-5 opacity-60" />
                      )}
                    </div>
                    <div className="mt-3">
                      <p className="text-sm font-bold">Bingkisan / Berkat</p>
                      <p className="text-xs mt-0.5 tabular-nums">
                        {activeGuest.merchClaimed
                          ? `Diambil ${formatTimeId(activeGuest.merchClaimedAt)}`
                          : claimingBenefit === 'merch'
                            ? 'Menyimpan...'
                            : 'Tandai Sudah Ambil'}
                      </p>
                    </div>
                  </button>

                  {/* Ruang Keluarga / Sesepuh */}
                  <button
                    type="button"
                    disabled={
                      !hasVipAccess || !activeGuest.checkedIn || activeGuest.vipClaimed || claimingBenefit !== null
                    }
                    onClick={() => void handleBenefitClick('vip')}
                    className={`min-h-[108px] p-4 rounded-xl border-2 text-left flex flex-col justify-between transition-colors ${
                      !hasVipAccess
                        ? 'border-line bg-canvas text-ink-subtle cursor-not-allowed opacity-70'
                        : activeGuest.vipClaimed
                          ? 'border-amber-300 bg-amber-50 text-amber-950 cursor-default'
                          : activeGuest.checkedIn
                            ? 'border-line bg-surface hover:border-brass text-ink'
                            : 'border-line bg-canvas text-ink-subtle cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <Sparkles className="w-5 h-5" />
                      {activeGuest.vipClaimed ? (
                        <CheckCircle2 className="w-5 h-5 text-warning" />
                      ) : hasVipAccess ? (
                        <Plus className="w-5 h-5 opacity-60" />
                      ) : (
                        <X className="w-5 h-5 opacity-50" />
                      )}
                    </div>
                    <div className="mt-3">
                      <p className="text-sm font-bold">Ruang Keluarga</p>
                      <p className="text-xs mt-0.5 tabular-nums">
                        {!hasVipAccess
                          ? 'Area Tamu Umum'
                          : activeGuest.vipClaimed
                            ? `Masuk ${formatTimeId(activeGuest.vipClaimedAt)}`
                            : claimingBenefit === 'vip'
                              ? 'Menyimpan...'
                              : 'Tandai Masuk'}
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Walk-in Emergency Modal / Sheet */}
      {showWalkIn && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="walkin-title"
        >
          <div className="w-full sm:max-w-lg bg-surface rounded-t-3xl sm:rounded-2xl border border-line p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 id="walkin-title" className="text-lg font-semibold text-ink">
                  Registrasi Tamu Walk-in
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Tamu otomatis diberi label Walk-in, berstatus Checked-In, dan masuk log audit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWalkIn(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-canvas text-ink-muted"
                aria-label="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleWalkInSubmit} className="space-y-4">
              <div>
                <label htmlFor="walkin-name" className="block text-xs font-medium text-ink mb-1.5">
                  Nama Lengkap *
                </label>
                <input
                  id="walkin-name"
                  type="text"
                  required
                  maxLength={120}
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Nama tamu darurat"
                  className="w-full min-h-[44px] rounded-lg border border-line bg-canvas px-3.5 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink"
                />
              </div>
              <div>
                <label htmlFor="walkin-org" className="block text-xs font-medium text-ink mb-1.5">
                  Instansi / Keterangan
                </label>
                <input
                  id="walkin-org"
                  type="text"
                  maxLength={120}
                  value={walkInOrg}
                  onChange={(e) => setWalkInOrg(e.target.value)}
                  placeholder="Misalnya: Rekanan direksi"
                  className="w-full min-h-[44px] rounded-lg border border-line bg-canvas px-3.5 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="walkin-zone" className="block text-xs font-medium text-ink mb-1.5">
                    Zona
                  </label>
                  <select
                    id="walkin-zone"
                    value={walkInZone}
                    onChange={(e) => setWalkInZone(e.target.value as AccessZone)}
                    className="w-full min-h-[44px] rounded-lg border border-line bg-canvas px-2.5 py-2 text-sm text-ink"
                  >
                    <option value="Reguler">Reguler</option>
                    <option value="VIP">VIP</option>
                    <option value="Backstage">Backstage</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="walkin-quota" className="block text-xs font-medium text-ink mb-1.5">
                    Pendamping
                  </label>
                  <select
                    id="walkin-quota"
                    value={walkInQuota}
                    onChange={(e) => setWalkInQuota(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-lg border border-line bg-canvas px-2.5 py-2 text-sm text-ink"
                  >
                    {[0, 1, 2, 3].map((n) => (
                      <option key={n} value={n}>
                        +{n}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="walkin-table" className="block text-xs font-medium text-ink mb-1.5">
                    Meja
                  </label>
                  <input
                    id="walkin-table"
                    type="text"
                    maxLength={24}
                    value={walkInTable}
                    onChange={(e) => setWalkInTable(e.target.value)}
                    placeholder="D-12"
                    className="w-full min-h-[44px] rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
                  />
                </div>
              </div>

              {walkInError && <p className="text-xs font-medium text-danger">{walkInError}</p>}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWalkIn(false)}
                  className="flex-1 min-h-[46px] rounded-lg border border-line text-sm font-medium text-ink hover:bg-canvas transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-lg bg-ink text-white text-sm font-semibold hover:bg-ink/90 transition-colors"
                >
                  Daftarkan & Check-In
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
