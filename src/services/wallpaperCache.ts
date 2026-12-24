import type { UnsplashWallpaperRecord } from '../shared/types';

const DB_NAME = 'bingnewpage-wallpapers';
const DB_VERSION = 2;
const UNSPLASH_STORE = 'unsplash-wallpapers';
const UNSPLASH_KEY = 'current';

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise) {
    return databasePromise;
  }
  databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前浏览器不支持本地图片缓存'));
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      reject(error instanceof Error ? error : new Error('无法打开本地图片缓存'));
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(UNSPLASH_STORE)) {
        db.createObjectStore(UNSPLASH_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        databasePromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('无法打开本地图片缓存'));
    };
    request.onblocked = () => {
      reject(new Error('本地图片缓存被其他标签页占用'));
    };
  });
  databasePromise.catch(() => {
    databasePromise = null;
  });
  return databasePromise;
}

function readOne<T>(storeName: string, key: IDBValidKey): Promise<T | null> {
  return openDatabase().then(
    (db) =>
      new Promise<T | null>((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readonly');
        const request = transaction.objectStore(storeName).get(key);
        request.onsuccess = () => {
          resolve((request.result as T | undefined) ?? null);
        };
        request.onerror = () => {
          reject(request.error ?? new Error('读取本地缓存失败'));
        };
      }),
  );
}

function putOne(storeName: string, value: unknown): Promise<void> {
  return openDatabase().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => {
          reject(transaction.error ?? new Error('写入本地缓存失败'));
        };
        transaction.onabort = () => {
          reject(transaction.error ?? new Error('写入本地缓存被中止'));
        };
        transaction.objectStore(storeName).put(value);
      }),
  );
}

export async function getUnsplashWallpaper(): Promise<UnsplashWallpaperRecord | null> {
  const record = await readOne<UnsplashWallpaperRecord>(UNSPLASH_STORE, UNSPLASH_KEY);
  return record && record.blob instanceof Blob ? record : null;
}

export async function putUnsplashWallpaper(record: UnsplashWallpaperRecord): Promise<void> {
  await putOne(UNSPLASH_STORE, { ...record, id: UNSPLASH_KEY });
}

/** 仅测试用：忘记缓存的数据库连接。 */
export function resetWallpaperCacheConnectionForTests(): void {
  databasePromise = null;
}
