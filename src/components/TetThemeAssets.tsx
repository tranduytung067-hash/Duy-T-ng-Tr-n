import React from 'react';
import { ImagePlus, Pencil } from 'lucide-react';
import goatMascotImg from '../assets/images/tet_goat_mascot_2027_1797388647311.jpg';
import blossomBannerImg from '../assets/images/tet_banner_blossom_2027_1797388647980.jpg';
import tetHeaderBannerImg from '../assets/images/tet_home_final_perfect.jpg';
import tetSalesHeaderImg from '../assets/images/tet_sales_final_perfect.jpg';
import tetActivationHeaderImg from '../assets/images/tet_activation_final_perfect.jpg';
import tetDisplayHeaderImg from '../assets/images/tet_display_final_perfect.jpg';
import { AppThemeId, useAppTheme } from '../theme/themeConfig';
import {
  BANNER_SLOTS,
  BannerSlotId,
  getBannerSlotMeta,
  useAllCustomBanners,
  useCustomBanner,
} from '../theme/customBannerStore';
import { CustomBannerManagerSheet } from './CustomBannerManager';

export const TET_GOAT_MASCOT_URL = goatMascotImg;
export const TET_BLOSSOM_BANNER_URL = blossomBannerImg;

export const TetImageHeader: React.FC = () => (
  <TetSectionHeader
    slot="home"
    src={tetHeaderBannerImg}
    alt="Tết Đinh Mùi 2027 — Chúc Mừng Năm Mới, An Khang, Thịnh Vượng"
  />
);

const HEADER_SLIDE_STYLE =
  '@keyframes tet-header-enter-left{from{transform:translateX(-100%);opacity:.72}to{transform:translateX(0);opacity:1}}@keyframes tet-header-enter-right{from{transform:translateX(100%);opacity:.72}to{transform:translateX(0);opacity:1}}@media(prefers-reduced-motion:reduce){.tet-header-slide{animation-duration:900ms!important}}';

