import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Request, Response } from 'express';
import {
  formatDateToVN,
  getCycleMetrics,
  getCycleNameFromStartDate,
  getSalesCycleDates,
  isValidIsoDateRange,
} from '../src/utils/cycleHelper.ts';

// ---------------------------------------------------------------------------
// Configuration & Constants
// ---------------------------------------------------------------------------

const DEFAULT_SHEET_ID =
  process.env.DEFAULT_SHEET_ID && /^[a-zA-Z0-9_-]{20,80}$/.test(process.env.DEFAULT_SHEET_ID)
    ? process.env.DEFAULT_SHEET_ID
    : '1E6-xeUlgBLqnir-hw6UgjPyBHgRr6R2sarAxaQ_vF8c';

const DEFAULT_APP_BASE_URL = (
  process.env.APP_URL ||
  'https://sale-update-723348388247.asia-southeast1.run.app'
).replace(/\/+$/, '');

const FMCG_SECTORS = ['CLF', 'VFM', 'MCC', 'NDFC', 'HPC', 'VP', '584NT', 'VNT', 'DHF'] as const;

const DEFAULT_EMPLOYEE_ORDER = [
  'Lê Thị Hương',
  'Nguyễn Thành Thực',
  'Bùi Mạnh Cường',
  'Nguyễn Sỹ Vũ',
  'Dương Thị Thanh',
  'Vũ Anh Tùng',
  'Nguyễn Thị Hưng Nguyên',
  'Nguyễn Đức Tuấn',
];

const SUPERVISOR_ROLES = new Set([
  'admin',
  'mkt sup',
  'om',
  'manager',
  'giám sát',
  'giam sat',
  'giám sát thị trường',
  'giam sat thi truong',
]);

const SUPERVISOR_EMAILS = new Set([
  'tungluu1992ab@gmail.com',
  'lamhv.hoabinh@gmail.com',
]);

// Ephemeral fallback if WIDGET_TOKEN_SECRET is not provided in environment
const TOKEN_SECRET =
  process.env.WIDGET_TOKEN_SECRET && process.env.WIDGET_TOKEN_SECRET.length >= 16
    ? process.env.WIDGET_TOKEN_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const PAIRING_CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const SHEET_CACHE_TTL_MS = 60 * 1000; // 60 seconds
const MANUAL_REFRESH_COOLDOWN_MS = 10 * 1000; // 10 seconds
const PERMISSION_CACHE_TTL_MS = 30 * 1000; // 30 seconds
const MAX_FETCH_BYTES = 4 * 1024 * 1024; // 4 MB safety guard

interface FirebaseProjectMeta {
  projectId: string;
  firestoreDatabaseId: string;
}

function loadFirebaseProjectMeta(): FirebaseProjectMeta {
  const candidates = [
    path.join(process.cwd(), 'firebase-applet-config.json'),
    path.join('/app/applet', 'firebase-applet-config.json'),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8'));
        if (parsed?.projectId && parsed?.firestoreDatabaseId) {
          return {
            projectId: String(parsed.projectId),
            firestoreDatabaseId: String(parsed.firestoreDatabaseId),
          };
        }
      }
    } catch {
      // Fallback below
    }
  }
  return {
    projectId: process.env.FIREBASE_PROJECT_ID || 'prismatic-manifest-j8kj5',
    firestoreDatabaseId:
      process.env.FIRESTORE_DATABASE_ID || 'ai-studio-6dc5492d-848d-42c9-932b-f7c6ad8aace4',
  };
}

