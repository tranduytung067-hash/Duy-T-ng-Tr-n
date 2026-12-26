import React, { useState, useRef, useEffect } from 'react';
import {
  Home,
  BarChart3,
  Zap,
  Store,
  Trophy,
  Calendar,
  Warehouse,
  Users,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  X,
  FileText,
  ZoomIn,
  Settings,
  Palette,
  ChevronDown,
  Activity,
} from 'lucide-react';
import { AppZoomControl } from './AppZoomControl';
import { useDialogFocus } from '../utils/useDialogFocus';
import { renderAppIconElement, APP_ICON_OPTIONS } from './AppIconPickerModal';
import { useAppTheme } from '../theme/themeConfig';
import { TetCornerBlossomSVG, TetGoatMascotBadge } from './TetThemeAssets';

export interface AppSidebarProps {
  activeTab: 'trangchu' | 'doanhso' | 'kichhoat' | 'trungbay' | 'chamcong' | 'thidua' | 'tracking' | 'tracuu' | 'taikhoan';
  onSelectTab: (tab: 'trangchu' | 'doanhso' | 'kichhoat' | 'trungbay' | 'chamcong' | 'thidua' | 'tracking' | 'tracuu' | 'taikhoan') => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  isSupervisor: boolean;
  isTrackingSupervisor?: boolean;
  userRole: string;
  userName: string;
  userVtbh?: string;
  userAvatarUrl?: string;
  canSendZalo: boolean;
  onOpenMonthlyReport: () => void;
  onOpenZaloShare: () => void;
  onOpenProfileModal: () => void;
  onLogout: () => void;
  appLogoIcon?: string;
  appLogoCustomUrl?: string;
  onOpenIconPicker?: () => void;
}

