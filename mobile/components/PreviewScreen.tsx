import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppField, ScreenState, uiColors } from '@/components/ui';

const colors = { navy: uiColors.primary, purple: uiColors.accent, muted: uiColors.muted, border: uiColors.border, background: uiColors.background };

type Destination = { label: string; href: Href; detail?: string };

export function PreviewScreen({ title, subtitle, section, message, statusKind = 'empty', destinations = [], children }: {
  title: string;
  subtitle: string;
  section: string;
  message: string;
  statusKind?: 'loading' | 'error' | 'empty';
  destinations?: Destination[];
  children?: ReactNode;
}) {
  return <View style={styles.root}>
    <View style={styles.header}>
      <Text style={styles.brand}>PRICEWATCH</Text>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
    <ScrollView contentContainerStyle={styles.body}>
      {children}
      <ScreenState kind={statusKind} title={section} message={message} />
      {destinations.map(({ label, href, detail }) => <Link key={label} href={href} style={styles.link}>
        <Text style={styles.linkLabel}>{label}  ›</Text>{detail ? <Text style={styles.detail}>{'\n'}{detail}</Text> : null}
      </Link>)}
    </ScrollView>
  </View>;
}

export function PreviewField({ label, placeholder }: { label: string; placeholder: string }) {
  return <AppField label={label} placeholder={placeholder} editable={false} hint="Campo ilustrativo. Disponível em uma próxima etapa." />;
}

export function PreviewTag({ children }: { children: ReactNode }) {
  return <View style={styles.tag}><Text style={styles.tagText}>{children}</Text></View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: colors.navy, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 28, gap: 8 },
  brand: { color: '#AFAAF0', fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  title: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  subtitle: { color: '#D1D0DF', fontSize: 14, lineHeight: 20 },
  body: { padding: 24, paddingBottom: 40, gap: 14 },
  link: { backgroundColor: '#FFFFFF', padding: 18, borderRadius: 14, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  linkLabel: { color: colors.purple, fontSize: 16, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  tag: { alignSelf: 'flex-start', backgroundColor: '#EEEDFE', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  tagText: { color: colors.purple, fontWeight: '700', fontSize: 13 },
});
