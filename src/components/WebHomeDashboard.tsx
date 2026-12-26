import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  LabelList,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import {
  Calendar,
  Clock,
  Trophy,
  Store,
  Target,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Users,
  ChevronRight,
  ChevronDown,
  BarChart3,
  PieChart as PieChartIcon,
  CalendarClock,
} from 'lucide-react';
import { EmployeeTargetRow, SoBanRaw } from '../types';
import { formatPercent } from '../utils/formatters';
import { SlidersHorizontal } from 'lucide-react';
import { formatDateToVN, getSalesCycleDates } from '../utils/cycleHelper';
import { cleanEmployeeName } from '../utils/sheetParser';
import { useAppTheme } from '../theme/themeConfig';
import { TetCardAccent, TetHomeBanner } from './TetThemeAssets';

export interface SectorSummaryRow {
  category: string;
  target: number;
  actual: number;
  completionRate: number;
}

export interface ActivationSummaryData {
  t3TargetTotal: number;
  t3ActualTotal: number;
  t4TargetTotal: number;
  t4ActualTotal: number;
  khmTargetTotal: number;
  khmActualTotal: number;
  khTargetTotal: number;
  khActualTotal: number;
}

export interface CttbSummaryData {
  totalParticipants: number;
  totalAchieved: number;
  totalNoPhotos: number;
  rate: number;
}

export interface TuNhienSummaryData {
  khThamGia: number;
  khDat: number;
  khKhongBoAnh: number;
  rate: number;
}

export interface ThiDuaOverviewData {
  activeCount: number;
  grandTotalBonus: number;
  rewardedEmpCount: number;
  totalEmployees: number;
}

export interface SelectedEmpThiDuaData {
  empName: string;
  completedCount: number;
  totalBonus: number;
}

export interface ActiveCompetitionItem {
  id: string;
  title: string;
}

interface WebHomeDashboardProps {
  totalTarget: number;
  totalActual: number;
  selectedEmployeeName: string;
  onSelectEmployee?: (name: string) => void;
  availableEmployees: string[];
  isEmployeeView: boolean;
  profileName?: string;
  profileRole?: string;
  cycleStartDate?: string;
  cycleEndDate?: string;
  canEditCycle?: boolean;
  onOpenCycleModal?: () => void;
  cycleProgress: {
    totalDays: number;
    currentDayNum: number;
    percentage: number;
  };
  remainingWorkDays: number;
  allEmployees: EmployeeTargetRow[];
  sectorRows: SectorSummaryRow[];
  sectorsOnPace: number;
  totalSectorsCount: number;
  top3SlowSectors: SectorSummaryRow[];
  transactions: SoBanRaw[];
  activationSummary: ActivationSummaryData;
  t3Percentage: number;
  t4Percentage: number;
  khmPercentage: number;
  khPercentage: number;
  showHRC: boolean;
  cttbSummary: CttbSummaryData;
  tuNhienSummary: TuNhienSummaryData;
  thiDuaSummary: ThiDuaOverviewData;
  selectedEmpThiDua: SelectedEmpThiDuaData | null;
  activeCompetitionsCount: number;
  activeCompetitions?: ActiveCompetitionItem[];
  onNavigateToTab: (
    tab: 'doanhso' | 'kichhoat' | 'trungbay' | 'thidua' | 'chamcong',
    subTab?: 'tiendo' | 'doanhso' | 'tangtruong' | 'thuongnam',
    attendanceSubTab?: 'chamcong' | 'dichvuthitruong' | 'thoigianviengtham'
  ) => void;
}

const formatFullVND = (value: number): string => {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  })
    .format(Math.round(value || 0))
    .replace(/\s+/g, '\u00a0');
};

