import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  MapPin,
  ShieldCheck,
  Sparkles,
  Ticket,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { EVENT_SCHEDULE } from '../data/seedData';
import { encodeQrPayload } from '../lib/qrPayload';
import type { EventConfig, Guest, RsvpStatus } from '../types';
import {
  formatTimeId,
  getGuestAccessSummary,
  getMealVoucherCode,
  getRsvpLabel,
  getZoneLabel,
} from '../utils/format';
import {
  BotanicalCorner,
  FloralMedallionAccent,
  GununganMotif,
  JavaneseBottomBorder,
} from './InvitationOrnaments';
import { QrCodeDisplay } from './QrCodeDisplay';

export type InvitationThemeId = 'obsidian' | 'emerald' | 'ivory';

interface InvitationViewProps {
  event: EventConfig;
  guests: Guest[];
  selectedGuest: Guest | null;
  onSelectGuest: (guestId: string) => void;
  onSubmitRsvp: (
    guest: Guest,
    status: RsvpStatus,
    plusOneCount: number,
    note: string,
  ) => Promise<void>;
  onOpenScannerForGuest: (code: string) => void;
  isOffline: boolean;
}

const HERO_IMAGE = '/src/assets/images/hero_event_ballroom_1797836352302.jpg';
const VENUE_IMAGE = '/src/assets/images/venue_garden_courtyard_1797836352067.jpg';
const KIT_IMAGE = '/src/assets/images/event_welcome_kit_1797836352508.jpg';

const THEME_LABELS: Record<InvitationThemeId, string> = {
  obsidian: 'Hitam Klasik',
  emerald: 'Zamrud & Emas',
  ivory: 'Ivory Gunungan',
};

