import React from 'react';
import { ChevronDown, ChevronUp, Eye } from 'lucide-react';
import { SectorIconCircle, SectorIconConfig } from './SectorIconPickerModal';
import { formatValue } from '../utils/formatters';
import { useAppTheme } from '../theme/themeConfig';

export interface MobileSectorRowItem {
  category: string;
  actual: number;
  target: number;
  completionRate: number;
  conThieu: number;
  soThungCanBan: number;
  khmhCount?: number;
  totalCustomers?: number;
  isExpandable?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onDetailClick?: () => void;
  isHighlighted?: boolean;
  isHeader?: boolean;
  isSmall?: boolean;
  columnTitle?: string;
  renderExpandedContent?: () => React.ReactNode;
}

export interface MobileSectorTableProps {
  rows: MobileSectorRowItem[];
  customIconMap: Record<string, SectorIconConfig>;
  onEditIcon?: (category: string) => void;
  titleColName?: string;
  cyclePercentage?: number;
  isNested?: boolean;
}

export const MobileSectorTable: React.FC<MobileSectorTableProps> = ({
  rows,
  customIconMap,
  onEditIcon,
  cyclePercentage = 0,
  isNested = false,
}) => {
  const { isTetTheme } = useAppTheme();
  const showKhmhCol = !isNested && rows.some((r) => r.khmhCount !== undefined || r.totalCustomers !== undefined);

  return (
    <div className={`flex flex-col ${isNested ? 'gap-1.5' : 'gap-2'} font-sans`}>
      {rows.map((row, idx) => {
        const isSmall = row.isSmall ?? (row.target > 0 && row.target < 0.5);
        const conThieu = row.conThieu;
        const rate = row.completionRate;

        // Keep the bar on-brand; amber marks progress behind the cycle.
        const barColor = rate >= 100 || (cyclePercentage > 0 && rate >= cyclePercentage)
          ? 'bg-[#078D68]'
          : 'bg-amber-500';

        // Vietnamese number formatting with comma for decimals and dot for thousands
        const tanFormatted = conThieu < -0.0001
          ? `-${Math.abs(conThieu).toLocaleString('vi-VN', {
              minimumFractionDigits: isSmall ? 4 : 2,
              maximumFractionDigits: isSmall ? 4 : 2,
            })}`
          : conThieu > 0.0001
            ? conThieu.toLocaleString('vi-VN', {
                minimumFractionDigits: isSmall ? 4 : 2,
                maximumFractionDigits: isSmall ? 4 : 2,
              })
            : (isSmall ? '0,0000' : '0,00');

        const thungFormatted = row.soThungCanBan !== 0
          ? (row.soThungCanBan < 0 ? `-${Math.abs(row.soThungCanBan).toLocaleString('vi-VN')}` : row.soThungCanBan.toLocaleString('vi-VN'))
          : '0';

        const actualStr = formatValue(row.actual, isSmall);
        const targetStr = formatValue(row.target, isSmall);

        const cardSurfaceClass = isTetTheme
          ? row.isExpanded
            ? 'bg-white border-[#D9B66F] ring-1 ring-[#D9B66F]/30 shadow-sm'
            : 'bg-white border-[#D9B66F]/45 shadow-[0_2px_8px_rgba(217,182,111,0.08)]'
          : row.isHighlighted
            ? 'bg-white border-slate-200/90'
            : row.isHeader
              ? 'bg-white border-slate-200/90'
              : row.isExpanded
                ? 'bg-white border-slate-300 shadow-sm'
                : isNested
                  ? 'bg-white border-slate-200/90 shadow-2xs'
                  : 'bg-white border-slate-200/90 shadow-2xs';

        const statBoxClass = isTetTheme
          ? 'rounded-lg border border-[#F0E3DB] bg-[#FFF9F4] px-1.5 py-1 flex flex-col items-center justify-center text-center min-h-[38px]'
          : 'rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1 flex flex-col items-center justify-center text-center min-h-[38px]';

        return (
          <div
            key={`mob-card-${idx}`}
            className={`rounded-xl border ${isNested ? 'px-2 py-1.5' : 'px-2.5 py-2'} space-y-1.5 transition-colors ${cardSurfaceClass}`}
          >
            {/* HÀNG 1: Logo + Tên ngành hàng (trái) | Nút chevron + Nút mắt (phải) */}
            <div className="flex items-center justify-between gap-1.5 min-w-0">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div
                  onClick={row.isExpandable && row.onToggleExpand ? (e) => {
                    e.stopPropagation();
                    row.onToggleExpand?.();
                  } : undefined}
                  className={`shrink-0 ${row.isExpandable ? 'cursor-pointer active:scale-95 transition-transform' : ''}`}
                >
                  <SectorIconCircle
                    category={row.category}
                    customMap={customIconMap}
                    size="sm"
                    showEditBtn={!!onEditIcon}
                    onEditClick={onEditIcon}
                  />
                </div>

                <div
                  onClick={row.isExpandable && row.onToggleExpand ? (e) => {
                    e.stopPropagation();
                    row.onToggleExpand?.();
                  } : undefined}
                  className={`min-w-0 flex-1 ${row.isExpandable ? 'cursor-pointer select-none active:opacity-75' : ''}`}
                >
                  <span className="block font-black text-slate-900 text-[12.5px] sm:text-[13px] uppercase tracking-tight leading-tight break-words">
                    {row.category}
                  </span>
                </div>
              </div>

              {(row.onDetailClick || (row.isExpandable && row.onToggleExpand)) && (
                <div className="flex items-center shrink-0 -mr-1.5">
                  {row.isExpandable && row.onToggleExpand && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        row.onToggleExpand?.();
                      }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] -my-1.5 flex items-center justify-center shrink-0 cursor-pointer touch-manipulation active:scale-95 select-none focus:outline-none"
                      title={row.isExpanded ? 'Thu gọn danh sách sản phẩm' : 'Mở rộng danh sách sản phẩm'}
                      aria-label={row.isExpanded ? `Thu gọn sản phẩm ${row.category}` : `Mở rộng sản phẩm ${row.category}`}
                    >
                      <span
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all shadow-2xs ${
                          row.isExpanded
                            ? 'bg-indigo-700 text-white border-indigo-800 ring-2 ring-indigo-300/60'
                            : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                        }`}
                      >
                        {row.isExpanded ? (
                          <ChevronUp className="w-4 h-4 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0" />
                        )}
                      </span>
                    </button>
                  )}

                  {row.onDetailClick && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        row.onDetailClick?.();
                      }}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] -my-1.5 flex items-center justify-center shrink-0 cursor-pointer touch-manipulation active:scale-95 focus:outline-none"
                      title="Xem chi tiết thực hiện chỉ tiêu"
                      aria-label={`Xem chi tiết ${row.category}`}
                    >
                      <span className="w-8 h-8 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center transition-colors shadow-2xs">
                        <Eye className="w-4 h-4 shrink-0" />
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* HÀNG 2: Thanh tiến độ làm trọng tâm, % nằm sát mép trong bên phải phần đã thực hiện */}
            {(() => {
              const clampedRate = Math.min(100, Math.max(0, rate));
              const isLabelInside = clampedRate >= 20;
              return (
                <div className={`relative h-6 w-full overflow-hidden rounded-full border flex items-center ${isTetTheme ? 'border-[#F0E3DB] bg-[#FFF3EC]' : 'border-slate-200/90 bg-slate-100'}`}>
                  <div
                    className={`${barColor} h-full rounded-full transition-[width] duration-700 ease-in-out motion-reduce:transition-none flex items-center justify-end shrink-0 ${
                      isLabelInside ? 'pr-2' : ''
                    }`}
                    style={{ width: `${clampedRate}%` }}
                  >
                    {isLabelInside && (
                      <span className="text-[11px] font-black leading-none text-white tabular-nums whitespace-nowrap drop-shadow-2xs">
                        {rate.toFixed(1)}%
                      </span>
                    )}
                  </div>
                  {!isLabelInside && (
                    <span className="pl-2 text-[11px] font-black leading-none text-slate-800 tabular-nums whitespace-nowrap">
                      {rate.toFixed(1)}%
                    </span>
                  )}
                </div>
              );
            })()}

            {/* HÀNG 3: Thực hiện và Chỉ tiêu cùng 1 hàng, số cùng dòng với nhãn, không cắt cụt */}
            <div className="flex items-center justify-between gap-2 px-0.5 font-sans tabular-nums leading-tight text-[11px] sm:text-xs">
              <div className="whitespace-nowrap">
                <span className="font-medium text-slate-500">Thực hiện: </span>
                <strong className="font-bold text-[#0f2d59]">{actualStr}</strong>
              </div>
              <div className="whitespace-nowrap text-right">
                <span className="font-medium text-slate-500">Chỉ tiêu: </span>
                <strong className="font-bold text-slate-700">{targetStr}</strong>
              </div>
            </div>

            {/* HÀNG 4: Hai ô Thiếu và KHMH gọn, cân đối, đồng màu, căn giữa */}
            <div className={`grid ${showKhmhCol ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5 items-stretch`}>
              <div className={statBoxClass}>
                <span className="font-sans tabular-nums text-[10.5px] sm:text-[11px] font-bold text-slate-800 leading-tight whitespace-nowrap">
                  <span className="font-semibold text-slate-500">Thiếu: </span>
                  {tanFormatted} Tấn
                </span>
                <span className="mt-0.5 font-sans tabular-nums text-[10px] sm:text-[10.5px] font-semibold text-slate-600 leading-tight whitespace-nowrap">
                  {thungFormatted} Thùng
                </span>
              </div>

              {showKhmhCol && (
                <div className={statBoxClass}>
                  {row.khmhCount !== undefined && row.totalCustomers !== undefined ? (
                    <>
                      <div className="font-sans tabular-nums text-[10.5px] sm:text-[11px] leading-tight whitespace-nowrap">
                        <span className="font-semibold text-slate-500">KHMH: </span>
                        <strong className="font-extrabold text-sky-700">
                          {row.khmhCount.toLocaleString('vi-VN')}
                        </strong>
                        <span className="text-slate-400 mx-0.5">/</span>
                        <strong className="font-semibold text-slate-600">
                          {row.totalCustomers.toLocaleString('vi-VN')}
                        </strong>
                      </div>
                      {row.totalCustomers > 0 && (
                        <span className="mt-0.5 font-sans tabular-nums text-[10px] sm:text-[10.5px] font-bold text-slate-500 leading-tight whitespace-nowrap">
                          {Math.round((row.khmhCount / row.totalCustomers) * 100)}%
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-xs font-sans text-slate-400">-</span>
                  )}
                </div>
              )}
            </div>

            {/* PHẦN MỞ RỘNG NHÓM SẢN PHẨM */}
            {row.isExpanded && row.renderExpandedContent && (
              <div className={`mt-1.5 pt-2 border-t ${isTetTheme ? 'border-[#D9B66F]/55 bg-[#FFF9F4]' : 'border-indigo-200/80 bg-slate-50/80'} ${isNested ? '-mx-2 -mb-1.5 px-2 pb-1.5' : '-mx-2.5 -mb-2 px-2 pb-2'} rounded-b-xl`}>
                {row.renderExpandedContent()}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

