import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  RefreshCw,
  ExternalLink,
  AlertTriangle,
  BarChart3,
  Store,
  Info,
  Copy,
  Check,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  X,
} from 'lucide-react';
import { formatPercent } from '../utils/formatters';
import { ZaloIcon } from './ZaloShareImageModal';
import { useAppTheme } from '../theme/themeConfig';
import { TetCardAccent } from './TetThemeAssets';

export type TrackingNppName =
  | 'Điện Biên'
  | 'Định Nhuận'
  | 'Hà Trung'
  | 'Hưng Thịnh'
  | 'Long Anh PY'
  | 'Long Anh VY'
  | 'Thu Hiền TP'
  | 'Trí Đức';

export const TRACKING_NPP_LIST: readonly TrackingNppName[] = [
  'Điện Biên',
  'Định Nhuận',
  'Hà Trung',
  'Hưng Thịnh',
  'Long Anh PY',
  'Long Anh VY',
  'Thu Hiền TP',
  'Trí Đức',
];

export const TRACKING_CTTB_LIST = [
  'Thuê Kệ',
  'Gạo',
  'Nước Rửa Chén',
  'Giặt Xả',
  'Trà VINATEA',
  'NDFC',
  'Sữa MDF',
  'Mắm 584NT',
  'Core Meizan',
] as const;

export type TrackingCttbName = (typeof TRACKING_CTTB_LIST)[number];

export const TRACKING_SALES_PRODUCTS = [
  'Nước Tương',
  'Tương Ớt & Tương Sốt',
  'Hạt Nêm',
  'Bột Ngọt',
  'Tổng Sản Lượng',
] as const;

export type TrackingSalesProduct = (typeof TRACKING_SALES_PRODUCTS)[number];

export interface SalesTrackingRow {
  npp: TrackingNppName;
  target: number;
  actual: number;
}

export interface DisplayTrackingRow {
  npp: TrackingNppName;
  target: number;
  achieved: number;
  photo: number;
  failedPhoto?: number;
  notDeployed?: boolean;
}

export interface NaturalTrackingRow {
  npp: TrackingNppName;
  target: number;
  photo: number;
}

export interface TrackingDataset {
  salesByProduct: Record<TrackingSalesProduct, SalesTrackingRow[]>;
  salesAll: SalesTrackingRow[];
  salesAllTotalOverride?: { target: number; actual: number };
  hatNem: SalesTrackingRow[];
  hatNemTotalOverride?: { target: number; actual: number };
  cttb: DisplayTrackingRow[];
  cttbAchievedFailedPhoto: { count: number; rate: number };
  cttbByProgram: Partial<Record<TrackingCttbName, DisplayTrackingRow[]>>;
  mam584: DisplayTrackingRow[];
  natural: NaturalTrackingRow[];
  sheetSelectedCttb: TrackingCttbName;
}

const SNAPSHOT_MAM584: DisplayTrackingRow[] = [
  { npp: 'Điện Biên', target: 6, achieved: 1, photo: 6, failedPhoto: 0 },
  { npp: 'Định Nhuận', target: 14, achieved: 6, photo: 14, failedPhoto: 0 },
  { npp: 'Hà Trung', target: 52, achieved: 12, photo: 37, failedPhoto: 8 },
  { npp: 'Hưng Thịnh', target: 8, achieved: 0, photo: 6, failedPhoto: 0 },
  { npp: 'Long Anh PY', target: 0, achieved: 0, photo: 0, failedPhoto: 0, notDeployed: true },
  { npp: 'Long Anh VY', target: 0, achieved: 0, photo: 0, failedPhoto: 0, notDeployed: true },
  { npp: 'Thu Hiền TP', target: 4, achieved: 3, photo: 4, failedPhoto: 0 },
  { npp: 'Trí Đức', target: 3, achieved: 2, photo: 2, failedPhoto: 0 },
];

const SNAPSHOT_SUA_MDF: DisplayTrackingRow[] = [
  { npp: 'Điện Biên', target: 0, achieved: 0, photo: 0, failedPhoto: 0, notDeployed: true },
  { npp: 'Định Nhuận', target: 0, achieved: 0, photo: 0, failedPhoto: 0, notDeployed: true },
  { npp: 'Hà Trung', target: 22, achieved: 10, photo: 21, failedPhoto: 0 },
  { npp: 'Hưng Thịnh', target: 0, achieved: 0, photo: 0, failedPhoto: 0, notDeployed: true },
  { npp: 'Long Anh PY', target: 9, achieved: 4, photo: 4, failedPhoto: 0 },
  { npp: 'Long Anh VY', target: 13, achieved: 4, photo: 13, failedPhoto: 0 },
  { npp: 'Thu Hiền TP', target: 0, achieved: 0, photo: 0, failedPhoto: 0, notDeployed: true },
  { npp: 'Trí Đức', target: 0, achieved: 0, photo: 0, failedPhoto: 0, notDeployed: true },
];

const SNAPSHOT_TRACKING_DATA: TrackingDataset = {
  salesByProduct: {
    'Nước Tương': [
      { npp: 'Điện Biên', target: 2.28, actual: 0.02 }, { npp: 'Định Nhuận', target: 2.20, actual: 0.19 },
      { npp: 'Hà Trung', target: 5.72, actual: 0.88 }, { npp: 'Hưng Thịnh', target: 1.81, actual: 0.14 },
      { npp: 'Long Anh PY', target: 2.37, actual: 0.89 }, { npp: 'Long Anh VY', target: 5.07, actual: 1.15 },
      { npp: 'Thu Hiền TP', target: 0.88, actual: 0.51 }, { npp: 'Trí Đức', target: 0.57, actual: 0.56 },
    ],
    'Tương Ớt & Tương Sốt': [
      { npp: 'Điện Biên', target: 6.61, actual: 0.48 }, { npp: 'Định Nhuận', target: 8.11, actual: 0.92 },
      { npp: 'Hà Trung', target: 4.62, actual: 2.40 }, { npp: 'Hưng Thịnh', target: 5.51, actual: 1.97 },
      { npp: 'Long Anh PY', target: 5.13, actual: 2.69 }, { npp: 'Long Anh VY', target: 7.17, actual: 4.94 },
      { npp: 'Thu Hiền TP', target: 6.95, actual: 6.55 }, { npp: 'Trí Đức', target: 5.04, actual: 4.66 },
    ],
    'Hạt Nêm': [
      { npp: 'Điện Biên', target: 2.18, actual: 0.32 }, { npp: 'Định Nhuận', target: 6.53, actual: 0.78 },
      { npp: 'Hà Trung', target: 8.46, actual: 4.14 }, { npp: 'Hưng Thịnh', target: 2.07, actual: 1.13 },
      { npp: 'Long Anh PY', target: 5.07, actual: 3.37 }, { npp: 'Long Anh VY', target: 6.14, actual: 3.63 },
      { npp: 'Thu Hiền TP', target: 1.85, actual: 1.97 }, { npp: 'Trí Đức', target: 1.56, actual: 2.01 },
    ],
    'Bột Ngọt': [
      { npp: 'Điện Biên', target: 1.52, actual: 0.44 }, { npp: 'Định Nhuận', target: 3.67, actual: 0.92 },
      { npp: 'Hà Trung', target: 5.42, actual: 4.86 }, { npp: 'Hưng Thịnh', target: 1.49, actual: 0.56 },
      { npp: 'Long Anh PY', target: 2.48, actual: 2.09 }, { npp: 'Long Anh VY', target: 2.67, actual: 2.32 },
      { npp: 'Thu Hiền TP', target: 2.32, actual: 4.53 }, { npp: 'Trí Đức', target: 1.83, actual: 3.41 },
    ],
    'Tổng Sản Lượng': [
      { npp: 'Điện Biên', target: 12.59, actual: 1.26 }, { npp: 'Định Nhuận', target: 20.51, actual: 2.81 },
      { npp: 'Hà Trung', target: 24.22, actual: 12.27 }, { npp: 'Hưng Thịnh', target: 10.88, actual: 3.79 },
      { npp: 'Long Anh PY', target: 15.05, actual: 9.04 }, { npp: 'Long Anh VY', target: 21.05, actual: 12.04 },
      { npp: 'Thu Hiền TP', target: 12.00, actual: 13.56 }, { npp: 'Trí Đức', target: 8.99, actual: 10.63 },
    ],
  },
  salesAll: [
    { npp: 'Điện Biên', target: 12.59, actual: 7.58 },
    { npp: 'Định Nhuận', target: 20.51, actual: 18.58 },
    { npp: 'Hà Trung', target: 24.22, actual: 12.27 },
    { npp: 'Hưng Thịnh', target: 10.88, actual: 4.65 },
    { npp: 'Long Anh PY', target: 15.05, actual: 5.4 },
    { npp: 'Long Anh VY', target: 21.05, actual: 6.66 },
    { npp: 'Thu Hiền TP', target: 12, actual: 13.56 },
    { npp: 'Trí Đức', target: 8.99, actual: 9.96 },
  ],
  salesAllTotalOverride: { target: 125.29, actual: 78.67 },
  hatNem: [
    { npp: 'Điện Biên', target: 2.18, actual: 1.88 },
    { npp: 'Định Nhuận', target: 6.53, actual: 6.49 },
    { npp: 'Hà Trung', target: 8.46, actual: 4.14 },
    { npp: 'Hưng Thịnh', target: 2.07, actual: 1.39 },
    { npp: 'Long Anh PY', target: 5.07, actual: 1.78 },
    { npp: 'Long Anh VY', target: 6.14, actual: 1.86 },
    { npp: 'Thu Hiền TP', target: 1.85, actual: 1.97 },
    { npp: 'Trí Đức', target: 1.56, actual: 1.92 },
  ],
  hatNemTotalOverride: { target: 33.86, actual: 21.42 },
  cttb: [
    { npp: 'Điện Biên', target: 257, achieved: 46, photo: 209, failedPhoto: 67 },
    { npp: 'Định Nhuận', target: 600, achieved: 407, photo: 598, failedPhoto: 85 },
    { npp: 'Hà Trung', target: 1401, achieved: 413, photo: 1198, failedPhoto: 358 },
    { npp: 'Hưng Thịnh', target: 178, achieved: 57, photo: 165, failedPhoto: 25 },
    { npp: 'Long Anh PY', target: 611, achieved: 225, photo: 514, failedPhoto: 168 },
    { npp: 'Long Anh VY', target: 661, achieved: 182, photo: 559, failedPhoto: 176 },
    { npp: 'Thu Hiền TP', target: 414, achieved: 336, photo: 414, failedPhoto: 24 },
    { npp: 'Trí Đức', target: 210, achieved: 96, photo: 189, failedPhoto: 51 },
  ],
  cttbAchievedFailedPhoto: { count: 954, rate: 22.02 },
  cttbByProgram: {
    'Sữa MDF': SNAPSHOT_SUA_MDF,
    'Mắm 584NT': SNAPSHOT_MAM584,
  },
  mam584: SNAPSHOT_MAM584,
  natural: [
    { npp: 'Điện Biên', target: 621, photo: 7 },
    { npp: 'Định Nhuận', target: 1174, photo: 148 },
    { npp: 'Hà Trung', target: 1682, photo: 42 },
    { npp: 'Hưng Thịnh', target: 381, photo: 0 },
    { npp: 'Long Anh PY', target: 1014, photo: 41 },
    { npp: 'Long Anh VY', target: 1032, photo: 62 },
    { npp: 'Thu Hiền TP', target: 811, photo: 44 },
    { npp: 'Trí Đức', target: 629, photo: 3 },
  ],
  sheetSelectedCttb: 'Gạo',
};

const TRACKING_SHEET_ID = '1Pf5vEINZQ8VqV8ZuK42aiRO7ZiK-7K_0pUHMB-LzlI8';
const TRACKING_SUMMARY_GID = '1981872848';
const TRACKING_RAW_DISPLAY_GID = '1725910709';
const TRACKING_MAP_GID = '1000555072';
const TRACKING_SALES_DATABASE_GID = '2061990528';

const TRACKING_SUMMARY_CSV_URL = 'https://docs.google.com/spreadsheets/d/' + TRACKING_SHEET_ID + '/export?format=csv&gid=' + TRACKING_SUMMARY_GID;
const TRACKING_RAW_DISPLAY_CSV_URL = 'https://docs.google.com/spreadsheets/d/' + TRACKING_SHEET_ID + '/export?format=csv&gid=' + TRACKING_RAW_DISPLAY_GID;
const TRACKING_MAP_CSV_URL = 'https://docs.google.com/spreadsheets/d/' + TRACKING_SHEET_ID + '/export?format=csv&gid=' + TRACKING_MAP_GID;
const TRACKING_SALES_DATABASE_CSV_URL = 'https://docs.google.com/spreadsheets/d/' + TRACKING_SHEET_ID + '/export?format=csv&gid=' + TRACKING_SALES_DATABASE_GID;

function stripAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeNppName(raw: string | undefined | null): TrackingNppName | null {
  if (!raw) return null;
  const cleaned = stripAccents(raw);
  if (cleaned === 'long ang vy' || cleaned === 'long anh vy') return 'Long Anh VY';
  if (cleaned === 'long anh py') return 'Long Anh PY';
  if (cleaned === 'dien bien') return 'Điện Biên';
  if (cleaned === 'dinh nhuan') return 'Định Nhuận';
  if (cleaned === 'ha trung') return 'Hà Trung';
  if (cleaned === 'hung thinh') return 'Hưng Thịnh';
  if (cleaned === 'thu hien tp') return 'Thu Hiền TP';
  if (cleaned === 'tri duc') return 'Trí Đức';
  for (const npp of TRACKING_NPP_LIST) {
    if (cleaned === stripAccents(npp)) return npp;
  }
  return null;
}

