import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.hypertrophyos.app',
  appName: 'Hypertrophy OS',
  webDir: 'dist',
  android: {
    backgroundColor: '#0C0E10',
    allowMixedContent: false,
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      style: 'DARK',
    },
    SplashScreen: {
      launchShowDuration: 600,
      backgroundColor: '#0C0E10',
      showSpinner: false,
      androidScaleType: 'CENTER_INSIDE',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_hos',
      iconColor: '#C5F277',
    },
    CapacitorSQLite: {
      androidIsEncryption: false,
    },
  },
};

export default config;
