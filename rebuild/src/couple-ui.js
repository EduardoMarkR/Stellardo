import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArrowUpRight, ChevronRight, Sparkles } from 'lucide-react-native';
import { Card, Label, colors } from './ui';

export const relationshipTitle = 'Conselheiro Amoroso';

export const tones = {
  plum: { dark: '#35224C', accent: '#6D448D', tint: '#EFE5FA', light: '#E3CDF8' },
  pink: { dark: '#56263F', accent: '#904361', tint: '#FAE8EF', light: '#FFCDE1' },
  mint: { dark: '#1F4038', accent: '#28634F', tint: '#E5F3EB', light: '#BCEAD4' },
  gold: { dark: '#493323', accent: '#855122', tint: '#F9EBDC', light: '#FFD7A9' },
  blue: { dark: '#263B58', accent: '#38618B', tint: '#E5EFFA', light: '#C1DDFF' },
};

export function CoupleHero({ title, subtitle, icon: Icon, tone = tones.plum, children }) {
  return <View style={[styles.hero, { backgroundColor: tone.dark }]}>
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.decoration}>
      <View style={[styles.outerRing, { borderColor: tone.light }]} />
      <View style={[styles.innerRing, { borderColor: tone.light }]} />
      <View style={[styles.heroStamp, { backgroundColor: tone.light }]}>
        <Icon size={33} strokeWidth={1.75} color={tone.dark} />
      </View>
      <Sparkles size={18} strokeWidth={1.6} color={tone.light} style={styles.sparkle} />
    </View>
    <View style={styles.heroText}>
      <Label accessibilityRole="header" style={styles.heroTitle}>{title}</Label>
      <Label style={styles.heroCaption}>{subtitle}</Label>
    </View>
    {children}
  </View>;
}

export function Symbol({ icon: Icon, tone = tones.plum }) {
  return <View importantForAccessibility="no-hide-descendants"
    style={[styles.symbol, { backgroundColor: tone.tint }]}><Icon size={20} strokeWidth={1.8} color={tone.accent} /></View>;
}

export function SectionHeading({ icon, title, description, tone }) {
  return <View style={styles.heading}>
    {!!icon && <Symbol icon={icon} tone={tone} />}
    <View style={styles.flex}>
      <Label accessibilityRole="header" style={styles.title}>{title}</Label>
      {!!description && <Label style={styles.description}>{description}</Label>}
    </View>
  </View>;
}

export function EntryRow({ title, description, icon, tone, selected, onPress }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={description}
    accessibilityState={selected === undefined ? undefined : { selected }} onPress={onPress}
    style={({ pressed }) => [styles.row, selected && { backgroundColor: tone.tint, borderColor: tone.accent }, pressed && styles.pressed]}>
    <Symbol icon={icon} tone={tone} />
    <View style={styles.flex}>
      <Label style={styles.rowTitle}>{title}</Label>
      {!!description && <Label style={styles.description}>{description}</Label>}
    </View>
    <ChevronRight color={tone.accent} size={18} />
  </Pressable>;
}

export function FeatureTile({ title, description, icon: Icon, tone, wide, onPress }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={description} onPress={onPress}
    style={({ pressed }) => [styles.tile, wide && styles.wideTile, { backgroundColor: tone.tint }, pressed && styles.pressed]}>
    <View style={styles.tileTop}>
      <View style={[styles.tileIcon, { backgroundColor: tone.dark }]}><Icon color={tone.light} size={22} /></View>
      <ArrowUpRight color={tone.accent} size={18} />
    </View>
    <Label style={styles.tileTitle}>{title}</Label>
    <Label style={styles.description}>{description}</Label>
  </Pressable>;
}

export function Progress({ label, current, total, tone = tones.plum }) {
  const fraction = total > 0 ? Math.max(0, Math.min(current / total, 1)) : 0;
  return <View style={styles.progress} accessible accessibilityRole="progressbar" accessibilityLabel={label}
    accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100), text: label }}>
    <Label style={[styles.progressLabel, { color: tone.accent }]}>{label}</Label>
    <View style={[styles.track, { backgroundColor: tone.tint }]}>
      <View style={[styles.fill, { width: fraction * 100 + '%', backgroundColor: tone.accent }]} />
    </View>
  </View>;
}

export function EmptyCouple({ icon, title, description, tone }) {
  return <Card style={styles.empty}><SectionHeading icon={icon} title={title} description={description} tone={tone} /></Card>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { borderRadius: 24, overflow: 'hidden', padding: 18, minHeight: 147, justifyContent: 'center', gap: 10 },
  heroText: { width: '70%', gap: 7 },
  heroTitle: { color: '#FFFFFF', fontSize: 29, fontWeight: '800', letterSpacing: -0.9, lineHeight: 32 },
  heroCaption: { color: '#F8F4FD', fontSize: 13, lineHeight: 18 },
  decoration: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '37%', justifyContent: 'center', alignItems: 'center' },
  outerRing: { position: 'absolute', width: 138, height: 138, borderRadius: 69, borderWidth: 1, opacity: 0.24 },
  innerRing: { position: 'absolute', width: 108, height: 108, borderRadius: 54, borderWidth: 1, opacity: 0.42 },
  heroStamp: { width: 67, height: 67, borderRadius: 22, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '9deg' }] },
  sparkle: { position: 'absolute', top: 17, right: 11 },
  symbol: { width: 41, height: 41, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: colors.ink, fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  description: { color: colors.muted, fontSize: 12, lineHeight: 16, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62, padding: 8, borderRadius: 14,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.panel },
  rowTitle: { fontSize: 15, fontWeight: '800', lineHeight: 19 },
  tile: { flex: 1, minWidth: 0, minHeight: 119, padding: 12, borderRadius: 17, gap: 5 },
  wideTile: { flex: 0, minHeight: 108 },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 },
  tileIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontSize: 15, lineHeight: 19, fontWeight: '800' },
  pressed: { opacity: 0.67 },
  progress: { gap: 6 },
  progressLabel: { fontSize: 13, fontWeight: '800' },
  track: { height: 7, borderRadius: 9, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 9 },
  empty: { padding: 14 },
});