export function InvitationView({
  event,
  guests,
  selectedGuest,
  onSelectGuest,
  onSubmitRsvp,
  onOpenScannerForGuest,
  isOffline,
}: InvitationViewProps) {
  const [theme, setTheme] = useState<InvitationThemeId>('emerald');
  const [rsvpStatus, setRsvpStatus] = useState<RsvpStatus>(selectedGuest?.rsvpStatus || 'pending');
  const [plusOneCount, setPlusOneCount] = useState<number>(selectedGuest?.plusOneCount || 0);
  const [rsvpNote, setRsvpNote] = useState<string>(selectedGuest?.rsvpNote || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const detailsRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (selectedGuest) {
      setRsvpStatus(selectedGuest.rsvpStatus);
      setPlusOneCount(selectedGuest.plusOneCount);
      setRsvpNote(selectedGuest.rsvpNote);
      setFeedback(null);
    }
  }, [selectedGuest?.id, selectedGuest?.rsvpStatus, selectedGuest?.plusOneCount, selectedGuest?.rsvpNote]);

  const handleOpenInvitation = () => {
    detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleRsvpSave = async (nextStatus: RsvpStatus) => {
    if (!selectedGuest || selectedGuest.checkedIn) return;
    setSaving(true);
    setFeedback(null);
    try {
      const normalizedPlusOne = nextStatus === 'tidak_hadir' ? 0 : Math.min(plusOneCount, selectedGuest.plusOneQuota);
      await onSubmitRsvp(selectedGuest, nextStatus, normalizedPlusOne, rsvpNote.trim());
      setRsvpStatus(nextStatus);
      setPlusOneCount(normalizedPlusOne);
      setFeedback(
        isOffline
          ? 'Konfirmasi disimpan sementara di perangkat dan akan otomatis terkirim saat sinyal kembali.'
          : nextStatus === 'hadir'
            ? 'Terima kasih, kehadiran Anda dicatat. Kartu QR dan Voucher Makan aktif.'
            : 'Terima kasih atas doanya. Konfirmasi berhalangan hadir sudah kami catat.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopyLink = async () => {
    if (!selectedGuest) return;
    const url = `${window.location.origin}${window.location.pathname}?kode=${selectedGuest.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const guestName = selectedGuest?.name || 'Nama Tamu';
  const totalPortions = selectedGuest ? 1 + selectedGuest.plusOneCount : 1;
  const mealVoucherCode = selectedGuest ? getMealVoucherCode(selectedGuest.code) : '';
  const accessSummary = selectedGuest ? getGuestAccessSummary(selectedGuest) : null;
  const qrPayload = selectedGuest ? encodeQrPayload(selectedGuest.code) : '';
  const hasVipAccess = selectedGuest ? selectedGuest.zone === 'VIP' || selectedGuest.zone === 'Backstage' : false;

  const renderCoverCard = (cardTheme: InvitationThemeId, isCenter: boolean) => {
    const isSelected = theme === cardTheme;

    if (cardTheme === 'emerald') {
      return (
        <div
          key="emerald"
          onClick={() => setTheme('emerald')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setTheme('emerald');
            }
          }}
          className={`cover-emerald relative rounded-[2.2rem] overflow-hidden border transition-transform duration-200 cursor-pointer flex flex-col justify-between text-center text-white select-none ${
            isSelected
              ? 'border-[#C9A86A] shadow-2xl scale-100 z-20'
              : 'border-[#0C5A46]/60 opacity-90 hover:opacity-100 hover:-translate-y-1 z-10'
          } ${isCenter ? 'w-full max-w-[320px] min-h-[550px]' : 'w-full max-w-[270px] min-h-[480px]'}`}
        >
          <div className="absolute top-0 left-0"><BotanicalCorner position="tl" tone="emerald" /></div>
          <div className="absolute top-0 right-0"><BotanicalCorner position="tr" tone="emerald" /></div>
          <div className="absolute bottom-5 left-0"><BotanicalCorner position="bl" tone="emerald" /></div>
          <div className="absolute bottom-5 right-0"><BotanicalCorner position="br" tone="emerald" /></div>

          <div className="relative z-10 flex-1 flex flex-col items-center justify-between px-6 pt-8 pb-7">
            <p className="font-mono text-xs tracking-[0.22em] text-[#F3E3B6] tabular-nums">
              14 ◆ 01 ◆ 27
            </p>

            <div className="relative my-2 flex flex-col items-center">
              <div className="relative w-44 h-44 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border border-[#D8B672]/70" />
                <div className="absolute -inset-1.5 rounded-full border border-[#D8B672]/30" />
                <div className="w-[158px] h-[158px] rounded-full overflow-hidden border-2 border-[#F3E3B6]/80 bg-[#0B4F3E]">
                  <img
                    src={HERO_IMAGE}
                    alt={event.venueName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="-mt-9 relative z-10">
                <FloralMedallionAccent />
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs text-[#E6D4A7]">Assalamu&apos;alaikum Wr. Wb.</p>
              <h2 className="font-display italic text-[33px] font-semibold leading-[1.06] text-[#FBF6EA] text-balance">
                Tahlil &amp; Doa
              </h2>
              <p className="text-xs text-[#E6D4A7]">100 Hari Alm. H. Ahmad Fauzi</p>
            </div>

            <div className="mt-4 space-y-0.5">
              <p className="text-xs text-white/85">Kepada Yth. Bapak/Ibu/Saudara/i</p>
              <p className="text-base font-semibold text-white pt-0.5">{guestName}</p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTheme('emerald');
                handleOpenInvitation();
              }}
              className="mt-5 min-h-[46px] px-8 py-2.5 rounded-full bg-[#F3E3B6] text-[#1C2E26] text-sm font-semibold shadow-sm hover:bg-[#EFE0AC] transition-colors whitespace-nowrap"
            >
              Buka Undangan
            </button>
          </div>

          <JavaneseBottomBorder />
        </div>
      );
    }

    if (cardTheme === 'obsidian') {
      return (
        <div
          key="obsidian"
          onClick={() => setTheme('obsidian')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setTheme('obsidian');
            }
          }}
          className={`cover-obsidian relative rounded-[2.2rem] overflow-hidden border transition-transform duration-200 cursor-pointer flex flex-col justify-end text-center text-white select-none ${
            isSelected
              ? 'border-[#C9A86A] shadow-2xl scale-100 z-20'
              : 'border-white/15 opacity-90 hover:opacity-100 hover:-translate-y-1 z-10'
          } ${isCenter ? 'w-full max-w-[320px] min-h-[550px]' : 'w-full max-w-[270px] min-h-[480px]'}`}
        >
          <img
            src={VENUE_IMAGE}
            alt={event.venueName}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-55 grayscale-[30%]"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/25"
            aria-hidden="true"
          />

          <div className="relative z-10 px-6 pb-9 pt-24 flex flex-col items-center">
            <p className="text-xs text-white/80 mb-2">Undangan Hajatan &amp; Doa</p>
            <h2 className="font-display text-[36px] font-semibold tracking-tight leading-[1.05] text-white">
              Tahlil <span className="font-normal italic opacity-85">&amp;</span> Doa
            </h2>
            <p className="mt-2 font-mono text-xs tracking-[0.2em] text-white/85 tabular-nums">
              14.01.27
            </p>

            <div className="mt-6 space-y-0.5">
              <p className="text-xs text-white/75">Kepada Yth.</p>
              <p className="text-base font-semibold text-white">{guestName}</p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTheme('obsidian');
                handleOpenInvitation();
              }}
              className="mt-5 min-h-[46px] px-8 py-2.5 rounded-full bg-white/18 backdrop-blur-sm border border-white/40 text-white text-sm font-medium hover:bg-white/28 transition-colors whitespace-nowrap"
            >
              Buka Undangan
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        key="ivory"
        onClick={() => setTheme('ivory')}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setTheme('ivory');
          }
        }}
        className={`cover-ivory relative rounded-[2.2rem] overflow-hidden border transition-transform duration-200 cursor-pointer flex flex-col justify-between text-center text-[#1C2A39] select-none ${
          isSelected
            ? 'border-[#4E86C6] shadow-2xl scale-100 z-20'
            : 'border-[#DDD7CC] opacity-95 hover:opacity-100 hover:-translate-y-1 z-10'
        } ${isCenter ? 'w-full max-w-[320px] min-h-[550px]' : 'w-full max-w-[270px] min-h-[480px]'}`}
      >
        <div className="absolute top-0 left-0"><BotanicalCorner position="tl" tone="ivory" /></div>
        <div className="absolute top-0 right-0"><BotanicalCorner position="tr" tone="ivory" /></div>
        <div className="absolute bottom-0 left-0"><BotanicalCorner position="bl" tone="ivory" /></div>
        <div className="absolute bottom-0 right-0"><BotanicalCorner position="br" tone="ivory" /></div>

        <div className="relative z-10 flex-1 flex flex-col items-center justify-between px-6 py-9">
          <div className="mt-2">
            <GununganMotif className={isCenter ? 'w-28 h-36 mx-auto' : 'w-24 h-32 mx-auto'} />
          </div>

          <div className="space-y-1 mt-2">
            <p className="text-xs font-medium text-[#5A6C80]">Undangan Keluarga</p>
            <h2 className="font-display italic text-[33px] font-semibold leading-[1.06] text-[#9C7838] text-balance">
              Tahlil &amp; Doa
            </h2>
            <p className="text-xs text-[#5A6C80]">100 Hari &amp; Syukuran</p>
          </div>

          <div className="mt-4 space-y-0.5">
            <p className="text-xs text-[#5A6C80]">Kepada Yth. Bapak/Ibu/Saudara/i</p>
            <p className="text-base font-semibold text-[#1C2A39] pt-0.5">{guestName}</p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setTheme('ivory');
              handleOpenInvitation();
            }}
            className="mt-5 min-h-[46px] px-8 py-2.5 rounded-full bg-[#4E86C6] text-white text-sm font-semibold shadow-sm hover:bg-[#3F73AF] transition-colors whitespace-nowrap"
          >
            Buka Undangan
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-10 md:space-y-14">
      {/* Three-Cover Showcase */}
      <section className="rounded-3xl border border-line bg-[#F3EEE8]/80 px-4 sm:px-8 pt-8 pb-10 sm:py-12">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <p className="text-sm font-medium text-emerald-deep mb-2">
            {event.dateLabel} <span aria-hidden="true">·</span> {event.timeLabel}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-ink leading-[1.08] text-balance">
            {event.title}
          </h1>
          <p className="text-[15px] text-ink-muted mt-3 leading-relaxed">
            {event.subtitle}
          </p>
        </div>

        {/* Desktop 3-Phone Fanned Showcase */}
        <div className="hidden lg:flex items-center justify-center py-2">
          <div className="-mr-6 -rotate-3 transform transition-transform hover:rotate-0 hover:z-30">
            {renderCoverCard('obsidian', false)}
          </div>
          <div className="z-20 transform transition-transform">
            {renderCoverCard('emerald', true)}
          </div>
          <div className="-ml-6 rotate-3 transform transition-transform hover:rotate-0 hover:z-30">
            {renderCoverCard('ivory', false)}
          </div>
        </div>

        {/* Mobile / Tablet Active Cover */}
        <div className="lg:hidden flex flex-col items-center gap-6">
          {renderCoverCard(theme, true)}
        </div>

        {/* Theme Switcher Controls */}
        <div className="mt-8 flex justify-center">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface border border-line">
            {(['obsidian', 'emerald', 'ivory'] as InvitationThemeId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setTheme(id)}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  theme === id
                    ? 'bg-emerald-deep text-white font-semibold'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {THEME_LABELS[id]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Personal Invite Selector */}
      <section
        ref={detailsRef}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5 scroll-mt-20"
      >
        <div>
          <h2 className="text-lg font-semibold text-ink">Pilih Nama Tamu Undangan</h2>
          <p className="text-sm text-ink-muted mt-0.5">
            Ubah penerima untuk melihat nama di sampul, jumlah jatah makan, dan kartu QR.
          </p>
        </div>
        <div className="w-full sm:w-80">
          <label htmlFor="guest-invite-select" className="sr-only">
            Pilih tamu undangan
          </label>
          <select
            id="guest-invite-select"
            value={selectedGuest?.id || ''}
            onChange={(e) => onSelectGuest(e.target.value)}
            className="w-full min-h-[48px] rounded-xl border border-line bg-surface px-4 py-2.5 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-emerald-deep"
          >
            {guests.map((guest) => (
              <option key={guest.id} value={guest.id}>
                {guest.name} ({guest.code})
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Main Split: RSVP & QR Ticket Pass */}
      {selectedGuest ? (
        <div className="space-y-6">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            {/* Left: Personal Invitation & RSVP */}
            <div className="lg:col-span-7 bg-surface border border-line rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted mb-2">
                  <span>Kepada Yth.</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-emerald-deep">{getZoneLabel(selectedGuest.zone)}</span>
                  {selectedGuest.tableNumber && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Tempat {selectedGuest.tableNumber}</span>
                    </>
                  )}
                  {selectedGuest.isWalkIn && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-warning font-semibold">Datang Langsung</span>
                    </>
                  )}
                </div>

                <h2 className="font-display text-4xl font-semibold text-ink leading-tight">
                  {selectedGuest.name}
                </h2>
                <p className="text-[15px] text-ink-muted mt-1">{selectedGuest.organization || 'Tamu Undangan'}</p>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-5 py-5 border-y border-line">
                  <div className="flex items-start gap-3">
                    <Calendar className="w-5 h-5 text-brass mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-ink-muted">Hari & Waktu</p>
                      <p className="text-[15px] font-semibold text-ink mt-0.5">{event.dateLabel}</p>
                      <p className="text-sm text-ink-muted mt-0.5">{event.timeLabel}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-brass mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-ink-muted">Tempat Acara</p>
                      <p className="text-[15px] font-semibold text-ink mt-0.5">{event.venueName}</p>
                      <p className="text-sm text-ink-muted mt-0.5">{event.venueAddress}</p>
                    </div>
                  </div>
                </div>

                {/* Friendly All-Ages RSVP Controls */}
                <div className="mt-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-ink">Konfirmasi Kehadiran</h3>
                    <span className="text-sm font-medium text-ink-muted">
                      Status: <span className="font-semibold text-ink">{getRsvpLabel(selectedGuest.rsvpStatus)}</span>
                    </span>
                  </div>

                  {selectedGuest.checkedIn ? (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-[15px] text-emerald-950">
                      <div className="flex items-center gap-2 font-semibold">
                        <CheckCircle2 className="w-5 h-5 text-valid shrink-0" />
                        <span>Kehadiran sudah dicatat oleh panitia</span>
                      </div>
                      <p className="text-sm text-emerald-900 mt-1 tabular-nums">
                        Pukul {formatTimeId(selectedGuest.checkedInAt)} oleh{' '}
                        {selectedGuest.checkedInBy || 'Panitia'}. Silakan gunakan voucher makan di bawah ini.
                      </p>
                    </div>
                  ) : (
                    <>
                      {selectedGuest.plusOneQuota > 0 && (
                        <div>
                          <label htmlFor="plus-one-select" className="block text-sm font-medium text-ink mb-2">
                            Berapa orang yang ikut hadir? (maksimal {selectedGuest.plusOneQuota + 1} orang)
                          </label>
                          <select
                            id="plus-one-select"
                            value={plusOneCount}
                            onChange={(e) => setPlusOneCount(Number(e.target.value))}
                            className="w-full sm:w-80 min-h-[48px] rounded-xl border border-line bg-surface px-4 py-2.5 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-emerald-deep"
                          >
                            {Array.from({ length: selectedGuest.plusOneQuota + 1 }, (_, i) => (
                              <option key={i} value={i}>
                                {i === 0 ? 'Sendiri (1 orang · 1 porsi makan)' : `Bersama ${i} keluarga (${i + 1} orang · ${i + 1} porsi)`}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div>
                        <label htmlFor="rsvp-note-input" className="block text-sm font-medium text-ink mb-2">
                          Pesan / Doa singkat untuk keluarga (opsional)
                        </label>
                        <input
                          id="rsvp-note-input"
                          type="text"
                          maxLength={240}
                          value={rsvpNote}
                          onChange={(e) => setRsvpNote(e.target.value)}
                          placeholder="Contoh: Semoga husnul khotimah, kami datang berdua"
                          className="w-full min-h-[48px] rounded-xl border border-line bg-surface px-4 py-2.5 text-[15px] text-ink placeholder:text-ink-subtle focus-visible:outline-2 focus-visible:outline-emerald-deep"
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleRsvpSave('hadir')}
                          className={`flex-1 min-h-[52px] px-5 py-3 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60 ${
                            rsvpStatus === 'hadir'
                              ? 'bg-emerald-deep text-white'
                              : 'bg-ink text-white hover:bg-emerald-deep'
                          }`}
                        >
                          <CheckCircle2 className="w-5 h-5 shrink-0" />
                          <span>{saving ? 'Menyimpan...' : 'Insya Allah Hadir'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleRsvpSave('tidak_hadir')}
                          className={`flex-1 min-h-[52px] px-5 py-3 rounded-xl text-[15px] font-medium inline-flex items-center justify-center gap-2 border transition-colors whitespace-nowrap disabled:opacity-60 ${
                            rsvpStatus === 'tidak_hadir'
                              ? 'border-danger bg-red-50 text-danger'
                              : 'border-line bg-surface text-ink hover:bg-canvas'
                          }`}
                        >
                          <XCircle className="w-5 h-5 shrink-0" />
                          <span>Berhalangan Hadir</span>
                        </button>
                      </div>
                    </>
                  )}

                  {feedback && (
                    <p className="text-sm font-medium text-valid pt-1" role="status">
                      {feedback}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-line flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2 rounded-xl border border-line text-sm font-medium text-ink hover:bg-canvas transition-colors whitespace-nowrap"
                >
                  <Copy className="w-4 h-4" />
                  <span>{copiedLink ? 'Tautan disalin' : 'Salin link undangan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenScannerForGuest(selectedGuest.code)}
                  className="inline-flex items-center gap-2 min-h-[46px] px-4 py-2 text-sm font-semibold text-emerald-deep hover:underline underline-offset-4 whitespace-nowrap"
                >
                  <span>Cek kode di Pemindai Panitia</span>
                </button>
              </div>
            </div>

            {/* Right: QR Ticket Pass */}
            <div
              className={`lg:col-span-5 rounded-2xl border p-6 sm:p-8 flex flex-col items-center justify-between text-center ${
                theme === 'emerald'
                  ? 'cover-emerald border-[#C9A86A]/70 text-white'
                  : theme === 'obsidian'
                    ? 'cover-obsidian border-white/15 text-white'
                    : 'cover-ivory border-[#D8D1C4] text-ink'
              }`}
            >
              <div className="w-full">
                <div
                  className={`flex items-center justify-between text-sm pb-4 border-b ${
                    theme === 'ivory' ? 'border-line text-ink-muted' : 'border-white/15 text-white/85'
                  }`}
                >
                  <span>Kartu Masuk Tamu</span>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <ShieldCheck
                      className={`w-4 h-4 ${theme === 'ivory' ? 'text-brass' : 'text-[#F3E3B6]'}`}
                    />
                    Sekali Pakai
                  </span>
                </div>

                <div className="mt-6 flex flex-col items-center">
                  <QrCodeDisplay
                    value={qrPayload}
                    size={212}
                    label={`QR Code undangan untuk ${selectedGuest.name}`}
                    dimmed={selectedGuest.rsvpStatus === 'tidak_hadir'}
                  />
                  <p
                    className={`mt-4 font-mono text-2xl font-semibold tracking-wider tabular-nums ${
                      theme === 'ivory' ? 'text-ink' : 'text-[#F3E3B6]'
                    }`}
                  >
                    {selectedGuest.code}
                  </p>
                  {accessSummary && (
                    <p
                      className={`mt-1.5 text-sm font-semibold ${
                        theme === 'ivory'
                          ? accessSummary.tone === 'valid'
                            ? 'text-valid'
                            : accessSummary.tone === 'warning'
                              ? 'text-warning'
                              : accessSummary.tone === 'danger'
                                ? 'text-danger'
                                : 'text-ink-muted'
                          : 'text-white/95'
                      }`}
                    >
                      {accessSummary.label}
                    </p>
                  )}
                </div>

                <div
                  className={`mt-6 grid grid-cols-3 gap-2 border-t pt-4 text-left ${
                    theme === 'ivory' ? 'border-line' : 'border-white/15'
                  }`}
                >
                  <div className="p-1.5">
                    <UtensilsCrossed
                      className={`w-4 h-4 mb-1 ${theme === 'ivory' ? 'text-ink-muted' : 'text-[#F3E3B6]'}`}
                    />
                    <p className={`text-xs ${theme === 'ivory' ? 'text-ink-muted' : 'text-white/75'}`}>
                      Makan
                    </p>
                    <p className="text-xs font-semibold mt-0.5">
                      {selectedGuest.mealClaimed ? 'Diambil' : 'Tersedia'}
                    </p>
                  </div>
                  <div className="p-1.5">
                    <Gift
                      className={`w-4 h-4 mb-1 ${theme === 'ivory' ? 'text-ink-muted' : 'text-[#F3E3B6]'}`}
                    />
                    <p className={`text-xs ${theme === 'ivory' ? 'text-ink-muted' : 'text-white/75'}`}>
                      Bingkisan
                    </p>
                    <p className="text-xs font-semibold mt-0.5">
                      {selectedGuest.merchClaimed ? 'Diambil' : 'Tersedia'}
                    </p>
                  </div>
                  <div className="p-1.5">
                    <Sparkles
                      className={`w-4 h-4 mb-1 ${theme === 'ivory' ? 'text-ink-muted' : 'text-[#F3E3B6]'}`}
                    />
                    <p className={`text-xs ${theme === 'ivory' ? 'text-ink-muted' : 'text-white/75'}`}>
                      Ruang
                    </p>
                    <p className="text-xs font-semibold mt-0.5">
                      {!hasVipAccess ? 'Umum' : selectedGuest.vipClaimed ? 'Masuk' : 'Keluarga'}
                    </p>
                  </div>
                </div>
              </div>

              <p
                className={`mt-5 text-xs leading-relaxed ${
                  theme === 'ivory' ? 'text-ink-muted' : 'text-white/80'
                }`}
              >
                Tunjukkan kartu ini kepada panitia saat tiba. Kode QR tidak dapat dipakai dua kali.
              </p>
            </div>
          </section>

          {/* Prominent Food Ration Voucher Card (Easy to Read for All Ages) */}
          <section
            className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 ${
              selectedGuest.mealClaimed
                ? 'border-amber-300 bg-amber-50/80 text-amber-950'
                : selectedGuest.rsvpStatus === 'tidak_hadir'
                  ? 'border-line bg-canvas text-ink-muted'
                  : 'border-emerald-700/60 bg-white text-ink'
            }`}
          >
            <div className="flex items-start gap-4">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                  selectedGuest.mealClaimed
                    ? 'bg-amber-200/70 text-warning'
                    : 'bg-emerald-deep text-[#F3E3B6]'
                }`}
              >
                <Ticket className="w-7 h-7" />
              </div>
              <div>
                <p className="text-xs font-semibold text-ink-muted">
                  Voucher Jatah Makanan / Nasi Kotak
                </p>
                <h3 className="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight mt-0.5 tabular-nums">
                  {totalPortions} Porsi Makan
                </h3>
                <p className="text-sm text-ink-muted mt-1 leading-relaxed">
                  Atas nama <span className="font-semibold text-ink">{selectedGuest.name}</span> · Tunjukkan di meja
                  konsumsi saat ramah tamah berlangsung (1 kali penukaran).
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-2 md:border-l md:border-dashed md:border-line md:pl-8 shrink-0">
              <span className="font-mono text-2xl font-bold tracking-wider text-ink tabular-nums">
                {mealVoucherCode}
              </span>
              {selectedGuest.mealClaimed ? (
                <div className="text-left sm:text-right">
                  <p className="text-sm font-bold text-warning">SUDAH DIAMBIL</p>
                  <p className="text-xs text-amber-900 tabular-nums">
                    Pukul {formatTimeId(selectedGuest.mealClaimedAt)}
                  </p>
                </div>
              ) : selectedGuest.rsvpStatus === 'tidak_hadir' ? (
                <p className="text-sm font-semibold text-ink-muted">Tidak Aktif</p>
              ) : (
                <p className="text-sm font-bold text-valid">BELUM DIAMBIL · SIAP DITUKAR</p>
              )}
            </div>
          </section>
        </div>
      ) : null}

      {/* Schedule & Venue Band */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pt-2">
        <div className="lg:col-span-6 space-y-5">
          <div>
            <h2 className="font-display text-3xl font-semibold text-ink">Susunan Acara</h2>
            <p className="text-sm text-ink-muted mt-1">Waktu menggunakan WIB · Mohon hadir tepat waktu.</p>
          </div>
          <ol className="divide-y divide-line border-y border-line">
            {EVENT_SCHEDULE.map((item) => (
              <li key={item.time} className="py-4 flex items-start gap-5">
                <span className="font-mono text-[15px] font-medium text-ink tabular-nums w-16 shrink-0 flex items-center gap-1.5 pt-0.5">
                  <Clock className="w-4 h-4 text-brass shrink-0" />
                  {item.time}
                </span>
                <div>
                  <p className="text-[15px] font-semibold text-ink">{item.title}</p>
                  <p className="text-sm text-ink-muted mt-1 leading-relaxed">{item.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
          <div className="flex flex-col bg-surface border border-line rounded-2xl overflow-hidden">
            <div className="aspect-[4/3] w-full bg-canvas overflow-hidden">
              <img
                src={VENUE_IMAGE}
                alt="Area pendopo dan teras acara doa bersama"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 flex-1">
              <h3 className="text-base font-semibold text-ink">Area Pendopo &amp; Sesepuh</h3>
              <p className="text-sm text-ink-muted mt-1 leading-relaxed">
                Tempat duduk nyaman di bagian depan untuk orang tua, sesepuh, dan keluarga dekat.
              </p>
            </div>
          </div>

          <div className="flex flex-col bg-surface border border-line rounded-2xl overflow-hidden">
            <div className="aspect-[4/3] w-full bg-canvas overflow-hidden">
              <img
                src={KIT_IMAGE}
                alt="Bingkisan dan paket nasi kotak hajatan"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 flex-1">
              <h3 className="text-base font-semibold text-ink">Nasi Kotak &amp; Bingkisan Berkat</h3>
              <p className="text-sm text-ink-muted mt-1 leading-relaxed">
                Dapat diambil satu kali menggunakan Voucher Jatah Makanan dan kartu QR undangan.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
