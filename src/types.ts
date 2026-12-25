export type AccessZone = 'VIP' | 'Reguler' | 'Backstage';

export type RsvpStatus = 'pending' | 'hadir' | 'tidak_hadir';

export type StaffRole = 'admin' | 'panitia';

export type BenefitKey = 'meal' | 'merch' | 'vip';

export type AuditAction =
  | 'check_in'
  | 'duplicate_rejected'
  | 'not_found_rejected'
  | 'claim_meal'
  | 'claim_merch'
  | 'claim_vip'
  | 'walk_in_created'
  | 'rsvp_updated'
  | 'guest_created'
  | 'guest_updated'
  | 'guest_deleted';

export type AuditResult = 'valid' | 'warning' | 'rejected' | 'info';

export type ActiveTab = 'undangan' | 'pemindai' | 'tamu' | 'dashboard';

export interface EventConfig {
  id: string;
  title: string;
  subtitle: string;
  dateLabel: string;
  timeLabel: string;
  venueName: string;
  venueAddress: string;
  dressCode: string;
  cateringTarget: number;
  ownerId: string;
  updatedAt?: unknown;
}

export interface Guest {
  id: string;
  code: string;
  name: string;
  organization: string;
  zone: AccessZone;
  plusOneQuota: number;
  plusOneCount: number;
  rsvpStatus: RsvpStatus;
  rsvpNote: string;
  checkedIn: boolean;
  checkedInAt: string;
  checkedInBy: string;
  mealClaimed: boolean;
  mealClaimedAt: string;
  merchClaimed: boolean;
  merchClaimedAt: string;
  vipClaimed: boolean;
  vipClaimedAt: string;
  isWalkIn: boolean;
  tableNumber: string;
  eventId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GuestPrivate {
  guestId: string;
  phone: string;
  email: string;
  internalNotes: string;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  guestId: string;
  guestCode: string;
  guestName: string;
  action: AuditAction;
  result: AuditResult;
  officerName: string;
  officerUid: string;
  zone: string;
  details: string;
  timestamp: string;
  source: 'online' | 'offline_sync';
  createdAt?: unknown;
}

export interface StaffMember {
  uid: string;
  email: string;
  displayName: string;
  role: StaffRole;
  active: boolean;
  createdAt?: unknown;
}

export interface OfflineActionItem {
  queueId: string;
  type: 'check_in' | 'claim_benefit' | 'walk_in' | 'rsvp' | 'duplicate_log';
  guestId: string;
  guestCode: string;
  guestName: string;
  zone: AccessZone;
  officerName: string;
  timestamp: string;
  benefit?: BenefitKey;
  rsvpStatus?: RsvpStatus;
  plusOneCount?: number;
  rsvpNote?: string;
  details: string;
  walkInPayload?: {
    name: string;
    organization: string;
    zone: AccessZone;
    plusOneQuota: number;
    tableNumber: string;
  };
}

export interface ScanOutcome {
  status: 'valid' | 'duplicate' | 'warning' | 'rejected';
  headline: string;
  message: string;
  guest: Guest | null;
  scannedCode: string;
  timestamp: string;
  previousScanAt?: string;
  previousOfficer?: string;
  queuedOffline?: boolean;
}
