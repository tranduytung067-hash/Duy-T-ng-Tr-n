import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Calendar, X, Check, RotateCcw, Clock, Briefcase, AlertCircle, RefreshCw } from 'lucide-react';
import {
  formatDateToVN,
  getCalendarMonthCycleDates,
  getCycleMetrics,
  getCycleNameFromStartDate,
  getSalesCycleDates,
  isValidIsoDateRange,
} from '../utils/cycleHelper';
import { useDialogFocus } from '../utils/useDialogFocus';

export interface SalesCycleModalProps {
  isOpen: boolean;
  onClose: () => void;
  cycleStartDate: string;
  cycleEndDate: string;
  onSaveCycle: (startDate: string, endDate: string) => Promise<void> | void;
  updatedBy?: string;
  updatedAt?: string;
}

export const SalesCycleModal: React.FC<SalesCycleModalProps> = ({
  isOpen,
  onClose,
  cycleStartDate,
  cycleEndDate,
  onSaveCycle,
  updatedBy,
  updatedAt,
}) => {
  const [draftStart, setDraftStart] = useState(cycleStartDate);
  const [draftEnd, setDraftEnd] = useState(cycleEndDate);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useDialogFocus(isOpen, panelRef, onClose);

  useEffect(() => {
    if (isOpen) {
      setDraftStart(cycleStartDate);
      setDraftEnd(cycleEndDate);
      setErrorMsg(null);
      setIsSaving(false);
    }
  }, [isOpen, cycleStartDate, cycleEndDate]);

  const isRangeValid = useMemo(() => isValidIsoDateRange(draftStart, draftEnd), [draftStart, draftEnd]);

  const previewMetrics = useMemo(() => {
    if (!isRangeValid) return null;
    return getCycleMetrics(draftStart, draftEnd);
  }, [draftStart, draftEnd, isRangeValid]);

  const previewCycleName = useMemo(() => {
    if (!isRangeValid) return 'Chu kỳ chưa hợp lệ';
    return getCycleNameFromStartDate(draftStart, draftEnd);
  }, [draftStart, draftEnd, isRangeValid]);

  if (!isOpen) return null;

  const handleApplyDefaultPreset = () => {
    const def = getSalesCycleDates();
    setDraftStart(def.startDate);
    setDraftEnd(def.endDate);
    setErrorMsg(null);
  };

  const handleApplyCalendarMonthPreset = () => {
    const cal = getCalendarMonthCycleDates();
    setDraftStart(cal.startDate);
    setDraftEnd(cal.endDate);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isRangeValid) {
      setErrorMsg('Ngày bắt đầu chu kỳ phải nhỏ hơn hoặc bằng ngày kết thúc.');
      return;
    }
    setErrorMsg(null);
    setIsSaving(true);
    try {
      await onSaveCycle(draftStart, draftEnd);
      onClose();
    } catch {
      setErrorMsg('Không thể lưu cấu hình chu kỳ. Vui lòng thử lại.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[10000] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sales-cycle-modal-title"
        tabIndex={-1}
        className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden outline-none"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-700 to-teal-700 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 id="sales-cycle-modal-title" className="text-sm sm:text-base font-bold leading-tight truncate">
                Cài Đặt Chu Kỳ Bán Hàng
              </h3>
              <p className="text-[11px] text-emerald-100 truncate mt-0.5">
                Phân hệ Giám Sát · Tự động đồng bộ cho toàn bộ tài khoản
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Đóng"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Quick Presets */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600">Chọn nhanh mẫu chu kỳ:</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleApplyDefaultPreset}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-[11px] font-semibold text-slate-700 hover:text-emerald-800 transition-colors cursor-pointer inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>20 → 19 mặc định</span>
              </button>
              <button
                type="button"
                onClick={handleApplyCalendarMonthPreset}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-[11px] font-semibold text-slate-700 hover:text-emerald-800 transition-colors cursor-pointer"
              >
                Đầu → Cuối tháng
              </button>
            </div>
          </div>

          {/* Date Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cycle-start-input"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Ngày bắt đầu chu kỳ
              </label>
              <input
                id="cycle-start-input"
                type="date"
                required
                value={draftStart}
                onChange={(e) => {
                  setDraftStart(e.target.value);
                  setErrorMsg(null);
                }}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 font-tabular focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
              />
              {draftStart && (
                <p className="text-[11px] text-slate-500 mt-1 font-tabular">
                  {formatDateToVN(draftStart)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="cycle-end-input"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Ngày kết thúc chu kỳ
              </label>
              <input
                id="cycle-end-input"
                type="date"
                required
                value={draftEnd}
                onChange={(e) => {
                  setDraftEnd(e.target.value);
                  setErrorMsg(null);
                }}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 font-tabular focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
              />
              {draftEnd && (
                <p className="text-[11px] text-slate-500 mt-1 font-tabular">
                  {formatDateToVN(draftEnd)}
                </p>
              )}
            </div>
          </div>

          {/* Error Banner */}
          {(errorMsg || !isRangeValid) && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg || 'Ngày bắt đầu chu kỳ phải nhỏ hơn hoặc bằng ngày kết thúc.'}</span>
            </div>
          )}

          {/* Live Calculation Preview */}
          {previewMetrics && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-emerald-200/70">
                <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Dự tính thông số sau khi áp dụng</span>
                </span>
                <span className="text-[11px] font-bold text-emerald-800 bg-white px-2 py-0.5 rounded-md border border-emerald-200">
                  {previewCycleName}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-white rounded-lg border border-emerald-100 p-2.5">
                  <span className="text-[11px] text-slate-500 block">Tổng ngày làm việc (trừ CN)</span>
                  <span className="text-sm font-bold text-slate-900 font-tabular mt-0.5 block">
                    {previewMetrics.totalWorkDays} ngày{' '}
                    <span className="text-[11px] font-normal text-slate-500">
                      ({previewMetrics.totalDays} ngày lịch)
                    </span>
                  </span>
                </div>

                <div className="bg-white rounded-lg border border-emerald-100 p-2.5">
                  <span className="text-[11px] text-slate-500 block">Ngày làm việc còn lại</span>
                  <span className="text-sm font-bold text-emerald-700 font-tabular mt-0.5 block">
                    {previewMetrics.remainingWorkDays} ngày
                  </span>
                </div>

                <div className="bg-white rounded-lg border border-emerald-100 p-2.5 col-span-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="text-[11px] text-slate-500 block">Tiến độ thời gian</span>
                      <span className="text-xs font-semibold text-slate-700 font-tabular">
                        Ngày {previewMetrics.currentDayNum}/{previewMetrics.totalDays} · Đã qua{' '}
                        {previewMetrics.elapsedWorkDays}/{previewMetrics.totalWorkDays} ngày làm việc
                      </span>
                    </div>
                  </div>
                  <span className="text-lg font-bold text-emerald-700 font-tabular shrink-0">
                    {previewMetrics.percentage}%
                  </span>
                </div>
              </div>
            </div>
          )}

          {updatedAt && (
            <p className="text-[11px] text-slate-400 text-right font-tabular">
              Cập nhật gần nhất: {new Date(updatedAt).toLocaleString('vi-VN')}
              {updatedBy ? ` bởi ${updatedBy}` : ''}
            </p>
          )}

          {/* Footer Actions */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="h-9 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!isRangeValid || isSaving}
              className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang đồng bộ...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Lưu &amp; Đồng bộ toàn hệ thống</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SalesCycleModal;
