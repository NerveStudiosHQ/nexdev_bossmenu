// True when the UI is running in a plain browser (vite dev) rather than inside
// FiveM's CEF, where `invokeNative` is injected. Used to seed mock data so the
// panel is previewable out-of-game.
export const isEnvBrowser = (): boolean => !(window as any).invokeNative;
