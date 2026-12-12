import { useState } from 'react';
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PLATFORM_DEFAULTS, SupportedLocale } from '@wedora/shared';
import en from '../i18n/en/common.json';
import am from '../i18n/am/common.json';

const dictionaries = { en, am } as const;

export function App() {
  const [locale, setLocale] = useState<SupportedLocale>(PLATFORM_DEFAULTS.DEFAULT_LOCALE);
  const t = dictionaries[locale];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t.brand}</Text>
        <TouchableOpacity onPress={() => setLocale((prev) => (prev === 'en' ? 'am' : 'en'))}>
          <Text style={styles.toggle}>{locale === 'en' ? 'አማርኛ' : 'English'}</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.subtitle}>{t.tagline}</Text>
      <View style={styles.list}>
        <Text>• {t.modules.weddings}</Text>
        <Text>• {t.modules.guests}</Text>
        <Text>• {t.modules.rsvpCheckin}</Text>
        <Text>• {t.modules.payments}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, backgroundColor: '#ffffff' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 24, fontWeight: '700' },
  toggle: { fontSize: 16, fontWeight: '600' },
  subtitle: { marginTop: 8, marginBottom: 20, color: '#444444' },
  list: { gap: 10 },
});
