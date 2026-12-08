import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, HeartPulse, Target, Wallet } from 'lucide-react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { budgetSummary } from '../../wallet-data.mjs';
import { useResource } from './features/ui';
import { Card, Label, colors, heart } from './ui';

const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const formatMoney = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = cents => formatMoney.format(cents / 100);
const capitalize = value => value.charAt(0).toUpperCase() + value.slice(1);

export function Hero({ signup = false }) {
  return <View style={[styles.hero, signup && styles.authHero]}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 390 190" preserveAspectRatio="none">
        <Defs><LinearGradient id="lavender" x1="0%" x2="100%" y1="0%" y2="0%">
          <Stop offset="0%" stopColor="#EDE1F8" /><Stop offset="56%" stopColor="#F4E5F1" /><Stop offset="100%" stopColor="#E1EBFA" />
        </LinearGradient></Defs>
        <Rect width="390" height="190" fill="url(#lavender)" />
        {[42, 65, 88, 111].map(radius => <Circle key={radius} cx="322" cy="94" r={radius}
          stroke="#A37CB8" strokeOpacity=".12" strokeWidth="1" fill="none" />)}
      </Svg>
    </View>
    <View style={styles.art} pointerEvents="none"><Image source={heart} resizeMode="contain" style={styles.artImage} /></View>
    <View style={styles.heroCopy}>
      {!signup && <Label style={styles.eyebrow}>SEU DINHEIRO. SEUS SONHOS. NOSSA HISTÓRIA.</Label>}
      <Label accessibilityRole="header" style={styles.heroTitle}>{signup ? 'Comece sua\njornada' : 'Construindo\nnosso futuro'}<Label style={styles.heroDot}>.</Label></Label>
      <Label style={styles.heroCaption}>{signup ? 'Sua conta individual no Stellardo.' : 'Acompanhe como o mês está indo.'}</Label>
    </View>
  </View>;
}

function Metric({ icon: Icon, title, amount, kind, balance = false }) {
  return <Card style={[styles.metric, balance && styles.balance]}>
    <View style={styles.metricLabel}>
      <View style={[styles.iconTile, { backgroundColor: kind.background }]}><Icon size={15} color={kind.icon} strokeWidth={1.8} /></View>
      <Label style={styles.metricName}>{title}</Label>
    </View>
    <Label style={styles.amount}>{amount === undefined ? '—' : money(amount)}</Label>
  </Card>;
}

