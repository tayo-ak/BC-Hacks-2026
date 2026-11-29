// Runs before every test file (see vitest.config.mjs → setupFiles).
// Only does something in jsdom tests (the ones marked `@vitest-environment jsdom`).
// Add new jsdom stand-ins HERE rather than re-stubbing them in individual tests.

import { afterEach } from 'vitest';

if (typeof window !== 'undefined') {
  const { cleanup } = await import('@testing-library/react');

  // Remove anything rendered after each test (no Vitest globals, so it isn't automatic).
  afterEach(() => cleanup());

  // Browser features jsdom doesn't have.
  window.ResizeObserver ??= class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Element.prototype.scrollTo ??= function scrollTo() {};
  // jsdom has no canvas drawing: getContext() returns null (games skip drawing then)
  // instead of printing "Not implemented" errors.
  HTMLCanvasElement.prototype.getContext = () => null;
  // A minimal PointerEvent: a MouseEvent with a pointerId.
  window.PointerEvent ??= class PointerEvent extends MouseEvent {
    constructor(type, init = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
    }
  };
}
