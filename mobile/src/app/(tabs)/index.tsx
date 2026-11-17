import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DayBars, Donut } from '../../components/charts';
import { MonthSwitcher } from '../../components/MonthSwitcher';
import { TxnRow } from '../../components/TxnRow';
import { Button, Card, EmptyState, Label, SectionTitle } from '../../components/ui';
import { money } from '../../lib/format';
import { drainQueue } from '../../lib/ingest';
import { useSourceStatus } from '../../lib/useSourceStatus';
import { CATEGORY_COLORS, useTheme } from '../../lib/theme';
import { useMonthCursor, useMonthData } from '../../lib/useMonth';

export default function Home() {
  const t = useTheme();
  const m = useMonthCursor();
  const { summary, prevSummary, recent } = useMonthData(m.year, m.month);
  const [refreshing, setRefreshing] = useState(false);
  const [status] = useSourceStatus();
  const capturing = status.notificationAccess || status.smsGranted;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await drainQueue();
    } finally {
      setRefreshing(false);
    }
  }, []);

  const daysInMonth = new Date(m.year, m.month + 1, 0).getDate();
  const elapsed = m.isCurrent ? new Date().getDate() : daysInMonth;
  const spent = summary?.spent ?? 0;
  const prevSpent = prevSummary?.spent ?? 0;
  const delta = prevSpent > 0 ? ((spent - prevSpent) / prevSpent) * 100 : null;
  const empty = summary != null && summary.count === 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.primary} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={[styles.brand, { color: t.primary }]}>KharchAI</Text>
            <Text style={{ color: t.textMuted, fontSize: 13 }}>Know where it went</Text>
          </View>
          <MonthSwitcher year={m.year} month={m.month} onPrev={m.prev} onNext={m.next} canNext={!m.isCurrent} />
        </View>

        {!capturing && status.native ? (
          <Pressable onPress={() => router.push('/settings')}>
            <Card style={[styles.banner, { backgroundColor: t.primarySoft, borderColor: t.primarySoft }]}>
              <Ionicons name="flash-outline" size={20} color={t.primary} />
              <Text style={{ color: t.primary, flex: 1, marginLeft: 10, fontWeight: '600' }}>
                Turn on automatic capture to log payments as they happen
              </Text>
              <Ionicons name="chevron-forward" size={18} color={t.primary} />
            </Card>
          </Pressable>
        ) : null}

        <Card style={{ marginTop: 12 }}>
          <Label>Spent {m.isCurrent ? 'this month' : 'in month'}</Label>
          <Text style={[styles.big, { color: t.text }]}>{money(spent)}</Text>
          <View style={styles.statsRow}>
            {delta != null ? (
              <Text style={{ color: delta > 0 ? t.debit : t.credit, fontWeight: '600' }}>
                {delta > 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(0)}% vs last month
              </Text>
            ) : (
              <Text style={{ color: t.textMuted }}>No data for last month</Text>
            )}
            <Text style={{ color: t.textMuted }}>~{money(spent / Math.max(1, elapsed))}/day</Text>
          </View>
          {summary && summary.received > 0 ? (
            <Text style={{ color: t.credit, marginTop: 6, fontWeight: '600' }}>+ {money(summary.received)} received</Text>
          ) : null}
        </Card>

        {empty ? (
          <Card style={{ marginTop: 16 }}>
            <EmptyState
              icon="chatbubble-ellipses-outline"
              title="No transactions yet"
              body="Payments show up here automatically from your bank and UPI SMS alerts. You can also paste an SMS or add one by hand."
            >
              <Button title="Add or paste SMS" icon="add" onPress={() => router.push('/add')} />
            </EmptyState>
          </Card>
        ) : null}

        {summary && summary.byCategory.length > 0 ? (
          <>
            <SectionTitle title="Where it went" action="Insights" onAction={() => router.push('/insights')} />
            <Card style={styles.donutCard}>
              <Donut data={summary.byCategory.filter((c) => c.category !== 'Transfers')} total={spent} />
              <View style={{ flex: 1, marginLeft: 16 }}>
                {summary.byCategory
                  .filter((c) => c.category !== 'Transfers')
                  .slice(0, 5)
                  .map((c) => (
                    <Pressable
                      key={c.category}
                      style={styles.legendRow}
                      onPress={() => router.push({ pathname: '/ledger', params: { category: c.category } })}
                    >
                      <View style={[styles.legendDot, { backgroundColor: CATEGORY_COLORS[c.category] }]} />
                      <Text style={{ color: t.text, flex: 1, fontSize: 13 }} numberOfLines={1}>
                        {c.category}
                      </Text>
                      <Text style={{ color: t.textMuted, fontSize: 13, fontVariant: ['tabular-nums'] }}>
                        {spent > 0 ? Math.round((c.total / spent) * 100) : 0}%
                      </Text>
                    </Pressable>
                  ))}
              </View>
            </Card>

            <SectionTitle title="Daily spend" />
            <Card>
              <DayBars data={summary.byDay} daysInMonth={daysInMonth} />
            </Card>
          </>
        ) : null}

        {recent.length > 0 ? (
          <>
            <SectionTitle title="Recent" action="See all" onAction={() => router.push('/ledger')} />
            <Card style={{ paddingVertical: 6 }}>
              {recent.map((tx) => (
                <TxnRow key={tx.id} txn={tx} />
              ))}
            </Card>
          </>
        ) : null}
      </ScrollView>

      <Pressable
        accessibilityLabel="Add transaction"
        onPress={() => router.push('/add')}
        style={({ pressed }) => [styles.fab, { backgroundColor: t.primary, opacity: pressed ? 0.85 : 1 }]}
      >
        <Ionicons name="add" size={28} color={t.onPrimary} />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 100 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  brand: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  banner: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  big: { fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: 4, fontVariant: ['tabular-nums'] },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  donutCard: { flexDirection: 'row', alignItems: 'center' },
  legendRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  legendDot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
});
