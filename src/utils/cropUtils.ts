import type { CropAspectPreset, VideoCropConfig } from '../../shared/types';

export interface BoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function roundDownEven(value: number, min = 2): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.floor(value / 2) * 2);
}

/**
 * Computes the rendered content box of an `object-fit: contain` video element
 * inside its container (accounting for letterboxing/pillarboxing).
 */
export function computeRenderedVideoBox(
  containerWidth: number,
  containerHeight: number,
  videoWidth: number,
  videoHeight: number
): BoxRect {
  if (
    !Number.isFinite(containerWidth) ||
    !Number.isFinite(containerHeight) ||
    !Number.isFinite(videoWidth) ||
    !Number.isFinite(videoHeight) ||
    containerWidth <= 0 ||
    containerHeight <= 0 ||
    videoWidth <= 0 ||
    videoHeight <= 0
  ) {
    return {
      left: 0,
      top: 0,
      width: Math.max(0, Number.isFinite(containerWidth) ? containerWidth : 0),
      height: Math.max(0, Number.isFinite(containerHeight) ? containerHeight : 0),
    };
  }

  const scale = Math.min(containerWidth / videoWidth, containerHeight / videoHeight);
  const width = videoWidth * scale;
  const height = videoHeight * scale;
  const left = (containerWidth - width) / 2;
  const top = (containerHeight - height) / 2;

  return { left, top, width, height };
}

/**
 * Converts a crop rectangle in rendered overlay coordinates (relative to renderedBox)
 * into clamped, even-dimensioned source video pixel coordinates.
 */
export function clientRectToSourceCrop(
  overlayRect: CropRect,
  renderedBox: BoxRect,
  sourceWidth: number,
  sourceHeight: number
): CropRect {
  if (
    renderedBox.width <= 0 ||
    renderedBox.height <= 0 ||
    sourceWidth < 2 ||
    sourceHeight < 2
  ) {
    return { x: 0, y: 0, width: Math.max(2, sourceWidth), height: Math.max(2, sourceHeight) };
  }

  const scaleX = sourceWidth / renderedBox.width;
  const scaleY = sourceHeight / renderedBox.height;

  const rawX = Math.round(Math.max(0, overlayRect.x) * scaleX);
  const rawY = Math.round(Math.max(0, overlayRect.y) * scaleY);
  const x = Math.min(Math.max(0, rawX), Math.max(0, sourceWidth - 2));
  const y = Math.min(Math.max(0, rawY), Math.max(0, sourceHeight - 2));

  const maxW = Math.max(2, roundDownEven(sourceWidth - x));
  const maxH = Math.max(2, roundDownEven(sourceHeight - y));

  const width = Math.min(maxW, roundDownEven(overlayRect.width * scaleX));
  const height = Math.min(maxH, roundDownEven(overlayRect.height * scaleY));

  return { x, y, width, height };
}

/**
 * Converts source pixel crop coordinates into rendered overlay coordinates
 * relative to `renderedBox`.
 */
export function sourceCropToOverlayRect(
  crop: CropRect,
  renderedBox: BoxRect,
  sourceWidth: number,
  sourceHeight: number
): CropRect {
  if (sourceWidth <= 0 || sourceHeight <= 0 || renderedBox.width <= 0 || renderedBox.height <= 0) {
    return { x: 0, y: 0, width: renderedBox.width, height: renderedBox.height };
  }

  const scaleX = renderedBox.width / sourceWidth;
  const scaleY = renderedBox.height / sourceHeight;

  return {
    x: crop.x * scaleX,
    y: crop.y * scaleY,
    width: crop.width * scaleX,
    height: crop.height * scaleY,
  };
}

function getAspectRatioValue(preset: CropAspectPreset): number | null {
  switch (preset) {
    case '16:9':
      return 16 / 9;
    case '9:16':
      return 9 / 16;
    case '4:3':
      return 4 / 3;
    case '1:1':
      return 1;
    case 'free':
    default:
      return null;
  }
}

/**
 * Adjusts a crop rectangle to satisfy an aspect-ratio preset while remaining
 * within `[sourceWidth, sourceHeight]` with even `width` and `height`.
 */
export function applyAspectRatioPreset(
  crop: Pick<VideoCropConfig, 'x' | 'y' | 'width' | 'height'>,
  preset: CropAspectPreset,
  sourceWidth: number,
  sourceHeight: number
): CropRect {
  const safeSrcW = Math.max(2, roundDownEven(sourceWidth));
  const safeSrcH = Math.max(2, roundDownEven(sourceHeight));
  const ratio = getAspectRatioValue(preset);

  if (ratio === null) {
    const x = Math.min(Math.max(0, Math.round(crop.x)), safeSrcW - 2);
    const y = Math.min(Math.max(0, Math.round(crop.y)), safeSrcH - 2);
    const width = Math.min(roundDownEven(safeSrcW - x), roundDownEven(crop.width));
    const height = Math.min(roundDownEven(safeSrcH - y), roundDownEven(crop.height));
    return { x, y, width, height };
  }

  let width = safeSrcW;
  let height = roundDownEven(width / ratio);
  if (height > safeSrcH) {
    height = safeSrcH;
    width = roundDownEven(height * ratio);
  }
  width = Math.min(safeSrcW, Math.max(2, width));
  height = Math.min(safeSrcH, Math.max(2, height));

  const x = Math.max(0, Math.floor((safeSrcW - width) / 2));
  const y = Math.max(0, Math.floor((safeSrcH - height) / 2));

  return { x, y, width, height };
}
