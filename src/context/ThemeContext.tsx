import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark';

export interface ThemeTransitionOrigin {
  x: number;
  y: number;
}

const STORAGE_THEME_KEY = 'briefready_theme_v1';
const STORAGE_REDUCED_KEY = 'briefready_reduced_motion_v1';

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  reducedAnimations: boolean;
  setReducedAnimations: (reduced: boolean) => void;
  setTheme: (mode: ThemeMode, origin?: ThemeTransitionOrigin) => void;
  toggleTheme: (origin?: ThemeTransitionOrigin) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readInitialTheme(): ThemeMode {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark') return 'dark';
    if (attr === 'light') return 'light';
  }
  try {
    const saved = window.localStorage.getItem(STORAGE_THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readInitialReducedAnimations(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_REDUCED_KEY) === 'true';
  } catch {
    return false;
  }
}

function applyThemeToDocument(mode: ThemeMode) {
  const root = document.documentElement;
  root.setAttribute('data-theme', mode);
  root.classList.toggle('dark', mode === 'dark');
  root.style.colorScheme = mode;
}

function applyReducedMotionToDocument(reduced: boolean) {
  const root = document.documentElement;
  if (reduced) {
    root.setAttribute('data-reduced-motion', 'true');
  } else {
    root.removeAttribute('data-reduced-motion');
  }
}

function shouldSkipReveal(reducedAnimations: boolean): boolean {
  if (reducedAnimations) return true;
  if (typeof window === 'undefined') return true;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

interface ViewTransitionDoc {
  startViewTransition?: (cb: () => void) => {
    ready: Promise<void>;
  };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme);
  const [reducedAnimations, setReducedAnimationsState] = useState<boolean>(readInitialReducedAnimations);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage quota or privacy-mode failures; in-memory state stays accurate.
    }
  }, [theme]);

  useEffect(() => {
    applyReducedMotionToDocument(reducedAnimations);
    try {
      window.localStorage.setItem(STORAGE_REDUCED_KEY, reducedAnimations ? 'true' : 'false');
    } catch {
      // Ignore storage failures.
    }
  }, [reducedAnimations]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_THEME_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
        setThemeState(e.newValue);
      }
      if (e.key === STORAGE_REDUCED_KEY && (e.newValue === 'true' || e.newValue === 'false')) {
        setReducedAnimationsState(e.newValue === 'true');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const applyWithCircularReveal = useCallback(
    (nextMode: ThemeMode, origin?: ThemeTransitionOrigin) => {
      const doc = document as Document & ViewTransitionDoc;
      if (!doc.startViewTransition || shouldSkipReveal(reducedAnimations)) {
        applyThemeToDocument(nextMode);
        setThemeState(nextMode);
        return;
      }

      const x = origin?.x ?? window.innerWidth - 64;
      const y = origin?.y ?? 36;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      try {
        const transition = doc.startViewTransition(() => {
          applyThemeToDocument(nextMode);
          setThemeState(nextMode);
        });

        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 540,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {
            // Gracefully ignore interrupted transitions
          });
      } catch {
        applyThemeToDocument(nextMode);
        setThemeState(nextMode);
      }
    },
    [reducedAnimations]
  );

  const setTheme = useCallback(
    (mode: ThemeMode, origin?: ThemeTransitionOrigin) => {
      if (mode === theme) return;
      applyWithCircularReveal(mode, origin);
    },
    [theme, applyWithCircularReveal]
  );

  const toggleTheme = useCallback(
    (origin?: ThemeTransitionOrigin) => {
      const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
      applyWithCircularReveal(next, origin);
    },
    [theme, applyWithCircularReveal]
  );

  const setReducedAnimations = useCallback((reduced: boolean) => {
    setReducedAnimationsState(reduced);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        reducedAnimations,
        setReducedAnimations,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
