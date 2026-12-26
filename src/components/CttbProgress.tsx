import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Store, Calendar, List, X, Search, Info, Filter, Download, ArrowLeft, User, Eye, RefreshCw, Maximize2, Minimize2, ArrowUpDown, ChevronDown } from 'lucide-react';
import { SheetDataState, TuNhienRecord, MeizanRecord } from '../types';
import { mockTrungBayListData } from '../mockData';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { cleanEmployeeName, sortAndFormatEmployeeNames, normStr, matchCttbEmployee, matchCttbProgram } from '../utils/sheetParser';

import { notify } from '../utils/notify';
import { useDialogFocus } from '../utils/useDialogFocus';
import { formatPercent } from '../utils/formatters';
import ZaloShareImageModal, { ZaloIcon } from './ZaloShareImageModal';
import { useAppTheme } from '../theme/themeConfig';
import { TetCardAccent } from './TetThemeAssets';

const formatNoPhotoPercentage = (noPhotos: number, total: number): string => {
  if (total <= 0 || noPhotos <= 0) return formatPercent(0);
  const pct = (noPhotos / total) * 100;
  return formatPercent(pct, pct < 0.1 ? 2 : 1);
};

export const DEFAULT_TU_NHIEN_RECORDS: TuNhienRecord[] = [
  { rowNum: 2, employeeName: 'Lê Thị Hương', khThamGia: 145, khDat: 50, khKhongBoAnh: 95, rate: (50 / 145) * 100 },
  { rowNum: 3, employeeName: 'Nguyễn Thành Thực', khThamGia: 175, khDat: 20, khKhongBoAnh: 155, rate: (20 / 175) * 100 },
  { rowNum: 4, employeeName: 'Bùi Mạnh Cường', khThamGia: 192, khDat: 40, khKhongBoAnh: 152, rate: (40 / 192) * 100 },
  { rowNum: 5, employeeName: 'Nguyễn Sỹ Vũ', khThamGia: 174, khDat: 26, khKhongBoAnh: 148, rate: (26 / 174) * 100 },
  { rowNum: 6, employeeName: 'Dương Thị Thanh', khThamGia: 178, khDat: 48, khKhongBoAnh: 130, rate: (48 / 178) * 100 },
  { rowNum: 7, employeeName: 'Vũ Anh Tùng', khThamGia: 179, khDat: 50, khKhongBoAnh: 129, rate: (50 / 179) * 100 },
  { rowNum: 8, employeeName: 'Nguyễn Thị Hưng Nguyên', khThamGia: 144, khDat: 34, khKhongBoAnh: 110, rate: (34 / 144) * 100 },
  { rowNum: 9, employeeName: 'Nguyễn Đức Tuấn', khThamGia: 24, khDat: 14, khKhongBoAnh: 10, rate: (14 / 24) * 100 }
];

export const DEFAULT_MEIZAN_RECORDS: MeizanRecord[] = [
  { rowNum: 32, employeeName: 'Lê Thị Hương', khThamGia: 1, khDat: 0, rate: 0, khKhongBoAnh: 1 },
  { rowNum: 33, employeeName: 'Nguyễn Thành Thực', khThamGia: 0, khDat: 0, rate: 0, khKhongBoAnh: 0 },
  { rowNum: 34, employeeName: 'Bùi Mạnh Cường', khThamGia: 0, khDat: 0, rate: 0, khKhongBoAnh: 0 },
  { rowNum: 35, employeeName: 'Nguyễn Sỹ Vũ', khThamGia: 1, khDat: 0, rate: 0, khKhongBoAnh: 1 },
  { rowNum: 36, employeeName: 'Dương Thị Thanh', khThamGia: 0, khDat: 0, rate: 0, khKhongBoAnh: 0 },
  { rowNum: 37, employeeName: 'Vũ Anh Tùng', khThamGia: 0, khDat: 0, rate: 0, khKhongBoAnh: 0 },
  { rowNum: 38, employeeName: 'Nguyễn Thị Hưng Nguyên', khThamGia: 1, khDat: 0, rate: 0, khKhongBoAnh: 1 },
  { rowNum: 39, employeeName: 'Nguyễn Đức Tuấn', khThamGia: 0, khDat: 0, rate: 0, khKhongBoAnh: 0 }
];

interface CttbProgressProps {
  cttbData: SheetDataState['cttbData'];
  selectedEmployeeName: string; // Could be 'Tất cả' or specific name
  isEmployeeView: boolean;
  trungBayListData?: any[];
  employees?: any[];
  employeeMappings?: any[];
  tuNhienRecords?: SheetDataState['tuNhienRecords'];
  meizanRecords?: SheetDataState['meizanRecords'];
  onSelectEmployee?: (name: string) => void;
  onDetailViewChange?: (isOpen: boolean) => void;
}

// Full, realistic mock details matching programSummaries baseline targets
export const mockCttbEmployeeDetails: { [prog: string]: { [empName: string]: { khDat: number; khThamGia: number; khKhongBoAnh: number } } } = {
  'Thuê Kệ': {
    'Lê Thị Hương': { khDat: 0, khThamGia: 60, khKhongBoAnh: 41 },
    'Nguyễn Thành Thực': { khDat: 0, khThamGia: 46, khKhongBoAnh: 23 },
    'Bùi Mạnh Cường': { khDat: 0, khThamGia: 46, khKhongBoAnh: 19 },
    'Nguyễn Sỹ Vũ': { khDat: 0, khThamGia: 37, khKhongBoAnh: 14 },
    'Dương Thị Thanh': { khDat: 0, khThamGia: 56, khKhongBoAnh: 29 },
    'Vũ Anh Tùng': { khDat: 0, khThamGia: 45, khKhongBoAnh: 20 },
    'Nguyễn Thị Hưng Nguyên': { khDat: 0, khThamGia: 38, khKhongBoAnh: 23 },
    'Nguyễn Đức Tuấn': { khDat: 0, khThamGia: 5, khKhongBoAnh: 5 }
  },
  'CTTB MEIZAN': {
    'Lê Thị Hương': { khDat: 0, khThamGia: 1, khKhongBoAnh: 1 },
    'Nguyễn Thành Thực': { khDat: 0, khThamGia: 0, khKhongBoAnh: 0 },
    'Bùi Mạnh Cường': { khDat: 0, khThamGia: 0, khKhongBoAnh: 0 },
    'Nguyễn Sỹ Vũ': { khDat: 0, khThamGia: 1, khKhongBoAnh: 1 },
    'Dương Thị Thanh': { khDat: 0, khThamGia: 0, khKhongBoAnh: 0 },
    'Vũ Anh Tùng': { khDat: 0, khThamGia: 0, khKhongBoAnh: 0 },
    'Nguyễn Thị Hưng Nguyên': { khDat: 0, khThamGia: 1, khKhongBoAnh: 1 },
    'Nguyễn Đức Tuấn': { khDat: 0, khThamGia: 0, khKhongBoAnh: 0 }
  },
  'Nước Rửa Chén': {
    'Lê Thị Hương': { khDat: 0, khThamGia: 12, khKhongBoAnh: 8 },
    'Nguyễn Thành Thực': { khDat: 0, khThamGia: 3, khKhongBoAnh: 3 },
    'Bùi Mạnh Cường': { khDat: 1, khThamGia: 15, khKhongBoAnh: 4 },
    'Nguyễn Sỹ Vũ': { khDat: 0, khThamGia: 6, khKhongBoAnh: 1 },
    'Dương Thị Thanh': { khDat: 0, khThamGia: 4, khKhongBoAnh: 3 },
    'Vũ Anh Tùng': { khDat: 0, khThamGia: 10, khKhongBoAnh: 5 },
    'Nguyễn Thị Hưng Nguyên': { khDat: 0, khThamGia: 7, khKhongBoAnh: 5 },
    'Nguyễn Đức Tuấn': { khDat: 0, khThamGia: 1, khKhongBoAnh: 1 }
  },
  'Giặt Xả': {
    'Lê Thị Hương': { khDat: 1, khThamGia: 14, khKhongBoAnh: 12 },
    'Nguyễn Thành Thực': { khDat: 1, khThamGia: 9, khKhongBoAnh: 7 },
    'Bùi Mạnh Cường': { khDat: 0, khThamGia: 11, khKhongBoAnh: 4 },
    'Nguyễn Sỹ Vũ': { khDat: 2, khThamGia: 15, khKhongBoAnh: 5 },
    'Dương Thị Thanh': { khDat: 0, khThamGia: 14, khKhongBoAnh: 11 },
    'Vũ Anh Tùng': { khDat: 0, khThamGia: 7, khKhongBoAnh: 1 },
    'Nguyễn Thị Hưng Nguyên': { khDat: 0, khThamGia: 9, khKhongBoAnh: 6 },
    'Nguyễn Đức Tuấn': { khDat: 0, khThamGia: 1, khKhongBoAnh: 1 }
  },
  'TRÀ VINATEA': {
    'Lê Thị Hương': { khDat: 0, khThamGia: 2, khKhongBoAnh: 2 },
    'Nguyễn Thành Thực': { khDat: 0, khThamGia: 1, khKhongBoAnh: 1 },
    'Bùi Mạnh Cường': { khDat: 0, khThamGia: 1, khKhongBoAnh: 0 },
    'Nguyễn Sỹ Vũ': { khDat: 0, khThamGia: 1, khKhongBoAnh: 0 },
    'Dương Thị Thanh': { khDat: 0, khThamGia: 1, khKhongBoAnh: 1 },
    'Vũ Anh Tùng': { khDat: 0, khThamGia: 1, khKhongBoAnh: 0 },
    'Nguyễn Thị Hưng Nguyên': { khDat: 0, khThamGia: 2, khKhongBoAnh: 0 },
    'Nguyễn Đức Tuấn': { khDat: 0, khThamGia: 0, khKhongBoAnh: 0 }
  },
  'Gạo': {
    'Lê Thị Hương': { khDat: 0, khThamGia: 10, khKhongBoAnh: 8 },
    'Nguyễn Thành Thực': { khDat: 0, khThamGia: 3, khKhongBoAnh: 1 },
    'Bùi Mạnh Cường': { khDat: 0, khThamGia: 3, khKhongBoAnh: 2 },
    'Nguyễn Sỹ Vũ': { khDat: 0, khThamGia: 7, khKhongBoAnh: 1 },
    'Dương Thị Thanh': { khDat: 0, khThamGia: 2, khKhongBoAnh: 2 },
    'Vũ Anh Tùng': { khDat: 0, khThamGia: 6, khKhongBoAnh: 3 },
    'Nguyễn Thị Hưng Nguyên': { khDat: 0, khThamGia: 10, khKhongBoAnh: 7 },
    'Nguyễn Đức Tuấn': { khDat: 0, khThamGia: 1, khKhongBoAnh: 1 }
  },
  'Nam Dương': {
    'Lê Thị Hương': { khDat: 0, khThamGia: 7, khKhongBoAnh: 5 },
    'Nguyễn Thành Thực': { khDat: 0, khThamGia: 2, khKhongBoAnh: 2 },
    'Bùi Mạnh Cường': { khDat: 0, khThamGia: 4, khKhongBoAnh: 0 },
    'Nguyễn Sỹ Vũ': { khDat: 0, khThamGia: 6, khKhongBoAnh: 3 },
    'Dương Thị Thanh': { khDat: 0, khThamGia: 6, khKhongBoAnh: 4 },
    'Vũ Anh Tùng': { khDat: 5, khThamGia: 7, khKhongBoAnh: 1 },
    'Nguyễn Thị Hưng Nguyên': { khDat: 0, khThamGia: 5, khKhongBoAnh: 3 },
    'Nguyễn Đức Tuấn': { khDat: 0, khThamGia: 0, khKhongBoAnh: 0 }
  },
  'Mắm 584NT': {
    'Lê Thị Hương': { khDat: 0, khThamGia: 1, khKhongBoAnh: 1 },
    'Nguyễn Thành Thực': { khDat: 0, khThamGia: 0, khKhongBoAnh: 0 },
    'Bùi Mạnh Cường': { khDat: 0, khThamGia: 2, khKhongBoAnh: 0 },
    'Nguyễn Sỹ Vũ': { khDat: 0, khThamGia: 5, khKhongBoAnh: 0 },
    'Dương Thị Thanh': { khDat: 0, khThamGia: 1, khKhongBoAnh: 1 },
    'Vũ Anh Tùng': { khDat: 0, khThamGia: 2, khKhongBoAnh: 2 },
    'Nguyễn Thị Hưng Nguyên': { khDat: 0, khThamGia: 2, khKhongBoAnh: 1 },
    'Nguyễn Đức Tuấn': { khDat: 0, khThamGia: 0, khKhongBoAnh: 0 }
  },
  'Trưng Bày Tự Nhiên': {
    'Lê Thị Hương': { khDat: 50, khThamGia: 145, khKhongBoAnh: 95 },
    'Nguyễn Thành Thực': { khDat: 20, khThamGia: 175, khKhongBoAnh: 155 },
    'Bùi Mạnh Cường': { khDat: 40, khThamGia: 192, khKhongBoAnh: 152 },
    'Nguyễn Sỹ Vũ': { khDat: 26, khThamGia: 174, khKhongBoAnh: 148 },
    'Dương Thị Thanh': { khDat: 48, khThamGia: 178, khKhongBoAnh: 130 },
    'Vũ Anh Tùng': { khDat: 50, khThamGia: 179, khKhongBoAnh: 129 },
    'Nguyễn Thị Hưng Nguyên': { khDat: 30, khThamGia: 177, khKhongBoAnh: 147 },
    'Nguyễn Đức Tuấn': { khDat: 16, khThamGia: 104, khKhongBoAnh: 88 }
  }
};

const getRowKeyValueUncached = (row: any, searchTerms: string[], fallback: string = '') => {
  const rowKeys = Object.keys(row);
  
  const isEmployeeSearch = searchTerms.some(term => {
    const t = term.toLowerCase();
    return t.includes('nhan vien') || t.includes('nhân viên') || t === 'nv' || t === 'employee' || t === 'staff';
  });

  const cleanVal = (val: any) => {
    if (val === null || val === undefined) return fallback;
    const s = String(val).trim();
    const sUpper = s.toUpperCase();
    if (
      s.toLowerCase() === 'null' || 
      s.toLowerCase() === 'undefined' || 
      sUpper === '#N/A' || 
      sUpper.startsWith('#N/A') || 
      sUpper === '#REF!' || 
      sUpper.startsWith('#REF!') || 
      sUpper === '#VALUE!' || 
      sUpper.startsWith('#VALUE!') ||
      sUpper === '#NAME?' ||
      sUpper === '#DIV/0!'
    ) {
      return fallback;
    }
    return isEmployeeSearch ? cleanEmployeeName(s) : s;
  };

  // 1. Direct exact match (case insensitive, trimmed)
  for (const term of searchTerms) {
    const found = rowKeys.find(k => k.toLowerCase().trim() === term.toLowerCase().trim());
    if (found !== undefined && row[found] !== undefined) {
      return cleanVal(row[found]);
    }
  }

  // 2. Exact normalized match
  const normalizedTerms = searchTerms.map(term => 
    term.toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '')
  );

  const normKList = rowKeys.map(k => ({
    original: k,
    norm: k.toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '')
  }));

  for (const normTerm of normalizedTerms) {
    if (!normTerm) continue;
    const found = normKList.find(nk => nk.norm === normTerm);
    if (found && row[found.original] !== undefined) {
      return cleanVal(row[found.original]);
    }
  }

  // 3. Fallback to containing substring but matching word boundaries or specifics
  for (const normTerm of normalizedTerms) {
    if (!normTerm) continue;
    const candidates = normKList.filter(nk => nk.norm.includes(normTerm));
    if (candidates.length > 0) {
      if (normTerm.includes('khachhang') || normTerm === 'khachhang') {
        const preferred = candidates.find(nk => nk.norm.includes('ten'));
        if (preferred && row[preferred.original] !== undefined) {
          return cleanVal(row[preferred.original]);
        }
      }
      if (normTerm.includes('cttb') || normTerm === 'cttb') {
        const preferred = candidates.find(nk => nk.norm.includes('ten'));
        if (preferred && row[preferred.original] !== undefined) {
          return cleanVal(row[preferred.original]);
        }
      }
      if (row[candidates[0].original] !== undefined) {
        return cleanVal(row[candidates[0].original]);
      }
    }
  }

  return fallback;
};

const getRowKeyValue = (row: any, searchTerms: string[], fallback: string = '') => {
  if (!row) return fallback;
  if (!row.__keyCache) {
    row.__keyCache = {};
  }
  const cacheKey = searchTerms.join('|');
  if (row.__keyCache[cacheKey] !== undefined) {
    return row.__keyCache[cacheKey];
  }
  const result = getRowKeyValueUncached(row, searchTerms, fallback);
  row.__keyCache[cacheKey] = result;
  return result;
};

export const normalizeNameCompare = (name: unknown): string => {
  return String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFC')
    .toLowerCase();
};

const cleanNameCompare = (aStr: string | undefined | null, bStr: string | undefined | null) => {
  if (!aStr || !bStr) return false;
  const normA = normalizeNameCompare(aStr);
  const normB = normalizeNameCompare(bStr);
  if (normA === normB) return true;

  const cleanA = normA.replace(/^(nv|nhân viên|nhan vien)\s*[:.-]?\s*/i, '').trim();
  const cleanB = normB.replace(/^(nv|nhân viên|nhan vien)\s*[:.-]?\s*/i, '').trim();
  if (cleanA === cleanB) return true;

  const clean = (s: string) => s.toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, '');
  return clean(cleanA) === clean(cleanB);
};

export const normalizeProgText = (s: string): string => {
  if (!s) return '';
  return s.toLowerCase().trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ');
};

export const getProgramCategory = (progName: string): string | null => {
  if (!progName) return null;
  const norm = normalizeProgText(progName);
  
  // 1. Trưng Bày Tự Nhiên (MUST check first to avoid generic 'trung bay' or 'ke')
  if (norm.includes('tu nhien') || norm.includes('tbtn') || norm.includes('tbnt') || norm.includes('tb tn') || norm === 'tn' || norm.includes('tu-nhien')) {
    return 'Trưng Bày Tự Nhiên';
  }
  
  // 2. Nam Dương
  if (norm.includes('nam duong') || norm.includes('namduong')) {
    return 'Nam Dương';
  }
  
  // 3. Nước Rửa Chén
  if (norm.includes('nuoc rua chen') || norm.includes('rua chen') || norm.includes('nrc')) {
    return 'Nước Rửa Chén';
  }
  
  // 4. Giặt Xả
  if (norm.includes('giat xa') || norm.includes('giat') || norm.includes('xa')) {
    return 'Giặt Xả';
  }
  
  // 5. Gạo
  if (norm.includes('gao')) {
    return 'Gạo';
  }
  
  // 6. Mắm 584NT
  if (norm.includes('584') || norm.includes('mam')) {
    return 'Mắm 584NT';
  }
  
  // 7. TRÀ VINATEA
  if (norm.includes('vinatea') || (norm.includes('tra') && !norm.includes('trang') && !norm.includes('trung'))) {
    return 'TRÀ VINATEA';
  }
  
  // 8. Thuê Kệ
  if (norm.includes('thue ke') || norm.includes('thueke') || (norm.includes('ke') && !norm.includes('ket') && !norm.includes('ken') && !norm.includes('meizan'))) {
    return 'Thuê Kệ';
  }

  // 9. CTTB MEIZAN
  if (norm.includes('meizan')) {
    return 'CTTB MEIZAN';
  }

  return null;
};

export const matchProgramName = (progInRow: string, targetProg: string): boolean => {
  if (!progInRow || !targetProg) return false;
  if (cleanNameCompare(progInRow, targetProg)) return true;
  
  const normRow = normalizeProgText(progInRow);
  const normTarget = normalizeProgText(targetProg);
  
  if (normRow === normTarget) return true;

  const catRow = getProgramCategory(progInRow);
  const catTarget = getProgramCategory(targetProg);
  
  if (catRow && catTarget) {
    return catRow === catTarget;
  }
  
  // Strict substring matching only if target is not generic and length >= 4
  if (normTarget.length >= 4 && normRow.includes(normTarget)) {
    return true;
  }

  return false;
};

