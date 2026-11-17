import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { importSmsHistory, openNotificationAccessSettings } from '../lib/ingest';
import { useTheme } from '../lib/theme';
import { useSourceStatus } from '../lib/useSourceStatus';
import { Button, Card, StatusPill } from './ui';

/** Shared by onboarding and settings: the three ways transactions get in. */
export function SourcesPanel() {
  const t = useTheme();
  const [status, refresh] = useSourceStatus();
  const [importing, setImporting] = useState(false);

  async function runImport() {
    setImporting(true);
    try {
      const r = await importSmsHistory(6);
      Alert.alert('Import finished', `Found ${r.added} new transactions in ${r.seen} payment messages.`);
    } catch (e) {
      Alert.alert('Could not import', e instanceof Error ? e.message : String(e));
    } finally {
      setImporting(false);
      refresh();
    }
  }

  return (
    <View style={{ gap: 12 }}>
      <Card>
        <Row icon="notifications-outline" title="Automatic capture" ok={status.notificationAccess} okLabel="On" offLabel="Off" />
        <Text style={[styles.desc, { color: t.textMuted }]}>
          Reads new bank and UPI payment alerts as they arrive, using Android notification access. Only messages with an amount
          and a debit/credit word are looked at; everything else is ignored.
        </Text>
        {status.native ? (
          <Button
            title={status.notificationAccess ? 'Manage access' : 'Turn on'}
            variant={status.notificationAccess ? 'secondary' : 'primary'}
            onPress={openNotificationAccessSettings}
            style={{ marginTop: 12 }}
          />
        ) : (
          <Text style={[styles.note, { color: t.textMuted }]}>Available in the Android app build (not in Expo Go or iOS).</Text>
        )}
      </Card>

      {status.smsAvailable ? (
        <Card>
          <Row icon="mail-unread-outline" title="Import past SMS" ok={status.smsGranted} okLabel="Allowed" offLabel="Not allowed" />
          <Text style={[styles.desc, { color: t.textMuted }]}>
            Scans the last 6 months of bank SMS once, so your history is there on day one. Parsing happens on this phone.
          </Text>
          <Button title="Import last 6 months" icon="download-outline" loading={importing} onPress={runImport} style={{ marginTop: 12 }} />
        </Card>
      ) : null}

      <Card>
        <Row icon="clipboard-outline" title="Paste or add manually" ok okLabel="Always on" offLabel="" />
        <Text style={[styles.desc, { color: t.textMuted }]}>Paste any bank SMS, or type a cash expense.</Text>
        <Button title="Add transaction" variant="secondary" icon="add" onPress={() => router.push('/add')} style={{ marginTop: 12 }} />
      </Card>
    </View>
  );

  function Row({ icon, title, ok, okLabel, offLabel }: { icon: 'notifications-outline' | 'mail-unread-outline' | 'clipboard-outline'; title: string; ok: boolean; okLabel: string; offLabel: string }) {
    return (
      <View style={styles.row}>
        <Ionicons name={icon} size={22} color={t.primary} />
        <Text style={[styles.title, { color: t.text }]}>{title}</Text>
        <StatusPill ok={ok} label={ok ? okLabel : offLabel} />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, marginLeft: 10, fontSize: 16, fontWeight: '700' },
  desc: { marginTop: 8, lineHeight: 20, fontSize: 14 },
  note: { marginTop: 10, fontSize: 13, fontStyle: 'italic' },
});
