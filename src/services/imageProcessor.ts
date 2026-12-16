import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_DIMENSION,
} from '../shared/constants';

const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export interface ProcessedImage {
  blob: Blob;
  width: number;
  height: number;
}

export function validateImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return '请选择 JPG、PNG 或 WebP 图片';
  }
  if (file.size === 0) {
    return '这个文件是空的，请换一张图片';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return '图片不能超过 20MB';
  }
  return null;
}

/**
 * 在浏览器本地解码并压缩自定义背景图片，最长边不超过 3840px，转成 WebP。
 * 原图不会上传到任何服务器。
 */
export async function processCustomImage(file: File): Promise<ProcessedImage> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('无法读取这张图片，请换一张试试');
  }

  try {
    if (bitmap.width < 1 || bitmap.height < 1) {
      throw new Error('图片尺寸无效');
    }
    const longestEdge = Math.max(bitmap.width, bitmap.height);
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / longestEdge);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('浏览器无法处理这张图片');
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/webp', 0.85);
    });
    if (!blob) {
      throw new Error('图片压缩失败，请换一张试试');
    }
    return { blob, width, height };
  } finally {
    bitmap.close();
  }
}
