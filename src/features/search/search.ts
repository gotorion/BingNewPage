import { BING_SEARCH_URL } from '../../shared/constants';

/**
 * 把用户输入转换成 Bing 搜索地址。关键词交给 URLSearchParams 编码。
 */
export function buildSearchUrl(query: string): string {
  const params = new URLSearchParams({ q: query.trim() });
  return `${BING_SEARCH_URL}?${params.toString()}`;
}

/** 在当前标签页打开目标地址。 */
export function navigateToUrl(url: string): void {
  window.location.assign(url);
}

export interface ResolvedInput {
  kind: 'url' | 'search';
  url: string;
}

/**
 * 只有以 http:// 或 https:// 开头且合法的输入才会被当作网址直接打开；
 * 其余内容一律交给 Bing 搜索。不猜测 “看起来像网址” 的输入。
 */
export function resolveSearchInput(input: string): ResolvedInput {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return { kind: 'url', url: parsed.href };
      }
    } catch {
      // 无法解析时退回到搜索，交给 Bing 处理。
    }
  }
  return { kind: 'search', url: buildSearchUrl(trimmed) };
}
