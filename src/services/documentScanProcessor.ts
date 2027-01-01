export type ScanFilterMode = 'crisp' | 'bw' | 'original';

export interface NormalizedCropRect {
  x: number; // 0..1 relative to image width
  y: number; // 0..1 relative to image height
  width: number; // 0..1
  height: number; // 0..1
}

export interface ProcessScanOptions {
  filter: ScanFilterMode;
  rotation?: 0 | 90 | 180 | 270;
  maxDimension?: number;
  cropRect?: NormalizedCropRect | null;
}

export interface ProcessedScanResult {
  dataUrl: string;
  width: number;
  height: number;
  sharpnessScore: number;
  sharpnessLabel: 'Sharp Focus' | 'Good Clarity' | 'Slight Softness';
}

export function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}

/**
 * Estimates image focus sharpness via fast Laplacian variance on sampled luminance pixels.
 * Higher score = crisper text edges.
 */
function computeSharpnessScore(data: Uint8ClampedArray, width: number, height: number): number {
  const stepX = Math.max(1, Math.floor(width / 320));
  const stepY = Math.max(1, Math.floor(height / 320));
  const marginX = Math.max(2, Math.floor(width * 0.08));
  const marginY = Math.max(2, Math.floor(height * 0.08));

  const lumaAt = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  };

  let sum = 0;
  let sumSq = 0;
  let count = 0;

  for (let y = marginY; y < height - marginY; y += stepY) {
    for (let x = marginX; x < width - marginX; x += stepX) {
      const center = lumaAt(x, y);
      const lap =
        lumaAt(x - 1, y) +
        lumaAt(x + 1, y) +
        lumaAt(x, y - 1) +
        lumaAt(x, y + 1) -
        4 * center;
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }

  if (count === 0) return 0;
  const mean = sum / count;
  return Math.max(0, sumSq / count - mean * mean);
}

function classifySharpness(score: number): 'Sharp Focus' | 'Good Clarity' | 'Slight Softness' {
  if (score >= 160) return 'Sharp Focus';
  if (score >= 65) return 'Good Clarity';
  return 'Slight Softness';
}

/**
 * Applies adaptive histogram contrast stretch + edge-preserving unsharp mask
 * to rescue micro/small A4 print and mild camera softness without harsh artifacts.
 */
function applyCrispTextEnhancement(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  sharpenAmount = 0.72
): void {
  const totalPixels = width * height;

  // 1. Sample luma histogram for adaptive paper/ink contrast stretch
  const hist = new Uint32Array(256);
  const sampleStep = Math.max(1, Math.floor(totalPixels / 80000));
  let sampled = 0;

  for (let p = 0; p < totalPixels; p += sampleStep) {
    const idx = p * 4;
    const lum = Math.round(0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2]);
    hist[lum]++;
    sampled++;
  }

  let blackPt = 18;
  let whitePt = 242;
  const lowTarget = sampled * 0.018;
  const highTarget = sampled * 0.965;
  let acc = 0;

  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= lowTarget) {
      blackPt = Math.min(75, Math.max(8, i));
      break;
    }
  }

  acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= highTarget) {
      whitePt = Math.max(175, Math.min(250, i));
      break;
    }
  }

  const span = Math.max(60, whitePt - blackPt);

  // Precompute luma gain lookup curve (slight S-curve to deepen ink and brighten paper)
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    let norm = (v - blackPt) / span;
    if (norm < 0) norm = 0;
    if (norm > 1) norm = 1;
    // Mild contrast S-curve + slight paper highlight lift
    const curved = norm < 0.5
      ? 0.5 * Math.pow(norm * 2, 1.15)
      : 1 - 0.5 * Math.pow((1 - norm) * 2, 1.25);
    lut[v] = Math.round(curved * 255);
  }

  const luma = new Uint8ClampedArray(totalPixels);
  for (let p = 0; p < totalPixels; p++) {
    const idx = p * 4;
    const r = pixels[idx];
    const g = pixels[idx + 1];
    const b = pixels[idx + 2];
    const origY = 0.299 * r + 0.587 * g + 0.114 * b;
    const yi = origY < 0 ? 0 : origY > 255 ? 255 : origY | 0;
    const targetY = lut[yi];
    luma[p] = targetY;

    const ratio = origY > 1 ? targetY / origY : 1;
    const blendedRatio = 0.25 + 0.75 * ratio;
    const delta = targetY - origY;

    pixels[idx] = clampByte(r * 0.3 + (r * blendedRatio + delta * 0.25) * 0.7);
    pixels[idx + 1] = clampByte(g * 0.3 + (g * blendedRatio + delta * 0.25) * 0.7);
    pixels[idx + 2] = clampByte(b * 0.3 + (b * blendedRatio + delta * 0.25) * 0.7);
  }

  // 2. Thresholded 3x3 Unsharp Mask on luminance channel (crisps micro text strokes)
  const blurred = new Uint8ClampedArray(totalPixels);
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const i = row + x;
      const avg =
        (luma[i - width - 1] +
          luma[i - width] * 2 +
          luma[i - width + 1] +
          luma[i - 1] * 2 +
          luma[i] * 4 +
          luma[i + 1] * 2 +
          luma[i + width - 1] +
          luma[i + width] * 2 +
          luma[i + width + 1]) >>
        4;
      blurred[i] = avg;
    }
  }

  const noiseThreshold = 4;
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const p = row + x;
      const detail = luma[p] - blurred[p];
      if (Math.abs(detail) <= noiseThreshold) continue;
      const boost = detail * sharpenAmount;
      const idx = p * 4;
      pixels[idx] = clampByte(pixels[idx] + boost);
      pixels[idx + 1] = clampByte(pixels[idx + 1] + boost);
      pixels[idx + 2] = clampByte(pixels[idx + 2] + boost);
    }
  }
}

