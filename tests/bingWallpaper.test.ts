import { describe, expect, it } from 'vitest';
import { localDateKey, parseBingResponse } from '../src/services/bingWallpaper';

describe('parseBingResponse', () => {
  it('extracts title, copyright, source link and absolute image URL', () => {
    const meta = parseBingResponse(
      {
        images: [
          {
            url: '/th?id=OHR.Test_ZH-CN123_1920x1080.jpg&pid=hp',
            title: '测试图片',
            copyright: '测试版权',
            copyrightlink: 'https://www.bing.com/search?q=test',
          },
        ],
      },
      '2026-12-16',
    );
    expect(meta).toEqual({
      title: '测试图片',
      copyright: '测试版权',
      copyrightLink: 'https://www.bing.com/search?q=test',
      imageUrl: 'https://www.bing.com/th?id=OHR.Test_ZH-CN123_UHD.jpg',
      date: '2026-12-16',
    });
  });

  it('builds the 4K URL from urlbase when available', () => {
    const meta = parseBingResponse(
      {
        images: [
          {
            url: '/th?id=OHR.Test_ZH-CN123_1920x1080.jpg',
            urlbase: '/th?id=OHR.Test_ZH-CN123',
          },
        ],
      },
      '2026-12-16',
    );
    expect(meta?.imageUrl).toBe('https://www.bing.com/th?id=OHR.Test_ZH-CN123_UHD.jpg');
  });

  it('falls back to safe defaults for optional metadata', () => {
    const meta = parseBingResponse({ images: [{ url: '/th?id=x.jpg' }] }, '2026-12-16');
    expect(meta?.title).toBe('Bing 每日一图');
    expect(meta?.copyrightLink).toBe('https://www.bing.com');
  });

  it('returns null for malformed payloads', () => {
    expect(parseBingResponse(null, '2026-12-16')).toBeNull();
    expect(parseBingResponse({}, '2026-12-16')).toBeNull();
    expect(parseBingResponse({ images: [] }, '2026-12-16')).toBeNull();
    expect(parseBingResponse({ images: [{}] }, '2026-12-16')).toBeNull();
    expect(parseBingResponse({ images: [{ url: 'javascript:alert(1)' }] }, '2026-12-16')).toBeNull();
  });
});

describe('localDateKey', () => {
  it('formats a local date as YYYY-MM-DD', () => {
    expect(localDateKey(new Date(2026, 11, 16, 23, 59))).toBe('2026-12-16');
    expect(localDateKey(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01');
  });
});
