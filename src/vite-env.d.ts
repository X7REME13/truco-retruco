/// <reference types="vite/client" />

interface DevicePosture extends EventTarget {
  readonly type: 'continuous' | 'folded';
  onchange: ((this: DevicePosture, ev: Event) => unknown) | null;
}

interface ViewportSegmentsOverlay {
  readonly segments?: readonly DOMRect[] | null;
}

interface Navigator {
  readonly devicePosture?: DevicePosture;
}

interface Window {
  readonly viewport?: ViewportSegmentsOverlay;
}
