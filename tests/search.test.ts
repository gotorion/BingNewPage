import { describe, expect, it } from 'vitest';
import { buildSearchUrl, resolveSearchInput } from '../src/features/search/search';

describe('buildSearchUrl', () => {
  it('uses Bing and encodes Chinese, spaces, symbols and emoji', () => {
    const query = 'React 新标签页 & 设计 😀';
    const url = new URL(buildSearchUrl(query));
    expect(url.origin).toBe('https://www.bing.com');
    expect(url.pathname).toBe('/search');
    expect(url.searchParams.get('q')).toBe(query);
    expect(url.href).not.toContain(' ');
  });

  it('trims the query', () => {
    const url = new URL(buildSearchUrl('   hello world   '));
    expect(url.searchParams.get('q')).toBe('hello world');
  });
});

describe('resolveSearchInput', () => {
  it('opens explicit http(s) URLs directly', () => {
    expect(resolveSearchInput('https://example.com/path?x=1')).toEqual({
      kind: 'url',
      url: 'https://example.com/path?x=1',
    });
    expect(resolveSearchInput('http://localhost:3000')).toMatchObject({
      kind: 'url',
      url: 'http://localhost:3000/',
    });
  });

  it('searches everything that is not an explicit http(s) URL', () => {
    expect(resolveSearchInput('example.com')).toMatchObject({ kind: 'search' });
    expect(resolveSearchInput('javascript:alert(1)')).toMatchObject({ kind: 'search' });
    expect(resolveSearchInput('github.com react')).toMatchObject({ kind: 'search' });
    expect(resolveSearchInput('https://')).toMatchObject({ kind: 'search' });
    const result = resolveSearchInput('https://');
    expect(new URL(result.url).searchParams.get('q')).toBe('https://');
  });
});
