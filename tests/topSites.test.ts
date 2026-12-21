import { describe, expect, it } from 'vitest';
import { normalizeTopSites } from '../src/services/topSites';
import { MAX_SHORTCUTS } from '../src/shared/constants';

describe('normalizeTopSites', () => {
  it('converts browser top sites into shortcuts', () => {
    const result = normalizeTopSites([
      { url: 'https://www.bing.com/', title: 'Bing' },
      { url: 'https://github.com/', title: 'GitHub' },
    ]);
    expect(result).toEqual([
      { id: 'top-https://www.bing.com/', title: 'Bing', url: 'https://www.bing.com/' },
      { id: 'top-https://github.com/', title: 'GitHub', url: 'https://github.com/' },
    ]);
  });

  it('filters non-http protocols, invalid urls and duplicates', () => {
    const result = normalizeTopSites([
      { url: 'chrome://settings/' },
      { url: 'not-a-url' },
      { url: 'https://example.com/' },
      { url: 'https://example.com' },
      { url: 'http://example.com/' },
    ]);
    expect(result).toHaveLength(2);
    expect(result.map((item) => item.url)).toEqual([
      'https://example.com/',
      'http://example.com/',
    ]);
  });

  it('falls back to hostname when title is missing', () => {
    const result = normalizeTopSites([{ url: 'https://www.example.com/path' }]);
    expect(result[0].title).toBe('example.com');
  });

  it('caps the number of shortcuts', () => {
    const sites = Array.from({ length: MAX_SHORTCUTS + 5 }, (_, index) => ({
      url: `https://site${index}.example/`,
      title: `Site ${index}`,
    }));
    const result = normalizeTopSites(sites);
    expect(result).toHaveLength(MAX_SHORTCUTS);
  });
});