const TetSectionHeader: React.FC<{ slot: BannerSlotId; src: string; alt: string }> = ({
  slot,
  src,
  alt,
}) => {
  const { isTetTheme, isCustomBannerTheme } = useAppTheme();
  const { url: customBannerUrl, ready: customBannerReady } = useCustomBanner(slot);
  const [managerOpen, setManagerOpen] = React.useState(false);
  const slotMeta = getBannerSlotMeta(slot);
  const sectionIndex = slotMeta.slideIndex;
  const [slideDirection, setSlideDirection] = React.useState<'left' | 'right' | null>(null);

  const shouldRender = isTetTheme || isCustomBannerTheme;

  React.useEffect(() => {
    if (!shouldRender || typeof window === 'undefined') return;

    const storageKey = 'tet-header-section-index';
    const previousValue = window.sessionStorage.getItem(storageKey);
    const previousIndex = previousValue === null ? null : Number(previousValue);
    if (previousIndex === sectionIndex) return;
    const direction =
      previousIndex === null || !Number.isFinite(previousIndex) || previousIndex === sectionIndex
        ? null
        : sectionIndex < previousIndex
        ? 'left'
        : 'right';

    setSlideDirection(direction);
    window.sessionStorage.setItem(storageKey, String(sectionIndex));
  }, [sectionIndex, shouldRender]);

  if (!shouldRender) return null;

  const animationName =
    slideDirection === 'left'
      ? 'tet-header-enter-left'
      : slideDirection === 'right'
      ? 'tet-header-enter-right'
      : undefined;

  const slideClass = slideDirection ? ' tet-header-slide' : '';
  const slideStyle = animationName
    ? { animation: animationName + ' 900ms cubic-bezier(0.22,0.68,0,1) both' }
    : undefined;

  if (isCustomBannerTheme) {
    return (
      <>
        <div className="mb-4 relative w-full aspect-[2.1/1] overflow-hidden bg-slate-50 rounded-2xl border border-slate-200 shadow-xs">
          <style>{HEADER_SLIDE_STYLE}</style>
          {customBannerUrl ? (
            <div
              key={`${slot}-${customBannerUrl}`}
              className={`relative h-full w-full${slideClass}`}
              style={slideStyle}
            >
              <img
                src={customBannerUrl}
                alt={`Banner ${slotMeta.label}`}
                referrerPolicy="no-referrer"
                className="block h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setManagerOpen(true)}
                aria-label={`Đổi ảnh banner ${slotMeta.label}`}
                title={`Đổi ảnh banner ${slotMeta.label}`}
                className="absolute top-2 right-2 min-h-[44px] min-w-[44px] rounded-xl bg-slate-900/55 hover:bg-slate-900/75 text-white backdrop-blur-xs border border-white/25 flex items-center justify-center transition-colors cursor-pointer active:scale-95"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div
              key={`${slot}-empty`}
              className={`h-full w-full flex flex-col items-center justify-center gap-2 px-4 text-center border border-dashed border-slate-300 rounded-2xl bg-slate-50${slideClass}`}
              style={slideStyle}
            >
              <button
                type="button"
                onClick={() => setManagerOpen(true)}
                className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-emerald-50 border border-slate-300 hover:border-emerald-400 text-xs font-semibold text-slate-700 hover:text-emerald-700 inline-flex items-center gap-2 transition-colors cursor-pointer shadow-2xs active:scale-[0.98] whitespace-nowrap"
              >
                <ImagePlus className="w-4 h-4 shrink-0" />
                <span>
                  {customBannerReady ? `Tải ảnh banner ${slotMeta.label}` : 'Đang tải...'}
                </span>
              </button>
              <span className="text-[11px] text-slate-500">
                Tỷ lệ 2.1:1 · Lưu riêng trên thiết bị này
              </span>
            </div>
          )}
        </div>

        <CustomBannerManagerSheet
          isOpen={managerOpen}
          initialSlot={slot}
          onClose={() => setManagerOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="mb-4 w-full aspect-[2.1/1] overflow-hidden bg-[#FFF3EC] rounded-2xl border border-[#E7C4B4]/70 shadow-[0_3px_12px_rgba(137,66,36,0.12)]">
      <style>{HEADER_SLIDE_STYLE}</style>
      <img
        key={sectionIndex}
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        className={'block h-full w-full object-fill' + slideClass}
        style={slideStyle}
      />
    </div>
  );
};

export const TetSalesHeader: React.FC = () => (
  <TetSectionHeader
    slot="sales"
    src={tetSalesHeaderImg}
    alt="Tết Đinh Mùi 2027 — Bứt Phá Doanh Số"
  />
);

export const TetActivationHeader: React.FC = () => (
  <TetSectionHeader
    slot="activation"
    src={tetActivationHeaderImg}
    alt="Tết Đinh Mùi 2027 — Bao Phủ Toàn Diện"
  />
);

export const TetDisplayHeader: React.FC = () => (
  <TetSectionHeader
    slot="display"
    src={tetDisplayHeaderImg}
    alt="Tết Đinh Mùi 2027 — Thương Hiệu Nổi Bật"
  />
);

/**
 * Refined 5-petal peach/apricot blossom corner SVG in Peach Pink & Champagne Gold.
 */
export const TetCornerBlossomSVG: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg
    viewBox="0 0 80 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    {/* Subtle curving branch */}
    <path
      d="M78 4C62 12 48 22 36 38C28 49 18 58 6 64"
      stroke="#D9B66F"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeOpacity="0.6"
    />
    <path
      d="M48 24C44 16 39 11 32 8"
      stroke="#D9B66F"
      strokeWidth="1"
      strokeLinecap="round"
      strokeOpacity="0.45"
    />
    {/* Primary 5-petal peach blossom */}
    <g transform="translate(50 22)">
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse
          key={deg}
          cx="0"
          cy="-6.5"
          rx="4.2"
          ry="6"
          fill="#F5D8D5"
          stroke="#D9B66F"
          strokeWidth="0.7"
          strokeOpacity="0.65"
          transform={`rotate(${deg})`}
        />
      ))}
      <circle cx="0" cy="0" r="2.2" fill="#D9B66F" />
    </g>
    {/* Secondary smaller blossom */}
    <g transform="translate(28 44)">
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse
          key={deg}
          cx="0"
          cy="-4.5"
          rx="3"
          ry="4.2"
          fill="#F5D8D5"
          fillOpacity="0.85"
          stroke="#D9B66F"
          strokeWidth="0.6"
          strokeOpacity="0.55"
          transform={`rotate(${deg})`}
        />
      ))}
      <circle cx="0" cy="0" r="1.5" fill="#C93636" fillOpacity="0.75" />
    </g>
    {/* Tiny buds */}
    <circle cx="32" cy="8" r="2.2" fill="#F5D8D5" stroke="#D9B66F" strokeWidth="0.6" />
    <circle cx="14" cy="58" r="1.8" fill="#D9B66F" fillOpacity="0.6" />
  </svg>
);

