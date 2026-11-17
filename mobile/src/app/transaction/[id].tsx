import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CategoryPicker } from '../../components/CategoryPicker';
import { Button, Card, CategoryIcon, Label } from '../../components/ui';
import { deleteTxn, getTxn, updateTxn, type Txn } from '../../lib/db';
import { dateTimeLabel, money } from '../../lib/format';
import { useDataVersion } from '../../lib/store';
import { useTheme } from '../../lib/theme';

const SOURCE_LABEL: Record<string, string> = {
  sms: 'Bank SMS',
  notification: 'Payment alert',
  manual: 'Added manually',
  paste: 'Pasted SMS',
};

export default function TransactionDetail() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const version = useDataVersion();
  const [txn, setTxn] = useState<Txn | null>(null);
  const [merchant, setMerchant] = useState('');
  const [note, setNote] = useState('');
  const [showRaw, setShowRaw] = useState(false);

  useEffect(() => {
    getTxn(Number(id)).then((r) => {
      setTxn(r);
      setMerchant(r?.merchant ?? '');
      setNote(r?.note ?? '');
    });
  }, [id, version]);

  if (!txn) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  const credit = txn.type === 'credit';
  const dirty = merchant !== (txn.merchant ?? '') || note !== (txn.note ?? '');

  function confirmDelete() {
    Alert.alert('Delete transaction?', 'It will not be imported again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteTxn(txn!.id);
          router.back();
        },
      },
    ]);
  }

  const input = [styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }];

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: txn.merchant ?? 'Transaction' }} />
      <View style={{ alignItems: 'center', marginVertical: 12 }}>
        <CategoryIcon category={txn.category} size={56} />
        <Text style={[styles.amount, { color: credit ? t.credit : t.text }]}>
          {credit ? '+' : '−'}
          {money(txn.amount, true)}
        </Text>
        <Text style={{ color: t.textMuted }}>{dateTimeLabel(txn.date)}</Text>
      </View>

      <Card style={{ gap: 2 }}>
        <Row k="Method" v={txn.method.toUpperCase()} />
        {txn.bank || txn.account ? <Row k="Bank / account" v={[txn.bank, txn.account && `••${txn.account}`].filter(Boolean).join(' ')} /> : null}
        {txn.vpa ? <Row k="UPI ID" v={txn.vpa} /> : null}
        {txn.reference ? <Row k="Reference" v={txn.reference} /> : null}
        {txn.balance != null ? <Row k="Balance after" v={money(txn.balance)} /> : null}
        <Row k="Source" v={SOURCE_LABEL[txn.source] ?? txn.source} />
      </Card>

      <Label style={{ marginTop: 20 }}>{credit ? 'From' : 'Merchant'}</Label>
      <TextInput value={merchant} onChangeText={setMerchant} placeholder="Unknown" placeholderTextColor={t.textMuted} style={[input, { marginTop: 8 }]} />
      <Label style={{ marginTop: 14 }}>Note</Label>
      <TextInput value={note} onChangeText={setNote} placeholder="Add a note" placeholderTextColor={t.textMuted} style={[input, { marginTop: 8 }]} />
      {dirty ? (
        <Button
          title="Save changes"
          onPress={() => updateTxn(txn.id, { merchant: merchant.trim() || null, note: note.trim() || null }, { learn: false })}
          style={{ marginTop: 12 }}
        />
      ) : null}

      <Label style={{ marginTop: 20 }}>Category</Label>
      <Text style={{ color: t.textMuted, fontSize: 12.5, marginTop: 4, marginBottom: 8 }}>
        Changing it also applies to future payments to {txn.merchant ?? 'this merchant'}.
      </Text>
      <CategoryPicker value={txn.category} includeIncome={credit} onChange={(c) => updateTxn(txn.id, { category: c })} />

      {txn.raw_body ? (
        <Card style={{ marginTop: 20 }}>
          <Text onPress={() => setShowRaw((s) => !s)} style={{ color: t.primary, fontWeight: '600' }}>
            {showRaw ? 'Hide original message' : 'Show original message'}
          </Text>
          {showRaw ? (
            <Text selectable style={{ color: t.textMuted, marginTop: 10, lineHeight: 20 }}>
              {txn.sender ? `${txn.sender}\n` : ''}
              {txn.raw_body}
            </Text>
          ) : null}
        </Card>
      ) : null}

      <Button title="Delete transaction" variant="danger" icon="trash-outline" onPress={confirmDelete} style={{ marginTop: 24 }} />
    </ScrollView>
  );

  function Row({ k, v }: { k: string; v: string }) {
    return (
      <View style={styles.row}>
        <Text style={{ color: t.textMuted }}>{k}</Text>
        <Text style={{ color: t.text, fontWeight: '600', flexShrink: 1, textAlign: 'right', marginLeft: 12 }} selectable>
          {v}
        </Text>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  amount: { fontSize: 34, fontWeight: '800', marginTop: 12, letterSpacing: -0.5 },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7 },
});
