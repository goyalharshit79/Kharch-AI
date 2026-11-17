import { NativeModule, requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

export type RawPaymentMessage = {
  id: string;
  sender: string;
  body: string;
  /** epoch millis */
  timestamp: number;
  source: 'sms' | 'notification';
  /** package name of the app that posted the notification, if any */
  app: string | null;
};

type Events = {
  onPaymentMessage: (msg: RawPaymentMessage) => void;
};

declare class KharchSmsNative extends NativeModule<Events> {
  isSmsReadingAvailable(): boolean;
  hasSmsPermission(): boolean;
  isNotificationAccessGranted(): boolean;
  openNotificationAccessSettings(): void;
  readSmsInbox(sinceMs: number, limit: number): Promise<RawPaymentMessage[]>;
  drainQueuedMessages(): Promise<RawPaymentMessage[]>;
}

// Optional so the JS app still runs in Expo Go, iOS and web, where the module is absent.
const native =
  Platform.OS === 'android' ? requireOptionalNativeModule<KharchSmsNative>('KharchSms') : null;

export const isNativeAvailable = native != null;

export function isSmsReadingAvailable(): boolean {
  return native?.isSmsReadingAvailable() ?? false;
}
export function hasSmsPermission(): boolean {
  return native?.hasSmsPermission() ?? false;
}
export function isNotificationAccessGranted(): boolean {
  return native?.isNotificationAccessGranted() ?? false;
}
export function openNotificationAccessSettings(): void {
  native?.openNotificationAccessSettings();
}
export async function readSmsInbox(sinceMs: number, limit = 5000): Promise<RawPaymentMessage[]> {
  return native ? native.readSmsInbox(sinceMs, limit) : [];
}
export async function drainQueuedMessages(): Promise<RawPaymentMessage[]> {
  return native ? native.drainQueuedMessages() : [];
}
export function addPaymentMessageListener(cb: (m: RawPaymentMessage) => void): { remove(): void } {
  if (!native) return { remove() {} };
  return native.addListener('onPaymentMessage', cb);
}