/**
 * Stylized traditional Vietnamese cloud motif in fine Champagne Gold lines.
 */
export const TetCloudMotifSVG: React.FC<{ className?: string }> = ({ className = 'w-20 h-8' }) => (
  <svg
    viewBox="0 0 120 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    <path
      d="M12 28C12 22.5 16.5 18 22 18C24.2 18 26.2 18.7 27.8 19.9C30 14 35.7 9.8 42.4 9.8C50.7 9.8 57.5 16.2 58 24.4C59.4 23.8 61 23.5 62.6 23.5C68.6 23.5 73.5 28.4 73.5 34.4"
      stroke="#D9B66F"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeOpacity="0.55"
    />
    <path
      d="M72 20C76 16.5 82 16 86.5 19C90 15.5 96.5 15.5 100.5 19.5C104.5 19 109 21.5 110.5 25.5"
      stroke="#D9B66F"
      strokeWidth="1"
      strokeLinecap="round"
      strokeOpacity="0.45"
    />
    <path
      d="M8 31H78"
      stroke="#D9B66F"
      strokeWidth="0.9"
      strokeLinecap="round"
      strokeOpacity="0.35"
    />
  </svg>
);

/**
 * Compact festive lantern icon in Tet Red & Champagne Gold.
 */
export const TetMiniLanternSVG: React.FC<{ className?: string }> = ({ className = 'w-5 h-6' }) => (
  <svg
    viewBox="0 0 28 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    <line x1="14" y1="0" x2="14" y2="5" stroke="#D9B66F" strokeWidth="1.5" strokeLinecap="round" />
    <rect x="9.5" y="5" width="9" height="2.4" rx="1.2" fill="#D9B66F" />
    <ellipse cx="14" cy="15.5" rx="9" ry="8.5" fill="#C93636" />
    <ellipse cx="14" cy="15.5" rx="5.2" ry="8.3" stroke="#D9B66F" strokeWidth="0.9" strokeOpacity="0.85" />
    <line x1="14" y1="7" x2="14" y2="24" stroke="#D9B66F" strokeWidth="0.8" strokeOpacity="0.7" />
    <rect x="10" y="23.5" width="8" height="2.2" rx="1" fill="#D9B66F" />
    <line x1="12" y1="25.7" x2="12" y2="32.5" stroke="#D9B66F" strokeWidth="1.1" strokeLinecap="round" />
    <line x1="14" y1="25.7" x2="14" y2="34.5" stroke="#C93636" strokeWidth="1.2" strokeLinecap="round" />
    <line x1="16" y1="25.7" x2="16" y2="32.5" stroke="#D9B66F" strokeWidth="1.1" strokeLinecap="round" />
  </svg>
);

/**
 * Refined Goat Mascot emblem framed with Champagne Gold.
 */
