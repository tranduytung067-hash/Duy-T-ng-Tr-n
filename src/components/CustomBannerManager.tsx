import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ImagePlus,
  Move,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
  Check,
  Upload,
} from 'lucide-react';
import {
  BANNER_SLOTS,
  BannerSlotId,
  clampCropOffsets,
  deleteCustomBanner,
  getBannerSlotMeta,
  renderCroppedBannerBlob,
  saveCustomBannerBlob,
  useAllCustomBanners,
} from '../theme/customBannerStore';

interface BannerCropEditorModalProps {
  isOpen: boolean;
  slot: BannerSlotId;
  sourceUrl: string;
  onClose: () => void;
  onSaved: (slot: BannerSlotId) => void;
}

export const BannerCropEditorModal: React.FC<BannerCropEditorModalProps> = ({
  isOpen,
  slot,
  sourceUrl,
  onClose,
  onSaved,
}) => {
  const slotMeta = getBannerSlotMeta(slot);
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startOffsetX: number;
    startOffsetY: number;
    zoomFactor: number;
  } | null>(null);

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({ w: 336, h: 160 });
  const [zoom, setZoom] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reset crop state whenever a new image source is opened
  useEffect(() => {
    if (!isOpen) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setErrorMsg(null);
    setNaturalSize({ w: 0, h: 0 });
  }, [isOpen, sourceUrl]);

  // Track rendered crop frame dimensions cleanly
  useEffect(() => {
    if (!isOpen) return;
    const el = frameRef.current;
    if (!el) return;

    const measure = () => {
      const w = el.clientWidth || el.getBoundingClientRect().width;
      const h = el.clientHeight || el.getBoundingClientRect().height;
      if (w > 0 && h > 0) {
        setFrameSize({ w, h });
      }
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isOpen]);

  // Keep offsets safely clamped whenever zoom, frameSize, or image size changes
  useEffect(() => {
    if (naturalSize.w <= 0 || naturalSize.h <= 0) return;
    setOffset((prev) => {
      const clamped = clampCropOffsets(
        naturalSize.w,
        naturalSize.h,
        frameSize.w,
        frameSize.h,
        zoom,
        prev.x,
        prev.y
      );
      if (clamped.x === prev.x && clamped.y === prev.y) return prev;
      return { x: clamped.x, y: clamped.y };
    });
  }, [zoom, frameSize.w, frameSize.h, naturalSize.w, naturalSize.h]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, saving]);

  const clampedMetrics = clampCropOffsets(
    naturalSize.w,
    naturalSize.h,
    frameSize.w,
    frameSize.h,
    zoom,
    offset.x,
    offset.y
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (naturalSize.w <= 0 || saving) return;
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    // Compensate for root CSS zoom (AppZoomControl) so dragging tracks finger 1:1
    const zoomFactor = el.clientWidth > 0 ? rect.width / el.clientWidth : 1;
    el.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startOffsetX: clampedMetrics.x,
      startOffsetY: clampedMetrics.y,
      zoomFactor: zoomFactor || 1,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = (e.clientX - drag.startClientX) / drag.zoomFactor;
    const dy = (e.clientY - drag.startClientY) / drag.zoomFactor;
    const next = clampCropOffsets(
      naturalSize.w,
      naturalSize.h,
      frameSize.w,
      frameSize.h,
      zoom,
      drag.startOffsetX + dx,
      drag.startOffsetY + dy
    );
    setOffset({ x: next.x, y: next.y });
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      frameRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    dragRef.current = null;
    setIsDragging(false);
  };

  const handleReset = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleSave = async () => {
    const imgEl = imgRef.current;
    if (!imgEl || naturalSize.w <= 0 || naturalSize.h <= 0) {
      setErrorMsg('Ảnh chưa sẵn sàng, vui lòng chờ giây lát.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const blob = await renderCroppedBannerBlob(imgEl, {
        naturalWidth: naturalSize.w,
        naturalHeight: naturalSize.h,
        frameWidth: frameSize.w,
        frameHeight: frameSize.h,
        zoom,
        offsetX: clampedMetrics.x,
        offsetY: clampedMetrics.y,
      });
      await saveCustomBannerBlob(slot, blob);
      onSaved(slot);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu ảnh banner. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[1000010] flex items-end sm:items-center justify-center bg-slate-900/65 backdrop-blur-xs p-0 sm:p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={`Căn chỉnh ảnh banner ${slotMeta.label}`}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle (mobile) */}
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 truncate">
              Căn chỉnh banner · {slotMeta.label}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Kéo ảnh để đổi vị trí · Tỷ lệ chuẩn 2.1:1
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng trình cắt ảnh"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Crop Viewport */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div className="relative rounded-2xl bg-slate-900/95 p-3 border border-slate-200">
            <div
              ref={frameRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              className={`relative w-full aspect-[2.1/1] overflow-hidden rounded-xl bg-slate-800 select-none ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              style={{ touchAction: 'none' }}
            >
              {sourceUrl && (
                <img
                  ref={imgRef}
                  src={sourceUrl}
                  alt={`Xem trước cắt ảnh ${slotMeta.label}`}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                      setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                      setErrorMsg(null);
                    }
                  }}
                  onError={() => {
                    setErrorMsg('Không đọc được tệp ảnh này. Vui lòng chọn ảnh JPG, PNG hoặc WebP khác.');
                  }}
                  className="pointer-events-none absolute max-w-none select-none"
                  style={
                    naturalSize.w > 0
                      ? {
                          width: `${clampedMetrics.drawWidth}px`,
                          height: `${clampedMetrics.drawHeight}px`,
                          left: '50%',
                          top: '50%',
                          transform: `translate(calc(-50% + ${clampedMetrics.x}px), calc(-50% + ${clampedMetrics.y}px))`,
                        }
                      : { opacity: 0 }
                  }
                />
              )}

              {/* Subtle rule-of-thirds guide grid while dragging */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${
                  isDragging ? 'opacity-100' : 'opacity-45'
                }`}
              >
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
                <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
                <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
                <div className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/50" />
              </div>

              {naturalSize.w === 0 && !errorMsg && (
                <div className="absolute inset-0 flex items-center justify-center text-xs font-medium text-white/80">
                  Đang tải ảnh...
                </div>
              )}
            </div>

            <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-300">
              <Move className="w-3.5 h-3.5" />
              <span>Chạm và kéo trực tiếp trên ảnh để canh khung</span>
            </div>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving || zoom <= 1}
              onClick={() => setZoom((z) => Math.max(1, Math.round((z - 0.1) * 100) / 100))}
              aria-label="Thu nhỏ ảnh"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 cursor-pointer disabled:opacity-40 shrink-0"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <div className="flex-1 flex flex-col gap-1 px-1">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600 tabular-nums">
                <span>Phóng to</span>
                <span className="font-semibold text-slate-900">{Math.round(zoom * 100)}%</span>
              </div>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                disabled={saving}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                aria-label="Thanh trượt phóng to ảnh"
                className="w-full h-2 rounded-full accent-emerald-600 cursor-pointer"
              />
            </div>
            <button
              type="button"
              disabled={saving || zoom >= 3}
              onClick={() => setZoom((z) => Math.min(3, Math.round((z + 0.1) * 100) / 100))}
              aria-label="Phóng to ảnh"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 cursor-pointer disabled:opacity-40 shrink-0"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleReset}
              aria-label="Đặt lại vị trí"
              title="Đặt lại vị trí"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 cursor-pointer disabled:opacity-40 shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="grid grid-cols-2 gap-2.5 px-4 sm:px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={saving || naturalSize.w <= 0}
            onClick={handleSave}
            className="min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-sm font-semibold text-white transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 whitespace-nowrap"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{saving ? 'Đang lưu...' : 'Lưu banner'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

interface CustomBannerManagerSheetProps {
  isOpen: boolean;
  initialSlot?: BannerSlotId | null;
  onClose: () => void;
}

export const CustomBannerManagerSheet: React.FC<CustomBannerManagerSheetProps> = ({
  isOpen,
  initialSlot = null,
  onClose,
}) => {
  const { banners } = useAllCustomBanners();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingSlotRef = useRef<BannerSlotId | null>(null);
  const [cropState, setCropState] = useState<{ slot: BannerSlotId; sourceUrl: string } | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [busySlot, setBusySlot] = useState<BannerSlotId | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  const showStatus = useCallback((text: string, isError = false) => {
    setStatusMessage({ text, isError });
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
      statusTimerRef.current = null;
    }, 2800);
  }, []);

  const clearCropState = useCallback(() => {
    setCropState((prev) => {
      if (prev?.sourceUrl) {
        try {
          URL.revokeObjectURL(prev.sourceUrl);
        } catch {
          // ignore
        }
      }
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      clearCropState();
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !cropState) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, cropState, onClose, clearCropState]);

  // Scroll highlighted slot into view when opened from a specific section header
  useEffect(() => {
    if (!isOpen || !initialSlot) return;
    const timer = window.setTimeout(() => {
      const target = document.getElementById(`custom-banner-slot-${initialSlot}`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [isOpen, initialSlot]);

  const handleTriggerUpload = (slot: BannerSlotId) => {
    pendingSlotRef.current = slot;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const slot = pendingSlotRef.current;
    e.target.value = '';
    if (!file || !slot) return;

    if (!file.type.startsWith('image/')) {
      showStatus('Vui lòng chọn đúng tệp hình ảnh (JPG, PNG, WebP...).', true);
      return;
    }

    const tempUrl = URL.createObjectURL(file);
    clearCropState();
    setCropState({ slot, sourceUrl: tempUrl });
  };

  const handleRemove = async (slot: BannerSlotId) => {
    setBusySlot(slot);
    try {
      await deleteCustomBanner(slot);
      showStatus(`Đã xóa ảnh banner ${getBannerSlotMeta(slot).label}.`);
    } catch (err) {
      showStatus(err instanceof Error ? err.message : 'Không thể xóa ảnh banner.', true);
    } finally {
      setBusySlot(null);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const filledCount = BANNER_SLOTS.filter((s) => Boolean(banners[s.id])).length;

  return (
    <>
      {createPortal(
        <div
          className="fixed inset-0 z-[1000005] flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Quản lý ảnh banner tùy chọn"
        >
          <div
            className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile grab handle */}
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />

            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-200 shrink-0">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900">
                  Ảnh banner tùy chọn
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Đã cài {filledCount}/4 phân hệ · Lưu riêng trên thiết bị này
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng quản lý banner"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Inline status feedback */}
            {statusMessage && (
              <div
                className={`mx-4 sm:mx-5 mt-3 px-3.5 py-2.5 rounded-xl border text-xs font-medium shrink-0 ${
                  statusMessage.isError
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                {statusMessage.text}
              </div>
            )}

            {/* Hidden file picker shared by all 4 slots */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {/* 4 Slot List */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
              {BANNER_SLOTS.map((slotMeta) => {
                const previewUrl = banners[slotMeta.id];
                const isHighlighted = initialSlot === slotMeta.id;
                const isBusy = busySlot === slotMeta.id;

                return (
                  <div
                    key={slotMeta.id}
                    id={`custom-banner-slot-${slotMeta.id}`}
                    className={`rounded-2xl border p-3 transition-colors ${
                      isHighlighted
                        ? 'border-emerald-500 bg-emerald-50/35'
                        : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {slotMeta.label}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {slotMeta.description} · Tỷ lệ 2.1:1
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0">
                        {previewUrl ? 'Đã cài ảnh' : 'Chưa có ảnh'}
                      </span>
                    </div>

                    {/* Preview Frame */}
                    <div className="w-full aspect-[2.1/1] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt={`Banner ${slotMeta.label}`}
                          referrerPolicy="no-referrer"
                          className="block w-full h-full object-cover"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTriggerUpload(slotMeta.id)}
                          className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-slate-500 hover:text-emerald-700 hover:bg-slate-200/50 transition-colors cursor-pointer"
                        >
                          <ImagePlus className="w-6 h-6" />
                          <span className="text-xs font-semibold">Chạm để chọn ảnh</span>
                        </button>
                      )}
                    </div>

                    {/* Slot Action Row */}
                    <div className="flex items-center gap-2 mt-2.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleTriggerUpload(slotMeta.id)}
                        className="flex-1 min-h-[44px] px-4 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0" />
                        <span>{previewUrl ? 'Đổi ảnh' : 'Chọn ảnh'}</span>
                      </button>

                      {previewUrl && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRemove(slotMeta.id)}
                          className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-300 hover:border-rose-200 text-xs font-semibold text-rose-600 flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                          aria-label={`Xóa ảnh banner ${slotMeta.label}`}
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Xóa</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-white pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Xong
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {cropState && (
        <BannerCropEditorModal
          isOpen={Boolean(cropState)}
          slot={cropState.slot}
          sourceUrl={cropState.sourceUrl}
          onClose={clearCropState}
          onSaved={(savedSlot) => {
            clearCropState();
            showStatus(`Đã lưu banner ${getBannerSlotMeta(savedSlot).label}.`);
          }}
        />
      )}
    </>
  );
};
