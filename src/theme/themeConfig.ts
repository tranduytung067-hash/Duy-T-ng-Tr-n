import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  saveThemeSettingsToFirestore,
  subscribeThemeSettingsFromFirestore,
} from '../firebase';

export type AppThemeId = 'default' | 'tet_2027' | 'custom_banner';

export const APP_THEME_STORAGE_KEY = 'app_ui_theme';

export const TET_2027_TOKENS = {
  bgPrimary: '#FFF9F4',
  bgSecondary: '#FFF3EC',
  peachPink: '#F5D8D5',
  champagneGold: '#D9B66F',
  tetRed: '#C93636',
  primaryGreen: '#078D68',
  textPrimary: '#202938',
  textSecondary: '#748091',
  cardBg: '#FFFFFF',
  border: '#F0E3DB',
} as const;

export const DEFAULT_TOKENS = {
  bgPrimary: '#F8FAFC',
  bgSecondary: '#F1F5F9',
  peachPink: '#E2E8F0',
  champagneGold: '#CBD5E1',
  tetRed: '#E11D48',
  primaryGreen: '#059669',
  textPrimary: '#0F172A',
  textSecondary: '#64748B',
  cardBg: '#FFFFFF',
  border: '#E2E8F0',
} as const;

const MOBILE_THEME_MEDIA_QUERY = '(max-width: 1023px)';

function readIsMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia(MOBILE_THEME_MEDIA_QUERY).matches;
  }
  return window.innerWidth < 1024;
}

function readInitialTheme(): AppThemeId {
  if (typeof window === 'undefined') return 'default';
  const saved = localStorage.getItem('app_ui_theme_user_choice');
  if (saved === 'default' || saved === 'tet_2027' || saved === 'custom_banner') {
    return saved;
  }
  return 'default';
}

function resolveEffectiveThemeAttribute(themeId: AppThemeId, isMobileViewport: boolean): 'default' | 'tet_2027' {
  // Custom banner theme intentionally uses clean Default surface & color tokens
  return themeId === 'tet_2027' && isMobileViewport ? 'tet_2027' : 'default';
}

function applyThemeAttribute(themeId: 'default' | 'tet_2027') {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-app-theme', themeId);
}

// Apply immediately before React hydration to prevent unstyled flash
applyThemeAttribute(resolveEffectiveThemeAttribute(readInitialTheme(), readIsMobileViewport()));

interface AppThemeContextValue {
  theme: AppThemeId;
  isTetTheme: boolean;
  isCustomBannerTheme: boolean;
  tokens: typeof TET_2027_TOKENS | typeof DEFAULT_TOKENS;
  setTheme: (next: AppThemeId, options?: { syncCloud?: boolean; updatedBy?: string }) => void;
  toggleTheme: (options?: { syncCloud?: boolean; updatedBy?: string }) => void;
}

const AppThemeContext = createContext<AppThemeContextValue>({
  theme: 'default',
  isTetTheme: false,
  isCustomBannerTheme: false,
  tokens: DEFAULT_TOKENS,
  setTheme: () => {},
  toggleTheme: () => {},
});

export const AppThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<AppThemeId>(() => readInitialTheme());
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() => readIsMobileViewport());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(MOBILE_THEME_MEDIA_QUERY);
    const update = () => setIsMobileViewport(mq.matches);
    update();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  const isTetTheme = theme === 'tet_2027' && isMobileViewport;
  const isCustomBannerTheme = theme === 'custom_banner' && isMobileViewport;
  const effectiveAttr = resolveEffectiveThemeAttribute(theme, isMobileViewport);

  useEffect(() => {
    applyThemeAttribute(effectiveAttr);
    try {
      localStorage.setItem(APP_THEME_STORAGE_KEY, theme);
    } catch {}
  }, [theme, effectiveAttr]);

  useEffect(() => {
    const unsubscribe = subscribeThemeSettingsFromFirestore((data) => {
      if (data && (data.uiTheme === 'default' || data.uiTheme === 'tet_2027')) {
        const hasLocalChoice = localStorage.getItem('app_ui_theme_user_choice');
        if (!hasLocalChoice) {
          setThemeState(data.uiTheme);
          applyThemeAttribute(resolveEffectiveThemeAttribute(data.uiTheme, readIsMobileViewport()));
        }
      }
    });
    return () => unsubscribe();
  }, []);

  const setTheme = useCallback(
    (next: AppThemeId, options?: { syncCloud?: boolean; updatedBy?: string }) => {
      setThemeState(next);
      applyThemeAttribute(resolveEffectiveThemeAttribute(next, readIsMobileViewport()));
      try {
        localStorage.setItem(APP_THEME_STORAGE_KEY, next);
        localStorage.setItem('app_ui_theme_user_choice', next);
      } catch {}
      // Keep custom_banner strictly local per device so other users are not affected
      if (options?.syncCloud && (next === 'default' || next === 'tet_2027')) {
        saveThemeSettingsToFirestore({
          uiTheme: next,
          updatedBy: options.updatedBy || 'System',
        }).catch(() => {});
      }
    },
    []
  );

  const toggleTheme = useCallback(
    (options?: { syncCloud?: boolean; updatedBy?: string }) => {
      setTheme(theme === 'tet_2027' ? 'default' : 'tet_2027', options);
    },
    [theme, setTheme]
  );

  const value = useMemo<AppThemeContextValue>(
    () => ({
      theme,
      isTetTheme,
      isCustomBannerTheme,
      tokens: isTetTheme ? TET_2027_TOKENS : DEFAULT_TOKENS,
      setTheme,
      toggleTheme,
    }),
    [theme, isTetTheme, isCustomBannerTheme, setTheme, toggleTheme]
  );

  return React.createElement(AppThemeContext.Provider, { value }, children);
};

export function useAppTheme() {
  return useContext(AppThemeContext);
}
