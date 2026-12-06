/**
 * Client-side Auto Image Compressor
 * Reduces upload size by 70-85% before sending to server / Firebase Storage / Firestore,
 * preserving alpha transparency for PNG cutouts/logos while compressing opaque photos to WebP/JPEG.
 */

export interface CompressImageOptions {
  maxDimension?: number;
  quality?: number;
  preserveAlpha?: boolean;
  skipThresholdBytes?: number;
}

function readFileAsDataUrlRaw(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

function canvasHasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const stepX = Math.max(1, Math.floor(width / 32));
    const stepY = Math.max(1, Math.floor(height / 32));
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let y = 0; y < height; y += stepY) {
      for (let x = 0; x < width; x += stepX) {
        const alpha = data[(y * width + x) * 4 + 3];
        if (alpha < 250) return true;
      }
    }
  } catch {
    // Ignore taint/readback issues
  }
  return false;
}

export async function compressDataUrlIfLarge(
  dataUrl: string,
  options: CompressImageOptions = {}
): Promise<string> {
  if (!dataUrl || typeof dataUrl !== 'string') return dataUrl;
  if (!dataUrl.startsWith('data:image/')) return dataUrl;
  if (dataUrl.startsWith('data:image/svg') || dataUrl.startsWith('data:image/gif')) return dataUrl;

  const {
    maxDimension = 1280,
    quality = 0.8,
    preserveAlpha = true,
  } = options;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let targetW = img.naturalWidth || img.width;
        let targetH = img.naturalHeight || img.height;
        if (!targetW || !targetH) {
          resolve(dataUrl);
          return;
        }
        if (targetW > maxDimension || targetH > maxDimension) {
          if (targetW >= targetH) {
            targetH = Math.round((targetH * maxDimension) / targetW);
            targetW = maxDimension;
          } else {
            targetW = Math.round((targetW * maxDimension) / targetH);
            targetH = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const isPng = dataUrl.startsWith('data:image/png');
        const hasAlpha = isPng && preserveAlpha && canvasHasTransparency(ctx, targetW, targetH);
        let compressed = dataUrl;
        if (hasAlpha) {
          compressed = canvas.toDataURL('image/png');
        } else {
          const webp = canvas.toDataURL('image/webp', quality);
          compressed = webp.startsWith('data:image/webp')
            ? webp
            : canvas.toDataURL('image/jpeg', quality);
        }
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<string> {
  const rawDataUrl = await readFileAsDataUrlRaw(file);
  const threshold = options.skipThresholdBytes ?? 140 * 1024; // 140 KB
  if (
    file.type === 'image/svg+xml' ||
    file.type === 'image/gif' ||
    file.size <= threshold
  ) {
    return rawDataUrl;
  }
  return compressDataUrlIfLarge(rawDataUrl, options);
}