const FIREBASE_META = loadFirebaseProjectMeta();
const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
  FIREBASE_META.projectId
)}/databases/${encodeURIComponent(FIREBASE_META.firestoreDatabaseId)}/documents`;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface WidgetTokenPayload {
  sub: string;
  role: string;
  mappedEmployee: string;
  displayName: string;
  isSupervisor: boolean;
  isEmployeeView: boolean;
  iat: number;
  exp: number;
  jti: string;
}

interface PermissionRecord {
  email: string;
  password: string;
  role: string;
  mappedEmployee: string;
  hoVaTen?: string;
  locked?: boolean;
}

interface PairingEntry {
  user: PermissionRecord;
  expiresAt: number;
}

interface EmployeeStats {
  name: string;
  target: number;
  actual: number;
  k3Target: number;
  k3Actual: number;
  k4Target: number;
  k4Actual: number;
  khmhThangTarget: number;
  khmhThangActual: number;
  khTarget: number;
  khActual: number;
}

interface SectorPerf {
  target: number;
  actual: number;
}

interface CttbEntry {
  khThamGia: number;
  khDat: number;
  khKhongBoAnh: number;
}

interface TuNhienRec {
  employeeName: string;
  khThamGia: number;
  khDat: number;
  khKhongBoAnh: number;
}

interface CompetitionSnapshot {
  activeCount: number;
  totalEmployees: number;
  rewardedEmpCount: number;
  grandTotalBonus: number;
  byEmployee: Record<string, { totalBonus: number; completedCount: number }>;
  activeTitles: string[];
}

interface RawDatasetSnapshot {
  fetchedAt: number;
  dataDate: string;
  cycleStartDate: string;
  cycleEndDate: string;
  cycleName: string;
  employees: EmployeeStats[];
  availableEmployees: string[];
  sectorData: Record<string, Record<string, SectorPerf>>;
  cttbData: Record<string, Record<string, CttbEntry>>;
  tuNhienRecords: TuNhienRec[];
  competition: CompetitionSnapshot;
}

// ---------------------------------------------------------------------------
// In-Memory Stores (revocation, pairing, rate limits, short-lived cache)
// ---------------------------------------------------------------------------

const revokedJtis = new Map<string, number>(); // jti -> expiresAt
const pairingCodes = new Map<string, PairingEntry>(); // sha256(code) -> entry
const ipRateLimits = new Map<string, { count: number; resetAt: number }>();
const emailFailureLimits = new Map<string, { count: number; resetAt: number }>();

let permissionCache: { fetchedAt: number; items: PermissionRecord[] } | null = null;
let datasetCache: RawDatasetSnapshot | null = null;

function pruneMemoryStores() {
  const now = Date.now();
  for (const [jti, exp] of revokedJtis.entries()) {
    if (exp <= now) revokedJtis.delete(jti);
  }
  for (const [hash, entry] of pairingCodes.entries()) {
    if (entry.expiresAt <= now) pairingCodes.delete(hash);
  }
  for (const [ip, rec] of ipRateLimits.entries()) {
    if (rec.resetAt <= now) ipRateLimits.delete(ip);
  }
  for (const [email, rec] of emailFailureLimits.entries()) {
    if (rec.resetAt <= now) emailFailureLimits.delete(email);
  }
}

function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(ip: string, maxRequests = 20, windowMs = 60_000): boolean {
  pruneMemoryStores();
  const now = Date.now();
  const rec = ipRateLimits.get(ip);
  if (!rec || rec.resetAt <= now) {
    ipRateLimits.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  rec.count += 1;
  return rec.count <= maxRequests;
}

function isEmailLockedByRateLimit(email: string): boolean {
  const now = Date.now();
  const rec = emailFailureLimits.get(email);
  return Boolean(rec && rec.resetAt > now && rec.count >= 8);
}

function recordEmailAuthFailure(email: string) {
  const now = Date.now();
  const rec = emailFailureLimits.get(email);
  if (!rec || rec.resetAt <= now) {
    emailFailureLimits.set(email, { count: 1, resetAt: now + 5 * 60_000 });
  } else {
    rec.count += 1;
  }
}

function clearEmailAuthFailure(email: string) {
  emailFailureLimits.delete(email);
}

// ---------------------------------------------------------------------------
// Crypto & Token Helpers
// ---------------------------------------------------------------------------

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function base64UrlEncode(buf: Buffer | string): string {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(str: string): string {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signToken(payload: WidgetTokenPayload): string {
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const data = `v1.${encodedPayload}`;
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest();
  return `${data}.${base64UrlEncode(sig)}`;
}

function verifyToken(token: string): WidgetTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || parts[0] !== 'v1') return null;
    const data = `${parts[0]}.${parts[1]}`;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest()
    );
    if (!timingSafeStringEqual(parts[2], expectedSig)) return null;

    const payload = JSON.parse(base64UrlDecode(parts[1])) as WidgetTokenPayload;
    if (!payload || !payload.sub || !payload.jti || !payload.exp) return null;
    if (payload.exp <= Date.now()) return null;
    if (revokedJtis.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || typeof auth !== 'string') return null;
  const m = auth.match(/^Bearer\s+(\S+)$/i);
  return m ? m[1].trim() : null;
}

function computeIsSupervisor(email: string, role: string): boolean {
  const e = email.trim().toLowerCase();
  const r = role.trim().toLowerCase();
  return SUPERVISOR_EMAILS.has(e) || SUPERVISOR_ROLES.has(r);
}

function buildTokenForUser(user: PermissionRecord): { token: string; expiresAt: string; payload: WidgetTokenPayload } {
  const isSupervisor = computeIsSupervisor(user.email, user.role);
  const isEmployeeView = !isSupervisor;
  const displayName = user.mappedEmployee || user.hoVaTen || (isSupervisor ? 'Quản lý' : user.email);
  const now = Date.now();
  const exp = now + TOKEN_TTL_MS;
  const payload: WidgetTokenPayload = {
    sub: user.email.toLowerCase().trim(),
    role: user.role,
    mappedEmployee: isSupervisor ? '' : (user.mappedEmployee || user.hoVaTen || ''),
    displayName,
    isSupervisor,
    isEmployeeView,
    iat: now,
    exp,
    jti: crypto.randomUUID(),
  };
  return {
    token: signToken(payload),
    expiresAt: new Date(exp).toISOString(),
    payload,
  };
}

// ---------------------------------------------------------------------------
// Text, Name & Numeric Helpers (aligned with src/utils/sheetParser.ts)
// ---------------------------------------------------------------------------

function normStr(s: string | null | undefined): string {
  if (!s) return '';
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '');
}

function cleanEmployeeName(name: string): string {
  if (!name) return '';
  let cleaned = name.trim().replace(/^\d+[\.\s\-\:\_]+/, '').trim();
  const dashMatch = cleaned.match(/^[a-zà-ỹđ]{2,5}\s*[-–—:_]\s*(.+)$/i);
  if (dashMatch) {
    cleaned = dashMatch[1].trim();
  } else {
    const upperLetters = 'A-ZĐÀÁẢẠÃÂẦẤẨẬẪĂẰẮẲẶẴÈÉẺẸẼÊỀẾỂỆỄÌÍỈỊĨÒÓỎỌÕÔỒỐỔỘỖƠỜỚỞỢỠÙÚỦỤŨƯỪỨỬỰỮỲÝỶYỴỸ';
    const spaceMatch = cleaned.match(new RegExp(`^[${upperLetters}]{2,5}\\s+([${upperLetters}][a-zà-ỹ]+.*)$`));
    if (spaceMatch) {
      cleaned = spaceMatch[1].trim();
    }
  }
  const n = normStr(cleaned);
  if (n === 'nguyenthihungnguyen' || n === 'nguyenhungnguyen') {
    return 'Nguyễn Thị Hưng Nguyên';
  }
  return cleaned;
}

function namesMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  const n1 = normStr(a);
  const n2 = normStr(b);
  if (!n1 || !n2) return false;
  return n1 === n2 || (n1.length >= 4 && n2.length >= 4 && (n1.includes(n2) || n2.includes(n1)));
}

function sortAndFormatEmployeeNames(names: string[]): string[] {
  const unique = Array.from(new Set(names.map((n) => cleanEmployeeName(n)).filter(Boolean)));
  return unique.sort((a, b) => {
    const idxA = DEFAULT_EMPLOYEE_ORDER.findIndex((o) => namesMatch(o, a));
    const idxB = DEFAULT_EMPLOYEE_ORDER.findIndex((o) => namesMatch(o, b));
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b, 'vi');
  });
}

function parseFlexibleVolume(val: unknown): number {
  if (val === null || val === undefined) return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  let str = String(val).trim();
  if (!str || str === '-' || str === 'Trống' || str.toLowerCase() === 'null' || str.toLowerCase() === 'n/a') {
    return 0;
  }
  str = str.replace(/[₫đĐvnđVNĐ\s\t\r\n"']/g, '').trim();
  if (!str) return 0;

  const hasComma = str.includes(',');
  const hasDot = str.includes('.');
  if (hasComma && hasDot) {
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      str = str.replace(/\./g, '').replace(/,/g, '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (hasComma && !hasDot) {
    const parts = str.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      str = str.replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (hasDot && !hasComma) {
    const parts = str.split('.');
    if (parts.length > 2) {
      str = str.replace(/\./g, '');
    } else if (parts.length === 2 && parts[1].length === 3 && parts[0].length >= 1) {
      const asInt = parseInt(str.replace(/\./g, ''), 10);
      if (asInt >= 1000) {
        str = str.replace(/\./g, '');
      }
    }
  }

  const num = parseFloat(str);
  return Number.isFinite(num) ? num : 0;
}

function parseMoneyNum(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (!val || val === '-') return 0;
  const s = String(val).trim().toLowerCase();
  if (!s || s === '-' || s === '0' || s === '0đ' || s === '0 ₫' || s === 'chưa đạt' || s === 'không') return 0;
  if (s.includes('tỷ') || s.includes('tỉ')) {
    const n = parseFloat(s.replace(/tỷ|tỉ|[^\d.,]/g, '').replace(',', '.'));
    if (Number.isFinite(n)) return Math.round(n * 1_000_000_000);
  }
  if (s.includes('triệu') || s.includes('tr')) {
    const n = parseFloat(s.replace(/triệu|tr|[^\d.,]/g, '').replace(',', '.'));
    if (Number.isFinite(n)) return Math.round(n * 1_000_000);
  }
  if (s.endsWith('k') || s.includes(' k')) {
    const n = parseFloat(s.replace(/k|[^\d.,]/g, '').replace(',', '.'));
    if (Number.isFinite(n)) return Math.round(n * 1_000);
  }
  // Plain decimal float from gviz numeric cell (e.g. "28383.333300000002")
  if (/^-?\d+\.\d+$/.test(s)) {
    const n = parseFloat(s);
    return Number.isFinite(n) ? Math.round(n) : 0;
  }
  const clean = s.replace(/[^0-9]/g, '');
  return parseInt(clean, 10) || 0;
}

function formatVND(val: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
    .format(Math.round(val))
    .replace(/\s+/g, '\u00a0');
}

function getExcelColumnLetter(colIdx: number): string {
  let temp = '';
  let idx = colIdx;
  while (idx >= 0) {
    temp = String.fromCharCode((idx % 26) + 65) + temp;
    idx = Math.floor(idx / 26) - 1;
  }
  return temp;
}

function getProgramCategory(progName: string): string | null {
  if (!progName) return null;
  const norm = progName
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ');
  if (norm.includes('tu nhien') || norm.includes('tbtn') || norm.includes('tbnt') || norm.includes('tb tn') || norm === 'tn' || norm.includes('tu-nhien')) {
    return 'Trưng Bày Tự Nhiên';
  }
  if (norm.includes('nam duong') || norm.includes('namduong')) return 'Nam Dương';
  if (norm.includes('nuoc rua chen') || norm.includes('rua chen') || norm.includes('nrc')) return 'Nước Rửa Chén';
  if (norm.includes('giat xa') || norm.includes('giat') || norm.includes('xa')) return 'Giặt Xả';
  if (norm.includes('gao')) return 'Gạo';
  if (norm.includes('584') || norm.includes('mam')) return 'Mắm 584NT';
  if (norm.includes('vinatea') || (norm.includes('tra') && !norm.includes('trang') && !norm.includes('trung'))) return 'TRÀ VINATEA';
  if (norm.includes('thue ke') || norm.includes('thueke') || (norm.includes('ke') && !norm.includes('ket') && !norm.includes('ken') && !norm.includes('meizan'))) return 'Thuê Kệ';
  if (norm.includes('meizan')) return 'CTTB MEIZAN';
  return null;
}

// ---------------------------------------------------------------------------
// Upstream Fetchers (strict allowlist + size limit + timeout)
// ---------------------------------------------------------------------------

async function fetchTextLimited(url: string, timeoutMs = 12_000): Promise<string> {
  const res = await fetch(url, {
    headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const reader = res.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let text = '';
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_FETCH_BYTES) {
        await reader.cancel();
        throw new Error('Response exceeded size limit');
      }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

function parseFirestoreValue(v: any): any {
  if (!v || typeof v !== 'object') return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) {
    return Array.isArray(v.arrayValue?.values) ? v.arrayValue.values.map(parseFirestoreValue) : [];
  }
  if ('mapValue' in v) {
    const out: Record<string, any> = {};
    const fields = v.mapValue?.fields || {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = parseFirestoreValue(fv);
    }
    return out;
  }
  return undefined;
}

function parseFirestoreDoc(doc: any): Record<string, any> {
  const out: Record<string, any> = {};
  const fields = doc?.fields || {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = parseFirestoreValue(v);
  }
  return out;
}

async function fetchFirestoreDoc(docPath: string): Promise<Record<string, any> | null> {
  try {
    const text = await fetchTextLimited(`${FIRESTORE_REST_BASE}/${docPath}`, 8_000);
    const json = JSON.parse(text);
    if (!json?.fields) return null;
    return parseFirestoreDoc(json);
  } catch {
    return null;
  }
}

async function fetchFirestoreCollection(collectionName: string): Promise<Array<{ id: string; data: Record<string, any> }>> {
  const items: Array<{ id: string; data: Record<string, any> }> = [];
  let pageToken = '';
  for (let page = 0; page < 5; page += 1) {
    try {
      const qs = pageToken ? `?pageSize=100&pageToken=${encodeURIComponent(pageToken)}` : '?pageSize=100';
      const text = await fetchTextLimited(`${FIRESTORE_REST_BASE}/${encodeURIComponent(collectionName)}${qs}`, 8_000);
      const json = JSON.parse(text);
      const docs = Array.isArray(json?.documents) ? json.documents : [];
      for (const d of docs) {
        const nameParts = String(d.name || '').split('/');
        const id = nameParts[nameParts.length - 1] || '';
        items.push({ id, data: parseFirestoreDoc(d) });
      }
      if (!json?.nextPageToken) break;
      pageToken = String(json.nextPageToken);
    } catch {
      break;
    }
  }
  return items;
}

function parseGvizTable(table: any): any[] {
  if (!table || !table.cols || !table.rows) return [];
  const totalCols = table.cols.length || 0;
  const firstRowCells = table.rows[0]?.c || [];
  const isFirstRowHeader = table.cols.every((col: any) => {
    const lbl = (col.label || '').trim();
    return !lbl || lbl === col.id || /^[A-Z]+$/.test(lbl);
  });

  let headerLabels = table.cols.map((col: any) => (col.label || col.id || '').trim());
  let startRowIdx = 0;

  if (isFirstRowHeader && table.rows.length > 0) {
    const rowLabels = firstRowCells.map((cell: any) => (cell?.v ?? '').toString().trim());
    const hasValidHeaders = rowLabels.some(
      (lbl: string) =>
        lbl.toLowerCase().includes('nhân viên') ||
        lbl.toLowerCase().includes('chỉ tiêu') ||
        lbl.toLowerCase().includes('ngày') ||
        lbl.toLowerCase().includes('tên') ||
        lbl.toLowerCase().includes('sản phẩm') ||
        lbl.toLowerCase().includes('ngành')
    );
    if (hasValidHeaders) {
      headerLabels = rowLabels.map((lbl: string, idx: number) => lbl || table.cols[idx]?.id || `Col${idx}`);
      startRowIdx = 1;
    }
  }

  const result: any[] = [];
  for (let i = startRowIdx; i < table.rows.length; i += 1) {
    const row = table.rows[i];
    const item: any = {};
    if (row && row.c) {
      const maxCols = Math.max(totalCols, headerLabels.length, row.c.length || 0);
      for (let colIdx = 0; colIdx < maxCols; colIdx += 1) {
        const cell = row.c[colIdx];
        let val: any = null;
        if (cell) {
          if (cell.v !== undefined && cell.v !== null) {
            val = cell.v;
          } else if (cell.f !== undefined && cell.f !== null && String(cell.f).trim() !== '') {
            val = cell.f;
          }
        }
        if (val && typeof val === 'string' && val.startsWith('Date(')) {
          val = cell.f || val;
        }
        if (colIdx < headerLabels.length && headerLabels[colIdx]) {
          item[headerLabels[colIdx]] = val !== null ? String(val) : '';
        }
        item[getExcelColumnLetter(colIdx)] = val !== null ? String(val) : '';
        if (table.cols[colIdx]?.id) {
          const colIdUpper = String(table.cols[colIdx].id).trim().toUpperCase();
          if (colIdUpper) {
            item[colIdUpper] = val !== null ? String(val) : '';
          }
        }
      }
      item._physicalRowIndex = startRowIdx === 0 ? i + 2 : i + 1;
      item._rawCells = row.c;
    }
    result.push(item);
  }
  return result;
}

async function fetchSheetTab(
  sheetId: string,
  tabName: string,
  range?: string,
  headers?: number
): Promise<any[]> {
  let url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
    sheetId
  )}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(tabName)}&_t=${Date.now()}`;
  if (headers !== undefined) {
    url += `&headers=${headers}`;
  }
  if (range) {
    url += `&range=${encodeURIComponent(range)}`;
  } else {
    url += `&tq=select%20*`;
  }
  const text = await fetchTextLimited(url, 12_000);
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) return [];
  const payload = JSON.parse(text.substring(start, end + 1));
  if (payload.status === 'error') return [];
  return parseGvizTable(payload.table);
}