export const TetGoatMascotBadge: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ size = 'md', className = '' }) => {
  const sizeClass =
    size === 'xs'
      ? 'w-8 h-8'
      : size === 'sm'
      ? 'w-10 h-10'
      : size === 'lg'
      ? 'w-16 h-16'
      : 'w-12 h-12';

  return (
    <div
      className={`relative rounded-full overflow-hidden bg-[#FFF9F4] border border-[#D9B66F] shadow-[0_2px_8px_rgba(217,182,111,0.22)] shrink-0 ${sizeClass} ${className}`}
    >
      <img
        src={goatMascotImg}
        alt="Linh vật Đinh Mùi 2027"
        className="w-full h-full object-cover"
      />
    </div>
  );
};

/**
 * Subtle decorative corner artwork for cards or headers without affecting text readability.
 */
export const TetCardAccent: React.FC<{ position?: 'top-right' | 'bottom-right'; className?: string }> = ({
  position = 'top-right',
  className = '',
}) => {
  const { isTetTheme } = useAppTheme();
  if (!isTetTheme) return null;

  return (
    <div
      className={`pointer-events-none select-none absolute ${
        position === 'top-right' ? 'top-0 right-0' : 'bottom-0 right-0'
      } opacity-75 ${className}`}
      aria-hidden="true"
    >
      <TetCornerBlossomSVG className="w-12 h-12" />
    </div>
  );
};

/**
 * Home Header Banner for Tết Thanh Lịch – Đinh Mùi 2027.
 * Strictly preserves clean visual hierarchy without adding unsolicited KPI counters or fake buttons.
 */
export const TetHomeBanner: React.FC<{
  displayName?: string;
  compact?: boolean;
  variant?: 'home' | 'activation';
}> = ({ displayName, compact = false, variant = 'home' }) => {
  const { isTetTheme } = useAppTheme();
  if (!isTetTheme) return null;

  const isActivation = variant === 'activation';
  return (
    <section
      aria-label={isActivation ? 'Tết Đinh Mùi 2027 — Kích Hoạt' : 'Tết Đinh Mùi 2027'}
      className={(compact ? 'min-h-[188px]' : 'min-h-[202px]') + ' relative isolate w-full overflow-hidden rounded-[22px] border border-[#E7C4B4] bg-[#FFF1E9] shadow-[0_4px_16px_rgba(137,49,41,0.10)] lg:hidden'}
    >
      <img
        src={blossomBannerImg}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover object-right opacity-75"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'linear-gradient(90deg, #FFF3EB 0%, rgba(255,243,235,0.98) 38%, rgba(255,243,235,0.52) 62%, rgba(255,243,235,0.04) 100%)' }}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#E9A99E]/35 to-transparent" />
      <div className="pointer-events-none absolute left-4 top-3 z-20 opacity-90">
        <TetMiniLanternSVG className="h-10 w-8" />
      </div>
      <div className="relative z-10 flex min-h-[inherit] items-center">
        <div className="relative z-20 w-[64%] py-5 pl-5 pr-0 sm:pl-7">
          <div className="leading-[0.88] text-[#B3232E]" style={{ fontFamily: 'cursive' }}>
            {isActivation ? (
              <div className="text-[34px] font-bold italic sm:text-[42px]">Kích Hoạt</div>
            ) : (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-[42px] font-bold italic sm:text-[50px]">Tết</span>
                  <span className="text-[28px] font-extrabold leading-none tracking-wide text-[#B3232E] sm:text-[32px]">2027</span>
                </div>
                <div className="mt-1 text-[30px] font-bold italic sm:text-[36px]">Đinh Mùi</div>
              </>
            )}
          </div>
          <p className="mt-2 max-w-[220px] text-[12px] font-semibold tracking-wide text-[#8F4038] sm:text-[14px] leading-snug">
            {isActivation ? 'Tăng Tốc Doanh Số' : (
              <>
                <span className="block">Chúc Mừng Năm Mới</span>
                <span className="block">An Khang, Thịnh Vượng</span>
              </>
            )}
          </p>
          {isActivation && <div className="mt-1 h-[2px] w-20 -rotate-3 rounded-full bg-[#C93636]/75" />}
          {displayName && !isActivation && (
            <span className="sr-only">Chúc mừng năm mới, {displayName}</span>
          )}
        </div>
        <div className="pointer-events-none absolute bottom-0 right-0 z-10 flex h-full w-[52%] items-end justify-center overflow-hidden">
          <img
            src={goatMascotImg}
            alt="Linh vật dê Đinh Mùi 2027"
            className="h-[96%] w-full object-contain object-bottom drop-shadow-[0_5px_6px_rgba(102,42,31,0.18)]"
            style={{ mixBlendMode: 'multiply', maskImage: 'radial-gradient(ellipse at 55% 58%, #000 48%, rgba(0,0,0,0.92) 61%, transparent 82%)', WebkitMaskImage: 'radial-gradient(ellipse at 55% 58%, #000 48%, rgba(0,0,0,0.92) 61%, transparent 82%)' }}
          />
        </div>
      </div>
    </section>
  );
};

