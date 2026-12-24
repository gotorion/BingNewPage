export type ResolvedTheme = 'light' | 'dark';

export type UnsplashCategoryId = 'nature' | 'ocean' | 'city' | 'night' | 'renaissance';

export interface UnsplashCategoryDef {
  id: UnsplashCategoryId;
  label: string;
  photoIds: readonly string[];
}

export interface Settings {
  schemaVersion: 1;
  appearance: {
    category: UnsplashCategoryId;
  };
}

export interface UnsplashWallpaperMeta {
  categoryId: UnsplashCategoryId;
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