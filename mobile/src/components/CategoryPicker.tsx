import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CATEGORIES } from '../lib/parser';
import { CATEGORY_COLORS, useTheme } from '../lib/theme';
import { CategoryIcon } from './ui';

export function CategoryPicker({ value, onChange, includeIncome = false }: { value: string; onChange: (c: string) => void; includeIncome?: boolean }) {
  const t = useTheme();
  const list = CATEGORIES.filter((c) => includeIncome || c !== 'Income');
  return (
    <View style={styles.grid}>
      {list.map((c) => {
        const active = c === value;
        return (
          <Pressable
            key={c}
            onPress={() => onChange(c)}
            style={[styles.item, { borderColor: active ? CATEGORY_COLORS[c] : t.border, backgroundColor: active ? CATEGORY_COLORS[c] + '1a' : t.card }]}
          >
            <CategoryIcon category={c} size={30} />
            <Text style={{ color: t.text, fontSize: 11.5, marginTop: 4, textAlign: 'center' }} numberOfLines={2}>
              {c}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  item: { width: '23%', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, borderRadius: 12, borderWidth: 1 },
});
