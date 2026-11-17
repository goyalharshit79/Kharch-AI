import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';
import { monthLabel } from '../lib/format';
import { useTheme } from '../lib/theme';

export function MonthSwitcher({
  year,
  month,
  onPrev,
  onNext,
  canNext,
}: {
  year: number;
  month: number;
  onPrev: () => void;
  onNext: () => void;
  canNext: boolean;
}) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable onPress={onPrev} hitSlop={12} accessibilityLabel="Previous month">
        <Ionicons name="chevron-back" size={20} color={t.text} />
      </Pressable>
      <Text style={{ color: t.text, fontWeight: '700', fontSize: 15, minWidth: 92, textAlign: 'center' }}>{monthLabel(year, month)}</Text>
      <Pressable onPress={onNext} hitSlop={12} disabled={!canNext} accessibilityLabel="Next month">
        <Ionicons name="chevron-forward" size={20} color={canNext ? t.text : t.border} />
      </Pressable>
    </View>
  );
}