async function fetchWithFallbacks(
  sheetId: string,
  tabNames: string[],
  range?: string,
  headers?: number
): Promise<any[]> {
  for (const name of tabNames) {
    try {
      const rows = await fetchSheetTab(sheetId, name, range, headers);
      if (rows && rows.length > 0) return rows;
    } catch {
      // Try next tab alias
    }
  }
  return [];
}

// ---------------------------------------------------------------------------
// Permissions Loader (Firestore user_permissions + Google Sheet Phân Quyền)
// ---------------------------------------------------------------------------

async function loadLivePermissions(forceRefresh = false): Promise<PermissionRecord[]> {
  const now = Date.now();
  if (!forceRefresh && permissionCache && now - permissionCache.fetchedAt < PERMISSION_CACHE_TTL_MS) {
    return permissionCache.items;
  }

  const map = new Map<string, PermissionRecord>();

  // 1. Load Google Sheet "Phân Quyền" tab first (base layer)
  try {
    const permRaw = await fetchWithFallbacks(
      DEFAULT_SHEET_ID,
      ['Phân Quyền', 'Phan Quyen', 'Phần Quyền', 'Phân quyền', 'Permissions'],
      undefined,
      1
    );
    for (const row of permRaw) {
      const keys = Object.keys(row);
      const emailKey =
        keys.find((k) => {
          const l = k.toLowerCase();
          return l.includes('email') || l.includes('tài khoản') || l.includes('tai khoan') || l.includes('user');
        }) || '';
      const passKey =
        keys.find((k) => {
          const l = k.toLowerCase();
          return l.includes('mật khẩu') || l.includes('mat khau') || l.includes('password') || l.includes('pass') || l.includes('mk');
        }) || '';
      const roleKey =
        keys.find((k) => {
          const l = k.toLowerCase();
          return l.includes('phân quyền') || l.includes('phần quyền') || l.includes('role') || l.includes('quyền') || l.includes('vai trò');
        }) || '';
      const empKey =
        keys.find((k) => {
          const l = k.toLowerCase();
          return l.includes('nhân viên') || l.includes('nhan vien') || l.includes('employee') || l.includes('mapped');
        }) || '';
      const hoVaTenKey =
        keys.find((k) => {
          const l = k.toLowerCase();
          return l.includes('họ và tên') || l.includes('ho va ten') || l.includes('họ tên') || l.includes('full name');
        }) || '';

      const emailVal = emailKey && row[emailKey] ? String(row[emailKey]).trim().toLowerCase() : '';
      if (!emailVal) continue;

      const roleRaw = roleKey && row[roleKey] ? String(row[roleKey]).trim() : 'Nhân viên';
      const roleLower = roleRaw.toLowerCase();
      let normalizedRole = roleRaw || 'Nhân viên';
      if (roleLower.includes('admin') || roleLower.includes('quản lý') || roleLower.includes('sup') || roleLower === 'om') {
        normalizedRole = roleLower === 'om' ? 'OM' : 'Admin';
      }

      map.set(emailVal, {
        email: emailVal,
        password: passKey && row[passKey] ? String(row[passKey]).trim() : '',
        role: normalizedRole,
        mappedEmployee: (empKey && row[empKey] ? String(row[empKey]).trim() : '') || (hoVaTenKey && row[hoVaTenKey] ? String(row[hoVaTenKey]).trim() : ''),
        hoVaTen: hoVaTenKey && row[hoVaTenKey] ? String(row[hoVaTenKey]).trim() : '',
      });
    }
  } catch {
    // Ignore sheet failure if Firestore is reachable
  }

  // 2. Overlay live Firestore `user_permissions` (source of truth for locks, roles, password changes)
  const fsDocs = await fetchFirestoreCollection('user_permissions');
  for (const { id, data } of fsDocs) {
    const emailVal = String(data.email || id || '').trim().toLowerCase();
    if (!emailVal) continue;
    const prev = map.get(emailVal);
    const isLocked =
      data.locked === true ||
      (typeof data.locked === 'string' && data.locked.toLowerCase().trim() === 'true');
    map.set(emailVal, {
      email: emailVal,
      password:
        data.password !== undefined && data.password !== null && String(data.password).trim() !== ''
          ? String(data.password).trim()
          : prev?.password || '',
      role: String(data.role || prev?.role || 'Nhân viên').trim(),
      mappedEmployee: String(data.mappedEmployee ?? prev?.mappedEmployee ?? '').trim(),
      hoVaTen: String(data.hoVaTen ?? prev?.hoVaTen ?? '').trim(),
      locked: isLocked,
    });
  }

  const items = Array.from(map.values());
  if (items.length > 0) {
    permissionCache = { fetchedAt: now, items };
  }
  return items;
}

