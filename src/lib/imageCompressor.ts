import imageCompression from 'browser-image-compression';

/**
 * Image processing and compression utility.
 * Automatically resizes and compresses profile photos, club logos, and banners
 * to standard dimensions (e.g. 512x512, 1024x1024, or 1920x1080) before upload,
 * preventing pixelation while optimizing bandwidth and remaining comfortably
 * within storage quotas.
 */

export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  mimeType?: 'image/jpeg' | 'image/webp' | 'image/png';
  maxSizeMB?: number;
}

/**
 * High-performance browser-image-compression with smooth canvas multi-step fallback.
 * Uses WebWorker where supported for non-blocking UI.
 */
export async function compressImage(
  input: File | Blob | string,
  options: CompressOptions = {}
): Promise<string> {
  const {
    maxWidth = 512,
    maxHeight = 512,
    quality = 0.82,
    mimeType = 'image/jpeg',
    maxSizeMB = 0.8
  } = options;

  // External URLs (e.g. unsplash, dicebear) don't need compression
  if (typeof input === 'string' && (input.startsWith('http://') || input.startsWith('https://'))) {
    return input;
  }

  // 1. If input is a File or Blob, attempt web worker browser-image-compression first
  if (typeof input !== 'string' && input instanceof Blob) {
    try {
      const maxDim = Math.max(maxWidth, maxHeight);
      const compressionOptions = {
        maxSizeMB: Math.min(maxSizeMB, 0.9),
        maxWidthOrHeight: maxDim,
        useWebWorker: true,
        initialQuality: quality,
        fileType: mimeType
      };

      const compressedBlob = await imageCompression(input as File, compressionOptions);
      return await blobToDataUrl(compressedBlob);
    } catch (libErr) {
      console.warn('browser-image-compression fallback to canvas pipeline:', libErr);
    }
  }

  // 2. High-fidelity canvas processing fallback (also handles base64 data URLs)
  const dataUrl = typeof input === 'string' ? input : await blobToDataUrl(input);
  return await processCanvasResize(dataUrl, maxWidth, maxHeight, quality, mimeType);
}

/**
 * Resizes avatar and profile pictures to 512x512 with high quality.
 */
export async function processProfilePhoto(fileOrDataUrl: File | Blob | string): Promise<string> {
  return compressImage(fileOrDataUrl, {
    maxWidth: 512,
    maxHeight: 512,
    quality: 0.85,
    mimeType: 'image/jpeg',
    maxSizeMB: 0.35
  });
}

/**
 * Resizes club crests/logos to 512x512 with high quality, preserving PNG transparency if provided.
 */
export async function processLogo(
  fileOrDataUrl: File | Blob | string,
  preserveTransparency = true
): Promise<string> {
  const isPng =
    (typeof fileOrDataUrl !== 'string' && fileOrDataUrl instanceof File && fileOrDataUrl.type === 'image/png') ||
    (typeof fileOrDataUrl === 'string' && fileOrDataUrl.startsWith('data:image/png'));

  return compressImage(fileOrDataUrl, {
    maxWidth: 512,
    maxHeight: 512,
    quality: 0.88,
    mimeType: preserveTransparency && isPng ? 'image/png' : 'image/jpeg',
    maxSizeMB: 0.35
  });
}

/**
 * Resizes team banners / squad photos up to 1024x1024 or 1920x1080 HD without losing clarity.
 */
export async function processTeamSquadPhoto(fileOrDataUrl: File | Blob | string): Promise<string> {
  return compressImage(fileOrDataUrl, {
    maxWidth: 1920,
    maxHeight: 1080,
    quality: 0.88,
    mimeType: 'image/jpeg',
    maxSizeMB: 0.75
  });
}

/**
 * High quality canvas resizing with stepped downscaling to prevent aliasing/pixelation.
 */
function processCanvasResize(
  dataUrl: string,
  maxWidth: number,
  maxHeight: number,
  quality: number,
  mimeType: 'image/jpeg' | 'image/webp' | 'image/png'
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      let { width, height } = img;

      // Calculate aspect ratio preserving target dimensions
      if (width > height) {
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      width = Math.max(1, width);
      height = Math.max(1, height);

      // Multi-step downscaling if image is more than 2x target size for optimal sharpness
      let currentCanvas: HTMLCanvasElement = document.createElement('canvas');
      let currentWidth = img.naturalWidth;
      let currentHeight = img.naturalHeight;
      currentCanvas.width = currentWidth;
      currentCanvas.height = currentHeight;

      let currentCtx = currentCanvas.getContext('2d');
      if (!currentCtx) {
        resolve(dataUrl);
        return;
      }
      currentCtx.drawImage(img, 0, 0);

      // Step-down halve steps until within 2x of target
      while (currentWidth * 0.5 > width && currentHeight * 0.5 > height) {
        const nextCanvas = document.createElement('canvas');
        currentWidth = Math.round(currentWidth * 0.5);
        currentHeight = Math.round(currentHeight * 0.5);
        nextCanvas.width = currentWidth;
        nextCanvas.height = currentHeight;
        const nextCtx = nextCanvas.getContext('2d');
        if (!nextCtx) break;
        nextCtx.imageSmoothingEnabled = true;
        nextCtx.imageSmoothingQuality = 'high';
        nextCtx.drawImage(currentCanvas, 0, 0, currentWidth, currentHeight);
        currentCanvas = nextCanvas;
      }

      // Final target draw
      const finalCanvas = document.createElement('canvas');
      finalCanvas.width = width;
      finalCanvas.height = height;
      const finalCtx = finalCanvas.getContext('2d');
      if (!finalCtx) {
        resolve(dataUrl);
        return;
      }

      if (mimeType === 'image/jpeg') {
        finalCtx.fillStyle = '#ffffff';
        finalCtx.fillRect(0, 0, width, height);
      }

      finalCtx.imageSmoothingEnabled = true;
      finalCtx.imageSmoothingQuality = 'high';
      finalCtx.drawImage(currentCanvas, 0, 0, width, height);

      try {
        const compressed = finalCanvas.toDataURL(mimeType, quality);
        resolve(compressed);
      } catch (err) {
        console.warn('Canvas toDataURL warning:', err);
        resolve(dataUrl);
      }
    };

    img.onerror = () => {
      resolve(dataUrl);
    };

    img.src = dataUrl;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Ensures any stored string image in Firestore is within safe document bounds
 * while maintaining crisp resolution up to 1024x1024 / 1200x1200.
 */
export async function sanitizeImageField(
  val: string | undefined,
  maxWidth = 1024,
  maxHeight = 1024,
  quality = 0.85
): Promise<string | undefined> {
  if (!val) return val;
  // If it's a huge uncompressed base64 data url (> 600KB character length)
  if (val.startsWith('data:image/') && val.length > 500000) {
    try {
      return await compressImage(val, { maxWidth, maxHeight, quality });
    } catch (e) {
      console.warn('Could not compress image field:', e);
      return val;
    }
  }
  return val;
}
