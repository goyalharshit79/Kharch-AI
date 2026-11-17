import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SourcesPanel } from '../components/SourcesPanel';
import { Button, Card } from '../components/ui';
import { kvSet } from '../lib/db';
import { useTheme } from '../lib/theme';

type Step = 'welcome' | 'privacy' | 'sources';

export default function Onboarding() {
  const t = useTheme();
  const [step, setStep] = useState<Step>('welcome');

  async function finish() {
    await kvSet('onboarded', '1');
    router.replace('/');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={styles.wrap}>
        <Dots step={step} />
        {step === 'welcome' ? (
          <View style={{ flex: 1 }}>
            <View style={[styles.logo, { backgroundColor: t.primary }]}>
              <Text style={{ color: t.onPrimary, fontSize: 34, fontWeight: '900' }}>₹</Text>
            </View>
            <Text style={[styles.title, { color: t.text }]}>Know where{'\n'}it went.</Text>
            <Text style={[styles.lead, { color: t.textMuted }]}>
              KharchAI turns the payment alerts your bank already sends you into a clean, categorised record of your spending. No
              typing, no linking bank accounts.
            </Text>
            <View style={{ marginTop: 24, gap: 14 }}>
              <Point icon="flash-outline" text="Every UPI, card and bank payment logged automatically" />
              <Point icon="pie-chart-outline" text="See where your money goes, by category and merchant" />
              <Point icon="lock-closed-outline" text="Works offline. Your messages are read on your phone only" />
            </View>
            <View style={{ flex: 1 }} />
            <Button title="Get started" onPress={() => setStep('privacy')} style={{ marginTop: 32 }} />
          </View>
        ) : null}

        {step === 'privacy' ? (
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: t.text, fontSize: 30 }]}>How KharchAI reads{'\n'}your payment alerts</Text>
            {/* Prominent disclosure (Google Play User Data policy) — shown before any permission request. */}
            <Card style={{ marginTop: 20, gap: 14 }}>
              <Point icon="eye-outline" text="KharchAI looks only at messages that contain an amount and a word like debited, credited, spent or paid." />
              <Point icon="ban-outline" text="OTPs and personal messages are skipped and never stored." />
              <Point icon="phone-portrait-outline" text="Transactions are extracted on your phone. The original message text is not uploaded anywhere." />
              <Point icon="cloud-offline-outline" text="Everything works without an account. If you later turn on sync, only the amount, merchant, date, bank and category are sent." />
              <Point icon="trash-outline" text="You can delete everything at any time from Settings." />
            </Card>
            <View style={{ flex: 1 }} />
            <Button title="I understand" onPress={() => setStep('sources')} style={{ marginTop: 24 }} />
          </View>
        ) : null}

        {step === 'sources' ? (
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: t.text, fontSize: 30 }]}>Turn on capture</Text>
            <Text style={[styles.lead, { color: t.textMuted, marginBottom: 16 }]}>Pick at least one. You can change this later in Settings.</Text>
            <SourcesPanel />
            <Button title="Continue" onPress={finish} style={{ marginTop: 24 }} />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );

  function Point({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <Ionicons name={icon} size={20} color={t.primary} style={{ marginTop: 1 }} />
        <Text style={{ color: t.text, marginLeft: 12, flex: 1, fontSize: 15, lineHeight: 21 }}>{text}</Text>
      </View>
    );
  }

  function Dots({ step: s }: { step: Step }) {
    const steps: Step[] = ['welcome', 'privacy', 'sources'];
    return (
      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 28 }}>
        {steps.map((x) => (
          <View key={x} style={{ height: 5, flex: 1, borderRadius: 3, backgroundColor: x === s ? t.primary : t.border }} />
        ))}
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, padding: 24 },
  logo: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  title: { fontSize: 38, fontWeight: '800', letterSpacing: -1, lineHeight: 44 },
  lead: { fontSize: 16, lineHeight: 23, marginTop: 12 },
});