/**
 * Integral-image local illumination normalization + crisp B&W Document Scan look.
 * Eliminates uneven lighting/shadows on A4 sheets and isolates small dark text cleanly.
 */
function applyBWDocumentScan(pixels: Uint8ClampedArray, width: number, height: number): void {
  const totalPixels = width * height;
  const gray = new Uint8ClampedArray(totalPixels);

  for (let p = 0; p < totalPixels; p++) {
    const idx = p * 4;
    gray[p] = clampByte(0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2]);
  }

  // Build 2D prefix sum (integral image)
  const stride = width + 1;
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const gRow = y * width;
    const iRow = (y + 1) * stride;
    const prevRow = y * stride;
    for (let x = 0; x < width; x++) {
      rowSum += gray[gRow + x];
      integral[iRow + x + 1] = integral[prevRow + x + 1] + rowSum;
    }
  }

  // Local box mean radius (~2.8% of shorter page edge, ~30–55px on A4)
  const r = Math.max(18, Math.min(60, Math.round(Math.min(width, height) * 0.028)));
  const normalized = new Uint8ClampedArray(totalPixels);

  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(height - 1, y + r);
    const iy0 = y0 * stride;
    const iy1 = (y1 + 1) * stride;
    const row = y * width;

    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(width - 1, x + r);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[iy1 + x1 + 1] -
        integral[iy0 + x1 + 1] -
        integral[iy1 + x0] +
        integral[iy0 + x0];
      const localMean = Math.max(36, sum / area);

      const p = row + x;
      // Illumination-invariant ink reflectance ratio
      let val = (gray[p] / localMean) * 246;
      // Adaptive paper-white snap & crisp ink deepening without destroying anti-aliasing
      if (val > 224) {
        val = 255;
      } else if (val < 185) {
        val = Math.max(0, (val / 185) * 140 - 14);
      } else {
        // Smooth transition zone [185..224] -> [126..255]
        const t = (val - 185) / (224 - 185);
        val = 126 + t * (255 - 126);
      }
      normalized[p] = clampByte(val);
    }
  }

  // Light unsharp pass to keep tiny B&W glyphs razor crisp
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const p = row + x;
      let finalVal = normalized[p];
      if (x > 0 && x < width - 1 && y > 0 && y < height - 1) {
        const blur =
          (normalized[p - width] + normalized[p + width] + normalized[p - 1] + normalized[p + 1]) >> 2;
        const detail = normalized[p] - blur;
        if (Math.abs(detail) > 6) {
          finalVal = clampByte(normalized[p] + detail * 0.45);
        }
      }
      const idx = p * 4;
      pixels[idx] = finalVal;
      pixels[idx + 1] = finalVal;
      pixels[idx + 2] = finalVal;
    }
  }
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

/**
 * Normalizes resolution, applies optional guide crop & rotation, computes sharpness,
 * and enhances document legibility for micro-text OCR.
 */
