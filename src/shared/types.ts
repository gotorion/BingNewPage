export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export type ShortcutSource = 'manual' | 'frequent';

export interface ImageBackground {
  kind: 'bing-daily' | 'unsplash' | 'custom';
  overlay: number;
  blur: number;
}

export type BackgroundSetting = { kind: 'default' } | ImageBackground;

export type BackgroundKind = BackgroundSetting['kind'];

export interface Settings {
  schemaVersion: 1;
  appearance: {
    theme: ThemeMode;
    background: BackgroundSetting;
    showShortcuts: boolean;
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

export interface UnsplashWallpaperMeta {
  photoId: string;
  title: string;
  copyright: string;
  copyrightLink: string;
  imageUrl: string;
}

export interface UnsplashWallpaperRecord extends UnsplashWallpaperMeta {
  id: 'current';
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