async function authenticateCredentials(
  emailRaw: unknown,
  passwordRaw: unknown
): Promise<{ ok: true; user: PermissionRecord } | { ok: false; status: number; error: string }> {
  const email = typeof emailRaw === 'string' ? emailRaw.trim().toLowerCase() : '';
  const password = typeof passwordRaw === 'string' ? passwordRaw : '';

  if (!email || !email.includes('@') || email.length > 160 || !password || password.length > 200) {
    return { ok: false, status: 400, error: 'Vui lòng nhập đầy đủ email và mật khẩu hợp lệ.' };
  }

  if (isEmailLockedByRateLimit(email)) {
    return {
      ok: false,
      status: 429,
      error: 'Bạn đã thử đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.',
    };
  }

  const perms = await loadLivePermissions(true);
  if (perms.length === 0) {
    return {
      ok: false,
      status: 502,
      error: 'Không thể kết nối máy chủ phân quyền. Vui lòng thử lại sau.',
    };
  }

  const matched = perms.find((p) => p.email === email);
  if (!matched) {
    recordEmailAuthFailure(email);
    return { ok: false, status: 401, error: 'Email hoặc mật khẩu không chính xác.' };
  }

  if (matched.locked) {
    return { ok: false, status: 403, error: 'Tài khoản này đã bị khóa. Vui lòng liên hệ quản trị viên.' };
  }

  const expectedPass = matched.password && matched.password.trim() !== '' ? matched.password.trim() : '123123';
  if (!timingSafeStringEqual(password, expectedPass)) {
    recordEmailAuthFailure(email);
    return { ok: false, status: 401, error: 'Email hoặc mật khẩu không chính xác.' };
  }

  clearEmailAuthFailure(email);
  return { ok: true, user: matched };
}

// ---------------------------------------------------------------------------
// Sheet Aggregation (exact match to KPICards.tsx & HomeOverview.tsx)
// ---------------------------------------------------------------------------

function extractActivationForEmployee(
  empName: string,
  kpiKichHoatRaw: any[]
) {
  const isTuan = normStr(empName).includes('tuan');
  let k3Target = 0;
  let k3Actual = 0;
  let k4Target = 0;
  let k4Actual = 0;
  let khmhThangTarget = 0;
  let khmhThangActual = 0;
  let khTarget = 0;
  let khActual = 0;

  // Live "KPI Kích Hoạt" sheet holds all 4 blocks side-by-side:
  // A/B/C/D = 3 Ngành hàng | H/I/J/K = KH HRC (Nguyễn Đức Tuấn) | M/N/O/P = 4 Ngành hàng | S/T/U/V = KH Đạt Chuẩn
  for (const row of kpiKichHoatRaw) {
    if (namesMatch(row.A, empName)) {
      k3Target = parseFlexibleVolume(row.C);
      k3Actual = parseFlexibleVolume(row.D);
    }
    if (isTuan && namesMatch(row.H, empName)) {
      khmhThangTarget = parseFlexibleVolume(row.J);
      khmhThangActual = parseFlexibleVolume(row.K);
    }
    if (namesMatch(row.M, empName)) {
      k4Target = parseFlexibleVolume(row.O);
      k4Actual = parseFlexibleVolume(row.P);
    }
    if (namesMatch(row.S, empName)) {
      khTarget = parseFlexibleVolume(row.U);
      khActual = parseFlexibleVolume(row.V);
    }
  }

  return { k3Target, k3Actual, k4Target, k4Actual, khmhThangTarget, khmhThangActual, khTarget, khActual };
}

function findEmployeeNameKey(rows: any[]): string | null {
  if (!rows.length) return null;
  for (let r = 0; r < Math.min(rows.length, 20); r += 1) {
    const keys = Object.keys(rows[r]);
    const exact = keys.find((k) => {
      const l = k.toLowerCase().trim();
      return ['nhân viên', 'nhan vien', 'tên nhân viên', 'ten nhan vien', 'họ tên', 'họ và tên', 'tên nv', 'nv', 'name'].includes(l);
    });
    if (exact) return exact;
  }
  const firstKeys = Object.keys(rows[0]);
  if (firstKeys.includes('B')) return 'B';
  if (firstKeys.includes('A')) return 'A';
  if (firstKeys.includes('C')) return 'C';
  return null;
}

function findRowByEmployeeName(rows: any[], empName: string): any | undefined {
  const nameKey = findEmployeeNameKey(rows);
  if (!nameKey) return undefined;
  const targetNorm = normStr(empName);
  const exact = rows.find((r) => normStr(r[nameKey]) === targetNorm);
  if (exact) return exact;
  return rows.find((r) => namesMatch(r[nameKey], empName));
}

function parseSectorsFromTongHopSb(
  tongHopSbRows: any[],
  empNames: string[]
): Record<string, Record<string, SectorPerf>> {
  const sectorData: Record<string, Record<string, SectorPerf>> = {};
  if (!tongHopSbRows.length) return sectorData;

  const tagged = tongHopSbRows.map((r, i) => {
    let physRow = r._physicalRowIndex;
    if (i >= 0 && i <= 7) physRow = i + 3;
    else if (i === 8) physRow = 11;
    else if (i >= 9 && i <= 16) physRow = i + 6;
    else if (i === 17) physRow = 23;
    else if (i >= 18 && i <= 25) physRow = i + 9;
    else if (i === 26) physRow = 35;
    else if (i >= 27 && i <= 34) physRow = i + 12;
    else if (i === 35) physRow = 47;
    else if (i >= 36 && i <= 43) physRow = i + 15;
    else if (i === 44) physRow = 59;
    else if (i >= 45 && i <= 52) physRow = i + 18;
    else if (i === 53) physRow = 71;
    else if (i >= 54 && i <= 61) physRow = i + 21;
    else if (i === 62) physRow = 83;
    else if (i >= 63 && i <= 70) physRow = i + 24;
    else if (i === 71) physRow = 95;
    else if (i >= 72 && i <= 79) physRow = i + 27;

    const bVal = r.B ? String(r.B).trim().toUpperCase() : '';
    let detected = '';
    if ((FMCG_SECTORS as readonly string[]).includes(bVal)) {
      detected = bVal;
    } else if (physRow >= 3 && physRow <= 10) detected = 'CLF';
    else if (physRow >= 15 && physRow <= 22) detected = 'VFM';
    else if (physRow >= 27 && physRow <= 34) detected = 'MCC';
    else if (physRow >= 39 && physRow <= 46) detected = 'NDFC';
    else if (physRow >= 51 && physRow <= 58) detected = 'HPC';
    else if (physRow >= 63 && physRow <= 70) detected = 'VP';
    else if (physRow >= 75 && physRow <= 82) detected = 'DHF';
    else if (physRow >= 87 && physRow <= 94) detected = 'VNT';
    else if (physRow >= 99 && physRow <= 106) detected = '584NT';

    return { row: r, physRow, detected };
  });

  const cfgList = [
    { key: 'CLF', minRow: 3, maxRow: 10 },
    { key: 'VFM', minRow: 15, maxRow: 22 },
    { key: 'MCC', minRow: 27, maxRow: 34 },
    { key: 'NDFC', minRow: 39, maxRow: 46 },
    { key: 'HPC', minRow: 51, maxRow: 58 },
    { key: 'VP', minRow: 63, maxRow: 70 },
    { key: 'DHF', minRow: 75, maxRow: 82 },
    { key: 'VNT', minRow: 87, maxRow: 94 },
    { key: '584NT', minRow: 99, maxRow: 106 },
  ];

  const getEmpFromRow = (r: any): string => {
    const valA = r.A ? cleanEmployeeName(String(r.A)) : '';
    const valB = r.B ? cleanEmployeeName(String(r.B)) : '';
    for (const n of empNames) {
      if (namesMatch(valB, n)) return n;
    }
    for (const n of empNames) {
      if (namesMatch(valA, n)) return n;
    }
    return valA || valB;
  };

  for (const empName of empNames) {
    const empIdx = DEFAULT_EMPLOYEE_ORDER.findIndex((o) => namesMatch(o, empName));
    sectorData[empName] = {};
    for (const cfg of cfgList) {
      sectorData[empName][cfg.key] = { target: 0, actual: 0 };
      let match = tagged.find((t) => {
        if (t.detected === cfg.key || (t.physRow >= cfg.minRow && t.physRow <= cfg.maxRow)) {
          return namesMatch(getEmpFromRow(t.row), empName);
        }
        return false;
      });
      if (!match && empIdx !== -1) {
        match = tagged.find((t) => t.physRow === cfg.minRow + empIdx);
      }
      if (match) {
        sectorData[empName][cfg.key] = {
          target: parseFlexibleVolume(match.row.C),
          actual: parseFlexibleVolume(match.row.D),
        };
      }
    }
  }

  return sectorData;
}

