import { MAX_SHORTCUTS } from '../shared/constants';
import { titleFromUrl } from '../shared/validation';
import type { Shortcut } from '../shared/types';

interface TopSite {
  url: string;
  title?: string;
}

export interface TopSitesResult {
  shortcuts: Shortcut[];
  available: boolean;
}

function hasTopSites(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.topSites !== 'undefined' &&
    typeof chrome.topSites.get === 'function'
  );
}

/** 把浏览器返回的常访站点转成主页可用的快捷方式，过滤非法地址、去重并限制数量。 */
export function normalizeTopSites(sites: TopSite[]): Shortcut[] {
  const result: Shortcut[] = [];
  const seen = new Set<string>();
  for (const site of sites) {
    if (result.length >= MAX_SHORTCUTS) {
      break;
    }
    if (!site || typeof site.url !== 'string') {
      continue;
    }
    let parsed: URL;
    try {
      parsed = new URL(site.url);
    } catch {
      continue;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      continue;
    }
    const url = parsed.href;
    if (seen.has(url)) {
      continue;
    }
    seen.add(url);
    const typedTitle = typeof site.title === 'string' ? site.title.trim() : '';
    result.push({
      id: `top-${url}`,
      title: typedTitle || titleFromUrl(url) || parsed.hostname,
      url,
    });
  }
  return result;
}

/**
 * 读取浏览器最常访问的站点。
 * 在普通网页预览（vite dev / 测试）下没有 topSites 接口，返回空列表并标记不可用。
 */
export async function loadTopSites(): Promise<TopSitesResult> {
  if (!hasTopSites()) {
    return { shortcuts: [], available: false };
  }
  try {
    const sites = await chrome.topSites.get();
    return { shortcuts: normalizeTopSites(sites), available: true };
  } catch (error) {
    console.error('读取常访站点失败', error);
    return { shortcuts: [], available: false };
  }
}
