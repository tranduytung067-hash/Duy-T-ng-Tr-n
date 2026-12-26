import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Info } from 'lucide-react';
import { GrowthRow } from '../types';
import { useAppTheme } from '../theme/themeConfig';

export interface GrowthTableViewProps {
  visibleRows: GrowthRow[];
  totalRow: GrowthRow;
  growthMetric: 'sanLuong' | 'doanhSo' | 'all';
  collapsedGroups: string[];
  onToggleCollapse: (normParentKey: string) => void;
  growthSearchTerm: string;
  formatQuantity: (val: number) => string;
  formatRevenue: (val: number) => string;
  formatGrowthPct: (val: number) => string;
  toProperCase: (val: string) => string;
  getParentGroup: (nhomName: string) => string | null;
  isParentRow: (nhomName: string) => boolean;
  normalizeGroupNameForCollapse: (nhomName: string) => string;
}

/**
 * Formats revenue into a compact, human-readable format for mobile screens.
 * E.g. 1,250,000,000 -> "1.25 Tỷ", 120,000,000 -> "120 Tr", 15,400,000 -> "15.4 Tr".
 * Prevents overflowing 12-digit strings into cell borders on phone displays.
 */
export const formatCompactRevenue = (num: number | string | null | undefined): string => {
  if (num === undefined || num === null || num === '' || num === 'Trống') return '0';
  const val = typeof num === 'number' ? num : parseFloat(String(num).replace(/[^0-9.-]/g, ''));
  if (isNaN(val) || val === 0) return '0';
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';

  if (abs >= 1_000_000_000) {
    const inTy = abs / 1_000_000_000;
    return `${sign}${inTy >= 100 ? inTy.toFixed(0) : inTy >= 10 ? inTy.toFixed(1) : inTy.toFixed(2)} Tỷ`;
  }
  if (abs >= 1_000_000) {
    const inTr = abs / 1_000_000;
    return `${sign}${inTr >= 100 ? inTr.toFixed(0) : inTr >= 10 ? inTr.toFixed(1) : inTr.toFixed(1)} Tr`;
  }
  return Math.round(val).toLocaleString('en-US');
};