function parseTongHopTb(tongHopTbRows: any[]): {
  cttbData: Record<string, Record<string, CttbEntry>>;
  tuNhienRecords: TuNhienRec[];
} {
  const cttbData: Record<string, Record<string, CttbEntry>> = {};
  const tuNhienRecords: TuNhienRec[] = [];
  if (!tongHopTbRows.length) return { cttbData, tuNhienRecords };

  let currentLeftProg = 'Thuê Kệ';
  let currentRightProg = 'Gạo';

  const getCell = (row: any, col: string, colIdx?: number) => {
    const u = col.toUpperCase();
    const l = col.toLowerCase();
    if (row[u] !== undefined && row[u] !== null && String(row[u]).trim() !== '') return row[u];
    if (row[l] !== undefined && row[l] !== null && String(row[l]).trim() !== '') return row[l];
    if (colIdx !== undefined && row._rawCells?.[colIdx]) {
      const c = row._rawCells[colIdx];
      if (c.v !== undefined && c.v !== null && String(c.v).trim() !== '') return c.v;
      if (c.f !== undefined && c.f !== null && String(c.f).trim() !== '') return c.f;
    }
    return '';
  };

  const isSkipName = (name: string) => {
    if (!name) return true;
    const norm = name
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return (
      norm.includes('ten nhan vien') ||
      norm.includes('nhan vien') ||
      norm.includes('ten nv') ||
      norm.includes('tong cong') ||
      norm.startsWith('tong') ||
      norm.includes('total') ||
      norm === 'stt' ||
      norm === 'ten cttb' ||
      norm.includes('trung bay tu nhien') ||
      norm.includes('chi tieu') ||
      norm.includes('ke hoach') ||
      norm === 'tat ca'
    );
  };

  const addData = (empRaw: any, prog: string, thamGiaRaw: any, datRaw: any, zeroRaw: any) => {
    const empName = cleanEmployeeName(String(empRaw || ''));
    if (!empName || isSkipName(empName)) return;
    if (!cttbData[empName]) cttbData[empName] = {};
    let khThamGia = parseFlexibleVolume(thamGiaRaw);
    const khDat = parseFlexibleVolume(datRaw);
    const khKhongBoAnh = parseFlexibleVolume(zeroRaw);
    if (khThamGia === 0 && (khDat > 0 || khKhongBoAnh > 0)) {
      khThamGia = khDat + khKhongBoAnh;
    }
    cttbData[empName][prog] = { khThamGia, khDat, khKhongBoAnh };
  };

  tongHopTbRows.forEach((row, idx) => {
    const physRow = row._physicalRowIndex ?? idx + 2;
    const leftText = [row.A, row.B, row.C, row.D, row.E, row.F].filter(Boolean).join(' ').toLowerCase();
    const rightText = [row.G, row.H, row.I, row.J, row.K, row.L, row.M, row.N].filter(Boolean).join(' ').toLowerCase();

    if (leftText.includes('nước rửa chén') || leftText.includes('rửa chén') || leftText.includes('nrc')) {
      currentLeftProg = 'Nước Rửa Chén';
    } else if (leftText.includes('giặt xả') || (leftText.includes('giặt') && !leftText.includes('kệ'))) {
      currentLeftProg = 'Giặt Xả';
    } else if (leftText.includes('vinatea') || leftText.includes('trà')) {
      currentLeftProg = 'TRÀ VINATEA';
    } else if (leftText.includes('thuê kệ') || leftText.includes('thue ke')) {
      currentLeftProg = 'Thuê Kệ';
    } else if (physRow >= 34) {
      currentLeftProg = 'TRÀ VINATEA';
    } else if (physRow >= 23 && physRow <= 33) {
      currentLeftProg = 'Giặt Xả';
    } else if (physRow >= 12 && physRow <= 22) {
      currentLeftProg = 'Nước Rửa Chén';
    } else if (physRow >= 2 && physRow <= 11) {
      currentLeftProg = 'Thuê Kệ';
    }

    if (rightText.includes('meizan')) currentRightProg = 'CTTB MEIZAN';
    else if (rightText.includes('tự nhiên') || rightText.includes('tu nhien')) currentRightProg = 'Trưng Bày Tự Nhiên';
    else if (rightText.includes('nam dương') || rightText.includes('nam duong')) currentRightProg = 'Nam Dương';
    else if (rightText.includes('584')) currentRightProg = 'Mắm 584NT';
    else if (rightText.includes('gạo') || rightText.includes('gao')) currentRightProg = 'Gạo';
    else if (currentLeftProg === 'TRÀ VINATEA' || physRow >= 34) currentRightProg = 'CTTB MEIZAN';
    else if (currentLeftProg === 'Giặt Xả' || (physRow >= 23 && physRow <= 33)) currentRightProg = 'Mắm 584NT';
    else if (currentLeftProg === 'Nước Rửa Chén' || (physRow >= 12 && physRow <= 22)) currentRightProg = 'Nam Dương';
    else currentRightProg = 'Gạo';

    const empLeft = row.A || row.a || row.B || row.b;
    if (empLeft) addData(empLeft, currentLeftProg, getCell(row, 'C'), getCell(row, 'D'), getCell(row, 'F'));

    const empRight = row.H || row.h || row.I || row.i || row.G || row.g;
    if (empRight) {
      const prog = currentLeftProg === 'TRÀ VINATEA' || physRow >= 34 ? 'CTTB MEIZAN' : currentRightProg;
      addData(empRight, prog, getCell(row, 'J'), getCell(row, 'K'), getCell(row, 'M'));
    }
  });

  // Natural display: columns V (name), X (tham gia), Y (đạt), AA (0 bộ ảnh)
  const seenTN = new Set<string>();
  for (let rowNum = 2; rowNum <= 9; rowNum += 1) {
    const r =
      tongHopTbRows.find((row) => row._physicalRowIndex === rowNum) ||
      tongHopTbRows[rowNum - 1];
    if (!r) continue;
    let empName = cleanEmployeeName(String(getCell(r, 'V', 21) || ''));
    if (!empName || isSkipName(empName)) empName = DEFAULT_EMPLOYEE_ORDER[rowNum - 2] || '';
    if (!empName || isSkipName(empName)) continue;
    const key = normStr(empName);
    if (seenTN.has(key)) continue;
    seenTN.add(key);

    const khThamGia = parseFlexibleVolume(getCell(r, 'X', 23));
    const khDat = parseFlexibleVolume(getCell(r, 'Y', 24));
    const rawAA = getCell(r, 'AA', 26);
    const khKhongBoAnh =
      String(rawAA || '').trim() !== ''
        ? Math.max(0, parseFlexibleVolume(rawAA))
        : Math.max(0, khThamGia - khDat);

    tuNhienRecords.push({ employeeName: empName, khThamGia, khDat, khKhongBoAnh });
  }

  return { cttbData, tuNhienRecords };
}