const formatCompactVND = (value: number): string => {
  const abs = Math.abs(value || 0);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    const num = (abs / 1_000_000_000).toFixed(2).replace('.', ',');
    return `${sign}${num} Tỷ`;
  }
  if (abs >= 1_000_000) {
    const num = (abs / 1_000_000).toFixed(1).replace('.', ',').replace(',0', '');
    return `${sign}${num} Tr`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000).toLocaleString('vi-VN')} K`;
  }
  return `${sign}${Math.round(abs).toLocaleString('vi-VN')} ₫`;
};

const normCompare = (s: string | null | undefined): string => {
  if (!s) return '';
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '')
    .trim();
};

export default function WebHomeDashboard({
  totalTarget,
  totalActual,
  selectedEmployeeName,
  onSelectEmployee,
  availableEmployees,
  isEmployeeView,
  profileName,
  cycleStartDate,
  cycleEndDate,
  canEditCycle = false,
  onOpenCycleModal,
  cycleProgress,
  remainingWorkDays,
  allEmployees,
  sectorRows,
  sectorsOnPace,
  totalSectorsCount,
  activationSummary,
  t3Percentage,
  t4Percentage,
  khmPercentage,
  khPercentage,
  showHRC,
  cttbSummary,
  tuNhienSummary,
  thiDuaSummary,
  selectedEmpThiDua,
  activeCompetitionsCount,
  activeCompetitions = [],
  onNavigateToTab,
}: WebHomeDashboardProps) {
  const { isTetTheme } = useAppTheme();
  const defaultCycle = useMemo(() => getSalesCycleDates(), []);
  const activeStartDate = cycleStartDate || defaultCycle.startDate;
  const activeEndDate = cycleEndDate || defaultCycle.endDate;
  const cyclePercentage = cycleProgress.percentage;

  // Sales Completion, Deficit, & Daily Run-rate
  const salesCompletionRate = useMemo(() => {
    if (totalTarget <= 0) return 0;
    const raw = (totalActual / totalTarget) * 100;
    if (totalActual < totalTarget) {
      return Math.min(99.9, Math.floor(raw * 10) / 10);
    }
    return raw;
  }, [totalActual, totalTarget]);

  const isOverachieved = totalTarget > 0 && totalActual >= totalTarget;
  const difference = totalActual - totalTarget;
  const deficit = Math.max(0, totalTarget - totalActual);
  const dailyRequiredAmount = deficit > 0 ? deficit / Math.max(1, remainingWorkDays) : 0;

  // Ranked Employees List for Row 3 Right Panel
  const rankedEmployees = useMemo(() => {
    const dedup = new Map<
      string,
      { name: string; cleanName: string; targetVal: number; actualVal: number; completionRate: number }
    >();

    allEmployees.forEach((emp) => {
      if (!emp || !emp.name) return;
      const cleaned = cleanEmployeeName(emp.name);
      const norm = normCompare(cleaned);
      if (
        !norm ||
        norm.includes('tong') ||
        norm.includes('total') ||
        norm.includes('chitieucocong') ||
        norm.includes('stt')
      ) {
        return;
      }
      if ((emp.targetVal || 0) <= 0 && (emp.actualVal || 0) <= 0) return;

      let rate =
        emp.targetVal > 0
          ? (emp.actualVal / emp.targetVal) * 100
          : emp.completionRate || 0;
      if (emp.targetVal > 0 && emp.actualVal < emp.targetVal) {
        rate = Math.min(99.9, Math.floor(rate * 10) / 10);
      }

      if (!dedup.has(norm)) {
        dedup.set(norm, {
          name: emp.name,
          cleanName: cleaned,
          targetVal: emp.targetVal || 0,
          actualVal: emp.actualVal || 0,
          completionRate: rate,
        });
      }
    });

    return Array.from(dedup.values()).sort((a, b) => {
      if (Math.abs(b.completionRate - a.completionRate) > 0.05) {
        return b.completionRate - a.completionRate;
      }
      return b.actualVal - a.actualVal;
    });
  }, [allEmployees]);

  const employeesOnPaceCount = useMemo(() => {
    return rankedEmployees.filter((e) => e.targetVal > 0 && e.completionRate >= cyclePercentage).length;
  }, [rankedEmployees, cyclePercentage]);

  // Donut Chart Data
  const donutData = useMemo(() => {
    if (totalTarget <= 0 && totalActual <= 0) {
      return [{ name: 'Chưa có dữ liệu', value: 1, color: '#e2e8f0', pct: 0 }];
    }
    if (isOverachieved) {
      const base = totalTarget > 0 ? totalTarget : totalActual;
      const extra = Math.max(0, totalActual - totalTarget);
      const total = base + extra;
      return [
        {
          name: 'Đạt chỉ tiêu',
          value: base,
          color: '#059669',
          pct: total > 0 ? (base / total) * 100 : 100,
        },
        ...(extra > 0
          ? [
              {
                name: 'Vượt chỉ tiêu',
                value: extra,
                color: '#0ea5e9',
                pct: total > 0 ? (extra / total) * 100 : 0,
              },
            ]
          : []),
      ];
    }
    const achieved = Math.max(0, totalActual);
    const remaining = Math.max(0, totalTarget - achieved);
    const total = achieved + remaining || 1;
    return [
      {
        name: 'Đã thực hiện',
        value: achieved,
        color: '#059669',
        pct: (achieved / total) * 100,
      },
      {
        name: 'Còn thiếu',
        value: remaining,
        color: '#f59e0b',
        pct: (remaining / total) * 100,
      },
    ];
  }, [totalActual, totalTarget, isOverachieved]);

  // 9-Sector BarChart Data
  const sectorChartData = useMemo(() => {
    return sectorRows.map((s) => ({
      name: s.category,
      completionRate: Number(s.completionRate.toFixed(1)),
      actual: s.actual,
      target: s.target,
      fill:
        s.target > 0 && s.completionRate >= cyclePercentage
          ? (isTetTheme ? '#078D68' : '#059669')
          : s.target > 0 && s.completionRate >= cyclePercentage * 0.75
            ? '#f59e0b'
            : (isTetTheme ? '#C93636' : '#e11d48'),
    }));
  }, [sectorRows, cyclePercentage, isTetTheme]);

  const activeBonusValue = selectedEmpThiDua
    ? selectedEmpThiDua.totalBonus
    : thiDuaSummary.grandTotalBonus;

  return (
    <div className="hidden lg:block space-y-4 pb-4 font-sans">
      <TetHomeBanner
        displayName={
          selectedEmployeeName && selectedEmployeeName !== 'Tất cả'
            ? selectedEmployeeName
            : (profileName && profileName !== 'Tất cả' ? profileName : undefined)
        }
      />

      {/* -------------------------------------------------------------
          TẦNG 1: TỔNG QUAN + BỘ LỌC NHÂN VIÊN + LỐI TẮT GỌN
      ------------------------------------------------------------- */}
      <section className={`relative overflow-hidden bg-white rounded-xl border px-5 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3 ${isTetTheme ? 'border-[#D9B66F]/55' : 'border-slate-200'}`}>
        <TetCardAccent position="top-right" />
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 tracking-tight truncate">
                Tổng Quan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 font-tabular">
                Ngày {cycleProgress.currentDayNum}/{cycleProgress.totalDays}
                <span className="mx-1.5" aria-hidden="true">·</span>
                Tiến Độ Thời Gian:{' '}
                <strong className="text-emerald-700 font-semibold">{cyclePercentage}%</strong>
                <span className="mx-1.5" aria-hidden="true">·</span>
                Còn <strong className="text-slate-700 font-semibold">{remainingWorkDays}</strong> ngày làm việc
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {canEditCycle && onOpenCycleModal ? (
              <button
                type="button"
                onClick={onOpenCycleModal}
                title="Cài đặt ngày bắt đầu & kết thúc chu kỳ (Giám Sát)"
                className="h-9 px-3 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 hover:border-emerald-300 text-xs font-semibold text-emerald-900 font-tabular inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Calendar className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>
                  {formatDateToVN(activeStartDate)} – {formatDateToVN(activeEndDate)}
                </span>
                <SlidersHorizontal className="w-3 h-3 text-emerald-700 shrink-0" />
              </button>
            ) : (
              <div className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 font-tabular inline-flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {formatDateToVN(activeStartDate)} – {formatDateToVN(activeEndDate)}
                </span>
              </div>
            )}

            {isEmployeeView ? (
              <div className="h-9 px-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 inline-flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>{profileName || selectedEmployeeName}</span>
              </div>
            ) : (
              <div className="relative">
                <Users className="w-3.5 h-3.5 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  aria-label="Lọc theo nhân viên"
                  value={selectedEmployeeName}
                  onChange={(e) => onSelectEmployee?.(e.target.value)}
                  className="h-9 pl-8 pr-8 rounded-lg border border-slate-200 bg-white hover:border-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs font-semibold text-slate-800 appearance-none cursor-pointer transition-colors min-w-[185px]"
                >
                  <option value="Tất cả">Tất cả nhân viên</option>
                  {availableEmployees.map((emp) => (
                    <option key={emp} value={emp}>
                      {emp}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            )}
          </div>
        </div>

        {/* 4 Lối tắt phân hệ gọn ngay dưới bộ lọc */}
        <div className="pt-2.5 border-t border-slate-100 grid grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateToTab('chamcong', undefined, 'chamcong')}
            className="h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-emerald-50 hover:border-emerald-200 transition-colors flex items-center justify-between gap-2 cursor-pointer group"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Calendar className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-semibold text-slate-800 group-hover:text-emerald-800 truncate">
                Chấm công
              </span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateToTab('thidua')}
            className="h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-emerald-50 hover:border-emerald-200 transition-colors flex items-center justify-between gap-2 cursor-pointer group"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-md bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                <Trophy className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-semibold text-slate-800 group-hover:text-emerald-800 truncate">
                Thi đua
              </span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateToTab('chamcong', undefined, 'dichvuthitruong')}
            className="h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-emerald-50 hover:border-emerald-200 transition-colors flex items-center justify-between gap-2 cursor-pointer group"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-md bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <Store className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-semibold text-slate-800 group-hover:text-emerald-800 truncate">
                Dịch vụ
              </span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateToTab('chamcong', undefined, 'thoigianviengtham')}
            className="h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-emerald-50 hover:border-emerald-200 transition-colors flex items-center justify-between gap-2 cursor-pointer group"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-md bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Clock className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-semibold text-slate-800 group-hover:text-emerald-800 truncate">
                Viếng thăm
              </span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0" />
          </button>
        </div>
      </section>

      {/* -------------------------------------------------------------
          TẦNG 2: 4 CARD DOANH SỐ BÊN TRÁI (2 HÀNG) + DONUT BÊN PHẢI
      ------------------------------------------------------------- */}
      <section className="grid grid-cols-12 gap-3.5 items-stretch">
        {/* Bên trái: 4 Card thông tin doanh số xếp thành 2 hàng (2x2), không chú thích dưới */}
        <div className="col-span-12 xl:col-span-7 grid grid-cols-2 gap-3.5">
          {/* Card 1: Chỉ tiêu doanh số */}
          <button
            type="button"
            onClick={() => onNavigateToTab('doanhso', 'doanhso')}
            title={formatFullVND(totalTarget)}
            className="bg-white rounded-xl border border-slate-200 hover:border-emerald-300 px-5 py-5 flex items-center gap-4 text-left transition-colors cursor-pointer group shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Target className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
                Chỉ tiêu doanh số
              </div>
              <div className="text-2xl font-bold text-slate-900 font-tabular tabular-nums leading-tight mt-1 truncate">
                {formatCompactVND(totalTarget)}
              </div>
            </div>
          </button>

          {/* Card 2: Doanh số thực hiện */}
          <button
            type="button"
            onClick={() => onNavigateToTab('doanhso', 'doanhso')}
            title={formatFullVND(totalActual)}
            className="bg-white rounded-xl border border-slate-200 hover:border-emerald-300 px-5 py-5 flex items-center gap-4 text-left transition-colors cursor-pointer group shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="w-12 h-12 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
                Doanh số thực hiện
              </div>
              <div className="text-2xl font-bold text-teal-700 font-tabular tabular-nums leading-tight mt-1 truncate">
                {formatCompactVND(totalActual)}
              </div>
            </div>
          </button>

          {/* Card 3: Vượt / Còn thiếu chỉ tiêu */}
          <button
            type="button"
            onClick={() => onNavigateToTab('doanhso', 'doanhso')}
            title={isOverachieved ? `+${formatFullVND(difference)}` : `-${formatFullVND(deficit)}`}
            className="bg-white rounded-xl border border-slate-200 hover:border-emerald-300 px-5 py-5 flex items-center gap-4 text-left transition-colors cursor-pointer group shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div
              className={`w-12 h-12 rounded-xl text-white flex items-center justify-center shrink-0 ${
                isOverachieved ? 'bg-emerald-600' : 'bg-amber-500'
              }`}
            >
              {isOverachieved ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
                {isOverachieved ? 'Vượt chỉ tiêu' : 'Còn thiếu chỉ tiêu'}
              </div>
              <div
                className={`text-2xl font-bold font-tabular tabular-nums leading-tight mt-1 truncate ${
                  isOverachieved ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {isOverachieved
                  ? `+${formatCompactVND(difference)}`
                  : `-${formatCompactVND(deficit)}`}
              </div>
            </div>
          </button>

          {/* Card 4: Cần bán bình quân / ngày còn lại */}
          <button
            type="button"
            onClick={() => onNavigateToTab('doanhso', 'tiendo')}
            title={
              deficit > 0
                ? `Bình quân cần bán ${formatFullVND(dailyRequiredAmount)} / ngày trong ${remainingWorkDays} ngày làm việc`
                : `Đã đạt chỉ tiêu`
            }
            className="bg-white rounded-xl border border-slate-200 hover:border-emerald-300 px-5 py-5 flex items-center gap-4 text-left transition-colors cursor-pointer group shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="w-12 h-12 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
                Cần bán TB / ngày
              </div>
              <div
                className={`text-2xl font-bold font-tabular tabular-nums leading-tight mt-1 truncate ${
                  deficit > 0 ? 'text-slate-900' : 'text-emerald-700'
                }`}
              >
                {deficit > 0 ? (
                  <>
                    {formatCompactVND(dailyRequiredAmount)}
                    <span className="text-xs font-semibold text-slate-400 ml-1">/ ngày</span>
                  </>
                ) : (
                  'Đạt chỉ tiêu'
                )}
              </div>
            </div>
          </button>
        </div>

        {/* Bên phải: Donut cơ cấu doanh số ở giữa khung, chú thích đặt xuống phía dưới */}
        <div className="col-span-12 xl:col-span-5 bg-white rounded-xl border border-slate-200 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2 min-w-0">
              <PieChartIcon className="w-4 h-4 text-emerald-600 shrink-0" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 truncate">
                Biểu Đồ Tiến Độ Doanh Số
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToTab('doanhso', 'doanhso')}
              className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer shrink-0 inline-flex items-center gap-0.5"
            >
              <span>Chi tiết</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Donut căn giữa khung */}
          <div className="flex-1 flex items-center justify-center py-2">
            <div className="relative h-[165px] w-[170px] mx-auto">
              <ResponsiveContainer width="100%" height={165} minWidth={0}>
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={74}
                    paddingAngle={donutData.length > 1 ? 2 : 0}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {donutData.map((entry, idx) => (
                      <Cell key={`donut-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    formatter={(val: any) => formatFullVND(Number(val) || 0)}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '0.5rem',
                      fontSize: '12px',
                      boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Tỷ lệ đạt
                </span>
                <span className="text-xl font-bold text-slate-900 font-tabular leading-tight mt-0.5">
                  {salesCompletionRate.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          {/* Chú thích đặt xuống phía dưới Donut */}
          <div className="pt-2.5 border-t border-slate-100 grid grid-cols-2 gap-3">
            {donutData.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 text-xs px-1"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-semibold text-slate-700 truncate">{item.name}</span>
                </div>
                <span className="font-bold text-slate-900 font-tabular shrink-0">
                  {formatCompactVND(item.value)}{' '}
                  <span className="text-[11px] font-semibold text-slate-500">
                    ({item.pct.toFixed(1)}%)
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          TẦNG 3: BIỂU ĐỒ 9 NGÀNH HÀNG (% Ở ĐẦU CỘT) | XẾP HẠNG NHÂN VIÊN
      ------------------------------------------------------------- */}
      <section className="grid grid-cols-12 gap-3.5 items-stretch">
        {/* Bên trái: Biểu đồ Tiến độ 9 ngành hàng (có % trên đầu cột, không còn nút Ngày bán/Ngành hàng) */}
        <div className="col-span-12 xl:col-span-6 bg-white rounded-xl border border-slate-200 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="min-w-0">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 truncate">
                Tiến Độ Các Ngành Hàng
              </h3>
              <p className="text-[11px] text-slate-500 font-tabular mt-0.5 truncate">
                {sectorsOnPace}/{totalSectorsCount} ngành đạt tiến độ thời gian {cyclePercentage}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToTab('doanhso', 'tiendo')}
              className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer shrink-0 inline-flex items-center gap-0.5"
            >
              <span>Số bán chi tiết</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 min-h-[295px] w-full pt-3 flex items-center">
            <ResponsiveContainer width="100%" height={295} minWidth={0}>
              <BarChart
                data={sectorChartData}
                margin={{ top: 24, right: 10, left: -14, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#334155', fontSize: 11, fontWeight: 600 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748b', fontSize: 10 }}
                  domain={[
                    0,
                    (dataMax: number) =>
                      Math.max(100, Math.ceil(Math.max(dataMax || 0, cyclePercentage) / 20) * 20),
                  ]}
                  tickFormatter={(v) => `${v}%`}
                />
                <RechartsTooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const d = payload[0]?.payload;
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-lg text-xs">
                        <div className="font-bold text-slate-900 mb-1">Ngành {d?.name}</div>
                        <div className="text-emerald-700 font-tabular font-semibold">
                          Hoàn thành: {formatPercent(d?.completionRate)}
                        </div>
                        <div className="text-slate-600 font-tabular mt-0.5">
                          Đạt: {Number(d?.actual || 0).toFixed(2)} / {Number(d?.target || 0).toFixed(2)}
                        </div>
                      </div>
                    );
                  }}
                />
                {cyclePercentage > 0 && (
                  <ReferenceLine
                    y={cyclePercentage}
                    stroke="#0f766e"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                  />
                )}
                <Bar
                  dataKey="completionRate"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={32}
                  isAnimationActive={false}
                >
                  {sectorChartData.map((entry, idx) => (
                    <Cell key={`sec-bar-${idx}`} fill={entry.fill} />
                  ))}
                  <LabelList
                    dataKey="completionRate"
                    content={(props: any) => {
                      const x = Number(props?.x);
                      const y = Number(props?.y);
                      const width = Number(props?.width);
                      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width)) {
                        return null;
                      }
                      const val = Number(props?.value || 0);
                      return (
                        <text
                          x={x + width / 2}
                          y={y - 6}
                          textAnchor="middle"
                          fill="#1e293b"
                          stroke="#ffffff"
                          strokeWidth={3}
                          paintOrder="stroke"
                          fontSize={11}
                          fontWeight={700}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {`${val.toFixed(1)}%`}
                        </text>
                      );
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bên phải: Xếp hạng doanh số nhân viên */}
        <div className="col-span-12 xl:col-span-6 bg-white rounded-xl border border-slate-200 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="min-w-0">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 truncate">
                Xếp hạng doanh số nhân viên
              </h3>
              <p className="text-[11px] text-slate-500 font-tabular mt-0.5 truncate">
                {employeesOnPaceCount}/{rankedEmployees.length} nhân viên kịp tiến độ {cyclePercentage}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToTab('doanhso', 'doanhso')}
              className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer shrink-0 inline-flex items-center gap-0.5"
            >
              <span>Bảng chi tiết</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {rankedEmployees.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 py-8">
              Chưa có dữ liệu doanh số nhân viên.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 pt-1">
              {rankedEmployees.map((emp, idx) => {
                const isOnPace = emp.targetVal > 0 && emp.completionRate >= cyclePercentage;
                const isNearPace =
                  !isOnPace && emp.targetVal > 0 && emp.completionRate >= cyclePercentage * 0.75;
                const barColor = isOnPace
                  ? 'bg-emerald-500'
                  : isNearPace
                    ? 'bg-amber-500'
                    : 'bg-rose-500';
                const textColor = isOnPace
                  ? 'text-emerald-700'
                  : isNearPace
                    ? 'text-amber-700'
                    : 'text-rose-700';
                const rankBg =
                  idx === 0
                    ? 'bg-emerald-600 text-white'
                    : idx === 1
                      ? 'bg-teal-600 text-white'
                      : idx === 2
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 text-slate-600';
                const isSelected =
                  selectedEmployeeName !== 'Tất cả' &&
                  normCompare(selectedEmployeeName) === normCompare(emp.name);
                const interactive = !isEmployeeView && !!onSelectEmployee;
                const barWidthPct = Math.min(
                  100,
                  Math.max(emp.completionRate > 0 ? 3 : 0, emp.completionRate)
                );

                const rowContent = (
                  <div className="grid grid-cols-[144px_minmax(120px,1fr)_118px] items-center gap-2.5">
                    {/* 1. Hạng + Tên Nhân Viên */}
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-md text-[10px] font-bold font-tabular flex items-center justify-center shrink-0 ${rankBg}`}
                      >
                        {idx + 1}
                      </span>
                      <span
                        title={emp.cleanName}
                        className={`text-xs font-semibold truncate ${
                          isSelected ? 'text-emerald-800 font-bold' : 'text-slate-800'
                        }`}
                      >
                        {emp.cleanName}
                      </span>
                    </div>

                    {/* 2. Thanh Biểu Đồ (rộng hơn, % nằm trong thanh) */}
                    <div className="relative h-6 w-full bg-slate-100 rounded-md ring-1 ring-inset ring-slate-200 overflow-hidden">
                      <div
                        className={`absolute inset-y-0 left-0 rounded-md transition-all duration-300 ${barColor}`}
                        style={{ width: `${barWidthPct}%` }}
                      />
                      <span
                        className={`absolute inset-y-0 z-10 flex items-center text-[11px] font-bold font-tabular tabular-nums whitespace-nowrap pointer-events-none ${
                          barWidthPct >= 28
                            ? 'left-0 justify-center text-white'
                            : `pl-1.5 ${textColor}`
                        }`}
                        style={
                          barWidthPct >= 28
                            ? { width: `${barWidthPct}%` }
                            : { left: `${barWidthPct}%` }
                        }
                      >
                        {formatPercent(emp.completionRate)}
                      </span>
                      {cyclePercentage > 0 && cyclePercentage < 100 && (
                        <div
                          className="absolute top-0 bottom-0 z-20 w-0.5 bg-slate-800/70 pointer-events-none"
                          style={{ left: `${cyclePercentage}%` }}
                          title={`Tiến độ thời gian ${cyclePercentage}%`}
                        />
                      )}
                    </div>

                    {/* 3. Thực Hiện / Chỉ Tiêu */}
                    <div className="text-right text-[11px] font-semibold font-tabular tabular-nums text-slate-700 whitespace-nowrap">
                      <span className="text-slate-900 font-bold">
                        {formatCompactVND(emp.actualVal)}
                      </span>
                      <span className="text-slate-400 mx-0.5">/</span>
                      <span className="text-slate-500">{formatCompactVND(emp.targetVal)}</span>
                    </div>
                  </div>
                );

                return interactive ? (
                  <button
                    key={emp.name}
                    type="button"
                    onClick={() => onSelectEmployee?.(isSelected ? 'Tất cả' : emp.name)}
                    title={
                      isSelected
                        ? 'Bấm để xem lại toàn đội'
                        : `Bấm để lọc dữ liệu của ${emp.cleanName}`
                    }
                    className={`w-full text-left py-2 px-1.5 rounded-lg transition-colors cursor-pointer ${
                      isSelected ? 'bg-emerald-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    {rowContent}
                  </button>
                ) : (
                  <div key={emp.name} className="py-2 px-1">
                    {rowContent}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* -------------------------------------------------------------
          TẦNG 4: 4 CARD VẬN HÀNH & THI ĐUA
          (KÍCH HOẠT | TRƯNG BÀY TRẢ PHÍ | TRƯNG BÀY TỰ NHIÊN | CHƯƠNG TRÌNH THI ĐUA)
      ------------------------------------------------------------- */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Card 1: Kích hoạt khách hàng (bỏ Tổng lượt đạt 3N+4N, tên tiêu chí in đậm) */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 truncate">
              Kích hoạt khách hàng
            </h3>
            <button
              type="button"
              onClick={() => onNavigateToTab('kichhoat')}
              className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer shrink-0 inline-flex items-center gap-0.5"
            >
              <span>Chi tiết</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs mt-1 flex-1 flex flex-col justify-start">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">Kích hoạt 3 ngành</span>
              <div className="font-tabular flex items-center gap-1.5 shrink-0">
                <span className="font-bold text-slate-900">
                  {activationSummary.t3ActualTotal}/{activationSummary.t3TargetTotal}
                </span>
                <span className="text-[11px] font-semibold text-emerald-700 w-12 text-right">
                  ({formatPercent(t3Percentage)})
                </span>
              </div>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">Kích hoạt 4 ngành</span>
              <div className="font-tabular flex items-center gap-1.5 shrink-0">
                <span className="font-bold text-slate-900">
                  {activationSummary.t4ActualTotal}/{activationSummary.t4TargetTotal}
                </span>
                <span className="text-[11px] font-semibold text-teal-700 w-12 text-right">
                  ({formatPercent(t4Percentage)})
                </span>
              </div>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">KH đạt chuẩn</span>
              <div className="font-tabular flex items-center gap-1.5 shrink-0">
                <span className="font-bold text-slate-900">
                  {activationSummary.khActualTotal}/{activationSummary.khTargetTotal}
                </span>
                <span className="text-[11px] font-semibold text-slate-600 w-12 text-right">
                  ({formatPercent(khPercentage)})
                </span>
              </div>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">KH Horeca</span>
              <div className="font-tabular flex items-center gap-1.5 shrink-0">
                {showHRC && activationSummary.khmTargetTotal > 0 ? (
                  <>
                    <span className="font-bold text-slate-900">
                      {activationSummary.khmActualTotal}/{activationSummary.khmTargetTotal}
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-700 w-12 text-right">
                      ({formatPercent(khmPercentage)})
                    </span>
                  </>
                ) : (
                  <span className="text-slate-400 font-medium">Không áp dụng</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Trưng bày trả phí (tách riêng, tên tiêu chí in đậm, bỏ Tỷ lệ trưng bày tổng hợp) */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 truncate">
              Trưng bày trả phí
            </h3>
            <button
              type="button"
              onClick={() => onNavigateToTab('trungbay')}
              className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer shrink-0 inline-flex items-center gap-0.5"
            >
              <span>Chi tiết</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs mt-1 flex-1 flex flex-col justify-start">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">Điểm bán tham gia</span>
              <span className="font-bold text-slate-900 font-tabular">
                {cttbSummary.totalParticipants.toLocaleString('vi-VN')}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">Điểm bán đạt</span>
              <span className="font-bold text-emerald-700 font-tabular">
                {cttbSummary.totalAchieved.toLocaleString('vi-VN')}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">Tỷ lệ đạt</span>
              <span className="font-bold text-emerald-700 font-tabular">
                {formatPercent(cttbSummary.rate)}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">Chưa có ảnh</span>
              <span
                className={`font-bold font-tabular ${
                  cttbSummary.totalNoPhotos > 0 ? 'text-rose-600' : 'text-slate-500'
                }`}
              >
                {cttbSummary.totalNoPhotos.toLocaleString('vi-VN')}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Trưng bày tự nhiên (tách riêng, tên tiêu chí in đậm) */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 truncate">
              Trưng bày tự nhiên
            </h3>
            <button
              type="button"
              onClick={() => onNavigateToTab('trungbay')}
              className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer shrink-0 inline-flex items-center gap-0.5"
            >
              <span>Chi tiết</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs mt-1 flex-1 flex flex-col justify-start">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">Điểm bán tham gia</span>
              <span className="font-bold text-slate-900 font-tabular">
                {tuNhienSummary.khThamGia.toLocaleString('vi-VN')}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">Điểm bán đạt</span>
              <span className="font-bold text-teal-700 font-tabular">
                {tuNhienSummary.khDat.toLocaleString('vi-VN')}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">Tỷ lệ đạt</span>
              <span className="font-bold text-teal-700 font-tabular">
                {formatPercent(tuNhienSummary.rate)}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">Chưa có ảnh</span>
              <span
                className={`font-bold font-tabular ${
                  tuNhienSummary.khKhongBoAnh > 0 ? 'text-orange-600' : 'text-slate-500'
                }`}
              >
                {tuNhienSummary.khKhongBoAnh.toLocaleString('vi-VN')}
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Chương trình thi đua (đồng nhất bố cục hàng tiêu chí với các card khác) */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 truncate">
              Chương trình thi đua
            </h3>
            <button
              type="button"
              onClick={() => onNavigateToTab('thidua')}
              className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer shrink-0 inline-flex items-center gap-0.5"
            >
              <span>Chi tiết</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs mt-1 flex-1 flex flex-col justify-start">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">
                {selectedEmpThiDua ? 'Thưởng cá nhân' : 'Tổng thưởng đội'}
              </span>
              <span
                className="font-bold text-amber-700 font-tabular shrink-0"
                title={formatFullVND(activeBonusValue)}
              >
                {formatCompactVND(activeBonusValue)}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">
                {selectedEmpThiDua ? 'CT đã đạt' : 'NV có thưởng'}
              </span>
              <span className="font-bold text-emerald-700 font-tabular shrink-0">
                {selectedEmpThiDua
                  ? `${selectedEmpThiDua.completedCount}/${activeCompetitionsCount} CT`
                  : `${thiDuaSummary.rewardedEmpCount}/${thiDuaSummary.totalEmployees} NV`}
              </span>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">CT đang chạy</span>
              <span className="font-bold text-slate-900 font-tabular shrink-0">
                {activeCompetitionsCount} chương trình
              </span>
            </div>

            {activeCompetitions.length > 0 ? (
              activeCompetitions.slice(0, 3).map((prog, idx) => (
                <button
                  key={prog.id}
                  type="button"
                  onClick={() => onNavigateToTab('thidua')}
                  className="w-full py-2 flex items-center justify-between gap-2 text-left hover:text-emerald-700 transition-colors cursor-pointer group"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[11px] font-bold text-slate-400 font-tabular shrink-0">
                      {idx + 1}.
                    </span>
                    <span className="font-medium text-slate-700 group-hover:text-emerald-800 truncate">
                      {prog.title}
                    </span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0" />
                </button>
              ))
            ) : (
              <div className="py-2.5 text-slate-400 text-center">
                Không có chương trình thi đua đang bật.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