/**
 * Runtime Switcher between Default, Tết Đinh Mùi 2027, and Custom Banner (per-device Mobile APP).
 */
export const TetThemeSwitchControl: React.FC<{
  syncCloud?: boolean;
  updatedBy?: string;
  compact?: boolean;
}> = ({ syncCloud = false, updatedBy, compact = false }) => {
  const { theme, setTheme } = useAppTheme();
  const { banners } = useAllCustomBanners();
  const [managerOpen, setManagerOpen] = React.useState(false);

  const filledCount = BANNER_SLOTS.filter((s) => Boolean(banners[s.id])).length;

  const options: Array<{ id: AppThemeId; label: string; shortDesc: string }> = [
    {
      id: 'default',
      label: 'Mặc Định',
      shortDesc: 'Giao diện sáng tiêu chuẩn',
    },
    {
      id: 'tet_2027',
      label: 'Tết 2027',
      shortDesc: 'Áp dụng Mobile APP (hoa đào & champagne)',
    },
    {
      id: 'custom_banner',
      label: 'Tùy Chọn',
      shortDesc: 'Ảnh banner cá nhân lưu trên thiết bị (Mobile APP)',
    },
  ];

  const activeMeta = options.find((opt) => opt.id === theme) || options[0];

  return (
    <div className="space-y-2">
      {!compact && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#202938]">Chủ đề giao diện Mobile APP</span>
          <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
            {activeMeta.label}
          </span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {options.map((opt) => {
          const isActive = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id, { syncCloud, updatedBy })}
              className={`min-h-[60px] px-2 py-2 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 ${
                isActive
                  ? opt.id === 'tet_2027'
                    ? 'bg-[#FFF3EC] border-[#D9B66F] ring-1 ring-[#D9B66F]/40'
                    : 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500/30'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              {opt.id === 'tet_2027' ? (
                <TetGoatMascotBadge size="xs" />
              ) : opt.id === 'custom_banner' ? (
                <span
                  className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-slate-100 border-slate-300 text-slate-600'
                  }`}
                >
                  <ImagePlus className="w-4 h-4" />
                </span>
              ) : (
                <span className="w-8 h-8 rounded-full bg-slate-100 border border-slate-300 flex items-center justify-center shrink-0">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#059669]" />
                </span>
              )}
              <span className="text-xs font-bold text-slate-900 whitespace-nowrap leading-none">
                {opt.label}
              </span>
            </button>
          );
        })}
      </div>

      {!compact && (
        <p className="text-[11px] text-slate-500 leading-snug">{activeMeta.shortDesc}</p>
      )}

      {theme === 'custom_banner' && (
        <button
          type="button"
          onClick={() => setManagerOpen(true)}
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-300 hover:border-emerald-400 text-xs font-semibold text-slate-800 hover:text-emerald-800 flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ImagePlus className="w-4 h-4 shrink-0 text-emerald-600" />
          <span className="tabular-nums">Quản lý ảnh banner ({filledCount}/4)</span>
        </button>
      )}

      <CustomBannerManagerSheet
        isOpen={managerOpen}
        onClose={() => setManagerOpen(false)}
      />
    </div>
  );
};
