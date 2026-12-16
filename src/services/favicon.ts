/**
 * 优先使用扩展的本地 favicon 接口；普通网页预览时返回 null，由组件显示首字母回退。
 */
export function getFaviconUrl(pageUrl: string, size = 64): string | null {
  try {
    if (
      typeof chrome !== 'undefined' &&
      chrome.runtime &&
      typeof chrome.runtime.getURL === 'function'
    ) {
      return chrome.runtime.getURL(
        `/_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=${size}`,
      );
    }
  } catch {
    // 忽略：使用首字母回退。
  }
  return null;
}

export interface FallbackVisual {
  letter: string;
  background: string;
  color: string;
}

function hashString(input: string): number {
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

export function getFallbackVisual(title: string, url: string): FallbackVisual {
  let host = url;
  try {
    host = new URL(url).hostname;
  } catch {
    // 使用原始字符串计算颜色。
  }
  const source = title.trim() || host;
  const firstChar = Array.from(source)[0] ?? '?';
  const letter = /[a-z]/i.test(firstChar) ? firstChar.toUpperCase() : firstChar;
  const hue = hashString(host.toLowerCase()) % 360;
  return {
    letter,
    background: `hsl(${hue} 62% 87%)`,
    color: `hsl(${hue} 52% 28%)`,
  };
}
