import React, { useMemo, useState, useEffect } from 'react';
import { ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ReferenceLine, LabelList } from 'recharts';
import {
  CheckCircle2,
  AlertTriangle,
  Store,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Trophy,
  Calendar,
  Clock
} from 'lucide-react';
import { EmployeeTargetRow, SoBanRaw, SheetDataState, TuNhienRecord, CompetitionProgramConfig, ThiDuaBlock } from '../types';
import KPICards from './KPICards';
import { formatPercent } from '../utils/formatters';
import {
  sortAndFormatEmployeeNames,
  cleanEmployeeName,
  fetchRawThiDuaRows,
  fetchThiDuaSheetData,
  parseThiDuaBlocks,
  generateMockThiDuaData,
  matchCttbProgram,
} from '../utils/sheetParser';
import { matchProgramName, mockCttbEmployeeDetails, DEFAULT_TU_NHIEN_RECORDS, normalizeNameCompare, getProgramCategory } from './CttbProgress';
import {
  subscribeCompetitionPrograms,
  getLocalCompetitionProgramsSnapshot,
} from '../utils/competitionService';
import { buildProgramSpecs, computeThiDuaEmployeeSummary } from '../utils/thiDuaSummary';
import { getCycleMetrics } from '../utils/cycleHelper';
import WebHomeDashboard from './WebHomeDashboard';
import { useAppTheme } from '../theme/themeConfig';
import { TetCardAccent, TetImageHeader } from './TetThemeAssets';


const FMCG_SECTORS = ['CLF', 'VFM', 'MCC', 'NDFC', 'HPC', 'VP', '584NT', 'VNT', 'DHF'];

const cleanStr = (s: string | null | undefined): string => {
  if (!s) return '';
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '')
    .trim();
};

const cleanNameCompare = (aStr: string, bStr: string) => {
  const clean = (s: string) => s.toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, '');
  return clean(aStr) === clean(bStr);
};

const getRowKeyValue = (row: any, keys: string[]): string => {
  if (!row) return '';
  for (const k of keys) {
    const directVal = row[k];
    if (directVal !== undefined && directVal !== null && directVal !== '') {
      return String(directVal).trim();
    }
  }
  const rowKeys = Object.keys(row);
  for (const k of keys) {
    const cleanK = cleanStr(k);
    const foundKey = rowKeys.find(rk => cleanStr(rk) === cleanK || cleanStr(rk).includes(cleanK));
    if (foundKey && row[foundKey] !== undefined && row[foundKey] !== null && row[foundKey] !== '') {
      return String(row[foundKey]).trim();
    }
  }
  return '';
};

const parseValueFromString = (val: any): number => {
  if (val === null || val === undefined) return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const str = String(val).trim();
  if (!str) return 0;
  let normalized = str.replace(/\s+/g, '');
  if (normalized.includes('.') && normalized.includes(',')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }
  const parsed = parseFloat(normalized);
  return isNaN(parsed) ? 0 : parsed;
};

const resolveSectorKeys = (
  rawRow: any,
  sector: string,
  isTransactionRow = false
): { targetKey: string | null; actualKey: string | null } => {
  if (!rawRow) return { targetKey: null, actualKey: null };
  const keys = Object.keys(rawRow);
  const sectorLower = cleanStr(sector);

  const matchKeys = keys.filter(k => {
    const kNorm = cleanStr(k);
    return kNorm.includes(sectorLower);
  });

  if (matchKeys.length === 0) {
    return { targetKey: null, actualKey: null };
  }

  const targetKeywords = ['target', 'chi tieu', 'ct', 'muc tieu', 'ke hoach', 'kế hoạch', 'kehoach'];
  const actualKeywords = ['actual', 'thuc hien', 'thực hiện', 'thuc dat', 'thực đạt', 'thuc te', 'thực tế', 'doanh so', 'doanh số', 'so ban', 'số bán', 'ban ra', 'bán ra', 'dat', 'đạt'];

  const scored = matchKeys.map(k => {
    const kNorm = cleanStr(k);
    let targetScore = 0;
    let actualScore = 0;

    targetKeywords.forEach(kw => {
      if (kNorm.includes(cleanStr(kw))) targetScore += 10;
    });

    actualKeywords.forEach(kw => {
      if (kNorm.includes(cleanStr(kw))) actualScore += 10;
    });

    return { key: k, kNorm, targetScore, actualScore };
  });

  let targetKey: string | null = null;
  let actualKey: string | null = null;

  const clearTargets = scored.filter(s => s.targetScore > s.actualScore);
  const clearActuals = scored.filter(s => s.actualScore > s.targetScore);

  if (clearTargets.length > 0) {
    targetKey = clearTargets.reduce((max, curr) => (curr.targetScore > max.targetScore ? curr : max), clearTargets[0]).key;
  }

  if (clearActuals.length > 0) {
    actualKey = clearActuals.reduce((max, curr) => (curr.actualScore > max.actualScore ? curr : max), clearActuals[0]).key;
  }

  const undecided = scored.filter(s => s.targetScore === s.actualScore);

  undecided.forEach(u => {
    if (targetKey && !actualKey) {
      actualKey = u.key;
    } else if (actualKey && !targetKey) {
      targetKey = u.key;
    } else {
      if (isTransactionRow) {
        if (!actualKey) actualKey = u.key;
      } else {
        if (!targetKey) targetKey = u.key;
      }
    }
  });

  return { targetKey, actualKey };
};

interface HomeOverviewProps {
  totalTarget: number;
  totalActual: number;
  selectedEmployeeName: string;
  onSelectEmployee?: (name: string) => void;
  availableEmployees: string[];
  isEmployeeView: boolean;
  employees: EmployeeTargetRow[];
  allEmployees?: EmployeeTargetRow[];
  transactions: SoBanRaw[];
  sectorData?: SheetDataState['sectorData'];
  cttbData?: SheetDataState['cttbData'];
  activationListData?: any[];
  trungBayListData?: any[];
  tuNhienRecords?: SheetDataState['tuNhienRecords'] | TuNhienRecord[];
  profileName?: string;
  profileRole?: string;
  cycleStartDate?: string;
  cycleEndDate?: string;
  canEditCycle?: boolean;
  onOpenCycleModal?: () => void;
  sheetId?: string;
  syncKey?: string | number;
  onNavigateToTab: (
    tab: 'doanhso' | 'kichhoat' | 'trungbay' | 'thidua' | 'chamcong',
    subTab?: 'tiendo' | 'doanhso' | 'tangtruong' | 'thuongnam',
    attendanceSubTab?: 'chamcong' | 'dichvuthitruong' | 'thoigianviengtham'
  ) => void;
}