function parseCompetitionSnapshot(
  rawRows: any[],
  programConfigs: Array<{ id: string; data: Record<string, any> }>
): CompetitionSnapshot {
  const defaultCols = [
    { id: 'bot_ngot', title: 'Thi đua Bột Ngọt', nameCol: 'B', bonusCol: 'E', statusCol: 'D' },
    { id: 'mcc', title: 'Thi đua MCC', nameCol: 'H', bonusCol: 'N', statusCol: 'M' },
    { id: 'gao', title: 'Thi Đua Gạo', nameCol: 'Q', bonusCol: 'U', statusCol: 'T' },
    { id: 'nrc_cao_cap', title: 'Thi đua NRC Cao Cấp', nameCol: 'X', bonusCol: 'AC', statusCol: 'AB' },
    { id: 'giat_xa', title: 'Thi đua Giặt Xả', nameCol: 'AF', bonusCol: 'AO', statusCol: 'AN' },
    { id: 'nrc_que', title: 'Thi đua NRC Quế', nameCol: 'AR', bonusCol: 'AV', statusCol: 'AU' },
    { id: 'tong_san_luong_hpc', title: 'Thi đua Tổng Sản Lượng HPC', nameCol: 'AX', bonusCol: 'BC', statusCol: 'BB' },
    { id: 'bot_mi_meizan', title: 'Thi đua Tổng Sản Lượng Bột Mì', nameCol: 'BE', bonusCol: 'BI', statusCol: 'BH' },
    { id: 'blk_bk', title: 'Thi đua BK', nameCol: 'BK', bonusCol: 'BP', statusCol: 'BO' },
    { id: 'blk_br', title: 'Thi đua BR', nameCol: 'BR', bonusCol: 'BX', statusCol: 'BW' },
    { id: 'blk_bz', title: 'Thi đua Horeca', nameCol: 'BZ', bonusCol: 'CG', statusCol: 'CF' },
    { id: 'blk_cj', title: 'Thi đua Giặt Xả (CJ)', nameCol: 'CJ', bonusCol: 'CQ', statusCol: 'CP' },
    { id: 'blk_ct', title: 'Thi đua CT', nameCol: 'CT', bonusCol: 'CZ', statusCol: 'CY' },
    { id: 'blk_db', title: 'Thi đua NCCC HV', nameCol: 'DB', bonusCol: 'DJ', statusCol: 'DF' },
  ];

  const activeConfigs = programConfigs.filter((p) => {
    const d = p.data;
    const isArchived =
      d.archived === true ||
      d.isArchived === true ||
      String(d.status || '').toLowerCase() === 'archived';
    if (isArchived) return false;
    return d.isActive === true || String(d.status || '').toLowerCase() === 'active';
  });

  // If Firestore competition_programs REST is unavailable (0 docs), fall back to live blocks present in Sheet
  const activeSpecs =
    activeConfigs.length > 0
      ? activeConfigs.map((cfg) => {
          const d = cfg.data;
          const cols: any[] = Array.isArray(d.columns) ? d.columns : [];
          const base = defaultCols.find((b) => b.id === cfg.id);
          const nameCol =
            cols.find((c) => c?.role === 'employee_name')?.colLetter?.toUpperCase() ||
            base?.nameCol ||
            cols[0]?.colLetter?.toUpperCase() ||
            'B';
          const bonusCol =
            [...cols].reverse().find((c) => c?.role === 'bonus')?.colLetter?.toUpperCase() ||
            base?.bonusCol ||
            cols[cols.length - 1]?.colLetter?.toUpperCase() ||
            'E';
          const statusCol =
            cols.find((c) => c?.role === 'evaluation')?.colLetter?.toUpperCase() ||
            base?.statusCol;
          return {
            id: cfg.id,
            title: String(d.shortTitle || d.title || base?.title || cfg.id),
            nameCol,
            bonusCol,
            statusCol,
          };
        })
      : defaultCols.filter((spec) =>
          rawRows.some((r) => DEFAULT_EMPLOYEE_ORDER.some((o) => namesMatch(o, cleanEmployeeName(String(r[spec.nameCol] || '')))))
        );

  const byEmployee: Record<string, { totalBonus: number; completedCount: number }> = {};
  for (const name of DEFAULT_EMPLOYEE_ORDER) {
    byEmployee[name] = { totalBonus: 0, completedCount: 0 };
  }

  if (rawRows.length > 0 && activeSpecs.length > 0) {
    for (const spec of activeSpecs) {
      for (const r of rawRows) {
        const rawName = r[spec.nameCol] ? String(r[spec.nameCol]) : '';
        const cleaned = cleanEmployeeName(rawName);
        if (!cleaned || cleaned === '-') continue;
        const lower = cleaned.toLowerCase();
        if (lower.includes('tổng') || lower.includes('cộng') || lower.includes('chỉ tiêu') || lower.includes('nhân viên')) {
          continue;
        }
        const matchedEmp = DEFAULT_EMPLOYEE_ORDER.find((o) => namesMatch(o, cleaned));
        if (!matchedEmp) continue;

        const bonusNum = parseMoneyNum(r[spec.bonusCol]);
        const statusStr = spec.statusCol && r[spec.statusCol] ? String(r[spec.statusCol]).trim() : '';
        const isAchieved =
          bonusNum > 0 ||
          (statusStr !== '' &&
            statusStr !== '-' &&
            !statusStr.toLowerCase().includes('không') &&
            !statusStr.toLowerCase().includes('chưa'));

        byEmployee[matchedEmp].totalBonus += bonusNum;
        if (isAchieved) byEmployee[matchedEmp].completedCount += 1;
      }
    }
  }

  const empEntries = Object.values(byEmployee);
  const grandTotalBonus = empEntries.reduce((sum, e) => sum + e.totalBonus, 0);
  const rewardedEmpCount = empEntries.filter((e) => e.totalBonus > 0).length;

  return {
    activeCount: activeSpecs.length,
    totalEmployees: DEFAULT_EMPLOYEE_ORDER.length,
    rewardedEmpCount,
    grandTotalBonus,
    byEmployee,
    activeTitles: activeSpecs.map((s) => s.title),
  };
}