export function Home({ onOpen, api }) {
  const [scope, setScope] = useState('Individual');
  const [month, setMonth] = useState(() => new Date());
  const [changingMonth, setChangingMonth] = useState(false);
  const individual = useResource(api, 'wallet', 20000);
  const household = useResource(api, 'couple', 12000);
  const records = useResource(api, 'records', 12000);
  const monthKey = month.getFullYear() + '-' + String(month.getMonth() + 1).padStart(2, '0');
  const shared = scope === 'Em casal';
  const resources = shared ? household : individual;
  const personal = individual.data && budgetSummary(individual.data, monthKey);
  const sharedExpenses = household.data?.household?.expenses.filter(item => item.month === monthKey) || [];
  const sharedIncome = household.data?.shared.filter(item => item.type === 'income' && item.date.startsWith(monthKey))
    .reduce((sum, item) => sum + item.amount, 0);
  const sharedTotal = sharedExpenses.reduce((sum, item) => sum + item.amount, 0);
  const income = shared ? sharedIncome : personal?.income;
  const expenses = shared ? (household.data ? sharedTotal : undefined) : personal?.expenses;
  const categories = shared ? (sharedTotal ? [{ category: 'Despesas da casa', spent: sharedTotal }] : []) :
    personal?.categories.filter(item => item.spent > 0) || [];
  const goal = records.data?.records[shared ? 'coupleGoals' : 'personalGoals'].value[0];
  const goalProgress = goal?.entries.reduce((sum, item) => sum + item.amount, 0);
  const goalText = goal ? (goal.kind === 'money' ? money(goalProgress) + ' de ' + money(goal.target) :
    goalProgress + ' de ' + goal.target + ' etapas') : 'Nenhuma meta cadastrada';
  const monthLabel = capitalize(monthFormat.format(month).replace(' de ', ' '));
  function moveMonth(delta) {
    setMonth(value => new Date(value.getFullYear(), value.getMonth() + delta, 1));
  }
  return <>
    <View style={styles.headingRow}>
      <Label accessibilityRole="header" style={styles.sectionTitle}>Visão geral</Label>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: changingMonth }}
        accessibilityLabel={'Mês de referência, ' + monthLabel} onPress={() => setChangingMonth(value => !value)} style={styles.period}>
        <CalendarDays size={16} color={colors.muted} />
        <Label style={styles.periodText}>{monthLabel}</Label><ChevronDown size={13} color={colors.muted} />
      </Pressable>
    </View>
    {changingMonth && <Card style={styles.monthChoice}>
      <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" onPress={() => moveMonth(-1)} style={styles.monthArrow}><ChevronLeft size={20} color={colors.brand} /></Pressable>
      <Label style={styles.periodText}>{monthLabel}</Label>
      <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" onPress={() => moveMonth(1)} style={styles.monthArrow}><ChevronRight size={20} color={colors.brand} /></Pressable>
    </Card>}
    <Hero />
    <View style={[styles.headingRow, styles.summaryHeading]}>
      <View style={styles.flex}>
        <Label accessibilityRole="header" style={styles.title}>Resumo do mês</Label>
        <Label style={styles.caption}>{resources.error ? 'Resumo indisponível' :
          !resources.data ? 'Carregando…' : shared && !household.data.partner ? 'Vincule as contas em Compartilhados' :
            income || expenses ? 'Lançamentos do período' : 'Sem lançamentos no período'}</Label>
      </View>
      <View style={styles.toggle}>
        {['Individual', 'Em casal'].map(item => <Pressable key={item} accessibilityRole="button"
          accessibilityState={{ selected: scope === item }} onPress={() => setScope(item)}
          style={[styles.toggleItem, scope === item && styles.toggleActive]}>
          <Label style={[styles.toggleLabel, scope === item && styles.activeLabel]}>{item}</Label>
        </Pressable>)}
      </View>
    </View>
    <View style={styles.metrics}>
      <Metric balance icon={Wallet} amount={resources.data ? (income || 0) - (expenses || 0) : undefined}
        title={shared ? 'Saldo do casal' : 'Saldo do mês'} kind={{ background: '#E6D9F4', icon: '#714A94' }} />
      <View style={styles.metricRow}>
        <Metric icon={ArrowUpRight} title="Receitas" amount={income} kind={{ background: '#DFF1E8', icon: '#34755B' }} />
        <Metric icon={ArrowDownRight} title="Despesas" amount={expenses} kind={{ background: '#F8E7EF', icon: '#9E486A' }} />
      </View>
    </View>
    <Card style={styles.spending}>
      <Label accessibilityRole="header" style={styles.title}>Para onde vai o dinheiro?</Label>
      <Label style={styles.caption}>Despesas registradas por categoria</Label>
      <View style={styles.chartRow}>
        <SpendingRing total={expenses} categories={categories} />
        <View style={styles.chartCopy}>
          {categories.length ? categories.map((item, index) => <View key={item.category} style={styles.categoryLine}>
            <View style={[styles.categoryDot, { backgroundColor: chartColors[index % chartColors.length] }]} />
            <Label style={styles.flex}>{item.category}</Label><Label style={styles.ringValue}>{money(item.spent)}</Label>
          </View>) : <Label style={styles.emptyTitle}>{resources.error ? 'Não foi possível carregar' :
            resources.data ? 'Nenhuma despesa registrada' : 'Carregando despesas…'}</Label>}
          <Pressable accessibilityRole="button" onPress={() => onOpen(shared ? 'household' : 'wallet')} style={styles.inlineAction}>
            <Label style={styles.inlineLabel}>{shared ? 'Ver contas da casa' : 'Abrir Carteira'}</Label>
            <ArrowRight size={14} color={colors.brand} />
          </Pressable>
        </View>
      </View>
    </Card>
    <Card style={styles.smallCard}>
      <View style={[styles.iconTile, { backgroundColor: '#EEE4F7' }]}><Target size={17} color={colors.brand} /></View>
      <View style={styles.flex}><Label style={styles.emptyTitle}>{goal?.title || (shared ? 'Meta do casal' : 'Meta individual')}</Label>
        <Label style={styles.caption}>{goalText}</Label></View>
      <Pressable accessibilityRole="button" onPress={() => onOpen('goals')} style={styles.inlineAction}>
        <Label style={styles.inlineLabel}>Ver metas</Label><ArrowRight size={14} color={colors.brand} />
      </Pressable>
    </Card>
    <Card style={styles.smallCard}>
      <View style={[styles.iconTile, { backgroundColor: '#F8E8EF' }]}><HeartPulse size={17} color="#A14B6D" /></View>
      <View style={styles.flex}><Label style={styles.emptyTitle}>Cuidando de nós</Label>
        <Label style={styles.caption}>Alergias, sangue e emergência</Label></View>
      <Pressable accessibilityRole="button" onPress={() => onOpen('care')} style={styles.inlineAction}>
        <Label style={styles.inlineLabel}>Ver ficha</Label><ArrowRight size={14} color={colors.brand} />
      </Pressable>
    </Card>
  </>;
}

