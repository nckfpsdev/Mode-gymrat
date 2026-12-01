import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform();

/**
 * Android integration: hardware back button closes open sheets first, then
 * navigates back in history; on the home route it minimises the app.
 */
export function setupNativeShell() {
  if (!isNative) return;
  App.addListener('backButton', () => {
    const openDialog = document.querySelector('dialog[open]');
    if (openDialog) {
      window.dispatchEvent(new Event('hos:back'));
      return;
    }
    const h = window.location.hash.replace(/^#/, '') || '/';
    if (h === '/' ) App.minimizeApp();
    else window.history.back();
  });
  SplashScreen.hide().catch(() => undefined);
}

export async function applyStatusBar(theme: 'dark' | 'light') {
  if (!isNative) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light });
  } catch {
    /* not available */
  }
}
