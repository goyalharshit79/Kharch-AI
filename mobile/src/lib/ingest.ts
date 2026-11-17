import { AppState, PermissionsAndroid, Platform } from 'react-native';
import * as Sms from '../../modules/kharch-sms/src';
import type { RawPaymentMessage } from '../../modules/kharch-sms/src';
import { insertTxn, kvGet, kvSet, type Source } from './db';
import { dedupKey, parseMessage } from './parser';
import { bump } from './store';

export type IngestResult = { seen: number; added: number; skipped: number };

/** Parse raw alerts on the device and store new transactions. Raw text stays on the phone. */
export async function ingestRaw(msgs: RawPaymentMessage[]): Promise<IngestResult> {
  let added = 0;
  let skipped = 0;
  for (const m of msgs) {
    const parsed = parseMessage({ body: m.body, sender: m.sender, timestamp: m.timestamp });
    if (!parsed) {
      skipped++;
      continue;
    }
    const ok = await insertTxn(
      {
        ...parsed,
        dedupKey: dedupKey(parsed, m.body),
        source: m.source as Source,
        rawBody: m.body,
        sender: m.sender,
      },
      { notify: false },
    );
    if (ok) added++;
    else skipped++;
  }
  if (added > 0) bump();
  return { seen: msgs.length, added, skipped };
}

/** Manual paste of one SMS. Returns the parsed result (or null) so the UI can preview it. */
export async function ingestPasted(body: string, sender: string | null = null) {
  const parsed = parseMessage({ body, sender, timestamp: Date.now() });
  if (!parsed) return { parsed: null, added: false };
  const added = await insertTxn({ ...parsed, dedupKey: dedupKey(parsed, body), source: 'paste', rawBody: body, sender });
  return { parsed, added };
}

// ---------------- SMS inbox (only in builds with KHARCH_SMS_PERMISSION=1) ----------------

export function smsImportAvailable(): boolean {
  return Platform.OS === 'android' && Sms.isSmsReadingAvailable();
}

export async function requestSmsPermission(): Promise<boolean> {
  if (!smsImportAvailable()) return false;
  const res = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.READ_SMS,
    PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
  ]);
  return res[PermissionsAndroid.PERMISSIONS.READ_SMS] === PermissionsAndroid.RESULTS.GRANTED;
}

export async function importSmsHistory(months = 6): Promise<IngestResult> {
  if (!Sms.hasSmsPermission()) {
    const ok = await requestSmsPermission();
    if (!ok) throw new Error('SMS permission was not granted');
  }
  const since = new Date();
  since.setMonth(since.getMonth() - months);
  const msgs = await Sms.readSmsInbox(since.getTime(), 20000);
  // Oldest first so balances / dedup behave like real time.
  msgs.sort((a, b) => a.timestamp - b.timestamp);
  const res = await ingestRaw(msgs);
  await kvSet('sms_last_import', String(Date.now()));
  return res;
}

// ---------------- Live capture (notification listener + RECEIVE_SMS when granted) ----------------

let started = false;

export async function drainQueue(): Promise<IngestResult> {
  const queued = await Sms.drainQueuedMessages();
  const res = await ingestRaw(queued);
  // In SMS builds, also pick up anything received while the app was closed.
  if (Sms.hasSmsPermission()) {
    const last = Number((await kvGet('sms_last_seen')) ?? 0) || Date.now() - 7 * 86400000;
    const recent = await Sms.readSmsInbox(last, 2000);
    const r2 = await ingestRaw(recent.sort((a, b) => a.timestamp - b.timestamp));
    res.seen += r2.seen;
    res.added += r2.added;
    res.skipped += r2.skipped;
  }
  await kvSet('sms_last_seen', String(Date.now()));
  return res;
}

export function startLiveCapture(): () => void {
  if (started || !Sms.isNativeAvailable) return () => {};
  started = true;
  const sub = Sms.addPaymentMessageListener((m) => {
    ingestRaw([m]).catch(() => {});
  });
  drainQueue().catch(() => {});
  const appSub = AppState.addEventListener('change', (s) => {
    if (s === 'active') drainQueue().catch(() => {});
  });
  return () => {
    sub.remove();
    appSub.remove();
    started = false;
  };
}

export type SourceStatus = {
  native: boolean;
  notificationAccess: boolean;
  smsAvailable: boolean;
  smsGranted: boolean;
};

export function sourceStatus(): SourceStatus {
  return {
    native: Sms.isNativeAvailable,
    notificationAccess: Sms.isNotificationAccessGranted(),
    smsAvailable: smsImportAvailable(),
    smsGranted: Sms.hasSmsPermission(),
  };
}

export const openNotificationAccessSettings = Sms.openNotificationAccessSettings;
