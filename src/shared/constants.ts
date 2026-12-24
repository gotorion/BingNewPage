import type { UnsplashCategoryDef, UnsplashCategoryId } from './types';

/** 图片加载失败时的兜底纯色背景。 */
export const FALLBACK_BACKGROUND_COLOR = '#1b2c3d';

export const UNSPLASH_HOME_URL = 'https://unsplash.com';
/** 4K 宽度（3840px），配合 Unsplash CDN 缩放参数使用。 */
export const UNSPLASH_IMAGE_WIDTH = 3840;
export const UNSPLASH_IMAGE_QUALITY = 80;

/** Unsplash 分类来源：每个分类是一组精选图片直链，无需 API Key。 */
export const UNSPLASH_CATEGORIES: readonly UnsplashCategoryDef[] = [
  {
    id: 'nature',
    label: '自然风光',
    photoIds: [
      'photo-1506744038136-46273834b3fb',
      'photo-1470071459604-3b5ec3a7fe05',
      'photo-1441974231531-c6227db76b6e',
      'photo-1447752875215-b2761acb3c5d',
      'photo-1426604966848-d7adac402bff',
      'photo-1439066615861-d1af74d74000',
      'photo-1501785888041-af3ef285b470',
      'photo-1469474968028-56623f02e42e',
      'photo-1470252649378-9c29740c9fa8',
    ],
  },
  {
    id: 'ocean',
    label: '海洋沙滩',
    photoIds: [
      'photo-1518837695005-2083093ee35b',
      'photo-1433086966358-54859d0ed716',
      'photo-1507525428031-b723cf961d3e',
      'photo-1519046904884-53103b34b206',
      'photo-1505118380757-91f5ce3941af',
      'photo-1505142468610-359e7d316be0',
    ],
  },
  {
    id: 'city',
    label: '城市建筑',
    photoIds: [
      'photo-1449824913935-59a10b8d2000',
      'photo-1477959858617-67f57a9f63ff',
      'photo-1486406146926-c627a92ad1ab',
      'photo-1519501025264-65ba15a82390',
      'photo-1444723121867-7a241cacace9',
      'photo-1497436072909-60f360e1d4b1',
    ],
  },
  {
    id: 'night',
    label: '星空夜色',
    photoIds: [
      'photo-1519681393784-d120267933ba',
      'photo-1500534314209-a25ddb2bd429',
      'photo-1419242902214-272b3f66ee7a',
      'photo-1462331940025-496dfbfc7564',
      'photo-1500534623283-312aade485b7',
    ],
  },
  {
    id: 'renaissance',
    label: '文艺复兴',
    photoIds: [
      'photo-1519677100203-a0e668c92439',
      'photo-1570077188670-e3a8d69ac5ff',
      'photo-1524231757912-21f4fe3a7200',
      'photo-1531572753322-ad063cecc140',
      'photo-1547841243-eacb14453cd9',
    ],
  },
];

export function isUnsplashCategoryId(value: string): value is UnsplashCategoryId {
  return UNSPLASH_CATEGORIES.some((category) => category.id === value);
}

export function getUnsplashCategory(id: UnsplashCategoryId): UnsplashCategoryDef {
  return UNSPLASH_CATEGORIES.find((category) => category.id === id) ?? UNSPLASH_CATEGORIES[0];
}