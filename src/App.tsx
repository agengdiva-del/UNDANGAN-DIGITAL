import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GuestListView } from './components/GuestListView';
import { HeaderNav } from './components/HeaderNav';
import { InvitationView } from './components/InvitationView';
import { ScannerView } from './components/ScannerView';
import { buildSeedAuditLogs, buildSeedGuests, DEFAULT_EVENT } from './data/seedData';
import {
  ADMIN_EMAIL,
  auth,
  db,
  DEFAULT_EVENT_ID,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './lib/firebase';
import type {
  AccessZone,
  ActiveTab,
  AuditAction,
  AuditLog,
  AuditResult,
  BenefitKey,
  EventConfig,
  Guest,
  OfflineActionItem,
  RsvpStatus,
  ScanOutcome,
  StaffRole,
} from './types';
import { formatTimeId, generateLogId, generateTicketCode } from './utils/format';

const LOCAL_QUEUE_KEY = 'undangan_digital_offline_queue_v2';
const LOCAL_GUESTS_KEY = 'undangan_digital_demo_guests_v2';
const LOCAL_LOGS_KEY = 'undangan_digital_demo_logs_v2';
const LOCAL_OFFICER_KEY = 'undangan_digital_officer_name_v1';

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function UndanganDigitalApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('undangan');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [staffRole, setStaffRole] = useState<StaffRole | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [event, setEvent] = useState<EventConfig>(DEFAULT_EVENT);
  const [localGuests, setLocalGuests] = useState<Guest[]>(() =>
    readStoredJson<Guest[]>(LOCAL_GUESTS_KEY, buildSeedGuests()),
  );
  const [localLogs, setLocalLogs] = useState<AuditLog[]>(() =>
    readStoredJson<AuditLog[]>(LOCAL_LOGS_KEY, buildSeedAuditLogs()),
  );
  const [cloudGuests, setCloudGuests] = useState<Guest[] | null>(null);
  const [cloudLogs, setCloudLogs] = useState<AuditLog[] | null>(null);
  const [cloudSeeded, setCloudSeeded] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [selectedGuestId, setSelectedGuestId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const urlCode = params.get('kode')?.trim().toUpperCase();
    return urlCode || 'UND-8K2M';
  });
  const [scannerInitialCode, setScannerInitialCode] = useState('');

  const [officerName, setOfficerName] = useState<string>(
    () => window.localStorage.getItem(LOCAL_OFFICER_KEY) || 'Rina Puspita',
  );
  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflineActionItem[]>(() =>
    readStoredJson<OfflineActionItem[]>(LOCAL_QUEUE_KEY, []),
  );
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isOffline = !browserOnline || simulateOffline;
  const isAdmin = staffRole === 'admin';
  const isStaff = staffRole === 'admin' || staffRole === 'panitia';
  const canWriteCloud = Boolean(user && user.emailVerified && isStaff);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Persist local demo state & offline queue
  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_QUEUE_KEY, JSON.stringify(offlineQueue));
    } catch {
      // Ignore storage quota errors
    }
  }, [offlineQueue]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_GUESTS_KEY, JSON.stringify(localGuests));
    } catch {
      // Ignore storage quota errors
    }
  }, [localGuests]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_LOGS_KEY, JSON.stringify(localLogs));
    } catch {
      // Ignore storage quota errors
    }
  }, [localLogs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_OFFICER_KEY, officerName);
    } catch {
      // Ignore storage errors
    }
  }, [officerName]);

  // Network listeners + startup Firestore check
  useEffect(() => {
    void testFirestoreConnection();
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Firebase Auth listener + staff role lookup
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setStaffRole(null);
        setCloudGuests(null);
        setCloudLogs(null);
        setAuthReady(true);
        return;
      }

      if (nextUser.displayName) {
        setOfficerName(nextUser.displayName.slice(0, 60));
      }

      if (nextUser.emailVerified && nextUser.email === ADMIN_EMAIL) {
        setStaffRole('admin');
        setAuthReady(true);
        return;
      }

      try {
        const staffSnap = await getDoc(doc(db, 'staff', nextUser.uid));
        if (staffSnap.exists()) {
          const data = staffSnap.data();
          if (data.active === true && (data.role === 'admin' || data.role === 'panitia')) {
            setStaffRole(data.role);
          } else {
            setStaffRole(null);
          }
        } else {
          setStaffRole(null);
        }
      } catch {
        setStaffRole(null);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // Fetch public event metadata (once) + optional URL guest ticket lookup
  useEffect(() => {
    let active = true;
    const loadPublic = async () => {
      try {
        const evSnap = await getDoc(doc(db, 'events', DEFAULT_EVENT_ID));
        if (active && evSnap.exists()) {
          setEvent({ ...(evSnap.data() as EventConfig), id: evSnap.id });
        }
      } catch {
        // Fallback to default showcase event
      }

      const params = new URLSearchParams(window.location.search);
      const urlCode = params.get('kode')?.trim().toUpperCase();
      if (urlCode) {
        try {
          const gSnap = await getDoc(doc(db, 'guests', urlCode));
          if (active && gSnap.exists()) {
            const fetched = gSnap.data() as Guest;
            setLocalGuests((prev) => {
              if (prev.some((g) => g.id === fetched.id)) {
                return prev.map((g) => (g.id === fetched.id ? fetched : g));
              }
              return [fetched, ...prev];
            });
            setSelectedGuestId(fetched.id);
          }
        } catch {
          // Ignore invalid code lookups
        }
      }
    };
    void loadPublic();
    return () => {
      active = false;
    };
  }, []);

  // Live Firestore subscriptions for signed-in Staff/Admin
  useEffect(() => {
    if (!authReady || !user || !isStaff) return;

    const unsubGuests = onSnapshot(
      query(collection(db, 'guests'), limit(250)),
      (snap) => {
        const rows = snap.docs.map((d) => ({ ...(d.data() as Guest), id: d.id }));
        rows.sort((a, b) => a.name.localeCompare(b.name, 'id'));
        setCloudGuests(rows);
        if (rows.length > 0) setCloudSeeded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'guests');
      },
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        const rows = snap.docs.map((d) => ({ ...(d.data() as AuditLog), id: d.id }));
        setCloudLogs(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'auditLogs');
      },
    );

    const checkMeta = async () => {
      try {
        const metaSnap = await getDoc(doc(db, 'meta', 'seed-status'));
        if (metaSnap.exists() && metaSnap.data().seeded === true) {
          setCloudSeeded(true);
        }
      } catch {
        // Ignore if meta doc does not exist yet
      }
    };
    void checkMeta();

    return () => {
      unsubGuests();
      unsubLogs();
    };
  }, [authReady, user, isStaff]);

  // Active data source: use cloud when signed-in staff & cloud has records; fallback to local showcase otherwise
  const activeGuests = useMemo(() => {
    if (canWriteCloud && cloudGuests && cloudGuests.length > 0) {
      return cloudGuests;
    }
    return localGuests;
  }, [canWriteCloud, cloudGuests, localGuests]);

  const activeLogs = useMemo(() => {
    if (canWriteCloud && cloudLogs && (cloudGuests?.length || 0) > 0) {
      return cloudLogs;
    }
    return localLogs;
  }, [canWriteCloud, cloudLogs, cloudGuests, localLogs]);

  const selectedGuest = useMemo(() => {
    return activeGuests.find((g) => g.id === selectedGuestId) || activeGuests[0] || null;
  }, [activeGuests, selectedGuestId]);

  // Helper to append local audit log
  const pushLocalLog = useCallback(
    (payload: {
      guestId: string;
      guestCode: string;
      guestName: string;
      action: AuditAction;
      result: AuditResult;
      zone: string;
      details: string;
      source?: 'online' | 'offline_sync';
      timestamp?: string;
    }) => {
      const log: AuditLog = {
        id: generateLogId(),
        guestId: payload.guestId,
        guestCode: payload.guestCode,
        guestName: payload.guestName,
        action: payload.action,
        result: payload.result,
        officerName: officerName.trim() || 'Panitia',
        officerUid: user?.uid || 'local-officer',
        zone: payload.zone,
        details: payload.details,
        timestamp: payload.timestamp || new Date().toISOString(),
        source: payload.source || 'online',
      };
      setLocalLogs((prev) => [log, ...prev].slice(0, 200));
    },
    [officerName, user?.uid],
  );

  // Helper to write cloud audit log
  const writeCloudLog = useCallback(
    async (payload: {
      guestId: string;
      guestCode: string;
      guestName: string;
      action: AuditAction;
      result: AuditResult;
      zone: string;
      details: string;
      source?: 'online' | 'offline_sync';
      timestamp?: string;
    }) => {
      if (!user || !user.emailVerified) return;
      const logId = generateLogId();
      try {
        await setDoc(doc(db, 'auditLogs', logId), {
          id: logId,
          guestId: payload.guestId.slice(0, 64),
          guestCode: payload.guestCode.slice(0, 40),
          guestName: payload.guestName.slice(0, 120),
          action: payload.action,
          result: payload.result,
          officerName: (officerName.trim() || user.displayName || 'Panitia').slice(0, 120),
          officerUid: user.uid,
          zone: payload.zone.slice(0, 24),
          details: payload.details.slice(0, 300),
          timestamp: payload.timestamp || new Date().toISOString(),
          source: payload.source || 'online',
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `auditLogs/${logId}`);
      }
    },
    [officerName, user],
  );

  const useCloudCollection = Boolean(canWriteCloud && cloudGuests && cloudGuests.length > 0 && !isOffline);

  // Auth handlers
  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Berhasil masuk ke panel Panitia.');
    } catch {
      showToast('Login dibatalkan atau pop-up diblokir.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      showToast('Anda telah keluar.');
    } catch {
      showToast('Gagal keluar dari sesi.');
    }
  };

  // Explicit Admin action to seed 12 demo guests + event metadata to Firestore
  const handleSeedCloudDemo = async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      const eventRef = doc(db, 'events', DEFAULT_EVENT_ID);
      batch.set(eventRef, {
        title: DEFAULT_EVENT.title,
        subtitle: DEFAULT_EVENT.subtitle,
        dateLabel: DEFAULT_EVENT.dateLabel,
        timeLabel: DEFAULT_EVENT.timeLabel,
        venueName: DEFAULT_EVENT.venueName,
        venueAddress: DEFAULT_EVENT.venueAddress,
        dressCode: DEFAULT_EVENT.dressCode,
        cateringTarget: DEFAULT_EVENT.cateringTarget,
        ownerId: user.uid,
        updatedAt: serverTimestamp(),
      });

      const seedGuests = buildSeedGuests();
      for (const guest of seedGuests) {
        batch.set(doc(db, 'guests', guest.id), {
          ...guest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'meta', 'seed-status'), {
        seeded: true,
        seededBy: user.uid,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setCloudSeeded(true);
      showToast('12 data tamu demo berhasil disimpan ke database cloud.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'guests/seed');
    } finally {
      setSeeding(false);
    }
  };

  // Sync queued offline actions when back online
  const handleSyncQueue = useCallback(async () => {
    if (isOffline || offlineQueue.length === 0) return;
    setSyncingQueue(true);
    const remaining: OfflineActionItem[] = [];
    let syncedCount = 0;

    for (const item of offlineQueue) {
      try {
        if (canWriteCloud && cloudGuests && cloudGuests.length > 0) {
          const guestRef = doc(db, 'guests', item.guestId);
          if (item.type === 'check_in') {
            await updateDoc(guestRef, {
              checkedIn: true,
              checkedInAt: item.timestamp,
              checkedInBy: item.officerName,
              rsvpStatus: 'hadir',
              updatedAt: serverTimestamp(),
            });
            await writeCloudLog({
              guestId: item.guestId,
              guestCode: item.guestCode,
              guestName: item.guestName,
              action: 'check_in',
              result: 'valid',
              zone: item.zone,
              details: item.details,
              timestamp: item.timestamp,
              source: 'offline_sync',
            });
          } else if (item.type === 'claim_benefit' && item.benefit) {
            const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
            let action: AuditAction = 'claim_meal';
            if (item.benefit === 'meal') {
              updates.mealClaimed = true;
              updates.mealClaimedAt = item.timestamp;
              action = 'claim_meal';
            } else if (item.benefit === 'merch') {
              updates.merchClaimed = true;
              updates.merchClaimedAt = item.timestamp;
              action = 'claim_merch';
            } else {
              updates.vipClaimed = true;
              updates.vipClaimedAt = item.timestamp;
              action = 'claim_vip';
            }
            await updateDoc(guestRef, updates);
            await writeCloudLog({
              guestId: item.guestId,
              guestCode: item.guestCode,
              guestName: item.guestName,
              action,
              result: 'warning',
              zone: item.zone,
              details: item.details,
              timestamp: item.timestamp,
              source: 'offline_sync',
            });
          } else if (item.type === 'walk_in' && item.walkInPayload) {
            const payload: Omit<Guest, 'createdAt' | 'updatedAt'> = {
              id: item.guestId,
              code: item.guestCode,
              name: item.walkInPayload.name,
              organization: item.walkInPayload.organization,
              zone: item.walkInPayload.zone,
              plusOneQuota: item.walkInPayload.plusOneQuota,
              plusOneCount: 0,
              rsvpStatus: 'hadir',
              rsvpNote: 'Registrasi darurat di lokasi (Walk-in).',
              checkedIn: true,
              checkedInAt: item.timestamp,
              checkedInBy: item.officerName,
              mealClaimed: false,
              mealClaimedAt: '',
              merchClaimed: false,
              merchClaimedAt: '',
              vipClaimed: false,
              vipClaimedAt: '',
              isWalkIn: true,
              tableNumber: item.walkInPayload.tableNumber,
              eventId: DEFAULT_EVENT_ID,
            };
            await setDoc(guestRef, {
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await writeCloudLog({
              guestId: item.guestId,
              guestCode: item.guestCode,
              guestName: item.guestName,
              action: 'walk_in_created',
              result: 'info',
              zone: item.zone,
              details: item.details,
              timestamp: item.timestamp,
              source: 'offline_sync',
            });
          } else if (item.type === 'duplicate_log') {
            await writeCloudLog({
              guestId: item.guestId,
              guestCode: item.guestCode,
              guestName: item.guestName,
              action: 'duplicate_rejected',
              result: 'rejected',
              zone: item.zone,
              details: item.details,
              timestamp: item.timestamp,
              source: 'offline_sync',
            });
          } else if (item.type === 'rsvp' && item.rsvpStatus) {
            await updateDoc(guestRef, {
              rsvpStatus: item.rsvpStatus,
              plusOneCount: item.plusOneCount ?? 0,
              rsvpNote: item.rsvpNote || '',
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          // Local demo mode flush marks log as offline_sync
          pushLocalLog({
            guestId: item.guestId,
            guestCode: item.guestCode,
            guestName: item.guestName,
            action:
              item.type === 'check_in'
                ? 'check_in'
                : item.type === 'walk_in'
                  ? 'walk_in_created'
                  : item.type === 'duplicate_log'
                    ? 'duplicate_rejected'
                    : item.type === 'rsvp'
                      ? 'rsvp_updated'
                      : item.benefit === 'meal'
                        ? 'claim_meal'
                        : item.benefit === 'merch'
                          ? 'claim_merch'
                          : 'claim_vip',
            result: item.type === 'duplicate_log' ? 'rejected' : item.type === 'claim_benefit' ? 'warning' : 'valid',
            zone: item.zone,
            details: `${item.details} (Disinkronkan dari antrean offline)`,
            timestamp: item.timestamp,
            source: 'offline_sync',
          });
        }
        syncedCount += 1;
      } catch {
        remaining.push(item);
      }
    }

    setOfflineQueue(remaining);
    setSyncingQueue(false);
    if (syncedCount > 0) {
      showToast(`${syncedCount} aksi antrean offline berhasil disinkronkan.`);
    }
  }, [isOffline, offlineQueue, canWriteCloud, cloudGuests, writeCloudLog, pushLocalLog, showToast]);

  // Auto-flush queue when reconnected
  useEffect(() => {
    if (!isOffline && offlineQueue.length > 0 && !syncingQueue) {
      void handleSyncQueue();
    }
  }, [isOffline, offlineQueue.length, syncingQueue, handleSyncQueue]);

  // RSVP handler
  const handleSubmitRsvp = async (
    guest: Guest,
    status: RsvpStatus,
    plusOneCount: number,
    note: string,
  ) => {
    const nowIso = new Date().toISOString();
    const updatedGuest: Guest = { ...guest, rsvpStatus: status, plusOneCount, rsvpNote: note };

    if (isOffline) {
      setLocalGuests((prev) => prev.map((g) => (g.id === guest.id ? updatedGuest : g)));
      setOfflineQueue((prev) => [
        ...prev,
        {
          queueId: generateLogId(),
          type: 'rsvp',
          guestId: guest.id,
          guestCode: guest.code,
          guestName: guest.name,
          zone: guest.zone,
          officerName: guest.name,
          timestamp: nowIso,
          rsvpStatus: status,
          plusOneCount,
          rsvpNote: note,
          details: `RSVP diubah menjadi ${status === 'hadir' ? 'Hadir' : 'Tidak Hadir'} (+${plusOneCount}).`,
        },
      ]);
      return;
    }

    if (useCloudCollection && user && user.emailVerified) {
      try {
        await updateDoc(doc(db, 'guests', guest.id), {
          rsvpStatus: status,
          plusOneCount,
          rsvpNote: note,
          updatedAt: serverTimestamp(),
        });
        await writeCloudLog({
          guestId: guest.id,
          guestCode: guest.code,
          guestName: guest.name,
          action: 'rsvp_updated',
          result: 'info',
          zone: guest.zone,
          details: `RSVP diubah menjadi ${status === 'hadir' ? 'Hadir' : 'Tidak Hadir'} (+${plusOneCount}).`,
          timestamp: nowIso,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `guests/${guest.id}`);
      }
      return;
    }

    setLocalGuests((prev) => prev.map((g) => (g.id === guest.id ? updatedGuest : g)));
    pushLocalLog({
      guestId: guest.id,
      guestCode: guest.code,
      guestName: guest.name,
      action: 'rsvp_updated',
      result: 'info',
      zone: guest.zone,
      details: `RSVP diubah menjadi ${status === 'hadir' ? 'Hadir' : 'Tidak Hadir'} (+${plusOneCount}).`,
      timestamp: nowIso,
    });
  };

  // Single-use QR validation
  const handleScanCode = async (rawCode: string): Promise<ScanOutcome> => {
    const code = rawCode.trim().toUpperCase();
    const nowIso = new Date().toISOString();
    const officer = officerName.trim() || 'Panitia';
    const found = activeGuests.find(
      (g) => g.code.toUpperCase() === code || g.name.toLowerCase() === code.toLowerCase(),
    );

    if (!found) {
      const details = `Kode ${code} tidak ditemukan di daftar tamu terdaftar.`;
      if (useCloudCollection) {
        await writeCloudLog({
          guestId: '',
          guestCode: code,
          guestName: 'Tidak Dikenal',
          action: 'not_found_rejected',
          result: 'rejected',
          zone: '',
          details,
          timestamp: nowIso,
        });
      } else {
        pushLocalLog({
          guestId: '',
          guestCode: code,
          guestName: 'Tidak Dikenal',
          action: 'not_found_rejected',
          result: 'rejected',
          zone: '',
          details,
          timestamp: nowIso,
        });
      }
      return {
        status: 'rejected',
        headline: 'DITOLAK / KODE TIDAK TERDAFTAR',
        message: 'QR Code ini tidak cocok dengan tamu mana pun. Periksa kembali undangan atau daftarkan sebagai tamu Walk-in.',
        guest: null,
        scannedCode: code,
        timestamp: nowIso,
      };
    }

    // Check duplicate scan (already checked in!)
    if (found.checkedIn) {
      const hasVip = found.zone === 'VIP' || found.zone === 'Backstage';
      const claimedCount =
        (found.mealClaimed ? 1 : 0) +
        (found.merchClaimed ? 1 : 0) +
        (hasVip && found.vipClaimed ? 1 : 0);
      const eligibleCount = hasVip ? 3 : 2;
      const details = `Scan ulang ditolak: sudah check-in pukul ${formatTimeId(found.checkedInAt)} oleh ${found.checkedInBy || 'Panitia'}.`;

      if (isOffline) {
        setOfflineQueue((prev) => [
          ...prev,
          {
            queueId: generateLogId(),
            type: 'duplicate_log',
            guestId: found.id,
            guestCode: found.code,
            guestName: found.name,
            zone: found.zone,
            officerName: officer,
            timestamp: nowIso,
            details,
          },
        ]);
      } else if (useCloudCollection) {
        await writeCloudLog({
          guestId: found.id,
          guestCode: found.code,
          guestName: found.name,
          action: 'duplicate_rejected',
          result: 'rejected',
          zone: found.zone,
          details,
          timestamp: nowIso,
        });
      } else {
        pushLocalLog({
          guestId: found.id,
          guestCode: found.code,
          guestName: found.name,
          action: 'duplicate_rejected',
          result: 'rejected',
          zone: found.zone,
          details,
          timestamp: nowIso,
        });
      }

      // If partially claimed benefit, show clear warning note inside duplicate alert
      const isPartial = claimedCount > 0 && claimedCount < eligibleCount;
      return {
        status: 'duplicate',
        headline: isPartial
          ? 'SUDAH DIGUNAKAN / DUPLIKAT (KLAIM SEBAGIAN)'
          : 'SUDAH DIGUNAKAN / DUPLIKAT',
        message: `Tiket milik ${found.name} sudah dipakai sebelumnya. Tolak penggunaan ulang screenshot QR code. Status benefit: ${claimedCount}/${eligibleCount} telah diklaim.`,
        guest: found,
        scannedCode: found.code,
        timestamp: nowIso,
        previousScanAt: found.checkedInAt,
        previousOfficer: found.checkedInBy || 'Panitia',
        queuedOffline: isOffline,
      };
    }

    // First valid check-in!
    const details = `Check-in valid di zona ${found.zone}${found.plusOneCount > 0 ? ` (+${found.plusOneCount} pendamping)` : ''}.`;
    const checkedGuest: Guest = {
      ...found,
      checkedIn: true,
      checkedInAt: nowIso,
      checkedInBy: officer,
      rsvpStatus: 'hadir',
    };

    if (isOffline) {
      setLocalGuests((prev) => prev.map((g) => (g.id === found.id ? checkedGuest : g)));
      setOfflineQueue((prev) => [
        ...prev,
        {
          queueId: generateLogId(),
          type: 'check_in',
          guestId: found.id,
          guestCode: found.code,
          guestName: found.name,
          zone: found.zone,
          officerName: officer,
          timestamp: nowIso,
          details,
        },
      ]);
      return {
        status: 'valid',
        headline: 'CHECK-IN VALID (ANTREAN OFFLINE)',
        message: `${found.name} diizinkan masuk ke zona ${found.zone}. Dicatat lokal dan akan disinkronkan saat online.`,
        guest: checkedGuest,
        scannedCode: found.code,
        timestamp: nowIso,
        queuedOffline: true,
      };
    }

    if (useCloudCollection) {
      try {
        await updateDoc(doc(db, 'guests', found.id), {
          checkedIn: true,
          checkedInAt: nowIso,
          checkedInBy: officer,
          rsvpStatus: 'hadir',
          updatedAt: serverTimestamp(),
        });
        await writeCloudLog({
          guestId: found.id,
          guestCode: found.code,
          guestName: found.name,
          action: 'check_in',
          result: 'valid',
          zone: found.zone,
          details,
          timestamp: nowIso,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `guests/${found.id}`);
      }
    } else {
      setLocalGuests((prev) => prev.map((g) => (g.id === found.id ? checkedGuest : g)));
      pushLocalLog({
        guestId: found.id,
        guestCode: found.code,
        guestName: found.name,
        action: 'check_in',
        result: 'valid',
        zone: found.zone,
        details,
        timestamp: nowIso,
      });
    }

    return {
      status: 'valid',
      headline: 'VALID · CHECK-IN BERHASIL',
      message: `${found.name} diizinkan masuk ke zona ${found.zone}${found.tableNumber ? ` (Meja ${found.tableNumber})` : ''}.`,
      guest: checkedGuest,
      scannedCode: found.code,
      timestamp: nowIso,
    };
  };

  // Single-use benefit claim
  const handleClaimBenefit = async (guest: Guest, benefit: BenefitKey) => {
    const nowIso = new Date().toISOString();
    const officer = officerName.trim() || 'Panitia';
    if (benefit === 'vip' && guest.zone === 'Reguler') return;
    if (benefit === 'meal' && guest.mealClaimed) return;
    if (benefit === 'merch' && guest.merchClaimed) return;
    if (benefit === 'vip' && guest.vipClaimed) return;

    const updated: Guest = { ...guest };
    let action: AuditAction = 'claim_meal';
    let label = 'Voucher Makanan';
    if (benefit === 'meal') {
      updated.mealClaimed = true;
      updated.mealClaimedAt = nowIso;
      action = 'claim_meal';
      label = `Voucher Makanan (${1 + guest.plusOneCount} porsi)`;
    } else if (benefit === 'merch') {
      updated.merchClaimed = true;
      updated.merchClaimedAt = nowIso;
      action = 'claim_merch';
      label = 'Bingkisan / Berkat';
    } else {
      updated.vipClaimed = true;
      updated.vipClaimedAt = nowIso;
      action = 'claim_vip';
      label = 'Ruang Keluarga / Sesepuh';
    }
    const details = `${label} berhasil diambil oleh ${guest.name}.`;

    if (isOffline) {
      setLocalGuests((prev) => prev.map((g) => (g.id === guest.id ? updated : g)));
      setOfflineQueue((prev) => [
        ...prev,
        {
          queueId: generateLogId(),
          type: 'claim_benefit',
          benefit,
          guestId: guest.id,
          guestCode: guest.code,
          guestName: guest.name,
          zone: guest.zone,
          officerName: officer,
          timestamp: nowIso,
          details,
        },
      ]);
      showToast(`${label} dicatat ke antrean offline.`);
      return;
    }

    if (useCloudCollection) {
      const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (benefit === 'meal') {
        updates.mealClaimed = true;
        updates.mealClaimedAt = nowIso;
      } else if (benefit === 'merch') {
        updates.merchClaimed = true;
        updates.merchClaimedAt = nowIso;
      } else {
        updates.vipClaimed = true;
        updates.vipClaimedAt = nowIso;
      }
      try {
        await updateDoc(doc(db, 'guests', guest.id), updates);
        await writeCloudLog({
          guestId: guest.id,
          guestCode: guest.code,
          guestName: guest.name,
          action,
          result: 'warning',
          zone: guest.zone,
          details,
          timestamp: nowIso,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `guests/${guest.id}`);
      }
    } else {
      setLocalGuests((prev) => prev.map((g) => (g.id === guest.id ? updated : g)));
      pushLocalLog({
        guestId: guest.id,
        guestCode: guest.code,
        guestName: guest.name,
        action,
        result: 'warning',
        zone: guest.zone,
        details,
        timestamp: nowIso,
      });
    }
    showToast(`${label} untuk ${guest.name} ditandai diklaim.`);
  };

  // Walk-in creation from scanner
  const handleCreateWalkIn = async (payload: {
    name: string;
    organization: string;
    zone: AccessZone;
    plusOneQuota: number;
    tableNumber: string;
  }): Promise<Guest | null> => {
    const code = generateTicketCode('WLK');
    const nowIso = new Date().toISOString();
    const officer = officerName.trim() || 'Panitia';
    const newGuest: Guest = {
      id: code,
      code,
      name: payload.name,
      organization: payload.organization,
      zone: payload.zone,
      plusOneQuota: payload.plusOneQuota,
      plusOneCount: 0,
      rsvpStatus: 'hadir',
      rsvpNote: 'Registrasi darurat di lokasi (Walk-in).',
      checkedIn: true,
      checkedInAt: nowIso,
      checkedInBy: officer,
      mealClaimed: false,
      mealClaimedAt: '',
      merchClaimed: false,
      merchClaimedAt: '',
      vipClaimed: false,
      vipClaimedAt: '',
      isWalkIn: true,
      tableNumber: payload.tableNumber,
      eventId: DEFAULT_EVENT_ID,
    };

    const details = `Tamu Walk-in ditambahkan manual di pintu masuk (${payload.zone}).`;

    if (isOffline) {
      setLocalGuests((prev) => [newGuest, ...prev]);
      setOfflineQueue((prev) => [
        ...prev,
        {
          queueId: generateLogId(),
          type: 'walk_in',
          guestId: code,
          guestCode: code,
          guestName: payload.name,
          zone: payload.zone,
          officerName: officer,
          timestamp: nowIso,
          details,
          walkInPayload: payload,
        },
      ]);
      showToast(`Tamu Walk-in ${payload.name} disimpan di antrean offline.`);
      return newGuest;
    }

    if (useCloudCollection) {
      try {
        await setDoc(doc(db, 'guests', code), {
          ...newGuest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await writeCloudLog({
          guestId: code,
          guestCode: code,
          guestName: payload.name,
          action: 'walk_in_created',
          result: 'info',
          zone: payload.zone,
          details,
          timestamp: nowIso,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `guests/${code}`);
      }
    } else {
      setLocalGuests((prev) => [newGuest, ...prev]);
      pushLocalLog({
        guestId: code,
        guestCode: code,
        guestName: payload.name,
        action: 'walk_in_created',
        result: 'info',
        zone: payload.zone,
        details,
        timestamp: nowIso,
      });
    }
    showToast(`Tamu Walk-in ${payload.name} berhasil didaftarkan.`);
    return newGuest;
  };

  // Add guest from guest list
  const handleAddGuest = async (payload: {
    name: string;
    organization: string;
    zone: AccessZone;
    plusOneQuota: number;
    tableNumber: string;
    isWalkIn: boolean;
  }) => {
    const code = generateTicketCode(payload.isWalkIn ? 'WLK' : 'UND');
    const newGuest: Guest = {
      id: code,
      code,
      name: payload.name,
      organization: payload.organization,
      zone: payload.zone,
      plusOneQuota: payload.plusOneQuota,
      plusOneCount: 0,
      rsvpStatus: payload.isWalkIn ? 'hadir' : 'pending',
      rsvpNote: '',
      checkedIn: false,
      checkedInAt: '',
      checkedInBy: '',
      mealClaimed: false,
      mealClaimedAt: '',
      merchClaimed: false,
      merchClaimedAt: '',
      vipClaimed: false,
      vipClaimedAt: '',
      isWalkIn: payload.isWalkIn,
      tableNumber: payload.tableNumber,
      eventId: DEFAULT_EVENT_ID,
    };

    if (useCloudCollection && (isAdmin || payload.isWalkIn)) {
      try {
        await setDoc(doc(db, 'guests', code), {
          ...newGuest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await writeCloudLog({
          guestId: code,
          guestCode: code,
          guestName: payload.name,
          action: payload.isWalkIn ? 'walk_in_created' : 'guest_created',
          result: 'info',
          zone: payload.zone,
          details: `Undangan baru dibuat (${payload.zone}, kuota +${payload.plusOneQuota}).`,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `guests/${code}`);
      }
    } else {
      setLocalGuests((prev) => [newGuest, ...prev]);
      pushLocalLog({
        guestId: code,
        guestCode: code,
        guestName: payload.name,
        action: payload.isWalkIn ? 'walk_in_created' : 'guest_created',
        result: 'info',
        zone: payload.zone,
        details: `Undangan baru dibuat (${payload.zone}, kuota +${payload.plusOneQuota}).`,
      });
    }
    showToast(`Tamu ${payload.name} (${code}) ditambahkan.`);
  };

  const handleDeleteGuest = async (guest: Guest) => {
    if (useCloudCollection && isAdmin) {
      try {
        await deleteDoc(doc(db, 'guests', guest.id));
        await writeCloudLog({
          guestId: guest.id,
          guestCode: guest.code,
          guestName: guest.name,
          action: 'guest_deleted',
          result: 'info',
          zone: guest.zone,
          details: 'Tamu dihapus dari daftar undangan.',
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `guests/${guest.id}`);
      }
    } else {
      setLocalGuests((prev) => prev.filter((g) => g.id !== guest.id));
      pushLocalLog({
        guestId: guest.id,
        guestCode: guest.code,
        guestName: guest.name,
        action: 'guest_deleted',
        result: 'info',
        zone: guest.zone,
        details: 'Tamu dihapus dari daftar undangan.',
      });
    }
    showToast(`${guest.name} dihapus.`);
  };

  const handleUpdateGuestZone = async (guest: Guest, zone: AccessZone) => {
    if (useCloudCollection && isAdmin) {
      try {
        await updateDoc(doc(db, 'guests', guest.id), {
          zone,
          updatedAt: serverTimestamp(),
        });
        await writeCloudLog({
          guestId: guest.id,
          guestCode: guest.code,
          guestName: guest.name,
          action: 'guest_updated',
          result: 'info',
          zone,
          details: `Zona akses diubah dari ${guest.zone} ke ${zone}.`,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `guests/${guest.id}`);
      }
    } else {
      setLocalGuests((prev) => prev.map((g) => (g.id === guest.id ? { ...g, zone } : g)));
      pushLocalLog({
        guestId: guest.id,
        guestCode: guest.code,
        guestName: guest.name,
        action: 'guest_updated',
        result: 'info',
        zone,
        details: `Zona akses diubah dari ${guest.zone} ke ${zone}.`,
      });
    }
    showToast(`Zona ${guest.name} diperbarui ke ${zone}.`);
  };

  const handleUpdateCateringTarget = async (target: number) => {
    setEvent((prev) => ({ ...prev, cateringTarget: target }));
    if (useCloudCollection && isAdmin && user) {
      try {
        await setDoc(doc(db, 'events', DEFAULT_EVENT_ID), {
          title: event.title,
          subtitle: event.subtitle,
          dateLabel: event.dateLabel,
          timeLabel: event.timeLabel,
          venueName: event.venueName,
          venueAddress: event.venueAddress,
          dressCode: event.dressCode,
          cateringTarget: target,
          ownerId: user.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `events/${DEFAULT_EVENT_ID}`);
      }
    }
    showToast(`Target porsi katering diperbarui ke ${target}.`);
  };

  const handleOpenScannerForGuest = (code: string) => {
    setScannerInitialCode(code);
    setActiveTab('pemindai');
  };

  const handleViewTicket = (guestId: string) => {
    setSelectedGuestId(guestId);
    setActiveTab('undangan');
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <HeaderNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        userEmail={user?.email || null}
        userLabel={user?.displayName || null}
        authLoading={authLoading || !authReady}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10 pb-24 md:pb-14">
        {activeTab === 'undangan' && (
          <InvitationView
            event={event}
            guests={activeGuests}
            selectedGuest={selectedGuest}
            onSelectGuest={setSelectedGuestId}
            onSubmitRsvp={handleSubmitRsvp}
            onOpenScannerForGuest={handleOpenScannerForGuest}
            isOffline={isOffline}
          />
        )}

        {activeTab === 'pemindai' && (
          <ScannerView
            guests={activeGuests}
            officerName={officerName}
            onOfficerNameChange={setOfficerName}
            canWriteCloud={useCloudCollection}
            isOffline={isOffline}
            simulateOffline={simulateOffline}
            onToggleSimulateOffline={() => setSimulateOffline((v) => !v)}
            offlineQueue={offlineQueue}
            onSyncQueue={handleSyncQueue}
            syncingQueue={syncingQueue}
            initialQueryCode={scannerInitialCode}
            onClearInitialQuery={() => setScannerInitialCode('')}
            onScanCode={handleScanCode}
            onClaimBenefit={handleClaimBenefit}
            onCreateWalkIn={handleCreateWalkIn}
          />
        )}

        {activeTab === 'tamu' && (
          <GuestListView
            guests={activeGuests}
            isAdmin={isAdmin || !user}
            canWriteCloud={canWriteCloud}
            cloudSeeded={cloudSeeded}
            onSeedCloudDemo={handleSeedCloudDemo}
            seeding={seeding}
            onAddGuest={handleAddGuest}
            onDeleteGuest={handleDeleteGuest}
            onUpdateGuestZone={handleUpdateGuestZone}
            onViewTicket={handleViewTicket}
            onSendToScanner={handleOpenScannerForGuest}
          />
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            event={event}
            guests={activeGuests}
            logs={activeLogs}
            isAdmin={isAdmin || !user}
            onUpdateCateringTarget={handleUpdateCateringTarget}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-line bg-surface">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-5 flex items-center justify-between text-xs text-ink-muted">
          <span>Undangan Digital · Sistem Kontrol Akses Acara</span>
          <span>{event.venueName}</span>
        </div>
      </footer>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl bg-ink text-white text-xs sm:text-sm font-medium shadow-lg max-w-[90vw] text-center"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <UndanganDigitalApp />
    </ErrorBoundary>
  );
}
