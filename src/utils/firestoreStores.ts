import {
  db,
  collection,
  onSnapshot,
  query,
  limit,
  handleFirestoreError,
  OperationType,
  isFirestoreQuotaExceededError,
  isFirestoreQuotaExhausted,
} from '../firebase';

const EVAL_CACHE_KEY = 'gs_evaluations';
const HISTORY_CACHE_KEY = 'gs_attendance_history_cache';

function readJsonCache<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonCache(key: string, data: any) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {}
}

// ============================================================================
// 1. Shared leave_requests Store (Single bounded listener across all components)
// ============================================================================
type LeaveRequestScope = { email?: string; role?: string };
const LEAVE_CACHE_KEY = 'gs_leave_requests';
const leaveSubscribers = new Set<(list: any[]) => void>();
let leaveUnsub: (() => void) | null = null;
let leaveCache: any[] | null = null;

export function subscribeLeaveRequests(
  callback: (list: any[]) => void,
  _user?: LeaveRequestScope
): () => void {
  leaveSubscribers.add(callback);

  if (leaveCache === null) {
    leaveCache = readJsonCache<any[]>(LEAVE_CACHE_KEY, []);
  }
  if (leaveCache.length > 0) {
    callback(leaveCache);
  }

  if (!leaveUnsub && !isFirestoreQuotaExhausted()) {
    const requestQuery = query(collection(db, 'leave_requests'), limit(300));
    leaveUnsub = onSnapshot(
      requestQuery,
      (snapshot) => {
        const list: any[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() });
        });
        leaveCache = list;
        writeJsonCache(LEAVE_CACHE_KEY, list);
        leaveSubscribers.forEach((cb) => {
          try {
            cb(list);
          } catch {}
        });
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'leave_requests');
        if (isFirestoreQuotaExceededError(err) && leaveUnsub) {
          leaveUnsub();
          leaveUnsub = null;
        }
      }
    );
  }

  return () => {
    leaveSubscribers.delete(callback);
    if (leaveSubscribers.size === 0 && leaveUnsub) {
      leaveUnsub();
      leaveUnsub = null;
    }
  };
}

// ============================================================================
// 2. Shared market_evaluations Store (Single bounded listener across all components)
// ============================================================================
const evalSubscribers = new Set<(list: any[]) => void>();
let evalUnsub: (() => void) | null = null;
let evalCache: any[] | null = null;

function sortEvaluationsDesc(list: any[]): any[] {
  return [...list].sort((a, b) => {
    const dateCompare = (b.ngay || '').localeCompare(a.ngay || '');
    if (dateCompare !== 0) return dateCompare;
    const getNum = (id: string) => {
      const match = String(id || '').match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    };
    return getNum(b.id) - getNum(a.id);
  });
}

export function subscribeMarketEvaluations(callback: (list: any[]) => void): () => void {
  evalSubscribers.add(callback);

  if (evalCache === null) {
    evalCache = sortEvaluationsDesc(readJsonCache<any[]>(EVAL_CACHE_KEY, []));
  }
  if (evalCache.length > 0) {
    callback(evalCache);
  }

  if (!evalUnsub && !isFirestoreQuotaExhausted()) {
    const q = query(collection(db, 'market_evaluations'), limit(300));
    evalUnsub = onSnapshot(
      q,
      (snapshot) => {
        const list: any[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() });
        });
        const sorted = sortEvaluationsDesc(list);
        evalCache = sorted;
        writeJsonCache(EVAL_CACHE_KEY, sorted);
        evalSubscribers.forEach((cb) => {
          try {
            cb(sorted);
          } catch {}
        });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('evaluations-updated'));
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'market_evaluations');
        if (isFirestoreQuotaExceededError(err) && evalUnsub) {
          evalUnsub();
          evalUnsub = null;
        }
      }
    );
  }

  return () => {
    evalSubscribers.delete(callback);
    if (evalSubscribers.size === 0 && evalUnsub) {
      evalUnsub();
      evalUnsub = null;
    }
  };
}

// ============================================================================
// 3. Shared attendance_history Store (Single bounded listener across all components)
// ============================================================================
const historySubscribers = new Set<(list: any[]) => void>();
let historyUnsub: (() => void) | null = null;
let historyCache: any[] | null = null;

export function subscribeAttendanceHistory(callback: (list: any[]) => void): () => void {
  historySubscribers.add(callback);

  if (historyCache === null) {
    historyCache = readJsonCache<any[]>(HISTORY_CACHE_KEY, []);
  }
  if (historyCache.length > 0) {
    callback(historyCache);
  }

  if (!historyUnsub && !isFirestoreQuotaExhausted()) {
    const q = query(collection(db, 'attendance_history'), limit(200));
    historyUnsub = onSnapshot(
      q,
      (snapshot) => {
        const list: any[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() });
        });
        historyCache = list;
        writeJsonCache(HISTORY_CACHE_KEY, list);
        historySubscribers.forEach((cb) => {
          try {
            cb(list);
          } catch {}
        });
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'attendance_history');
        if (isFirestoreQuotaExceededError(err) && historyUnsub) {
          historyUnsub();
          historyUnsub = null;
        }
      }
    );
  }

  return () => {
    historySubscribers.delete(callback);
    if (historySubscribers.size === 0 && historyUnsub) {
      historyUnsub();
      historyUnsub = null;
    }
  };
}
