import { Text, View } from 'react-native';
import Svg, { Circle, G, Rect } from 'react-native-svg';
import { moneyShort } from '../lib/format';
import { CATEGORY_COLORS, useTheme } from '../lib/theme';

type Slice = { category: string; total: number };

/** Category donut. Small slices beyond the top 5 are merged into "Other". */
export function Donut({ data, size = 168, total }: { data: Slice[]; size?: number; total: number }) {
  const t = useTheme();
  const stroke = 22;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const top = data.slice(0, 5);
  const rest = data.slice(5).reduce((s, d) => s + d.total, 0);
  const slices = rest > 0 ? [...top, { category: 'Other', total: rest }] : top;
  const sum = slices.reduce((s, d) => s + d.total, 0) || 1;
  const lens = slices.map((s) => (s.total / sum) * c);
  const offsets = lens.map((_, i) => lens.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.cardAlt} strokeWidth={stroke} fill="none" />
          {slices.map((s, i) => {
            const len = lens[i];
            const gap = slices.length > 1 ? 2 : 0;
            return (
              <Circle
                key={s.category}
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={CATEGORY_COLORS[s.category] ?? '#9ca3af'}
                strokeWidth={stroke}
                fill="none"
                strokeDasharray={`${Math.max(0, len - gap)} ${c}`}
                strokeDashoffset={-offsets[i]}
              />
            );
          })}
        </G>
      </Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: t.textMuted, fontSize: 12 }}>Spent</Text>
        <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{moneyShort(total)}</Text>
      </View>
    </View>
  );
}

/** Daily spend bars for a month. */
export function DayBars({ data, daysInMonth, height = 110 }: { data: { day: number; total: number }[]; daysInMonth: number; height?: number }) {
  const t = useTheme();
  const byDay = new Map(data.map((d) => [d.day, d.total]));
  const max = Math.max(1, ...data.map((d) => d.total));
  const today = new Date().getDate();
  const W = 320;
  const bw = W / daysInMonth;
  return (
    <View>
      <Svg width="100%" height={height} viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none">
        {Array.from({ length: daysInMonth }, (_, i) => {
          const v = byDay.get(i + 1) ?? 0;
          const h = v > 0 ? Math.max(3, (v / max) * (height - 4)) : 2;
          return (
            <Rect
              key={i}
              x={i * bw + bw * 0.18}
              y={height - h}
              width={bw * 0.64}
              height={h}
              rx={Math.min(3, bw * 0.3)}
              fill={v > 0 ? (i + 1 === today ? t.primaryAlt : t.primary) : t.border}
              opacity={v > 0 ? 1 : 0.6}
            />
          );
        })}
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        <Text style={{ color: t.textMuted, fontSize: 11 }}>1</Text>
        <Text style={{ color: t.textMuted, fontSize: 11 }}>{Math.ceil(daysInMonth / 2)}</Text>
        <Text style={{ color: t.textMuted, fontSize: 11 }}>{daysInMonth}</Text>
      </View>
    </View>
  );
}

export function ShareBar({ value, max, color }: { value: number; max: number; color: string }) {
  const t = useTheme();
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: t.cardAlt, overflow: 'hidden', marginTop: 6 }}>
      <View style={{ width: `${Math.min(100, (value / (max || 1)) * 100)}%`, height: 6, backgroundColor: color, borderRadius: 3 }} />
    </View>
  );
}
