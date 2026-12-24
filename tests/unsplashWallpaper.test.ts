import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchUnsplashImage,
  isUnsplashCacheFresh,
  pickUnsplashPhoto,
  unsplashImageUrl,
} from '../src/services/unsplashWallpaper';
import {
  UNSPLASH_HOME_URL,
  UNSPLASH_IMAGE_QUALITY,
  UNSPLASH_IMAGE_WIDTH,
  UNSPLASH_CATEGORIES,
  getUnsplashCategory,
} from '../src/shared/constants';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('unsplashImageUrl', () => {
  it('builds a sized CDN URL from a photo id', () => {
    expect(unsplashImageUrl('photo-abc')).toBe(
      `https://images.unsplash.com/photo-abc?auto=format&fit=crop&w=${UNSPLASH_IMAGE_WIDTH}&q=${UNSPLASH_IMAGE_QUALITY}`,
    );
  });
});

describe('pickUnsplashPhoto', () => {
  it('picks a curated photo from the requested category', () => {
    const meta = pickUnsplashPhoto('ocean');
    expect(getUnsplashCategory('ocean').photoIds).toContain(meta.photoId);
    expect(meta.categoryId).toBe('ocean');
    expect(meta.imageUrl).toBe(unsplashImageUrl(meta.photoId));
    expect(meta.copyrightLink).toBe(UNSPLASH_HOME_URL);
  });

  it('avoids the excluded photo when asked for another one', () => {
    for (const { id } of UNSPLASH_CATEGORIES) {
      const current = pickUnsplashPhoto(id);
      for (let i = 0; i < 20; i += 1) {
        expect(pickUnsplashPhoto(id, current.photoId).photoId).not.toBe(current.photoId);
      }
    }
  });
});

describe('isUnsplashCacheFresh', () => {
  it('is fresh within the same hour and stale after it', () => {
    const now = new Date(2026, 11, 22, 10, 30);
    expect(isUnsplashCacheFresh(now.getTime(), now)).toBe(true);
    expect(isUnsplashCacheFresh(new Date(2026, 11, 22, 10, 59).getTime(), now)).toBe(true);
    expect(isUnsplashCacheFresh(new Date(2026, 11, 22, 9, 30).getTime(), now)).toBe(false);
    expect(isUnsplashCacheFresh(new Date(2026, 11, 21, 23, 59).getTime(), now)).toBe(false);
  });
});

describe('fetchUnsplashImage', () => {
  it('downloads the image without credentials', async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' });
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, blob: async () => blob });
    vi.stubGlobal('fetch', fetchMock);

    const meta = pickUnsplashPhoto('nature');
    const result = await fetchUnsplashImage(meta);

    expect(result).toEqual({ meta, blob });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(meta.imageUrl);
    expect(options).toMatchObject({ cache: 'no-store', credentials: 'omit' });
  });

  it('rejects non-image responses', async () => {
    const blob = new Blob(['<html>nope</html>'], { type: 'text/html' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, blob: async () => blob }));

    await expect(fetchUnsplashImage(pickUnsplashPhoto('nature'))).rejects.toThrow('不是有效图片');
  });
});
