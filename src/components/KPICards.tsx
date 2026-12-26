import React from 'react';
import { ChevronRight } from 'lucide-react';
import { useAppTheme } from '../theme/themeConfig';
import { TetCardAccent } from './TetThemeAssets';

interface KPICardsProps {
  totalTarget: number;
  totalActual: number;
  onOpenDetail?: () => void;
}

/**
 * Biểu đồ dạng tròn (Circular Progress Gauge) hiển thị tỷ lệ hoàn thành
 */
const CircularGauge = ({ rate }: { rate: number }) => {
  const radius = 41;
  const strokeWidth = 9;
  const circumference = 2 * Math.PI * radius;
  const clampedRate = Math.min(100, Math.max(0, rate));
  const achievedLength = (circumference * clampedRate) / 100;

  return (
    <div
      className="relative flex items-center justify-center"
      role="img"
      aria-label={`Tỷ lệ đạt ${rate.toFixed(1)}%`}
    >
      <svg className="w-[124px] h-[124px] min-[390px]:w-[136px] min-[390px]:h-[136px] sm:w-32 sm:h-32 transform -rotate-90" viewBox="0 0 100 100">
        {/* Remaining deficit circle (red) */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="var(--accent-danger)"
          strokeWidth={strokeWidth}
        />
        {/* Achieved progress circle (green) */}
        {clampedRate > 0 && (
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="var(--accent-brand)"
            strokeWidth={strokeWidth}
            strokeLinecap="butt"
            strokeDasharray={`${achievedLength} ${circumference}`}
            style={{ transition: 'stroke-dasharray 0.5s ease-out' }}
          />
        )}
      </svg>
      {/* Center content */}
      <div className="absolute inset-0 flex items-center justify-center text-center select-none px-2">
        <span className="text-[22px] min-[390px]:text-2xl font-bold font-tabular tabular-nums leading-none text-slate-900">
          {rate.toFixed(1)}%
        </span>
      </div>
    </div>
  );
};

export default function KPICards({
  totalTarget,
  totalActual,
  onOpenDetail
}: KPICardsProps) {
  const { isTetTheme } = useAppTheme();
  const formatVND = (value: number) => {
    const formatted = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
    return formatted.replace(/\s+/g, '\u00a0');
  };

  let completionRate = totalTarget > 0 ? (totalActual / totalTarget) * 100 : 0;
  if (totalTarget > 0 && totalActual < totalTarget) {
    completionRate = Math.min(99.9, Math.floor(completionRate * 10) / 10);
  }
  const deficit = Math.max(0, totalTarget - totalActual);
  const isOverachieved = totalActual >= totalTarget;
  const difference = totalActual - totalTarget;

  return (
    <div id="kpi-cards-section" className="w-full mb-3 sm:mb-6">
      <div
        className={`relative overflow-hidden bg-white rounded-xl border p-4 sm:p-5 ${
          isTetTheme ? 'border-[#D9B66F]/55' : 'border-slate-200'
        }`}
      >
        <TetCardAccent position="top-right" />
        {/* Header section with Title and Detail Action */}
        <div className="relative z-10 flex items-center justify-between gap-2 sm:gap-4 mb-3 sm:mb-4 border-b border-slate-200 pb-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
              Tiến độ doanh số
            </h3>
          </div>

          {/* Action Button: Chi Tiết Doanh Số */}
          {onOpenDetail && (
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={onOpenDetail}
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1 px-3 py-2 sm:py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-lg border border-emerald-200 transition-colors cursor-pointer shrink-0"
              >
                <span className="sm:hidden">Chi tiết</span>
                <span className="hidden sm:inline">Chi tiết doanh số</span>
                <ChevronRight className="w-3.5 h-3.5 text-emerald-700" />
              </button>
            </div>
          )}
        </div>

        {/* Main KPI Summary Strip + Completion Gauge */}
        <div
          id="main-kpi-card"
          className="grid grid-cols-2 sm:grid-cols-[minmax(0,1fr)_auto] items-stretch sm:items-center"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 min-w-0 pr-3 sm:pr-6">
            {/* 1. Mục tiêu */}
            <div className="py-2 first:pt-0 sm:py-1 sm:first:pt-1 sm:pr-4 min-w-0">
              <div className="text-slate-500 text-xs font-medium select-none mb-0.5 sm:mb-1">
                Mục tiêu
              </div>
              <div
                className="text-[13px] min-[390px]:text-[15px] sm:text-base lg:text-lg font-bold text-slate-900 font-tabular tabular-nums leading-snug break-words"
                title={formatVND(totalTarget)}
              >
                {formatVND(totalTarget)}
              </div>
            </div>

            {/* 2. Thực hiện */}
            <div className="py-2 sm:py-1 sm:px-4 min-w-0">
              <div className="text-slate-600 text-xs font-medium select-none mb-0.5 sm:mb-1">
                Thực hiện
              </div>
              <div
                className="text-[13px] min-[390px]:text-[15px] sm:text-base lg:text-lg font-bold text-teal-700 font-tabular tabular-nums leading-snug break-words"
                title={formatVND(totalActual)}
              >
                {formatVND(totalActual)}
              </div>
            </div>

            {/* 3. Vượt / Còn thiếu */}
            <div className="py-2 last:pb-0 sm:py-1 sm:last:pb-1 sm:pl-4 min-w-0">
              <div
                className={`text-xs font-medium select-none mb-0.5 sm:mb-1 ${
                  isOverachieved ? 'text-emerald-800' : 'text-rose-700'
                }`}
              >
                {isOverachieved ? 'Vượt' : 'Còn thiếu'}
              </div>
              <div
                className={`text-[13px] min-[390px]:text-[15px] sm:text-base lg:text-lg font-bold font-tabular tabular-nums leading-snug break-words ${
                  isOverachieved ? 'text-emerald-700' : 'text-rose-600'
                }`}
                title={isOverachieved ? `+${formatVND(difference)}` : `-${formatVND(deficit)}`}
              >
                {isOverachieved ? `+${formatVND(difference)}` : `-${formatVND(deficit)}`}
              </div>
            </div>
          </div>

          {/* Tỷ lệ đạt */}
          <div className="flex items-center justify-center pl-3 sm:pl-6 border-l border-slate-200 min-w-0">
            <CircularGauge rate={completionRate} />
          </div>
        </div>
      </div>
    </div>
  );
}
