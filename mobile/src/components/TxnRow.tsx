import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Txn } from '../lib/db';
import { money, timeLabel } from '../lib/format';
import { useTheme } from '../lib/theme';
import { CategoryIcon } from './ui';

export function TxnRow({ txn }: { txn: Txn }) {
  const t = useTheme();
  const credit = txn.type === 'credit';
  const title = txn.merchant ?? (credit ? 'Money received' : 'Payment');
  const sub = [txn.category, txn.bank, timeLabel(txn.date)].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: String(txn.id) } })}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
      accessibilityLabel={`${title}, ${credit ? 'received' : 'spent'} ${money(txn.amount)}`}
    >
      <CategoryIcon category={txn.category} />
      <View style={styles.mid}>
        <Text numberOfLines={1} style={[styles.title, { color: t.text }]}>
          {title}
        </Text>
        <Text numberOfLines={1} style={[styles.sub, { color: t.textMuted }]}>
          {sub}
        </Text>
      </View>
      <Text style={[styles.amount, { color: credit ? t.credit : t.text }]}>
        {credit ? '+' : '−'}
        {money(txn.amount, txn.amount % 1 !== 0)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  mid: { flex: 1, marginHorizontal: 12 },
  title: { fontSize: 15, fontWeight: '600' },
  sub: { fontSize: 12.5, marginTop: 2 },
  amount: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
