import { describe, expect, it } from 'vitest';
import {
  applyAspectRatioPreset,
  clientRectToSourceCrop,
  computeRenderedVideoBox,
  roundDownEven,
  sourceCropToOverlayRect,
} from '../src/utils/cropUtils';

describe('cropUtils', () => {
  it('rounds down to even integers with minimum 2', () => {
    expect(roundDownEven(1921)).toBe(1920);
    expect(roundDownEven(1080)).toBe(1080);
    expect(roundDownEven(1)).toBe(2);
    expect(roundDownEven(Number.NaN)).toBe(2);
  });

  it('computes letterboxed and pillarboxed rendered video boxes', () => {
    // 16:9 video in 800x600 container -> pillarboxed? No, 800x450 letterboxed vertically
    const letterbox = computeRenderedVideoBox(800, 600, 1920, 1080);
    expect(letterbox.width).toBeCloseTo(800, 3);
    expect(letterbox.height).toBeCloseTo(450, 3);
    expect(letterbox.left).toBeCloseTo(0, 3);
    expect(letterbox.top).toBeCloseTo(75, 3);

    // 9:16 portrait video in 800x400 container -> pillarboxed horizontally
    const pillarbox = computeRenderedVideoBox(800, 400, 1080, 1920);
    expect(pillarbox.height).toBeCloseTo(400, 3);
    expect(pillarbox.width).toBeCloseTo(225, 3);
    expect(pillarbox.top).toBeCloseTo(0, 3);
    expect(pillarbox.left).toBeCloseTo(287.5, 3);
  });

  it('maps overlay coordinates to clamped even source crop and back', () => {
    const renderedBox = { left: 0, top: 0, width: 640, height: 360 };
    const sourceCrop = clientRectToSourceCrop(
      { x: 100, y: 50, width: 321, height: 181 },
      renderedBox,
      1920,
      1080
    );

    expect(sourceCrop.x).toBe(300);
    expect(sourceCrop.y).toBe(150);
    expect(sourceCrop.width % 2).toBe(0);
    expect(sourceCrop.height % 2).toBe(0);
    expect(sourceCrop.x + sourceCrop.width).toBeLessThanOrEqual(1920);
    expect(sourceCrop.y + sourceCrop.height).toBeLessThanOrEqual(1080);

    const overlay = sourceCropToOverlayRect(sourceCrop, renderedBox, 1920, 1080);
    expect(overlay.x).toBeCloseTo(100, 1);
    expect(overlay.y).toBeCloseTo(50, 1);
  });

  it('applies aspect ratio presets with even dimensions inside source bounds', () => {
    const base = { x: 0, y: 0, width: 1920, height: 1080 };

    const square = applyAspectRatioPreset(base, '1:1', 1920, 1080);
    expect(square.width).toBe(1080);
    expect(square.height).toBe(1080);
    expect(square.x).toBe(420);
    expect(square.y).toBe(0);

    const vertical = applyAspectRatioPreset(base, '9:16', 1920, 1080);
    expect(vertical.height).toBe(1080);
    expect(vertical.width % 2).toBe(0);
    expect(vertical.width).toBe(606);

    const fourThree = applyAspectRatioPreset(base, '4:3', 1920, 1080);
    expect(fourThree.height).toBe(1080);
    expect(fourThree.width).toBe(1440);
  });
});
