import type { AccessZone, AuditAction, Guest, RsvpStatus } from '../types';

export function formatTimeId(isoString: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatDateTimeId(isoString: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function generateTicketCode(prefix: 'UND' | 'WLK' = 'UND'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

export function getMealVoucherCode(ticketCode: string): string {
  const suffix = ticketCode.includes('-') ? ticketCode.split('-')[1] : ticketCode.slice(-4);
  return `MKN-${suffix}`;
}

export function getZoneLabel(zone: AccessZone): string {
  switch (zone) {
    case 'VIP':
      return 'Keluarga / Sesepuh';
    case 'Backstage':
      return 'Panitia / Pimpinan';
    default:
      return 'Tamu Umum';
  }
}

export function generateLogId(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `LOG-${stamp}-${rand}`;
}

export function getGuestAccessSummary(guest: Guest): {
  tone: 'valid' | 'warning' | 'danger' | 'neutral';
  label: string;
  claimedCount: number;
  eligibleCount: number;
} {
  const hasVipAccess = guest.zone === 'VIP' || guest.zone === 'Backstage';
  const eligibleCount = hasVipAccess ? 3 : 2;
  const claimedCount =
    (guest.mealClaimed ? 1 : 0) +
    (guest.merchClaimed ? 1 : 0) +
    (hasVipAccess && guest.vipClaimed ? 1 : 0);

  if (!guest.checkedIn) {
    if (guest.rsvpStatus === 'tidak_hadir') {
      return { tone: 'danger', label: 'Berhalangan Hadir', claimedCount, eligibleCount };
    }
    if (guest.rsvpStatus === 'hadir') {
      return { tone: 'valid', label: 'Siap Hadir', claimedCount, eligibleCount };
    }
    return { tone: 'neutral', label: 'Belum Konfirmasi', claimedCount, eligibleCount };
  }

  if (claimedCount > 0 && claimedCount < eligibleCount) {
    return { tone: 'warning', label: `Diambil Sebagian (${claimedCount}/${eligibleCount})`, claimedCount, eligibleCount };
  }
  if (claimedCount === eligibleCount) {
    return { tone: 'valid', label: 'Sudah Lengkap Diambil', claimedCount, eligibleCount };
  }
  return { tone: 'valid', label: 'Sudah Hadir', claimedCount, eligibleCount };
}

export function getRsvpLabel(status: RsvpStatus): string {
  switch (status) {
    case 'hadir':
      return 'Insya Allah Hadir';
    case 'tidak_hadir':
      return 'Berhalangan Hadir';
    default:
      return 'Belum Konfirmasi';
  }
}

export function getActionLabel(action: AuditAction): string {
  const map: Record<AuditAction, string> = {
    check_in: 'Tamu Hadir',
    duplicate_rejected: 'Duplikat Ditolak',
    not_found_rejected: 'Kode Tidak Dikenal',
    claim_meal: 'Ambil Voucher Makan',
    claim_merch: 'Ambil Bingkisan',
    claim_vip: 'Masuk Ruang Keluarga',
    walk_in_created: 'Tamu Datang Langsung',
    rsvp_updated: 'Ubah Konfirmasi',
    guest_created: 'Tamu Ditambahkan',
    guest_updated: 'Data Diperbarui',
    guest_deleted: 'Tamu Dihapus',
  };
  return map[action];
}

function escapeCsvCell(value: string | number | boolean): string {
  const raw = String(value ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number | boolean)[][]): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