const chartColors = ['#9471B7', '#CF86AC', '#75A3CB', '#83B5A3', '#A581A6', '#B39771'];
function SpendingRing({ total, categories }) {
  const circumference = 2 * Math.PI * 37.5;
  let offset = 0;
  return <View style={styles.ring}>
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="82" height="82" viewBox="0 0 82 82">
        <Circle cx="41" cy="41" r="37.5" strokeWidth="7" stroke="#EDE4F5" fill="none" />
        {total > 0 && categories.map(({ category, spent }, index) => {
          const size = circumference * spent / total;
          const dash = <Circle key={category} cx="41" cy="41" r="37.5" strokeWidth="7" fill="none"
            stroke={chartColors[index % chartColors.length]} strokeDasharray={[size, circumference]} strokeDashoffset={-offset}
            transform="rotate(-90 41 41)" />;
          offset += size;
          return dash;
        })}
      </Svg>
    </View>
    <Label style={styles.ringLabel}>Total</Label><Label style={styles.ringValue}>{total === undefined ? '—' : money(total)}</Label>
  </View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  period: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, paddingHorizontal: 10,
    minHeight: 38, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border },
  periodText: { fontSize: 12, fontWeight: '700' },
  monthChoice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  monthArrow: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  hero: { minHeight: 181, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: '#E8DDF0',
    backgroundColor: '#EEE4F8', justifyContent: 'center' },
  authHero: { minHeight: 158 },
  heroCopy: { paddingHorizontal: 17, paddingVertical: 19 },
  eyebrow: { fontSize: 8, marginBottom: 9, color: '#654579', fontWeight: '800', letterSpacing: 0.85 },
  heroTitle: { fontFamily: 'serif', fontSize: 38, lineHeight: 41, letterSpacing: -2.4 },
  heroDot: { fontFamily: 'serif', fontSize: 38, color: '#744496' },
  heroCaption: { color: '#594765', fontSize: 12, marginTop: 11 },
  art: { position: 'absolute', right: 4, top: '23%', width: '36%', height: '63%', opacity: 0.9, overflow: 'hidden' },
  artImage: { width: '100%', height: '103%', mixBlendMode: 'multiply' },
  title: { fontSize: 18, fontWeight: '800', letterSpacing: -0.32 },
  caption: { fontSize: 12, color: colors.muted, marginTop: 3 },
  summaryHeading: { marginTop: 3 },
  toggle: { flexDirection: 'row', flexShrink: 0, padding: 3, gap: 2, borderRadius: 11, backgroundColor: colors.subtle },
  toggleItem: { paddingHorizontal: 8, minHeight: 30, justifyContent: 'center', borderRadius: 8 },
  toggleActive: { backgroundColor: colors.panel },
  toggleLabel: { fontSize: 11, color: colors.muted, fontWeight: '700' },
  activeLabel: { color: colors.brand },
  metrics: { gap: 7 },
  metricRow: { flexDirection: 'row', gap: 7 },
  metric: { flex: 1, padding: 11, gap: 8, justifyContent: 'center', minHeight: 77, borderRadius: 16 },
  balance: { minHeight: 50, flex: 0, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', backgroundColor: '#EEE6F8' },
  metricLabel: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  metricName: { fontSize: 11, fontWeight: '700' },
  iconTile: { height: 26, width: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  amount: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  spending: { padding: 15 },
  chartRow: { flexDirection: 'row', alignItems: 'center', gap: 15, marginTop: 13 },
  chartCopy: { flex: 1, gap: 4 },
  ring: { width: 82, height: 82, alignItems: 'center', justifyContent: 'center' },
  ringLabel: { color: colors.muted, fontSize: 10 },
  ringValue: { fontWeight: '800', fontSize: 12 },
  categoryLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  categoryDot: { height: 8, width: 8, borderRadius: 4 },
  emptyTitle: { fontWeight: '700', fontSize: 13 },
  inlineAction: { flexDirection: 'row', alignItems: 'center', minHeight: 38, gap: 4 },
  inlineLabel: { color: colors.brand, fontSize: 12, fontWeight: '800' },
  smallCard: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
});
