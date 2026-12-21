export type ResolvedTheme = 'light' | 'dark';

export type BackgroundKind = 'default' | 'bing-daily' | 'unsplash' | 'custom';

export type BackgroundSetting = { kind: BackgroundKind };

export interface Settings {
  schemaVersion: 1;
  appearance: {
    background: BackgroundSetting;
  };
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