export const GrowthTableView: React.FC<GrowthTableViewProps> = ({
  visibleRows,
  growthMetric,
  collapsedGroups,
  onToggleCollapse,
  formatQuantity,
  formatRevenue,
  formatGrowthPct,
  toProperCase,
  getParentGroup,
  isParentRow,
  normalizeGroupNameForCollapse,
}) => {
  const { isTetTheme } = useAppTheme();
  // Mobile revenue display toggle: compact ('Tr / Tỷ') vs full raw digits
  const [revenueDisplayMode, setRevenueDisplayMode] = useState<'compact' | 'full'>('compact');

  const getRevenueString = (val: number) => {
    if (revenueDisplayMode === 'compact') {
      return formatCompactRevenue(val);
    }
    return formatRevenue(val);
  };

  return (
    <div className="space-y-3">
      {/* Quick Option Bar for Revenue Display */}
      {(growthMetric === 'doanhSo' || growthMetric === 'all') && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm px-1">
          <span className="text-slate-600 font-medium hidden sm:inline">
            Số liệu được tự động căn chỉnh vừa vặn màn hình
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <span className="text-slate-700 font-semibold text-xs sm:text-sm">Hiển thị doanh số:</span>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setRevenueDisplayMode('compact')}
                className={`min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  revenueDisplayMode === 'compact'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
                title="Rút gọn Tr / Tỷ để trình chiếu gọn, không tràn màn hình"
              >
                Tr / Tỷ
              </button>
              <button
                type="button"
                onClick={() => setRevenueDisplayMode('full')}
                className={`min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  revenueDisplayMode === 'full'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
                title="Hiển thị đầy đủ số VNĐ"
              >
                Số đầy đủ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MOBILE-OPTIMIZED VIEW (Full-width, zero horizontal scroll)                */}
      {/* ========================================================================= */}
      <div className={`block md:hidden bg-white rounded-xl border overflow-hidden w-full ${isTetTheme ? 'border-[#D9B66F]/55 shadow-[0_2px_10px_rgba(217,182,111,0.08)]' : 'border-slate-200'}`}>
        <div className="w-full overflow-x-hidden">
          {visibleRows && visibleRows.length > 0 ? (
            growthMetric === 'all' ? (
              /* Mobile Full-Width Layout for Both Sản Lượng & Doanh Số (zero horizontal scroll) */
              <div className="divide-y divide-slate-200 w-full">
                {visibleRows.map((row, idx) => {
                  const isTotalRow = row.nhomSanPham === 'TỔNG CÁC NGÀNH HÀNG';
                  const parent = getParentGroup(row.nhomSanPham);
                  const isChild = !!parent;
                  const isParent = isParentRow(row.nhomSanPham);
                  const normParentKey = normalizeGroupNameForCollapse(row.nhomSanPham);
                  const isCollapsed = collapsedGroups.includes(normParentKey);

                  let rowBg = 'bg-white';
                  let nameStyle = 'text-slate-800 font-semibold text-xs leading-snug';
                  if (isTotalRow) {
                    rowBg = 'app-table-total bg-slate-100 border-t-2 border-slate-300';
                    nameStyle = 'text-slate-900 font-extrabold text-[13px] leading-snug';
                  } else if (isParent || (!isChild && !isTotalRow)) {
                    rowBg = 'bg-slate-50/90';
                    nameStyle = 'text-slate-900 font-bold text-xs leading-snug';
                  } else if (isChild) {
                    rowBg = 'bg-white';
                    nameStyle = 'text-slate-700 font-medium text-[11.5px] leading-snug';
                  }

                  const isSlPos = row.tiLeTangTruongSanLuong > 0;
                  const isSlNeg = row.tiLeTangTruongSanLuong < 0;
                  const slColor = isSlPos ? 'text-emerald-700' : isSlNeg ? 'text-rose-600' : 'text-slate-600';

                  const isDsPos = row.tiLeTangTruongDoanhSo > 0;
                  const isDsNeg = row.tiLeTangTruongDoanhSo < 0;
                  const dsColor = isDsPos ? 'text-emerald-700' : isDsNeg ? 'text-rose-600' : 'text-slate-600';

                  const valSizeClass = revenueDisplayMode === 'full' ? 'text-[10.5px] min-[390px]:text-[11px]' : 'text-[11.5px]';

                  return (
                    <div key={`mob-all-${idx}`} className={`${rowBg} px-3 py-2.5 space-y-2 w-full`}>
                      {/* Header row: Product Group Name + Collapse/Expand */}
                      <div className={`flex items-center justify-between gap-2 ${isChild ? 'pl-2.5 border-l-2 border-emerald-200' : ''}`}>
                        <span className={`${nameStyle} break-words min-w-0`} title={row.nhomSanPham}>
                          {toProperCase(row.nhomSanPham)}
                        </span>
                        {isParent && (
                          <button
                            type="button"
                            onClick={() => onToggleCollapse(normParentKey)}
                            className="min-w-[36px] min-h-[36px] -my-1.5 -mr-1.5 flex items-center justify-center cursor-pointer shrink-0"
                            aria-label={isCollapsed ? `Mở rộng ${toProperCase(row.nhomSanPham)}` : `Thu gọn ${toProperCase(row.nhomSanPham)}`}
                            title={isCollapsed ? 'Mở rộng' : 'Thu gọn'}
                          >
                            <span className="w-6 h-6 rounded-md border border-slate-200 bg-white text-slate-600 flex items-center justify-center">
                              {isCollapsed ? (
                                <ChevronRight className="w-3.5 h-3.5 text-emerald-700" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-emerald-700" />
                              )}
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Metric Blocks */}
                      <div className={`space-y-1.5 ${isChild ? 'pl-2.5 border-l-2 border-emerald-100' : ''}`}>
                        {/* Sản Lượng (Tấn) */}
                        <div className={`rounded-lg px-2 py-1.5 border ${isTotalRow ? 'bg-white border-slate-200' : 'bg-slate-50/70 border-slate-100'}`}>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                              Sản lượng (Tấn)
                            </span>
                            <span className={`text-[11px] font-extrabold font-tabular tabular-nums ${slColor}`}>
                              {formatGrowthPct(row.tiLeTangTruongSanLuong)}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 font-tabular tabular-nums">
                            <div className="min-w-0">
                              <div className="text-[9.5px] font-medium text-slate-400">2025</div>
                              <div className={`${valSizeClass} font-semibold text-slate-700 break-words`}>
                                {formatQuantity(row.sanLuong2025)}
                              </div>
                            </div>
                            <div className="min-w-0 text-center">
                              <div className="text-[9.5px] font-medium text-slate-400">2026</div>
                              <div className={`${valSizeClass} font-bold text-slate-950 break-words`}>
                                {formatQuantity(row.sanLuong2026)}
                              </div>
                            </div>
                            <div className="min-w-0 text-right">
                              <div className="text-[9.5px] font-medium text-slate-400">Tăng / giảm</div>
                              <div className={`${valSizeClass} font-bold ${slColor} break-words`}>
                                {row.tangGiamSanLuong > 0 ? '+' : ''}{formatQuantity(row.tangGiamSanLuong)}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Doanh Số (VNĐ) */}
                        <div className={`rounded-lg px-2 py-1.5 border ${isTotalRow ? 'bg-white border-slate-200' : 'bg-emerald-50/40 border-emerald-100/80'}`}>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-800/80">
                              Doanh số (VNĐ)
                            </span>
                            <span className={`text-[11px] font-extrabold font-tabular tabular-nums ${dsColor}`}>
                              {formatGrowthPct(row.tiLeTangTruongDoanhSo)}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 font-tabular tabular-nums">
                            <div className="min-w-0">
                              <div className="text-[9.5px] font-medium text-slate-400">2025</div>
                              <div className={`${valSizeClass} font-semibold text-teal-800 break-words leading-tight`}>
                                {getRevenueString(row.doanhSo2025)}
                              </div>
                            </div>
                            <div className="min-w-0 text-center">
                              <div className="text-[9.5px] font-medium text-slate-400">2026</div>
                              <div className={`${valSizeClass} font-bold text-emerald-900 break-words leading-tight`}>
                                {getRevenueString(row.doanhSo2026)}
                              </div>
                            </div>
                            <div className="min-w-0 text-right">
                              <div className="text-[9.5px] font-medium text-slate-400">Tăng / giảm</div>
                              <div className={`${valSizeClass} font-bold ${dsColor} break-words leading-tight`}>
                                {row.tangGiamDoanhSo > 0 ? '+' : ''}{getRevenueString(row.tangGiamDoanhSo)}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Mobile Full-Width Layout for Single Metric (Sản Lượng OR Doanh Số, zero horizontal scroll) */
              <div className="w-full">
                <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700 select-none">
                  <span>Nhóm sản phẩm</span>
                  <span>{growthMetric === 'sanLuong' ? 'Tăng trưởng (Tấn)' : 'Tăng trưởng (VNĐ)'}</span>
                </div>
                <div className="divide-y divide-slate-200">
                  {visibleRows.map((row, idx) => {
                    const isTotalRow = row.nhomSanPham === 'TỔNG CÁC NGÀNH HÀNG';
                    const parent = getParentGroup(row.nhomSanPham);
                    const isChild = !!parent;
                    const isParent = isParentRow(row.nhomSanPham);
                    const normParentKey = normalizeGroupNameForCollapse(row.nhomSanPham);
                    const isCollapsed = collapsedGroups.includes(normParentKey);

                    let rowBg = 'bg-white';
                    let nameStyle = 'text-slate-800 font-semibold text-xs leading-snug';
                    if (isTotalRow) {
                      rowBg = 'app-table-total bg-slate-100 border-t-2 border-slate-300';
                      nameStyle = 'text-slate-900 font-extrabold text-[13px] leading-snug';
                    } else if (isParent || (!isChild && !isTotalRow)) {
                      rowBg = 'bg-slate-50/90';
                      nameStyle = 'text-slate-900 font-bold text-xs leading-snug';
                    } else if (isChild) {
                      rowBg = 'bg-white';
                      nameStyle = 'text-slate-700 font-medium text-[11.5px] leading-snug';
                    }

                    const isDoanhSo = growthMetric === 'doanhSo';
                    const val2025 = isDoanhSo ? row.doanhSo2025 : row.sanLuong2025;
                    const val2026 = isDoanhSo ? row.doanhSo2026 : row.sanLuong2026;
                    const changeVal = isDoanhSo ? row.tangGiamDoanhSo : row.tangGiamSanLuong;
                    const pctVal = isDoanhSo ? row.tiLeTangTruongDoanhSo : row.tiLeTangTruongSanLuong;

                    const isPositive = pctVal > 0;
                    const isNegative = pctVal < 0;
                    const pctColor = isPositive ? 'text-emerald-700' : isNegative ? 'text-rose-600' : 'text-slate-600';
                    const changeColor = changeVal > 0 ? 'text-emerald-700' : changeVal < 0 ? 'text-rose-600' : 'text-slate-500';
                    const badgeClass = isPositive
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : isNegative
                        ? 'bg-rose-50 text-rose-600 border-rose-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200';

                    const str2025 = isDoanhSo ? getRevenueString(val2025) : formatQuantity(val2025);
                    const str2026 = isDoanhSo ? getRevenueString(val2026) : formatQuantity(val2026);
                    const strChange = isDoanhSo ? getRevenueString(changeVal) : formatQuantity(changeVal);
                    const valSizeClass = isDoanhSo && revenueDisplayMode === 'full' ? 'text-[10.5px] min-[390px]:text-[11px]' : 'text-xs';

                    return (
                      <div key={`mob-single-${idx}`} className={`${rowBg} px-3 py-2.5 space-y-2 w-full`}>
                        {/* Top line: Product Group Name + Growth % */}
                        <div className={`flex items-center justify-between gap-2 ${isChild ? 'pl-2.5 border-l-2 border-emerald-200' : ''}`}>
                          <div className="flex items-center gap-1 min-w-0 flex-1">
                            <span className={`${nameStyle} break-words min-w-0`} title={row.nhomSanPham}>
                              {toProperCase(row.nhomSanPham)}
                            </span>
                            {isParent && (
                              <button
                                type="button"
                                onClick={() => onToggleCollapse(normParentKey)}
                                className="min-w-[36px] min-h-[36px] -my-1.5 flex items-center justify-center cursor-pointer shrink-0"
                                aria-label={isCollapsed ? `Mở rộng ${toProperCase(row.nhomSanPham)}` : `Thu gọn ${toProperCase(row.nhomSanPham)}`}
                                title={isCollapsed ? 'Mở rộng' : 'Thu gọn'}
                              >
                                <span className="w-6 h-6 rounded-md border border-slate-200 bg-white text-slate-600 flex items-center justify-center">
                                  {isCollapsed ? (
                                    <ChevronRight className="w-3.5 h-3.5 text-emerald-700" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5 text-emerald-700" />
                                  )}
                                </span>
                              </button>
                            )}
                          </div>
                          <span className={`px-2 py-0.5 rounded-md border text-[11px] font-extrabold font-tabular tabular-nums shrink-0 ${badgeClass} ${pctColor}`}>
                            {formatGrowthPct(pctVal)}
                          </span>
                        </div>

                        {/* Bottom line: 3-column full-width metrics */}
                        <div className={`grid grid-cols-3 gap-1.5 font-tabular tabular-nums ${isChild ? 'pl-2.5 border-l-2 border-emerald-100' : ''}`}>
                          <div className="min-w-0">
                            <div className="text-[10px] font-medium text-slate-400">Năm 2025</div>
                            <div
                              className={`${valSizeClass} ${isTotalRow ? 'font-bold text-slate-900' : 'font-semibold text-slate-700'} break-words leading-tight`}
                              title={isDoanhSo ? `${formatRevenue(val2025)} VNĐ` : `${formatQuantity(val2025)} Tấn`}
                            >
                              {str2025}
                            </div>
                          </div>
                          <div className="min-w-0 text-center">
                            <div className="text-[10px] font-medium text-slate-400">Năm 2026</div>
                            <div
                              className={`${valSizeClass} font-bold text-slate-950 break-words leading-tight`}
                              title={isDoanhSo ? `${formatRevenue(val2026)} VNĐ` : `${formatQuantity(val2026)} Tấn`}
                            >
                              {str2026}
                            </div>
                          </div>
                          <div className="min-w-0 text-right">
                            <div className="text-[10px] font-medium text-slate-400">Tăng / giảm</div>
                            <div
                              className={`${valSizeClass} font-bold ${changeColor} break-words leading-tight`}
                              title={`Thay đổi: ${changeVal > 0 ? '+' : ''}${isDoanhSo ? formatRevenue(changeVal) : formatQuantity(changeVal)}${!isDoanhSo ? ' Tấn' : ''}`}
                            >
                              {changeVal > 0 ? '+' : ''}{strChange}{!isDoanhSo ? ' T' : ''}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          ) : (
            <div className="py-8 px-4 text-center text-slate-500 font-medium text-xs">
              <Info className="w-5 h-5 mx-auto mb-1.5 text-slate-400" />
              Không tìm thấy nhóm sản phẩm trùng khớp.
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* DESKTOP TABLE (Presentation-sized 5 or 9 column layout, zero horizontal scroll) */}
      {/* ========================================================================= */}
      <div className={`hidden md:block bg-white rounded-xl border overflow-hidden w-full ${isTetTheme ? 'border-[#D9B66F]/55 shadow-[0_2px_10px_rgba(217,182,111,0.08)]' : 'border-slate-200'}`}>
        {growthMetric === 'all' ? (
          /* Desktop 9-Column Comparative Table */
          <table className="app-data-table w-full text-left border-collapse table-fixed">
            <colgroup>
              <col className="w-[22%]" />
              <col className="w-[9.75%]" />
              <col className="w-[9.75%]" />
              <col className="w-[9.75%]" />
              <col className="w-[9.75%]" />
              <col className="w-[9.75%]" />
              <col className="w-[9.75%]" />
              <col className="w-[9.75%]" />
              <col className="w-[9.75%]" />
            </colgroup>
            <thead>
              <tr className={`border-b border-slate-200 font-bold text-slate-700 select-none bg-slate-50 ${revenueDisplayMode === 'full' ? 'text-xs xl:text-[13px]' : 'text-[13px] lg:text-[14px]'}`}>
                <th
                  className={`py-3 px-3 text-left align-middle text-slate-700 font-bold ${revenueDisplayMode === 'full' ? 'text-xs xl:text-[13px]' : 'text-[13px] lg:text-[14px]'}`}
                  rowSpan={2}
                >
                  Nhóm sản phẩm
                </th>
                <th
                  className={`py-2.5 px-2 text-center text-slate-700 font-bold border-b border-slate-200 ${revenueDisplayMode === 'full' ? 'text-xs xl:text-[13px]' : 'text-[13px] lg:text-[14px]'}`}
                  colSpan={4}
                >
                  Sản Lượng
                </th>
                <th
                  className={`py-2.5 px-3 text-center text-slate-700 font-bold border-b border-slate-200 border-l-2! border-l-slate-300! ${revenueDisplayMode === 'full' ? 'text-xs xl:text-[13px]' : 'text-[13px] lg:text-[14px]'}`}
                  colSpan={4}
                >
                  Doanh Số
                </th>
              </tr>
              <tr className={`border-b border-slate-200 font-bold text-slate-700 select-none bg-slate-50 ${revenueDisplayMode === 'full' ? 'text-xs xl:text-[13px]' : 'text-[13px] lg:text-[14px]'}`}>
                <th className="py-2 px-1.5 lg:px-2 text-right whitespace-nowrap">Năm 2025</th>
                <th className="py-2 px-1.5 lg:px-2 text-right whitespace-nowrap">Năm 2026</th>
                <th className="py-2 px-1.5 lg:px-2 text-right whitespace-nowrap">Tăng / giảm</th>
                <th className="py-2 px-1.5 lg:px-2 text-right whitespace-nowrap">% Tăng trưởng</th>
                <th className="py-2 px-1.5 lg:px-2 text-right whitespace-nowrap border-l-2! border-l-slate-300!">Năm 2025</th>
                <th className="py-2 px-1.5 lg:px-2 text-right whitespace-nowrap">Năm 2026</th>
                <th className="py-2 px-1.5 lg:px-2 text-right whitespace-nowrap">Tăng / giảm</th>
                <th className="py-2 px-2 lg:px-3 text-right whitespace-nowrap">% Tăng trưởng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {visibleRows && visibleRows.length > 0 ? (
                visibleRows.map((row, idx) => {
                  const isTotalRow = row.nhomSanPham === 'TỔNG CÁC NGÀNH HÀNG';
                  const parent = getParentGroup(row.nhomSanPham);
                  const isChild = !!parent;
                  const isParent = isParentRow(row.nhomSanPham);
                  const normParentKey = normalizeGroupNameForCollapse(row.nhomSanPham);
                  const isCollapsed = collapsedGroups.includes(normParentKey);

                  const headerTotalSize = revenueDisplayMode === 'full' ? 'text-xs xl:text-[13px]' : 'text-[13px] lg:text-[14px]';
                  const bodySizeClass = revenueDisplayMode === 'full' ? 'text-[11px] xl:text-xs' : 'text-xs lg:text-[13px]';

                  let rowClass = 'bg-white hover:bg-slate-50 transition-colors';
                  let groupNameColorClass = `text-slate-800 font-medium ${bodySizeClass}`;
                  let numberColorClass = `text-slate-800 font-tabular tabular-nums whitespace-nowrap ${bodySizeClass}`;
                  let revNumberColorClass = `text-slate-800 font-tabular tabular-nums whitespace-nowrap ${bodySizeClass}`;

                  if (isTotalRow) {
                    rowClass = 'app-table-total bg-slate-100 hover:bg-slate-200/60 transition-colors border-t-2 border-slate-300';
                    groupNameColorClass = `text-slate-900 font-bold ${headerTotalSize}`;
                    numberColorClass = `text-slate-900 font-bold font-tabular tabular-nums whitespace-nowrap ${headerTotalSize}`;
                    revNumberColorClass = `text-slate-900 font-bold font-tabular tabular-nums whitespace-nowrap ${headerTotalSize}`;
                  } else if (isParent || (!isChild && !isTotalRow)) {
                    rowClass = 'bg-slate-50/70 hover:bg-slate-100/70 transition-colors';
                    groupNameColorClass = `text-slate-900 font-bold ${bodySizeClass}`;
                    numberColorClass = `text-slate-900 font-bold font-tabular tabular-nums whitespace-nowrap ${bodySizeClass}`;
                    revNumberColorClass = `text-slate-900 font-bold font-tabular tabular-nums whitespace-nowrap ${bodySizeClass}`;
                  } else if (isChild) {
                    rowClass = 'bg-white hover:bg-slate-50 transition-colors';
                    groupNameColorClass = `text-slate-700 font-medium ${bodySizeClass}`;
                    numberColorClass = `text-slate-700 font-medium font-tabular tabular-nums whitespace-nowrap ${bodySizeClass}`;
                    revNumberColorClass = `text-slate-700 font-medium font-tabular tabular-nums whitespace-nowrap ${bodySizeClass}`;
                  }

                  const slChangeVal = row.tangGiamSanLuong;
                  const isSlPositive = slChangeVal > 0;
                  const isSlNegative = slChangeVal < 0;
                  const slChangeColor = isSlPositive
                    ? 'text-emerald-700 font-semibold'
                    : isSlNegative
                      ? 'text-rose-600 font-semibold'
                      : 'text-slate-600';

                  const slPctVal = row.tiLeTangTruongSanLuong;
                  const slPctColor =
                    slPctVal > 0
                      ? 'text-emerald-700'
                      : slPctVal < 0
                        ? 'text-rose-600'
                        : 'text-slate-600';

                  const dsChangeVal = row.tangGiamDoanhSo;
                  const isDsPositive = dsChangeVal > 0;
                  const isDsNegative = dsChangeVal < 0;
                  const dsChangeColor = isDsPositive
                    ? 'text-emerald-700 font-semibold'
                    : isDsNegative
                      ? 'text-rose-600 font-semibold'
                      : 'text-slate-600';

                  const dsPctVal = row.tiLeTangTruongDoanhSo;
                  const dsPctColor =
                    dsPctVal > 0
                      ? 'text-emerald-700'
                      : dsPctVal < 0
                        ? 'text-rose-600'
                        : 'text-slate-600';

                  return (
                    <tr key={`dt-all-${idx}`} className={rowClass}>
                      <td className="py-2.5 lg:py-3 px-3">
                        <div className="flex items-center justify-between w-full gap-1.5">
                          {isChild ? (
                            <div className="pl-4 min-w-0">
                              <span className={`${groupNameColorClass} truncate block`} title={row.nhomSanPham}>
                                {toProperCase(row.nhomSanPham)}
                              </span>
                            </div>
                          ) : (
                            <span className={`${groupNameColorClass} truncate`} title={row.nhomSanPham}>
                              {toProperCase(row.nhomSanPham)}
                            </span>
                          )}
                          {isParent && (
                            <button
                              type="button"
                              onClick={() => onToggleCollapse(normParentKey)}
                              className="w-6 h-6 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors cursor-pointer select-none shrink-0 flex items-center justify-center"
                              aria-label={isCollapsed ? `Mở rộng ${toProperCase(row.nhomSanPham)}` : `Thu gọn ${toProperCase(row.nhomSanPham)}`}
                              title={isCollapsed ? 'Mở rộng' : 'Thu gọn'}
                            >
                              {isCollapsed ? (
                                <ChevronRight className="w-3.5 h-3.5 text-emerald-700" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-emerald-700" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 lg:py-3 px-1.5 lg:px-2 text-right">
                        <span className={numberColorClass} title={`${formatQuantity(row.sanLuong2025)} Tấn`}>
                          {formatQuantity(row.sanLuong2025)}
                        </span>
                      </td>
                      <td className="py-2.5 lg:py-3 px-1.5 lg:px-2 text-right">
                        <span className={numberColorClass} title={`${formatQuantity(row.sanLuong2026)} Tấn`}>
                          {formatQuantity(row.sanLuong2026)}
                        </span>
                      </td>
                      <td className={`py-2.5 lg:py-3 px-1.5 lg:px-2 text-right font-tabular tabular-nums whitespace-nowrap ${isTotalRow ? `${headerTotalSize} font-bold` : bodySizeClass}`}>
                        <span className={slChangeColor} title={`${isSlPositive ? '+' : ''}${formatQuantity(row.tangGiamSanLuong)} Tấn`}>
                          {isSlPositive ? '+' : ''}
                          {formatQuantity(row.tangGiamSanLuong)}
                        </span>
                      </td>
                      <td className="py-2.5 lg:py-3 px-1.5 lg:px-2 text-right font-tabular tabular-nums whitespace-nowrap">
                        <span className={`${isTotalRow ? `${headerTotalSize} font-bold` : `${bodySizeClass} font-extrabold`} ${slPctColor}`}>
                          {formatGrowthPct(row.tiLeTangTruongSanLuong)}
                        </span>
                      </td>
                      <td className="py-2.5 lg:py-3 px-1.5 lg:px-2 text-right border-l-2! border-l-slate-300!">
                        <span className={revNumberColorClass} title={`${formatRevenue(row.doanhSo2025)} VNĐ`}>
                          {getRevenueString(row.doanhSo2025)}
                        </span>
                      </td>
                      <td className="py-2.5 lg:py-3 px-1.5 lg:px-2 text-right">
                        <span className={revNumberColorClass} title={`${formatRevenue(row.doanhSo2026)} VNĐ`}>
                          {getRevenueString(row.doanhSo2026)}
                        </span>
                      </td>
                      <td className={`py-2.5 lg:py-3 px-1.5 lg:px-2 text-right font-tabular tabular-nums whitespace-nowrap ${isTotalRow ? `${headerTotalSize} font-bold` : bodySizeClass}`}>
                        <span className={dsChangeColor} title={`${isDsPositive ? '+' : ''}${formatRevenue(row.tangGiamDoanhSo)} VNĐ`}>
                          {isDsPositive ? '+' : ''}
                          {getRevenueString(row.tangGiamDoanhSo)}
                        </span>
                      </td>
                      <td className="py-2.5 lg:py-3 px-2 lg:px-3 text-right font-tabular tabular-nums whitespace-nowrap">
                        <span className={`${isTotalRow ? `${headerTotalSize} font-bold` : `${bodySizeClass} font-extrabold`} ${dsPctColor}`}>
                          {formatGrowthPct(row.tiLeTangTruongDoanhSo)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500 font-medium text-sm">
                    <Info className="w-5 h-5 mx-auto mb-2 text-slate-400" />
                    Không tìm thấy nhóm sản phẩm trùng khớp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          /* Desktop 5-Column Table for Single Metric */
          <table className="app-data-table w-full text-left border-collapse table-fixed">
            <colgroup>
              <col className="w-[28%]" />
              <col className="w-[18%]" />
              <col className="w-[18%]" />
              <col className="w-[19%]" />
              <col className="w-[17%]" />
            </colgroup>
            <thead>
              <tr className="border-b border-slate-200 text-sm lg:text-base font-bold text-slate-700 select-none bg-slate-50">
                <th className="py-3 px-4 text-left align-middle text-slate-700 font-bold text-sm lg:text-base">
                  Nhóm sản phẩm
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Năm 2025</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Năm 2026</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  {growthMetric === 'sanLuong' ? 'Tăng / giảm (Tấn)' : growthMetric === 'doanhSo' ? 'Tăng / giảm (VNĐ)' : 'Tăng / giảm'}
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">% Tăng trưởng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {visibleRows && visibleRows.length > 0 ? (
                visibleRows.map((row, idx) => {
                  const isTotalRow = row.nhomSanPham === 'TỔNG CÁC NGÀNH HÀNG';
                  const parent = getParentGroup(row.nhomSanPham);
                  const isChild = !!parent;
                  const isParent = isParentRow(row.nhomSanPham);
                  const normParentKey = normalizeGroupNameForCollapse(row.nhomSanPham);
                  const isCollapsed = collapsedGroups.includes(normParentKey);

                  let rowClass = 'bg-white hover:bg-slate-50 transition-colors';
                  let groupNameColorClass = 'text-slate-800 font-medium text-[13px] lg:text-[15px]';
                  let numberColorClass = 'text-slate-800 font-tabular tabular-nums text-[13px] lg:text-[15px] whitespace-nowrap';

                  if (isTotalRow) {
                    rowClass = 'app-table-total bg-slate-100 hover:bg-slate-200/60 transition-colors border-t-2 border-slate-300';
                    groupNameColorClass = 'text-slate-900 font-bold text-sm lg:text-base';
                    numberColorClass = 'text-slate-900 font-bold font-tabular tabular-nums text-sm lg:text-base whitespace-nowrap';
                  } else if (isParent || (!isChild && !isTotalRow)) {
                    rowClass = 'bg-slate-50/70 hover:bg-slate-100/70 transition-colors';
                    groupNameColorClass = 'text-slate-900 font-bold text-[13px] lg:text-[15px]';
                    numberColorClass = 'text-slate-900 font-bold font-tabular tabular-nums text-[13px] lg:text-[15px] whitespace-nowrap';
                  } else if (isChild) {
                    rowClass = 'bg-white hover:bg-slate-50 transition-colors';
                    groupNameColorClass = 'text-slate-700 font-medium text-[13px] lg:text-[15px]';
                    numberColorClass = 'text-slate-700 font-medium font-tabular tabular-nums text-[13px] lg:text-[15px] whitespace-nowrap';
                  }

                  const isDoanhSo = growthMetric === 'doanhSo';
                  const val2025 = isDoanhSo ? row.doanhSo2025 : row.sanLuong2025;
                  const val2026 = isDoanhSo ? row.doanhSo2026 : row.sanLuong2026;
                  const changeVal = isDoanhSo ? row.tangGiamDoanhSo : row.tangGiamSanLuong;
                  const pctVal = isDoanhSo ? row.tiLeTangTruongDoanhSo : row.tiLeTangTruongSanLuong;

                  const pctColor =
                    pctVal > 0
                      ? 'text-emerald-700'
                      : pctVal < 0
                        ? 'text-rose-600'
                        : 'text-slate-600';

                  const changeColor =
                    changeVal > 0
                      ? 'text-emerald-700 font-bold'
                      : changeVal < 0
                        ? 'text-rose-600 font-bold'
                        : 'text-slate-600';

                  const formatted2025 = isDoanhSo ? getRevenueString(val2025) : formatQuantity(val2025);
                  const formatted2026 = isDoanhSo ? getRevenueString(val2026) : formatQuantity(val2026);
                  const formattedChange = isDoanhSo ? getRevenueString(changeVal) : formatQuantity(changeVal);

                  return (
                    <tr key={`dt-single-${idx}`} className={rowClass}>
                      <td className="py-3 lg:py-3.5 px-4">
                        <div className="flex items-center justify-between w-full gap-1.5">
                          {isChild ? (
                            <div className="pl-4 min-w-0">
                              <span className={`${groupNameColorClass} truncate block`} title={row.nhomSanPham}>
                                {toProperCase(row.nhomSanPham)}
                              </span>
                            </div>
                          ) : (
                            <span className={`${groupNameColorClass} truncate`} title={row.nhomSanPham}>
                              {toProperCase(row.nhomSanPham)}
                            </span>
                          )}
                          {isParent && (
                            <button
                              type="button"
                              onClick={() => onToggleCollapse(normParentKey)}
                              className="w-6 h-6 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors cursor-pointer select-none shrink-0 flex items-center justify-center"
                              aria-label={isCollapsed ? `Mở rộng ${toProperCase(row.nhomSanPham)}` : `Thu gọn ${toProperCase(row.nhomSanPham)}`}
                              title={isCollapsed ? 'Mở rộng' : 'Thu gọn'}
                            >
                              {isCollapsed ? (
                                <ChevronRight className="w-3.5 h-3.5 text-emerald-700" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-emerald-700" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3 lg:py-3.5 px-3 text-right">
                        <span
                          className={numberColorClass}
                          title={isDoanhSo ? `${formatRevenue(val2025)} VNĐ` : `${formatQuantity(val2025)} Tấn`}
                        >
                          {formatted2025}
                        </span>
                      </td>
                      <td className="py-3 lg:py-3.5 px-3 text-right">
                        <span
                          className={numberColorClass}
                          title={isDoanhSo ? `${formatRevenue(val2026)} VNĐ` : `${formatQuantity(val2026)} Tấn`}
                        >
                          {formatted2026}
                        </span>
                      </td>
                      <td className={`py-3 lg:py-3.5 px-3 text-right font-tabular tabular-nums whitespace-nowrap ${isTotalRow ? 'text-sm lg:text-base font-bold' : 'text-[13px] lg:text-[15px]'}`}>
                        <span
                          className={changeColor}
                          title={isDoanhSo ? `${changeVal > 0 ? '+' : ''}${formatRevenue(changeVal)} VNĐ` : `${changeVal > 0 ? '+' : ''}${formatQuantity(changeVal)} Tấn`}
                        >
                          {changeVal > 0 ? '+' : ''}
                          {formattedChange}{!isDoanhSo ? ' Tấn' : ''}
                        </span>
                      </td>
                      <td className="py-3 lg:py-3.5 px-4 text-right font-tabular tabular-nums whitespace-nowrap">
                        <span className={`${isTotalRow ? 'text-sm lg:text-base font-bold' : 'text-[13px] lg:text-[15px] font-extrabold'} ${pctColor}`}>
                          {formatGrowthPct(pctVal)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 font-medium text-sm">
                    <Info className="w-5 h-5 mx-auto mb-2 text-slate-400" />
                    Không tìm thấy nhóm sản phẩm trùng khớp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
