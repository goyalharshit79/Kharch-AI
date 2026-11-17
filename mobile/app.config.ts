import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * KHARCH_SMS_PERMISSION=1 adds READ_SMS / RECEIVE_SMS to the Android manifest.
 * Leave it unset for the Play launch build: that build needs no SMS Permissions Declaration.
 * See docs/MOBILE_APP_PLAN.md section 2.
 */
const SMS_BUILD = process.env.KHARCH_SMS_PERMISSION === '1';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'KharchAI',
  slug: 'kharchai',
  scheme: 'kharchai',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'in.kharchai.app',
  },
  android: {
    ...config.android,
    package: 'in.kharchai.app',
    // versionCode is managed remotely by EAS (eas.json appVersionSource: remote)
    permissions: SMS_BUILD ? ['android.permission.READ_SMS', 'android.permission.RECEIVE_SMS'] : [],
    blockedPermissions: SMS_BUILD
      ? []
      : ['android.permission.READ_SMS', 'android.permission.RECEIVE_SMS', 'android.permission.SEND_SMS'],
    adaptiveIcon: {
      ...config.android?.adaptiveIcon,
      backgroundColor: '#006948',
    },
  },
  experiments: {
    typedRoutes: true,
  },
  owner: 'goyalharshit79',
  extra: {
    smsBuild: SMS_BUILD,
    eas: {
      projectId: 'd7dbb3db-4f4f-4327-abc8-4a95b7d13b07',
    },
  },
});