async function fetchLiveDataset(forceRefresh = false): Promise<{ snapshot: RawDatasetSnapshot; sourceStatus: 'live' | 'cached' }> {
  const now = Date.now();
  if (datasetCache) {
    const age = now - datasetCache.fetchedAt;
    if (!forceRefresh && age < SHEET_CACHE_TTL_MS) {
      return { snapshot: datasetCache, sourceStatus: 'cached' };
    }
    if (forceRefresh && age < MANUAL_REFRESH_COOLDOWN_MS) {
      return { snapshot: datasetCache, sourceStatus: 'cached' };
    }
  }

  const [
    salesCycleDoc,
    compConfigs,
    doanhSoRaw,
    kpiKichHoatRaw,
    tongHopSbRows,
    tongHopTbRows,
    thiDuaRaw,
  ] = await Promise.all([
    fetchFirestoreDoc('app_settings/sales_cycle'),
    fetchFirestoreCollection('competition_programs'),
    fetchWithFallbacks(DEFAULT_SHEET_ID, ['Doanh Số Tháng', 'Doanh so', 'Sheet1']),
    fetchWithFallbacks(DEFAULT_SHEET_ID, ['KPI Kích Hoạt', 'KPI Kich Hoat']),
    fetchWithFallbacks(DEFAULT_SHEET_ID, ['Tổng Hợp SB', 'Tong Hop SB', 'Tổng hợp SB']),
    fetchWithFallbacks(
      DEFAULT_SHEET_ID,
      ['Tổng Hợp TB', 'Tong Hop TB', 'Tổng hợp TB', 'TỔNG HỢP TB', 'Tổng Hợp Trưng Bày'],
      'A1:AZ100'
    ),
    fetchWithFallbacks(DEFAULT_SHEET_ID, [
      'Tổng hợp thi đua',
      'Tổng Hợp Thi Đua',
      'TỔNG HỢP THI ĐUA',
      'TH Thi Đua',
      'CT Thi Đua',
      'Thi Đua',
    ]),
  ]);

  if (!doanhSoRaw.length) {
    if (datasetCache) {
      return { snapshot: datasetCache, sourceStatus: 'cached' };
    }
    throw new Error("Không tải được dữ liệu 'Doanh Số Tháng' từ Google Sheet.");
  }

  // Parse Sales Cycle
  const defaultCycle = getSalesCycleDates(new Date());
  const cycleStartDate = isValidIsoDateRange(salesCycleDoc?.startDate, salesCycleDoc?.endDate)
    ? String(salesCycleDoc!.startDate)
    : defaultCycle.startDate;
  const cycleEndDate = isValidIsoDateRange(salesCycleDoc?.startDate, salesCycleDoc?.endDate)
    ? String(salesCycleDoc!.endDate)
    : defaultCycle.endDate;
  const cycleName = getCycleNameFromStartDate(cycleStartDate, cycleEndDate);

  // Parse Employees & Sales Targets/Actuals + Activation
  const employees: EmployeeStats[] = [];
  for (const row of doanhSoRaw) {
    const keys = Object.keys(row);
    let nameKey =
      keys.find((k) => {
        const l = k.toLowerCase();
        return l.includes('tên nhân viên') || l.includes('nhân viên') || l.includes('họ tên') || l === 'tên nv' || l === 'nv' || l === 'name';
      }) || '';
    if (!nameKey) nameKey = row.B ? 'B' : row.A ? 'A' : 'C';

    const targetKey =
      keys.find((k) => {
        const l = k.toLowerCase();
        return l.includes('chỉ tiêu') || l.includes('target') || l.includes('mục tiêu');
      }) || (keys.includes('C') ? 'C' : '');
    const actualKey =
      keys.find((k) => {
        const l = k.toLowerCase();
        return l.includes('thực hiện') || l.includes('thực đạt') || l.includes('thực tế') || l.includes('actual') || l.includes('đạt được');
      }) || (keys.includes('D') ? 'D' : '');

    const rawName = row[nameKey] ? String(row[nameKey]).trim() : '';
    if (!rawName || rawName.toLowerCase().includes('tổng cộng') || rawName.toLowerCase().includes('total')) {
      continue;
    }
    const empName = cleanEmployeeName(rawName);
    const act = extractActivationForEmployee(empName, kpiKichHoatRaw);
    employees.push({
      name: empName,
      target: parseFlexibleVolume(row[targetKey]),
      actual: parseFlexibleVolume(row[actualKey]),
      ...act,
    });
  }

  const availableEmployees = sortAndFormatEmployeeNames(employees.map((e) => e.name));
  const sectorData = parseSectorsFromTongHopSb(tongHopSbRows, availableEmployees);
  const { cttbData, tuNhienRecords } = parseTongHopTb(tongHopTbRows);
  const competition = parseCompetitionSnapshot(thiDuaRaw, compConfigs);

  // Format dataDate in Vietnam timezone (UTC+7)
  const vnNow = new Date(now + 7 * 60 * 60 * 1000);
  const dd = String(vnNow.getUTCDate()).padStart(2, '0');
  const mm = String(vnNow.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = vnNow.getUTCFullYear();

  const snapshot: RawDatasetSnapshot = {
    fetchedAt: now,
    dataDate: `${dd}/${mm}/${yyyy}`,
    cycleStartDate,
    cycleEndDate,
    cycleName,
    employees,
    availableEmployees,
    sectorData,
    cttbData,
    tuNhienRecords,
    competition,
  };

  datasetCache = snapshot;
  return { snapshot, sourceStatus: 'live' };
}

function buildWidgetSummary(
  snapshot: RawDatasetSnapshot,
  selectedEmployee: string,
  user: WidgetTokenPayload,
  sourceStatus: 'live' | 'cached'
) {
  const isAll = selectedEmployee === 'Tất cả';
  const filteredEmps = isAll
    ? snapshot.employees
    : snapshot.employees.filter((e) => namesMatch(e.name, selectedEmployee));

  // 1. Sales KPIs (exact KPICards.tsx logic)
  const totalTarget = filteredEmps.reduce((s, e) => s + (e.target || 0), 0);
  const totalActual = filteredEmps.reduce((s, e) => s + (e.actual || 0), 0);
  const difference = totalActual - totalTarget;
  const deficit = Math.max(0, totalTarget - totalActual);
  const isOverachieved = totalActual >= totalTarget;
  let completionRate = totalTarget > 0 ? (totalActual / totalTarget) * 100 : 0;
  if (totalTarget > 0 && totalActual < totalTarget) {
    completionRate = Math.min(99.9, Math.floor(completionRate * 10) / 10);
  }
  completionRate = Number(completionRate.toFixed(1));

  // 2. Cycle metrics (exact cycleHelper.ts logic)
  const vnToday = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const refLocalDate = new Date(vnToday.getUTCFullYear(), vnToday.getUTCMonth(), vnToday.getUTCDate());
  const cycleMetrics = getCycleMetrics(snapshot.cycleStartDate, snapshot.cycleEndDate, refLocalDate);

  // 3. Sector metrics (exact HomeOverview.tsx logic)
  const sectorItems = FMCG_SECTORS.map((sector) => {
    let target = 0;
    let actual = 0;
    if (isAll) {
      Object.values(snapshot.sectorData).forEach((empMap) => {
        if (empMap[sector]) {
          target += empMap[sector].target || 0;
          actual += empMap[sector].actual || 0;
        }
      });
    } else {
      const empKey = Object.keys(snapshot.sectorData).find((k) => namesMatch(k, selectedEmployee));
      if (empKey && snapshot.sectorData[empKey]?.[sector]) {
        target = snapshot.sectorData[empKey][sector].target || 0;
        actual = snapshot.sectorData[empKey][sector].actual || 0;
      }
    }
    let rate = target > 0 ? (actual / target) * 100 : 0;
    if (target > 0 && actual < target) {
      rate = Math.min(99.9, Math.floor(rate * 10) / 10);
    }
    rate = Number(rate.toFixed(1));
    return {
      category: sector,
      target: Number(target.toFixed(2)),
      actual: Number(actual.toFixed(2)),
      completionRate: rate,
      onPace: target > 0 && rate >= cycleMetrics.percentage,
    };
  });
  const onPaceCount = sectorItems.filter((s) => s.onPace).length;
  const slowTop3 = [...sectorItems].sort((a, b) => a.completionRate - b.completionRate).slice(0, 3);

  // 4. Activation metrics (exact HomeOverview.tsx logic)
  const act = filteredEmps.reduce(
    (acc, next) => {
      acc.k3T += next.k3Target || 0;
      acc.k3A += next.k3Actual || 0;
      acc.k4T += next.k4Target || 0;
      acc.k4A += next.k4Actual || 0;
      if (normStr(next.name).includes('tuan')) {
        const hrcT = next.khmhThangTarget > 0 ? next.khmhThangTarget : 110;
        const hrcA = next.khmhThangActual > 0 ? next.khmhThangActual : 85;
        acc.hrcT += hrcT;
        acc.hrcA += hrcA;
      }
      acc.khT += next.khTarget || 0;
      acc.khA += next.khActual || 0;
      return acc;
    },
    { k3T: 0, k3A: 0, k4T: 0, k4A: 0, hrcT: 0, hrcA: 0, khT: 0, khA: 0 }
  );
  const actPct = (actual: number, target: number) => {
    if (target <= 0) return 0;
    const raw = (actual / target) * 100;
    return Number((target - actual > 0 ? Math.min(raw, 99) : raw).toFixed(1));
  };

  // 5. Paid CTTB display (exact HomeOverview.tsx logic)
  let cttbParticipants = 0;
  let cttbAchieved = 0;
  let cttbNoPhotos = 0;
  Object.entries(snapshot.cttbData).forEach(([empName, progMap]) => {
    if (!isAll && !namesMatch(empName, selectedEmployee)) return;
    const seen = new Set<string>();
    Object.entries(progMap).forEach(([progName, stats]) => {
      if (progName.toLowerCase().includes('tự nhiên') || progName.toLowerCase().includes('tu nhien')) return;
      const canon = getProgramCategory(progName) || progName.trim().toLowerCase();
      if (seen.has(canon)) return;
      seen.add(canon);
      cttbParticipants += Math.max(0, stats.khThamGia || 0);
      cttbAchieved += Math.max(0, stats.khDat || 0);
      cttbNoPhotos += Math.max(0, stats.khKhongBoAnh || 0);
    });
  });

  // 6. Natural display
  let tnParticipants = 0;
  let tnAchieved = 0;
  let tnNoPhotos = 0;
  if (isAll) {
    snapshot.tuNhienRecords.forEach((rec) => {
      tnParticipants += Math.max(0, rec.khThamGia || 0);
      tnAchieved += Math.max(0, rec.khDat || 0);
      tnNoPhotos += Math.max(0, rec.khKhongBoAnh || 0);
    });
  } else {
    const match = snapshot.tuNhienRecords.find((r) => namesMatch(r.employeeName, selectedEmployee));
    if (match) {
      tnParticipants = Math.max(0, match.khThamGia || 0);
      tnAchieved = Math.max(0, match.khDat || 0);
      tnNoPhotos = Math.max(0, match.khKhongBoAnh || 0);
    }
  }

  // 7. Competition summary
  let empCompletedCount = 0;
  let empTotalBonus = 0;
  if (!isAll) {
    const empKey = Object.keys(snapshot.competition.byEmployee).find((k) => namesMatch(k, selectedEmployee));
    if (empKey) {
      empCompletedCount = snapshot.competition.byEmployee[empKey].completedCount;
      empTotalBonus = snapshot.competition.byEmployee[empKey].totalBonus;
    }
  }

  return {
    user: {
      email: user.sub,
      role: user.role,
      displayName: user.displayName,
      mappedEmployee: user.mappedEmployee,
      isSupervisor: user.isSupervisor,
      isEmployeeView: user.isEmployeeView,
    },
    scope: {
      selectedEmployee,
      availableEmployees: user.isSupervisor ? ['Tất cả', ...snapshot.availableEmployees] : [user.mappedEmployee],
    },
    meta: {
      dataDate: snapshot.dataDate,
      updatedAt: new Date(snapshot.fetchedAt).toISOString(),
      sourceStatus,
    },
    cycle: {
      name: snapshot.cycleName,
      startDate: cycleMetrics.startDate,
      endDate: cycleMetrics.endDate,
      startDateVN: formatDateToVN(cycleMetrics.startDate),
      endDateVN: formatDateToVN(cycleMetrics.endDate),
      currentDayNum: cycleMetrics.currentDayNum,
      totalDays: cycleMetrics.totalDays,
      remainingWorkDays: cycleMetrics.remainingWorkDays,
      percentage: cycleMetrics.percentage,
    },
    sales: {
      totalTarget,
      totalActual,
      difference,
      deficit,
      isOverachieved,
      completionRate,
      formattedTarget: formatVND(totalTarget),
      formattedActual: formatVND(totalActual),
      formattedDelta: isOverachieved ? `+${formatVND(difference)}` : `-${formatVND(deficit)}`,
    },
    sectors: {
      onPaceCount,
      totalCount: sectorItems.length,
      slowTop3,
      items: sectorItems,
    },
    activation: {
      k3: { target: act.k3T, actual: act.k3A, percentage: actPct(act.k3A, act.k3T) },
      k4: { target: act.k4T, actual: act.k4A, percentage: actPct(act.k4A, act.k4T) },
      khChuan: { target: act.khT, actual: act.khA, percentage: actPct(act.khA, act.khT), visible: act.khT > 0 },
      hrc: {
        target: act.hrcT,
        actual: act.hrcA,
        percentage: actPct(act.hrcA, act.hrcT),
        visible: act.hrcT > 0 || normStr(selectedEmployee).includes('tuan'),
      },
    },
    display: {
      totalParticipants: cttbParticipants,
      totalAchieved: cttbAchieved,
      totalNoPhotos: cttbNoPhotos,
      rate: cttbParticipants > 0 ? Number(((cttbAchieved / cttbParticipants) * 100).toFixed(1)) : 0,
    },
    naturalDisplay: {
      khThamGia: tnParticipants,
      khDat: tnAchieved,
      khKhongBoAnh: tnNoPhotos,
      rate: tnParticipants > 0 ? Number(((tnAchieved / tnParticipants) * 100).toFixed(1)) : 0,
    },
    competition: {
      activeCount: snapshot.competition.activeCount,
      rewardedEmpCount: snapshot.competition.rewardedEmpCount,
      totalEmployees: snapshot.competition.totalEmployees,
      grandTotalBonus: snapshot.competition.grandTotalBonus,
      employeeCompletedCount: empCompletedCount,
      employeeTotalBonus: empTotalBonus,
    },
    deepLinks: {
      baseUrl: DEFAULT_APP_BASE_URL,
      trangChu: `${DEFAULT_APP_BASE_URL}/?tab=trangchu`,
      doanhSo: `${DEFAULT_APP_BASE_URL}/?tab=doanhso`,
      kichHoat: `${DEFAULT_APP_BASE_URL}/?tab=kichhoat`,
      trungBay: `${DEFAULT_APP_BASE_URL}/?tab=trungbay`,
      thiDua: `${DEFAULT_APP_BASE_URL}/?tab=thidua`,
      chamCong: `${DEFAULT_APP_BASE_URL}/?tab=chamcong`,
    },
  };
}

// ---------------------------------------------------------------------------
// CORS Guard for Widget API (never wildcard on authenticated routes)
// ---------------------------------------------------------------------------

const ALLOWED_ORIGINS = new Set(
  [
    DEFAULT_APP_BASE_URL,
    'https://sale-update-723348388247.asia-southeast1.run.app',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ].filter(Boolean)
);

export function applyWidgetCors(req: Request, res: Response, next: () => void) {
  const origin = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  if (typeof origin === 'string' && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  }
  if (req.method === 'OPTIONS') {
    res.status(origin && !ALLOWED_ORIGINS.has(origin) ? 403 : 204).end();
    return;
  }
  next();
}

// ---------------------------------------------------------------------------
// Express Route Handlers
// ---------------------------------------------------------------------------

export async function handleWidgetLogin(req: Request, res: Response) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(ip, 20, 60_000)) {
      return res.status(429).json({ ok: false, error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau 1 phút.' });
    }
    const authResult = await authenticateCredentials(req.body?.email, req.body?.password);
    if (!authResult.ok) {
      const fail = authResult as { ok: false; status: number; error: string };
      return res.status(fail.status).json({ ok: false, error: fail.error });
    }
    const issued = buildTokenForUser(authResult.user);
    return res.status(200).json({
      ok: true,
      token: issued.token,
      expiresAt: issued.expiresAt,
      user: {
        email: issued.payload.sub,
        role: issued.payload.role,
        displayName: issued.payload.displayName,
        mappedEmployee: issued.payload.mappedEmployee,
        isSupervisor: issued.payload.isSupervisor,
        isEmployeeView: issued.payload.isEmployeeView,
      },
    });
  } catch {
    return res.status(500).json({ ok: false, error: 'Lỗi hệ thống khi xác thực widget.' });
  }
}

