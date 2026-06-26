import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.capstone.kiosk',
  appName: '키오스크 시뮬레이터',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