interface MenuItem {
  id: 'trangchu' | 'doanhso' | 'kichhoat' | 'trungbay' | 'chamcong' | 'thidua' | 'tracking' | 'tracuu' | 'taikhoan';
  label: string;
  shortLabel?: string;
  icon: React.ElementType;
  badge?: string;
  visible?: boolean;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeTab,
  onSelectTab,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  isSupervisor,
  isTrackingSupervisor = false,
  userRole,
  onOpenMonthlyReport,
  onOpenProfileModal,
  appLogoIcon = 'layers',
  appLogoCustomUrl = '',
  onOpenIconPicker,
}) => {
  const { isTetTheme } = useAppTheme();
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isZoomModalOpen, setIsZoomModalOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  useDialogFocus(isMobileOpen, drawerRef, onCloseMobile);
  useDialogFocus(isZoomModalOpen, zoomRef, () => setIsZoomModalOpen(false));

  // Close more menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    };
    if (isMoreMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isMoreMenuOpen]);

  // Main menu items list
  const menuItems: MenuItem[] = [
    {
      id: 'trangchu',
      label: 'Trang Chủ',
      icon: Home,
    },
    {
      id: 'doanhso',
      label: 'Số Bán',
      icon: BarChart3,
    },
    {
      id: 'kichhoat',
      label: 'Kích Hoạt',
      icon: Zap,
    },
    {
      id: 'trungbay',
      label: 'Trưng Bày',
      icon: Store,
    },
    {
      id: 'thidua',
      label: 'Thi Đua',
      icon: Trophy,
    },
    {
      id: 'chamcong',
      label: 'Chấm Công & Dịch Vụ',
      shortLabel: 'Chấm Công',
      icon: Calendar,
    },
    {
      id: 'tracking',
      label: 'Tracking',
      icon: Activity,
      visible: isTrackingSupervisor,
    },
    {
      id: 'tracuu',
      label: 'Tồn Kho',
      icon: Warehouse,
      visible: isSupervisor,
    },
    {
      id: 'taikhoan',
      label: 'Tài Khoản',
      icon: Users,
      visible: userRole === 'Admin',
    },
  ];

  const visibleMenuItems = menuItems.filter((item) => item.visible !== false);
  const activeIconConfig = APP_ICON_OPTIONS.find((o) => o.id === appLogoIcon) || APP_ICON_OPTIONS[0];

  const renderNavContent = (isMobileView: boolean = false) => {
    const collapsed = !isMobileView && isCollapsed;

    return (
      <div className="relative flex flex-col h-full select-none text-slate-700 bg-white overflow-hidden">
        {isTetTheme && (
          <TetCornerBlossomSVG className="absolute bottom-0 right-0 w-24 h-24 opacity-40 pointer-events-none" />
        )}
        {/* TOP FIXED BRAND HEADER: LOGO + INTEGRATED WILMAR MARKETING CLV COLLAPSE/EXPAND */}
        <div className={`shrink-0 border-b ${isTetTheme ? 'border-[#F0E3DB] bg-[#FFF9F4]/60' : 'border-slate-200 bg-white'}`}>
          <div
            className={`flex items-center transition-colors duration-200 ${
              collapsed ? 'py-2.5 px-2 flex-col gap-1.5' : 'h-14 px-3 justify-between gap-2'
            }`}
          >
            {/* App Logo Icon (Supervisor can click to customize globally) */}
            {isSupervisor && onOpenIconPicker ? (
              <button
                type="button"
                onClick={onOpenIconPicker}
                title="Cài đặt biểu tượng ứng dụng (Giám sát)"
                className={`rounded-xl flex items-center justify-center shrink-0 border border-emerald-600/20 cursor-pointer group relative overflow-hidden ${
                  appLogoCustomUrl
                    ? 'w-10 h-10'
                    : `w-10 h-10 bg-gradient-to-br ${activeIconConfig.gradient} text-white font-bold text-sm`
                }`}
              >
                {renderAppIconElement(appLogoIcon, appLogoCustomUrl, 'w-5 h-5 text-white')}
                <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-white/95 text-slate-700 rounded-tl-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Palette className="w-2.5 h-2.5 text-emerald-600" />
                </span>
              </button>
            ) : (
              <div
                className={`rounded-xl flex items-center justify-center shrink-0 border border-emerald-600/20 overflow-hidden ${
                  appLogoCustomUrl
                    ? 'w-10 h-10'
                    : `w-10 h-10 bg-gradient-to-br ${activeIconConfig.gradient} text-white font-bold text-sm`
                }`}
              >
                {renderAppIconElement(appLogoIcon, appLogoCustomUrl, 'w-5 h-5 text-white')}
              </div>
            )}

            {/* Integrated Wilmar Marketing CLV + Collapse/Expand Toggle on Desktop */}
            {!isMobileView ? (
              collapsed ? (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  className="w-full h-7 flex items-center justify-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-slate-600 hover:text-emerald-700 transition-colors cursor-pointer"
                  aria-label="Mở rộng thanh menu"
                  title="Mở rộng menu — Wilmar Marketing CLV"
                >
                  <span className="text-[9px] font-extrabold tracking-tight text-emerald-800">CLV</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  className="min-w-0 flex-1 flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-xl hover:bg-emerald-50/70 transition-colors cursor-pointer group text-left"
                  aria-label="Thu gọn menu"
                  title="Thu gọn thanh menu"
                >
                  <div className="min-w-0 flex-1 flex flex-col justify-center">
                    <span className="text-sm font-bold text-slate-900 leading-none truncate group-hover:text-emerald-900">
                      Wilmar
                    </span>
                    <span className="text-xs font-semibold leading-none mt-1 text-emerald-800 truncate">
                      Marketing CLV
                    </span>
                  </div>
                  <span className="w-6 h-6 rounded-lg bg-slate-100 group-hover:bg-emerald-100 text-slate-500 group-hover:text-emerald-700 flex items-center justify-center shrink-0 transition-colors">
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </span>
                </button>
              )
            ) : (
              <>
                <div className="min-w-0 flex-1 flex flex-col justify-center">
                  <div className="flex items-center gap-1.5 leading-none">
                    <span className="text-sm font-bold text-slate-900" title="Wilmar">
                      Wilmar
                    </span>
                  </div>
                  <div className="text-xs font-semibold leading-none mt-1 text-emerald-800" title="Marketing CLV">
                    Marketing CLV
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="min-w-[44px] min-h-[44px] rounded-xl text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer flex items-center justify-center shrink-0"
                  aria-label="Đóng menu"
                  title="Đóng menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* NAVIGATION MENUS LIST */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-2.5 space-y-1 no-scrollbar">
          {visibleMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <div key={item.id} className="relative group">
                <button
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  title={collapsed ? item.label : undefined}
                  onClick={() => {
                    onSelectTab(item.id);
                    if (isMobileView) onCloseMobile();
                    setIsMoreMenuOpen(false);
                  }}
                  className={`w-full flex items-center transition-colors duration-150 cursor-pointer text-left relative ${
                    collapsed
                      ? 'min-h-[44px] h-11 justify-center rounded-xl px-0'
                      : 'min-h-[44px] h-11 px-3 gap-3 rounded-xl'
                  } ${
                    isActive
                      ? 'bg-emerald-600 text-white font-semibold'
                      : isTetTheme
                        ? 'text-slate-600 hover:text-[#078D68] hover:bg-[#FFF3EC]'
                        : 'text-slate-600 hover:text-emerald-800 hover:bg-emerald-50/70'
                  }`}
                >
                  {/* Left Active Indicator */}
                  {isActive && !collapsed && (
                    <div className={`absolute left-0 top-2 bottom-2 w-1 rounded-r-full ${isTetTheme ? 'bg-[#D9B66F]' : 'bg-white'}`} />
                  )}

                  {/* Icon */}
                  <div
                    className={`shrink-0 ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-500 group-hover:text-emerald-700'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  {/* Text Label */}
                  {!collapsed && (
                    <div className="flex-1 flex items-center justify-between min-w-0">
                      <span
                        className={`text-[13px] truncate ${
                          isActive
                            ? 'font-semibold text-white'
                            : 'font-medium text-slate-700 group-hover:text-emerald-900'
                        }`}
                      >
                        {item.label}
                      </span>
                      {item.badge && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md leading-none shrink-0 ${
                            isActive
                              ? 'bg-white/25 text-white'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              </div>
            );
          })}

          {/* MENU "THÊM" (SECONDARY UTILITIES) */}
          <div className="relative group pt-1" ref={moreMenuRef}>
            <button
              type="button"
              title={collapsed ? 'Thêm tiện ích' : undefined}
              onClick={() => setIsMoreMenuOpen((prev) => !prev)}
              className={`w-full flex items-center transition-colors duration-150 cursor-pointer text-left relative ${
                collapsed
                  ? 'min-h-[44px] h-11 justify-center rounded-xl px-0'
                  : 'min-h-[44px] h-11 px-3 gap-3 rounded-xl'
              } ${
                isMoreMenuOpen
                  ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200'
                  : 'text-slate-600 hover:text-emerald-800 hover:bg-emerald-50/70'
              }`}
            >
              <div className={`shrink-0 ${isMoreMenuOpen ? 'text-emerald-700' : 'text-slate-500 group-hover:text-emerald-700'}`}>
                <LayoutGrid className="w-5 h-5" />
              </div>

              {!collapsed && (
                <div className="flex-1 flex items-center justify-between min-w-0">
                  <span className={`text-[13px] truncate ${
                    isMoreMenuOpen
                      ? 'font-semibold text-emerald-900'
                      : 'font-medium text-slate-700 group-hover:text-emerald-900'
                  }`}>
                    Thêm
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      isMoreMenuOpen ? 'rotate-180 text-emerald-700' : 'text-slate-400'
                    }`}
                  />
                </div>
              )}
            </button>

            {/* POPUP / POPOVER MENU FOR "THÊM" */}
            {isMoreMenuOpen && (
              <div
                className={`z-[99999] rounded-xl shadow-lg p-2 text-xs bg-white border border-slate-200 text-slate-700 ${
                  collapsed
                    ? 'fixed left-[78px] top-28 w-56'
                    : 'absolute left-2 right-2 bottom-full mb-2'
                }`}
              >
                <div className="px-2 py-1 mb-1 flex items-center justify-between text-xs font-bold border-b border-slate-200 text-slate-800">
                  <span>Tiện ích mở rộng</span>
                  <button
                    type="button"
                    onClick={() => setIsMoreMenuOpen(false)}
                    aria-label="Đóng"
                    className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] flex items-center justify-center cursor-pointer rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-0.5">
                  {/* Báo Cáo Tháng */}
                  <button
                    type="button"
                    onClick={() => {
                      onOpenMonthlyReport();
                      setIsMoreMenuOpen(false);
                      if (isMobileView) onCloseMobile();
                    }}
                    className="w-full min-h-[44px] sm:min-h-[38px] flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    <FileText className="w-4 h-4 shrink-0 text-emerald-600" />
                    <span className="font-semibold truncate">Báo Cáo Tháng</span>
                  </button>

                  {/* Thu Phóng (Zoom) */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsZoomModalOpen(true);
                      setIsMoreMenuOpen(false);
                      if (isMobileView) onCloseMobile();
                    }}
                    className="w-full min-h-[44px] sm:min-h-[38px] flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    <ZoomIn className="w-4 h-4 shrink-0 text-slate-600" />
                    <span className="font-semibold truncate">Thu Phóng Giao Diện</span>
                  </button>

                  {/* Cài Đặt Biểu Tượng App (Giám Sát) */}
                  {isSupervisor && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenIconPicker?.();
                        setIsMoreMenuOpen(false);
                        if (isMobileView) onCloseMobile();
                      }}
                      className="w-full min-h-[44px] sm:min-h-[38px] flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                    >
                      <Palette className="w-4 h-4 shrink-0 text-emerald-600" />
                      <span className="font-semibold truncate">Biểu Tượng Logo App</span>
                    </button>
                  )}

                  {/* Cài Đặt Giao Diện & Tài Khoản */}
                  <button
                    type="button"
                    onClick={() => {
                      onOpenProfileModal();
                      setIsMoreMenuOpen(false);
                      if (isMobileView) onCloseMobile();
                    }}
                    className="w-full min-h-[44px] sm:min-h-[38px] flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    <Settings className="w-4 h-4 shrink-0 text-slate-500" />
                    <span className="font-semibold truncate">Cài Đặt & Giao Diện</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* DESKTOP SIDEBAR: Fixed/Sticky on the Left - White Background */}
      <aside
        id="app-desktop-sidebar"
        className={`hidden lg:block sticky top-0 h-screen shrink-0 z-40 bg-white border-r transition-[width] duration-200 ease-in-out ${
          isTetTheme ? 'border-[#F0E3DB]' : 'border-slate-200'
        } ${
          isCollapsed ? 'w-[72px]' : 'w-[230px] lg:w-[240px]'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* MOBILE DRAWER: Slide-in overlay from the Left - Light White Background */}
      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-[99998] flex">
          {/* Backdrop */}
          <div
            className="app-modal-overlay fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-200"
            onClick={onCloseMobile}
          />

          {/* Drawer Container */}
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu chính"
            tabIndex={-1}
            className="relative w-[280px] max-w-[85vw] h-full bg-white border-r border-slate-200 z-[99999] shadow-lg flex flex-col"
          >
            {renderNavContent(true)}
            {isTetTheme && (
              <div className="px-4 py-2.5 border-t border-[#F0E3DB] bg-[#FFF3EC] flex items-center gap-2.5 shrink-0">
                <TetGoatMascotBadge size="xs" />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#202938] truncate">Xuân Đinh Mùi 2027</div>
                  <div className="text-[10px] font-medium text-[#C93636] truncate">Tết Thanh Lịch</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Zoom Control Modal popup when triggered from "Thêm" */}
      {isZoomModalOpen && (
        <div className="app-modal-overlay fixed inset-0 z-[999999] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div
            ref={zoomRef}
            role="dialog"
            aria-modal="true"
            aria-label="Thu phóng giao diện"
            tabIndex={-1}
            className="bg-white border border-slate-200 rounded-2xl p-5 max-w-sm w-full shadow-lg text-slate-800"
          >
            <div className="flex items-center justify-between mb-4 border-b border-slate-200 pb-2.5">
              <div className="flex items-center gap-2">
                <ZoomIn className="w-5 h-5 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Thu phóng màn hình
                </h3>
              </div>
              <button
                type="button"
                aria-label="Đóng thu phóng giao diện"
                onClick={() => setIsZoomModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="py-2">
              <AppZoomControl />
            </div>
            <div className="mt-4 pt-3 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                aria-label="Đóng thu phóng giao diện"
                onClick={() => setIsZoomModalOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs cursor-pointer transition-colors"
              >
                Đã Xong
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AppSidebar;
