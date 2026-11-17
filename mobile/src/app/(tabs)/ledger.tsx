import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TxnRow } from '../../components/TxnRow';
import { Chip, EmptyState, H1 } from '../../components/ui';
import { listTxns, type Txn } from '../../lib/db';
import { dayLabel, money } from '../../lib/format';
import { CATEGORIES } from '../../lib/parser';
import { useDataVersion } from '../../lib/store';
import { CATEGORY_COLORS, useTheme } from '../../lib/theme';

type TypeFilter = 'all' | 'debit' | 'credit';

export default function Ledger() {
  const t = useTheme();
  const params = useLocalSearchParams<{ category?: string }>();
  const version = useDataVersion();
  const [search, setSearch] = useState('');
  // Until the user picks a chip, follow the category passed in from Home.
  const [picked, setCategory] = useState<{ from: string | undefined; value: string | null } | null>(null);
  const category = picked && picked.from === params.category ? picked.value : (params.category ?? null);
  const [type, setType] = useState<TypeFilter>('all');
  const [rows, setRows] = useState<Txn[]>([]);

  useEffect(() => {
    let alive = true;
    const h = setTimeout(() => {
      listTxns({ search: search.trim() || undefined, category, type: type === 'all' ? null : type, limit: 1000 }).then((r) => {
        if (alive) setRows(r);
      });
    }, 150);
    return () => {
      alive = false;
      clearTimeout(h);
    };
  }, [search, category, type, version]);

  const sections = useMemo(() => {
    const map = new Map<string, { title: string; total: number; data: Txn[] }>();
    for (const r of rows) {
      const key = dayLabel(r.date);
      const s = map.get(key) ?? { title: key, total: 0, data: [] };
      if (r.type === 'debit') s.total += r.amount;
      s.data.push(r);
      map.set(key, s);
    }
    return [...map.values()];
  }, [rows]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <View style={styles.top}>
        <H1>Ledger</H1>
        <View style={[styles.search, { backgroundColor: t.card, borderColor: t.border }]}>
          <Ionicons name="search" size={18} color={t.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search merchant, bank, amount"
            placeholderTextColor={t.textMuted}
            style={{ flex: 1, marginLeft: 8, color: t.text, fontSize: 15, paddingVertical: 10 }}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          <Chip label="All" active={type === 'all'} onPress={() => setType('all')} />
          <Chip label="Spent" active={type === 'debit'} onPress={() => setType('debit')} />
          <Chip label="Received" active={type === 'credit'} onPress={() => setType('credit')} />
          <View style={{ width: 1, backgroundColor: t.border, marginRight: 8 }} />
          {CATEGORIES.map((c) => (
            <Chip
              key={c}
              label={c}
              color={CATEGORY_COLORS[c]}
              active={category === c}
              onPress={() => setCategory({ from: params.category, value: category === c ? null : c })}
            />
          ))}
        </ScrollView>
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(i) => String(i.id)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHead}>
            <Text style={{ color: t.textMuted, fontWeight: '700' }}>{section.title}</Text>
            {section.total > 0 ? <Text style={{ color: t.textMuted }}>{money(section.total)}</Text> : null}
          </View>
        )}
        renderItem={({ item }) => <TxnRow txn={item} />}
        ListEmptyComponent={
          <EmptyState
            icon="receipt-outline"
            title={search || category || type !== 'all' ? 'Nothing matches' : 'No transactions yet'}
            body={search || category || type !== 'all' ? 'Try a different search or filter.' : 'Captured payments will be listed here.'}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  search: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, marginTop: 12 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, marginBottom: 2 },
});
