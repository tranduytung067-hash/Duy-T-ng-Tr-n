import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  setLogLevel, 
  doc, 
  collection, 
  setDoc, 
  deleteDoc, 
  updateDoc, 
  onSnapshot, 
  getDoc, 
  getDocs, 
  getDocFromServer,
  getDocsFromServer,
  query, 
  where, 
  orderBy, 
  limit,
  deleteField,
  increment
} from 'firebase/firestore';
import config from '../firebase-applet-config.json';
import { UserPermission } from './types';
import { notify } from './utils/notify';

// Set Firestore log level to silent to prevent noisy backend retry notices during sandboxed or offline execution
setLogLevel('silent');

const firebaseApp = initializeApp(config);

export const db = getFirestore(firebaseApp, config.firestoreDatabaseId);

export { 
  doc, 
  collection, 
  setDoc, 
  deleteDoc, 
  updateDoc, 
  onSnapshot, 
  getDoc, 
  getDocs, 
  getDocFromServer,
  getDocsFromServer,
  query, 
  where, 
  orderBy, 
  limit,
  deleteField,
  increment
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

let firestoreQuotaExhausted = false;
let hasShownQuotaToast = false;
const warnedQuotaPaths = new Set<string>();
const warnedOfflinePaths = new Set<string>();

export function isFirestoreQuotaExceededError(error: unknown): boolean {
  if (!error) return false;
  const code = typeof (error as any)?.code === 'string' ? (error as any).code.toLowerCase() : '';
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    code === 'resource-exhausted' ||
    msg.includes('quota limit exceeded') ||
    msg.includes('quota exceeded') ||
    msg.includes('free daily') ||
    msg.includes('resource_exhausted') ||
    msg.includes('resource-exhausted')
  );
}

export function isFirestoreQuotaExhausted(): boolean {
  return firestoreQuotaExhausted;
}

export function markFirestoreQuotaExceeded(path?: string | null) {
  firestoreQuotaExhausted = true;
  const key = path || 'unknown';
  if (!warnedQuotaPaths.has(key)) {
    warnedQuotaPaths.add(key);
    console.warn(`[Firestore Quota] Đã đạt giới hạn đọc/ghi miễn phí trong ngày (${key}). Đang dùng dữ liệu đệm cục bộ.`);
  }
  if (!hasShownQuotaToast) {
    hasShownQuotaToast = true;
    notify.warning('Hạn mức đọc Firestore miễn phí hôm nay đã hết — dữ liệu vẫn hoạt động bình thường qua bộ nhớ đệm & Google Sheets.');
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const isOffline = error instanceof Error && (
    error.message.includes('offline') ||
    error.message.includes('unavailable') ||
    error.message.includes('Could not reach Cloud Firestore backend') ||
    (error as any)?.code === 'unavailable'
  );

  if (isOffline) {
    const offlineKey = `${operationType}:${path || ''}`;
    if (!warnedOfflinePaths.has(offlineKey)) {
      warnedOfflinePaths.add(offlineKey);
      console.warn(`[Firestore Offline/Unavailable] ${operationType} on ${path}:`, error instanceof Error ? error.message : error);
    }
    return;
  }

  if (isFirestoreQuotaExceededError(error)) {
    markFirestoreQuotaExceeded(path);
    if (operationType === OperationType.GET || operationType === OperationType.LIST) {
      return;
    }
    throw new Error('Đã vượt hạn mức Firestore trong ngày. Thay đổi đã được lưu tạm trên thiết bị.');
  }

  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
      providerInfo: []
    },
    operationType,
    path
  };

  console.error('Firestore Error: ', JSON.stringify(errInfo));
  if (operationType === OperationType.GET || operationType === OperationType.LIST) {
    console.warn(`[Firestore Read Warning] ${operationType} on ${path}:`, errInfo.error);
    return;
  }

  throw new Error(JSON.stringify(errInfo));
}

