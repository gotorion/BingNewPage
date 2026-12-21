export const MAX_SHORTCUTS = 10;
export const MAX_SHORTCUT_TITLE_LENGTH = 60;
export const MAX_SHORTCUT_URL_LENGTH = 2048;

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 3840;

export const OVERLAY_DEFAULT = 25;
export const OVERLAY_MIN = 0;
export const OVERLAY_MAX = 70;
export const BLUR_DEFAULT = 8;
export const BLUR_MIN = 0;
export const BLUR_MAX = 20;

/** 图片背景加载失败时的兜底纯色背景。 */
export const FALLBACK_BACKGROUND_COLOR = '#1b2c3d';

export const BING_HOME_URL = 'https://www.bing.com/';
export const BING_SEARCH_URL = 'https://www.bing.com/search';

export const BING_WALLPAPER_API =
  'https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=1&mkt=zh-CN';

export const UNSPLASH_HOME_URL = 'https://unsplash.com';
export const UNSPLASH_IMAGE_WIDTH = 1920;
export const UNSPLASH_IMAGE_QUALITY = 80;

/** 精选的 Unsplash 图片 ID，随机取用，无需 API Key。 */
export const UNSPLASH_PHOTO_IDS = [
  'photo-1506744038136-46273834b3fb',
  'photo-1470071459604-3b5ec3a7fe05',
  'photo-1441974231531-c6227db76b6e',
  'photo-1501785888041-af3ef285b470',
  'photo-1469474968028-56623f02e42e',
  'photo-1518837695005-2083093ee35b',
  'photo-1433086966358-54859d0ed716',
  'photo-1490750967868-88aa4486c946',
  'photo-1447752875215-b2761acb3c5d',
  'photo-1500534314209-a25ddb2bd429',
  'photo-1470252649378-9c29740c9fa8',
  'photo-1497436072909-60f360e1d4b1',
  'photo-1519681393784-d120267933ba',
  'photo-1439066615861-d1af74d74000',
  'photo-1500534623283-312aade485b7',
  'photo-1426604966848-d7adac402bff',
] as const;
