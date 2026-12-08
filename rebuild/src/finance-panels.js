import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Plus, Wallet } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { adjacentMonth } from '../../wallet-data.mjs';
import { Button, Card, Label, colors } from './ui';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const period = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const money = amount => brl.format(amount / 100);

export function FeatureHero({ title, caption, icon: Icon, names }) {
  return <View style={styles.hero}>
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 130" preserveAspectRatio="none">
        <Defs><LinearGradient id="feature" x1="0%" x2="100%" y1="0%" y2="0%">
          <Stop offset="0%" stopColor="#EDE1F8" /><Stop offset="56%" stopColor="#F4E5F1" /><Stop offset="100%" stopColor="#E1EBFA" />
        </LinearGradient></Defs>
        <Rect width="390" height="130" fill="url(#feature)" />
      </Svg>
    </View>
    <View style={styles.flex}>
      <Label accessibilityRole="header" style={styles.heroTitle}>{title}</Label>
      <Label style={styles.description}>{caption}</Label>
    </View>
    {names ? <View style={styles.avatars}>{names.map((name, index) => <Avatar key={index} name={name} index={index} />)}</View> :
      Icon && <View style={styles.heroIcon}><Icon size={23} color={colors.brand} strokeWidth={1.6} /></View>}
  </View>;
}

function Avatar({ name, index }) {
  return <View style={[styles.avatar, { backgroundColor: index ? '#F5DFEC' : '#DDEAF9' }]}>
    <Label style={{ color: index ? '#87476B' : '#345A7D', fontWeight: '800' }}>{name?.[0]?.toUpperCase() || '–'}</Label>
  </View>;
}

export function MonthPager({ month, onChange, compact = false }) {
  const name = period.format(new Date(month + '-01T00:00:00Z')).replace(' de ', ' ');
  return <Card style={[styles.period, compact && styles.compactPeriod]}>
    <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" onPress={() => onChange(adjacentMonth(month, -1))} style={styles.arrow}>
      <ChevronLeft size={17} color={colors.brand} />
    </Pressable>
    <View style={styles.line}><CalendarDays size={15} color={colors.muted} /><Label style={styles.periodLabel}>{name.charAt(0).toUpperCase() + name.slice(1)}</Label></View>
    <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" onPress={() => onChange(adjacentMonth(month, 1))} style={styles.arrow}>
      <ChevronRight size={17} color={colors.brand} />
    </Pressable>
  </Card>;
}

function Metric({ title, amount, icon: Icon, background, tint, wide }) {
  return <Card style={[styles.metric, wide && styles.wideMetric]}>
    <View style={styles.line}><View style={[styles.icon, { backgroundColor: background }]}><Icon size={15} color={tint} /></View>
      <Label style={styles.metricLabel}>{title}</Label></View>
    <Label style={styles.amount}>{money(amount)}</Label>
  </Card>;
}

export function WalletSummary({ balance, income, expenses }) {
  return <View style={styles.metrics}>
    <Metric wide title="Saldo registrado" amount={balance} icon={Wallet} background="#E6D9F4" tint="#714A94" />
    <View style={styles.totalsRow}>
      <Metric title="Receitas do mês" amount={income} icon={ArrowUpRight} background="#DFF1E8" tint="#34755B" />
      <Metric title="Despesas do mês" amount={expenses} icon={ArrowDownRight} background="#F8E7EF" tint="#9E486A" />
    </View>
  </View>;
}

export function StatementActions({ onExpense, onIncome, onTransfer }) {
  return <View style={styles.statementActions}>
    <StatementAction label="Nova despesa" icon={ArrowDownRight} onPress={onExpense} primary />
    <View style={styles.statementSecondary}>
      <StatementAction label="Nova receita" icon={ArrowUpRight} onPress={onIncome} />
      <StatementAction label="Transferir" icon={ArrowLeftRight} onPress={onTransfer} transfer />
    </View>
  </View>;
}

function StatementAction({ label, icon: Icon, onPress, primary, transfer }) {
  const iconColor = primary ? '#FFFFFF' : transfer ? '#345A7D' : '#28634D';
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [styles.statementAction, primary ? styles.expenseAction : styles.secondaryAction,
      transfer && styles.transferAction, pressed && styles.actionPressed]}>
    <View style={[styles.statementIcon, primary ? styles.expenseIcon : transfer ? styles.transferIcon : styles.incomeIcon]}>
      <Icon size={18} color={iconColor} strokeWidth={2} />
    </View>
    <Label style={[styles.statementLabel, primary && styles.expenseLabel]}>{label}</Label>
    {primary && <Plus size={19} color="#FFFFFF" />}
  </Pressable>;
}

