import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, Share, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SourcesPanel } from '../../components/SourcesPanel';
import { Button, Card, H1, Label, SectionTitle } from '../../components/ui';
import { deleteAllData, exportCsv, txnCount } from '../../lib/db';
import { loadDemoData } from '../../lib/demo';
import { useDataVersion } from '../../lib/store';
import { useTheme } from '../../lib/theme';

export default function Settings() {
  const t = useTheme();
  const version = useDataVersion();
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    txnCount().then(setCount);
  }, [version]);

  async function onExport() {
    const csv = await exportCsv();
    await Share.share({ title: 'KharchAI export', message: csv });
  }

  function onDeleteAll() {
    Alert.alert('Delete all data?', 'This removes every transaction and learned category from this phone. It cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteAllData();
          router.replace('/onboarding');
        },
      },
    ]);
  }

  async function onDemo() {
    setBusy(true);
    try {
      const r = await loadDemoData();
      Alert.alert('Sample data added', `${r.added} sample transactions added. Use "Delete all data" to clear them.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
        <View style={{ marginTop: 12 }}>
          <H1>Settings</H1>
        </View>

        <SectionTitle title="Where transactions come from" />
        <SourcesPanel />

        <SectionTitle title="Account & plan" />
        <Card>
          <Label>Plan</Label>
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', marginTop: 4 }}>Free · on this phone</Text>
          <Text style={{ color: t.textMuted, marginTop: 6, lineHeight: 20 }}>
            Capture, ledger and insights work offline and free. Sign-in, cloud sync, Gmail import and AI insights arrive with Plus and
            Pro.
          </Text>
          <Button title="Sign in (coming soon)" variant="secondary" disabled onPress={() => {}} style={{ marginTop: 12 }} />
        </Card>

        <SectionTitle title="Your data" />
        <Card style={{ gap: 10 }}>
          <Text style={{ color: t.textMuted }}>{count} transactions stored on this phone. Raw SMS text never leaves it.</Text>
          <Button title="Export CSV" icon="share-outline" variant="secondary" onPress={onExport} disabled={count === 0} />
          <Button title="Load sample data" icon="flask-outline" variant="ghost" onPress={onDemo} loading={busy} />
          <Button title="Delete all data" icon="trash-outline" variant="danger" onPress={onDeleteAll} />
        </Card>

        <Text style={{ color: t.textMuted, textAlign: 'center', marginTop: 24, fontSize: 12 }}>
          KharchAI {Constants.expoConfig?.version ?? ''} · Know where it went
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