function normalizeCttbName(raw: string | undefined | null): TrackingCttbName | null {
  if (!raw) return null;
  const cleaned = stripAccents(raw);
  for (const prog of TRACKING_CTTB_LIST) {
    if (cleaned === stripAccents(prog)) return prog;
  }
  return null;
}

function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows;
}

function parseCsvNumber(raw: string | undefined, expectInteger: boolean): number | null {
  if (!raw) return null;
  const s = raw.trim().replace(/\s+/g, '');
  if (!s || s === '-' || s === '—') return null;

  const cleaned = s.replace(/[^\d.,-]/g, '');
  if (!cleaned) return null;

  if (expectInteger) {
    if (/^-?\d{1,3}([.,]\d{3})+$/.test(cleaned)) {
      const n = Number(cleaned.replace(/[.,]/g, ''));
      return Number.isFinite(n) ? n : null;
    }
    const n = Number(cleaned.replace(/,/g, '.'));
    return Number.isFinite(n) ? Math.round(n) : null;
  }

  if (cleaned.includes(',') && cleaned.includes('.')) {
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    const normalized =
      lastComma > lastDot
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned.replace(/,/g, '');
    const n = Number(normalized);
    return Number.isFinite(n) ? n : null;
  }
  if (cleaned.includes(',')) {
    const n = Number(cleaned.replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function normalizeSalesProduct(raw: string | undefined | null): TrackingSalesProduct | null {
  if (!raw) return null;
  const cleaned = stripAccents(raw);
  if (cleaned.includes('tuong ot') || cleaned.includes('tuong sot')) {
    return 'Tương Ớt & Tương Sốt';
  }
  return TRACKING_SALES_PRODUCTS.find((product) => stripAccents(product) === cleaned) || null;
}

interface ParsedSalesValuesCsv {
  values: Record<TrackingSalesProduct, Map<TrackingNppName, number>>;
}

interface ParsedSalesTargetsCsv {
  targets: Record<TrackingSalesProduct, Map<TrackingNppName, number>>;
}

function createSalesValueMaps(): Record<TrackingSalesProduct, Map<TrackingNppName, number>> {
  const result = {} as Record<TrackingSalesProduct, Map<TrackingNppName, number>>;
  for (const product of TRACKING_SALES_PRODUCTS) result[product] = new Map();
  return result;
}

function parseSalesDatabaseCsv(csvText: string): ParsedSalesValuesCsv | null {
  const matrix = parseCsvMatrix(csvText);
  const headerIndex = matrix.findIndex((row) => {
    const headers = row.map((cell) => stripAccents(cell));
    return headers.some((header) => header.includes('trong luong')) &&
      headers.some((header) => header === 'doi ban hang') &&
      headers.some((header) => header === 'san pham') &&
      headers.some((header) => header === 'nganh hang');
  });
  if (headerIndex < 0) return null;

  const headers = matrix[headerIndex].map((cell) => stripAccents(cell));
  const weightIdx = headers.findIndex((header) => header.includes('trong luong'));
  const nppIdx = headers.findIndex((header) => header === 'doi ban hang');
  const productIdx = headers.findIndex((header) => header === 'san pham');
  const sectorIdx = headers.findIndex((header) => header === 'nganh hang');
  const values = createSalesValueMaps();
  const addValue = (product: TrackingSalesProduct, npp: TrackingNppName, value: number) => {
    const productValues = values[product];
    productValues.set(npp, (productValues.get(npp) || 0) + value);
  };
  let matchedRows = 0;

  for (let rowIndex = headerIndex + 1; rowIndex < matrix.length; rowIndex++) {
    const row = matrix[rowIndex];
    const npp = normalizeNppName(row[nppIdx]);
    const weight = parseCsvNumber(row[weightIdx], false);
    if (!npp || weight === null) continue;

    const product = normalizeSalesProduct(row[productIdx]);
    const sector = stripAccents(row[sectorIdx] || '');
    if (product && product !== 'Tổng Sản Lượng') {
      addValue(product, npp, weight);
      matchedRows++;
    }
    if (sector === 'ndfc') {
      addValue('Tổng Sản Lượng', npp, weight);
      matchedRows++;
    }
  }

  return matchedRows > 0 ? { values } : null;
}

function parseSalesTargetsCsv(csvText: string): ParsedSalesTargetsCsv | null {
  const matrix = parseCsvMatrix(csvText);
  const headerIndex = matrix.findIndex((row) => {
    const hasNpp = row.some((cell) => stripAccents(cell) === 'doi ban hang');
    const productCount = TRACKING_SALES_PRODUCTS.filter((product) =>
      row.some((cell) => normalizeSalesProduct(cell) === product)
    ).length;
    return hasNpp && productCount === TRACKING_SALES_PRODUCTS.length;
  });
  if (headerIndex < 0) return null;

  const header = matrix[headerIndex];
  const nppIdx = header.map((cell) => stripAccents(cell)).lastIndexOf('doi ban hang');
  const productIndexes = {} as Record<TrackingSalesProduct, number>;
  for (const product of TRACKING_SALES_PRODUCTS) {
    productIndexes[product] = header.map((cell) => normalizeSalesProduct(cell)).lastIndexOf(product);
  }
  const targets = createSalesValueMaps();
  let matchedRows = 0;

  for (let rowIndex = headerIndex + 1; rowIndex < matrix.length; rowIndex++) {
    const row = matrix[rowIndex];
    const npp = normalizeNppName(row[nppIdx]);
    if (!npp) continue;

    let rowMatched = false;
    for (const product of TRACKING_SALES_PRODUCTS) {
      const target = parseCsvNumber(row[productIndexes[product]], false);
      if (target === null) continue;
      targets[product].set(npp, target);
      rowMatched = true;
    }
    if (rowMatched) matchedRows++;
  }

  return matchedRows >= 4 ? { targets } : null;
}

function buildSalesRowsByProduct(
  liveTargets?: ParsedSalesTargetsCsv | null,
  liveValues?: ParsedSalesValuesCsv | null,
  totalSalesRows?: SalesTrackingRow[],
  sheetSelectedSalesProduct?: TrackingSalesProduct,
  sheetSelectedSalesRows?: SalesTrackingRow[]
): Record<TrackingSalesProduct, SalesTrackingRow[]> {
  const result = {} as Record<TrackingSalesProduct, SalesTrackingRow[]>;
  for (const product of TRACKING_SALES_PRODUCTS) {
    result[product] = TRACKING_NPP_LIST.map((npp) => {
      const fallback = SNAPSHOT_TRACKING_DATA.salesByProduct[product].find((row) => row.npp === npp);
      const target = liveTargets ? liveTargets.targets[product].get(npp) ?? 0 : fallback?.target ?? 0;
      const actual = liveValues ? liveValues.values[product].get(npp) ?? 0 : fallback?.actual ?? 0;
      return { npp, target, actual };
    });
  }
  if (
    sheetSelectedSalesProduct &&
    sheetSelectedSalesProduct !== 'Tổng Sản Lượng' &&
    sheetSelectedSalesRows &&
    sheetSelectedSalesRows.length >= 4
  ) {
    result[sheetSelectedSalesProduct] = sheetSelectedSalesRows;
  }
  if (totalSalesRows && totalSalesRows.length > 0) {
    result['Tổng Sản Lượng'] = totalSalesRows;
  }
  return result;
}

interface ParsedSummaryCsv {
  salesAll: SalesTrackingRow[];
  salesAllTotalOverride?: { target: number; actual: number };
  hatNem: SalesTrackingRow[];
  hatNemTotalOverride?: { target: number; actual: number };
  cttbSummary: DisplayTrackingRow[];
  cttbAchievedFailedPhoto: { count: number; rate: number };
  natural: NaturalTrackingRow[];
  sheetSelectedCttb: TrackingCttbName;
  sheetSelectedSalesProduct?: TrackingSalesProduct;
  sheetSelectedSalesRows?: SalesTrackingRow[];
}

function parseSummaryCsv(csvText: string): ParsedSummaryCsv | null {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 3) return null;

  // Cell A15 selects the live product table; rows 17..24 contain its formula-backed NPP results.
  const sheetSelectedSalesProduct = normalizeSalesProduct(matrix[14]?.[0]);
  const salesTableHeader = matrix[15] || [];
  const salesNppIdx = salesTableHeader.findIndex((cell) => ['doi ban hang', 'npp'].includes(stripAccents(cell)));
  const salesTargetIdx = salesTableHeader.findIndex((cell) => stripAccents(cell) === 'chi tieu');
  const salesActualIdx = salesTableHeader.findIndex((cell) => stripAccents(cell) === 'thuc hien');
  const sheetSelectedSalesRows: SalesTrackingRow[] = [];
  if (sheetSelectedSalesProduct && salesNppIdx >= 0 && salesTargetIdx >= 0 && salesActualIdx >= 0) {
    for (const row of matrix.slice(16, 24)) {
      const npp = normalizeNppName(row[salesNppIdx]);
      const target = parseCsvNumber(row[salesTargetIdx], false);
      const actual = parseCsvNumber(row[salesActualIdx], false);
      if (npp && target !== null && actual !== null) sheetSelectedSalesRows.push({ npp, target, actual });
    }
  }

  // Cell A44 (0-indexed row 43, col 0) holds the Sheet's active CTTB dropdown value
  let sheetSelectedCttb: TrackingCttbName =
    normalizeCttbName(matrix[43]?.[0]) || SNAPSHOT_TRACKING_DATA.sheetSelectedCttb;

  type SectionKey = 'salesAll' | 'hatNem' | 'cttb' | 'dynamicA44' | 'natural';
  let currentSection: SectionKey | null = null;

  const salesAllMap = new Map<TrackingNppName, SalesTrackingRow>();
  const hatNemMap = new Map<TrackingNppName, SalesTrackingRow>();
  const cttbMap = new Map<TrackingNppName, DisplayTrackingRow>();
  const naturalMap = new Map<TrackingNppName, NaturalTrackingRow>();

  let salesAllTotalOverride: { target: number; actual: number } | undefined;
  let hatNemTotalOverride: { target: number; actual: number } | undefined;
  let cttbAchievedFailedPhoto: { count: number; rate: number } | undefined;

  let cttbColIdx = { target: 1, achieved: 2, photo: 4, failedCount: 8, failedRate: 9 };

  for (let rowIdx = 0; rowIdx < matrix.length; rowIdx++) {
    // Only inspect summary block (cols 0..9); cols 11+ hold right-side detail lists
    const row = matrix[rowIdx].slice(0, 10);
    const joined = stripAccents(row.join(' '));
    if (!joined) continue;

    // Stop before section "3. THI ĐUA"
    if (
      joined.startsWith('3. thi dua') ||
      joined.includes('thi dua hat nem meizan') ||
      joined.includes('chi tiet thi dua')
    ) {
      break;
    }

    const firstCellNorm = stripAccents(row[0] || '');

    // Detect A44 dynamic CTTB header if located around row 42..46
    const matchedDropdownCttb = normalizeCttbName(row[0]);
    if (matchedDropdownCttb && rowIdx >= 40 && rowIdx <= 48 && currentSection !== 'natural') {
      sheetSelectedCttb = matchedDropdownCttb;
      currentSection = 'dynamicA44';
      continue;
    }

    if (firstCellNorm.includes('hat nem') && !normalizeNppName(row[0])) {
      currentSection = 'hatNem';
      continue;
    }
    if ((firstCellNorm.includes('tu nhien') || firstCellNorm.includes('natural')) && !normalizeNppName(row[0])) {
      currentSection = 'natural';
      continue;
    }
    if ((firstCellNorm.includes('tong hop cac cttb') || firstCellNorm.includes('tong hop trung bay') || firstCellNorm === 'cttb') && !normalizeNppName(row[0])) {
      currentSection = 'cttb';
      continue;
    }
    if ((joined.includes('1. so ban') || firstCellNorm === 'so ban' || firstCellNorm === 'tong san luong') && !normalizeNppName(row[0])) {
      currentSection = 'salesAll';
      continue;
    }

    if ((firstCellNorm === 'doi ban hang' || firstCellNorm === 'npp') && currentSection === 'cttb') {
      const headers = row.map((c) => stripAccents(c));
      const targetIdx = headers.findIndex((h) => h.includes('tham gia') || h === 'chi tieu');
      const achievedIdx = headers.findIndex((h) => h === 'so kh dat' || h.includes('kh dat'));
      const photoIdx = headers.findIndex((h) => h.includes('da co anh') || h === 'co anh');
      cttbColIdx = {
        target: targetIdx >= 1 ? targetIdx : 1,
        achieved: achievedIdx >= 1 ? achievedIdx : 2,
        photo: photoIdx >= 1 ? photoIdx : 4,
        failedCount: 8,
        failedRate: 9,
      };
      continue;
    }

    if (firstCellNorm === 'tong' || firstCellNorm === 'tong cong' || firstCellNorm.startsWith('total')) {
      if (currentSection === 'salesAll') {
        const t = parseCsvNumber(row[1], false);
        const a = parseCsvNumber(row[2], false);
        if (t !== null && a !== null) salesAllTotalOverride = { target: t, actual: a };
      } else if (currentSection === 'hatNem') {
        const t = parseCsvNumber(row[1], false);
        const a = parseCsvNumber(row[2], false);
        if (t !== null && a !== null) hatNemTotalOverride = { target: t, actual: a };
      } else if (currentSection === 'cttb') {
        const failedCnt = parseCsvNumber(row[cttbColIdx.failedCount], true);
        const failedPct = parseCsvNumber(row[cttbColIdx.failedRate], false);
        if (failedCnt !== null && failedPct !== null) {
          cttbAchievedFailedPhoto = { count: failedCnt, rate: failedPct };
        }
      }
      continue;
    }

    // Do not read dynamic A44:J54 table as full CTTB data; it only covers the active A44 selection
    if (currentSection === 'dynamicA44') continue;

    const npp = normalizeNppName(row[0]);
    if (!npp || !currentSection) continue;

    if (currentSection === 'salesAll' || currentSection === 'hatNem') {
      const t = parseCsvNumber(row[1], false);
      const a = parseCsvNumber(row[2], false);
      if (t !== null && a !== null) {
        const targetMap = currentSection === 'salesAll' ? salesAllMap : hatNemMap;
        targetMap.set(npp, { npp, target: t, actual: a });
      }
    } else if (currentSection === 'cttb') {
      const t = parseCsvNumber(row[cttbColIdx.target], true);
      const a = parseCsvNumber(row[cttbColIdx.achieved], true);
      const p = parseCsvNumber(row[cttbColIdx.photo], true);
      const fp = parseCsvNumber(row[cttbColIdx.failedCount], true) ?? 0;
      if (t !== null && a !== null && p !== null) {
        cttbMap.set(npp, { npp, target: t, achieved: a, photo: p, failedPhoto: fp });
      }
    } else if (currentSection === 'natural') {
      const t = parseCsvNumber(row[1], true);
      const p = parseCsvNumber(row[2], true);
      if (t !== null && p !== null) {
        naturalMap.set(npp, { npp, target: t, photo: p });
      }
    }
  }

  const parsedAny =
    salesAllMap.size >= 4 ||
    hatNemMap.size >= 4 ||
    cttbMap.size >= 4 ||
    naturalMap.size >= 4;

  if (!parsedAny) return null;

  return {
    salesAll:
      salesAllMap.size >= 4
        ? TRACKING_NPP_LIST.map((npp) => salesAllMap.get(npp) || SNAPSHOT_TRACKING_DATA.salesAll.find((r) => r.npp === npp)!)
        : SNAPSHOT_TRACKING_DATA.salesAll,
    salesAllTotalOverride:
      salesAllMap.size >= 4 ? salesAllTotalOverride : SNAPSHOT_TRACKING_DATA.salesAllTotalOverride,
    hatNem:
      hatNemMap.size >= 4
        ? TRACKING_NPP_LIST.map((npp) => hatNemMap.get(npp) || SNAPSHOT_TRACKING_DATA.hatNem.find((r) => r.npp === npp)!)
        : SNAPSHOT_TRACKING_DATA.hatNem,
    hatNemTotalOverride:
      hatNemMap.size >= 4 ? hatNemTotalOverride : SNAPSHOT_TRACKING_DATA.hatNemTotalOverride,
    cttbSummary:
      cttbMap.size >= 4
        ? TRACKING_NPP_LIST.map((npp) => cttbMap.get(npp) || SNAPSHOT_TRACKING_DATA.cttb.find((r) => r.npp === npp)!)
        : SNAPSHOT_TRACKING_DATA.cttb,
    cttbAchievedFailedPhoto: cttbAchievedFailedPhoto || SNAPSHOT_TRACKING_DATA.cttbAchievedFailedPhoto,
    natural:
      naturalMap.size >= 4
        ? TRACKING_NPP_LIST.map((npp) => naturalMap.get(npp) || SNAPSHOT_TRACKING_DATA.natural.find((r) => r.npp === npp)!)
        : SNAPSHOT_TRACKING_DATA.natural,
    sheetSelectedCttb,
    sheetSelectedSalesProduct: sheetSelectedSalesRows.length >= 4 ? sheetSelectedSalesProduct || undefined : undefined,
    sheetSelectedSalesRows: sheetSelectedSalesRows.length >= 4 ? sheetSelectedSalesRows : undefined,
  };
}

interface ParsedRawDisplayCsv {
  cttbByProgram: Record<TrackingCttbName, DisplayTrackingRow[]>;
  cttbAll: DisplayTrackingRow[];
  cttbAchievedFailedPhoto: { count: number; rate: number };
}

function parseRawDisplayCsv(csvText: string): ParsedRawDisplayCsv | null {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) return null;

  // Zero-based column structure of hidden tab DATA TRƯNG BÀY (gid=1725910709):
  // L / 11 = "Mã chương trình" (e.g. HOD00152 -> Thuê Kệ when AH is #N/A)
  // M / 12 = "Tên chương trình"
  // Z / 25 = "Đạt sản lượng"
  // AA / 26 = "Tổng số bộ ảnh của KH"
  // AD / 29 = "Đạt hình trưng bày"
  // AG / 32 = "Đội Bán Hàng" (NPP)
  // AH / 33 = "Tên CTTB"
  const COL_L_CODE = 11;
  const COL_M_NAME = 12;
  const COL_Z_ACHIEVED = 25;
  const COL_AA_PHOTO_COUNT = 26;
  const COL_AD_DISPLAY_PASSED = 29;
  const COL_AG_NPP = 32;
  const COL_AH_CTTB = 33;

  const resolveRawDisplayCttb = (colAh: string | undefined, colL: string | undefined, colM: string | undefined): TrackingCttbName | null => {
    const direct = normalizeCttbName(colAh);
    if (direct) return direct;

    const code = (colL || '').trim().toUpperCase();
    if (code === 'HOD00152' || code === 'HOD00127') return 'Thuê Kệ';
    if (code === 'HOD00150') return 'Core Meizan';
    if (code === 'HOD00144') return 'NDFC';
    if (code === 'HOD00130') return 'Nước Rửa Chén';
    if (code === 'HOD00132') return 'Giặt Xả';
    if (code === 'T510900003' || code === 'T510900001') return 'Gạo';
    if (code === 'HOD00142') return 'Mắm 584NT';
    if (code === 'HOD00145') return 'Trà VINATEA';
    if (code === 'HOD00146') return 'Sữa MDF';

    const nameNorm = stripAccents(colM || '');
    if (!nameNorm) return null;
    if (nameNorm.includes('thue ke') || nameNorm.includes('calendar')) return 'Thuê Kệ';
    if (nameNorm.includes('gao')) return 'Gạo';
    if (nameNorm.includes('rua chen')) return 'Nước Rửa Chén';
    if (nameNorm.includes('giat xa')) return 'Giặt Xả';
    if (nameNorm.includes('vinatea')) return 'Trà VINATEA';
    if (nameNorm.includes('ndfc')) return 'NDFC';
    if (nameNorm.includes('sua') || nameNorm.includes('mdf')) return 'Sữa MDF';
    if (nameNorm.includes('mam') || nameNorm.includes('584')) return 'Mắm 584NT';
    if (nameNorm.includes('core meizan') || nameNorm === 'meizan') return 'Core Meizan';
    return null;
  };

  type Acc = { target: number; achieved: number; photo: number; failedPhoto: number };
  const accMap = new Map<TrackingCttbName, Map<TrackingNppName, Acc>>();
  for (const prog of TRACKING_CTTB_LIST) {
    const nppMap = new Map<TrackingNppName, Acc>();
    for (const npp of TRACKING_NPP_LIST) {
      nppMap.set(npp, { target: 0, achieved: 0, photo: 0, failedPhoto: 0 });
    }
    accMap.set(prog, nppMap);
  }

  let matchedRows = 0;

  for (let i = 1; i < matrix.length; i++) {
    const r = matrix[i];
    if (r.length <= COL_AG_NPP) continue;

    const prog = resolveRawDisplayCttb(r[COL_AH_CTTB], r[COL_L_CODE], r[COL_M_NAME]);
    if (!prog) continue;

    const npp = normalizeNppName(r[COL_AG_NPP]);
    if (!npp) continue;

    matchedRows++;
    const cell = accMap.get(prog)!.get(npp)!;

    const zNorm = stripAccents(r[COL_Z_ACHIEVED] || '');
    const adNorm = stripAccents(r[COL_AD_DISPLAY_PASSED] || '');
    const aaVal = parseCsvNumber(r[COL_AA_PHOTO_COUNT], false);

    const isZDat = zNorm === 'dat';
    const isAdDat = adNorm === 'dat';
    // Sheet "SỐ KH ĐẠT" (1.762) counts customers passing BOTH sales (Z="Đạt") and display (AD="Đạt")
    const isAchieved = isZDat && isAdDat;
    const hasPhoto = aaVal !== null && aaVal > 0;
    // "Đạt số nhưng trượt ảnh" (954) is strictly Z="Đạt" & AD="Không Đạt"
    const isFailedPhoto = isZDat && adNorm === 'khong dat';

    cell.target += 1;
    if (isAchieved) cell.achieved += 1;
    if (hasPhoto) cell.photo += 1;
    if (isFailedPhoto) cell.failedPhoto += 1;
  }

  if (matchedRows === 0) return null;

  const cttbByProgram = {} as Record<TrackingCttbName, DisplayTrackingRow[]>;
  const allByNpp = new Map<TrackingNppName, Acc>();
  for (const npp of TRACKING_NPP_LIST) {
    allByNpp.set(npp, { target: 0, achieved: 0, photo: 0, failedPhoto: 0 });
  }

  for (const prog of TRACKING_CTTB_LIST) {
    const nppMap = accMap.get(prog)!;
    cttbByProgram[prog] = TRACKING_NPP_LIST.map((npp) => {
      const c = nppMap.get(npp)!;
      if ((prog === 'Mắm 584NT' || prog === 'Sữa MDF') && c.target === 0) {
        return {
          npp,
          target: 0,
          achieved: 0,
          photo: 0,
          failedPhoto: 0,
          notDeployed: true,
        };
      }
      const tot = allByNpp.get(npp)!;
      tot.target += c.target;
      tot.achieved += c.achieved;
      tot.photo += c.photo;
      tot.failedPhoto += c.failedPhoto;
      return {
        npp,
        target: c.target,
        achieved: c.achieved,
        photo: c.photo,
        failedPhoto: c.failedPhoto,
      };
    });
  }

  let totalTargetAll = 0;
  let totalFailedPhotoAll = 0;
  const cttbAll: DisplayTrackingRow[] = TRACKING_NPP_LIST.map((npp) => {
    const tot = allByNpp.get(npp)!;
    totalTargetAll += tot.target;
    totalFailedPhotoAll += tot.failedPhoto;
    return {
      npp,
      target: tot.target,
      achieved: tot.achieved,
      photo: tot.photo,
      failedPhoto: tot.failedPhoto,
    };
  });

  const failedRate =
    totalTargetAll > 0
      ? Number(((totalFailedPhotoAll / totalTargetAll) * 100).toFixed(2))
      : 0;

  return {
    cttbByProgram,
    cttbAll,
    cttbAchievedFailedPhoto: { count: totalFailedPhotoAll, rate: failedRate },
  };
}

function formatNumber(val: number, decimals: number): string {
  if (!Number.isFinite(val)) return '0';
  const rounded = decimals === 0 ? Math.round(val) : Number(val.toFixed(decimals));
  if (decimals === 0) {
    return rounded.toLocaleString('vi-VN');
  }
  return rounded.toLocaleString('vi-VN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function formatViPercent(val: number, decimals = 1): string {
  if (!Number.isFinite(val)) return `0${decimals > 0 ? `,${'0'.repeat(decimals)}` : ''}%`;
  const rounded = Number(val.toFixed(decimals));
  const fixed = Object.is(rounded, -0) ? (0).toFixed(decimals) : rounded.toFixed(decimals);
  return `${fixed.replace('.', ',')}%`;
}

type CttbSortKey = 'rate' | 'noPhoto';
type SortDirection = 'asc' | 'desc';

function sortCttbRows(
  rows: DisplayTrackingRow[],
  sortKey: CttbSortKey | null,
  sortDir: SortDirection
): DisplayTrackingRow[] {
  if (!sortKey) {
    return [...rows];
  }

  const deployed = rows.filter((r) => !r.notDeployed);
  const notDeployed = rows
    .filter((r) => Boolean(r.notDeployed))
    .sort((a, b) => a.npp.localeCompare(b.npp, 'vi'));

  const sortedDeployed = [...deployed].sort((a, b) => {
    const metricA =
      sortKey === 'rate'
        ? a.target > 0
          ? a.achieved / a.target
          : 0
        : Math.max(0, a.target - a.photo);
    const metricB =
      sortKey === 'rate'
        ? b.target > 0
          ? b.achieved / b.target
          : 0
        : Math.max(0, b.target - b.photo);

    if (metricA !== metricB) {
      return sortDir === 'asc' ? metricA - metricB : metricB - metricA;
    }
    return a.npp.localeCompare(b.npp, 'vi');
  });

  return [...sortedDeployed, ...notDeployed];
}

function buildCttbShareCaption(
  programLabel: string,
  rawRows: DisplayTrackingRow[]
): string {
  const headerLine =
    programLabel.trim().toLocaleLowerCase('vi-VN') === 'tổng hợp cttb'
      ? 'Tiến độ thực hiện Tổng Hợp Các Chương Trình Trưng Bày:'
      : 'Tiến độ thực hiện CTTB ' + programLabel;

  const validRows = rawRows.filter((r) => !r.notDeployed && r.target > 0);
  const sumTarget = validRows.reduce((s, r) => s + r.target, 0);
  const sumAchieved = validRows.reduce((s, r) => s + r.achieved, 0);
  const overallRate = sumTarget > 0 ? (sumAchieved / sumTarget) * 100 : 0;

  if (validRows.length === 0) {
    return [
      headerLine,
      '',
      `- Tiến độ chung của vùng: ${formatViPercent(overallRate, 1)}`,
    ].join('\n');
  }

  // Bỏ qua các đội đạt 100%
  const unachievedRows = validRows.filter((r) => r.achieved < r.target);

  const lowestAchieved = [...unachievedRows]
    .sort((a, b) => {
      const rateA = a.achieved / a.target;
      const rateB = b.achieved / b.target;
      if (rateA !== rateB) return rateA - rateB;
      return a.npp.localeCompare(b.npp, 'vi');
    })
    .slice(0, 3)
    .map((r) => `${r.npp} (${formatViPercent((r.achieved / r.target) * 100, 1)})`)
    .join(', ');

  // Bỏ qua các đội có tỉ lệ chưa có bộ ảnh = 0%
  const missingPhotoRows = validRows.filter((r) => {
    const missing = Math.max(0, r.target - r.photo);
    const rate = (missing / r.target) * 100;
    return missing > 0 && formatViPercent(rate, 1) !== '0,0%';
  });

  const highestNoPhoto = [...missingPhotoRows]
    .sort((a, b) => {
      const rateA = Math.max(0, a.target - a.photo) / a.target;
      const rateB = Math.max(0, b.target - b.photo) / b.target;
      if (rateA !== rateB) return rateB - rateA;
      return a.npp.localeCompare(b.npp, 'vi');
    })
    .slice(0, 3)
    .map(
      (r) =>
        `${r.npp} (${formatViPercent((Math.max(0, r.target - r.photo) / r.target) * 100, 1)})`
    )
    .join(', ');

  const lines = [
    headerLine,
    '',
    `- Tiến độ chung của vùng: ${formatViPercent(overallRate, 1)}`,
  ];

  if (lowestAchieved) {
    lines.push(`- Các đội bán hàng có tỉ lệ ĐẠT TRƯNG BÀY THẤP NHẤT: ${lowestAchieved}`);
  }
  if (highestNoPhoto) {
    lines.push(`- Các đội bán hàng có tỉ lệ CHƯA CÓ ẢNH CAO NHẤT: ${highestNoPhoto}`);
  }

  return lines.join('\n');
}

function buildSalesShareCaption(
  productLabel: TrackingSalesProduct,
  rows: SalesTrackingRow[]
): string {
  const validRows = rows.filter((row) => row.target > 0 && Number.isFinite(row.target) && Number.isFinite(row.actual));
  const totalTarget = validRows.reduce((sum, row) => sum + row.target, 0);
  const totalActual = validRows.reduce((sum, row) => sum + row.actual, 0);
  const overallRate = totalTarget > 0 ? (totalActual / totalTarget) * 100 : 0;
  const lowestTeams = validRows
    .filter((row) => row.actual < row.target)
    .sort((a, b) => {
      const rateA = a.actual / a.target;
      const rateB = b.actual / b.target;
      if (rateA !== rateB) return rateA - rateB;
      return a.npp.localeCompare(b.npp, 'vi');
    })
    .slice(0, 3)
    .map((row) => row.npp + ' (' + formatViPercent((row.actual / row.target) * 100, 1) + ')')
    .join(', ');

  return [
    'Tiến độ thực hiện nhóm sản phẩm ' + productLabel,
    '',
    '- Tiến độ chung của nhóm: ' + formatViPercent(overallRate, 1),
    '- Thống kê 3 đội có tỉ lệ hoàn thành thấp nhất (bỏ qua đội đã đạt từ 100%): ' +
      (lowestTeams || 'Không có đội dưới 100%'),
  ].join('\n');
}

interface HorizontalBarRow {
  npp: TrackingNppName;
  target: number;
  actual: number;
  notDeployed?: boolean;
}

interface HorizontalComparisonChartProps {
  title: string;
  actualLabel: string;
  missingLabel: string;
  targetLabel?: string;
  unitSuffix?: string;
  decimals: number;
  rows: HorizontalBarRow[];
  totalTargetOverride?: number;
  totalActualOverride?: number;
  summaryLabel?: string;
  showSummary?: boolean;
  copyStatus?: 'idle' | 'copied' | 'fallback' | 'error';
  copyMessage?: string | null;
  onCopyImage?: () => void;
  onShareToZalo?: () => void;
}

const SALES_PROGRESS_GRID =
  'grid grid-cols-[72px_62px_minmax(120px,1fr)] sm:grid-cols-[108px_92px_minmax(180px,1fr)] lg:grid-cols-[128px_138px_minmax(240px,1fr)] items-center justify-items-stretch gap-1.5 sm:gap-2.5 lg:gap-3';

const HorizontalComparisonChart: React.FC<HorizontalComparisonChartProps> = ({
  title,
  actualLabel,
  missingLabel,
  targetLabel = 'Chỉ tiêu',
  unitSuffix = '',
  decimals,
  rows,
  totalTargetOverride,
  totalActualOverride,
  summaryLabel = 'Tổng HN3',
  showSummary = true,
  copyStatus = 'idle',
  copyMessage,
  onCopyImage,
  onShareToZalo,
}) => {
  const activeRows = rows.filter((row) => !row.notDeployed);
  const sumTarget =
    totalTargetOverride !== undefined
      ? totalTargetOverride
      : activeRows.reduce((sum, row) => sum + row.target, 0);
  const sumActual =
    totalActualOverride !== undefined
      ? totalActualOverride
      : activeRows.reduce((sum, row) => sum + row.actual, 0);
  const unitText = unitSuffix ? ' ' + unitSuffix : '';

  const renderRow = (row: HorizontalBarRow, label: string, isSummary = false) => {
    if (row.notDeployed) {
      return (
        <div key={row.npp} className={'px-2 sm:px-4 py-1.5 sm:py-3 bg-slate-50/40 ' + SALES_PROGRESS_GRID}>
          <div className="text-[11px] sm:text-sm font-semibold text-slate-700 truncate">{label}</div>
          <div className="col-span-2 text-center text-[10px] sm:text-xs font-medium text-slate-500">Không triển khai</div>
        </div>
      );
    }

    const missing = Math.max(0, row.target - row.actual);
    const over = Math.max(0, row.actual - row.target);
    const rate = row.target > 0 ? (row.actual / row.target) * 100 : 0;
    const missingRate = row.target > 0 ? (missing / row.target) * 100 : 0;
    const achievedBarPct = row.target > 0 ? Math.min(100, Math.max(0, rate)) : 0;
    const missingBarPct = row.target > 0 ? Math.max(0, 100 - achievedBarPct) : 0;
    const rawCenter1 = achievedBarPct / 2;
    const rawCenter2 = 50 + achievedBarPct / 2;
    const shift1 = rawCenter1 >= 7 ? 50 : Math.round((rawCenter1 / 7) * 50);
    const shift2 = rawCenter2 <= 93 ? 50 : 50 + Math.round(((rawCenter2 - 93) / 7) * 50);
    const rowTone = isSummary ? 'font-bold text-slate-900' : 'font-semibold text-slate-900';
    const amountTone = isSummary ? 'font-bold' : 'font-semibold';

    return (
      <div
        key={isSummary ? '__sales_total__' : row.npp}
        className={
          'px-2 sm:px-4 py-1 sm:py-3 transition-colors ' +
          (isSummary ? 'bg-emerald-50/60 border-t border-emerald-200/70' : 'hover:bg-slate-50/60')
        }
      >
        <div className={SALES_PROGRESS_GRID}>
          <div className={'text-[11px] sm:text-sm text-left whitespace-nowrap truncate ' + rowTone}>
            {label}
          </div>

          <div className={'text-center text-[10px] sm:text-sm font-tabular tabular-nums whitespace-nowrap ' + rowTone}>
            {formatNumber(row.target, decimals)}{unitText}
          </div>

          <div className="w-full lg:max-w-[440px] lg:mx-auto min-w-0">
            <div className="h-[18px] sm:h-6 lg:h-7 w-full bg-slate-100 rounded-md overflow-hidden border border-slate-200 flex">
              {achievedBarPct > 0 && (
                <div className="h-full bg-emerald-600 flex items-center justify-center overflow-hidden transition-[width] duration-300" style={{ width: achievedBarPct + '%' }}>
                  {achievedBarPct >= 14 && (
                    <span className="text-[8.5px] sm:text-[11px] leading-none font-bold text-white tabular-nums whitespace-nowrap px-0.5">
                      {formatViPercent(rate)}
                    </span>
                  )}
                </div>
              )}
              {missingBarPct > 0 && (
                <div className="h-full bg-slate-200 text-slate-700 flex items-center justify-center overflow-hidden transition-[width] duration-300" style={{ width: missingBarPct + '%' }}>
                  {missingBarPct >= 14 && (
                    <span className="text-[8.5px] sm:text-[11px] leading-none font-bold text-slate-700 tabular-nums whitespace-nowrap px-0.5">
                      {formatViPercent(missingRate)}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className={'relative ' + (row.target > 0 && (achievedBarPct < 14 || missingBarPct < 14) ? 'h-7 sm:h-8' : 'h-3 sm:h-4') + ' mt-0.5 sm:mt-1.5 w-full text-[10px] sm:text-xs leading-none font-tabular tabular-nums select-none'}>
              {row.target > 0 && achievedBarPct < 14 && <span className="absolute top-0 text-emerald-700 font-semibold whitespace-nowrap text-[9px] sm:text-[10px]" style={{ left: rawCenter1 + '%', transform: 'translateX(-' + shift1 + '%)' }}>{formatViPercent(rate)}</span>}
              {row.target > 0 && missingBarPct < 14 && <span className="absolute top-0 text-slate-600 font-semibold whitespace-nowrap text-[9px] sm:text-[10px]" style={{ left: rawCenter2 + '%', transform: 'translateX(-' + shift2 + '%)' }}>{formatViPercent(missingRate)}</span>}
              
              <span className={'absolute ' + (row.target > 0 && (achievedBarPct < 14 || missingBarPct < 14) ? 'top-3 ' : 'top-0 ') + 'text-emerald-700 font-semibold whitespace-nowrap'} style={{ left: rawCenter1 + '%', transform: 'translateX(-' + shift1 + '%)' }} title={actualLabel + ': ' + formatNumber(row.actual, decimals) + unitText}>
                {formatNumber(row.actual, decimals)}
              </span>
              <span className={'absolute ' + (row.target > 0 && (achievedBarPct < 14 || missingBarPct < 14) ? 'top-3 ' : 'top-0 ') + 'text-slate-600 font-semibold whitespace-nowrap'} style={{ left: rawCenter2 + '%', transform: 'translateX(-' + shift2 + '%)' }} title={over > 0 ? 'Vượt chỉ tiêu: ' + formatNumber(over, decimals) + unitText : missingLabel + ': ' + formatNumber(missing, decimals) + unitText}>
                {over > 0 ? 'Vượt +' + formatNumber(over, decimals) : formatNumber(missing, decimals)}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-2.5 py-2 sm:px-4 sm:py-3.5 border-b border-slate-200 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="w-full sm:min-w-0 sm:flex-1 text-sm sm:text-lg font-bold text-slate-900 truncate">{title}</h3>
        {onCopyImage && onShareToZalo && (
          <div className="w-full sm:w-auto flex flex-wrap justify-end items-center gap-1.5 sm:gap-2">
            {copyMessage && <span role="status" className={`hidden sm:inline text-xs font-medium ${copyStatus === 'error' ? 'text-rose-600' : 'text-emerald-700'}`}>{copyMessage}</span>}
            <button type="button" onClick={onCopyImage} className="min-h-[44px] sm:min-h-[38px] px-2 sm:px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] sm:text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap">
              {copyStatus === 'copied' || copyStatus === 'fallback' ? <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> : <Copy className="w-3 h-3 sm:w-3.5 sm:h-3.5" />}
              <span>Sao chép ảnh</span>
            </button>
            <button
              type="button"
              onClick={onShareToZalo}
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] w-11 h-11 sm:w-9 sm:h-9 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 inline-flex items-center justify-center transition-colors shrink-0"
              title="Gửi ảnh qua Zalo"
              aria-label="Gửi ảnh qua Zalo"
            >
              <ZaloIcon className="w-5 h-5 shrink-0" />
            </button>
          </div>
        )}
      </div>

      <div
        role="row"
        className={SALES_PROGRESS_GRID + ' px-2 sm:px-4 py-1.5 sm:py-2.5 bg-slate-50 border-b border-slate-200 text-[10px] sm:text-xs font-semibold text-slate-700 leading-tight'}
      >
        <div role="columnheader" className="text-left">Đội Bán Hàng</div>
        <div role="columnheader" className="text-center">{targetLabel}</div>
        <div role="columnheader" className="text-center">Tiến Độ Thực Hiện</div>
      </div>

      <div className="divide-y divide-slate-200">
        {rows.map((row) => renderRow(row, row.npp))}
        {rows.length === 0 && (
          <div className="px-4 py-8 text-center text-sm text-slate-500">Không có dữ liệu cho lựa chọn này</div>
        )}
        {showSummary && rows.length > 1 &&
          renderRow(
            { npp: rows[0].npp, target: sumTarget, actual: sumActual },
            summaryLabel,
            true
          )}
      </div>
    </div>
  );
};

interface CttbHorizontalBarChartProps {
  rows: DisplayTrackingRow[];
  sortKey: CttbSortKey | null;
  sortDir: SortDirection;
  onToggleSort: (key: CttbSortKey) => void;
}

const CTTB_DESKTOP_GRID =
  'grid grid-cols-[76px_minmax(0,1fr)] sm:grid-cols-[120px_minmax(0,1fr)] items-center justify-items-stretch gap-2 sm:gap-4';

const CttbHorizontalBarChart: React.FC<CttbHorizontalBarChartProps> = ({
  rows,
  sortKey,
  sortDir,
  onToggleSort,
}) => {
  const activeRows = rows.filter((r) => !r.notDeployed);
  const sumTarget = activeRows.reduce((s, r) => s + r.target, 0);
  const sumAchieved = activeRows.reduce((s, r) => s + r.achieved, 0);
  const sumPhoto = activeRows.reduce((s, r) => s + r.photo, 0);

  const computeRowMetrics = (target: number, achieved: number, photo: number) => {
    const unachieved = Math.max(0, target - achieved);
    const noPhoto = Math.max(0, target - photo);
    const achievedRate = target > 0 ? (achieved / target) * 100 : 0;
    const unachievedRate = target > 0 ? (unachieved / target) * 100 : 0;
    const noPhotoRate = target > 0 ? (noPhoto / target) * 100 : 0;
    const achievedBarPct = target > 0 ? Math.min(100, Math.max(0, achievedRate)) : 0;
    const unachievedBarPct = target > 0 ? Math.max(0, 100 - achievedBarPct) : 0;
    return {
      unachieved,
      noPhoto,
      achievedRate,
      unachievedRate,
      noPhotoRate,
      achievedBarPct,
      unachievedBarPct,
    };
  };

  const renderSortIcon = (col: CttbSortKey) => {
    if (sortKey !== col) {
      return <ArrowUpDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 shrink-0" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
    );
  };

  const getSortAriaLabel = (colLabel: string, col: CttbSortKey) => {
    if (sortKey !== col) {
      return `Sắp xếp theo ${colLabel} tăng dần`;
    }
    return sortDir === 'asc'
      ? `${colLabel} đang sắp xếp tăng dần, bấm để chuyển sang giảm dần`
      : `${colLabel} đang sắp xếp giảm dần, bấm để chuyển sang tăng dần`;
  };

  const renderRow = (
    key: string,
    label: string,
    target: number,
    achieved: number,
    photo: number,
    isSummary: boolean,
    notDeployed?: boolean
  ) => {
    if (notDeployed) {
      return (
        <div
          key={key}
          className={`px-2 sm:px-4 py-1.5 sm:py-3 bg-slate-50/40 ${CTTB_DESKTOP_GRID}`}
        >
          <div className="text-[11px] sm:text-sm font-semibold text-slate-700 text-left truncate">
            {label}
          </div>
          <div className="col-span-1 text-center text-[11px] sm:text-xs font-medium text-slate-500">
            Không triển khai
          </div>
        </div>
      );
    }

    const m = computeRowMetrics(target, achieved, photo);
    const rawCenter1 = m.achievedBarPct / 2;
    const rawCenter2 = 50 + m.achievedBarPct / 2;
    const shift1 = rawCenter1 >= 7 ? 50 : Math.round((rawCenter1 / 7) * 50);
    const shift2 =
      rawCenter2 <= 93 ? 50 : 50 + Math.round(((rawCenter2 - 93) / 7) * 50);

    return (
      <div
        key={key}
        className={`px-2 sm:px-4 py-1 sm:py-3 transition-colors ${
          isSummary ? 'bg-emerald-50/60 border-t border-emerald-200/70' : 'hover:bg-slate-50/60'
        }`}
      >
        <div className={CTTB_DESKTOP_GRID}>
          {/* Col 1: Đội Bán Hàng */}
          <div
            className={`text-[11px] sm:text-sm text-left whitespace-nowrap truncate ${
              isSummary ? 'font-bold text-slate-900' : 'font-semibold text-slate-900'
            }`}
          >
            {label}
          </div>

          {/* Progress area includes participation, completion and missing-photo metrics */}
          <div className="w-full min-w-0">
            <div className="mb-1 flex items-center justify-between gap-1 text-[9px] leading-tight sm:text-[11px]">
              <span className="whitespace-nowrap text-slate-600">Tham gia <strong className={isSummary ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'}>{formatNumber(target, 0)}</strong></span>
              <span className="whitespace-nowrap text-right text-amber-800">0 bộ ảnh <strong className={isSummary ? 'font-bold text-amber-900' : 'font-semibold text-amber-900'}>{formatNumber(m.noPhoto, 0)}</strong> <span className="text-[8px] sm:text-[10px]">({formatViPercent(m.noPhotoRate)})</span></span>
            </div>
            <div className="h-[18px] sm:h-6 lg:h-7 w-full bg-slate-100 rounded-md overflow-hidden border border-slate-200 flex">
              {m.achievedBarPct > 0 && (
                <div
                  className="h-full bg-emerald-600 flex items-center justify-center overflow-hidden transition-[width] duration-300"
                  style={{ width: `${m.achievedBarPct}%` }}
                >
                  {m.achievedBarPct >= 14 && (
                    <span className="text-[8.5px] sm:text-[11px] leading-none font-bold text-white tabular-nums whitespace-nowrap px-0.5">
                      {formatViPercent(m.achievedRate)}
                    </span>
                  )}
                </div>
              )}
              {m.unachievedBarPct > 0 && (
                <div
                  className="h-full bg-slate-200 text-slate-700 flex items-center justify-center overflow-hidden transition-[width] duration-300"
                  style={{ width: `${m.unachievedBarPct}%` }}
                >
                  {m.unachievedBarPct >= 14 && (
                    <span className="text-[8.5px] sm:text-[11px] leading-none font-bold text-slate-700 tabular-nums whitespace-nowrap px-0.5">
                      {formatViPercent(m.unachievedRate)}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Count-only labels centered directly under each segment's percentage center */}
            <div className={'relative ' + (target > 0 && (m.achievedBarPct < 14 || m.unachievedBarPct < 14) ? 'h-7 sm:h-8' : 'h-3 sm:h-4') + ' mt-0.5 sm:mt-1.5 w-full text-[10px] sm:text-xs leading-none font-tabular tabular-nums select-none'}>
              {target > 0 && m.achievedBarPct < 14 && <span className="absolute top-0 text-emerald-700 font-semibold whitespace-nowrap text-[9px] sm:text-[10px]" style={{ left: rawCenter1 + '%', transform: 'translateX(-' + shift1 + '%)' }}>{formatViPercent(m.achievedRate)}</span>}
              {target > 0 && m.unachievedBarPct < 14 && <span className="absolute top-0 text-slate-600 font-semibold whitespace-nowrap text-[9px] sm:text-[10px]" style={{ left: rawCenter2 + '%', transform: 'translateX(-' + shift2 + '%)' }}>{formatViPercent(m.unachievedRate)}</span>}
              
              <span
                className={'absolute ' + (target > 0 && (m.achievedBarPct < 14 || m.unachievedBarPct < 14) ? 'top-3 ' : 'top-0 ') + 'text-emerald-700 font-semibold whitespace-nowrap'}
                style={{ left: `${rawCenter1}%`, transform: `translateX(-${shift1}%)` }}
              >
                {formatNumber(achieved, 0)}
              </span>
              <span
                className={'absolute ' + (target > 0 && (m.achievedBarPct < 14 || m.unachievedBarPct < 14) ? 'top-3 ' : 'top-0 ') + 'text-slate-600 font-semibold whitespace-nowrap'}
                style={{ left: `${rawCenter2}%`, transform: `translateX(-${shift2}%)` }}
              >
                {formatNumber(m.unachieved, 0)}
              </span>
            </div>
          </div>


        </div>
      </div>
    );
  };

  return (
    <div id="cttb-horizontal-chart">
      {/* Shared progress header; sorting remains available for rate and missing-photo count */}
      <div role="row" className={CTTB_DESKTOP_GRID + " px-2 sm:px-4 py-1.5 sm:py-2.5 bg-slate-50 border-b border-slate-200 text-[10px] sm:text-xs font-semibold text-slate-700 font-sans leading-tight"}>
        <div role="columnheader" className="text-left">Đội Bán Hàng</div>
        <div role="columnheader" className="min-w-0 flex flex-wrap items-center justify-between gap-1">
          <span>Tiến Độ Thực Hiện</span>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => onToggleSort('rate')} aria-label={getSortAriaLabel('Tỷ lệ đạt', 'rate')} title={getSortAriaLabel('Tỷ lệ đạt', 'rate')} aria-pressed={sortKey === 'rate'} className={'inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] sm:text-[10px] ' + (sortKey === 'rate' ? 'text-emerald-800' : 'text-slate-600')}>
              <span>Đạt %</span>{renderSortIcon('rate')}
            </button>
            <button type="button" onClick={() => onToggleSort('noPhoto')} aria-label={getSortAriaLabel('Số KH 0 bộ ảnh', 'noPhoto')} title={getSortAriaLabel('Số KH 0 bộ ảnh', 'noPhoto')} aria-pressed={sortKey === 'noPhoto'} className={'inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] sm:text-[10px] ' + (sortKey === 'noPhoto' ? 'text-emerald-800' : 'text-slate-600')}>
              <span>0 ảnh</span>{renderSortIcon('noPhoto')}
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Bar Rows: source order by default, Tổng HN3 fixed at the bottom */}
      <div className="divide-y divide-slate-200">
        {rows.map((row) =>
          renderRow(
            row.npp,
            row.npp,
            row.target,
            row.achieved,
            row.photo,
            false,
            row.notDeployed
          )
        )}
        {renderRow('__TOTAL__', 'Tổng HN3', sumTarget, sumAchieved, sumPhoto, true)}
      </div>
    </div>
  );
};

export const TrackingDashboard: React.FC = () => {
  const { isTetTheme } = useAppTheme();
  const [trackingTab, setTrackingTab] = useState<'soban' | 'trungbay'>('trungbay');
  const [displayMode, setDisplayMode] = useState<'cttb_all' | 'cttb_detail' | 'natural'>('cttb_all');
  const [selectedCttb, setSelectedCttb] = useState<TrackingCttbName>(
    SNAPSHOT_TRACKING_DATA.sheetSelectedCttb
  );
  const [selectedNpp, setSelectedNpp] = useState<'Tất cả' | TrackingNppName>('Tất cả');
  const [selectedSalesProduct, setSelectedSalesProduct] = useState<TrackingSalesProduct>('Tổng Sản Lượng');

  const [dataset, setDataset] = useState<TrackingDataset>(SNAPSHOT_TRACKING_DATA);
  const [isLoading, setIsLoading] = useState(false);
  const [summaryLoaded, setSummaryLoaded] = useState(false);
  const [rawDisplayLoaded, setRawDisplayLoaded] = useState(false);
  const [lastAttemptAt, setLastAttemptAt] = useState<string | null>(null);
  const [lastSuccessAt, setLastSuccessAt] = useState<string | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [rawError, setRawError] = useState<string | null>(null);

  const formatTimestamp = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const mo = String(now.getMonth() + 1).padStart(2, '0');
    return `${hh}:${mm}:${ss} ${dd}/${mo}/${now.getFullYear()}`;
  };

  const fetchCsvText = async (url: string, label: string): Promise<string> => {
    const sep = url.includes('?') ? '&' : '?';
    const bustUrl = `${url}${sep}_t=${Date.now()}`;
    const res = await fetch(bustUrl, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} (${label})`);
    }
    const text = await res.text();
    if (text.trim().toLowerCase().startsWith('<!doctype') || text.toLowerCase().includes('<html')) {
      throw new Error(`Sheet ${label} chưa chia sẻ công khai hoặc yêu cầu đăng nhập.`);
    }
    return text;
  };

  const fetchFromCsv = useCallback(async () => {
    const attemptTime = formatTimestamp();
    setLastAttemptAt(attemptTime);
    setIsLoading(true);
    setSummaryError(null);
    setRawError(null);

    const [summaryRes, rawRes, salesDatabaseRes, salesTargetsRes] = await Promise.allSettled([
      fetchCsvText(TRACKING_SUMMARY_CSV_URL, 'TRACKING'),
      fetchCsvText(TRACKING_RAW_DISPLAY_CSV_URL, 'DATA TRƯNG BÀY'),
      fetchCsvText(TRACKING_SALES_DATABASE_CSV_URL, 'DATA SỐ BÁN'),
      fetchCsvText(TRACKING_MAP_CSV_URL, 'MAP chỉ tiêu Số Bán'),
    ]);

    let parsedSummary: ParsedSummaryCsv | null = null;
    let nextSummaryErr: string | null = null;
    if (summaryRes.status === 'fulfilled') {
      parsedSummary = parseSummaryCsv(summaryRes.value);
      if (!parsedSummary) {
        nextSummaryErr = 'Không nhận diện được cấu trúc bảng tổng hợp TRACKING.';
      }
    } else {
      nextSummaryErr = summaryRes.reason?.message || 'Không tải được tab TRACKING.';
    }

    let parsedRaw: ParsedRawDisplayCsv | null = null;
    let nextRawErr: string | null = null;
    if (rawRes.status === 'fulfilled') {
      parsedRaw = parseRawDisplayCsv(rawRes.value);
      if (!parsedRaw) {
        nextRawErr = 'Không nhận diện được cột dữ liệu trong tab DATA TRƯNG BÀY.';
      }
    } else {
      nextRawErr = rawRes.reason?.message || 'Không tải được tab DATA TRƯNG BÀY.';
    }

    let parsedSalesDatabase: ParsedSalesValuesCsv | null = null;
    let nextSalesDatabaseErr: string | null = null;
    if (salesDatabaseRes.status === 'fulfilled') {
      parsedSalesDatabase = parseSalesDatabaseCsv(salesDatabaseRes.value);
      if (!parsedSalesDatabase) nextSalesDatabaseErr = 'Không nhận diện được dữ liệu trong tab DATA SỐ BÁN.';
    } else {
      nextSalesDatabaseErr = salesDatabaseRes.reason?.message || 'Không tải được tab DATA SỐ BÁN.';
    }

    let parsedSalesTargets: ParsedSalesTargetsCsv | null = null;
    let nextSalesTargetsErr: string | null = null;
    if (salesTargetsRes.status === 'fulfilled') {
      parsedSalesTargets = parseSalesTargetsCsv(salesTargetsRes.value);
      if (!parsedSalesTargets) nextSalesTargetsErr = 'Không nhận diện được bảng chỉ tiêu sản phẩm trong tab Map.';
    } else {
      nextSalesTargetsErr = salesTargetsRes.reason?.message || 'Không tải được bảng chỉ tiêu tab Map.';
    }

    const okSummary = parsedSummary !== null && parsedSalesDatabase !== null && parsedSalesTargets !== null;
    const okRaw = parsedRaw !== null;

    setSummaryLoaded(okSummary);
    setRawDisplayLoaded(okRaw);
    setSummaryError(nextSummaryErr || nextSalesDatabaseErr || nextSalesTargetsErr);
    setRawError(nextRawErr);

    const activeA44 =
      parsedSummary?.sheetSelectedCttb || SNAPSHOT_TRACKING_DATA.sheetSelectedCttb;

    setDataset({
      salesByProduct: buildSalesRowsByProduct(
        parsedSalesTargets,
        parsedSalesDatabase,
        parsedSummary?.salesAll,
        parsedSummary?.sheetSelectedSalesProduct,
        parsedSummary?.sheetSelectedSalesRows
      ),
      salesAll: parsedSummary ? parsedSummary.salesAll : SNAPSHOT_TRACKING_DATA.salesAll,
      salesAllTotalOverride: parsedSummary
        ? parsedSummary.salesAllTotalOverride
        : SNAPSHOT_TRACKING_DATA.salesAllTotalOverride,
      hatNem: parsedSummary ? parsedSummary.hatNem : SNAPSHOT_TRACKING_DATA.hatNem,
      hatNemTotalOverride: parsedSummary
        ? parsedSummary.hatNemTotalOverride
        : SNAPSHOT_TRACKING_DATA.hatNemTotalOverride,
      cttb: parsedRaw
        ? parsedRaw.cttbAll
        : parsedSummary
        ? parsedSummary.cttbSummary
        : SNAPSHOT_TRACKING_DATA.cttb,
      cttbAchievedFailedPhoto: parsedRaw
        ? parsedRaw.cttbAchievedFailedPhoto
        : parsedSummary
        ? parsedSummary.cttbAchievedFailedPhoto
        : SNAPSHOT_TRACKING_DATA.cttbAchievedFailedPhoto,
      cttbByProgram: parsedRaw
        ? parsedRaw.cttbByProgram
        : SNAPSHOT_TRACKING_DATA.cttbByProgram,
      mam584: parsedRaw
        ? parsedRaw.cttbByProgram['Mắm 584NT']
        : SNAPSHOT_TRACKING_DATA.mam584,
      natural: parsedSummary ? parsedSummary.natural : SNAPSHOT_TRACKING_DATA.natural,
      sheetSelectedCttb: activeA44,
    });

    if (parsedSummary?.sheetSelectedCttb) {
      setSelectedCttb(parsedSummary.sheetSelectedCttb);
    }

    setCttbSortKey(null);
    setCttbSortDir('asc');

    if (okSummary || okRaw) {
      setLastSuccessAt(formatTimestamp());
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchFromCsv();
  }, [fetchFromCsv]);

  const filterRows = <T extends { npp: TrackingNppName }>(list: T[]): T[] => {
    if (selectedNpp === 'Tất cả') return list;
    return list.filter((item) => item.npp === selectedNpp);
  };

  const filteredSalesRows = useMemo(
    () => dataset.salesByProduct[selectedSalesProduct] || [],
    [dataset.salesByProduct, selectedSalesProduct]
  );
  const filteredNatural = useMemo(
    () => filterRows(dataset.natural),
    [dataset.natural, selectedNpp]
  );

  const selectedProgramRowsRaw = useMemo(() => {
    return dataset.cttbByProgram[selectedCttb] || [];
  }, [dataset.cttbByProgram, selectedCttb]);

  // CTTB always uses all 8 teams without NPP dropdown filtering
  const activeCttbRawRows = useMemo(
    () => (displayMode === 'cttb_all' ? dataset.cttb : selectedProgramRowsRaw),
    [displayMode, dataset.cttb, selectedProgramRowsRaw]
  );

  const [cttbSortKey, setCttbSortKey] = useState<CttbSortKey | null>(null);
  const [cttbSortDir, setCttbSortDir] = useState<SortDirection>('asc');

  const handleToggleCttbSort = useCallback(
    (nextKey: CttbSortKey) => {
      if (cttbSortKey === nextKey) {
        setCttbSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setCttbSortKey(nextKey);
        setCttbSortDir('asc');
      }
    },
    [cttbSortKey]
  );

  const sortedCttbRows = useMemo(
    () => sortCttbRows(activeCttbRawRows, cttbSortKey, cttbSortDir),
    [activeCttbRawRows, cttbSortKey, cttbSortDir]
  );

  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'fallback' | 'error'>('idle');
  const [copyMessage, setCopyMessage] = useState<string | null>(null);

  const [zaloShareModal, setZaloShareModal] = useState<{
    isOpen: boolean;
    dataUrl: string;
    blob: Blob | null;
    fileName: string;
    caption: string;
    note: string;
    title: string;
  }>({
    isOpen: false,
    dataUrl: '',
    blob: null,
    fileName: 'tracking-cttb.png',
    caption: '',
    note: '',
    title: 'Tracking',
  });
  const [captionCopied, setCaptionCopied] = useState(false);
  const [modalImageCopied, setModalImageCopied] = useState(false);
  const zaloModalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!zaloShareModal.isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZaloShareModal((prev) => ({ ...prev, isOpen: false }));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zaloShareModal.isOpen]);

  const isFullySynced = summaryLoaded && rawDisplayLoaded;
  const isPartialMissingCttb = summaryLoaded && !rawDisplayLoaded;
  const isPartialMissingSummary = !summaryLoaded && rawDisplayLoaded;

  const displaySectionTitle =
    displayMode === 'cttb_all'
      ? 'TỔNG HỢP CTTB'
      : displayMode === 'cttb_detail'
      ? selectedCttb
      : 'Trưng bày Tự nhiên';

  const generateDisplayChartPng = useCallback(async (): Promise<{
    blob: Blob;
    dataUrl: string;
    fileName: string;
  }> => {
    const isNatural = displayMode === 'natural';
    const rowsForExport = isNatural
      ? filteredNatural.map((r) => ({
          label: r.npp,
          target: r.target,
          achieved: r.photo,
          noPhoto: Math.max(0, r.target - r.photo),
          notDeployed: false,
        }))
      : sortedCttbRows.map((r) => ({
          label: r.npp,
          target: r.target,
          achieved: r.achieved,
          noPhoto: Math.max(0, r.target - r.photo),
          notDeployed: Boolean(r.notDeployed),
        }));

    const activeExportRows = rowsForExport.filter((r) => !r.notDeployed);
    const sumTarget = activeExportRows.reduce((s, r) => s + r.target, 0);
    const sumAchieved = activeExportRows.reduce((s, r) => s + r.achieved, 0);
    const sumNoPhoto = activeExportRows.reduce((s, r) => s + r.noPhoto, 0);

    const allExportRows = [
      ...rowsForExport.map((r) => ({ ...r, isSummary: false })),
      {
        label: isNatural ? 'Tổng' : 'Tổng HN3',
        target: sumTarget,
        achieved: sumAchieved,
        noPhoto: sumNoPhoto,
        notDeployed: false,
        isSummary: true,
      },
    ];

    const scale = 2;
    const width = 840;
    const headerHeight = 76;
    const colHeaderHeight = 38;
    const rowHeight = 84;
    const footerPad = 14;
    const height = headerHeight + colHeaderHeight + allExportRows.length * rowHeight + footerPad;

    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Không khởi tạo được canvas.');
    }
    ctx.scale(scale, scale);

    // White background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Outer border
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

    // Clean report header: ONLY report title + selected program name
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 18px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Tiến độ thực hiện CTTB', 20, 26);

    ctx.fillStyle = '#047857';
    ctx.font = '700 14px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(displaySectionTitle, 20, 52, width - 40);

    // Header bottom divider
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, headerHeight);
    ctx.lineTo(width, headerHeight);
    ctx.stroke();

    // Column headers (no sort arrows / controls in exported PNG)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(1, headerHeight + 1, width - 2, colHeaderHeight - 1);
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, headerHeight + colHeaderHeight);
    ctx.lineTo(width, headerHeight + colHeaderHeight);
    ctx.stroke();

    const col1X = 20;
    const col3X = 158;
    const col3W = 660;

    ctx.fillStyle = '#334155';
    ctx.font = '600 12px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textBaseline = 'middle';
    const colHdrY = headerHeight + colHeaderHeight / 2;
    ctx.textAlign = 'left';
    ctx.fillText('Đội Bán Hàng', col1X, colHdrY);
    ctx.textAlign = 'center';
    ctx.textAlign = 'center';
    ctx.fillText('Tiến Độ Thực Hiện', col3X + col3W / 2, colHdrY);

    allExportRows.forEach((row, idx) => {
      const top = headerHeight + colHeaderHeight + idx * rowHeight;

      if (row.isSummary) {
        ctx.fillStyle = '#ecfdf5';
        ctx.fillRect(1, top, width - 2, rowHeight);
      } else if (row.notDeployed) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(1, top, width - 2, rowHeight);
      }

      if (idx > 0) {
        ctx.strokeStyle = row.isSummary ? '#a7f3d0' : '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(0, top);
        ctx.lineTo(width, top);
        ctx.stroke();
      }

      const midY = top + rowHeight / 2;

      // Col 1: Đội Bán Hàng
      ctx.fillStyle = row.notDeployed ? '#475569' : '#0f172a';
      ctx.font = `${row.isSummary ? '700' : '600'} 13px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(row.label, col1X, midY, col3X - col1X - 10);

      if (row.notDeployed) {
        ctx.fillStyle = '#64748b';
        ctx.font = '500 12px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Không triển khai', col3X + col3W / 2, midY);
        return;
      }

      const unachieved = Math.max(0, row.target - row.achieved);
      const achievedRate = row.target > 0 ? (row.achieved / row.target) * 100 : 0;
      const unachievedRate = row.target > 0 ? (unachieved / row.target) * 100 : 0;
      const noPhotoRate = row.target > 0 ? (row.noPhoto / row.target) * 100 : 0;
      const achievedBarPct = row.target > 0 ? Math.min(100, Math.max(0, achievedRate)) : 0;
      const unachievedBarPct = row.target > 0 ? Math.max(0, 100 - achievedBarPct) : 0;

      // Participation and no-photo metrics stay inside the same progress cell.
      ctx.fillStyle = '#475569';
      ctx.font = '600 11px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(`Tham gia ${formatNumber(row.target, 0)}`, col3X, top + 12);
      ctx.fillStyle = isNatural ? '#475569' : '#92400e';
      ctx.textAlign = 'right';
      const photoMetricLabel = isNatural ? 'Chưa có ảnh' : '0 bộ ảnh';
      ctx.fillText(`${photoMetricLabel} ${formatNumber(row.noPhoto, 0)} (${formatViPercent(noPhotoRate)})`, col3X + col3W, top + 12);

      // 100% horizontal split bar, matching the dashboard progress cell
      const barY = top + 23;
      const barH = 24;
      const achievedW = (col3W * achievedBarPct) / 100;
      const unachievedW = col3W - achievedW;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(col3X, barY, col3W, barH, 5);
      ctx.clip();

      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(col3X, barY, col3W, barH);

      if (achievedW > 0) {
        ctx.fillStyle = '#059669';
        ctx.fillRect(col3X, barY, achievedW, barH);
        if (achievedBarPct >= 14) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 11px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(formatViPercent(achievedRate), col3X + achievedW / 2, barY + barH / 2);
        }
      }

      if (unachievedW > 0) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(col3X + achievedW, barY, unachievedW, barH);
        if (unachievedBarPct >= 14) {
          ctx.fillStyle = '#334155';
          ctx.font = '700 11px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            formatViPercent(unachievedRate),
            col3X + achievedW + unachievedW / 2,
            barY + barH / 2
          );
        }
      }
      ctx.restore();

      // Bar border
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(col3X, barY, col3W, barH, 5);
      ctx.stroke();

      // Count-only labels centered directly under each segment's percentage center, clamped against edges & overlap
      const rawCenter1 = achievedBarPct / 2;
      const rawCenter2 = 50 + achievedBarPct / 2;
      const needsExternalPct = achievedBarPct < 14 || unachievedBarPct < 14;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (row.target > 0 && achievedBarPct < 14) { ctx.fillStyle = '#047857'; ctx.font = '600 10px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'; ctx.fillText(formatViPercent(achievedRate), col3X + (col3W * rawCenter1) / 100, barY + barH + 8); }
      if (row.target > 0 && unachievedBarPct < 14) { ctx.fillStyle = '#475569'; ctx.font = '600 10px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'; ctx.fillText(formatViPercent(unachievedRate), col3X + (col3W * rawCenter2) / 100, barY + barH + 8); }
      const countY = barY + barH + (needsExternalPct ? 22 : 14);
      ctx.font = '600 11px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';

      const achievedCountStr = formatNumber(row.achieved, 0);
      const unachievedCountStr = formatNumber(unachieved, 0);
      const w1 = ctx.measureText(achievedCountStr).width;
      const w2 = ctx.measureText(unachievedCountStr).width;

      let c1 = col3X + achievedW / 2;
      let c2 = col3X + achievedW + unachievedW / 2;

      c1 = Math.max(col3X + w1 / 2, Math.min(col3X + col3W - w1 / 2, c1));
      c2 = Math.max(col3X + w2 / 2, Math.min(col3X + col3W - w2 / 2, c2));

      const minDist = w1 / 2 + w2 / 2 + 14;
      if (c2 - c1 < minDist) {
        const midC = (c1 + c2) / 2;
        c1 = Math.max(col3X + w1 / 2, midC - minDist / 2);
        c2 = Math.min(col3X + col3W - w2 / 2, c1 + minDist);
        if (c2 - c1 < minDist) {
          c1 = Math.max(col3X + w1 / 2, c2 - minDist);
        }
      }

      ctx.fillStyle = '#047857';
      ctx.fillText(achievedCountStr, c1, countY);

      ctx.fillStyle = '#475569';
      ctx.fillText(unachievedCountStr, c2, countY);


    });

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!blob) {
      throw new Error('Không tạo được ảnh PNG.');
    }

    const dataUrl = canvas.toDataURL('image/png');
    const safeName = displaySectionTitle
      .toLowerCase()
      .replace(/[^a-z0-9\u00c0-\u1ef9]+/gi, '-')
      .replace(/^-|-$/g, '');
    const fileName = `tracking-${safeName || 'cttb'}.png`;

    return { blob, dataUrl, fileName };
  }, [displayMode, displaySectionTitle, sortedCttbRows, filteredNatural]);

  const generateSalesChartPng = useCallback(async (): Promise<{
    blob: Blob;
    dataUrl: string;
    fileName: string;
  }> => {
    const totalTarget = filteredSalesRows.reduce((sum, row) => sum + row.target, 0);
    const totalActual = filteredSalesRows.reduce((sum, row) => sum + row.actual, 0);
    const exportRows = [
      ...filteredSalesRows.map((row) => ({ ...row, isSummary: false })),
      { npp: 'Tổng HN3' as TrackingNppName, target: totalTarget, actual: totalActual, isSummary: true },
    ];
    const scale = 2;
    const width = 840;
    const headerHeight = 76;
    const colHeaderHeight = 38;
    const rowHeight = 72;
    const height = headerHeight + colHeaderHeight + exportRows.length * rowHeight + 14;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Không khởi tạo được canvas.');
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, width - 1, height - 1);
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 18px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Tracking Số Bán', 20, 26);
    ctx.fillStyle = '#047857';
    ctx.font = '700 14px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(selectedSalesProduct, 20, 52);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(1, headerHeight + 1, width - 2, colHeaderHeight - 1);
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, headerHeight + colHeaderHeight);
    ctx.lineTo(width, headerHeight + colHeaderHeight);
    ctx.stroke();
    const nameX = 20;
    const targetCenterX = 208;
    const barX = 286;
    const barW = 390;
    ctx.fillStyle = '#334155';
    ctx.font = '600 12px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('Đội Bán Hàng', nameX, headerHeight + colHeaderHeight / 2);
    ctx.textAlign = 'center';
    ctx.fillText('Chỉ Tiêu (Tấn)', targetCenterX, headerHeight + colHeaderHeight / 2);
    ctx.fillText('Tiến Độ Thực Hiện', barX + barW / 2, headerHeight + colHeaderHeight / 2);
    exportRows.forEach((row, index) => {
      const top = headerHeight + colHeaderHeight + index * rowHeight;
      if (row.isSummary) { ctx.fillStyle = '#ecfdf5'; ctx.fillRect(1, top, width - 2, rowHeight); }
      if (index > 0) { ctx.strokeStyle = row.isSummary ? '#a7f3d0' : '#e2e8f0'; ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(width, top); ctx.stroke(); }
      const midY = top + rowHeight / 2;
      ctx.fillStyle = '#0f172a';
      ctx.font = (row.isSummary ? '700' : '600') + ' 13px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(row.npp, nameX, midY);
      ctx.textAlign = 'center';
      ctx.fillText(formatNumber(row.target, 2) + ' Tấn', targetCenterX, midY);
      const rate = row.target > 0 ? (row.actual / row.target) * 100 : 0;
      const missing = Math.max(0, row.target - row.actual);
      const missingRate = row.target > 0 ? (missing / row.target) * 100 : 0;
      const achievedPct = row.target > 0 ? Math.min(100, Math.max(0, rate)) : 0;
      const missingPct = row.target > 0 ? 100 - achievedPct : 0;
      const barY = top + 10;
      const barH = 26;
      const achievedW = barW * achievedPct / 100;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 5);
      ctx.clip();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = '#059669';
      ctx.fillRect(barX, barY, achievedW, barH);
      ctx.restore();
      ctx.strokeStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 5);
      ctx.stroke();
      const rawCenter1 = achievedPct / 2;
      const rawCenter2 = 50 + achievedPct / 2;
      if (row.target > 0) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (achievedPct >= 14) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 11px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
          ctx.fillText(formatViPercent(rate), barX + achievedW / 2, barY + barH / 2);
        }
        if (missingPct >= 14) {
          ctx.fillStyle = '#334155';
          ctx.font = '700 11px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
          ctx.fillText(formatViPercent(missingRate), barX + achievedW + (barW * missingPct) / 2, barY + barH / 2);
        }
        const needsExternalPct = achievedPct < 14 || missingPct < 14;
        if (achievedPct < 14) { ctx.fillStyle = '#047857'; ctx.font = '600 10px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'; ctx.fillText(formatViPercent(rate), barX + (barW * rawCenter1) / 100, barY + barH + 8); }
        if (missingPct < 14) { ctx.fillStyle = '#475569'; ctx.font = '600 10px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'; ctx.fillText(formatViPercent(missingRate), barX + (barW * rawCenter2) / 100, barY + barH + 8); }
        const countY = barY + barH + (needsExternalPct ? 22 : 14);
        ctx.font = (row.isSummary ? '700' : '600') + ' 11px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        const achievedCountStr = formatNumber(row.actual, 2);
        const remainingCountStr = row.actual > row.target ? 'Vượt +' + formatNumber(row.actual - row.target, 2) : formatNumber(missing, 2);
        const w1 = ctx.measureText(achievedCountStr).width;
        const w2 = ctx.measureText(remainingCountStr).width;
        let c1 = barX + (barW * rawCenter1) / 100;
        let c2 = barX + (barW * rawCenter2) / 100;
        c1 = Math.max(barX + w1 / 2, Math.min(barX + barW - w1 / 2, c1));
        c2 = Math.max(barX + w2 / 2, Math.min(barX + barW - w2 / 2, c2));
        const minDist = w1 / 2 + w2 / 2 + 14;
        if (c2 - c1 < minDist) {
          const midC = (c1 + c2) / 2;
          c1 = Math.max(barX + w1 / 2, midC - minDist / 2);
          c2 = Math.min(barX + barW - w2 / 2, c1 + minDist);
          if (c2 - c1 < minDist) c1 = Math.max(barX + w1 / 2, c2 - minDist);
        }
        ctx.fillStyle = '#047857';
        ctx.fillText(achievedCountStr, c1, countY);
        ctx.fillStyle = '#475569';
        ctx.fillText(remainingCountStr, c2, countY);
      } else {
        ctx.fillStyle = '#64748b'; ctx.font = '500 12px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Chưa có chỉ tiêu', barX + barW / 2, barY + 12);
      }
    });
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((value) => resolve(value), 'image/png'));
    if (!blob) throw new Error('Không tạo được ảnh PNG.');
    const dataUrl = canvas.toDataURL('image/png');
    const safeName = selectedSalesProduct.toLowerCase().replace(/[^a-z0-9\u00c0-\u1ef9]+/gi, '-').replace(/^-|-$/g, '');
    return { blob, dataUrl, fileName: 'tracking-so-ban-' + (safeName || 'san-pham') + '.png' };
  }, [selectedSalesProduct, filteredSalesRows]);

  const triggerPngDownload = useCallback((dataUrl: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const handleCopyChartImage = useCallback(async () => {
    try {
      const { blob, dataUrl, fileName } = await generateDisplayChartPng();

      const canCopyImage =
        typeof navigator !== 'undefined' &&
        Boolean(navigator.clipboard && navigator.clipboard.write) &&
        typeof ClipboardItem !== 'undefined';

      if (canCopyImage) {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob }),
          ]);
          setCopyStatus('copied');
          setCopyMessage('Đã sao chép ảnh');
          return;
        } catch {
          // Fall through to PNG download fallback
        }
      }

      triggerPngDownload(dataUrl, fileName);
      setCopyStatus('fallback');
      setCopyMessage('Đã tải ảnh PNG');
    } catch (err) {
      setCopyStatus('error');
      setCopyMessage(
        err instanceof Error ? err.message : 'Không sao chép được ảnh.'
      );
    }
  }, [generateDisplayChartPng, triggerPngDownload]);

  const handleCopySalesChartImage = useCallback(async () => {
    try {
      const { blob, dataUrl, fileName } = await generateSalesChartPng();
      const canCopyImage = typeof navigator !== 'undefined' && Boolean(navigator.clipboard && navigator.clipboard.write) && typeof ClipboardItem !== 'undefined';
      if (canCopyImage) {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          setCopyStatus('copied');
          setCopyMessage('Đã sao chép ảnh');
          return;
        } catch { /* Fall through to PNG download */ }
      }
      triggerPngDownload(dataUrl, fileName);
      setCopyStatus('fallback');
      setCopyMessage('Đã tải ảnh PNG');
    } catch (err) {
      setCopyStatus('error');
      setCopyMessage(err instanceof Error ? err.message : 'Không sao chép được ảnh.');
    }
  }, [generateSalesChartPng, triggerPngDownload]);

  const handleShareSalesToZalo = useCallback(async () => {
    try {
      const { blob, dataUrl, fileName } = await generateSalesChartPng();
      const caption = buildSalesShareCaption(selectedSalesProduct, filteredSalesRows);
      const title = 'Tracking Số Bán — ' + selectedSalesProduct;
      const imageFile = new File([blob], fileName, { type: 'image/png' });
      const canNativeShareFiles = typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [imageFile] });
      let note = 'Trình duyệt hiện tại không hỗ trợ chia sẻ trực tiếp tệp ảnh kèm chú thích qua Web Share API. Hãy sao chép chú thích và sao chép/tải ảnh để dán gửi vào Zalo.';
      if (canNativeShareFiles) {
        try {
          await navigator.share({ title, text: caption, files: [imageFile] });
          note = 'Đã mở hộp thoại chia sẻ hệ thống. Nếu Zalo chỉ nhận ảnh mà chưa tự điền chú thích, hãy dùng nút Sao chép chú thích bên dưới.';
        } catch (shareErr) {
          if (shareErr instanceof Error && shareErr.name === 'AbortError') return;
          note = 'Không thể hoàn tất chia sẻ hệ thống cho cả ảnh và chú thích. Dùng các nút bên dưới để sao chép riêng ảnh và chú thích.';
        }
      }
      setCaptionCopied(false);
      setModalImageCopied(false);
      setZaloShareModal({ isOpen: true, dataUrl, blob, fileName, caption, note, title });
    } catch (err) {
      setCopyStatus('error');
      setCopyMessage(err instanceof Error ? err.message : 'Không chuẩn bị được nội dung chia sẻ Zalo.');
    }
  }, [generateSalesChartPng, selectedSalesProduct, filteredSalesRows]);

  const handleShareToZalo = useCallback(async () => {
    try {
      const { blob, dataUrl, fileName } = await generateDisplayChartPng();
      const caption =
        displayMode === 'natural'
          ? `Tiến độ thực hiện Trưng bày Tự nhiên`
          : buildCttbShareCaption(displaySectionTitle, activeCttbRawRows);

      const imageFile = new File([blob], fileName, { type: 'image/png' });
      const canNativeShareFiles =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [imageFile] });

      let note =
        'Trình duyệt hiện tại không hỗ trợ chia sẻ trực tiếp tệp ảnh kèm chú thích qua Web Share API. Hãy sao chép chú thích và sao chép/tải ảnh để dán gửi vào Zalo.';

      if (canNativeShareFiles) {
        try {
          await navigator.share({
            title: 'Tiến độ thực hiện CTTB',
            text: caption,
            files: [imageFile],
          });
          note =
            'Đã mở hộp thoại chia sẻ hệ thống. Nếu ứng dụng Zalo chỉ nhận ảnh mà chưa tự điền chú thích, bạn có thể bấm "Sao chép chú thích" bên dưới để dán kèm.';
        } catch (shareErr) {
          if (shareErr instanceof Error && shareErr.name === 'AbortError') {
            return;
          }
          note =
            'Không thể hoàn tất chia sẻ hệ thống cho cả ảnh và chú thích. Bạn có thể dùng bước dự phòng bên dưới để sao chép chú thích và ảnh gửi qua Zalo.';
        }
      }

      setCaptionCopied(false);
      setModalImageCopied(false);
      setZaloShareModal({
        isOpen: true,
        dataUrl,
        blob,
        fileName,
        caption,
        note,
        title: displaySectionTitle,
      });
    } catch (err) {
      setCopyStatus('error');
      setCopyMessage(
        err instanceof Error ? err.message : 'Không chuẩn bị được nội dung chia sẻ Zalo.'
      );
    }
  }, [generateDisplayChartPng, displayMode, displaySectionTitle, activeCttbRawRows]);

  const handleCopyCaptionInModal = useCallback(async () => {
    if (!zaloShareModal.caption) return;
    try {
      await navigator.clipboard.writeText(zaloShareModal.caption);
      setCaptionCopied(true);
      window.setTimeout(() => setCaptionCopied(false), 3000);
    } catch {
      // Fallback textarea selection
      const ta = document.getElementById('cttb-zalo-caption-preview') as HTMLTextAreaElement | null;
      if (ta) {
        ta.focus();
        ta.select();
      }
    }
  }, [zaloShareModal.caption]);

  const handleCopyImageInModal = useCallback(async () => {
    if (!zaloShareModal.blob) return;
    try {
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': zaloShareModal.blob }),
        ]);
        setModalImageCopied(true);
        window.setTimeout(() => setModalImageCopied(false), 3000);
        return;
      }
    } catch {
      // Fallback download
    }
    if (zaloShareModal.dataUrl) {
      triggerPngDownload(zaloShareModal.dataUrl, zaloShareModal.fileName);
    }
  }, [zaloShareModal.blob, zaloShareModal.dataUrl, zaloShareModal.fileName, triggerPngDownload]);

  useEffect(() => {
    if (copyStatus === 'idle') return;
    const timer = window.setTimeout(() => {
      setCopyStatus('idle');
      setCopyMessage(null);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  return (
    <div id="tracking-dashboard" className="w-full space-y-2 sm:space-y-4">
      {/* Top Toolbar: Tabs + Actions + Transparent Source Status */}
      <div className={`relative overflow-hidden bg-white rounded-xl border ${
        isTetTheme ? 'border-[#D9B66F]/55 shadow-[0_2px_10px_rgba(217,182,111,0.08)]' : 'border-slate-200'
      }`}>
        <TetCardAccent />
        <div className={`px-2 py-1.5 sm:px-4 sm:py-3 border-b grid grid-cols-[minmax(0,1fr)_auto] items-end gap-1.5 lg:flex lg:items-center lg:gap-3 relative z-10 ${
          isTetTheme ? 'border-[#F0E3DB]' : 'border-slate-200'
        }`}>
          <div className="col-span-2 lg:col-span-1 flex min-w-0 flex-col gap-0.5 lg:flex-1 lg:flex-row lg:items-center lg:gap-2">
            <label htmlFor="tracking-module-select" className="shrink-0 text-[10px] sm:text-sm font-semibold text-slate-600">Phân hệ</label>
            <select
              id="tracking-module-select"
              value={trackingTab}
              onChange={(event) => setTrackingTab(event.target.value as typeof trackingTab)}
              className="min-h-[44px] sm:min-h-[40px] min-w-0 w-full rounded-lg border border-slate-200 bg-white px-2 sm:px-3 py-1.5 text-[10px] sm:text-sm font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              <option value="trungbay">Tracking Trưng Bày</option>
              <option value="soban">Tracking Số Bán</option>
            </select>
          </div>

          {trackingTab === 'soban' ? (
            <div className="col-span-1 flex min-w-0 flex-col gap-0.5 lg:flex-1 lg:flex-row lg:items-center lg:gap-2">
              <label htmlFor="tracking-sales-product-select" className="shrink-0 text-[10px] sm:text-sm font-semibold text-slate-600">Sản phẩm</label>
              <select
                id="tracking-sales-product-select"
                aria-label="Chọn sản phẩm Số Bán"
                value={selectedSalesProduct}
                onChange={(e) => setSelectedSalesProduct(e.target.value as TrackingSalesProduct)}
                className="min-h-[44px] sm:min-h-[40px] min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2 sm:px-3 py-1.5 text-[10px] sm:text-sm font-medium text-slate-800 outline-none focus:border-emerald-600 cursor-pointer"
              >
                {TRACKING_SALES_PRODUCTS.map((product) => (
                  <option key={product} value={product}>{product}</option>
                ))}
              </select>
            </div>
          ) : (
            <div className="col-span-1 flex min-w-0 flex-col gap-0.5 lg:flex-1 lg:flex-row lg:items-center lg:gap-2">
              <label htmlFor="tracking-cttb-program-select" className="shrink-0 text-[10px] sm:text-sm font-semibold text-slate-600">Chương trình</label>
              <select
                id="tracking-cttb-program-select"
                aria-label="Chọn chương trình"
                value={displayMode === 'cttb_all' ? '__ALL__' : displayMode === 'cttb_detail' ? selectedCttb : '__NATURAL__'}
                onChange={(e) => {
                  const val = e.target.value;
                  setCttbSortKey(null);
                  setCttbSortDir('asc');
                  if (val === '__ALL__') setDisplayMode('cttb_all');
                  else if (val === '__NATURAL__') setDisplayMode('natural');
                  else { setSelectedCttb(val as TrackingCttbName); setDisplayMode('cttb_detail'); }
                }}
                className="min-h-[44px] sm:min-h-[40px] min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2 sm:px-3 py-1.5 text-[10px] sm:text-sm font-medium text-slate-800 outline-none focus:border-emerald-600 cursor-pointer"
              >
                <option value="__ALL__">Tổng hợp CTTB</option>
                {TRACKING_CTTB_LIST.map((prog) => <option key={prog} value={prog}>{prog}</option>)}
                <option value="__NATURAL__">Tự nhiên</option>
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => fetchFromCsv()}
            disabled={isLoading}
            className="min-h-[44px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            aria-label="Làm mới dữ liệu"
          >
            <RefreshCw className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isLoading ? 'Đang tải...' : 'Làm mới'}</span>
          </button>
        </div>

        {/* Transparent Source Status Row */}
        <div
          style={{ display: isFullySynced ? 'none' : undefined }}
          className={`px-3 sm:px-4 py-1.5 sm:py-2.5 text-[11px] sm:text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 ${
            isFullySynced ? 'bg-emerald-50/60 text-emerald-900' : 'bg-amber-50/70 text-amber-900'
          }`}
        >
          <div className="flex items-start sm:items-center gap-2 font-semibold">
            {isFullySynced ? (
              <span>Đã tải bản mới từ CSV Google Sheet (Số bán, Tự nhiên &amp; 9 CTTB) lúc {lastSuccessAt}</span>
            ) : isPartialMissingCttb ? (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  Đã tải Số bán &amp; Tự nhiên từ Sheet, nhưng thiếu dữ liệu chi tiết 9 CTTB (chưa đọc được tab DATA TRƯNG BÀY)
                </span>
              </>
            ) : isPartialMissingSummary ? (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  Đã tải 9 CTTB từ DATA TRƯNG BÀY, nhưng chưa lấy đủ dữ liệu TRACKING, DATA SỐ BÁN hoặc Map; đang dùng số liệu dự phòng
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                <span>Đang dùng số liệu lưu từ Sheet; chưa lấy được bản mới</span>
              </>
            )}
          </div>
          <div className="text-[10px] sm:text-[11px] font-medium opacity-90 font-tabular tabular-nums">
            {isFullySynced ? (
              <span>Nguồn CSV trực tiếp (gid 1981872848 &amp; 1725910709)</span>
            ) : (
              <span>
                {isPartialMissingCttb && rawError
                  ? `Chi tiết CTTB: ${rawError}`
                  : isPartialMissingSummary && summaryError
                  ? `Chi tiết TRACKING: ${summaryError}`
                  : summaryError || rawError
                  ? `Chi tiết: ${[summaryError, rawError].filter(Boolean).join(' · ')}`
                  : 'Đang hiển thị snapshot dự phòng'}
                {lastAttemptAt ? ` · Kiểm tra lúc ${lastAttemptAt}` : ''}
              </span>
            )}
          </div>
        </div>


      </div>

      {/* TAB 1: TRACKING SỐ BÁN */}
      {trackingTab === 'soban' && (
        <div className="grid grid-cols-1 items-start gap-2 sm:gap-4">
          <HorizontalComparisonChart
            title={selectedSalesProduct + ' theo NPP'}
            actualLabel="Thực hiện"
            missingLabel="Còn thiếu"
            targetLabel="Chỉ tiêu"
            unitSuffix="tấn"
            decimals={2}
            rows={filteredSalesRows}
            summaryLabel="Tổng HN3"
            showSummary={true}
            copyStatus={copyStatus}
            copyMessage={copyMessage}
            onCopyImage={handleCopySalesChartImage}
            onShareToZalo={handleShareSalesToZalo}
          />
        </div>
      )}

      {/* TAB 2: TRACKING TRƯNG BÀY */}
      {trackingTab === 'trungbay' && (
        <div className={`bg-white rounded-xl border overflow-hidden ${
          isTetTheme ? 'border-[#D9B66F]/55 shadow-[0_2px_10px_rgba(217,182,111,0.08)]' : 'border-slate-200'
        }`}>
          {/* Tiêu đề + Nút Sao chép ảnh & Gửi ảnh qua Zalo */}
          <div className={`px-2.5 py-2 sm:px-4 sm:py-3.5 border-b flex items-center justify-between gap-1.5 sm:gap-2.5 ${
            isTetTheme ? 'border-[#F0E3DB]' : 'border-slate-200'
          }`}>
            <h2 className="text-xs sm:text-lg font-bold text-slate-900 tracking-tight truncate min-w-0">
              {displaySectionTitle}
            </h2>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {copyMessage && (
                <span
                  role="status"
                  className={`hidden sm:inline text-xs font-medium ${
                    copyStatus === 'error' ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {copyMessage}
                </span>
              )}
              <button
                type="button"
                onClick={handleCopyChartImage}
                className="min-h-[44px] sm:min-h-[38px] sm:min-h-[38px] px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copyStatus === 'copied' || copyStatus === 'fallback' ? (
                  <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-700 shrink-0" />
                ) : (
                  <Copy className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-700 shrink-0" />
                )}
                <span>Sao chép ảnh</span>
              </button>

              <button
                type="button"
                onClick={handleShareToZalo}
                className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] w-11 h-11 sm:w-9 sm:h-9 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                title="Gửi ảnh qua Zalo"
                aria-label="Gửi ảnh qua Zalo"
              >
                <ZaloIcon className="w-5 h-5 shrink-0" />
              </button>
            </div>
          </div>

          {displayMode === 'natural' && (
            <div className="px-2.5 py-1.5 sm:px-4 sm:py-3 border-b border-slate-200 bg-slate-50/50">
              <div className="flex items-center gap-2 sm:max-w-sm">
                <label htmlFor="tracking-display-npp-select" className="shrink-0 text-[11px] sm:text-xs font-semibold text-slate-700">Đội Bán Hàng</label>
                <select
                  id="tracking-display-npp-select"
                  aria-label="Lọc theo đội bán hàng"
                  value={selectedNpp}
                  onChange={(e) => setSelectedNpp(e.target.value as 'Tất cả' | TrackingNppName)}
                  className="min-h-[44px] sm:min-h-[38px] sm:min-h-[38px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 sm:px-3 py-1 sm:py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-emerald-600 cursor-pointer"
                >
                  <option value="Tất cả">Tất cả</option>
                  {TRACKING_NPP_LIST.map((npp) => <option key={npp} value={npp}>{npp}</option>)}
                </select>
              </div>
            </div>
          )}

          {displayMode !== 'natural' ? (
            displayMode === 'cttb_detail' && !rawDisplayLoaded && selectedProgramRowsRaw.length === 0 ? (
              <div className="p-4">
                <div className="bg-amber-50/70 border border-amber-200 rounded-lg px-4 py-3 text-xs sm:text-sm text-amber-900 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">
                      Thiếu dữ liệu chi tiết cho CTTB &ldquo;{selectedCttb}&rdquo;
                    </div>
                    <div className="mt-0.5 text-xs text-amber-800">
                      Chưa tải được dữ liệu từ tab DATA TRƯNG BÀY (gid=1725910709). Hãy bấm &ldquo;Làm mới&rdquo; hoặc xem tạm mục Tổng hợp CTTB / Mắm 584NT.
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <CttbHorizontalBarChart
                rows={sortedCttbRows}
                sortKey={cttbSortKey}
                sortDir={cttbSortDir}
                onToggleSort={handleToggleCttbSort}
              />
            )
          ) : (
            <div className="divide-y divide-slate-200">
              <div className="px-4 py-2.5 bg-slate-50/70 text-xs text-slate-700 flex items-start sm:items-center gap-2">
                <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  Ghi chú: Chương trình Tự nhiên không có cột đạt số; hệ thống tính Có ảnh là phần thực hiện và Chưa có ảnh là phần còn thiếu trong tổng khách tham gia.
                </span>
              </div>

              <div className="[&>div]:border-0 [&>div]:rounded-none">
                <HorizontalComparisonChart
                  title="Trưng bày Tự nhiên — Có ảnh trên tổng khách tham gia"
                  actualLabel="Thực hiện (Có ảnh)"
                  missingLabel="Chưa có ảnh"
                  targetLabel="Chỉ tiêu (Khách tham gia)"
                  decimals={0}
                  rows={filteredNatural.map((r) => ({
                    npp: r.npp,
                    target: r.target,
                    actual: r.photo,
                  }))}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Zalo Share / Fallback Modal */}
      {zaloShareModal.isOpen && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs"
          onClick={() => setZaloShareModal((prev) => ({ ...prev, isOpen: false }))}
        >
          <div
            ref={zaloModalRef}
            role="dialog"
            aria-modal="true"
            aria-label="Gửi ảnh và chú thích qua Zalo"
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0068FF] px-4 sm:px-5 py-3.5 text-white flex items-center justify-between shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  Gửi ảnh qua Zalo — {zaloShareModal.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại chia sẻ Zalo"
                onClick={() => setZaloShareModal((prev) => ({ ...prev, isOpen: false }))}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 ml-2"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 text-xs text-slate-700">
              <div className="p-3 rounded-xl border bg-blue-50/70 border-blue-200 text-blue-950 leading-relaxed">
                {zaloShareModal.note}
              </div>

              {/* Caption preview & Copy caption */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="cttb-zalo-caption-preview"
                    className="text-xs font-bold text-slate-800"
                  >
                    Chú thích gửi kèm Zalo:
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyCaptionInModal}
                    className="px-3 py-1.5 bg-[#0068FF] hover:bg-[#0052cc] text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {captionCopied ? (
                      <Check className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{captionCopied ? 'Đã sao chép chú thích' : 'Sao chép chú thích'}</span>
                  </button>
                </div>
                <textarea
                  id="cttb-zalo-caption-preview"
                  readOnly
                  rows={7}
                  value={zaloShareModal.caption}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-800 font-medium leading-relaxed outline-none resize-none normal-case"
                />
              </div>

              {/* Image preview & Copy/Download image */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    Ảnh báo cáo (.PNG):
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyImageInModal}
                      className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {modalImageCopied ? (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{modalImageCopied ? 'Đã sao chép ảnh' : 'Sao chép ảnh'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        triggerPngDownload(zaloShareModal.dataUrl, zaloShareModal.fileName)
                      }
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>Tải ảnh (.PNG)</span>
                    </button>
                    <a
                      href="https://chat.zalo.me"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#0068FF] shrink-0" />
                      <span>Mở Zalo Web</span>
                    </a>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl bg-slate-100 p-2 sm:p-3 overflow-auto max-h-[340px] flex justify-center">
                  {zaloShareModal.dataUrl ? (
                    <img
                      src={zaloShareModal.dataUrl}
                      alt={zaloShareModal.title}
                      className="w-full h-auto rounded-lg border border-slate-300 object-contain"
                    />
                  ) : null}
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setZaloShareModal((prev) => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TrackingDashboard;
