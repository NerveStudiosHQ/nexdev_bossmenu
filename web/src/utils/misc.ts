// True when the UI is running in a plain browser (vite dev) rather than inside
// FiveM's CEF, where `invokeNative` is injected. Used to seed mock data so the
// panel is previewable out-of-game.
export const isEnvBrowser = (): boolean => !(window as any).invokeNative;

// Hand a URL off to FiveM. invokeNative('openUrl:silent') is unreliable
// across client builds (and gets swallowed by the Steam overlay), so we
// route through the resource: the client copies the URL to the clipboard
// via ox_lib and notifies the user. Dev preview falls back to window.open.
export const openExternal = (url: string): void => {
  if ((window as any).invokeNative) {
    void fetch(`https://${(window as any).GetParentResourceName?.() ?? 'nexdev_bossmenu'}/openUrl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ url }),
    }).catch(() => {});
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
};
