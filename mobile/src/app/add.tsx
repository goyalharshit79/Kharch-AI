import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CategoryPicker } from '../components/CategoryPicker';
import { Button, Card, Chip, Label } from '../components/ui';
import { insertTxn } from '../lib/db';
import { money } from '../lib/format';
import { ingestPasted } from '../lib/ingest';
import { categorize, hashString, parseMessage } from '../lib/parser';
import { useTheme } from '../lib/theme';

type Mode = 'paste' | 'manual';

export default function Add() {
  const t = useTheme();
  const [mode, setMode] = useState<Mode>('paste');

  // paste
  const [sms, setSms] = useState('');
  const preview = useMemo(() => (sms.trim().length > 10 ? parseMessage({ body: sms, timestamp: Date.now() }) : null), [sms]);

  // manual
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [type, setType] = useState<'debit' | 'credit'>('debit');
  const [category, setCategory] = useState('Other');
  const [touchedCat, setTouchedCat] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const autoCat = merchant ? categorize(merchant, { isCredit: type === 'credit' }) : type === 'credit' ? 'Income' : 'Other';
  const effectiveCat = touchedCat ? category : autoCat;

  async function savePaste() {
    setSaving(true);
    try {
      const r = await ingestPasted(sms.trim());
      if (!r.parsed) {
        Alert.alert('Not recognised', 'This does not look like a completed payment message. You can add it manually instead.');
        return;
      }
      if (!r.added) Alert.alert('Already recorded', 'This transaction is already in your ledger.');
      router.back();
    } finally {
      setSaving(false);
    }
  }

  async function saveManual() {
    const n = Number(amount.replace(/[^0-9.]/g, ''));
    if (!n || n <= 0) {
      Alert.alert('Enter an amount');
      return;
    }
    setSaving(true);
    try {
      const now = Date.now();
      await insertTxn({
        amount: n,
        type,
        merchant: merchant.trim() || null,
        vpa: null,
        account: null,
        bank: null,
        method: 'other',
        reference: null,
        date: now,
        balance: null,
        category: effectiveCat as never,
        confidence: 1,
        dedupKey: `m:${now}:${hashString(`${n}${merchant}`)}`,
        source: 'manual',
        rawBody: null,
        sender: null,
        note: note.trim() || null,
      });
      router.back();
    } finally {
      setSaving(false);
    }
  }

  const input = [styles.input, { backgroundColor: t.card, borderColor: t.border, color: t.text }];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', marginBottom: 16 }}>
          <Chip label="Paste SMS" active={mode === 'paste'} onPress={() => setMode('paste')} />
          <Chip label="Manual / cash" active={mode === 'manual'} onPress={() => setMode('manual')} />
        </View>

        {mode === 'paste' ? (
          <>
            <Label>Bank or UPI message</Label>
            <TextInput
              value={sms}
              onChangeText={setSms}
              multiline
              placeholder="e.g. Sent Rs.250.00 From HDFC Bank A/C *1234 To SWIGGY On 17/11/26 Ref 6312…"
              placeholderTextColor={t.textMuted}
              style={[input, { minHeight: 120, textAlignVertical: 'top', marginTop: 8 }]}
            />
            {sms.trim().length > 10 ? (
              <Card style={{ marginTop: 14 }}>
                {preview ? (
                  <>
                    <Label>We understood</Label>
                    <Text style={{ color: preview.type === 'credit' ? t.credit : t.text, fontSize: 26, fontWeight: '800', marginTop: 4 }}>
                      {preview.type === 'credit' ? '+' : '−'}
                      {money(preview.amount, true)}
                    </Text>
                    <Field k="Merchant" v={preview.merchant ?? '—'} />
                    <Field k="Category" v={preview.category} />
                    <Field k="Method" v={preview.method.toUpperCase()} />
                    <Field k="Bank / account" v={[preview.bank, preview.account && `••${preview.account}`].filter(Boolean).join(' ') || '—'} />
                    {preview.reference ? <Field k="Reference" v={preview.reference} /> : null}
                  </>
                ) : (
                  <Text style={{ color: t.textMuted }}>
                    Not a completed payment (or not recognised yet). OTPs, reminders, failed payments and offers are ignored.
                  </Text>
                )}
              </Card>
            ) : null}
            <Button title="Save" onPress={savePaste} disabled={!preview} loading={saving} style={{ marginTop: 18 }} />
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', marginBottom: 12 }}>
              <Chip label="Spent" active={type === 'debit'} onPress={() => setType('debit')} />
              <Chip label="Received" active={type === 'credit'} onPress={() => setType('credit')} />
            </View>
            <Label>Amount (₹)</Label>
            <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={t.textMuted} style={[input, styles.amount, { marginTop: 8 }]} />
            <Label style={{ marginTop: 14 }}>{type === 'credit' ? 'From' : 'Paid to'}</Label>
            <TextInput value={merchant} onChangeText={setMerchant} placeholder="e.g. Chai stall" placeholderTextColor={t.textMuted} style={[input, { marginTop: 8 }]} />
            <Label style={{ marginTop: 14 }}>Category</Label>
            <View style={{ marginTop: 8 }}>
              <CategoryPicker
                value={effectiveCat}
                includeIncome={type === 'credit'}
                onChange={(c) => {
                  setTouchedCat(true);
                  setCategory(c);
                }}
              />
            </View>
            <Label style={{ marginTop: 14 }}>Note</Label>
            <TextInput value={note} onChangeText={setNote} placeholder="Optional" placeholderTextColor={t.textMuted} style={[input, { marginTop: 8 }]} />
            <Button title="Save" onPress={saveManual} loading={saving} style={{ marginTop: 18 }} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );

  function Field({ k, v }: { k: string; v: string }) {
    return (
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
        <Text style={{ color: t.textMuted }}>{k}</Text>
        <Text style={{ color: t.text, fontWeight: '600', flexShrink: 1, textAlign: 'right', marginLeft: 12 }}>{v}</Text>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  amount: { fontSize: 28, fontWeight: '800' },
});
