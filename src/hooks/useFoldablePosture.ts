import { useEffect, useState } from 'react';

export type LayoutModePreference = 'auto' | 'standard' | 'flex' | 'book';
export type EffectiveLayoutMode = 'standard' | 'flex' | 'book';

export interface HardwarePosture {
  devicePosture: 'folded' | 'continuous' | 'unknown';
  segmentAxis: 'none' | 'vertical' | 'horizontal';
  segmentCount: number;
  detectedMode: EffectiveLayoutMode;
  topSegmentHeightPx: number | null;
  verticalHingePx: number | null;
  leftSegmentWidthPx: number | null;
  horizontalHingePx: number | null;
}

function readHardwarePosture(): HardwarePosture {
  if (typeof window === 'undefined') {
    return {
      devicePosture: 'unknown',
      segmentAxis: 'none',
      segmentCount: 1,
      detectedMode: 'standard',
      topSegmentHeightPx: null,
      verticalHingePx: null,
      leftSegmentWidthPx: null,
      horizontalHingePx: null,
    };
  }

  const rawPosture = navigator.devicePosture?.type;
  const devicePosture: HardwarePosture['devicePosture'] =
    rawPosture === 'folded' || rawPosture === 'continuous'
      ? rawPosture
      : 'unknown';

  const vMatch = window.matchMedia?.('(vertical-viewport-segments: 2)').matches ?? false;
  const hMatch = window.matchMedia?.('(horizontal-viewport-segments: 2)').matches ?? false;

  const segments = window.viewport?.segments ?? null;
  const segmentCount = segments && segments.length > 0 ? segments.length : 1;

  let segmentAxis: HardwarePosture['segmentAxis'] = 'none';
  let topSegmentHeightPx: number | null = null;
  let verticalHingePx: number | null = null;
  let leftSegmentWidthPx: number | null = null;
  let horizontalHingePx: number | null = null;

  if (segments && segments.length >= 2) {
    const s0 = segments[0]!;
    const s1 = segments[1]!;

    if (Math.abs(s1.top - s0.bottom) >= 0 && s1.top >= s0.bottom - 1 && Math.abs(s0.left - s1.left) < 8) {
      segmentAxis = 'vertical';
      topSegmentHeightPx = Math.round(s0.height);
      verticalHingePx = Math.max(0, Math.round(s1.top - s0.bottom));
    } else if (s1.left >= s0.right - 1 && Math.abs(s0.top - s1.top) < 8) {
      segmentAxis = 'horizontal';
      leftSegmentWidthPx = Math.round(s0.width);
      horizontalHingePx = Math.max(0, Math.round(s1.left - s0.right));
    }
  }

  if (segmentAxis === 'none') {
    if (vMatch) segmentAxis = 'vertical';
    else if (hMatch) segmentAxis = 'horizontal';
  }

  let detectedMode: EffectiveLayoutMode = 'standard';
  if (segmentAxis === 'vertical') {
    detectedMode = 'flex';
  } else if (segmentAxis === 'horizontal') {
    detectedMode = 'book';
  }

  return {
    devicePosture,
    segmentAxis,
    segmentCount,
    detectedMode,
    topSegmentHeightPx,
    verticalHingePx,
    leftSegmentWidthPx,
    horizontalHingePx,
  };
}

/**
 * Tracks W3C Device Posture API (`navigator.devicePosture`), Viewport Segments API
 * (`window.viewport.segments`), and CSS viewport-segments media queries so the app
 * adapts cleanly between closed cover screens, vertical Flex/Tabletop splits, and
 * horizontal Book/Dual-Pane foldable postures.
 */
export function useFoldablePosture(preference: LayoutModePreference) {
  const [hardware, setHardware] = useState<HardwarePosture>(() => readHardwarePosture());

  useEffect(() => {
    const update = () => setHardware(readHardwarePosture());

    const postureTarget = navigator.devicePosture;
    postureTarget?.addEventListener?.('change', update);

    const vQuery = window.matchMedia?.('(vertical-viewport-segments: 2)');
    const hQuery = window.matchMedia?.('(horizontal-viewport-segments: 2)');
    vQuery?.addEventListener?.('change', update);
    hQuery?.addEventListener?.('change', update);

    window.addEventListener('resize', update);

    return () => {
      postureTarget?.removeEventListener?.('change', update);
      vQuery?.removeEventListener?.('change', update);
      hQuery?.removeEventListener?.('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const effectiveMode: EffectiveLayoutMode =
    preference === 'auto' ? hardware.detectedMode : preference;

  return {
    hardware,
    effectiveMode,
    isHardwareFolded: hardware.segmentAxis !== 'none' || hardware.devicePosture === 'folded',
  };
}