export function HouseSummary({ names, total, firstPaid, secondPaid, outstanding, onPay }) {
  return <>
    <Card style={styles.settlement}>
      <View style={styles.line}>
        <View style={[styles.icon, { backgroundColor: '#E6D9F4' }]}><ArrowLeftRight size={15} color={colors.brand} /></View>
        <Label style={styles.title}>Repasse do mês</Label>
      </View>
      <View style={styles.transferBody}>
        <View style={styles.flex}>
          <Label style={styles.description}>{outstanding ? (outstanding > 0 ? names[1] + ' repassa a ' + names[0] :
            names[0] + ' repassa a ' + names[1]) : 'Sem repasse pendente'}</Label>
          <Label style={styles.amount}>{money(Math.abs(outstanding))}</Label>
        </View>
        {!!outstanding && <Button secondary onPress={onPay}>Registrar repasse</Button>}
      </View>
    </Card>
    <Card style={styles.house}>
      <Label style={styles.description}>Total das despesas</Label>
      <Label style={styles.amount}>{money(total)}</Label>
      <View style={styles.split}>
        {names.map((name, index) => <View key={index} style={[styles.line, styles.flex]}>
          <Avatar name={name} index={index} /><View style={styles.flex}>
            <Label numberOfLines={1} style={styles.description}>{name} pagou</Label>
            <Label style={styles.paid}>{money(index ? secondPaid : firstPaid)}</Label>
          </View>
        </View>)}
      </View>
    </Card>
  </>;
}

export function Tabs({ options, value, onChange }) {
  return <View style={styles.tabs}>{options.map(({ label, value: item }) =>
    <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: value === item }} onPress={() => onChange(item)}
      style={[styles.tab, item === value && styles.tabActive]}>
      <Label style={[styles.tabLabel, item === value && styles.tabLabelActive]}>{label}</Label>
    </Pressable>)}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 124, padding: 16,
    overflow: 'hidden', borderRadius: 22, borderColor: colors.border, borderWidth: 1, backgroundColor: colors.selected },
  heroTitle: { fontFamily: 'serif', fontSize: 34, lineHeight: 39, letterSpacing: -1.85, marginBottom: 4 },
  heroIcon: { alignItems: 'center', justifyContent: 'center', height: 44, width: 44, borderRadius: 14,
    backgroundColor: '#FFFFFFCC', transform: [{ rotate: '-9deg' }] },
  avatars: { flexDirection: 'row', gap: 3 },
  avatar: { borderRadius: 20, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  description: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  metrics: { gap: 7 },
  totalsRow: { flexDirection: 'row', gap: 7 },
  metric: { flex: 1, padding: 11, gap: 8, justifyContent: 'center', minHeight: 72, borderRadius: 16 },
  wideMetric: { flex: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48,
    backgroundColor: colors.selected },
  line: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  icon: { width: 27, height: 27, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  metricLabel: { fontSize: 11, fontWeight: '700' },
  amount: { fontSize: 18, fontWeight: '800', letterSpacing: -0.35 },
  statementActions: { gap: 8, marginVertical: 4 },
  statementSecondary: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statementAction: { minHeight: 52, flexDirection: 'row', gap: 8, alignItems: 'center',
    paddingVertical: 8, paddingHorizontal: 10, borderRadius: 13 },
  expenseAction: { backgroundColor: colors.brand, paddingHorizontal: 12, minHeight: 56 },
  secondaryAction: { flexGrow: 1, flexBasis: 108, borderWidth: 1, borderColor: '#D7E9E0', backgroundColor: '#F1F8F4' },
  transferAction: { borderColor: '#DFE7F0', backgroundColor: '#F2F6FB' },
  statementIcon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  expenseIcon: { backgroundColor: '#FFFFFF26' },
  incomeIcon: { backgroundColor: '#DFF1E8' },
  transferIcon: { backgroundColor: '#DDEAF9' },
  statementLabel: { flex: 1, fontSize: 13, fontWeight: '800' },
  expenseLabel: { fontSize: 15, color: '#FFFFFF' },
  actionPressed: { opacity: 0.76 },
  period: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 14 },
  compactPeriod: { borderWidth: 0, backgroundColor: '#F1F5FA', borderRadius: 12 },
  periodLabel: { fontWeight: '800', fontSize: 13 },
  arrow: { width: 44, height: 43, alignItems: 'center', justifyContent: 'center' },
  settlement: { padding: 13, backgroundColor: colors.selected, gap: 7 },
  transferBody: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  title: { fontSize: 15, fontWeight: '800' },
  house: { padding: 13 },
  paid: { fontSize: 13, fontWeight: '700' },
  split: { flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border, paddingTop: 10, marginTop: 8, gap: 8 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, borderRadius: 12, padding: 3, backgroundColor: colors.subtle },
  tab: { minHeight: 34, paddingHorizontal: 8, justifyContent: 'center', borderRadius: 9 },
  tabActive: { backgroundColor: colors.panel },
  tabLabel: { fontSize: 12, color: colors.muted, fontWeight: '700' },
  tabLabelActive: { color: colors.brand },
});