export default function HomeOverview({
  totalTarget,
  totalActual,
  selectedEmployeeName,
  onSelectEmployee,
  availableEmployees,
  isEmployeeView,
  employees,
  allEmployees,
  transactions,
  sectorData,
  cttbData,
  activationListData = [],
  trungBayListData = [],
  tuNhienRecords = [],
  profileName,
  profileRole,
  cycleStartDate,
  cycleEndDate,
  canEditCycle = false,
  onOpenCycleModal,
  sheetId,
  syncKey,
  onNavigateToTab,
}: HomeOverviewProps) {
  // Helper for matching employee names
  const isEmployeeMatch = (recordName: string | null | undefined, filterName: string): boolean => {
    if (filterName === 'Tất cả') return true;
    const cleanFilter = cleanStr(filterName);
    const cleanRecord = cleanStr(recordName);

    if (
      cleanFilter === 'nachuagankhbh' ||
      cleanFilter === 'na' ||
      cleanFilter === 'chuagankhbh'
    ) {
      return (
        cleanRecord === '' ||
        cleanRecord === 'na' ||
        cleanRecord === 'nan' ||
        cleanRecord === 'chuagankhbh'
      );
    }

    return cleanRecord === cleanFilter || cleanRecord.includes(cleanFilter) || cleanFilter.includes(cleanRecord);
  };

  // -------------------------------------------------------------
  // 1. SECTOR METRICS (NGÀNH HÀNG)
  // -------------------------------------------------------------
  const getEmployeeSectorPerformance = (empName: string, sector: string): { target: number; actual: number } => {
    if (sectorData) {
      if (empName === 'Tất cả') {
        let totalT = 0;
        let totalA = 0;
        Object.values(sectorData).forEach(empPerf => {
          if (empPerf[sector]) {
            totalT += empPerf[sector].target || 0;
            totalA += empPerf[sector].actual || 0;
          }
        });
        return { target: totalT, actual: totalA };
      }

      const cleanEmpName = cleanStr(empName);
      const empKey = Object.keys(sectorData).find(name => cleanStr(name) === cleanEmpName);
      if (empKey && sectorData[empKey] && sectorData[empKey][sector]) {
        return {
          target: sectorData[empKey][sector].target || 0,
          actual: sectorData[empKey][sector].actual || 0
        };
      }
      return { target: 0, actual: 0 };
    }

    const emp = employees.find(e => e.name && cleanStr(e.name) === cleanStr(empName));
    let target = 0;
    let actual = 0;
    let hasSectorTarget = false;
    let hasSectorActual = false;

    if (emp && emp.rawRow) {
      const { targetKey, actualKey } = resolveSectorKeys(emp.rawRow, sector, false);
      if (targetKey) {
        target = parseValueFromString(emp.rawRow[targetKey]);
        if (target > 0) hasSectorTarget = true;
      }
      if (actualKey) {
        actual = parseValueFromString(emp.rawRow[actualKey]);
        if (actual > 0) hasSectorActual = true;
      }
    }

    const empTxs = transactions.filter(t => t.NhanVien && cleanStr(t.NhanVien) === cleanStr(empName));

    if (!hasSectorTarget && empTxs.length > 0) {
      for (const tx of empTxs) {
        if (tx.rawRow) {
          const { targetKey } = resolveSectorKeys(tx.rawRow, sector, true);
          if (targetKey) {
            const tVal = parseValueFromString(tx.rawRow[targetKey]);
            if (tVal > 0) {
              target = tVal;
              hasSectorTarget = true;
              break;
            }
          }
        }
      }
    }

    if (!hasSectorActual && empTxs.length > 0) {
      let sumActual = 0;
      let hasExplicitActualCol = false;
      for (const tx of empTxs) {
        if (tx.rawRow) {
          const { actualKey } = resolveSectorKeys(tx.rawRow, sector, true);
          if (actualKey) {
            const aVal = parseValueFromString(tx.rawRow[actualKey]);
            if (aVal > 0) {
              sumActual += aVal;
              hasExplicitActualCol = true;
            }
          }
        }
      }
      if (hasExplicitActualCol) {
        actual = sumActual;
        hasSectorActual = true;
      } else {
        const sectorTxs = empTxs.filter(t => t.NganhHang.toUpperCase().includes(sector.toUpperCase()));
        actual = sectorTxs.reduce((sum, t) => sum + (t.ThucHien !== undefined && t.ThucHien > 0 ? t.ThucHien : (t.SoLuong || 0)), 0);
        hasSectorActual = actual > 0;
      }
    }

    if (!hasSectorTarget && !hasSectorActual) {
      const mockBaselineTargets: { [key: string]: number } = {
        CLF: 350,
        VFM: 260,
        MCC: 230,
        NDFC: 210,
        HPC: 150,
        VP: 100,
        VNT: 120,
        DHF: 140,
        '584NT': 110,
        'NON - WM': 180,
      };
      const multiplier = empName === 'Tất cả' ? Math.max(1, employees.length) : 1;
      target = (mockBaselineTargets[sector] || 0) * multiplier;

      const sectorTxs = empTxs.filter(t => t.NganhHang.toUpperCase().includes(sector.toUpperCase()));
      let sum = 0;
      sectorTxs.forEach(t => {
        let val = t.ThucHien !== undefined ? t.ThucHien : t.SoLuong;
        if (val > 10000) {
          val = val / 1000000;
        }
        sum += val;
      });
      actual = sum;
    }

    return { target, actual };
  };

  const sectorRows = useMemo(() => {
    return FMCG_SECTORS.map((sector) => {
      let targetVal = 0;
      let actualVal = 0;

      if (selectedEmployeeName !== 'Tất cả') {
        const perf = getEmployeeSectorPerformance(selectedEmployeeName, sector);
        targetVal = perf.target;
        actualVal = perf.actual;
      } else {
        const uniqueEmpNames = Array.from(new Set([
          ...employees.map(e => e.name),
          ...transactions.map(t => t.NhanVien)
        ].filter(Boolean)));

        uniqueEmpNames.forEach((empName) => {
          const perf = getEmployeeSectorPerformance(empName, sector);
          targetVal += perf.target;
          actualVal += perf.actual;
        });
      }

      let completionRate = targetVal > 0 ? (actualVal / targetVal) * 100 : 0;
      if (targetVal > 0 && actualVal < targetVal) {
        completionRate = Math.min(99.9, Math.floor(completionRate * 10) / 10);
      }

      return {
        category: sector,
        target: targetVal,
        actual: actualVal,
        completionRate,
      };
    });
  }, [FMCG_SECTORS, selectedEmployeeName, employees, transactions, sectorData]);

  // Calculate current sales cycle time progress (%) and remaining working days (excluding Sundays)
  const cycleMetrics = useMemo(
    () => getCycleMetrics(cycleStartDate, cycleEndDate),
    [cycleStartDate, cycleEndDate]
  );

  const cycleProgress = useMemo(
    () => ({
      totalDays: cycleMetrics.totalDays,
      currentDayNum: cycleMetrics.currentDayNum,
      percentage: cycleMetrics.percentage,
    }),
    [cycleMetrics]
  );

  const cyclePercentage = cycleMetrics.percentage;
  const remainingWorkDays = Math.max(1, cycleMetrics.remainingWorkDays);

  // Number of sectors keeping pace with current cycle time progress
  const sectorsOnPace = useMemo(() => {
    return sectorRows.filter(s => s.target > 0 && s.completionRate >= cyclePercentage).length;
  }, [sectorRows, cyclePercentage]);

  const totalSectorsCount = sectorRows.length;

  const { isTetTheme } = useAppTheme();

  const mobileSectorChartData = useMemo(() => sectorRows.map((s) => ({
    ...s,
    completionRate: Number(s.completionRate.toFixed(1)),
    fill: s.target > 0 && s.completionRate >= cyclePercentage
      ? (isTetTheme ? '#078D68' : '#059669')
      : s.target > 0 && s.completionRate >= cyclePercentage * 0.75
        ? '#f59e0b'
        : (isTetTheme ? '#C93636' : '#e11d48'),
  })), [sectorRows, cyclePercentage, isTetTheme]);

  // Top 3 slowest sectors (completion rate lowest)
  const top3SlowSectors = useMemo(() => {
    return [...sectorRows]
      .filter(s => s.category !== 'NON - WM' || s.target > 0)
      .sort((a, b) => a.completionRate - b.completionRate)
      .slice(0, 3);
  }, [sectorRows]);

  // -------------------------------------------------------------
  // 2. ACTIVATION METRICS (KÍCH HOẠT)
  // -------------------------------------------------------------
  const filteredEmployeesForChart = useMemo(() => {
    return employees.filter(emp => isEmployeeMatch(emp.name, selectedEmployeeName || 'Tất cả'));
  }, [employees, selectedEmployeeName]);

  const activationSummary = useMemo(() => {
    return filteredEmployeesForChart.reduce(
      (acc, next) => {
        acc.t3TargetTotal += next.k3Target || 0;
        acc.t3ActualTotal += next.k3Actual || 0;
        acc.t4TargetTotal += next.k4Target || 0;
        acc.t4ActualTotal += next.k4Actual || 0;

        // HRC (Lựa Chọn 1): Chỉ tiêu và Thực hiện chỉ lấy từ chuyên trách Horeca Nguyễn Đức Tuấn
        const isEmpTuan = cleanStr(next.name).includes('tuan');
        if (isEmpTuan) {
          const hrcTarget = (next.khmhThangTarget !== undefined && next.khmhThangTarget !== null && Number(next.khmhThangTarget) > 0)
            ? Number(next.khmhThangTarget)
            : 110;
          const hrcActual = (next.khmhThangActual !== undefined && next.khmhThangActual !== null && Number(next.khmhThangActual) > 0)
            ? Number(next.khmhThangActual)
            : 85;

          acc.khmTargetTotal += hrcTarget;
          acc.khmActualTotal += hrcActual;
        }

        acc.khTargetTotal += next.khTarget || 0;
        acc.khActualTotal += next.khActual || 0;
        return acc;
      },
      { t3TargetTotal: 0, t3ActualTotal: 0, t4TargetTotal: 0, t4ActualTotal: 0, khmTargetTotal: 0, khmActualTotal: 0, khTargetTotal: 0, khActualTotal: 0 }
    );
  }, [filteredEmployeesForChart]);

  const getDisplayPercentage = (actual: number, target: number): number => {
    if (target <= 0) return 0;
    const rawPct = (actual / target) * 100;
    if (target - actual > 0) {
      return Math.min(rawPct, 99);
    }
    return rawPct;
  };

  const t3Percentage = getDisplayPercentage(activationSummary.t3ActualTotal, activationSummary.t3TargetTotal);
  const t4Percentage = getDisplayPercentage(activationSummary.t4ActualTotal, activationSummary.t4TargetTotal);
  const khmPercentage = getDisplayPercentage(activationSummary.khmActualTotal, activationSummary.khmTargetTotal);
  const khPercentage = getDisplayPercentage(activationSummary.khActualTotal, activationSummary.khTargetTotal);

  const isTuan = (selectedEmployeeName && cleanStr(selectedEmployeeName).includes('tuan')) ||
                 (profileName && cleanStr(profileName).includes('tuan'));
  const showHRC = !!isTuan || activationSummary.khmTargetTotal > 0;
  const showKHChuan = activationSummary.khTargetTotal > 0;

  // -------------------------------------------------------------
  // 3. DISPLAY / CTTB METRICS (TRƯNG BÀY)
  // -------------------------------------------------------------
  const rawTrungBayList = (trungBayListData && trungBayListData.length > 0) ? trungBayListData : [];

  const cttbSummary = useMemo(() => {
    // 1. Primary Source of Truth: cttbData parsed from Sheet "Tổng Hợp TB" (with Danh Sách Trưng Bày fallback merged in sheetParser)
    if (cttbData && Object.keys(cttbData).length > 0) {
      let countTotal = 0;
      let countDat = 0;
      let countThieuAnh = 0;

      const targetNorm = selectedEmployeeName !== 'Tất cả' ? normalizeNameCompare(selectedEmployeeName) : '';
      const entries = Object.entries(cttbData).filter(([empName]) => {
        if (!empName) return false;
        const empNorm = empName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (empNorm.includes('total') || empNorm.startsWith('tong') || empNorm.includes('nhan vien') || empNorm.includes('ten nv')) {
          return false;
        }
        if (selectedEmployeeName !== 'Tất cả') {
          return normalizeNameCompare(empName) === targetNorm || cleanNameCompare(empName, selectedEmployeeName);
        }
        return true;
      });

      entries.forEach(([, progMap]) => {
        if (!progMap) return;
        const seenCanonicalProgs = new Set<string>();
        Object.entries(progMap).forEach(([progName, stats]) => {
          if (!progName || !stats) return;
          const lowerP = progName.toLowerCase();
          if (cleanNameCompare(progName, 'Trưng Bày Tự Nhiên') || lowerP.includes('tự nhiên') || lowerP.includes('tu nhien')) {
            return;
          }
          const canonicalProg = getProgramCategory(progName) || progName.trim().toLowerCase();
          if (seenCanonicalProgs.has(canonicalProg)) return;
          seenCanonicalProgs.add(canonicalProg);

          countTotal += Math.max(0, stats.khThamGia || 0);
          countDat += Math.max(0, stats.khDat || 0);
          countThieuAnh += Math.max(0, stats.khKhongBoAnh || 0);
        });
      });

      const rate = countTotal > 0 ? (countDat / countTotal) * 100 : 0;
      return {
        totalParticipants: countTotal,
        totalAchieved: countDat,
        totalNoPhotos: countThieuAnh,
        rate
      };
    }

    // 2. Secondary fallback: Danh Sách Trưng Bày rows (rawTrungBayList)
    if (rawTrungBayList && rawTrungBayList.length > 0) {
      let countTotal = 0;
      let countDat = 0;
      let countThieuAnh = 0;

      rawTrungBayList.forEach((row) => {
        if (!row) return;

        if (selectedEmployeeName !== 'Tất cả') {
          const empVal = (
            getRowKeyValue(row, ['nhan vien', 'nhân viên', 'nv', 'employee', 'staff']) || row['B'] || row['b'] || ''
          ).toString().trim();
          if (!cleanNameCompare(empVal, selectedEmployeeName)) {
            return;
          }
        }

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

        if (cleanNameCompare(resolvedProg, 'Trưng Bày Tự Nhiên') || lowerF.includes('tự nhiên') || lowerF.includes('tu nhien')) {
          return;
        }

        countTotal++;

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

      const rate = countTotal > 0 ? (countDat / countTotal) * 100 : 0;
      return {
        totalParticipants: countTotal,
        totalAchieved: countDat,
        totalNoPhotos: countThieuAnh,
        rate
      };
    }

    // Fallback based on mockCttbEmployeeDetails
    const basePrograms = ['Thuê Kệ', 'Nước Rửa Chén', 'Giặt Xả', 'TRÀ VINATEA', 'Gạo', 'Nam Dương', 'Mắm 584NT'];
    let fallbackTotal = 0;
    let fallbackAchieved = 0;
    let fallbackNoPhoto = 0;

    basePrograms.forEach(prog => {
      const progDetail = mockCttbEmployeeDetails[prog];
      if (progDetail) {
        if (selectedEmployeeName !== 'Tất cả') {
          const empDetail = progDetail[selectedEmployeeName];
          if (empDetail) {
            fallbackTotal += empDetail.khThamGia;
            fallbackAchieved += empDetail.khDat;
            fallbackNoPhoto += empDetail.khKhongBoAnh;
          }
        } else {
          Object.values(progDetail).forEach(empDetail => {
            fallbackTotal += empDetail.khThamGia;
            fallbackAchieved += empDetail.khDat;
            fallbackNoPhoto += empDetail.khKhongBoAnh;
          });
        }
      }
    });

    const rate = fallbackTotal > 0 ? (fallbackAchieved / fallbackTotal) * 100 : 0;
    return {
      totalParticipants: fallbackTotal,
      totalAchieved: fallbackAchieved,
      totalNoPhotos: fallbackNoPhoto,
      rate
    };
  }, [cttbData, rawTrungBayList, selectedEmployeeName]);

  // -------------------------------------------------------------
  // 3.2 NATURAL DISPLAY / TRƯNG BÀY TỰ NHIÊN METRICS
  // -------------------------------------------------------------
  const tuNhienSummary = useMemo(() => {
    const activeTuNhienList = (tuNhienRecords && tuNhienRecords.length > 0) ? tuNhienRecords : DEFAULT_TU_NHIEN_RECORDS;

    // 1. Primary: From Sheet Tổng Hợp TB (Cột V đến Cột AA) via activeTuNhienList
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
          khThamGia: finalKhThamGia,
          khDat: finalKhDat,
          khKhongBoAnh: finalKhKhongBoAnh,
          rate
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
            khThamGia: finalKhThamGia,
            khDat: finalKhDat,
            khKhongBoAnh: finalKhKhongBoAnh,
            rate
          };
        } else {
          return {
            khThamGia: 0,
            khDat: 0,
            khKhongBoAnh: 0,
            rate: 0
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
          khThamGia: finalKhThamGia,
          khDat: finalKhDat,
          khKhongBoAnh: finalKhKhongBoAnh,
          rate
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
            khThamGia: finalKhThamGia,
            khDat: finalKhDat,
            khKhongBoAnh: finalKhKhongBoAnh,
            rate
          };
        }
      }
    }

    return {
      khThamGia: 0,
      khDat: 0,
      khKhongBoAnh: 0,
      rate: 0
    };
  }, [tuNhienRecords, cttbData, selectedEmployeeName]);

  // Trạng thái mở rộng danh sách tên các CT Thi Đua đang chạy (mặc định thu gọn, mở khi bấm CT Đang Chạy)
  const [showCompetitionList, setShowCompetitionList] = useState<boolean>(false);

  // Danh sách các chương trình thi đua đang kích hoạt + dữ liệu thưởng thực tế (đồng bộ 100% với phân hệ Thi Đua)
  const [customPrograms, setCustomPrograms] = useState<CompetitionProgramConfig[]>(() => {
    return getLocalCompetitionProgramsSnapshot();
  });
  const [thiDuaRawRows, setThiDuaRawRows] = useState<any[]>([]);
  const [thiDuaBlocks, setThiDuaBlocks] = useState<ThiDuaBlock[]>([]);

  useEffect(() => {
    const unsub = subscribeCompetitionPrograms((progs) => {
      if (progs && progs.length > 0) {
        setCustomPrograms(progs);
      } else {
        setCustomPrograms([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const activeSheetId = sheetId || (typeof window !== 'undefined' ? localStorage.getItem('gs_sheet_id') || '' : '');
    const loadThiDua = async () => {
      try {
        if (!activeSheetId) {
          if (!cancelled) setThiDuaBlocks(generateMockThiDuaData());
          return;
        }
        const rawRows = await fetchRawThiDuaRows(activeSheetId, false);
        if (cancelled) return;
        if (rawRows && rawRows.length > 0) {
          setThiDuaRawRows(rawRows);
          setThiDuaBlocks(parseThiDuaBlocks(rawRows, activeSheetId, customPrograms));
        } else {
          const parsed = await fetchThiDuaSheetData(activeSheetId, false, customPrograms);
          if (!cancelled) {
            setThiDuaBlocks(parsed && parsed.length > 0 ? parsed : generateMockThiDuaData());
          }
        }
      } catch {
        if (!cancelled) setThiDuaBlocks(generateMockThiDuaData());
      }
    };
    loadThiDua();
    return () => {
      cancelled = true;
    };
  }, [sheetId, syncKey]);

  useEffect(() => {
    const activeSheetId = sheetId || (typeof window !== 'undefined' ? localStorage.getItem('gs_sheet_id') || '' : '');
    if (thiDuaRawRows && thiDuaRawRows.length > 0 && activeSheetId) {
      setThiDuaBlocks(parseThiDuaBlocks(thiDuaRawRows, activeSheetId, customPrograms));
    }
  }, [customPrograms, thiDuaRawRows, sheetId]);

  const activeCompetitions = useMemo(() => {
    return buildProgramSpecs(customPrograms).filter((s) => s.isActive === true && (s as any).isArchived !== true);
  }, [customPrograms]);

  const thiDuaSummary = useMemo(() => {
    return computeThiDuaEmployeeSummary(thiDuaBlocks, activeCompetitions, customPrograms);
  }, [thiDuaBlocks, activeCompetitions, customPrograms]);

  const selectedEmpThiDua = useMemo(() => {
    if (!selectedEmployeeName || selectedEmployeeName === 'Tất cả') return null;
    const cleanSel = cleanEmployeeName(selectedEmployeeName).toLowerCase();
    return (
      thiDuaSummary.employeeSummaryList.find(
        (e) =>
          cleanEmployeeName(e.empName).toLowerCase() === cleanSel ||
          e.empName.toLowerCase().includes(cleanSel)
      ) || null
    );
  }, [thiDuaSummary.employeeSummaryList, selectedEmployeeName]);

  return (
    <div id="trangchu-overview-container" className="animate-fadeIn pb-6 font-sans">
      <WebHomeDashboard
        totalTarget={totalTarget}
        totalActual={totalActual}
        selectedEmployeeName={selectedEmployeeName}
        onSelectEmployee={onSelectEmployee}
        availableEmployees={availableEmployees}
        isEmployeeView={isEmployeeView}
        profileName={profileName}
        profileRole={profileRole}
        cycleStartDate={cycleStartDate}
        cycleEndDate={cycleEndDate}
        canEditCycle={canEditCycle}
        onOpenCycleModal={onOpenCycleModal}
        cycleProgress={cycleProgress}
        remainingWorkDays={remainingWorkDays}
        allEmployees={allEmployees || employees}
        sectorRows={sectorRows}
        sectorsOnPace={sectorsOnPace}
        totalSectorsCount={totalSectorsCount}
        top3SlowSectors={top3SlowSectors}
        transactions={transactions}
        activationSummary={activationSummary}
        t3Percentage={t3Percentage}
        t4Percentage={t4Percentage}
        khmPercentage={khmPercentage}
        khPercentage={khPercentage}
        showHRC={showHRC}
        cttbSummary={cttbSummary}
        tuNhienSummary={tuNhienSummary}
        thiDuaSummary={thiDuaSummary}
        selectedEmpThiDua={selectedEmpThiDua}
        activeCompetitionsCount={activeCompetitions.length}
        activeCompetitions={activeCompetitions.map((p: any, idx: number) => ({
          id: String(p.id || idx),
          title: String(p.shortTitle || p.title || `Chương trình ${idx + 1}`),
        }))}
        onNavigateToTab={onNavigateToTab}
      />

      <div className="lg:hidden space-y-4">
        <TetImageHeader />

      {/* -------------------------------------------------------------
          LỐI TẮT PHÂN HỆ NHANH TRÊN TRANG CHỦ
      ------------------------------------------------------------- */}
      <section
        id="home-quick-shortcuts"
        className={`bg-white rounded-xl border overflow-hidden ${isTetTheme ? 'border-[#D9B66F]/50' : 'border-slate-200'}`}
      >
        <div className="grid grid-cols-2 sm:grid-cols-4">
          {/* 1. Chấm công */}
          <button
            type="button"
            onClick={() => onNavigateToTab('chamcong', undefined, 'chamcong')}
            className="focus-inset min-h-[52px] sm:min-h-[56px] px-3 py-2.5 flex items-center sm:justify-center gap-2.5 border-b border-r sm:border-b-0 border-slate-200 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer text-left sm:text-center"
          >
            <span className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0"><Calendar className="w-3.5 h-3.5" /></span>
            <span className="font-semibold text-xs text-slate-800 leading-snug">
              Chấm công
            </span>
          </button>

          {/* 2. Thi đua */}
          <button
            type="button"
            onClick={() => onNavigateToTab('thidua')}
            className="focus-inset min-h-[52px] sm:min-h-[56px] px-3 py-2.5 flex items-center sm:justify-center gap-2.5 border-b sm:border-b-0 sm:border-r border-slate-200 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer text-left sm:text-center"
          >
            <span className="w-6 h-6 rounded-md bg-teal-100 text-teal-700 flex items-center justify-center shrink-0"><Trophy className="w-3.5 h-3.5" /></span>
            <span className="font-semibold text-xs text-slate-800 leading-snug">
              Thi đua
            </span>
          </button>

          {/* 3. Dịch vụ */}
          <button
            type="button"
            onClick={() => onNavigateToTab('chamcong', undefined, 'dichvuthitruong')}
            className="focus-inset min-h-[52px] sm:min-h-[56px] px-3 py-2.5 flex items-center sm:justify-center gap-2.5 border-r border-slate-200 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer text-left sm:text-center"
          >
            <span className="w-6 h-6 rounded-md bg-sky-100 text-sky-700 flex items-center justify-center shrink-0"><Store className="w-3.5 h-3.5" /></span>
            <span className="font-semibold text-xs text-slate-800 leading-snug">
              Dịch vụ
            </span>
          </button>

          {/* 4. Thời gian viếng thăm */}
          <button
            type="button"
            onClick={() => onNavigateToTab('chamcong', undefined, 'thoigianviengtham')}
            className="focus-inset min-h-[52px] sm:min-h-[56px] px-3 py-2.5 flex items-center sm:justify-center gap-2.5 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer text-left sm:text-center"
          >
            <span className="w-6 h-6 rounded-md bg-amber-100 text-amber-700 flex items-center justify-center shrink-0"><Clock className="w-3.5 h-3.5" /></span>
            <span className="font-semibold text-xs text-slate-800 leading-snug">
              Thời gian viếng thăm
            </span>
          </button>
        </div>
      </section>

      {/* -------------------------------------------------------------
          KHỐI 1: SỐ BÁN (TIẾN ĐỘ SỐ BÁN & DOANH SỐ)
      ------------------------------------------------------------- */}
      <section id="home-section-so-ban">
        <KPICards
          totalTarget={totalTarget}
          totalActual={totalActual}
          onOpenDetail={!isEmployeeView ? () => onNavigateToTab('doanhso', 'doanhso') : undefined}
        />
      </section>

      {/* -------------------------------------------------------------
          KHỐI 2: TIẾN ĐỘ NGÀNH HÀNG (HIỂN THỊ ĐẦY ĐỦ 9 NGÀNH HÀNG)
      ------------------------------------------------------------- */}
      <section id="home-section-nganh-hang" className={`relative overflow-hidden bg-white rounded-xl border p-4 sm:p-5 space-y-3.5 ${isTetTheme ? 'border-[#D9B66F]/50' : 'border-slate-200'}`}>
        <TetCardAccent position="top-right" />
        <div className="relative z-10 flex flex-col gap-1 border-b border-slate-200 pb-3">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
            Tiến độ ngành hàng
          </h3>
          <p className="text-xs font-semibold font-tabular text-slate-600">
            {sectorsOnPace} / {totalSectorsCount} Ngành Hàng Kịp Tiến Độ - {cyclePercentage}% Thời Gian
          </p>
        </div>

        {/* Biểu đồ tiến độ 9 ngành hàng, đồng nhất với bản Web */}
        <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
          <div
            className="h-[230px] w-full px-1.5 pt-2 pb-1 outline-none select-none [&_.recharts-wrapper]:outline-none [&_.recharts-surface]:outline-none [&_.recharts-layer]:outline-none"
            role="img"
            aria-label={"Biểu đồ tiến độ của " + totalSectorsCount + " ngành hàng"}
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={mobileSectorChartData}
                accessibilityLayer={false}
                margin={{ top: 20, right: 4, left: -24, bottom: 32 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="category" axisLine={false} tickLine={false} interval={0} angle={-35} textAnchor="end" height={48} tick={{ fill: '#475569', fontSize: 8, fontWeight: 600 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 8 }} domain={[0, (dataMax: number) => Math.max(100, Math.ceil(Math.max(dataMax || 0, cyclePercentage) / 20) * 20)]} tickFormatter={(value) => value + '%'} />
                <RechartsTooltip
                  cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const row = payload[0]?.payload;
                    return <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] shadow-md"><div className="font-bold text-slate-900">{row?.category}</div><div className="font-semibold text-emerald-700">Hoàn thành: {formatPercent(row?.completionRate)}</div><div className="text-slate-600">Thực hiện: {Number(row?.actual || 0).toFixed(2)} / Chỉ tiêu: {Number(row?.target || 0).toFixed(2)}</div></div>;
                  }}
                />
                {cyclePercentage > 0 && <ReferenceLine y={cyclePercentage} stroke="#0f766e" strokeDasharray="3 3" strokeWidth={1.5} />}
                <Bar dataKey="completionRate" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false}>
                  {mobileSectorChartData.map((sector, index) => <Cell key={sector.category + index} fill={sector.fill} className="outline-none" />)}
                  <LabelList dataKey="completionRate" content={(props: any) => {
                    const x = Number(props?.x); const y = Number(props?.y); const width = Number(props?.width);
                    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width)) return null;
                    return <text x={x + width / 2} y={y - 4} textAnchor="middle" fill="#1e293b" stroke="#ffffff" strokeWidth={2.5} paintOrder="stroke" fontSize={8} fontWeight={700}>{Number(props?.value || 0).toFixed(1)}%</text>;
                  }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          KHỐI 3: TỔNG QUAN KÍCH HOẠT (ACTIVATION - DẢI CHỈ SỐ PHẲNG)
      ------------------------------------------------------------- */}
      <section id="home-section-kich-hoat" className={`relative overflow-hidden bg-white rounded-xl border p-4 sm:p-5 space-y-4 ${isTetTheme ? 'border-[#D9B66F]/55 shadow-[0_2px_10px_rgba(217,182,111,0.08)]' : 'border-slate-200'}`}>
        <TetCardAccent position="top-right" className="opacity-45" />
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
              Tổng quan kích hoạt
            </h3>
          </div>

          <button
            type="button"
            onClick={() => onNavigateToTab('kichhoat')}
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1 px-3 py-2 sm:py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-lg border border-emerald-200 transition-colors cursor-pointer shrink-0"
          >
            <span className="sm:hidden">Chi tiết</span>
            <span className="hidden sm:inline">Chi tiết kích hoạt</span>
            <ChevronRight className="w-3.5 h-3.5 text-emerald-700" />
          </button>
        </div>

        {/* Bố cục giống phân hệ Kích Hoạt: Thực Hiện / Chỉ Tiêu ở giữa, màu và định dạng thanh đồng nhất với Kích Hoạt */}
        <div className="border border-slate-200 rounded-xl overflow-hidden grid grid-cols-2 bg-white">
          {[
            { label: '3 Ngành Hàng', actual: activationSummary.t3ActualTotal, target: activationSummary.t3TargetTotal, rate: t3Percentage },
            { label: '4 Ngành Hàng', actual: activationSummary.t4ActualTotal, target: activationSummary.t4TargetTotal, rate: t4Percentage },
            { label: 'KH Đạt Chuẩn', actual: activationSummary.khActualTotal, target: activationSummary.khTargetTotal, rate: khPercentage },
            { label: 'KH HRC', actual: activationSummary.khmActualTotal, target: activationSummary.khmTargetTotal, rate: khmPercentage },
          ].map((metric, index) => {
            const hasTarget = metric.target > 0 && (metric.label !== 'KH HRC' || showHRC);
            const barColor = metric.rate >= 100 ? 'bg-[#078D68]' : 'bg-amber-500';
            const borderClass = index < 2 ? 'border-b border-slate-200' : '';
            const columnBorder = index % 2 === 0 ? 'border-r border-slate-200' : '';
            return (
              <div key={metric.label} className={`min-h-[116px] px-3 py-3 flex flex-col items-center justify-center gap-2 text-center ${borderClass} ${columnBorder}`}>
                <span className="w-full text-[11px] font-extrabold uppercase tracking-tight text-slate-700 truncate">{metric.label}</span>
                {hasTarget ? (
                  <>
                    <div className="grid grid-cols-2 w-full max-w-[220px] gap-2">
                      <div className="flex flex-col items-center min-w-0">
                        <span className="text-[10px] leading-tight text-slate-500">Thực hiện</span>
                        <strong className="text-sm font-bold font-tabular text-slate-900 whitespace-nowrap">{metric.actual.toLocaleString('vi-VN')}</strong>
                      </div>
                      <div className="flex flex-col items-center min-w-0">
                        <span className="text-[10px] leading-tight text-slate-500">Chỉ tiêu</span>
                        <strong className="text-sm font-bold font-tabular text-slate-900 whitespace-nowrap">{metric.target.toLocaleString('vi-VN')}</strong>
                      </div>
                    </div>
                    <div className="relative w-full max-w-[220px] h-5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={"Tiến độ " + metric.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.max(0, metric.rate))}>
                      <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${Math.min(100, Math.max(0, metric.rate))}%` }} />
                      <span className={`absolute inset-0 flex items-center justify-center text-sm font-bold font-tabular leading-none ${metric.rate >= 100 ? 'text-white' : 'text-slate-900'}`}>{metric.rate.toFixed(0)}%</span>
                    </div>
                  </>
                ) : (
                  <span className="text-xs font-medium text-slate-500">Không áp dụng</span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          KHỐI 4: TIẾN ĐỘ TRƯNG BÀY (TRẢ PHÍ & TỰ NHIÊN)
      ------------------------------------------------------------- */}
      <section id="home-section-trung-bay" className={`relative overflow-hidden bg-white rounded-xl border p-4 sm:p-5 space-y-4 sm:space-y-5 ${isTetTheme ? 'border-[#D9B66F]/55 shadow-[0_2px_10px_rgba(217,182,111,0.08)]' : 'border-slate-200'}`}>
        <TetCardAccent position="top-right" className="opacity-45" />
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
              Tiến độ trưng bày
            </h3>
          </div>

          <button
            type="button"
            onClick={() => onNavigateToTab('trungbay')}
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1 px-3 py-2 sm:py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-lg border border-emerald-200 transition-colors cursor-pointer shrink-0"
          >
            <span className="sm:hidden">Chi tiết</span>
            <span className="hidden sm:inline">Chi tiết trưng bày</span>
            <ChevronRight className="w-3.5 h-3.5 text-emerald-700" />
          </button>
        </div>

        {/* PHẦN 1: TRƯNG BÀY TRẢ PHÍ */}
        <div className="space-y-2.5">
          <h4 className="text-xs sm:text-sm font-bold text-slate-800">
            1. Trưng bày trả phí
          </h4>

          <div className="border border-slate-200 rounded-xl overflow-hidden grid grid-cols-4 divide-x divide-slate-200 bg-white">
            <div className="px-1 py-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-1.5 text-center min-w-0">
              <span className="text-[10px] sm:text-xs font-semibold text-slate-600 leading-tight">
                Tổng Điểm Bán
              </span>
              <div className="text-base sm:text-xl font-bold text-slate-900 font-tabular leading-tight w-full text-center">
                {cttbSummary.totalParticipants}
              </div>
            </div>

            <div className="px-1 py-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-1.5 text-center min-w-0">
              <span className="text-[10px] sm:text-xs font-semibold text-slate-600 leading-tight">
                Điểm Bán Đạt
              </span>
              <div className="text-base sm:text-xl font-bold text-emerald-700 font-tabular leading-tight w-full text-center">
                {cttbSummary.totalAchieved}
              </div>
            </div>

            <div className="px-1 py-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-1.5 text-center min-w-0">
              <span className="text-[10px] sm:text-xs font-semibold text-slate-600 leading-tight">
                Tỉ Lệ Đạt
              </span>
              <div className={`text-base sm:text-xl font-bold font-tabular leading-tight w-full text-center ${
                cttbSummary.rate >= 100 ? 'text-emerald-700' : cttbSummary.rate >= 80 ? 'text-teal-700' : 'text-amber-700'
              }`}>
                {formatPercent(cttbSummary.rate)}
              </div>
            </div>

            <div className="px-1 py-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-1.5 text-center min-w-0">
              <span className="text-[10px] sm:text-xs font-semibold text-slate-600 leading-tight">
                Chưa Có Ảnh
              </span>
              <div className={`text-base sm:text-xl font-bold font-tabular leading-tight w-full text-center ${
                cttbSummary.totalNoPhotos > 0 ? 'text-rose-600' : 'text-slate-500'
              }`}>
                {cttbSummary.totalNoPhotos}
              </div>
            </div>
          </div>
        </div>

        {/* PHẦN 2: TRƯNG BÀY TỰ NHIÊN */}
        <div className="space-y-2.5 pt-4 border-t border-slate-100">
          <h4 className="text-xs sm:text-sm font-bold text-slate-800">
            2. Trưng bày tự nhiên
          </h4>

          <div className="border border-slate-200 rounded-xl overflow-hidden grid grid-cols-4 divide-x divide-slate-200 bg-white">
            <div className="px-1 py-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-1.5 text-center min-w-0">
              <span className="text-[10px] sm:text-xs font-semibold text-slate-600 leading-tight">
                Tổng Điểm Bán
              </span>
              <div className="text-base sm:text-xl font-bold text-slate-900 font-tabular leading-tight w-full text-center">
                {tuNhienSummary.khThamGia}
              </div>
            </div>

            <div className="px-1 py-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-1.5 text-center min-w-0">
              <span className="text-[10px] sm:text-xs font-semibold text-slate-600 leading-tight">
                Điểm Bán Đạt
              </span>
              <div className="text-base sm:text-xl font-bold text-emerald-700 font-tabular leading-tight w-full text-center">
                {tuNhienSummary.khDat}
              </div>
            </div>

            <div className="px-1 py-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-1.5 text-center min-w-0">
              <span className="text-[10px] sm:text-xs font-semibold text-slate-600 leading-tight">
                Tỉ Lệ Đạt
              </span>
              <div className={`text-base sm:text-xl font-bold font-tabular leading-tight w-full text-center ${
                tuNhienSummary.rate >= 100 ? 'text-emerald-700' : tuNhienSummary.rate >= 80 ? 'text-teal-700' : 'text-amber-700'
              }`}>
                {formatPercent(tuNhienSummary.rate)}
              </div>
            </div>

            <div className="px-1 py-2.5 sm:p-3.5 flex flex-col items-center justify-between gap-1.5 text-center min-w-0">
              <span className="text-[10px] sm:text-xs font-semibold text-slate-600 leading-tight">
                Chưa Có Ảnh
              </span>
              <div className={`text-base sm:text-xl font-bold font-tabular leading-tight w-full text-center ${
                tuNhienSummary.khKhongBoAnh > 0 ? 'text-rose-600' : 'text-slate-500'
              }`}>
                {tuNhienSummary.khKhongBoAnh}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          KHỐI 5: TỔNG QUAN THI ĐUA (COMPETITION)
      ------------------------------------------------------------- */}
      <section id="home-section-thi-dua" className={`relative overflow-hidden bg-white rounded-xl border p-4 sm:p-5 space-y-4 ${isTetTheme ? 'border-[#D9B66F]/55 shadow-[0_2px_10px_rgba(217,182,111,0.08)]' : 'border-slate-200'}`}>
        <TetCardAccent position="top-right" className="opacity-45" />
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
              Tổng quan thi đua
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigateToTab('thidua')}
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1 px-3 py-2 sm:py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-lg border border-emerald-200 transition-colors cursor-pointer shrink-0"
          >
            <span className="sm:hidden">Chi tiết</span>
            <span className="hidden sm:inline">Chi tiết thi đua</span>
            <ChevronRight className="w-3.5 h-3.5 text-emerald-700" />
          </button>
        </div>

        {activeCompetitions.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200 font-medium">
            Hiện không có chương trình thi đua nào đang bật.
          </div>
        ) : (
          <div className="space-y-3">
            {/* 3 Thống kê tổng quan Thi đua trên cùng dải phân chia đường kẻ mảnh */}
            <div className="border border-slate-200 rounded-xl overflow-hidden grid grid-cols-3 divide-x divide-slate-200 bg-white">
              {/* 1. CT đang chạy */}
              <button
                type="button"
                onClick={() => setShowCompetitionList((prev) => !prev)}
                aria-expanded={showCompetitionList}
                className={`focus-inset min-h-[56px] flex flex-col items-center justify-center text-center px-2 py-2.5 transition-colors cursor-pointer ${
                  showCompetitionList ? 'bg-slate-50' : 'hover:bg-slate-50'
                }`}
                title="Bấm để xem hoặc thu gọn danh sách chương trình thi đua"
              >
                <span className="text-[11px] sm:text-xs font-medium text-slate-600 line-clamp-1">
                  CT đang chạy
                </span>
                <span className="text-sm sm:text-xl font-bold text-slate-900 font-tabular leading-tight mt-1 inline-flex items-center gap-1">
                  <span>{thiDuaSummary.activeCount}</span>
                  {showCompetitionList ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                </span>
                {selectedEmpThiDua && (
                  <span className="text-[10px] font-semibold text-emerald-700 truncate max-w-full mt-0.5">
                    {selectedEmpThiDua.completedCount} CT đạt
                  </span>
                )}
              </button>

              {/* 2. Tổng tiền thưởng */}
              <div className="flex flex-col items-center justify-center text-center px-2 py-2.5">
                <span className="text-[11px] sm:text-xs font-medium text-slate-600 line-clamp-1">
                  {selectedEmpThiDua ? 'Thưởng NV' : 'Tổng tiền thưởng'}
                </span>
                <span className="text-xs sm:text-xl font-bold text-amber-700 font-tabular tracking-tight leading-tight mt-1 whitespace-nowrap">
                  {(selectedEmpThiDua ? selectedEmpThiDua.totalBonus : thiDuaSummary.grandTotalBonus).toLocaleString('vi-VN')}{' '}
                  <span className="text-[10px] sm:text-xs font-semibold">₫</span>
                </span>
                {selectedEmpThiDua && (
                  <span className="text-[10px] font-medium text-slate-500 truncate max-w-full mt-0.5">
                    Đội: {thiDuaSummary.grandTotalBonus.toLocaleString('vi-VN')}₫
                  </span>
                )}
              </div>

              {/* 3. NV đạt thưởng */}
              <div className="flex flex-col items-center justify-center text-center px-2 py-2.5">
                <span className="text-[11px] sm:text-xs font-medium text-slate-600 line-clamp-1">
                  NV đạt thưởng
                </span>
                <span className="text-sm sm:text-xl font-bold text-emerald-700 font-tabular leading-tight mt-1 whitespace-nowrap">
                  {thiDuaSummary.rewardedEmpCount}{' '}
                  <span className="text-[11px] sm:text-xs font-medium text-slate-500">
                    / {thiDuaSummary.totalEmployees}
                  </span>
                </span>
                {selectedEmpThiDua && (
                  <span className={`text-[10px] font-semibold truncate max-w-full mt-0.5 ${
                    selectedEmpThiDua.totalBonus > 0 ? 'text-emerald-700' : 'text-slate-500'
                  }`}>
                    {selectedEmpThiDua.totalBonus > 0 ? 'Đã có thưởng' : 'Chưa có thưởng'}
                  </span>
                )}
              </div>
            </div>

            {showCompetitionList && (
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-2.5 pt-1 animate-fadeIn">
                {activeCompetitions.map((prog: any, pIdx: number) => (
                  <button
                    type="button"
                    key={prog.id || pIdx}
                    onClick={() => onNavigateToTab('thidua')}
                    className="min-h-[46px] p-3 rounded-xl border border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-between gap-2 group text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-bold text-[10px] font-tabular flex items-center justify-center shrink-0">
                        {pIdx + 1}
                      </span>
                      <h4 className="font-semibold text-xs text-slate-900 truncate group-hover:text-emerald-800 transition-colors">
                        {prog.shortTitle || prog.title}
                      </h4>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-700 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      </div>
    </div>
  );
}
