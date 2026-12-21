export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export type ShortcutSource = 'manual' | 'frequent';

export type GradientId = 'mist' | 'meadow' | 'peach' | 'ocean' | 'dusk' | 'forest';

export interface ImageBackground {
  kind: 'bing-daily' | 'custom';
  overlay: number;
  blur: number;
}

export type BackgroundSetting =
  | { kind: 'default' }
  | { kind: 'gradient'; gradientId: GradientId }
  | ImageBackground;

export type BackgroundKind = BackgroundSetting['kind'];

export interface Settings {
  schemaVersion: 1;
  appearance: {
    theme: ThemeMode;
    background: BackgroundSetting;
    showShortcuts: boolean;
  };
  search: {
    openInNewTab: boolean;
  };
  shortcuts: {
    source: ShortcutSource;
  };
}

export interface Shortcut {
  id: string;
  title: string;
  url: string;
}

export interface ExportConfig {
  app: 'BingNewPage';
  schemaVersion: 1;
  exportedAt: string;
  settings: Settings;
  shortcuts: Shortcut[];
}

export interface BingWallpaperMeta {
  title: string;
  copyright: string;
  copyrightLink: string;
  imageUrl: string;
  date: string;
}

export interface BingWallpaperRecord extends BingWallpaperMeta {
  blob: Blob;
  fetchedAt: number;
}

export interface CustomWallpaperRecord {
  id: 'current';
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
  updatedAt: number;
}
