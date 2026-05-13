import { useEffect, useState, useCallback } from "react";
import { sfx, music } from "./sound";

export type Theme = "original" | "dark";

export interface Settings {
  theme: Theme;
  music: boolean;
  sfx: boolean;
  bestScore: number;
  bestStreak: number;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "original",
  music: false,
  sfx: true,
  bestScore: 0,
  bestStreak: 0,
};

const KEY = "scramblify.settings.v1";

function read(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function write(s: Settings) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === "dark") root.classList.add("dark");
  else root.classList.remove("dark");
}

let listeners = new Set<(s: Settings) => void>();
let current: Settings = DEFAULT_SETTINGS;
let initialized = false;

function ensureInit() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  current = read();
  applyTheme(current.theme);
  sfx.setEnabled(current.sfx);
  if (current.music) music.start();
}

export function useSettings() {
  const [state, setState] = useState<Settings>(() => {
    if (typeof window === "undefined") return DEFAULT_SETTINGS;
    ensureInit();
    return current;
  });

  useEffect(() => {
    ensureInit();
    setState(current);
    const fn = (s: Settings) => setState(s);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    current = { ...current, ...patch };
    write(current);
    if (patch.theme !== undefined) applyTheme(current.theme);
    if (patch.sfx !== undefined) sfx.setEnabled(current.sfx);
    if (patch.music !== undefined) {
      if (current.music) music.start();
      else music.stop();
    }
    listeners.forEach((l) => l(current));
  }, []);

  const reset = useCallback(() => {
    music.stop();
    current = { ...DEFAULT_SETTINGS };
    write(current);
    applyTheme(current.theme);
    sfx.setEnabled(current.sfx);
    listeners.forEach((l) => l(current));
  }, []);

  const recordBest = useCallback((score: number, streak: number) => {
    const patch: Partial<Settings> = {};
    if (score > current.bestScore) patch.bestScore = score;
    if (streak > current.bestStreak) patch.bestStreak = streak;
    if (Object.keys(patch).length > 0) update(patch);
  }, [update]);

  return { settings: state, update, reset, recordBest };
}
