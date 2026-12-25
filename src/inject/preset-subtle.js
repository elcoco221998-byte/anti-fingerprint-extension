(() => {
  'use strict';
  try {
    Object.defineProperty(globalThis, '__aegis_boot__', {
      value: 'subtle',
      configurable: true,
      enumerable: false,
      writable: true,
    });
  } catch {}
})();