export async function saveUserPermissionToFirestore(p: UserPermission): Promise<boolean> {
  const path = `user_permissions/${p.email.toLowerCase().trim()}`;
  if (firestoreQuotaExhausted) return false;
  try {
    const emailKey = p.email.toLowerCase().trim();
    await setDoc(doc(db, 'user_permissions', emailKey), {
      email: p.email,
      password: p.password || '',
      role: p.role,
      mappedEmployee: p.mappedEmployee || '',
      hoVaTen: p.hoVaTen || '',
      vtbhCode: p.vtbhCode || '',
      channel: p.channel || '',
      locked: p.locked === true || (p as any).locked === 'true' || (p as any).locked === 'TRUE',
      avatarUrl: p.avatarUrl || '',
      soLuotTruyCap: p.soLuotTruyCap || 0
    });
    return true;
  } catch (err) {
    if (isFirestoreQuotaExceededError(err)) {
      markFirestoreQuotaExceeded(path);
      return false;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteUserPermissionFromFirestore(email: string): Promise<boolean> {
  const path = `user_permissions/${email.toLowerCase().trim()}`;
  if (firestoreQuotaExhausted) return false;
  try {
    const emailKey = email.toLowerCase().trim();
    await setDoc(doc(db, 'user_permissions', emailKey), {
      emailKey: emailKey,
      email: email,
      deleted: true
    });
    return true;
  } catch (err) {
    if (isFirestoreQuotaExceededError(err)) {
      markFirestoreQuotaExceeded(path);
      return false;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

export async function saveSalesNoteToFirestore(employeeName: string, note: string, updatedBy: string): Promise<boolean> {
  const path = `sales_notes/${employeeName.toLowerCase().trim()}`;
  if (firestoreQuotaExhausted) return false;
  try {
    const docId = employeeName.toLowerCase().trim();
    await setDoc(doc(db, 'sales_notes', docId), {
      employeeName,
      note,
      updatedBy,
      updatedAt: new Date().toISOString()
    });
    return true;
  } catch (err) {
    if (isFirestoreQuotaExceededError(err)) {
      markFirestoreQuotaExceeded(path);
      return false;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

export interface ThemeSettingsData {
  appLogoIcon?: string;
  appLogoCustomUrl?: string;
  loginBgUrl?: string;
  isNationalDayTheme?: boolean;
  nationalDayOpacity?: number;
  nationalDayCustomBgUrl?: string;
  headerBgColor?: string;
  headerTextColor?: string;
  headerStylePreset?: string;
  uiTheme?: 'default' | 'tet_2027';
  updatedBy?: string;
  updatedAt?: string;
}

const THEME_CACHE_TS_KEY = 'app_theme_fetched_at';
const THEME_CACHE_TTL_MS = 10 * 60 * 1000;

function getCachedThemeFromLocalStorage(): ThemeSettingsData {
  if (typeof window === 'undefined') return {};
  const savedIsNational = localStorage.getItem('is_national_day_theme');
  const savedOpacity = localStorage.getItem('national_day_opacity');
  const savedUiTheme = localStorage.getItem('app_ui_theme');
  return {
    appLogoIcon: localStorage.getItem('app_logo_icon') || undefined,
    appLogoCustomUrl: localStorage.getItem('app_logo_custom_url') || '',
    loginBgUrl: localStorage.getItem('login_bg_url') || '',
    isNationalDayTheme: savedIsNational !== null ? savedIsNational === 'true' : undefined,
    nationalDayOpacity: savedOpacity ? parseFloat(savedOpacity) : undefined,
    nationalDayCustomBgUrl: localStorage.getItem('national_day_custom_bg_url') || '',
    headerBgColor: localStorage.getItem('header_bg_color') || '',
    headerTextColor: localStorage.getItem('header_text_color') || '',
    headerStylePreset: localStorage.getItem('header_style_preset') || undefined,
    uiTheme: savedUiTheme === 'default' || savedUiTheme === 'tet_2027' ? savedUiTheme : undefined,
  };
}

function persistThemeToLocalStorage(data: ThemeSettingsData) {
  if (typeof window === 'undefined' || !data) return;
  if (typeof data.appLogoIcon === 'string' && data.appLogoIcon) {
    localStorage.setItem('app_logo_icon', data.appLogoIcon);
  }
  if (typeof data.appLogoCustomUrl === 'string') {
    if (data.appLogoCustomUrl) localStorage.setItem('app_logo_custom_url', data.appLogoCustomUrl);
    else localStorage.removeItem('app_logo_custom_url');
  }
  if (typeof data.loginBgUrl === 'string') {
    if (data.loginBgUrl) localStorage.setItem('login_bg_url', data.loginBgUrl);
    else localStorage.removeItem('login_bg_url');
  }
  if (typeof data.isNationalDayTheme === 'boolean') {
    localStorage.setItem('is_national_day_theme', String(data.isNationalDayTheme));
  }
  if (typeof data.nationalDayOpacity === 'number') {
    localStorage.setItem('national_day_opacity', String(data.nationalDayOpacity));
  }
  if (typeof data.nationalDayCustomBgUrl === 'string') {
    if (data.nationalDayCustomBgUrl) localStorage.setItem('national_day_custom_bg_url', data.nationalDayCustomBgUrl);
    else localStorage.removeItem('national_day_custom_bg_url');
  }
  if (typeof data.headerBgColor === 'string') {
    if (data.headerBgColor) localStorage.setItem('header_bg_color', data.headerBgColor);
    else localStorage.removeItem('header_bg_color');
  }
  if (typeof data.headerTextColor === 'string') {
    if (data.headerTextColor) localStorage.setItem('header_text_color', data.headerTextColor);
    else localStorage.removeItem('header_text_color');
  }
  if (typeof data.headerStylePreset === 'string' && data.headerStylePreset) {
    localStorage.setItem('header_style_preset', data.headerStylePreset);
  }
  if (data.uiTheme === 'default' || data.uiTheme === 'tet_2027') {
    localStorage.setItem('app_ui_theme', data.uiTheme);
  }
  localStorage.setItem(THEME_CACHE_TS_KEY, String(Date.now()));
}

const themeSubscribers = new Set<(data: ThemeSettingsData) => void>();
let activeThemeUnsub: (() => void) | null = null;
let latestThemeData: ThemeSettingsData | null = null;

export async function fetchThemeSettingsOnce(forceRefresh = false): Promise<ThemeSettingsData | null> {
  const cached = getCachedThemeFromLocalStorage();
  if (!forceRefresh) {
    const lastFetched = Number(localStorage.getItem(THEME_CACHE_TS_KEY) || 0);
    if (lastFetched > 0 && Date.now() - lastFetched < THEME_CACHE_TTL_MS) {
      return cached;
    }
  }
  if (firestoreQuotaExhausted) {
    return cached;
  }
  const path = 'app_settings/theme';
  try {
    const snap = await getDoc(doc(db, 'app_settings', 'theme'));
    if (snap.exists()) {
      const data = snap.data() as ThemeSettingsData;
      latestThemeData = data;
      persistThemeToLocalStorage(data);
      return data;
    }
    localStorage.setItem(THEME_CACHE_TS_KEY, String(Date.now()));
    return cached;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return cached;
  }
}

export async function saveThemeSettingsToFirestore(data: ThemeSettingsData): Promise<boolean> {
  const path = 'app_settings/theme';
  const payload = {
    ...data,
    updatedAt: new Date().toISOString()
  };
  latestThemeData = { ...(latestThemeData || {}), ...payload };
  persistThemeToLocalStorage(latestThemeData);
  themeSubscribers.forEach((cb) => {
    try {
      cb(latestThemeData!);
    } catch {}
  });
  if (firestoreQuotaExhausted) {
    return false;
  }
  try {
    await setDoc(doc(db, 'app_settings', 'theme'), payload, { merge: true });
    return true;
  } catch (err) {
    if (isFirestoreQuotaExceededError(err)) {
      markFirestoreQuotaExceeded(path);
      return false;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

export function subscribeThemeSettingsFromFirestore(callback: (data: ThemeSettingsData) => void) {
  themeSubscribers.add(callback);
  const initial = latestThemeData || getCachedThemeFromLocalStorage();
  if (initial && Object.keys(initial).length > 0) {
    callback(initial);
  }

  if (!activeThemeUnsub && !firestoreQuotaExhausted) {
    const path = 'app_settings/theme';
    activeThemeUnsub = onSnapshot(doc(db, 'app_settings', 'theme'), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as ThemeSettingsData;
        latestThemeData = data;
        persistThemeToLocalStorage(data);
        themeSubscribers.forEach((cb) => {
          try {
            cb(data);
          } catch {}
        });
      }
    }, (err) => {
      handleFirestoreError(err, OperationType.GET, path);
      if (isFirestoreQuotaExceededError(err) && activeThemeUnsub) {
        activeThemeUnsub();
        activeThemeUnsub = null;
      }
    });
  }

  return () => {
    themeSubscribers.delete(callback);
    if (themeSubscribers.size === 0 && activeThemeUnsub) {
      activeThemeUnsub();
      activeThemeUnsub = null;
    }
  };
}

const SECTOR_ICONS_CACHE_KEY = 'custom_sector_icons';
const sectorIconSubscribers = new Set<(iconsMap: Record<string, any>) => void>();
let activeSectorIconUnsub: (() => void) | null = null;
let latestSectorIcons: Record<string, any> | null = null;

export async function saveSectorIconsToFirestore(iconsMap: Record<string, any>, updatedBy: string): Promise<boolean> {
  const path = 'app_settings/sector_icons';
  latestSectorIcons = iconsMap;
  try {
    localStorage.setItem(SECTOR_ICONS_CACHE_KEY, JSON.stringify(iconsMap));
  } catch {}
  sectorIconSubscribers.forEach((cb) => {
    try {
      cb(iconsMap);
    } catch {}
  });
  if (firestoreQuotaExhausted) {
    return false;
  }
  try {
    await setDoc(doc(db, 'app_settings', 'sector_icons'), {
      icons: iconsMap,
      updatedBy,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (err) {
    if (isFirestoreQuotaExceededError(err)) {
      markFirestoreQuotaExceeded(path);
      return false;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

export function subscribeSectorIconsFromFirestore(callback: (iconsMap: Record<string, any>) => void) {
  sectorIconSubscribers.add(callback);
  if (latestSectorIcons) {
    callback(latestSectorIcons);
  } else if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(SECTOR_ICONS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          latestSectorIcons = parsed;
          callback(parsed);
        }
      }
    } catch {}
  }

  if (!activeSectorIconUnsub && !firestoreQuotaExhausted) {
    const path = 'app_settings/sector_icons';
    activeSectorIconUnsub = onSnapshot(doc(db, 'app_settings', 'sector_icons'), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (data?.icons) {
          latestSectorIcons = data.icons;
          try {
            localStorage.setItem(SECTOR_ICONS_CACHE_KEY, JSON.stringify(data.icons));
          } catch {}
          sectorIconSubscribers.forEach((cb) => {
            try {
              cb(data.icons);
            } catch {}
          });
        }
      }
    }, (err) => {
      handleFirestoreError(err, OperationType.GET, path);
      if (isFirestoreQuotaExceededError(err) && activeSectorIconUnsub) {
        activeSectorIconUnsub();
        activeSectorIconUnsub = null;
      }
    });
  }

  return () => {
    sectorIconSubscribers.delete(callback);
    if (sectorIconSubscribers.size === 0 && activeSectorIconUnsub) {
      activeSectorIconUnsub();
      activeSectorIconUnsub = null;
    }
  };
}

export interface SalesCycleSettings {
  startDate: string;
  endDate: string;
  updatedBy?: string;
  updatedAt?: string;
}

export async function saveSalesCycleToFirestore(startDate: string, endDate: string, updatedBy: string): Promise<boolean> {
  const path = 'app_settings/sales_cycle';
  if (firestoreQuotaExhausted) return false;
  try {
    await setDoc(doc(db, 'app_settings', 'sales_cycle'), {
      startDate,
      endDate,
      updatedBy: updatedBy || 'Giám Sát',
      updatedAt: new Date().toISOString(),
    }, { merge: true });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return false;
  }
}

export function subscribeSalesCycleFromFirestore(
  onData: (data: SalesCycleSettings | null) => void
) {
  if (firestoreQuotaExhausted) {
    return () => {};
  }
  const path = 'app_settings/sales_cycle';
  return onSnapshot(doc(db, 'app_settings', 'sales_cycle'), (snapshot) => {
    if (snapshot.exists()) {
      onData(snapshot.data() as SalesCycleSettings);
    } else {
      onData(null);
    }
  }, (err) => {
    handleFirestoreError(err, OperationType.GET, path);
  });
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isFirestoreQuotaExceededError(error)) {
      markFirestoreQuotaExceeded('test/connection');
      return;
    }
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Please check your Firebase configuration.');
    }
  }
}
testConnection();
