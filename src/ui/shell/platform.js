// Where the page runs.

/** Whether the page runs in the iPhone app, where Capacitor injects window.Capacitor. */
export function isNativeApp() {
  const cap = globalThis.window?.Capacitor;
  return typeof cap?.isNativePlatform === 'function' && cap.isNativePlatform();
}