export default function CttbProgress({ cttbData, selectedEmployeeName, isEmployeeView, trungBayListData, employees, employeeMappings, tuNhienRecords, meizanRecords, onDetailViewChange }: CttbProgressProps) {
  const { isTetTheme } = useAppTheme();
  const [selectedDetailProgram, setSelectedDetailProgram] = useState<string | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: 'name' | 'khThamGia' | 'khDat' | 'rate' | 'chuaDat' | 'zeroPhoto'; direction: 'asc' | 'desc' } | null>(null);
  const [selectedEmpInDetail, setSelectedEmpInDetail] = useState<string | null>(null);
  const [isDetailFullscreen, setIsDetailFullscreen] = useState<boolean>(false);

  const toggleDetailFullscreen = () => {
    const isCurrentlyFullscreen = !!(
      document.fullscreenElement ||
      (document as any).webkitFullscreenElement ||
      (document as any).mozFullScreenElement ||
      (document as any).msFullscreenElement ||
      isDetailFullscreen
    );

    if (!isCurrentlyFullscreen) {
      const docEl = document.documentElement as any;
      const requestFs =
        docEl.requestFullscreen ||
        docEl.webkitRequestFullscreen ||
        docEl.mozRequestFullScreen ||
        docEl.msRequestFullscreen;

      if (document.fullscreenEnabled !== false && typeof requestFs === 'function') {
        try {
          const promise = requestFs.call(docEl);
          if (promise && typeof promise.catch === 'function') {
            promise.catch(() => {});
          }
        } catch {
          // Ignore sync errors
        }
      }
      setIsDetailFullscreen(true);
    } else {
      const exitFs =
        document.exitFullscreen ||
        (document as any).webkitExitFullscreen ||
        (document as any).mozCancelFullScreen ||
        (document as any).msExitFullscreen;

      const hasNativeFs = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );

      if (hasNativeFs && typeof exitFs === 'function') {
        try {
          const promise = exitFs.call(document);
          if (promise && typeof promise.catch === 'function') {
            promise.catch(() => {});
          }
        } catch {
          // Ignore sync errors
        }
      }
      setIsDetailFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      const hasNativeFs = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
      if (hasNativeFs) {
        setIsDetailFullscreen(true);
      } else if (!hasNativeFs && isDetailFullscreen && document.fullscreenEnabled !== false) {
        setIsDetailFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, [isDetailFullscreen]);

  const detailModalCaptureRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(!!selectedDetailProgram, detailModalCaptureRef, () => setSelectedDetailProgram(null));
  const [sharingCttbDetail, setSharingCttbDetail] = useState(false);
  const [cttbZaloModalState, setCttbZaloModalState] = useState<{
    isOpen: boolean;
    title: string;
    subTitle?: string;
    dataUrl: string;
    blob: Blob | null;
    fileName: string;
    copied: boolean;
  } | null>(null);

  const handleShareZaloCttbDetail = async () => {
    const targetEl = detailModalCaptureRef.current;
    if (!targetEl || !selectedDetailProgram) return;

    setSharingCttbDetail(true);
    let exportNode: HTMLElement | null = null;

    try {
      if (document.fonts?.ready) {
        try {
          await document.fonts.ready;
        } catch {
          // ignore font readiness failures
        }
      }

      const isMobileViewport = window.innerWidth < 768;
      const isTabletBelowLg = window.innerWidth < 1024;
      const desktopTableOrig = Array.from(targetEl.querySelectorAll('table')).find(
        (tbl) => (tbl as HTMLElement).closest('.hidden.md\\:flex') !== null || (tbl as HTMLElement).offsetParent !== null
      ) as HTMLElement | undefined;

      let requiredWidth = isMobileViewport
        ? 430
        : Math.max(900, Math.ceil(targetEl.scrollWidth), desktopTableOrig ? Math.ceil(desktopTableOrig.scrollWidth + 32) : 0);

      exportNode = targetEl.cloneNode(true) as HTMLElement;

      // Remove inactive responsive branches so hidden layouts cannot skew width/height
      const allDivs = Array.from(exportNode.querySelectorAll<HTMLElement>('div, span'));
      allDivs.forEach((el) => {
        const cls = el.classList;
        if (isMobileViewport) {
          // Remove desktop-only KPI banner, desktop table wrapper, presentation footer, and badge
          if (cls.contains('hidden') && cls.contains('lg:grid')) el.remove();
          else if (cls.contains('hidden') && cls.contains('md:flex')) el.remove();
          else if (cls.contains('hidden') && cls.contains('sm:flex')) el.remove();
          else if (cls.contains('hidden') && cls.contains('sm:inline-block')) el.remove();
        } else {
          // Desktop/tablet export: remove mobile table wrapper and unused KPI card
          if (cls.contains('md:hidden') && cls.contains('block')) el.remove();
          if (isTabletBelowLg) {
            if (cls.contains('hidden') && cls.contains('lg:grid')) el.remove();
          } else {
            if (cls.contains('lg:hidden')) el.remove();
          }
        }
      });

      // Remove action buttons (and their wrapper when it only contains buttons) so title uses full width
      const actionContainers = new Set<HTMLElement>();
      Array.from(exportNode.querySelectorAll('button')).forEach((btn) => {
        const parent = btn.parentElement;
        if (parent && parent !== exportNode) actionContainers.add(parent);
        btn.remove();
      });
      actionContainers.forEach((container) => {
        if (container.children.length === 0) container.remove();
      });

      // Allow long program names to wrap cleanly instead of clipping with ellipsis
      exportNode.querySelectorAll<HTMLElement>('.truncate').forEach((el) => {
        el.style.whiteSpace = 'normal';
        el.style.overflow = 'visible';
        el.style.textOverflow = 'clip';
        el.style.overflowWrap = 'anywhere';
      });

      // Disable transitions/animations and remove sticky positioning so thead/tfoot never overlap rows
      exportNode.querySelectorAll<HTMLElement>('*').forEach((el) => {
        el.style.transition = 'none';
        el.style.animation = 'none';
      });
      exportNode.querySelectorAll<HTMLElement>('thead, tfoot').forEach((el) => {
        el.style.position = 'static';
        el.style.top = 'auto';
        el.style.bottom = 'auto';
      });

      // Unwrap ONLY scroll and height-constraining wrappers.
      // Do NOT force width: 100% on mx-3 KPI cards or height: auto on h-1.5 progress bars!
      exportNode.querySelectorAll<HTMLElement>('.overflow-y-auto, .overflow-x-auto, .overflow-auto, .max-h-full').forEach((el) => {
        el.style.overflow = 'visible';
        el.style.overflowX = 'visible';
        el.style.overflowY = 'visible';
        el.style.maxHeight = 'none';
        el.style.minHeight = '0';
        el.style.height = 'auto';
        el.style.flex = 'none';
        el.style.boxSizing = 'border-box';
      });

      // Relax table-area flex/overflow wrapper(s) without affecting header flex items or KPI card margins
      Array.from(exportNode.querySelectorAll<HTMLElement>('div')).forEach((el) => {
        const cls = el.classList;
        if (cls.contains('min-h-0') && cls.contains('flex-col')) {
          el.style.overflow = 'visible';
          el.style.maxHeight = 'none';
          el.style.minHeight = '0';
          el.style.height = 'auto';
          el.style.flex = 'none';
        }
        // Keep mobile KPI card strictly constrained within its mx-3 margins
        if (cls.contains('lg:hidden') && cls.contains('mx-3')) {
          el.style.width = 'auto';
          el.style.minWidth = '0';
          el.style.maxWidth = 'none';
          el.style.boxSizing = 'border-box';
          el.style.height = 'auto';
          el.style.maxHeight = 'none';
        }
      });

      Object.assign(exportNode.style, {
        position: 'fixed',
        left: '-100000px',
        top: '0',
        zIndex: '-1',
        margin: '0',
        transform: 'none',
        opacity: '1',
        width: `${requiredWidth}px`,
        minWidth: `${requiredWidth}px`,
        maxWidth: 'none',
        height: 'auto',
        maxHeight: 'none',
        minHeight: '0',
        overflow: 'visible',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        boxShadow: 'none',
      });

      document.body.appendChild(exportNode);
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );

      // Expand width if table content requires more horizontal room
      const activeTable = exportNode.querySelector('table') as HTMLElement | null;
      if (activeTable) {
        const neededW = Math.ceil(activeTable.scrollWidth + 28);
        if (neededW > requiredWidth) {
          requiredWidth = neededW;
          exportNode.style.width = `${requiredWidth}px`;
          exportNode.style.minWidth = `${requiredWidth}px`;
          await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          );
        }
      }

      const rootRect = exportNode.getBoundingClientRect();
      let maxBottom = rootRect.bottom;
      let maxRight = rootRect.right;
      exportNode.querySelectorAll('table, thead, tbody, tfoot, tr, th, td').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom > maxBottom) maxBottom = r.bottom;
        if (r.right > maxRight) maxRight = r.right;
      });

      const captureWidth = Math.ceil(
        Math.max(requiredWidth, exportNode.scrollWidth, rootRect.width, maxRight - rootRect.left)
      );
      const captureHeight = Math.ceil(
        Math.max(exportNode.scrollHeight, rootRect.height, maxBottom - rootRect.top)
      ) + 4;

      // Clamp pixelRatio to prevent iOS Safari / Android WebView canvas truncation
      let safePixelRatio = 2;
      const maxSidePx = 4096;
      const maxHeightPx = 8192;
      const maxAreaPx = 15_000_000;
      if (captureWidth * safePixelRatio > maxSidePx) {
        safePixelRatio = Math.min(safePixelRatio, maxSidePx / captureWidth);
      }
      if (captureHeight * safePixelRatio > maxHeightPx) {
        safePixelRatio = Math.min(safePixelRatio, maxHeightPx / captureHeight);
      }
      if (captureWidth * captureHeight * safePixelRatio * safePixelRatio > maxAreaPx) {
        safePixelRatio = Math.min(
          safePixelRatio,
          Math.sqrt(maxAreaPx / (captureWidth * captureHeight))
        );
      }
      safePixelRatio = Math.max(0.75, Math.floor(safePixelRatio * 100) / 100);

      const dataUrl = await toPng(exportNode, {
        quality: 0.98,
        cacheBust: true,
        pixelRatio: safePixelRatio,
        backgroundColor: '#ffffff',
        width: captureWidth,
        height: captureHeight,
        canvasWidth: captureWidth,
        canvasHeight: captureHeight,
        style: {
          position: 'static',
          left: '0',
          top: '0',
          margin: '0',
          transform: 'none',
          opacity: '1',
          width: `${captureWidth}px`,
          height: `${captureHeight}px`,
          boxSizing: 'border-box',
        },
      });

      if (!dataUrl || !dataUrl.startsWith('data:image/png')) {
        throw new Error('Dữ liệu ảnh PNG không hợp lệ.');
      }

      const dataParts = dataUrl.split(',');
      const binary = atob(dataParts[1] || '');
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'image/png' });

      const cleanTitle = selectedDetailProgram
        .replace(/[^a-zA-Z0-9_ÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂưăạảấầẩẫậắằẳẵặẹẻẽềềểỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴÝỶỸửữựỳỵỷỹ\s]/g, '')
        .trim()
        .replace(/\s+/g, '_');
      const fileName = `TienDo_CTTB_${cleanTitle || 'ChuongTrinh'}.png`;

      let copied = false;
      if (navigator.clipboard && window.ClipboardItem) {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob })
          ]);
          copied = true;
        } catch (clipErr) {
          console.warn('Clipboard write failed:', clipErr);
        }
      }

      const imageFile = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [imageFile] })) {
        try {
          await navigator.share({
            title: `Tiến Độ CTTB - ${selectedDetailProgram}`,
            files: [imageFile]
          });
          return;
        } catch (shareErr) {
          if (shareErr instanceof DOMException && shareErr.name === 'AbortError') {
            return;
          }
          console.log('Web share fallback:', shareErr);
        }
      }

      setCttbZaloModalState({
        isOpen: true,
        title: 'Gửi Tiến Độ CTTB Qua Zalo',
        subTitle: selectedDetailProgram,
        dataUrl,
        blob,
        fileName,
        copied
      });
    } catch (err) {
      console.error('Lỗi xuất ảnh chi tiết CTTB qua Zalo:', err);
      notify.error('Không thể xuất hình ảnh tiến độ CTTB. Vui lòng thử lại!');
    } finally {
      exportNode?.remove();
      setSharingCttbDetail(false);
    }
  };
  // States for "Danh Sách Trưng Bày"
  const trungBayPrintRef = useRef<HTMLDivElement>(null);
  const [trungBayExporting, setTrungBayExporting] = useState(false);
  const [isTrungBayExportingPDF, setIsTrungBayExportingPDF] = useState(false);
  const [isTrungBayModalOpen, setIsTrungBayModalOpen] = useState(false);
  useEffect(() => {
    onDetailViewChange?.(isTrungBayModalOpen);
  }, [isTrungBayModalOpen, onDetailViewChange]);

  useEffect(() => () => onDetailViewChange?.(false), [onDetailViewChange]);
  const [filterLichVT, setFilterLichVT] = useState('Tất cả');
  const [filterCttbName, setFilterCttbName] = useState('Tất cả');
  const [filterStatusDat, setFilterStatusDat] = useState('Tất cả');
  const [filterNumPhotos, setFilterNumPhotos] = useState('Tất cả');
  const [filterEmployeeName, setFilterEmployeeName] = useState('Tất cả');
  const [trungBaySearchText, setTrungBaySearchText] = useState('');

  const handleExportTrungBay = async () => {
    const originalNode = trungBayPrintRef.current;
    if (!originalNode) {
      notify.info('Mở danh sách khách hàng trước khi xuất ảnh.');
      return;
    }

    setTrungBayExporting(true);
    let exportNode: HTMLElement | null = null;

    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

      const mobileMode = window.matchMedia('(max-width: 767px)').matches;
      exportNode = originalNode.cloneNode(true) as HTMLElement;
      Object.assign(exportNode.style, {
        position: 'fixed',
        left: '-100000px',
        top: '0',
        zIndex: '-1',
        width: '1200px',
        height: 'auto',
        maxHeight: 'none',
        overflow: 'visible',
        margin: '0',
        backgroundColor: '#ffffff',
      });

      const findMobileList = (root: HTMLElement) =>
        Array.from(root.querySelectorAll<HTMLElement>('div')).find((el) =>
          el.classList.contains('md:hidden') && el.classList.contains('space-y-3')
        ) || null;
      const findDesktopTableWrapper = (root: HTMLElement) =>
        Array.from(root.querySelectorAll<HTMLElement>('div')).find((el) =>
          el.classList.contains('md:block') && el.classList.contains('hidden') && !!el.querySelector('table')
        ) || null;

      const mobileList = findMobileList(exportNode);
      const desktopTableWrapper = findDesktopTableWrapper(exportNode);
      const useMobileCards = mobileMode && !!mobileList;
      if (useMobileCards) {
        desktopTableWrapper?.remove();
      } else {
        mobileList?.remove();
      }

      const imageList = useMobileCards ? findMobileList(exportNode) : null;
      const imageTable = useMobileCards ? null : desktopTableWrapper?.querySelector('table') || exportNode.querySelector('table');
      const imageBody = imageTable?.tBodies[0] || null;
      const pageItems = useMobileCards
        ? Array.from(imageList?.children || []) as HTMLElement[]
        : Array.from(imageBody?.rows || []) as HTMLElement[];

      if (pageItems.length === 0 || (!useMobileCards && !imageBody)) {
        notify.info('Không có khách hàng để xuất ảnh.');
        return;
      }

      document.body.appendChild(exportNode);
      exportNode.querySelectorAll<HTMLElement>('.overflow-x-auto, .overflow-y-auto').forEach((el) => {
        el.style.overflow = 'visible';
        el.style.overflowX = 'visible';
        el.style.overflowY = 'visible';
        el.style.width = '100%';
        el.style.height = 'auto';
        el.style.maxHeight = 'none';
        el.style.flex = 'none';
      });
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

      const maxItemHeight = pageItems.reduce((max, item) => Math.max(max, item.getBoundingClientRect().height), 0);
      const pageSize = Math.max(1, Math.min(120, Math.floor(16000 / Math.max(maxItemHeight, 1))));
      const totalPages = Math.ceil(pageItems.length / pageSize);
      const suffixName = (selectedEmployeeName !== 'Tất cả' ? selectedEmployeeName : 'Tất_Cả').trim().replace(/\s+/g, '_');

      if (useMobileCards && imageList) imageList.replaceChildren();
      if (!useMobileCards && imageBody) imageBody.replaceChildren();

      for (let pageIndex = 0; pageIndex < totalPages; pageIndex++) {
        const items = pageItems.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);
        if (useMobileCards && imageList) imageList.replaceChildren(...items);
        if (!useMobileCards && imageBody) imageBody.replaceChildren(...items);

        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        const width = Math.ceil(Math.max(1200, exportNode.scrollWidth, exportNode.getBoundingClientRect().width));
        const height = Math.ceil(Math.max(exportNode.scrollHeight, exportNode.getBoundingClientRect().height));
        const dataUrl = await toPng(exportNode, {
          backgroundColor: '#ffffff',
          cacheBust: true,
          pixelRatio: 1,
          width,
          height,
          canvasWidth: width,
          canvasHeight: height,
        });

        const link = document.createElement('a');
        link.download = 'Danh_Sach_Trung_Bay_' + suffixName + '_Trang_' + String(pageIndex + 1).padStart(2, '0') + '.png';
        link.href = dataUrl;
        link.click();
        await new Promise((resolve) => setTimeout(resolve, 180));
      }

      notify.info(totalPages > 1 ? 'Danh sách đã được chia thành ' + totalPages + ' ảnh để không bị cắt.' : 'Đã xuất ảnh danh sách trưng bày.');
    } catch (err) {
      console.error('Lỗi xuất ảnh trưng bày:', err);
      notify.info('Không thể xuất ảnh danh sách. Vui lòng thử lại hoặc chọn Xuất PDF.');
    } finally {
      exportNode?.remove();
      setTrungBayExporting(false);
    }
  };

  const getTrungBayChunks = (rows: any[]) => {
    const chunks: any[][] = [];
    let currentChunk: any[] = [];
    let currentHeight = 0;
    const maxBodyHeight = 1240; // max body height in pixels for table body to fit perfectly inside A4 page
    const maxRowsPerPage = 40;  // max 40 customers per page as requested

    rows.forEach((row) => {
      const custName = getRowKeyValue(row, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']) || '';
      const progName = getRowKeyValue(row, ['ten cttb', 'cttb', 'chuong trinh', 'ten chuong trinh', 'chuong trinh trung bay', 'program']) || '';
      const level = getRowKeyValue(row, ['muc', 'mức', 'level', 'hang', 'hạng']) || '';
      
      let displayProg = progName ? progName.trim() : '';
      if (!displayProg || displayProg.toUpperCase() === 'N/A' || displayProg.toUpperCase().includes('#N/A')) {
        displayProg = 'Chưa xác định';
      }
      let cttbText = displayProg;
      if (level && !level.toUpperCase().includes('#N/A')) {
        const cleanLevel = level.trim();
        if (cleanLevel.toLowerCase().startsWith('mức') || cleanLevel.toLowerCase().startsWith('muc')) {
          cttbText = `${cttbText} - ${cleanLevel}`;
        } else {
          cttbText = `${cttbText} - Mức ${cleanLevel}`;
        }
      }
      const fullCttbString = cttbText.toUpperCase();
      const index = custName.indexOf('(');
      const formattedCustName = index !== -1 ? `${custName.substring(0, index).trim()} ${custName.substring(index).trim()}` : custName;

      // Estimate wrapped lines
      // max-w-[280px] with text-[9.5px] fits approx 38 chars
      const custLines = Math.max(1, Math.ceil(formattedCustName.length / 38));
      // max-w-[280px] with text-[8.5px] fits approx 42 chars
      const progLines = Math.max(1, Math.ceil(fullCttbString.length / 42));

      // Row height calculation in pixels:
      // Padding py-[2.5px] (5px total) + Name lines * 12px + Prog lines * 11px + 2px spacing + 1px border
      const rowHeight = 5 + (custLines * 12) + (progLines * 11) + 2 + 1;

      if (currentChunk.length > 0 && (currentHeight + rowHeight > maxBodyHeight || currentChunk.length >= maxRowsPerPage)) {
        chunks.push(currentChunk);
        currentChunk = [row];
        currentHeight = rowHeight;
      } else {
        currentChunk.push(row);
        currentHeight += rowHeight;
      }
    });

    if (currentChunk.length > 0) {
      chunks.push(currentChunk);
    }
    return chunks;
  };

  const getPdfPagesData = () => {
    const empRows = rawList.filter(row => {
      const empInRow = resolveCttbEmployeeName(row);
      return cleanNameCompare(empInRow, selectedEmployeeName);
    });
    
    // get unique Lịch VT
    const uniqueLichVTList = Array.from(new Set(
      empRows
        .map(row => getRowKeyValue(row, ['lich vt', 'lịch vt', 'tuyen', 'tuyến', 'schedule']).trim())
        .filter(Boolean)
    )).sort((a, b) => {
      const weekdayOrder: { [key: string]: number } = {
        't2': 1, 't3': 2, 't4': 3, 't5': 4, 't6': 5, 't7': 6, 'cn': 7
      };
      const getOrder = (s: string) => {
        const lower = s.toLowerCase();
        if (weekdayOrder[lower] !== undefined) return weekdayOrder[lower];
        for (const [k, v] of Object.entries(weekdayOrder)) {
          if (lower.includes(k)) return v;
        }
        return 99;
      };
      return getOrder(a) - getOrder(b);
    });

    if (uniqueLichVTList.length === 0) {
      return [{
        lichVT: 'Tất cả',
        pageLabel: 'Trang 1/1',
        rows: empRows
      }];
    }

    const pages: { lichVT: string; pageLabel: string; rows: any[] }[] = [];

    uniqueLichVTList.forEach(lichVT => {
      const filteredRows = empRows.filter(row => {
        const schInRow = getRowKeyValue(row, ['lich vt', 'lịch vt', 'tuyen', 'tuyến', 'schedule']);
        return schInRow.toUpperCase() === lichVT.toUpperCase();
      }).sort((a, b) => {
        const nameA = getRowKeyValue(a, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']);
        const nameB = getRowKeyValue(b, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']);
        return nameA.localeCompare(nameB, 'vi', { sensitivity: 'base' });
      });

      // Chunk the rows of this specific Lịch VT so they fit on A4 nicely (max 35 rows per page for safety)
      const maxRows = 35;
      const totalLichVTPages = Math.ceil(filteredRows.length / maxRows) || 1;
      
      for (let pIdx = 0; pIdx < totalLichVTPages; pIdx++) {
        const start = pIdx * maxRows;
        const chunkRows = filteredRows.slice(start, start + maxRows);
        pages.push({
          lichVT,
          pageLabel: `${lichVT} - Trang ${pIdx + 1}/${totalLichVTPages}`,
          rows: chunkRows
        });
      }
    });

    return pages;
  };

  const handleExportTrungBayPDF = async () => {
    if (!isEmployeeView && selectedEmployeeName === 'Tất cả') {
      notify.info("Vui lòng chọn tên nhân viên trước khi xuất PDF.");
      return;
    }

    setIsTrungBayExportingPDF(true);
    setTrungBayExporting(true);

    // Give browser time to render offscreen elements
    await new Promise((resolve) => setTimeout(resolve, 1000));

    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pages = getPdfPagesData();
      const totalPages = pages.length || 1;

      for (let i = 0; i < totalPages; i++) {
        const pageEl = document.getElementById(`pdf-page-trungbay-${i}`);
        if (!pageEl) continue;

        const dataUrl = await toPng(pageEl, {
          backgroundColor: '#ffffff',
          cacheBust: true,
          pixelRatio: 2, // High quality crisp resolution
        });

        if (i > 0) {
          pdf.addPage();
        }

        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();

        pdf.addImage(dataUrl, 'PNG', 0, 0, pageWidth, pageHeight);
      }

      const suffixName = selectedEmployeeName !== 'Tất cả' ? selectedEmployeeName : 'Tất_Cả';
      pdf.save(`Danh_Sach_Trung_Bay_${suffixName}.pdf`);
    } catch (err) {
      console.error('Lỗi xuất PDF trưng bày:', err);
    } finally {
      setIsTrungBayExportingPDF(false);
      setTrungBayExporting(false);
    }
  };

  const formatCustomerName = (name: string) => {
    if (!name) return 'N/A';
    const index = name.indexOf('(');
    if (index !== -1) {
      const mainName = name.substring(0, index).trim();
      const shopName = name.substring(index).trim();
      return (
        <div className="flex flex-col">
          <span className="text-[11px] font-semibold text-slate-500 leading-tight">{mainName}</span>
          <span className="text-[12.5px] md:text-[13px] font-extrabold text-slate-900 leading-snug mt-0.5">{shopName}</span>
        </div>
      );
    }
    return <span className="text-[12.5px] md:text-[13px] font-extrabold text-slate-900">{name}</span>;
  };

  const formatFinancialVal = (val: string): string => {
    if (!val) return '0';
    const trimmed = val.trim();
    if (trimmed === '' || trimmed === '0') return '0';

    // Remove any trailing decimal part for check if it's e.g. "12500000.00"
    let cleaned = trimmed;
    if (cleaned.includes('.') && !cleaned.includes(',')) {
      const parts = cleaned.split('.');
      if (parts.length === 2 && parts[1].length <= 2) {
        cleaned = parts[0];
      }
    } else if (cleaned.includes(',') && !cleaned.includes('.')) {
      const parts = cleaned.split(',');
      if (parts.length === 2 && parts[1].length <= 2) {
        cleaned = parts[0];
      }
    }

    const digitsOnly = cleaned.replace(/[^0-9-]/g, '');
    if (digitsOnly.length === 0) {
      return trimmed;
    }
    const parsedNum = parseInt(digitsOnly, 10);
    if (isNaN(parsedNum)) {
      return trimmed;
    }
    return parsedNum.toLocaleString('vi-VN');
  };

  const hasRealRawList = Boolean(trungBayListData && trungBayListData.length > 0);
  const rawList = hasRealRawList ? trungBayListData : mockTrungBayListData;

  const isVtbhCode = (value: unknown): boolean => /^[A-Z]{2,}\d+[A-Z]\d+$/i.test(String(value ?? '').trim().replace(/[^A-Z0-9]/gi, ''));

  const vtbhToEmployeeName = useMemo(() => {
    const mapping = new Map<string, string>();
    const mappingRows = [...(employeeMappings || []), ...(employees || [])];
    mappingRows.forEach((item: any) => {
      const code = String(item?.vtbhCode || item?.['Mã VTBH'] || item?.['VTBH'] || item?.employeeCode || '').trim();
      const name = String(item?.hoVaTen || item?.mappedEmployeeName || item?.mappedEmployee || item?.name || item?.employeeName || item?.['Nhân Viên'] || item?.['Nhân viên'] || '').trim();
      const key = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (key && name && !isVtbhCode(name)) mapping.set(key, matchCttbEmployee(name) || name);
    });
    return mapping;
  }, [employeeMappings, employees]);

  const resolveCttbEmployeeName = useCallback((valueOrRow: any): string => {
    const rawValue = valueOrRow && typeof valueOrRow === 'object'
      ? (valueOrRow['Nhân Viên'] || valueOrRow['Tên Nhân Viên'] || getRowKeyValue(valueOrRow, ['nhan vien', 'nhân viên', 'nv', 'employee', 'staff']) || valueOrRow['B'] || valueOrRow['b'] || valueOrRow._rawCells?.[1]?.f || valueOrRow._rawCells?.[1]?.v || '')
      : valueOrRow;
    const rawName = String(rawValue ?? '').trim();
    if (!rawName) return '';
    const codeKey = rawName.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return vtbhToEmployeeName.get(codeKey) || matchCttbEmployee(rawName) || rawName;
  }, [vtbhToEmployeeName]);

  const programs = useMemo(() => {
    // Primary display programs: 'CTTB MEIZAN' placed alongside 'Thuê Kệ' (same row)
    const basePrograms = [
      'Thuê Kệ',
      'CTTB MEIZAN',
      'Nam Dương',
      'Nước Rửa Chén',
      'Giặt Xả',
      'Gạo',
      'Mắm 584NT',
      'TRÀ VINATEA',
      'Trưng Bày Tự Nhiên'
    ];

    const getProgOrder = (p: string): number => {
      const norm = p.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
      if (norm.includes('thue ke') || (norm.includes('ke') && !norm.includes('nuoc') && !norm.includes('rua') && !norm.includes('meizan'))) return 1;
      if (norm.includes('meizan')) return 2;
      if (norm.includes('nam duong')) return 3;
      if (norm.includes('nuoc rua chen') || norm.includes('rua chen') || norm.includes('nrc')) return 4;
      if (norm.includes('giat xa') || norm.includes('giat') || norm.includes('xa')) return 5;
      if (norm.includes('gao')) return 6;
      if (norm.includes('584') || norm.includes('mam')) return 7;
      if (norm.includes('tra') || norm.includes('vinatea')) return 8;
      if (norm.includes('tu nhien') || norm.includes('tbtn') || norm.includes('tbnt')) return 9;
      return 99;
    };

    const progList = [...basePrograms];

    // If rawList is available and has rows, get any extra custom programs
    if (rawList && rawList.length > 0) {
      rawList.forEach(row => {
        const progCode = (getRowKeyValue(row, ['ma cttb', 'mã cttb', 'code', 'e']) || row['E'] || row['e'] || '').toString().trim();
        const rawProg = (getRowKeyValue(row, ['ten cttb', 'cttb', 'chuong trinh', 'ten chuong trinh', 'chuong trinh trung bay', 'program']) || row['F'] || row['f'] || '').toString().trim();
        const progInRow = matchCttbProgram(progCode, rawProg) || rawProg;
        const lower = progInRow.toLowerCase();
        if (progInRow && lower !== 'tên cttb' && lower !== 'tên chương trình' && lower !== 'cttb' && lower !== 'f') {
          const exists = progList.some(p => cleanNameCompare(p, progInRow) || matchProgramName(progInRow, p));
          if (!exists) {
            progList.push(progInRow);
          }
        }
      });
    }

    // If cttbData is present, get any extra custom programs
    if (cttbData && Object.keys(cttbData).length > 0) {
      Object.values(cttbData).forEach(empObj => {
        Object.keys(empObj).forEach(pName => {
          if (pName && !pName.toLowerCase().includes('total')) {
            const exists = progList.some(p => cleanNameCompare(p, pName) || matchProgramName(pName, p));
            if (!exists) {
              progList.push(pName);
            }
          }
        });
      });
    }

    return progList.sort((a, b) => getProgOrder(a) - getProgOrder(b));
  }, [rawList, cttbData]);

  // Dynamic union calculation of employeeNames from all data pools
  const employeeNames = useMemo(() => {
    const namesSet = new Set<string>();

    // 1. Add keys from cttbData summary
    if (cttbData && Object.keys(cttbData).length > 0) {
      Object.keys(cttbData).forEach(name => {
        const resolvedName = resolveCttbEmployeeName(name);
        if (resolvedName && resolvedName !== 'Tất cả' && !isVtbhCode(resolvedName)) {
          namesSet.add(resolvedName.trim());
        }
      });
    }

    // 2. Add names from master employees list
    if (employees && employees.length > 0) {
      employees.forEach(emp => {
        const nameVal = emp.name || emp['Nhân Viên'] || emp['Nhân viên'];
        if (nameVal && typeof nameVal === 'string') {
          const resolvedName = resolveCttbEmployeeName(nameVal);
          if (resolvedName && !isVtbhCode(resolvedName)) namesSet.add(resolvedName.trim());
        }
      });
    }

    // 3. Add names from tuNhienRecords
    if (tuNhienRecords && tuNhienRecords.length > 0) {
      tuNhienRecords.forEach(rec => {
        if (rec.employeeName) {
          const cleaned = cleanEmployeeName(resolveCttbEmployeeName(rec.employeeName));
          if (cleaned && !isVtbhCode(cleaned)) namesSet.add(cleaned.trim());
        }
      });
    }

    // 3b. Add names from meizanRecords
    if (meizanRecords && meizanRecords.length > 0) {
      meizanRecords.forEach(rec => {
        if (rec.employeeName) {
          const cleaned = cleanEmployeeName(resolveCttbEmployeeName(rec.employeeName));
          if (cleaned && !isVtbhCode(cleaned)) namesSet.add(cleaned.trim());
        }
      });
    }

    // 4. Add names from raw list
    if (rawList && rawList.length > 0) {
      rawList.forEach(row => {
        const empInRow = resolveCttbEmployeeName(row);
        if (empInRow && !isVtbhCode(empInRow)) {
          const cleaned = cleanEmployeeName(empInRow);
          if (cleaned) namesSet.add(cleaned.trim());
        }
      });
    }

    // 5. Ensure all standard employees are guaranteed to be in namesSet
    const defaultOrder = [
      'Lê Thị Hương',
      'Nguyễn Thành Thực',
      'Bùi Mạnh Cường',
      'Nguyễn Sỹ Vũ',
      'Dương Thị Thanh',
      'Vũ Anh Tùng',
      'Nguyễn Thị Hưng Nguyên',
      'Nguyễn Đức Tuấn'
    ];
    defaultOrder.forEach(defName => {
      const normDef = normStr(defName);
      const exists = Array.from(namesSet).some(n => {
        const ne = normStr(n);
        return ne === normDef || ne.includes(normDef) || normDef.includes(ne);
      });
      if (!exists) {
        namesSet.add(defName);
      }
    });

    const finalNames: string[] = Array.from(namesSet);

    const cleanedNames = finalNames
      .map(name => name.trim())
      .filter(name => {
        if (!name || isVtbhCode(name)) return false;
        const lower = name.toLowerCase();
        const norm = lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (lower === 'tất cả' || lower === 'tat ca' || lower === 'all' || lower === 'tuyen' || lower === 'tuyến') return false;
        if (
          lower === 'undefined' || 
          lower === 'null' || 
          lower === 'nan' || 
          lower === 'none' || 
          lower === 'n/a' || 
          lower === 'na' || 
          lower === 'n.a' || 
          lower === 'n_a' || 
          lower === '-' || 
          lower === '#ref!' || 
          lower === '#n/a' || 
          lower === '#value!' ||
          norm.includes('total') ||
          norm.startsWith('tong') ||
          norm.includes('nhan vien') || 
          norm.includes('ten nv') || 
          norm.includes('stt') || 
          lower === 'employee' || 
          lower === 'staff'
        ) return false;
        return true;
      });

    return sortAndFormatEmployeeNames(cleanedNames);
  }, [cttbData, employees, rawList, tuNhienRecords, meizanRecords, resolveCttbEmployeeName]);

  useEffect(() => {
    if (selectedEmployeeName !== 'Tất cả') {
      setFilterEmployeeName(selectedEmployeeName);
    } else {
      setFilterEmployeeName('Tất cả');
    }
  }, [selectedEmployeeName]);

  const hasSheetData = Boolean(
    (cttbData && Object.keys(cttbData).length > 0) ||
    (tuNhienRecords && tuNhienRecords.length > 0) ||
    hasRealRawList
  );

  const activeTuNhienList = useMemo(() => {
    return tuNhienRecords || [];
  }, [tuNhienRecords]);

  const activeMeizanList = useMemo(() => {
    if (meizanRecords && meizanRecords.length > 0) return meizanRecords;
    return hasSheetData ? [] : DEFAULT_MEIZAN_RECORDS;
  }, [meizanRecords, hasSheetData]);

  // Unified helper to get stats for a given employee and program
  const getEmployeeProgramStats = useCallback((emp: string, prog: string) => {
    const isTuNhienProg = cleanNameCompare(prog, 'Trưng Bày Tự Nhiên') || getProgramCategory(prog) === 'Trưng Bày Tự Nhiên';
    const targetNorm = normalizeNameCompare(emp);

    // 1. If Trưng Bày Tự Nhiên, strictly prioritize activeTuNhienList (Sheet Tổng Hợp TB: Cột V đến Cột AA)
    if (isTuNhienProg) {
      if (activeTuNhienList && activeTuNhienList.length > 0) {
        const rec = activeTuNhienList.find(r => normalizeNameCompare(r.employeeName) === targetNorm || cleanNameCompare(r.employeeName, emp));
        if (rec) {
          return {
            khDat: rec.khDat,
            khThamGia: rec.khThamGia,
            khKhongBoAnh: rec.khKhongBoAnh
          };
        }
      }
      if (cttbData && Object.keys(cttbData).length > 0) {
        const empKey = Object.keys(cttbData).find(k => normalizeNameCompare(k) === targetNorm || cleanNameCompare(k, emp));
        if (empKey && cttbData[empKey]) {
          const progKey = Object.keys(cttbData[empKey]).find(p => cleanNameCompare(p, 'Trưng Bày Tự Nhiên') || getProgramCategory(p) === 'Trưng Bày Tự Nhiên');
          if (progKey && cttbData[empKey][progKey]) {
            const entry = cttbData[empKey][progKey];
            const tg = Math.max(0, entry.khThamGia || 0);
            const dat = Math.max(0, entry.khDat || 0);
            return {
              khDat: dat,
              khThamGia: tg,
              khKhongBoAnh: Math.max(0, entry.khKhongBoAnh || 0)
            };
          }
        }
      }
      // Employee not in Sheet -> return 0 (no fallback to mock details or indexes)
      return { khDat: 0, khThamGia: 0, khKhongBoAnh: 0 };
    }

    // 2. If CTTB MEIZAN and meizanRecords from Tổng Hợp TB is available, prioritize it
    if (cleanNameCompare(prog, 'CTTB MEIZAN') && meizanRecords && meizanRecords.length > 0) {
      const rec = activeMeizanList.find(r => normalizeNameCompare(r.employeeName) === targetNorm || cleanNameCompare(r.employeeName, emp));
      if (rec) {
        return {
          khDat: Math.max(0, rec.khDat || 0),
          khThamGia: Math.max(0, rec.khThamGia || 0),
          khKhongBoAnh: Math.max(0, rec.khKhongBoAnh || 0)
        };
      }
    }

    // 3. FOR ALL OTHER CTTB CARDS (except Trưng Bày Tự Nhiên):
    // Primary source of truth: cttbData from Sheet "Tổng Hợp TB" (which also merges any extra rows from "Danh Sách Trưng Bày" when Tổng Hợp TB is 0)
    const hasCttbSummaryData = Boolean(cttbData && Object.keys(cttbData).length > 0);
    if (hasCttbSummaryData && cttbData) {
      const empKey = Object.keys(cttbData).find(k => normalizeNameCompare(k) === targetNorm || cleanNameCompare(k, emp));
      if (empKey && cttbData[empKey]) {
        const progKey = Object.keys(cttbData[empKey]).find(p => cleanNameCompare(p, prog) || matchProgramName(p, prog));
        if (progKey && cttbData[empKey][progKey]) {
          const entry = cttbData[empKey][progKey];
          return {
            khDat: Math.max(0, entry.khDat || 0),
            khThamGia: Math.max(0, entry.khThamGia || 0),
            khKhongBoAnh: Math.max(0, entry.khKhongBoAnh || 0)
          };
        }
      }
    }

    // 4. Secondary / custom-program fallback: Sheet "Danh Sách Trưng Bày" (rawList)
    if (hasRealRawList || (!hasCttbSummaryData && rawList && rawList.length > 0)) {
      let rawKhDat = 0;
      let rawKhThamGia = 0;
      let rawKhongBoAnh = 0;
      let matchCount = 0;

      rawList.forEach((row) => {
        const empInRow = resolveCttbEmployeeName(row);
        const canonicalEmp = empInRow;
        const empMatches = cleanNameCompare(canonicalEmp, emp) || normalizeNameCompare(canonicalEmp) === targetNorm || cleanNameCompare(empInRow, emp);
        if (!empMatches) return;

        const progCode = (
          row['Mã CTTB'] ||
          getRowKeyValue(row, ['ma cttb', 'mã cttb', 'code', 'e']) ||
          row['E'] ||
          (row._rawCells?.[4]?.f || row._rawCells?.[4]?.v) ||
          ''
        ).toString().trim();

        const progName = (
          row['Tên CTTB'] ||
          getRowKeyValue(row, ['ten cttb', 'cttb', 'chuong trinh', 'ten chuong trinh', 'chuong trinh trung bay', 'program', 'f']) ||
          row['F'] ||
          (row._rawCells?.[5]?.f || row._rawCells?.[5]?.v) ||
          ''
        ).toString().trim();

        const canonicalProg = matchCttbProgram(progCode, progName) || progName;
        const progMatches = cleanNameCompare(canonicalProg, prog) || matchProgramName(canonicalProg, prog) || matchProgramName(progName, prog);

        if (!progMatches) return;

        matchCount++;
        rawKhThamGia++;

        // Cột L: Đạt Tiêu Chuẩn
        const valL = (
          row['Đạt Tiêu Chuẩn'] ||
          row['L'] ||
          row['l'] ||
          (row._rawCells?.[11]?.f || row._rawCells?.[11]?.v) ||
          getRowKeyValue(row, ['trang thai dat', 'trạng thái đạt', 'dat tieu chuan', 'dat chuan', 'dat tieu chi', 'đạt tiêu chuẩn', 'đạt chuẩn', 'status']) ||
          ''
        ).toString().trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd');
        if ((valL.includes('dat') || valL === 'd') && !valL.includes('khong') && !valL.includes('kh') && !valL.includes('chua')) {
          rawKhDat++;
        }

        // Cột H: Số Bộ Ảnh (< 1 hoặc rỗng hoặc 0)
        const valH = (
          row['Số Bộ Ảnh'] ||
          getRowKeyValue(row, ['so bo anh', 'so luong bo anh', 'bo anh', 'số bộ ảnh', 'số lượng bộ ảnh', 'photos']) ||
          row['H'] ||
          (row._rawCells?.[7]?.f || row._rawCells?.[7]?.v) ||
          ''
        ).toString().trim();
        const numH = parseFloat(valH.replace(/[^0-9.]/g, ''));
        if (!valH || isNaN(numH) || numH < 1) {
          rawKhongBoAnh++;
        }
      });

      if (matchCount > 0) {
        return {
          khDat: rawKhDat,
          khThamGia: rawKhThamGia,
          khKhongBoAnh: rawKhongBoAnh
        };
      }
    }

    if (hasCttbSummaryData) {
      return { khDat: 0, khThamGia: 0, khKhongBoAnh: 0 };
    }

    // 5. Fallback to mockCttbEmployeeDetails for demo when both cttbData and rawList are empty
    const mockProgKey = Object.keys(mockCttbEmployeeDetails).find(p => cleanNameCompare(p, prog) || matchProgramName(p, prog));
    if (mockProgKey && mockCttbEmployeeDetails[mockProgKey]) {
      const mockEmpKey = Object.keys(mockCttbEmployeeDetails[mockProgKey]).find(e => normalizeNameCompare(e) === targetNorm || cleanNameCompare(e, emp));
      if (mockEmpKey && mockCttbEmployeeDetails[mockProgKey][mockEmpKey]) {
        return mockCttbEmployeeDetails[mockProgKey][mockEmpKey];
      }
    }

    return { khDat: 0, khThamGia: 0, khKhongBoAnh: 0 };
  }, [activeTuNhienList, activeMeizanList, meizanRecords, cttbData, rawList, hasRealRawList]);

  // Dedicated memoized calculation block for 'Trưng Bày Tự Nhiên' card:
  // Strictly from Sheet Tổng Hợp TB (Cột V đến Cột AA) via activeTuNhienList & name mapping
  const tuNhienStats = useMemo(() => {
    // 1. Primary: From Sheet Tổng Hợp TB! Cột V đến Cột AA (activeTuNhienList)
    if (activeTuNhienList && activeTuNhienList.length > 0) {
      if (selectedEmployeeName === 'Tất cả') {
        let khDatTotal = 0;
        let khThamGiaTotal = 0;
        let khKhongBoAnhTotal = 0;
        activeTuNhienList.forEach((rec) => {
          const empNorm = (rec.employeeName || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          if (empNorm.includes('total') || empNorm.startsWith('tong') || empNorm.includes('nhan vien') || empNorm.includes('ten nv')) {
            return;
          }
          khThamGiaTotal += (rec.khThamGia || 0);
          khDatTotal += (rec.khDat || 0);
          khKhongBoAnhTotal += (rec.khKhongBoAnh || 0);
        });

        const finalKhThamGia = Math.max(0, khThamGiaTotal);
        const finalKhDat = Math.max(0, khDatTotal);
        const finalKhKhongBoAnh = Math.max(0, khKhongBoAnhTotal);
        const rate = finalKhThamGia > 0 ? (finalKhDat / finalKhThamGia) * 100 : 0;

        return {
          programName: 'Trưng Bày Tự Nhiên',
          khDat: finalKhDat,
          khThamGia: finalKhThamGia,
          khKhongBoAnh: finalKhKhongBoAnh,
          rate,
          levelCounts: { 'Mức 1': finalKhThamGia }
        };
      } else {
        const targetNorm = normalizeNameCompare(selectedEmployeeName);
        const match = activeTuNhienList.find(r => normalizeNameCompare(r.employeeName) === targetNorm || cleanNameCompare(r.employeeName, selectedEmployeeName));
        if (match) {
          const finalKhThamGia = Math.max(0, match.khThamGia || 0);
          const finalKhDat = Math.max(0, match.khDat || 0);
          const finalKhKhongBoAnh = (match.khKhongBoAnh !== undefined && match.khKhongBoAnh !== null)
            ? Math.max(0, match.khKhongBoAnh)
            : Math.max(0, finalKhThamGia - finalKhDat);
          const rate = finalKhThamGia > 0 ? (finalKhDat / finalKhThamGia) * 100 : 0;

          return {
            programName: 'Trưng Bày Tự Nhiên',
            khDat: finalKhDat,
            khThamGia: finalKhThamGia,
            khKhongBoAnh: finalKhKhongBoAnh,
            rate,
            levelCounts: { 'Mức 1': finalKhThamGia }
          };
        } else {
          // Employee not found in Google Sheet -> Return 0 (no fallback to other people or indexes)
          return {
            programName: 'Trưng Bày Tự Nhiên',
            khDat: 0,
            khThamGia: 0,
            khKhongBoAnh: 0,
            rate: 0,
            levelCounts: { 'Mức 1': 0 }
          };
        }
      }
    }

    // 2. Secondary: From cttbData summary if activeTuNhienList was empty
    if (cttbData && Object.keys(cttbData).length > 0) {
      if (selectedEmployeeName === 'Tất cả') {
        let khDatTotal = 0;
        let khThamGiaTotal = 0;
        let khKhongBoAnhTotal = 0;
        Object.values(cttbData).forEach(empObj => {
          const entry = empObj['Trưng Bày Tự Nhiên'];
          if (entry) {
            khThamGiaTotal += (entry.khThamGia || 0);
            khDatTotal += (entry.khDat || 0);
            khKhongBoAnhTotal += (entry.khKhongBoAnh || 0);
          }
        });
        const finalKhThamGia = Math.max(0, khThamGiaTotal);
        const finalKhDat = Math.max(0, khDatTotal);
        const finalKhKhongBoAnh = Math.max(0, khKhongBoAnhTotal);
        const rate = finalKhThamGia > 0 ? (finalKhDat / finalKhThamGia) * 100 : 0;
        return {
          programName: 'Trưng Bày Tự Nhiên',
          khDat: finalKhDat,
          khThamGia: finalKhThamGia,
          khKhongBoAnh: finalKhKhongBoAnh,
          rate,
          levelCounts: { 'Mức 1': finalKhThamGia }
        };
      } else {
        const targetNorm = normalizeNameCompare(selectedEmployeeName);
        const empKey = Object.keys(cttbData).find(k => normalizeNameCompare(k) === targetNorm || cleanNameCompare(k, selectedEmployeeName));
        if (empKey && cttbData[empKey] && cttbData[empKey]['Trưng Bày Tự Nhiên']) {
          const entry = cttbData[empKey]['Trưng Bày Tự Nhiên'];
          const finalKhThamGia = Math.max(0, entry.khThamGia || 0);
          const finalKhDat = Math.max(0, entry.khDat || 0);
          const finalKhKhongBoAnh = Math.max(0, entry.khKhongBoAnh || 0);
          const rate = finalKhThamGia > 0 ? (finalKhDat / finalKhThamGia) * 100 : 0;
          return {
            programName: 'Trưng Bày Tự Nhiên',
            khDat: finalKhDat,
            khThamGia: finalKhThamGia,
            khKhongBoAnh: finalKhKhongBoAnh,
            rate,
            levelCounts: { 'Mức 1': finalKhThamGia }
          };
        }
      }
    }

    return {
      programName: 'Trưng Bày Tự Nhiên',
      khDat: 0,
      khThamGia: 0,
      khKhongBoAnh: 0,
      rate: 0,
      levelCounts: { 'Mức 1': 0 }
    };
  }, [activeTuNhienList, cttbData, selectedEmployeeName]);

  // Dedicated memoized calculation block for 'CTTB MEIZAN' card:
  // Strictly from Sheet Tổng Hợp Trưng Bày (H35:M42) via activeMeizanList & lookup by employee name
  const meizanStats = useMemo(() => {
    // 1. Primary: From Sheet Tổng Hợp Trưng Bày (H35:M42) via activeMeizanList
    if (activeMeizanList && activeMeizanList.length > 0) {
      if (selectedEmployeeName === 'Tất cả') {
        let khDatTotal = 0;
        let khThamGiaTotal = 0;
        let khKhongBoAnhTotal = 0;
        activeMeizanList.forEach((rec) => {
          const empNorm = (rec.employeeName || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          if (empNorm.includes('total') || empNorm.startsWith('tong') || empNorm.includes('nhan vien') || empNorm.includes('ten nv')) {
            return;
          }
          khThamGiaTotal += (rec.khThamGia || 0);
          khDatTotal += (rec.khDat || 0);
          khKhongBoAnhTotal += (rec.khKhongBoAnh || 0);
        });

        const finalKhThamGia = Math.max(0, khThamGiaTotal);
        const finalKhDat = Math.max(0, khDatTotal);
        const finalKhKhongBoAnh = Math.max(0, khKhongBoAnhTotal);
        const rate = finalKhThamGia > 0 ? (finalKhDat / finalKhThamGia) * 100 : 0;

        return {
          programName: 'CTTB MEIZAN',
          khDat: finalKhDat,
          khThamGia: finalKhThamGia,
          khKhongBoAnh: finalKhKhongBoAnh,
          rate,
          levelCounts: { 'Mức 1': finalKhThamGia }
        };
      } else {
        const targetNorm = normalizeNameCompare(selectedEmployeeName);
        const match = activeMeizanList.find(r => normalizeNameCompare(r.employeeName) === targetNorm || cleanNameCompare(r.employeeName, selectedEmployeeName));
        if (match) {
          const finalKhThamGia = Math.max(0, match.khThamGia || 0);
          const finalKhDat = Math.max(0, match.khDat || 0);
          const finalKhKhongBoAnh = (match.khKhongBoAnh !== undefined && match.khKhongBoAnh !== null)
            ? Math.max(0, match.khKhongBoAnh)
            : Math.max(0, finalKhThamGia - finalKhDat);
          const rate = match.rate !== undefined ? match.rate : (finalKhThamGia > 0 ? (finalKhDat / finalKhThamGia) * 100 : 0);

          return {
            programName: 'CTTB MEIZAN',
            khDat: finalKhDat,
            khThamGia: finalKhThamGia,
            khKhongBoAnh: finalKhKhongBoAnh,
            rate,
            levelCounts: { 'Mức 1': finalKhThamGia }
          };
        } else {
          return {
            programName: 'CTTB MEIZAN',
            khDat: 0,
            khThamGia: 0,
            khKhongBoAnh: 0,
            rate: 0,
            levelCounts: { 'Mức 1': 0 }
          };
        }
      }
    }

    // 2. Secondary: From cttbData summary if activeMeizanList was empty
    if (cttbData && Object.keys(cttbData).length > 0) {
      if (selectedEmployeeName === 'Tất cả') {
        let khDatTotal = 0;
        let khThamGiaTotal = 0;
        let khKhongBoAnhTotal = 0;
        Object.values(cttbData).forEach(empObj => {
          const entry = empObj['CTTB MEIZAN'];
          if (entry) {
            khThamGiaTotal += (entry.khThamGia || 0);
            khDatTotal += (entry.khDat || 0);
            khKhongBoAnhTotal += (entry.khKhongBoAnh || 0);
          }
        });
        const finalKhThamGia = Math.max(0, khThamGiaTotal);
        const finalKhDat = Math.max(0, khDatTotal);
        const finalKhKhongBoAnh = Math.max(0, khKhongBoAnhTotal);
        const rate = finalKhThamGia > 0 ? (finalKhDat / finalKhThamGia) * 100 : 0;
        return {
          programName: 'CTTB MEIZAN',
          khDat: finalKhDat,
          khThamGia: finalKhThamGia,
          khKhongBoAnh: finalKhKhongBoAnh,
          rate,
          levelCounts: { 'Mức 1': finalKhThamGia }
        };
      } else {
        const targetNorm = normalizeNameCompare(selectedEmployeeName);
        const empKey = Object.keys(cttbData).find(k => normalizeNameCompare(k) === targetNorm || cleanNameCompare(k, selectedEmployeeName));
        if (empKey && cttbData[empKey] && cttbData[empKey]['CTTB MEIZAN']) {
          const entry = cttbData[empKey]['CTTB MEIZAN'];
          const finalKhThamGia = Math.max(0, entry.khThamGia || 0);
          const finalKhDat = Math.max(0, entry.khDat || 0);
          const finalKhKhongBoAnh = Math.max(0, entry.khKhongBoAnh || 0);
          const rate = finalKhThamGia > 0 ? (finalKhDat / finalKhThamGia) * 100 : 0;
          return {
            programName: 'CTTB MEIZAN',
            khDat: finalKhDat,
            khThamGia: finalKhThamGia,
            khKhongBoAnh: finalKhKhongBoAnh,
            rate,
            levelCounts: { 'Mức 1': finalKhThamGia }
          };
        }
      }
    }

    return {
      programName: 'CTTB MEIZAN',
      khDat: 0,
      khThamGia: 0,
      khKhongBoAnh: 0,
      rate: 0,
      levelCounts: { 'Mức 1': 0 }
    };
  }, [activeMeizanList, cttbData, selectedEmployeeName]);

  // Calculate targets & actuals for each program
  const programSummaries = useMemo(() => {
    return programs.map((prog) => {
      const isTuNhienProg = cleanNameCompare(prog, 'Trưng Bày Tự Nhiên') || getProgramCategory(prog) === 'Trưng Bày Tự Nhiên';
      
      // If Trưng Bày Tự Nhiên, return the dedicated memoized calculation
      if (isTuNhienProg) {
        return tuNhienStats;
      }

      if (cleanNameCompare(prog, 'CTTB MEIZAN') && ( (meizanRecords && meizanRecords.length > 0) || hasSheetData )) {
        return meizanStats;
      }

      let aggDat = 0;
      let aggThamGia = 0;
      let aggKhongBoAnh = 0;
      const levelCounts: { [lvl: string]: number } = {};

      const hasCttbSummaryData = Boolean(cttbData && Object.keys(cttbData).length > 0);

      // Collect level breakdown from rawList if real rows exist
      const scanRawForProg = (collectStats: boolean) => {
        if (!rawList || rawList.length === 0) return;
        rawList.forEach((row) => {
          if (!row) return;

          const custInRow = (getRowKeyValue(row, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']) || row['D'] || row['d'] || '').toString().trim();
          const empVal = resolveCttbEmployeeName(row);
          const canonicalEmp = empVal;

          const normCust = custInRow.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const normEmp = empVal.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          if (
            normCust.includes('total') || normCust.startsWith('tong') || normCust.includes('nhan vien') || normCust.includes('ten nv') || normCust.includes('stt') ||
            normEmp.includes('total') || normEmp.startsWith('tong') || normEmp.includes('nhan vien') || normEmp.includes('ten nv') || normEmp.includes('stt')
          ) {
            return;
          }

          if (selectedEmployeeName !== 'Tất cả') {
            if (!cleanNameCompare(canonicalEmp, selectedEmployeeName) && !cleanNameCompare(empVal, selectedEmployeeName)) {
              return;
            }
          }

          const progCode = (
            row['Mã CTTB'] ||
            getRowKeyValue(row, ['ma cttb', 'mã cttb', 'code', 'e']) ||
            row['E'] ||
            (row._rawCells?.[4]?.f || row._rawCells?.[4]?.v) ||
            ''
          ).toString().trim();

          const progName = (
            row['Tên CTTB'] ||
            getRowKeyValue(row, ['ten cttb', 'cttb', 'chuong trinh', 'ten chuong trinh', 'chuong trinh trung bay', 'program', 'f']) ||
            row['F'] ||
            (row._rawCells?.[5]?.f || row._rawCells?.[5]?.v) ||
            ''
          ).toString().trim();

          const canonicalProg = matchCttbProgram(progCode, progName) || progName;
          const lowerF = canonicalProg.toLowerCase();
          if (!canonicalProg || lowerF === 'tên cttb' || lowerF === 'tên chương trình' || lowerF === 'cttb' || lowerF === 'f') {
            return;
          }

          const progMatches = cleanNameCompare(canonicalProg, prog) || cleanNameCompare(progName, prog) || matchProgramName(canonicalProg, prog) || matchProgramName(progName, prog);
          if (!progMatches) return;

          if (collectStats) {
            aggThamGia++;

            const valL = (
              row['Đạt Tiêu Chuẩn'] ||
              row['L'] ||
              row['l'] ||
              (row._rawCells?.[11]?.f || row._rawCells?.[11]?.v) ||
              getRowKeyValue(row, ['trang thai dat', 'trạng thái đạt', 'dat tieu chuan', 'dat chuan', 'dat tieu chi', 'đạt tiêu chuẩn', 'đạt chuẩn', 'status']) ||
              ''
            ).toString().trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd');
            if ((valL.includes('dat') || valL === 'd') && !valL.includes('khong') && !valL.includes('kh') && !valL.includes('chua')) {
              aggDat++;
            }

            const valH = (
              getRowKeyValue(row, ['so bo anh', 'so luong bo anh', 'bo anh', 'số bộ ảnh', 'số lượng bộ ảnh', 'photos']) ||
              row['H'] ||
              row['h'] ||
              (row._rawCells?.[7]?.f || row._rawCells?.[7]?.v) ||
              ''
            ).toString().trim();
            const lowerH = valH.toLowerCase();
            if (lowerH !== 'số bộ ảnh' && lowerH !== 'h') {
              const numH = parseFloat(valH.replace(/[^0-9.]/g, ''));
              if (valH === '' || isNaN(numH) || numH < 1) {
                aggKhongBoAnh++;
              }
            }
          }

          const mucRaw = (row['Mức'] || row['G'] || (row._rawCells?.[6]?.f || row._rawCells?.[6]?.v) || '').toString().trim();
          if (mucRaw && !mucRaw.toUpperCase().includes('#N/A')) {
            const cleanMuc = mucRaw.replace(/M[^c\d]*c\s*(\d+)/i, 'Mức $1').trim();
            levelCounts[cleanMuc] = (levelCounts[cleanMuc] || 0) + 1;
          }
        });
      };

      if (hasCttbSummaryData) {
        const activeEmployees = selectedEmployeeName === 'Tất cả'
          ? employeeNames
          : [selectedEmployeeName];

        activeEmployees.forEach((emp) => {
          const stats = getEmployeeProgramStats(emp, prog);
          aggDat += stats.khDat;
          aggThamGia += stats.khThamGia;
          aggKhongBoAnh += stats.khKhongBoAnh;
        });

        if (hasRealRawList) {
          scanRawForProg(false);
        }
      } else if (rawList && rawList.length > 0) {
        scanRawForProg(true);
      } else {
        const activeEmployees = selectedEmployeeName === 'Tất cả'
          ? employeeNames
          : [selectedEmployeeName];

        activeEmployees.forEach((emp) => {
          const stats = getEmployeeProgramStats(emp, prog);
          aggDat += stats.khDat;
          aggThamGia += stats.khThamGia;
          aggKhongBoAnh += stats.khKhongBoAnh;
        });
      }

      const finalKhThamGia = Math.max(0, aggThamGia);
      const finalKhDat = Math.min(finalKhThamGia, Math.max(0, aggDat));
      const finalKhongBoAnh = Math.min(finalKhThamGia, Math.max(0, aggKhongBoAnh));

      const levelKeys = Object.keys(levelCounts);
      const levelTotal = Object.values(levelCounts).reduce((sum, n) => sum + n, 0);
      if (finalKhThamGia > 0) {
        if (levelKeys.length === 0) {
          levelCounts['Mức 1'] = finalKhThamGia;
        } else if (levelKeys.length === 1 && levelTotal !== finalKhThamGia) {
          levelCounts[levelKeys[0]] = finalKhThamGia;
        }
      }

      const rate = finalKhThamGia > 0 ? (finalKhDat / finalKhThamGia) * 100 : 0;

      return {
        programName: prog,
        khDat: finalKhDat,
        khThamGia: finalKhThamGia,
        khKhongBoAnh: finalKhongBoAnh,
        rate,
        levelCounts
      };
    });
  }, [programs, tuNhienStats, meizanStats, meizanRecords, employeeNames, selectedEmployeeName, getEmployeeProgramStats, rawList, hasRealRawList, cttbData]);

  const getProgramDetails = () => {
    if (!selectedDetailProgram) return [];

    const isTuNhien = cleanNameCompare(selectedDetailProgram, 'Trưng Bày Tự Nhiên') || getProgramCategory(selectedDetailProgram) === 'Trưng Bày Tự Nhiên';

    let details: { employeeName: string; khDat: number; khThamGia: number; khKhongBoAnh: number; rate: number; rowNum?: number }[] = [];

    if (isTuNhien) {
      details = activeTuNhienList
        .filter(r => {
          const lower = (r.employeeName || '').toLowerCase().trim();
          const norm = lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          return (
            lower &&
            !norm.includes('total') &&
            !norm.startsWith('tong') &&
            !norm.includes('nhan vien') &&
            !norm.includes('ten nv')
          );
        })
        .map(r => ({
          employeeName: r.employeeName,
          khDat: r.khDat,
          khThamGia: r.khThamGia,
          khKhongBoAnh: r.khKhongBoAnh,
          rate: r.rate !== undefined ? r.rate : (r.khThamGia > 0 ? (r.khDat / r.khThamGia) * 100 : 0),
          rowNum: r.rowNum
        }));
    } else {
      details = employeeNames
        .filter(emp => {
          const lower = emp.toLowerCase().trim();
          const norm = lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          return (
            lower &&
            !norm.includes('total') &&
            !norm.startsWith('tong') &&
            !norm.includes('nhan vien') &&
            !norm.includes('ten nv')
          );
        })
        .map((emp) => {
          const stats = getEmployeeProgramStats(emp, selectedDetailProgram);
          const rate = stats.khThamGia > 0 ? (stats.khDat / stats.khThamGia) * 100 : 0;

          return {
            employeeName: emp,
            khDat: stats.khDat,
            khThamGia: stats.khThamGia,
            khKhongBoAnh: stats.khKhongBoAnh,
            rate
          };
        });
    }

    if (selectedEmployeeName !== 'Tất cả') {
      const targetNorm = normalizeNameCompare(selectedEmployeeName);
      details = details.filter(row => normalizeNameCompare(row.employeeName) === targetNorm || cleanNameCompare(row.employeeName, selectedEmployeeName));
    }

    let processed = details;

    // Sort filter (sorts the entire record together, maintaining full integrity)
    if (sortConfig) {
      const { key, direction } = sortConfig;
      processed = [...processed].sort((a, b) => {
        let comparison = 0;
        if (key === 'name') {
          comparison = a.employeeName.localeCompare(b.employeeName, 'vi');
        } else if (key === 'khThamGia') {
          comparison = a.khThamGia - b.khThamGia;
        } else if (key === 'khDat') {
          comparison = a.khDat - b.khDat;
        } else if (key === 'rate') {
          comparison = a.rate - b.rate;
        } else if (key === 'chuaDat') {
          const chuaDatA = Math.max(0, a.khThamGia - a.khDat);
          const chuaDatB = Math.max(0, b.khThamGia - b.khDat);
          comparison = chuaDatA - chuaDatB;
        } else if (key === 'zeroPhoto') {
          comparison = a.khKhongBoAnh - b.khKhongBoAnh;
        }
        return direction === 'asc' ? comparison : -comparison;
      });
    } else {
      const defaultOrder = [
        'Lê Thị Hương',
        'Nguyễn Thành Thực',
        'Bùi Mạnh Cường',
        'Nguyễn Sỹ Vũ',
        'Dương Thị Thanh',
        'Vũ Anh Tùng',
        'Nguyễn Thị Hưng Nguyên',
        'Nguyễn Đức Tuấn'
      ];
      processed = [...processed].sort((a, b) => {
        const idxA = defaultOrder.indexOf(a.employeeName);
        const idxB = defaultOrder.indexOf(b.employeeName);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a.employeeName.localeCompare(b.employeeName, 'vi');
      });
    }

    return processed;
  };

  const handleSort = (key: 'name' | 'khThamGia' | 'khDat' | 'rate' | 'chuaDat' | 'zeroPhoto') => {
    setSortConfig((prev) => {
      if (!prev || prev.key !== key) {
        return { key, direction: 'desc' };
      }
      if (prev.direction === 'desc') {
        return { key, direction: 'asc' };
      }
      return null;
    });
  };

  const processedList = useMemo(() => {
    return rawList.filter(row => {
      const custInRow = (getRowKeyValue(row, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']) || row['D'] || row['d'] || '').toString().trim();
      const empInRow = resolveCttbEmployeeName(row);
      const normCust = custInRow.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const normEmp = empInRow.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (
        normCust.includes('total') || normCust.startsWith('tong') || normCust.includes('nhan vien') || normCust.includes('ten nv') || normCust.includes('stt') ||
        normEmp.includes('total') || normEmp.startsWith('tong') || normEmp.includes('nhan vien') || normEmp.includes('ten nv') || normEmp.includes('stt')
      ) {
        return false;
      }

      // A. Filter by selectedEmployeeName (RLS)
      if (selectedEmployeeName !== 'Tất cả') {
        if (!cleanNameCompare(empInRow, selectedEmployeeName)) {
          return false;
        }
      }

      // A2. Filter by local filterEmployeeName inside details
      if (!isEmployeeView && filterEmployeeName !== 'Tất cả') {
        if (!cleanNameCompare(empInRow, filterEmployeeName)) {
          return false;
        }
      }

      // B. Filter by Lịch VT
      if (filterLichVT !== 'Tất cả') {
        const schInRow = getRowKeyValue(row, ['lich vt', 'lịch vt', 'tuyen', 'tuyến', 'schedule']);
        if (schInRow.toUpperCase() !== filterLichVT.toUpperCase()) {
          return false;
        }
      }

      // C. Filter by Tên CTTB
      if (filterCttbName !== 'Tất cả') {
        const progInRow = getRowKeyValue(row, ['ten cttb', 'cttb', 'chuong trinh', 'ten chuong trinh', 'chuong trinh trung bay', 'program']);
        if (progInRow.toLowerCase() !== filterCttbName.toLowerCase()) {
          return false;
        }
      }

      // D. Filter by Trạng Thái Đạt Tiêu Chuẩn (theo Cột L)
      if (filterStatusDat !== 'Tất cả') {
        const rawStatus = (
          row['Đạt Tiêu Chuẩn'] ||
          row['L'] ||
          row['l'] ||
          (row._rawCells?.[11]?.f || row._rawCells?.[11]?.v) ||
          getRowKeyValue(row, ['dat tieu chuan', 'dat chuan', 'dat tieu de', 'đạt tiêu chuẩn', 'đạt chuẩn', 'status']) ||
          ''
        ).toString().trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd');
        const isDat = (rawStatus.includes('dat') || rawStatus === 'd') && !rawStatus.includes('khong') && !rawStatus.includes('kh') && !rawStatus.includes('chua');
        
        if (filterStatusDat === 'Đạt' && !isDat) return false;
        if (filterStatusDat === 'Không Đạt' && isDat) return false;
      }

      // E. Filter by Số Lượng Bộ Ảnh
      if (filterNumPhotos !== 'Tất cả') {
        const photosStr = (
          row['Số Bộ Ảnh'] ||
          row['H'] ||
          row['h'] ||
          (row._rawCells?.[7]?.f || row._rawCells?.[7]?.v) ||
          getRowKeyValue(row, ['so bo anh', 'so luong bo anh', 'bo anh', 'số bộ ảnh', 'số lượng bộ ảnh', 'photos']) ||
          ''
        ).toString().trim();
        const parsedPhotos = parseFloat(photosStr.replace(/,/g, '.').replace(/[^0-9.]/g, ''));
        const count = photosStr === '' || isNaN(parsedPhotos) ? 0 : Math.floor(parsedPhotos);
        if (filterNumPhotos === '0 bộ ảnh' && count !== 0) return false;
        if (filterNumPhotos === '1 bộ ảnh' && count !== 1) return false;
        if (filterNumPhotos === '2 bộ ảnh' && count !== 2) return false;
        if (filterNumPhotos === '>= 1 bộ ảnh' && count < 1) return false;
        if (filterNumPhotos === '>= 2 bộ ảnh' && count < 2) return false;
      }

      // F. Search Text
      if (trungBaySearchText.trim() !== '') {
        const custName = getRowKeyValue(row, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']);
        if (!custName.toLowerCase().includes(trungBaySearchText.toLowerCase())) {
          return false;
        }
      }

      return true;
    });
  }, [rawList, selectedEmployeeName, isEmployeeView, filterEmployeeName, filterLichVT, filterCttbName, filterStatusDat, filterNumPhotos, trungBaySearchText]);

  // 2. Sort processedList alphabetically by customer name, then by program name
  const sortedProcessedList = useMemo(() => {
    return [...processedList].sort((a, b) => {
      const nameA = getRowKeyValue(a, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']);
      const nameB = getRowKeyValue(b, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']);
      const compName = nameA.localeCompare(nameB, 'vi', { sensitivity: 'base' });
      if (compName !== 0) return compName;

      const progA = getRowKeyValue(a, ['ten cttb', 'cttb', 'chuong trinh', 'ten chuong trinh', 'chuong trinh trung bay', 'program']);
      const progB = getRowKeyValue(b, ['ten cttb', 'cttb', 'chuong trinh', 'ten chuong trinh', 'chuong trinh trung bay', 'program']);
      return progA.localeCompare(progB, 'vi', { sensitivity: 'base' });
    });
  }, [processedList]);

  // Calculate unique filters dynamically from the selection
  const uniqueLichVTFromSelection = useMemo(() => {
    return Array.from(new Set(
      rawList
        .filter(row => {
          const activeEmp = (!isEmployeeView && filterEmployeeName !== 'Tất cả') ? filterEmployeeName : selectedEmployeeName;
          if (activeEmp !== 'Tất cả') {
            const empInRow = resolveCttbEmployeeName(row);
            return cleanNameCompare(empInRow, activeEmp);
          }
          return true;
        })
        .map(row => getRowKeyValue(row, ['lich vt', 'lịch vt', 'tuyen', 'tuyến', 'schedule']).trim())
        .filter(Boolean)
    )).sort((a, b) => {
      const weekdayOrder: { [key: string]: number } = {
        't2': 1, 't3': 2, 't4': 3, 't5': 4, 't6': 5, 't7': 6, 'cn': 7
      };
      const getOrder = (s: string) => {
        const lower = s.toLowerCase();
        if (weekdayOrder[lower] !== undefined) return weekdayOrder[lower];
        for (const [k, v] of Object.entries(weekdayOrder)) {
          if (lower.includes(k)) return v;
        }
        return 99;
      };
      return getOrder(a) - getOrder(b);
    });
  }, [rawList, isEmployeeView, filterEmployeeName, selectedEmployeeName]);

  const uniqueCttbNamesFromSelection = useMemo(() => {
    return Array.from(new Set(
      rawList
        .filter(row => {
          const activeEmp = (!isEmployeeView && filterEmployeeName !== 'Tất cả') ? filterEmployeeName : selectedEmployeeName;
          if (activeEmp !== 'Tất cả') {
            const empInRow = resolveCttbEmployeeName(row);
            return cleanNameCompare(empInRow, activeEmp);
          }
          return true;
        })
        .map(row => getRowKeyValue(row, ['ten cttb', 'cttb', 'chuong trinh', 'ten chuong trinh', 'chuong trinh trung bay', 'program']).trim())
        .filter(Boolean)
    )).sort();
  }, [rawList, isEmployeeView, filterEmployeeName, selectedEmployeeName]);

  // Compute performance for each employee across ALL programs (excluding Trưng Bày Tự Nhiên from overall summary)
  const employeePerformance = useMemo(() => {
    return employeeNames.map((emp) => {
      let totalDat = 0;
      let totalThamGia = 0;
      let totalKhongBoAnh = 0;

      programs.forEach((prog) => {
        if (cleanNameCompare(prog, 'Trưng Bày Tự Nhiên') || prog.toLowerCase().includes('tự nhiên') || prog.toLowerCase().includes('tu nhien')) {
          return;
        }
        const stats = getEmployeeProgramStats(emp, prog);
        totalDat += stats.khDat;
        totalThamGia += stats.khThamGia;
        totalKhongBoAnh += stats.khKhongBoAnh;
      });

      return {
        name: emp,
        totalDat: Math.round(totalDat),
        totalThamGia: Math.round(totalThamGia),
        totalKhongBoAnh: Math.round(totalKhongBoAnh),
        overallRate: totalThamGia > 0 ? (totalDat / totalThamGia) * 100 : 0,
        noPhotoRate: totalThamGia > 0 ? (totalKhongBoAnh / totalThamGia) * 100 : 0,
      };
    });
  }, [employeeNames, programs, getEmployeeProgramStats]);

  // Computing comprehensive stats directly from rawList ONLY when cttbData (Tổng Hợp TB) is unavailable
  const cttbMetricsFromRaw = useMemo(() => {
    if (cttbData && Object.keys(cttbData).length > 0) {
      return null;
    }
    if (rawList && rawList.length > 0) {
      let countTotal = 0;
      let countDat = 0;
      let countThieuAnh = 0;

      rawList.forEach((row) => {
        if (!row) return;

        const custInRow = (getRowKeyValue(row, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']) || row['D'] || row['d'] || '').toString().trim();
        const empVal = resolveCttbEmployeeName(row);
        const normCust = custInRow.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const normEmp = empVal.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (
          normCust.includes('total') || normCust.startsWith('tong') || normCust.includes('nhan vien') || normCust.includes('ten nv') || normCust.includes('stt') ||
          normEmp.includes('total') || normEmp.startsWith('tong') || normEmp.includes('nhan vien') || normEmp.includes('ten nv') || normEmp.includes('stt')
        ) {
          return;
        }

        // Check employee filter if specific employee selected
        if (selectedEmployeeName !== 'Tất cả') {
          if (!cleanNameCompare(empVal, selectedEmployeeName)) {
            return;
          }
        }

        // 1. Cột E/F: Mã/Tên CTTB
        const valE = (
          getRowKeyValue(row, ['ma cttb', 'mã cttb', 'code', 'e']) || row['E'] || row['e'] || ''
        ).toString().trim();
        const valF = (
          getRowKeyValue(row, ['ten cttb', 'cttb', 'chuong trinh', 'ten chuong trinh', 'program']) || row['F'] || row['f'] || ''
        ).toString().trim();
        const resolvedProg = matchCttbProgram(valE, valF) || valF;
        const lowerF = resolvedProg.toLowerCase();
        if (!resolvedProg || lowerF === 'tên cttb' || lowerF === 'tên chương trình' || lowerF === 'cttb' || lowerF === 'f') {
          return;
        }

        // Bỏ qua CT Trưng bày tự nhiên khỏi phần tính tổng quan
        if (cleanNameCompare(resolvedProg, 'Trưng Bày Tự Nhiên') || lowerF.includes('tự nhiên') || lowerF.includes('tu nhien')) {
          return;
        }

        countTotal++;

        // 2. Cột L: Đạt Tiêu Chuẩn - đếm tất cả các ô Có giá trị "Đạt"
        const valL = (
          row['Đạt Tiêu Chuẩn'] ||
          row['L'] ||
          row['l'] ||
          (row._rawCells?.[11]?.f || row._rawCells?.[11]?.v) ||
          getRowKeyValue(row, ['trang thai dat', 'trạng thái đạt', 'dat tieu chuan', 'đạt tiêu chuẩn', 'dat tieu chi', 'đạt tiêu chí', 'status']) ||
          ''
        ).toString().trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd');
        if ((valL.includes('dat') || valL === 'd') && !valL.includes('khong') && !valL.includes('kh') && !valL.includes('chua')) {
          countDat++;
        }

        // 3. Cột H: Số Bộ Ảnh - đếm tất cả các ô có giá trị < 1 (thiếu bộ ảnh / 0 bộ ảnh)
        const valH = (
          getRowKeyValue(row, ['so bo anh', 'so luong bo anh', 'bo anh', 'số bộ ảnh', 'số lượng bộ ảnh', 'photos']) || row['H'] || row['h'] || ''
        ).toString().trim();
        const lowerH = valH.toLowerCase();
        if (lowerH !== 'số bộ ảnh' && lowerH !== 'h') {
          const numH = parseFloat(valH.replace(/[^0-9.]/g, ''));
          if (valH === '' || isNaN(numH) || numH < 1) {
            countThieuAnh++;
          }
        }
      });

      return { countTotal, countDat, countThieuAnh };
    }
    return null;
  }, [rawList, selectedEmployeeName, cttbData]);

  const filteredPerf = employeePerformance.filter(emp =>
    selectedEmployeeName === 'Tất cả' ||
    normalizeNameCompare(emp.name) === normalizeNameCompare(selectedEmployeeName) ||
    cleanNameCompare(emp.name, selectedEmployeeName)
  );
  const totalParticipants = cttbMetricsFromRaw ? cttbMetricsFromRaw.countTotal : filteredPerf.reduce((acc, curr) => acc + curr.totalThamGia, 0);
  const totalAchieved = cttbMetricsFromRaw ? cttbMetricsFromRaw.countDat : filteredPerf.reduce((acc, curr) => acc + curr.totalDat, 0);
  const totalNoPhotos = cttbMetricsFromRaw ? cttbMetricsFromRaw.countThieuAnh : filteredPerf.reduce((acc, curr) => acc + curr.totalKhongBoAnh, 0);

  // Top 5 lowest completion employees (having participation > 0 and clean name)
  const lowestCompletionEmployees = [...employeePerformance]
    .filter(a => {
      if (!a.name || a.name.trim() === '') return false;
      const lower = a.name.toLowerCase();
      if (
        lower.includes('nhân viên') || 
        lower.includes('nhan vien') || 
        lower === 'employee' || 
        lower === 'staff' || 
        lower === '-' ||
        lower === 'n/a' || 
        lower === 'na' || 
        lower === 'n.a' || 
        lower === 'n_a' || 
        lower === 'undefined' || 
        lower === 'null' || 
        lower === 'nan' || 
        lower === 'none' ||
        lower === '#ref!' || 
        lower === '#n/a' || 
        lower === '#value!'
      ) return false;
      return a.totalThamGia > 0;
    })
    .sort((a, b) => a.overallRate - b.overallRate)
    .slice(0, 5);

  // Top 5 employees with highest number of clients without photo sets (having clean name)
  const highestNoPhotoEmployees = [...employeePerformance]
    .filter(a => {
      if (!a.name || a.name.trim() === '') return false;
      const lower = a.name.toLowerCase();
      if (
        lower.includes('nhân viên') || 
        lower.includes('nhan vien') || 
        lower === 'employee' || 
        lower === 'staff' || 
        lower === '-' ||
        lower === 'n/a' || 
        lower === 'na' || 
        lower === 'n.a' || 
        lower === 'n_a' || 
        lower === 'undefined' || 
        lower === 'null' || 
        lower === 'nan' || 
        lower === 'none' ||
        lower === '#ref!' || 
        lower === '#n/a' || 
        lower === '#value!'
      ) return false;
      return a.totalKhongBoAnh > 0;
    })
    .sort((a, b) => b.totalKhongBoAnh - a.totalKhongBoAnh)
    .slice(0, 5);

  // Render inline Wide list of Trưng bày if toggled, exactly like Activation detailed view!
  if (isTrungBayModalOpen) {
    return (
      <div 
        id="trungbay-detail-container" 
        ref={trungBayPrintRef} 
        className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 sm:p-6 w-full mb-6"
      >
        {/* Card Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            {!trungBayExporting && (
              <button
                type="button"
                onClick={() => {
                  setIsTrungBayModalOpen(false);
                  setFilterLichVT('Tất cả');
                  setFilterCttbName('Tất cả');
                  setFilterStatusDat('Tất cả');
                  setFilterNumPhotos('Tất cả');
                  setFilterEmployeeName('Tất cả');
                  setTrungBaySearchText('');
                }}
                className="p-2 rounded-lg bg-emerald-50 border-2 border-emerald-500 text-emerald-700 hover:text-emerald-800 hover:bg-emerald-100 cursor-pointer transition-all shadow-sm ring-2 ring-emerald-500/10"
                title="Quay lại"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider font-mono">Danh Sách Trưng Bày Chi Tiết</span>
              <h2 className="text-base font-extrabold text-slate-800 leading-tight mt-0.5">
                <span>{selectedEmployeeName !== 'Tất cả' ? `Danh sách khách hàng` : 'Toàn bộ hệ thống'}</span>
              </h2>
              {/* Dynamic current local timestamp so screenshots show identical context times */}
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-700 font-mono tabular-nums mt-1 leading-none select-none">
                <span>Thời điểm chụp: {new Date().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
              </div>
            </div>
          </div>
          
          {!trungBayExporting && (
            <div className="hidden">
              <button
                type="button"
                onClick={() => {
                  setIsTrungBayModalOpen(false);
                  setFilterLichVT('Tất cả');
                  setFilterCttbName('Tất cả');
                  setFilterStatusDat('Tất cả');
                  setFilterNumPhotos('Tất cả');
                  setTrungBaySearchText('');
                }}
                className="min-h-[42px] sm:min-h-0 px-4 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl transition-all active:scale-95 cursor-pointer whitespace-nowrap"
              >
                Trở Lại
              </button>
            </div>
          )}
        </div>

        {/* Filters and Actions block */}
        {!trungBayExporting && (
          <div className="p-3 sm:p-4 bg-slate-50 rounded-xl border border-slate-200 mb-4 sm:mb-6 flex flex-col xl:flex-row xl:items-end gap-3 justify-between">
            <div className={`grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 ${(!isEmployeeView && selectedEmployeeName === 'Tất cả') ? 'xl:grid-cols-6' : 'lg:grid-cols-5'} gap-2 sm:gap-3 flex-1 min-w-0`}>
              {/* Search Term - Spans 2 cols on mobile */}
              <div className="col-span-2 sm:col-span-2 md:col-span-1 xl:col-span-1 space-y-1">
                <label className="text-xs font-medium text-slate-600 truncate block">Tìm Khách Hàng</label>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Nhập tên khách..."
                    value={trungBaySearchText}
                    onChange={(e) => setTrungBaySearchText(e.target.value)}
                    className="h-11 sm:h-11 w-full bg-white border border-slate-300 text-slate-800 text-xs rounded-lg pl-8 pr-3 outline-none focus:ring-1 focus:ring-emerald-500 placeholder-slate-400"
                  />
                </div>
              </div>

              {/* Filter Employee Name (for Giám Sát / OM only, when selectedEmployeeName is 'Tất cả') */}
              {!isEmployeeView && selectedEmployeeName === 'Tất cả' && (
                <div className="col-span-2 sm:col-span-2 md:col-span-1 xl:col-span-1 space-y-1">
                  <label className="text-xs font-medium text-slate-600 truncate block">Nhân Viên</label>
                  <div className="relative">
                    <User className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
                    <select
                      value={filterEmployeeName}
                      onChange={(e) => setFilterEmployeeName(e.target.value)}
                      className="h-11 sm:h-11 w-full bg-white border border-slate-300 text-slate-700 text-xs rounded-lg pl-8 pr-3 outline-none focus:ring-1 focus:ring-emerald-500 appearance-none cursor-pointer truncate"
                    >
                      <option value="Tất cả">NV: Tất cả</option>
                      {employeeNames.map(name => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Filter Lịch VT */}
              <div className="col-span-1 space-y-1">
                <label className="text-xs font-medium text-slate-600 truncate block">Lịch VT</label>
                <div className="relative">
                  <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  <select
                    value={filterLichVT}
                    onChange={(e) => setFilterLichVT(e.target.value)}
                    className="h-11 sm:h-11 w-full bg-white border border-slate-300 text-slate-700 text-xs rounded-lg pl-7 pr-2 outline-none focus:ring-1 focus:ring-emerald-500 appearance-none cursor-pointer truncate"
                  >
                    <option value="Tất cả">Lịch VT: Tất cả</option>
                    {uniqueLichVTFromSelection.map(day => (
                      <option key={day} value={day}>Lịch VT: {day}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Filter Name CTTB */}
              <div className="col-span-1 space-y-1">
                <label className="text-xs font-medium text-slate-600 truncate block">Tên CTTB</label>
                <div className="relative">
                  <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  <select
                    value={filterCttbName}
                    onChange={(e) => setFilterCttbName(e.target.value)}
                    className="h-11 sm:h-11 w-full bg-white border border-slate-300 text-slate-700 text-xs rounded-lg pl-7 pr-2 outline-none focus:ring-1 focus:ring-emerald-500 appearance-none cursor-pointer truncate"
                  >
                    <option value="Tất cả">CTTB: Tất cả</option>
                    {uniqueCttbNamesFromSelection.map(name => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Filter Status Dat */}
              <div className="col-span-1 space-y-1">
                <label className="text-xs font-medium text-slate-600 truncate block">Đạt Tiêu Chuẩn</label>
                <select
                  value={filterStatusDat}
                  onChange={(e) => setFilterStatusDat(e.target.value)}
                  className="h-11 sm:h-11 w-full bg-white border border-slate-300 text-slate-700 text-xs rounded-lg px-2.5 outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer truncate"
                >
                  <option value="Tất cả">Chuẩn: Tất cả</option>
                  <option value="Đạt">Chuẩn: Đạt</option>
                  <option value="Không Đạt">Chuẩn: K.Đạt</option>
                </select>
              </div>

              {/* Filter Số Lượng Bộ Ảnh */}
              <div className="col-span-1 space-y-1">
                <label className="text-xs font-medium text-slate-600 truncate block">Số Lượng Bộ Ảnh</label>
                <select
                  value={filterNumPhotos}
                  onChange={(e) => setFilterNumPhotos(e.target.value)}
                  className="h-11 sm:h-11 w-full bg-white border border-slate-300 text-slate-700 text-xs rounded-lg px-2.5 outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer truncate"
                >
                  <option value="Tất cả">Bộ ảnh: Tất cả</option>
                  <option value="0 bộ ảnh">Bộ ảnh: 0 bộ</option>
                  <option value="1 bộ ảnh">Bộ ảnh: 1 bộ</option>
                  <option value="2 bộ ảnh">Bộ ảnh: 2 bộ</option>
                  <option value=">= 1 bộ ảnh">Bộ ảnh: &ge; 1 bộ</option>
                  <option value=">= 2 bộ ảnh">Bộ ảnh: &ge; 2 bộ</option>
                </select>
              </div>
            </div>

            <div className="w-full xl:w-auto mt-1 xl:mt-0">
              <div className="relative w-full xl:min-w-[190px]">
                <Download className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
                
                <select
                  aria-label="Chọn định dạng xuất"
                  value=""
                  disabled={trungBayExporting}
                  onChange={(e) => {
                    const format = e.currentTarget.value;
                    if (format === 'image') void handleExportTrungBay();
                    if (format === 'pdf') void handleExportTrungBayPDF();
                  }}
                  className="min-h-[44px] h-11 sm:h-11 w-full appearance-none bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg pl-10 pr-10 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer disabled:opacity-50"
                >
                  <option value="" disabled></option>
                  <option value="pdf">Xuất PDF</option>
                  <option value="image">Xuất Hình</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Desktop Detailed Table view */}
        <div className="hidden md:block overflow-x-auto overflow-y-hidden rounded-xl border border-slate-200 bg-white custom-scrollbar w-full">
          <table className="app-data-table w-full text-left border-collapse table-auto text-xs min-w-[750px] border border-slate-200">
            <thead>
              <tr className="border-b border-slate-200 text-slate-700 font-bold bg-slate-50 text-xs md:text-sm lg:text-[15px]">
                <th className="py-3 px-3.5 text-center min-w-[170px] border border-slate-200">Tên Khách Hàng & CTTB</th>
                <th className="py-3 px-2.5 text-center min-w-[95px] leading-tight border border-slate-200">Đạt Tiêu<br/>Chuẩn</th>
                <th className="py-3 px-2.5 text-center min-w-[85px] leading-tight border border-slate-200">Số Bộ<br/>Ảnh</th>
                <th className="py-3 px-2.5 text-center min-w-[105px] leading-tight border border-slate-200">Chấm<br/>Ảnh</th>
                <th className="py-3 px-2.5 text-center min-w-[110px] leading-tight border border-slate-200">DS/SL<br/>Đạt Được</th>
                <th className="py-3 px-2.5 text-center min-w-[110px] leading-tight border border-slate-200">Xét Đạt<br/>DS/SL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-500/30 text-slate-800 text-xs md:text-[13px]">
              {sortedProcessedList.length > 0 ? (
                sortedProcessedList.map((row, idx) => {
                  const custName = getRowKeyValue(row, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']);
                  const progName = getRowKeyValue(row, ['ten cttb', 'cttb', 'chuong trinh', 'ten chuong trinh', 'chuong trinh trung bay', 'program']);
                  const level = getRowKeyValue(row, ['muc', 'mức', 'level', 'hang', 'hạng']);
                  
                  const stdDat = (
                    row['Đạt Tiêu Chuẩn'] ||
                    row['L'] ||
                    row['l'] ||
                    (row._rawCells?.[11]?.f || row._rawCells?.[11]?.v) ||
                    getRowKeyValue(row, ['dat tieu chuan', 'dat chuan', 'dat tieu de', 'đạt tiêu chuẩn', 'đạt chuẩn', 'status']) ||
                    ''
                  ).toString().trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd');
                  const numPhotos = getRowKeyValue(row, ['so bo anh', 'so luong bo anh', 'bo anh', 'số bộ ảnh', 'số lượng bộ ảnh', 'photos']);
                  const isStdDat = (stdDat.includes('dat') || stdDat === 'd') && !stdDat.includes('khong') && !stdDat.includes('kh') && !stdDat.includes('chua');
                  
                  const photoDat = getRowKeyValue(row, ['dat anh', 'đạt ảnh', 'dat anh chup', 'đạt ảnh chụp']);
                  const isPhotoDat = photoDat.toLowerCase().trim() === 'đạt' || photoDat.toLowerCase().trim() === 'dat' || photoDat.toLowerCase().trim() === 'true' || photoDat.toLowerCase().trim() === 'yes';

                  const revenue = getRowKeyValue(row, ['J', 'ds sl dat duoc', 'ds / sl dat duoc', 'ds/sl dat duoc', 'ds sl', 'doanh so thuc hien', 'sl dat duoc']);
                  
                  const performanceDat = (row['K'] !== undefined && row['K'] !== null)
                    ? String(row['K']).trim()
                    : getRowKeyValue(row, ['K', 'xet dat ds sl', 'xet dat ds / sl', 'xet dat ds/sl', 'xét đạt ds/sl', 'xet dat', 'xét đạt']);
                  const isPerformanceDat = performanceDat.toLowerCase().trim() === 'đạt' || performanceDat.toLowerCase().trim() === 'dat' || performanceDat.toLowerCase().trim() === 'true' || performanceDat.toLowerCase().trim() === 'yes';

                  let displayProg = progName ? progName.trim() : '';
                  if (!displayProg || displayProg.toUpperCase() === 'N/A' || displayProg.toUpperCase().includes('#N/A')) {
                    displayProg = 'Chưa xác định';
                  }
                  let cttbText = displayProg;
                  if (level && !level.toUpperCase().includes('#N/A')) {
                    const cleanLevel = level.trim();
                    if (cleanLevel.toLowerCase().startsWith('mức') || cleanLevel.toLowerCase().startsWith('muc')) {
                      cttbText = `${cttbText} - ${cleanLevel}`;
                    } else {
                      cttbText = `${cttbText} - Mức ${cleanLevel}`;
                    }
                  }
                  const fullCttbString = cttbText.toUpperCase();

                  return (
                    <tr key={idx} className="hover:bg-emerald-50/30 transition-all duration-150 bg-white">
                      {/* Tên KH */}
                      <td className="py-3 px-4 font-semibold text-slate-800 border border-emerald-500/30">
                        {formatCustomerName(custName)}
                        <div className="mt-1 flex items-center">
                          <span className="text-[9.5px] text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded uppercase font-mono tracking-wider">
                            {fullCttbString}
                          </span>
                        </div>
                      </td>
                      {/* Đạt Tiêu Chuẩn */}
                      <td className="py-3 px-2 text-center border border-emerald-500/30">
                        <span className={`inline-block px-2 py-0.5 font-bold rounded text-[11px] min-w-[75px] text-center ${
                          isStdDat 
                            ? 'text-emerald-700 bg-emerald-50 border border-emerald-200' 
                            : 'text-rose-700 bg-rose-50 border border-rose-200'
                        }`}>
                          {isStdDat ? 'Đạt' : 'Không Đạt'}
                        </span>
                      </td>
                      {/* Số Bộ  Ảnh */}
                      <td className="py-3 px-2 text-center font-mono font-bold text-slate-700 border border-emerald-500/30">
                        {numPhotos || '0'}
                      </td>
                      {/* Chấm Ảnh */}
                      <td className="py-3 px-2 text-center border border-emerald-500/30">
                        <span className={`inline-block px-2 py-0.5 font-bold rounded text-[11px] min-w-[75px] text-center ${
                          isPhotoDat 
                            ? 'text-emerald-700 bg-emerald-50 border border-emerald-200' 
                            : 'text-rose-700 bg-rose-50 border border-rose-200'
                        }`}>
                          {isPhotoDat ? 'Đạt' : 'Không Đạt'}
                        </span>
                      </td>
                      {/* DS/SL Đạt Được */}
                      <td className="py-3 px-2 text-center font-mono font-bold text-slate-700 border border-emerald-500/30">
                        {formatFinancialVal(revenue)}
                      </td>
                      {/* Xét Đạt DS/SL */}
                      <td className="py-3 px-2 text-center border border-emerald-500/30">
                        <span className={`inline-block px-2 py-0.5 font-bold rounded text-[11px] min-w-[75px] text-center ${
                          isPerformanceDat 
                            ? 'text-emerald-700 bg-emerald-50 border border-emerald-200' 
                            : 'text-rose-700 bg-rose-50 border border-rose-200'
                        }`}>
                          {performanceDat || 'N/A'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-500 font-medium text-xs border border-emerald-500/30">
                    Không tìm thấy bản ghi trưng bày nào phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Detailed Cards Deck View */}
        <div className="block md:hidden space-y-3">
          {sortedProcessedList.length > 0 ? (
            sortedProcessedList.map((row, idx) => {
              const custName = getRowKeyValue(row, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']);
              const progName = getRowKeyValue(row, ['ten cttb', 'cttb', 'chuong trinh', 'ten chuong trinh', 'chuong trinh trung bay', 'program']);
              const level = getRowKeyValue(row, ['muc', 'mức', 'level', 'hang', 'hạng']);
              
              const stdDat = (
                row['Đạt Tiêu Chuẩn'] ||
                row['L'] ||
                row['l'] ||
                (row._rawCells?.[11]?.f || row._rawCells?.[11]?.v) ||
                getRowKeyValue(row, ['dat tieu chuan', 'dat chuan', 'dat tieu de', 'đạt tiêu chuẩn', 'đạt chuẩn', 'status']) ||
                ''
              ).toString().trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd');
              const numPhotos = getRowKeyValue(row, ['so bo anh', 'so luong bo anh', 'bo anh', 'số bộ ảnh', 'số lượng bộ ảnh', 'photos']);
              const isStdDat = (stdDat.includes('dat') || stdDat === 'd') && !stdDat.includes('khong') && !stdDat.includes('kh') && !stdDat.includes('chua');
              
              const photoDat = getRowKeyValue(row, ['dat anh', 'đạt ảnh', 'dat anh chup', 'đạt ảnh chụp']);
              const isPhotoDat = photoDat.toLowerCase().trim() === 'đạt' || photoDat.toLowerCase().trim() === 'dat' || photoDat.toLowerCase().trim() === 'true' || photoDat.toLowerCase().trim() === 'yes';

              const revenue = getRowKeyValue(row, ['J', 'ds sl dat duoc', 'ds / sl dat duoc', 'ds/sl dat duoc', 'ds sl', 'doanh so thuc hien', 'sl dat duoc']);
              
              const performanceDat = (row['K'] !== undefined && row['K'] !== null)
                ? String(row['K']).trim()
                : getRowKeyValue(row, ['K', 'xet dat ds sl', 'xet dat ds / sl', 'xet dat ds/sl', 'xét đạt ds/sl', 'xet dat', 'xét đạt']);
              const isPerformanceDat = performanceDat.toLowerCase().trim() === 'đạt' || performanceDat.toLowerCase().trim() === 'dat' || performanceDat.toLowerCase().trim() === 'true' || performanceDat.toLowerCase().trim() === 'yes';

              let displayProg = progName ? progName.trim() : '';
              if (!displayProg || displayProg.toUpperCase() === 'N/A' || displayProg.toUpperCase().includes('#N/A')) {
                displayProg = 'Chưa xác định';
              }
              let cttbText = displayProg;
              if (level && !level.toUpperCase().includes('#N/A')) {
                const cleanLevel = level.trim();
                if (cleanLevel.toLowerCase().startsWith('mức') || cleanLevel.toLowerCase().startsWith('muc')) {
                  cttbText = `${cttbText} - ${cleanLevel}`;
                } else {
                  cttbText = `${cttbText} - Mức ${cleanLevel}`;
                }
              }
              const fullCttbString = cttbText.toUpperCase();

              return (
                <div key={idx} className="bg-white border border-emerald-500/50 rounded-xl p-3.5 shadow-sm space-y-2.5">
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
                    <div>
                      <h4 className="font-bold text-slate-800 text-xs leading-snug">
                        {formatCustomerName(custName)}
                      </h4>
                      <span className="inline-block text-[9.5px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded font-mono font-bold mt-1">
                        {fullCttbString}
                      </span>
                    </div>
                    <span className={`px-2 py-0.5 font-bold rounded text-[10px] shrink-0 ${
                      isStdDat 
                        ? 'text-emerald-700 bg-emerald-50 border border-emerald-200' 
                        : 'text-rose-700 bg-rose-50 border border-rose-200'
                    }`}>
                      {isStdDat ? 'Đạt Tiêu Chuẩn' : 'Chưa Đạt Chuẩn'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[10.5px]">
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-200">
                      <span className="text-slate-500 font-semibold block text-[9px]">Số Bộ Ảnh</span>
                      <span className="font-mono font-bold text-slate-800 text-xs">{numPhotos || '0'}</span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-200">
                      <span className="text-slate-500 font-semibold block text-[9px]">Chấm Ảnh</span>
                      <span className={`font-bold ${isPhotoDat ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {isPhotoDat ? 'Đạt' : 'Không Đạt'}
                      </span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-200">
                      <span className="text-slate-500 font-semibold block text-[9px]">DS/SL Đạt Được</span>
                      <span className="font-mono font-bold text-slate-800 text-xs">{formatFinancialVal(revenue)}</span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-200">
                      <span className="text-slate-500 font-semibold block text-[9px]">Xét Đạt DS/SL</span>
                      <span className={`font-bold ${isPerformanceDat ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {performanceDat || 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-12 text-center text-slate-500 font-medium text-xs bg-white rounded-xl border border-slate-200">
              Không tìm thấy bản ghi trưng bày nào phù hợp.
            </div>
          )}
        </div>

        {/* Card Footer info summary row */}
        <div className="mt-5 px-6 py-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row justify-between items-center gap-3">
          <span className="text-[10px] font-semibold text-slate-600 font-mono">
            Hiển thị {sortedProcessedList.length} trên tổng số {rawList.filter(row => {
              const custInRow = (getRowKeyValue(row, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']) || row['D'] || row['d'] || '').toString().trim();
              const empInRow = resolveCttbEmployeeName(row);
              const normCust = custInRow.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
              const normEmp = empInRow.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
              if (
                normCust.includes('total') || normCust.startsWith('tong') || normCust.includes('nhan vien') || normCust.includes('ten nv') || normCust.includes('stt') ||
                normEmp.includes('total') || normEmp.startsWith('tong') || normEmp.includes('nhan vien') || normEmp.includes('ten nv') || normEmp.includes('stt')
              ) {
                return false;
              }
              if (selectedEmployeeName !== 'Tất cả') {
                return cleanNameCompare(empInRow, selectedEmployeeName);
              }
              return true;
            }).length} dòng trưng bày
          </span>
          {!trungBayExporting && (
            <div className="flex w-full sm:w-auto gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsTrungBayModalOpen(false);
                  setFilterLichVT('Tất cả');
                  setFilterCttbName('Tất cả');
                  setFilterStatusDat('Tất cả');
                  setFilterNumPhotos('Tất cả');
                  setFilterEmployeeName('Tất cả');
                  setTrungBaySearchText('');
                }}
                className="flex-grow sm:flex-none px-6 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-xs cursor-pointer transition-all active:scale-95 border border-slate-200 whitespace-nowrap shadow-md text-center"
              >
                Trở Lại
              </button>
            </div>
          )}
        </div>

        {/* PDF Offscreen Paginated Container */}
        {isTrungBayExportingPDF && (
          <div className="fixed top-0 left-[-9999px] z-[-1000] bg-white text-black" style={{ width: '950px' }}>
            {(() => {
              const pages = getPdfPagesData();
              const totalPages = pages.length || 1;
              if (pages.length === 0) {
                return (
                  <div className="bg-white text-black p-6 border border-black flex flex-col w-[950px] h-[1340px] font-sans justify-center items-center">
                    <p className="text-sm font-bold text-neutral-500">Không tìm thấy khách hàng nào khớp với bộ lọc hoạt động.</p>
                  </div>
                );
              }
              return pages.map((page, pageIndex) => (
                <div
                  key={pageIndex}
                  id={`pdf-page-trungbay-${pageIndex}`}
                  className="bg-white text-black px-8 py-5 border border-black flex flex-col w-[950px] h-[1340px] font-sans justify-between"
                  style={{ color: '#000000', backgroundColor: '#ffffff', boxSizing: 'border-box' }}
                >
                  <div className="flex flex-col flex-grow">
                    {/* Header block */}
                    <div className="flex justify-between items-start border-b-2 border-black pb-3 mb-3">
                      <div>
                        <h1 className="text-xl font-bold text-black uppercase tracking-wide">
                          DANH SÁCH TRƯNG BÀY CHI TIẾT - TUYẾN {page.lichVT.toUpperCase()}
                        </h1>
                        <p className="text-xs text-neutral-700 font-medium mt-1">
                          Nhân viên: {selectedEmployeeName || 'Tất cả'} • Chương trình: Tất cả • Trạng thái: Tất cả
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-neutral-500 mt-0.5">{page.pageLabel}</p>
                      </div>
                    </div>

                    {/* Table */}
                    {page.rows.length === 0 ? (
                      <div className="py-10 text-center text-xs text-neutral-500 font-bold border border-black border-dashed rounded-lg">
                        Không có dữ liệu trưng bày cho tuyến {page.lichVT}
                      </div>
                    ) : (
                      <table className="app-data-table pdf-print-table w-full text-left border-collapse table-auto text-xs border border-black">
                        <thead>
                          <tr className="border-b border-black text-black font-extrabold uppercase bg-neutral-100 text-[10px]">
                            <th className="py-2 px-2 text-center border border-black leading-tight">Tên Khách Hàng & CTTB</th>
                            <th className="py-2 px-1.5 text-center border border-black leading-tight">Đạt Tiêu Chuẩn</th>
                            <th className="py-2 px-1.5 text-center border border-black leading-tight">Số Bộ Ảnh</th>
                            <th className="py-2 px-1.5 text-center border border-black leading-tight">Chấm Ảnh</th>
                            <th className="py-2 px-1.5 text-center border border-black leading-tight">DS/SL Đạt Được</th>
                            <th className="py-2 px-1.5 text-center border border-black leading-tight">Xét Đạt DS/SL</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-300 text-[10px]">
                          {page.rows.map((row, idx) => {
                            const custName = getRowKeyValue(row, ['ten khach hang', 'khach hang', 'ten kh', 'customer name', 'name', 'khách hàng']) || '';
                            const progName = getRowKeyValue(row, ['ten cttb', 'cttb', 'chuong trinh', 'ten chuong trinh', 'chuong trinh trung bay', 'program']) || '';
                            const level = getRowKeyValue(row, ['muc', 'mức', 'level', 'hang', 'hạng']) || '';
                            
                            const stdDat = (
                              row['Đạt Tiêu Chuẩn'] ||
                              row['L'] ||
                              row['l'] ||
                              (row._rawCells?.[11]?.f || row._rawCells?.[11]?.v) ||
                              getRowKeyValue(row, ['dat tieu chuan', 'dat chuan', 'dat tieu de', 'đạt tiêu chuẩn', 'đạt chuẩn', 'status']) ||
                              ''
                            ).toString().trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd');
                            const isStdDat = (stdDat.includes('dat') || stdDat === 'd') && !stdDat.includes('khong') && !stdDat.includes('kh') && !stdDat.includes('chua');

                            const numPhotos = getRowKeyValue(row, ['so bo anh', 'so luong bo anh', 'bo anh', 'số bộ ảnh', 'số lượng bộ ảnh', 'photos']);
                            
                            const photoDat = getRowKeyValue(row, ['dat anh', 'đạt ảnh', 'dat anh chup', 'đạt ảnh chụp']);
                            const isPhotoDat = photoDat.toLowerCase().trim() === 'đạt' || photoDat.toLowerCase().trim() === 'dat' || photoDat.toLowerCase().trim() === 'true' || photoDat.toLowerCase().trim() === 'yes';

                            const revenue = getRowKeyValue(row, ['J', 'ds sl dat duoc', 'ds / sl dat duoc', 'ds/sl dat duoc', 'ds sl', 'doanh so thuc hien', 'sl dat duoc']);
                            
                            const performanceDat = (row['K'] !== undefined && row['K'] !== null)
                              ? String(row['K']).trim()
                              : getRowKeyValue(row, ['K', 'xet dat ds sl', 'xet dat ds / sl', 'xet dat ds/sl', 'xét đạt ds/sl', 'xet dat', 'xét đạt']);
                            const isPerformanceDat = performanceDat.toLowerCase().trim() === 'đạt' || performanceDat.toLowerCase().trim() === 'dat' || performanceDat.toLowerCase().trim() === 'true' || performanceDat.toLowerCase().trim() === 'yes';

                            let displayProg = progName ? progName.trim() : '';
                            if (!displayProg || displayProg.toUpperCase() === 'N/A' || displayProg.toUpperCase().includes('#N/A')) {
                              displayProg = 'Chưa xác định';
                            }
                            let cttbText = displayProg;
                            if (level && !level.toUpperCase().includes('#N/A')) {
                              const cleanLevel = level.trim();
                              if (cleanLevel.toLowerCase().startsWith('mức') || cleanLevel.toLowerCase().startsWith('muc')) {
                                cttbText = `${cttbText} - ${cleanLevel}`;
                              } else {
                                cttbText = `${cttbText} - Mức ${cleanLevel}`;
                              }
                            }
                            const fullCttbString = cttbText.toUpperCase();

                            const index = custName.indexOf('(');
                            const formattedCustName = index !== -1 ? `${custName.substring(0, index).trim()} ${custName.substring(index).trim()}` : custName;

                            return (
                              <tr key={idx} className="border-b border-neutral-300">
                                <td className="py-[6px] px-2 border border-black max-w-[280px]">
                                  <div className="font-bold text-black text-[12px] whitespace-normal break-words leading-tight">{formattedCustName}</div>
                                  <div className="text-[9px] text-neutral-600 font-bold tracking-tight mt-0.5 whitespace-normal leading-tight">{fullCttbString}</div>
                                </td>
                                <td className="py-[6px] px-1.5 text-center border border-black">
                                  <span className="font-bold text-black text-[10px] tracking-wide">
                                    {isStdDat ? 'ĐẠT' : 'CHƯA ĐẠT'}
                                  </span>
                                </td>
                                <td className="py-[6px] px-1.5 text-center border border-black font-mono font-bold text-black text-[10px]">
                                  {numPhotos}
                                </td>
                                <td className="py-[6px] px-1.5 text-center border border-black">
                                  <span className="font-bold text-black text-[10px] tracking-wide">
                                    {isPhotoDat ? 'ĐẠT' : 'CHƯA ĐẠT'}
                                  </span>
                                </td>
                                <td className="py-[6px] px-1.5 text-right border border-black font-mono font-semibold text-black text-[10px]">
                                  {formatFinancialVal(revenue)}
                                </td>
                                <td className="py-[6px] px-1.5 text-center border border-black">
                                  <span className="font-bold text-black text-[10px] tracking-wide">
                                    {isPerformanceDat ? 'ĐẠT' : 'CHƯA ĐẠT'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {/* Footer block */}
                  <div className="border-t border-black pt-2 mt-3 flex justify-between text-[9px] text-neutral-600">
                    <span>Báo cáo tạo tự động vào {new Date().toLocaleDateString('vi-VN')}</span>
                    <span>Ký tên xác nhận</span>
                  </div>
                </div>
              ));
            })()}
          </div>
        )}
      </div>
    );
  }

  return (
    <div id="cttb-progress-card" className="space-y-3.5 mb-6">
      {/* 1. UNIFIED COMPACT HEADER + 1-ROW ACTION BAR */}
      <div className={`relative overflow-hidden bg-white p-3 sm:p-4 rounded-2xl border space-y-2.5 ${
        isTetTheme ? 'border-[#D9B66F]/55 shadow-[0_2px_10px_rgba(217,182,111,0.08)]' : 'border-slate-200/90 shadow-xs'
      }`}>
        <TetCardAccent />
        <div className="flex items-center justify-between gap-2.5 relative z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center shrink-0 ${
              isTetTheme ? 'bg-[#FFF3EC] border-[#D9B66F]/60' : 'bg-emerald-50 border-emerald-200/80'
            }`}>
              <Store className={`w-4 h-4 sm:w-5 sm:h-5 ${isTetTheme ? 'text-[#078D68]' : 'text-emerald-600'}`} />
            </div>
            <div className="min-w-0">
              <span className={`text-[10px] font-bold uppercase tracking-wider font-mono block leading-none ${
                isTetTheme ? 'text-[#078D68]' : 'text-emerald-700'
              }`}>
                Tiến Độ Thực Hiện CTTB
              </span>
              <h2 className="text-xs sm:text-base font-extrabold text-slate-900 leading-tight mt-0.5 truncate">
                {selectedEmployeeName === 'Tất cả' ? 'Toàn Bộ Nhân Viên' : selectedEmployeeName}
              </h2>
            </div>
          </div>
        </div>

        {/* Action Buttons: 2 columns on Mobile, 3 columns on desktop */}
        <div className={`grid grid-cols-2 md:grid-cols-3 gap-2 w-full items-center pt-1.5 border-t ${
          isTetTheme ? 'border-[#F0E3DB]' : 'border-slate-100'
        }`}>


          {/* 2. Danh Sách */}
          <button
            id="btn-open-trungbay-list"
            type="button"
            onClick={() => setIsTrungBayModalOpen(true)}
            className={`w-full min-h-[44px] h-11 sm:h-10 bg-white hover:bg-slate-50 border text-slate-700 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap px-2 ${
              isTetTheme ? 'border-[#D9B66F]/55 hover:bg-[#FFF9F4]' : 'border-slate-300'
            }`}
            title="Danh sách trưng bày"
          >
            <List className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${isTetTheme ? 'text-[#078D68]' : 'text-slate-500'}`} />
            <span className="truncate">Danh sách</span>
          </button>

          {/* Chọn định dạng xuất */}
          <div className="relative w-full min-w-0">
            <Download className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
            <select
              aria-label="Chọn định dạng xuất"
              value=""
              disabled={trungBayExporting}
              onChange={(e) => {
                const format = e.currentTarget.value;
                if (format === 'image') void handleExportTrungBay();
                if (format === 'pdf') void handleExportTrungBayPDF();
              }}
              className={`w-full min-h-[44px] h-11 sm:h-10 appearance-none bg-white hover:bg-slate-50 border text-slate-700 text-xs font-medium rounded-lg pl-10 pr-10 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer disabled:opacity-50 ${
                isTetTheme ? 'border-[#D9B66F]/55 hover:bg-[#FFF9F4]' : 'border-slate-300'
              }`}
            >
              <option value="" disabled></option>
              <option value="pdf">Xuất PDF</option>
              <option value="image">Xuất Hình</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3. CARD “Tổng quan tiến độ” (Gộp biểu đồ trực quan + chỉ số tiến độ) */}
      <div className={`bg-white p-4 sm:p-5 rounded-xl border relative overflow-hidden space-y-4 ${
        isTetTheme ? 'border-[#D9B66F]/55 shadow-[0_2px_10px_rgba(217,182,111,0.08)]' : 'border-slate-200'
      }`}>
        <TetCardAccent />
        <div className={`flex items-center justify-between gap-2 border-b pb-3 relative z-10 ${
          isTetTheme ? 'border-[#F0E3DB]' : 'border-slate-200'
        }`}>
          <h3 className="text-sm sm:text-base font-bold text-slate-900">
            Tổng quan tiến độ
          </h3>
        </div>

        {/* KHU VỰC TỔNG QUAN: CỘT TRÁI LÀ BIỂU ĐỒ TRÒN, CỘT PHẢI LÀ 3 CHỈ SỐ PHẲNG */}
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3 sm:gap-5 items-stretch">
          {/* CỘT TRÁI: Biểu đồ vòng % đạt chuẩn */}
          <div className={`flex flex-col items-center justify-center p-3 sm:p-4 rounded-xl border ${
            isTetTheme ? 'bg-[#FFF9F4]/45 border-[#F0E3DB]' : 'bg-white border-slate-200'
          }`}>
            <div className="relative w-full max-w-[125px] sm:max-w-[200px] md:max-w-[220px] aspect-square flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  stroke={isTetTheme ? '#FCEEE6' : '#f1f5f9'}
                  strokeWidth="8.5"
                  fill="transparent"
                />
                {/* Outer loop: Achieved Rate */}
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  stroke={isTetTheme ? '#078D68' : '#10b981'}
                  strokeWidth="8.5"
                  fill="transparent"
                  strokeDasharray={2 * Math.PI * 40}
                  strokeDashoffset={2 * Math.PI * 40 * (1 - (totalParticipants > 0 ? totalAchieved / totalParticipants : 0))}
                  strokeLinecap="round"
                  className="transition-[stroke-dashoffset] duration-500 ease-out"
                />
                {/* Inner loop: No Photo Rate */}
                <circle
                  cx="50"
                  cy="50"
                  r="30"
                  stroke={isTetTheme ? '#C93636' : '#f43f5e'}
                  strokeWidth="6.5"
                  fill="transparent"
                  strokeDasharray={2 * Math.PI * 30}
                  strokeDashoffset={2 * Math.PI * 30 * (1 - (totalParticipants > 0 ? totalNoPhotos / totalParticipants : 0))}
                  strokeLinecap="round"
                  className="transition-[stroke-dashoffset] duration-500 ease-out opacity-90"
                />
              </svg>
              <div className="absolute flex flex-col items-center text-center px-1">
                <span className="text-2xl sm:text-3xl md:text-4xl font-bold text-emerald-700 font-tabular leading-none">
                  {formatPercent(totalParticipants > 0 ? (totalAchieved / totalParticipants) * 100 : 0)}
                </span>
                <span className="text-[11px] text-slate-600 font-semibold mt-1">
                  Đạt chuẩn
                </span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 mt-2 sm:mt-2.5 text-[11px] font-semibold">
              <div className="flex items-center gap-1.5 text-emerald-700">
                <span className={`w-2 h-2 rounded-full shrink-0 ${isTetTheme ? 'bg-[#078D68]' : 'bg-emerald-500'}`} />
                <span>Đạt chuẩn</span>
              </div>
              <div className="flex items-center gap-1.5 text-rose-600">
                <span className={`w-2 h-2 rounded-full shrink-0 ${isTetTheme ? 'bg-[#C93636]' : 'bg-rose-500'}`} />
                <span>Chưa ảnh</span>
              </div>
            </div>
          </div>

          {/* CỘT PHẢI: 3 chỉ số phẳng ngăn bằng đường kẻ mảnh */}
          <div className={`bg-white rounded-xl border grid grid-cols-3 divide-x h-full min-[420px]:flex min-[420px]:flex-col min-[420px]:divide-x-0 min-[420px]:divide-y min-[420px]:justify-between ${
            isTetTheme ? 'border-[#F0E3DB] divide-[#F0E3DB]' : 'border-slate-200 divide-slate-200'
          }`}>
            {/* 1. Tổng số xuất */}
            <div className="flex flex-col items-center justify-center px-1.5 py-3 text-center min-[420px]:flex-1 min-[420px]:items-stretch min-[420px]:px-3.5 min-[420px]:py-2.5 min-[420px]:text-left">
              <span className="text-[10px] sm:text-xs text-slate-600 font-medium leading-tight whitespace-nowrap min-[420px]:text-xs">
                Tổng số xuất
              </span>
              <div className="flex flex-col items-center mt-1 min-[420px]:flex-row min-[420px]:items-baseline min-[420px]:justify-between">
                <span className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 font-tabular leading-none">
                  {totalParticipants}
                </span>
                <span className="hidden min-[420px]:inline text-xs text-slate-500 font-medium">
                  suất
                </span>
              </div>
            </div>

            {/* 2. Đã đạt */}
            <div className="flex flex-col items-center justify-center px-1.5 py-3 text-center min-[420px]:flex-1 min-[420px]:items-stretch min-[420px]:px-3.5 min-[420px]:py-2.5 min-[420px]:text-left">
              <span className="text-[10px] sm:text-xs text-slate-600 font-medium leading-tight whitespace-nowrap min-[420px]:text-xs">
                Đã đạt
              </span>
              <div className="flex flex-col items-center mt-1 min-[420px]:flex-row min-[420px]:items-baseline min-[420px]:justify-between">
                <span className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-700 font-tabular leading-none">
                  {totalAchieved}
                </span>
                <span className="hidden min-[420px]:inline text-xs text-emerald-700 font-semibold font-tabular">
                  {formatPercent(totalParticipants > 0 ? (totalAchieved / totalParticipants) * 100 : 0)}
                </span>
              </div>
            </div>

            {/* 3. Chưa có ảnh */}
            <div className="flex flex-col items-center justify-center px-1.5 py-3 text-center min-[420px]:flex-1 min-[420px]:items-stretch min-[420px]:px-3.5 min-[420px]:py-2.5 min-[420px]:text-left">
              <span className="text-[10px] sm:text-xs text-slate-600 font-medium leading-tight whitespace-nowrap min-[420px]:text-xs">
                Chưa có ảnh
              </span>
              <div className="flex flex-col items-center mt-1 min-[420px]:flex-row min-[420px]:items-baseline min-[420px]:justify-between">
                <span className={`text-xl sm:text-2xl md:text-3xl font-bold font-tabular leading-none ${
                  totalNoPhotos > 0 ? 'text-rose-600' : 'text-slate-500'
                }`}>
                  {totalNoPhotos}
                </span>
                <span className={`hidden min-[420px]:inline text-xs font-semibold font-tabular ${
                  totalNoPhotos > 0 ? 'text-rose-600' : 'text-slate-500'
                }`}>
                  {formatPercent(totalParticipants > 0 ? (totalNoPhotos / totalParticipants) * 100 : 0)}
                </span>
              </div>
            </div>
          </div>

        </div>

        {/* Thống kê nhân viên tỷ lệ thấp nhất / thiếu ảnh khi chọn 'Tất cả' */}
        {!isEmployeeView && selectedEmployeeName === 'Tất cả' && (
          <>
            {/* Mobile: 1 khung chung chia 2 cột, tiêu đề căn giữa, tối đa 4 nhân viên mỗi cột */}
            <div className={`md:hidden mt-4 border-t pt-4 ${isTetTheme ? 'border-[#F0E3DB]' : 'border-slate-200'}`}>
              <div className={`bg-white rounded-xl border overflow-hidden grid grid-cols-2 divide-x ${
                isTetTheme ? 'border-[#D9B66F]/55 divide-[#F0E3DB]' : 'border-slate-200 divide-slate-200'
              }`}>
                {/* Cột trái: Tỷ Lệ Đạt Thấp */}
                <div className="min-w-0 flex flex-col">
                  <div className={`text-[11px] font-bold text-amber-800 px-1.5 min-[390px]:px-2 py-2 border-b text-center whitespace-nowrap ${
                    isTetTheme ? 'border-[#F0E3DB] bg-[#FFF3EC]/85' : 'border-slate-200 bg-slate-50'
                  }`}>
                    Tỷ Lệ Đạt Thấp
                  </div>
                  <div className={`divide-y flex-1 ${isTetTheme ? 'divide-[#F0E3DB]/70' : 'divide-slate-100'}`}>
                    {lowestCompletionEmployees.length === 0 ? (
                      <div className="text-slate-500 italic text-[11px] py-3 px-2 text-center">
                        Không có dữ liệu
                      </div>
                    ) : (
                      lowestCompletionEmployees.slice(0, 4).map((emp, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-1 px-1.5 min-[390px]:px-2 py-2 text-[10px] min-[390px]:text-[11px] leading-tight text-slate-700"
                        >
                          <span className="font-semibold text-slate-800 truncate min-w-0">
                            {i + 1}. {emp.name}
                          </span>
                          <span className="shrink-0 text-amber-700 font-bold font-tabular whitespace-nowrap">
                            {emp.totalDat}({formatPercent(emp.overallRate, 0)})
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Cột phải: Thiếu Ảnh Nhiều Nhất */}
                <div className="min-w-0 flex flex-col">
                  <div className={`text-[11px] font-bold text-rose-700 px-1.5 min-[390px]:px-2 py-2 border-b text-center whitespace-nowrap ${
                    isTetTheme ? 'border-[#F0E3DB] bg-[#FFF3EC]/85' : 'border-slate-200 bg-slate-50'
                  }`}>
                    Thiếu Ảnh Nhiều Nhất
                  </div>
                  <div className={`divide-y flex-1 ${isTetTheme ? 'divide-[#F0E3DB]/70' : 'divide-slate-100'}`}>
                    {highestNoPhotoEmployees.length === 0 ? (
                      <div className="text-slate-500 italic text-[11px] py-3 px-2 text-center">
                        Không có dữ liệu
                      </div>
                    ) : (
                      highestNoPhotoEmployees.slice(0, 4).map((emp, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-1 px-1.5 min-[390px]:px-2 py-2 text-[10px] min-[390px]:text-[11px] leading-tight text-slate-700"
                        >
                          <span className="font-semibold text-slate-800 truncate min-w-0">
                            {i + 1}. {emp.name}
                          </span>
                          <span className="shrink-0 text-rose-600 font-bold font-tabular whitespace-nowrap">
                            {emp.totalKhongBoAnh}({formatPercent(emp.noPhotoRate, 0)})
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Desktop: giữ nguyên bố cục 2 card */}
            <div className={`hidden md:grid md:grid-cols-2 gap-4 mt-4 border-t pt-4 ${isTetTheme ? 'border-[#F0E3DB]' : 'border-slate-200'}`}>
              {/* Top 5 Lowest Completion */}
              <div className={`bg-white rounded-xl border overflow-hidden ${
                isTetTheme ? 'border-[#D9B66F]/50' : 'border-slate-200'
              }`}>
                <div className={`text-xs font-semibold text-amber-800 px-3.5 py-2.5 border-b ${
                  isTetTheme ? 'border-[#F0E3DB] bg-[#FFF3EC]/80' : 'border-slate-200 bg-slate-50'
                }`}>
                  Nhân viên tỷ lệ đạt thấp nhất
                </div>
                <div className="divide-y divide-slate-100">
                  {lowestCompletionEmployees.length === 0 ? (
                    <div className="text-slate-500 italic text-xs py-3 text-center">
                      Không có dữ liệu hiệu suất
                    </div>
                  ) : (
                    lowestCompletionEmployees.map((emp, i) => (
                      <div key={i} className="flex justify-between items-center text-xs text-slate-700 px-3.5 py-2.5">
                        <span className="font-semibold text-slate-800 truncate max-w-[170px]">{i+1}. {emp.name}</span>
                        <span className="text-amber-700 font-bold text-xs font-tabular">
                          {formatPercent(emp.overallRate)} <span className="text-slate-500 font-normal">({emp.totalDat}/{emp.totalThamGia})</span>
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Top 5 Highest No-Photos */}
              <div className={`bg-white rounded-xl border overflow-hidden ${
                isTetTheme ? 'border-[#D9B66F]/50' : 'border-slate-200'
              }`}>
                <div className={`text-xs font-semibold text-rose-700 px-3.5 py-2.5 border-b ${
                  isTetTheme ? 'border-[#F0E3DB] bg-[#FFF3EC]/80' : 'border-slate-200 bg-slate-50'
                }`}>
                  Nhân viên thiếu bộ ảnh nhiều nhất
                </div>
                <div className="divide-y divide-slate-100">
                  {highestNoPhotoEmployees.length === 0 ? (
                    <div className="text-slate-500 italic text-xs py-3 text-center">
                      Không có khách hàng thiếu ảnh
                    </div>
                  ) : (
                    highestNoPhotoEmployees.map((emp, i) => (
                      <div key={i} className="flex justify-between items-center text-xs text-slate-700 px-3.5 py-2.5">
                        <span className="font-semibold text-slate-800 truncate max-w-[170px]">{i+1}. {emp.name}</span>
                        <span className="text-rose-600 font-bold text-xs font-tabular">
                          {formatPercent(emp.noPhotoRate)} <span className="text-slate-500 font-normal">({emp.totalKhongBoAnh}/{emp.totalThamGia})</span>
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* TIÊU ĐỀ KHỐI CÁC CHƯƠNG TRÌNH TRƯNG BÀY */}
      <div className="flex items-center justify-between pt-2 pb-1">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base md:text-lg font-bold text-slate-900">
            Các chương trình trưng bày ({programSummaries.length})
          </h3>
        </div>
      </div>

      {/* CTTB Program list */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {programSummaries.map((item) => {
          const sortedLevels = Object.entries(item.levelCounts || {}).sort((a, b) => {
            const getNum = (s: string) => {
              const m = s.match(/\d+(\.\d+)?/);
              return m ? parseFloat(m[0]) : 9999;
            };
            return getNum(a[0]) - getNum(b[0]);
          });

          return (
            <div 
              key={item.programName}
              className={`relative overflow-hidden bg-white rounded-xl p-4 sm:p-5 border transition-colors flex flex-col justify-between gap-4 ${
                isTetTheme
                  ? 'border-[#D9B66F]/50 hover:border-[#078D68]/50 shadow-[0_2px_8px_rgba(217,182,111,0.06)]'
                  : 'border-slate-200 hover:border-emerald-300'
              }`}
            >
              <TetCardAccent />
              {/* Header */}
              <div className={`pb-2.5 border-b relative z-10 ${isTetTheme ? 'border-[#F0E3DB]' : 'border-slate-200'}`}>
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm sm:text-base md:text-lg font-bold text-slate-900 truncate min-w-0">
                    {item.programName}
                  </h4>

                  <button
                    type="button"
                    onClick={() => setSelectedDetailProgram(item.programName)}
                    className={`min-h-[44px] sm:min-h-[32px] px-2.5 border text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                      isTetTheme
                        ? 'bg-[#FFF3EC] hover:bg-[#FCE6DA] border-[#D9B66F]/60 text-[#078D68]'
                        : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800'
                    }`}
                    title={`Xem chi tiết toàn bộ nhân viên CT ${item.programName}`}
                  >
                    <Eye className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Chi tiết</span>
                  </button>
                </div>

                {/* Level badges inline */}
                <div className="h-5 sm:h-6 mt-1.5 flex items-center gap-2.5 overflow-x-auto no-scrollbar whitespace-nowrap text-xs text-slate-600">
                  {sortedLevels.length > 0 ? (
                    sortedLevels.map(([lvlName, lvlCount]) => (
                      <span key={lvlName} className="inline-flex items-center gap-1 font-medium shrink-0">
                        <span className="text-slate-500">{lvlName}:</span>
                        <span className="font-bold text-emerald-800 font-tabular">{lvlCount}</span>
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-slate-400 font-medium shrink-0">Theo dõi chung</span>
                  )}
                </div>
              </div>

              {/* 3 Metric Strip divided by hairlines */}
              <div className={`rounded-xl grid grid-cols-3 divide-x items-stretch border ${
                isTetTheme ? 'border-[#F0E3DB] divide-[#F0E3DB] bg-[#FFF9F4]/45' : 'border-slate-200 divide-slate-200 bg-white'
              }`}>
                {/* Metric 1: Đã đạt */}
                <div className="p-2.5 sm:p-3 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] sm:text-xs font-medium text-slate-600 truncate max-w-full">
                    Đã đạt
                  </span>
                  <div className="flex items-center justify-center gap-1 text-base sm:text-lg md:text-xl font-bold font-tabular leading-tight mt-1.5">
                    <span className="text-slate-900">{item.khDat}</span>
                    <span className="text-slate-400 font-medium">/</span>
                    <span className="text-slate-600 font-semibold">{item.khThamGia}</span>
                  </div>
                </div>

                {/* Metric 2: Tỷ lệ đạt */}
                <div className="p-2.5 sm:p-3 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] sm:text-xs font-medium text-slate-600 truncate max-w-full">
                    Hoàn Thành
                  </span>
                  <div className={`text-base sm:text-lg md:text-xl font-bold font-tabular leading-tight mt-1.5 ${
                    item.rate >= 100
                      ? 'text-emerald-700'
                      : item.rate >= 80
                      ? 'text-teal-700'
                      : 'text-amber-700'
                  }`}>
                    {formatPercent(item.rate)}
                  </div>
                  <span className={`text-[10.5px] font-medium truncate max-w-full mt-0.5 ${
                    item.rate >= 100 ? 'text-emerald-700' : item.rate >= 80 ? 'text-teal-700' : 'text-amber-700'
                  }`}>
                    {item.rate >= 100 ? 'Đạt mục tiêu' : item.rate >= 80 ? 'Tiến độ tốt' : 'Cần thúc đẩy'}
                  </span>
                </div>

                {/* Metric 3: Chưa có ảnh */}
                <div className="p-2.5 sm:p-3 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] sm:text-xs font-medium text-slate-600 truncate max-w-full">
                    Chưa có ảnh
                  </span>
                  <div className="flex items-center justify-center gap-1 text-base sm:text-lg md:text-xl font-bold font-tabular leading-tight mt-1.5">
                    <span className={item.khKhongBoAnh > 0 ? 'text-rose-600' : 'text-slate-500'}>
                      {item.khKhongBoAnh}
                    </span>
                    <span className="text-slate-400 font-medium">/</span>
                    <span className="text-slate-600 font-semibold">{item.khThamGia}</span>
                  </div>
                  <span className={`text-[10.5px] font-medium truncate max-w-full mt-0.5 ${
                    item.khKhongBoAnh > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}>
                    {item.khKhongBoAnh > 0 ? `${formatPercent((item.khKhongBoAnh / item.khThamGia) * 100)} chưa chụp` : 'Đã đủ ảnh'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* manager details drill-down Modal window popup: Portal + AnimatePresence matching TargetAnalysis */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {selectedDetailProgram && (
            <div key="cttb-detail-portal" className="fixed inset-0 z-[999999] bg-slate-900/70 backdrop-blur-xs flex flex-col p-0 md:p-1.5 overflow-hidden">
              {/* Modal Box: Full-screen presentation mode with pure white background */}
              <motion.div 
                ref={detailModalCaptureRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={`Tiến độ CTTB: ${selectedDetailProgram}`}
                initial={{ scale: 0.98, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.98, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="w-full h-full max-w-full bg-white rounded-none md:rounded-xl shadow-2xl border-0 md:border md:border-slate-300 flex flex-col overflow-hidden font-sans outline-none"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Clean Presentation Header: Pure white background, high contrast */}
                <div className="px-3 md:px-6 py-2.5 md:py-3.5 bg-white border-b border-slate-200 md:border-b-2 text-slate-900 flex items-center justify-between gap-2.5 md:gap-3 shrink-0 shadow-xs">
                  <div className="flex items-center gap-2.5 md:gap-4 min-w-0 flex-1 md:flex-initial">
                    <div className="w-9 h-9 md:w-11 md:h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                      <Store className="w-5 h-5 md:w-6 md:h-6 text-white" />
                    </div>
                    <div className="min-w-0 flex items-center gap-2 md:gap-3 flex-wrap">
                      <span className="hidden sm:inline-block px-2.5 py-1 rounded bg-slate-100 text-slate-700 text-xs md:text-sm font-black uppercase tracking-wider border border-slate-300">
                        Họp & Trình Chiếu
                      </span>
                      <div className="flex items-baseline gap-2 min-w-0">
                        <h4 className="hidden md:block text-slate-900 text-xl lg:text-2xl font-black tracking-tight uppercase shrink-0">
                          Tiến Độ CTTB:
                        </h4>
                        <span className="text-slate-900 md:text-emerald-700 font-black text-base md:text-xl lg:text-2xl truncate">
                          {selectedDetailProgram}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={toggleDetailFullscreen}
                      className="min-h-[38px] min-w-[38px] px-2.5 md:px-3.5 py-1.5 md:py-2 bg-slate-50 md:bg-slate-100 hover:bg-slate-200 text-slate-700 md:text-slate-800 rounded-xl md:rounded-lg text-xs md:text-sm font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95 border border-slate-200 md:border-slate-300 shrink-0"
                      title="Toàn màn hình (F11 Trình chiếu)"
                      aria-label={isDetailFullscreen ? 'Thu nhỏ màn hình' : 'Mở toàn màn hình'}
                    >
                      {isDetailFullscreen ? <Minimize2 className="w-4 h-4 text-slate-700" /> : <Maximize2 className="w-4 h-4 text-slate-700" />}
                      <span className="hidden md:inline">{isDetailFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={sharingCttbDetail}
                      onClick={handleShareZaloCttbDetail}
                      className="min-h-[38px] min-w-[38px] w-[38px] h-[38px] bg-white hover:bg-blue-50 border border-slate-200 md:border-slate-300 hover:border-blue-300 rounded-xl md:rounded-lg flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-2xs disabled:opacity-50 shrink-0"
                      title={`Gửi tiến độ ${selectedDetailProgram} qua Zalo`}
                      aria-label={`Gửi tiến độ ${selectedDetailProgram} qua Zalo`}
                    >
                      {sharingCttbDetail ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-[#0068FF] shrink-0" />
                      ) : (
                        <ZaloIcon className="w-5 h-5 shrink-0" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedDetailProgram(null)}
                      className="min-h-[38px] min-w-[38px] px-2.5 md:px-3.5 py-1.5 md:py-2 bg-slate-50 md:bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-700 rounded-xl md:rounded-lg text-xs md:text-sm font-black transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0 border border-slate-200 md:border-slate-300"
                      title="Đóng cửa sổ (ESC)"
                      aria-label="Đóng cửa sổ"
                    >
                      <X className="w-4 h-4 md:w-5 md:h-5" />
                      <span className="hidden lg:inline text-xs text-slate-400 font-mono">ESC</span>
                    </button>
                  </div>
                </div>

                {/* Meeting KPI Summary Banner */}
                {(() => {
                  const programRows = getProgramDetails();
                  const sumThamGia = programRows.reduce((acc, r) => acc + r.khThamGia, 0);
                  const sumDat = programRows.reduce((acc, r) => acc + r.khDat, 0);
                  const sumChuaDat = Math.max(0, sumThamGia - sumDat);
                  const sumZero = programRows.reduce((acc, r) => acc + r.khKhongBoAnh, 0);
                  const avgRate = sumThamGia > 0 ? (sumDat / sumThamGia) * 100 : 0;
                  const clampedProgress = Math.min(100, Math.max(0, avgRate));

                  return (
                    <>
                      {/* Mobile & Compact Tablet: Balanced 1 + 4 KPI Summary Card */}
                      <div className="lg:hidden mx-3 mt-2.5 mb-2 rounded-2xl bg-slate-50 border border-slate-200/90 overflow-hidden shrink-0">
                        <div className="px-3.5 py-2.5">
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-xs font-semibold text-slate-700">Tiến độ hoàn thành</span>
                            <span className={`text-sm font-black tabular-nums ${avgRate >= 100 ? 'text-emerald-700' : avgRate >= 80 ? 'text-emerald-600' : 'text-rose-600'}`}>
                              {avgRate.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${avgRate >= 80 ? 'bg-emerald-600' : avgRate >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`}
                              style={{ width: `${clampedProgress}%` }}
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-4 divide-x divide-slate-200/90 border-t border-slate-200/90 py-2 text-center bg-slate-50/70">
                          <div className="px-1 flex flex-col items-center justify-center">
                            <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">Đăng ký</span>
                            <span className="text-sm font-black tabular-nums text-slate-900 mt-0.5">
                              {sumThamGia.toLocaleString('vi-VN')}
                            </span>
                          </div>
                          <div className="px-1 flex flex-col items-center justify-center">
                            <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">Đã đạt</span>
                            <span className="text-sm font-black tabular-nums text-emerald-700 mt-0.5">
                              {sumDat.toLocaleString('vi-VN')}
                            </span>
                          </div>
                          <div className="px-1 flex flex-col items-center justify-center">
                            <span className="text-[11px] font-semibold text-amber-700 whitespace-nowrap">Chưa đạt</span>
                            <span className="text-sm font-black tabular-nums text-amber-600 mt-0.5">
                              {sumChuaDat.toLocaleString('vi-VN')}
                            </span>
                          </div>
                          <div className="px-1 flex flex-col items-center justify-center">
                            <span className="text-[11px] font-semibold text-rose-600 whitespace-nowrap">0 Bộ ảnh</span>
                            <span className={`text-sm font-black tabular-nums mt-0.5 ${sumZero > 0 ? 'text-rose-600' : 'text-slate-700'}`}>
                              {sumZero.toLocaleString('vi-VN')}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Desktop / Presentation Banner */}
                      <div className="hidden lg:grid lg:grid-cols-5 divide-x divide-slate-200 bg-white border-b-2 border-slate-200 py-4 px-8 text-center shrink-0">
                        <div className="flex items-center justify-center gap-3 py-1">
                          <span className="text-base text-slate-600 font-extrabold uppercase tracking-wide">Tổng Đăng Ký:</span>
                          <span className="text-3xl font-arial font-black text-slate-900 tabular-nums">
                            {sumThamGia}
                          </span>
                        </div>
                        <div className="flex items-center justify-center gap-3 py-1">
                          <span className="text-base text-slate-600 font-extrabold uppercase tracking-wide">Đã Đạt:</span>
                          <span className="text-3xl font-arial font-black text-emerald-700 tabular-nums">
                            {sumDat}
                          </span>
                        </div>
                        <div className="flex items-center justify-center gap-3 py-1">
                          <span className="text-base text-slate-600 font-extrabold uppercase tracking-wide">Hoàn Thành</span>
                          <span className={`text-3xl font-arial font-black tabular-nums ${avgRate >= 100 ? 'text-emerald-700' : avgRate >= 80 ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {avgRate.toFixed(1)}%
                          </span>
                        </div>
                        <div className="flex items-center justify-center gap-3 py-1">
                          <span className="text-base text-slate-600 font-extrabold uppercase tracking-wide">Chưa Đạt:</span>
                          <span className="text-3xl font-arial font-black text-amber-700 tabular-nums">
                            {sumChuaDat}
                          </span>
                        </div>
                        <div className="flex items-center justify-center gap-3 py-1">
                          <span className="text-base text-slate-600 font-extrabold uppercase tracking-wide">0 Bộ Ảnh:</span>
                          <span className={`text-3xl font-arial font-black tabular-nums ${sumZero > 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                            {sumZero}
                          </span>
                        </div>
                      </div>
                    </>
                  );
                })()}

                {/* Big Presentation Data Table Container */}
                <div className="flex-1 min-h-0 flex flex-col px-3 pb-3 md:p-3 overflow-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-white">
                  {/* Desktop / Big Screen Table View - Tall Rows, Huge Crisp Text & Numbers, Pure White Background */}
                  <div className="hidden md:flex flex-col flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-lg border-2 border-slate-300 shadow-sm bg-white">
                    <table className="app-data-table w-full text-center border-collapse table-fixed border border-slate-300 bg-white">
                      <colgroup>
                        <col className="w-[30%]" />
                        <col className="w-[14%]" />
                        <col className="w-[14%]" />
                        <col className="w-[14%]" />
                        <col className="w-[14%]" />
                        <col className="w-[14%]" />
                      </colgroup>
                      <thead className="sticky top-0 z-20 bg-slate-50">
                        <tr className="border-b border-slate-200 text-sm md:text-lg lg:text-xl font-bold select-none bg-slate-50 text-slate-700">
                          <th 
                            onClick={() => handleSort('name')}
                            className="py-3 px-3 cursor-pointer hover:bg-slate-100 transition-colors text-center border border-slate-200 bg-slate-50"
                          >
                            <div className="flex items-center justify-center gap-1.5">
                              Nhân Viên <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
                            </div>
                          </th>
                          <th 
                            onClick={() => handleSort('khThamGia')}
                            className="py-3 px-2.5 text-center cursor-pointer hover:bg-slate-100 transition-colors border border-slate-200 bg-slate-50"
                          >
                            <div className="flex items-center justify-center gap-1">
                              Đăng Ký <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            </div>
                          </th>
                          <th 
                            onClick={() => handleSort('khDat')}
                            className="py-3 px-2.5 text-center cursor-pointer hover:bg-slate-100 transition-colors border border-slate-200 bg-slate-50"
                          >
                            <div className="flex items-center justify-center gap-1">
                              Đã Đạt <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            </div>
                          </th>
                          <th 
                            onClick={() => handleSort('rate')}
                            className="py-3 px-2.5 text-center cursor-pointer hover:bg-slate-100 transition-colors border border-slate-200 bg-slate-50"
                          >
                            <div className="flex items-center justify-center gap-1">
                              Tỷ Lệ % <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            </div>
                          </th>
                          <th 
                            onClick={() => handleSort('chuaDat')}
                            className="py-3 px-2.5 text-center cursor-pointer hover:bg-slate-100 transition-colors border border-slate-200 bg-slate-50"
                          >
                            <div className="flex items-center justify-center gap-1">
                              Chưa Đạt <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            </div>
                          </th>
                          <th 
                            onClick={() => handleSort('zeroPhoto')}
                            className="py-3 px-2.5 text-center cursor-pointer hover:bg-slate-100 transition-colors border border-slate-200 bg-slate-50"
                          >
                            <div className="flex items-center justify-center gap-1">
                              0 Bộ Ảnh <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            </div>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {getProgramDetails().length > 0 ? (
                          getProgramDetails().map((row, idx) => {
                            const isCurrentActive = selectedEmployeeName && selectedEmployeeName !== 'Tất cả' && (row.employeeName.toLowerCase().trim() === selectedEmployeeName.toLowerCase().trim() || cleanEmployeeName(row.employeeName).toLowerCase() === cleanEmployeeName(selectedEmployeeName).toLowerCase());
                            const soChuaDat = Math.max(0, row.khThamGia - row.khDat);
                            return (
                              <tr 
                                key={row.employeeName || idx} 
                                className={`transition-colors h-14 md:h-16 lg:h-18 bg-white hover:bg-slate-50 ${
                                  isCurrentActive ? 'bg-blue-50/70 font-black' : ''
                                }`}
                              >
                                <td className="py-2.5 px-3 font-semibold border border-slate-200 text-left bg-white">
                                  <div className="flex items-center justify-start gap-2.5 min-w-0">
                                    <span className="text-slate-400 font-mono text-xs md:text-sm lg:text-base w-6 text-right shrink-0">
                                      {(idx + 1).toString().padStart(2, '0')}
                                    </span>
                                    <span className="text-slate-900 font-black text-xs md:text-base lg:text-lg whitespace-nowrap">
                                      {row.employeeName}
                                    </span>
                                    {isCurrentActive && (
                                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-bold shrink-0">
                                        Active
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-2 text-center font-arial text-xs md:text-base lg:text-lg font-black text-slate-900 border border-slate-200 bg-white">
                                  {row.khThamGia}
                                </td>
                                <td className="py-2.5 px-2 text-center font-arial text-xs md:text-base lg:text-lg font-black text-emerald-700 border border-slate-200 bg-white">
                                  {row.khDat}
                                </td>
                                <td className="py-2.5 px-2 text-center border border-slate-200 bg-white">
                                  <span className={`font-arial text-xs md:text-base lg:text-lg font-black ${
                                    row.rate >= 100
                                      ? 'text-emerald-700'
                                      : row.rate >= 80
                                      ? 'text-emerald-600'
                                      : 'text-rose-600'
                                  }`}>
                                    {formatPercent(row.rate)}
                                  </span>
                                </td>
                                <td className="py-2.5 px-2 text-center font-arial text-xs md:text-base lg:text-lg font-black text-amber-700 border border-slate-200 bg-white">
                                  {soChuaDat}
                                </td>
                                <td className="py-2.5 px-2 text-center font-arial text-xs md:text-base lg:text-lg font-black border border-slate-200 bg-white">
                                  <span className={`${row.khKhongBoAnh > 0 ? 'text-rose-600' : 'text-slate-500'}`}>
                                    {row.khKhongBoAnh}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={6} className="py-16 text-center text-slate-500 text-base border border-slate-200 bg-white">
                              <Info className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                              <span className="text-slate-500 font-medium text-base">Không tìm thấy dữ liệu nhân viên trùng khớp.</span>
                            </td>
                          </tr>
                        )}
                      </tbody>
                      {getProgramDetails().length > 0 && (() => {
                        const rows = getProgramDetails();
                        const sumThamGia = rows.reduce((acc, r) => acc + r.khThamGia, 0);
                        const sumDat = rows.reduce((acc, r) => acc + r.khDat, 0);
                        const sumChuaDat = Math.max(0, sumThamGia - sumDat);
                        const sumZero = rows.reduce((acc, r) => acc + r.khKhongBoAnh, 0);
                        const avgRate = sumThamGia > 0 ? (sumDat / sumThamGia) * 100 : 0;
                        return (
                          <tfoot className="sticky bottom-0 z-20 bg-slate-100 font-bold border-t-2 border-slate-300">
                            <tr className="text-slate-900 bg-slate-100 text-sm md:text-lg lg:text-xl font-bold">
                              <td className="py-3 px-3 text-center border border-slate-200 font-bold bg-slate-100 text-slate-900">
                                Tổng
                              </td>
                              <td className="py-3 px-2.5 text-center border border-slate-200 font-tabular font-bold text-slate-900 bg-slate-100">
                                {sumThamGia}
                              </td>
                              <td className="py-3 px-2.5 text-center border border-slate-200 font-tabular font-bold text-emerald-700 bg-slate-100">
                                {sumDat}
                              </td>
                              <td className="py-3 px-2.5 text-center border border-slate-200 font-tabular font-bold text-emerald-700 bg-slate-100">
                                {formatPercent(avgRate)}
                              </td>
                              <td className="py-3 px-2.5 text-center border border-slate-200 font-tabular font-bold text-amber-700 bg-slate-100">
                                {sumChuaDat}
                              </td>
                              <td className="py-3 px-2.5 text-center border border-slate-200 font-tabular font-bold text-slate-900 bg-slate-100">
                                <span className={`${sumZero > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                                  {sumZero}
                                </span>
                              </td>
                            </tr>
                          </tfoot>
                        );
                      })()}
                    </table>
                  </div>

                  {/* Mobile Table View: Balanced Columns, Wrap-Safe Names & Total Row */}
                  <div className="block md:hidden flex-1 min-h-0 flex flex-col">
                    <div className="max-h-full overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-white rounded-xl border border-slate-200 shadow-2xs">
                      <table className="app-data-table w-full text-center border-collapse table-fixed text-xs bg-white">
                        <thead className="sticky top-0 z-10 bg-slate-50">
                          <tr className="border-b border-slate-200 text-[11px] font-bold bg-slate-50 text-slate-700">
                            <th 
                              onClick={() => handleSort('name')}
                              className="py-2.5 pl-2.5 pr-1 text-left border-r border-slate-200 bg-slate-50 w-[35%]"
                            >
                              Nhân viên
                            </th>
                            <th 
                              onClick={() => handleSort('khThamGia')}
                              className="py-2.5 px-0.5 text-center border-r border-slate-200 bg-slate-50 w-[13%]"
                            >
                              ĐK
                            </th>
                            <th 
                              onClick={() => handleSort('khDat')}
                              className="py-2.5 px-0.5 text-center border-r border-slate-200 bg-slate-50 w-[13%]"
                            >
                              Đạt
                            </th>
                            <th 
                              onClick={() => handleSort('rate')}
                              className="py-2.5 px-0.5 text-center border-r border-slate-200 bg-slate-50 w-[13%]"
                            >
                              Tỷ lệ
                            </th>
                            <th 
                              onClick={() => handleSort('chuaDat')}
                              className="py-2.5 px-0.5 text-center border-r border-slate-200 bg-slate-50 w-[13%]"
                            >
                              Chưa
                            </th>
                            <th 
                              onClick={() => handleSort('zeroPhoto')}
                              className="py-2.5 px-0.5 text-center bg-slate-50 w-[13%]"
                            >
                              0 ảnh
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-[11.5px] text-slate-800 bg-white">
                          {getProgramDetails().length > 0 ? (
                            getProgramDetails().map((row) => {
                              const isCurrentActive = selectedEmployeeName && selectedEmployeeName !== 'Tất cả' && (row.employeeName.toLowerCase().trim() === selectedEmployeeName.toLowerCase().trim() || cleanEmployeeName(row.employeeName).toLowerCase() === cleanEmployeeName(selectedEmployeeName).toLowerCase());
                              const soChuaDat = Math.max(0, row.khThamGia - row.khDat);
                              return (
                                <tr 
                                  key={row.employeeName} 
                                  className={`hover:bg-slate-50 transition-colors bg-white ${
                                    isCurrentActive ? 'bg-blue-50/70 font-black' : ''
                                  }`}
                                >
                                  <td className="py-2.5 pl-2.5 pr-1.5 font-semibold border-r border-slate-200 text-left bg-white">
                                    <div className="text-slate-900 font-bold text-[11.5px] leading-snug break-words">
                                      {row.employeeName}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-0.5 text-center font-arial tabular-nums text-[11.5px] font-bold text-slate-900 border-r border-slate-200 bg-white">
                                    {row.khThamGia}
                                  </td>
                                  <td className="py-2.5 px-0.5 text-center font-arial tabular-nums text-[11.5px] font-bold text-emerald-700 border-r border-slate-200 bg-white">
                                    {row.khDat}
                                  </td>
                                  <td className="py-2.5 px-0.5 text-center font-arial tabular-nums border-r border-slate-200 bg-white">
                                    <span className={`text-[11.5px] font-black ${
                                      row.rate >= 100
                                        ? 'text-emerald-700'
                                        : row.rate >= 80
                                        ? 'text-emerald-600'
                                        : 'text-rose-600'
                                    }`}>
                                      {formatPercent(row.rate)}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-0.5 text-center font-arial tabular-nums text-[11.5px] font-bold text-amber-600 border-r border-slate-200 bg-white">
                                    {soChuaDat}
                                  </td>
                                  <td className="py-2.5 px-0.5 text-center font-arial tabular-nums text-[11.5px] font-bold bg-white">
                                    <span className={`${row.khKhongBoAnh > 0 ? 'text-rose-600 font-black' : 'text-slate-500'}`}>
                                      {row.khKhongBoAnh}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr>
                              <td colSpan={6} className="py-8 text-center text-slate-500 text-xs bg-white">
                                <span className="text-slate-400">Không tìm thấy dữ liệu nhân viên.</span>
                              </td>
                            </tr>
                          )}
                        </tbody>
                        {getProgramDetails().length > 0 && (() => {
                          const rows = getProgramDetails();
                          const sumThamGia = rows.reduce((acc, r) => acc + r.khThamGia, 0);
                          const sumDat = rows.reduce((acc, r) => acc + r.khDat, 0);
                          const sumChuaDat = Math.max(0, sumThamGia - sumDat);
                          const sumZero = rows.reduce((acc, r) => acc + r.khKhongBoAnh, 0);
                          const avgRate = sumThamGia > 0 ? (sumDat / sumThamGia) * 100 : 0;
                          return (
                            <tfoot className="sticky bottom-0 z-10 bg-slate-100 border-t-2 border-slate-200 font-bold">
                              <tr className="text-slate-900 bg-slate-100 text-[11.5px] font-black">
                                <td className="py-2.5 pl-2.5 pr-1 text-left border-r border-slate-200 bg-slate-100 text-slate-900">
                                  Tổng cộng
                                </td>
                                <td className="py-2.5 px-0.5 text-center font-arial tabular-nums border-r border-slate-200 bg-slate-100 text-slate-900">
                                  {sumThamGia.toLocaleString('vi-VN')}
                                </td>
                                <td className="py-2.5 px-0.5 text-center font-arial tabular-nums border-r border-slate-200 bg-slate-100 text-emerald-700">
                                  {sumDat.toLocaleString('vi-VN')}
                                </td>
                                <td className="py-2.5 px-0.5 text-center font-arial tabular-nums border-r border-slate-200 bg-slate-100 text-emerald-700">
                                  {formatPercent(avgRate)}
                                </td>
                                <td className="py-2.5 px-0.5 text-center font-arial tabular-nums border-r border-slate-200 bg-slate-100 text-amber-700">
                                  {sumChuaDat.toLocaleString('vi-VN')}
                                </td>
                                <td className="py-2.5 px-0.5 text-center font-arial tabular-nums bg-slate-100">
                                  <span className={`${sumZero > 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                                    {sumZero.toLocaleString('vi-VN')}
                                  </span>
                                </td>
                              </tr>
                            </tfoot>
                          );
                        })()}
                      </table>
                    </div>
                  </div>
                </div>

                {/* Presentation Footer (Desktop / Projector only) */}
                <div className="hidden sm:flex py-2.5 px-4 md:px-5 bg-white border-t border-slate-200 text-xs text-slate-500 font-medium shrink-0 items-center justify-between">
                  <span className="text-xs text-slate-500">Nhấn phím <strong>ESC</strong> hoặc nút Đóng để thoát chế độ xem</span>
                  <span className="text-xs text-slate-600 font-mono">Tỉ lệ hiển thị tối ưu cho máy chiếu &amp; TV</span>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {typeof document !== 'undefined' && cttbZaloModalState?.isOpen && createPortal(
        <ZaloShareImageModal
          isOpen={cttbZaloModalState.isOpen}
          onClose={() => setCttbZaloModalState(null)}
          title={cttbZaloModalState.title}
          subTitle={cttbZaloModalState.subTitle}
          dataUrl={cttbZaloModalState.dataUrl}
          blob={cttbZaloModalState.blob}
          fileName={cttbZaloModalState.fileName}
          copied={cttbZaloModalState.copied}
          zIndexClass="z-[1000000]"
        />,
        document.body
      )}

    </div>
  );
}
