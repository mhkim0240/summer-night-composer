import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.summernight.composer',
  appName: 'Summer Night Composer',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
