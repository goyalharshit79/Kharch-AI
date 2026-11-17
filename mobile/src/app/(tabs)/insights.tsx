import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShareBar } from '../../components/charts';
import { MonthSwitcher } from '../../components/MonthSwitcher';
import { Card, CategoryIcon, EmptyState, H1, Label, SectionTitle } from '../../components/ui';
import { money } from '../../lib/format';
import { CATEGORY_COLORS, useTheme } from '../../lib/theme';
import { useMonthCursor, useMonthData } from '../../lib/useMonth';

export default function Insights() {
  const t = useTheme();
  const m = useMonthCursor();
  const { summary, prevSummary } = useMonthData(m.year, m.month);

  const daysInMonth = new Date(m.year, m.month + 1, 0).getDate();
  const elapsed = m.isCurrent ? new Date().getDate() : daysInMonth;
  const spent = summary?.spent ?? 0;
  const perDay = spent / Math.max(1, elapsed);
  const projected = m.isCurrent ? perDay * daysInMonth : spent;
  const cats = (summary?.byCategory ?? []).filter((c) => c.category !== 'Transfers');
  const prevByCat = new Map((prevSummary?.byCategory ?? []).map((c) => [c.category, c.total]));
  const biggestDay = (summary?.byDay ?? []).reduce((a, b) => (b.total > a.total ? b : a), { day: 0, total: 0 });

  // Simple, explainable observations computed on the device (no AI cost).
  const notes: { icon: 'trending-up' | 'trending-down' | 'calendar' | 'cash'; text: string }[] = [];
  for (const c of cats.slice(0, 4)) {
    const prev = prevByCat.get(c.category);
    if (prev && prev > 0) {
      const pct = ((c.total - prev) / prev) * 100;
      if (Math.abs(pct) >= 20) {
        notes.push({ icon: pct > 0 ? 'trending-up' : 'trending-down', text: `${c.category} is ${pct > 0 ? 'up' : 'down'} ${Math.abs(pct).toFixed(0)}% vs last month (${money(c.total)}).` });
      }
    }
  }
  if (biggestDay.total > 0) notes.push({ icon: 'calendar', text: `Biggest day: the ${biggestDay.day}${suffix(biggestDay.day)}, ${money(biggestDay.total)}.` });
  if (summary && summary.received > 0 && spent > 0) {
    const rate = ((summary.received - spent) / summary.received) * 100;
    notes.push({ icon: 'cash', text: rate >= 0 ? `You kept ${rate.toFixed(0)}% of what came in.` : `You spent ${money(spent - summary.received)} more than came in.` });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={styles.header}>
          <H1>Insights</H1>
          <MonthSwitcher year={m.year} month={m.month} onPrev={m.prev} onNext={m.next} canNext={!m.isCurrent} />
        </View>

        {summary && summary.count === 0 ? (
          <Card style={{ marginTop: 16 }}>
            <EmptyState icon="analytics-outline" title="Nothing to analyse yet" body="Insights appear once a few transactions are captured." />
          </Card>
        ) : (
          <>
            <View style={styles.grid}>
              <Stat label="Daily average" value={money(perDay)} />
              <Stat label={m.isCurrent ? 'Projected month' : 'Month total'} value={money(projected)} />
              <Stat label="Transactions" value={String(summary?.count ?? 0)} />
              <Stat label="Received" value={money(summary?.received ?? 0)} />
            </View>

            {notes.length > 0 ? (
              <>
                <SectionTitle title="Worth knowing" />
                <Card>
                  {notes.map((n, i) => (
                    <View key={i} style={[styles.note, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }]}>
                      <Ionicons name={n.icon} size={18} color={t.primary} />
                      <Text style={{ color: t.text, marginLeft: 10, flex: 1, lineHeight: 20 }}>{n.text}</Text>
                    </View>
                  ))}
                </Card>
              </>
            ) : null}

            <SectionTitle title="By category" />
            <Card>
              {cats.map((c) => (
                <View key={c.category} style={styles.catRow}>
                  <CategoryIcon category={c.category} size={34} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ color: t.text, fontWeight: '600' }}>{c.category}</Text>
                      <Text style={{ color: t.text, fontWeight: '700' }}>{money(c.total)}</Text>
                    </View>
                    <ShareBar value={c.total} max={cats[0]?.total ?? 1} color={CATEGORY_COLORS[c.category] ?? t.primary} />
                    <Text style={{ color: t.textMuted, fontSize: 12, marginTop: 4 }}>{c.count} payments</Text>
                  </View>
                </View>
              ))}
            </Card>

            {summary && summary.topMerchants.length > 0 ? (
              <>
                <SectionTitle title="Top merchants" />
                <Card>
                  {summary.topMerchants.map((mm, i) => (
                    <View key={mm.merchant} style={styles.merchantRow}>
                      <Text style={{ color: t.textMuted, width: 22 }}>{i + 1}</Text>
                      <Text style={{ color: t.text, flex: 1, fontWeight: '600' }} numberOfLines={1}>
                        {mm.merchant}
                      </Text>
                      <Text style={{ color: t.textMuted, marginRight: 12 }}>×{mm.count}</Text>
                      <Text style={{ color: t.text, fontWeight: '700' }}>{money(mm.total)}</Text>
                    </View>
                  ))}
                </Card>
              </>
            ) : null}

            <SectionTitle title="AI insights" />
            <Card style={{ backgroundColor: t.primarySoft, borderColor: t.primarySoft }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="sparkles" size={18} color={t.primary} />
                <Text style={{ color: t.primary, fontWeight: '700', marginLeft: 8 }}>Coming with KharchAI Pro</Text>
              </View>
              <Text style={{ color: t.text, marginTop: 8, lineHeight: 20 }}>
                Weekly AI summaries, 30-day projections and a chat assistant for your spending. Connects to your KharchAI account.
              </Text>
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );

  function Stat({ label, value }: { label: string; value: string }) {
    return (
      <Card style={styles.stat}>
        <Label>{label}</Label>
        <Text style={{ color: t.text, fontSize: 20, fontWeight: '800', marginTop: 6 }} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </Card>
    );
  }
}

function suffix(d: number) {
  if (d >= 11 && d <= 13) return 'th';
  return ['th', 'st', 'nd', 'rd'][d % 10] ?? 'th';
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 16, rowGap: 12 },
  stat: { width: '48%' },
  note: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10 },
  catRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  merchantRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9 },
});