export async function processDocumentImage(
  rawDataUrl: string,
  options: ProcessScanOptions
): Promise<ProcessedScanResult> {
  const img = await loadImageFromDataUrl(rawDataUrl);

  const crop = options.cropRect;
  const sx = crop ? Math.max(0, Math.floor(crop.x * img.naturalWidth)) : 0;
  const sy = crop ? Math.max(0, Math.floor(crop.y * img.naturalHeight)) : 0;
  const sw = crop
    ? Math.max(32, Math.min(img.naturalWidth - sx, Math.round(crop.width * img.naturalWidth)))
    : img.naturalWidth;
  const sh = crop
    ? Math.max(32, Math.min(img.naturalHeight - sy, Math.round(crop.height * img.naturalHeight)))
    : img.naturalHeight;

  const rotation = options.rotation || 0;
  const rotated = rotation === 90 || rotation === 270;
  const baseW = rotated ? sh : sw;
  const baseH = rotated ? sw : sh;

  const maxDim = options.maxDimension || 1680;
  const longEdge = Math.max(baseW, baseH);

  // Upscale low-res webcam frames (e.g. 720p) slightly up to 1.35x so sharpening has room for micro text
  let scale = 1;
  if (longEdge > maxDim) {
    scale = maxDim / longEdge;
  } else if (longEdge < 1280 && options.filter !== 'original') {
    scale = Math.min(1.35, 1680 / longEdge);
  }

  const outW = Math.max(64, Math.round(baseW * scale));
  const outH = Math.max(64, Math.round(baseH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Failed to create image processing canvas context.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  if (rotation !== 0) {
    ctx.rotate((rotation * Math.PI) / 180);
  }
  const drawW = rotated ? outH : outW;
  const drawH = rotated ? outW : outH;
  ctx.drawImage(img, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, outW, outH);
  const sharpnessScore = computeSharpnessScore(imgData.data, outW, outH);
  const sharpnessLabel = classifySharpness(sharpnessScore);

  if (options.filter === 'crisp') {
    applyCrispTextEnhancement(imgData.data, outW, outH, 0.72);
    ctx.putImageData(imgData, 0, 0);
  } else if (options.filter === 'bw') {
    applyBWDocumentScan(imgData.data, outW, outH);
    ctx.putImageData(imgData, 0, 0);
  }

  // Compact JPEG keeps micro-text strokes sharp while staying small (~250KB-600KB) for rapid upload
  const primaryQuality = Math.max(outW, outH) > 1400 ? 0.82 : 0.85;
  let outputDataUrl = canvas.toDataURL('image/jpeg', primaryQuality);
  if (outputDataUrl.length > 1_200_000) {
    outputDataUrl = canvas.toDataURL('image/jpeg', 0.74);
  }

  return {
    dataUrl: outputDataUrl,
    width: outW,
    height: outH,
    sharpnessScore: Math.round(sharpnessScore),
    sharpnessLabel,
  };
}

/**
 * Maps an overlay guide element's screen rectangle onto normalized [0..1]
 * coordinates of the displayed object-contain <video> stream frame.
 */
export function computeGuideCropForVideo(
  video: HTMLVideoElement,
  guideElement: HTMLElement,
  safetyMarginRatio = 0.025
): NormalizedCropRect | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;

  const videoRect = video.getBoundingClientRect();
  const guideRect = guideElement.getBoundingClientRect();
  if (!videoRect.width || !videoRect.height || !guideRect.width || !guideRect.height) {
    return null;
  }

  // object-contain geometry inside the <video> box
  const scale = Math.min(videoRect.width / vw, videoRect.height / vh);
  const drawnW = vw * scale;
  const drawnH = vh * scale;
  const drawnLeft = videoRect.left + (videoRect.width - drawnW) / 2;
  const drawnTop = videoRect.top + (videoRect.height - drawnH) / 2;

  const rawX = (guideRect.left - drawnLeft) / drawnW;
  const rawY = (guideRect.top - drawnTop) / drawnH;
  const rawW = guideRect.width / drawnW;
  const rawH = guideRect.height / drawnH;

  const padX = rawW * safetyMarginRatio;
  const padY = rawH * safetyMarginRatio;

  const x = Math.max(0, rawX - padX);
  const y = Math.max(0, rawY - padY);
  const maxW = 1 - x;
  const maxH = 1 - y;
  const width = Math.min(maxW, rawW + padX * 2);
  const height = Math.min(maxH, rawH + padY * 2);

  if (width < 0.15 || height < 0.15) return null;

  return { x, y, width, height };
}