export async function handleWidgetPair(req: Request, res: Response) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(ip, 15, 60_000)) {
      return res.status(429).json({ ok: false, error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau 1 phút.' });
    }
    const authResult = await authenticateCredentials(req.body?.email, req.body?.password);
    if (!authResult.ok) {
      const fail = authResult as { ok: false; status: number; error: string };
      return res.status(fail.status).json({ ok: false, error: fail.error });
    }
    const code = base64UrlEncode(crypto.randomBytes(24));
    const expiresAt = Date.now() + PAIRING_CODE_TTL_MS;
    pairingCodes.set(sha256Hex(code), { user: authResult.user, expiresAt });

    return res.status(200).json({
      ok: true,
      code,
      expiresAt: new Date(expiresAt).toISOString(),
      deepLink: `saleupdate://pair?code=${encodeURIComponent(code)}&server=${encodeURIComponent(DEFAULT_APP_BASE_URL)}`,
      serverUrl: DEFAULT_APP_BASE_URL,
    });
  } catch {
    return res.status(500).json({ ok: false, error: 'Không thể tạo mã ghép nối widget.' });
  }
}

export async function handleWidgetExchange(req: Request, res: Response) {
  try {
    pruneMemoryStores();
    const ip = getClientIp(req);
    if (!checkRateLimit(ip, 20, 60_000)) {
      return res.status(429).json({ ok: false, error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau 1 phút.' });
    }
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!code || code.length < 16 || code.length > 128) {
      return res.status(400).json({ ok: false, error: 'Mã ghép nối không hợp lệ.' });
    }
    const hash = sha256Hex(code);
    const entry = pairingCodes.get(hash);
    if (!entry || entry.expiresAt <= Date.now()) {
      pairingCodes.delete(hash);
      return res.status(401).json({ ok: false, error: 'Mã ghép nối đã hết hạn hoặc không tồn tại.' });
    }
    // Single-use: consume immediately
    pairingCodes.delete(hash);

    // Re-check locked status against live permissions
    const livePerms = await loadLivePermissions(true);
    const latestUser = livePerms.find((p) => p.email === entry.user.email);
    if (!latestUser || latestUser.locked) {
      return res.status(403).json({ ok: false, error: 'Tài khoản không còn hợp lệ hoặc đã bị khóa.' });
    }

    const issued = buildTokenForUser(latestUser);
    return res.status(200).json({
      ok: true,
      token: issued.token,
      expiresAt: issued.expiresAt,
      user: {
        email: issued.payload.sub,
        role: issued.payload.role,
        displayName: issued.payload.displayName,
        mappedEmployee: issued.payload.mappedEmployee,
        isSupervisor: issued.payload.isSupervisor,
        isEmployeeView: issued.payload.isEmployeeView,
      },
    });
  } catch {
    return res.status(500).json({ ok: false, error: 'Không thể hoàn tất ghép nối widget.' });
  }
}

export function handleWidgetLogout(req: Request, res: Response) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ ok: false, error: 'Thiếu phiên đăng nhập.' });
  }
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ ok: false, error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
  }
  revokedJtis.set(payload.jti, payload.exp);
  return res.status(200).json({ ok: true });
}

export async function handleWidgetSummary(req: Request, res: Response) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ ok: false, error: 'Vui lòng đăng nhập để xem dữ liệu widget.' });
    }
    const payload = verifyToken(token);
    if (!payload) {
      return res.status(401).json({ ok: false, error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' });
    }

    // Re-check live lock status to immediately deny revoked/locked users
    const livePerms = await loadLivePermissions(false);
    const liveUser = livePerms.find((p) => p.email === payload.sub);
    if (liveUser?.locked) {
      revokedJtis.set(payload.jti, payload.exp);
      return res.status(403).json({ ok: false, error: 'Tài khoản đã bị khóa.' });
    }

    const requestedEmp =
      typeof req.query.employee === 'string' ? req.query.employee.trim() : '';

    // Strict RBAC enforcement
    let effectiveEmployee = 'Tất cả';
    if (payload.isEmployeeView) {
      if (!payload.mappedEmployee) {
        return res.status(403).json({ ok: false, error: 'Tài khoản chưa được gán nhân viên.' });
      }
      if (requestedEmp && !namesMatch(requestedEmp, payload.mappedEmployee)) {
        return res.status(403).json({
          ok: false,
          error: 'Bạn chỉ được phép xem dữ liệu cá nhân của mình.',
        });
      }
      effectiveEmployee = payload.mappedEmployee;
    } else if (requestedEmp && requestedEmp !== 'Tất cả') {
      effectiveEmployee = requestedEmp;
    }

    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const { snapshot, sourceStatus } = await fetchLiveDataset(forceRefresh);

    // Ensure supervisor employee selection is valid (fallback to 'Tất cả' if unknown)
    if (payload.isSupervisor && effectiveEmployee !== 'Tất cả') {
      const validEmp = snapshot.availableEmployees.find((e) => namesMatch(e, effectiveEmployee));
      if (!validEmp) {
        return res.status(400).json({ ok: false, error: 'Không tìm thấy nhân viên được chọn.' });
      }
      effectiveEmployee = validEmp;
    }

    const summary = buildWidgetSummary(snapshot, effectiveEmployee, payload, sourceStatus);
    return res.status(200).json({ ok: true, ...summary });
  } catch (err: any) {
    console.error('[Widget] Summary error:', err?.message || 'unknown');
    return res.status(502).json({
      ok: false,
      error: 'Chưa thể đồng bộ dữ liệu từ hệ thống. Vui lòng thử lại sau.',
    });
  }
}
