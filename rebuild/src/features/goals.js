import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Check, Flag, Plus, Target, Trophy, X } from 'lucide-react-native';
import { randomUUID } from 'expo-crypto';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs } from '../finance-panels';
import { CoupleHero, EmptyCouple, SectionHeading, tones } from '../couple-ui';
import { Button, Card, Label, colors } from '../ui';
import { useRecords } from './records';
import { Copy, Form, Status, amountInput, cents, countField, field, money, moneyField, useResource } from './ui';

const individual = 'personalGoals';
const couple = 'coupleGoals';
const filters = [{ value: 'all', label: 'Todas' }, { value: individual, label: 'Individuais' }, { value: couple, label: 'Em casal' }];
const scopeOptions = [{ value: individual, label: 'Individual' }, { value: couple, label: 'Em casal' }];
const kindOptions = [{ value: 'money', label: 'Em reais' }, { value: 'steps', label: 'Por etapas' }];
const dateLabel = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' });

const contributionTotal = goal => goal.entries.reduce((sum, entry) => sum + entry.amount, 0);
const format = (value, kind) => kind === 'money' ? money(value) : String(value);
const spokenPercent = ' por cento';

function toDate(input = '') {
  const text = input.trim();
  if (!text) return '';
  const localized = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  const date = localized ? [localized[3], localized[2], localized[1]].join('-') : text;
  if (!/^(19\d{2}|20\d{2}|2100)-\d{2}-\d{2}$/.test(date) || new Date(date + 'T00:00:00Z').toJSON()?.slice(0, 10) !== date) {
    throw new Error('Informe uma data válida no formato DD/MM/AAAA.');
  }
  return date;
}

function GoalCard({ row, scope, onEdit, onProgress }) {
  const total = contributionTotal(row);
  const progress = Math.round(total / row.target * 100);
  const complete = total >= row.target;
  const shared = scope === couple;
  const tint = shared ? '#F8E6EF' : colors.selected;
  const accent = shared ? '#97466D' : colors.brand;
  const Mark = complete ? Check : Target;
  return <Card style={styles.goal}>
    <View style={styles.topLine}>
      <View style={[styles.goalIcon, { backgroundColor: tint }]}><Mark size={20} color={accent} strokeWidth={1.8} /></View>
      <View style={[styles.badge, { backgroundColor: tint }]}><Label style={[styles.badgeLabel, { color: accent }]}>
        {shared ? 'Em casal' : 'Individual'}
      </Label></View>
    </View>
    <View style={styles.goalTitleGroup}>
      <Label accessibilityRole="header" style={styles.goalTitle}>{row.title}</Label>
      <Label style={styles.caption}>{row.deadline ? 'Até ' + dateLabel.format(new Date(row.deadline + 'T00:00:00Z')) :
        row.kind === 'money' ? 'Meta financeira' : 'Meta por etapas'}</Label>
    </View>
    <View style={styles.amountLine}>
      <Label style={styles.amount}>{format(total, row.kind)}</Label>
      <Label style={styles.caption}>de {format(row.target, row.kind)}{row.kind === 'steps' ? ' etapas' : ''}</Label>
    </View>
    <View style={styles.progress} accessible accessibilityRole="progressbar" accessibilityLabel={'Progresso de ' + row.title}
      accessibilityValue={{ min: 0, max: 100, now: Math.min(progress, 100), text: progress + spokenPercent }}>
      <View style={[styles.track, { backgroundColor: tint }]}>
        <View style={[styles.fill, { width: Math.min(progress, 100) + '%', backgroundColor: accent }]} />
      </View>
      <Label style={[styles.percent, { color: accent }]}>{progress}%</Label>
    </View>
    {complete && <Label style={[styles.completed, { color: accent }]}>Meta alcançada</Label>}
    <View style={styles.goalActions}>
      <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={'Editar meta ' + row.title} style={styles.textButton}>
        <Label style={styles.actionLabel}>Editar</Label>
      </Pressable>
      <Pressable onPress={onProgress} accessibilityRole="button" style={[styles.progressButton, { backgroundColor: tint }]}>
        <Label style={[styles.actionLabel, { color: accent }]}>{row.kind === 'money' ? 'Registrar contribuição' : 'Registrar progresso'}</Label>
      </Pressable>
    </View>
  </Card>;
}

function GoalEditor({ draft, linked, onClose, onSave, onRemove }) {
  const { bottom } = useSafeAreaInsets();
  const { row, action } = draft;
  const [scope, setScope] = useState(draft.scope);
  const [kind, setKind] = useState(row?.kind || 'money');
  const progress = action === 'progress';
  const creating = action === 'new';
  const amountField = kind === 'money' ? moneyField : countField;
  const title = progress ? (kind === 'money' ? 'Registrar contribuição' : 'Registrar progresso') :
    creating ? 'Nova meta' : 'Editar meta';
  const fields = progress ? [amountField('target', kind === 'money' ? 'Valor da contribuição' : 'Etapas concluídas')] : [
    field('title', 'Nome da meta', { required: true, maxLength: 70 }),
    amountField('target', kind === 'money' ? 'Valor da meta' : 'Total de etapas'),
    field('deadline', 'Prazo opcional', { placeholder: 'DD/MM/AAAA', maxLength: 10, keyboardType: 'numbers-and-punctuation' }),
  ];
  const initial = !progress && row ? { title: row.title, target: kind === 'money' ? amountInput(row.target) : String(row.target),
    deadline: row.deadline ? row.deadline.split('-').reverse().join('/') : '' } : {};
  return <Modal transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.backdrop}>
      <View style={[styles.sheet, { paddingBottom: Math.max(bottom, 15) }]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetContent} showsVerticalScrollIndicator={false}>
          <View style={styles.topLine}>
            <Label accessibilityRole="header" style={styles.sectionTitle}>{title}</Label>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar formulário" onPress={onClose} style={styles.close}>
              <X size={19} color={colors.brand} />
            </Pressable>
          </View>
          {row && progress && <Label style={styles.caption}>{row.title}</Label>}
          {creating && <>
            <Label style={styles.fieldLabel}>Quem participa</Label>
            <Tabs options={linked ? scopeOptions : scopeOptions.slice(0, 1)} value={scope} onChange={setScope} />
            <Label style={styles.fieldLabel}>Como acompanhar</Label>
            <Tabs options={kindOptions} value={kind} onChange={setKind} />
          </>}
          <Form fields={fields} initial={initial} label={progress ? 'Registrar' : 'Salvar meta'} onCancel={onClose}
            onSubmit={async value => {
              const target = kind === 'money' ? cents(value.target) : Number(value.target);
              if (!Number.isSafeInteger(target) || target < 1) throw new Error('Informe um valor maior que zero.');
              await onSave({ scope, kind, target, title: value.title?.trim(), deadline: progress ? '' : toDate(value.deadline) });
            }} />
          {action === 'edit' && <Pressable accessibilityRole="button" onPress={onRemove} style={styles.textButton}>
            <Label style={styles.deleteLabel}>Excluir meta</Label>
          </Pressable>}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

export function Goals({ api, open, initialScope = 'all' }) {
  const resource = useRecords(api);
  const household = useResource(api, 'couple');
  const [filter, setFilter] = useState(initialScope);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const data = resource.data;
  const linked = Boolean(data?.pairId);
  const rows = data ? [individual, couple].filter(scope => filter === 'all' || filter === scope)
    .flatMap(scope => data.records[scope].value.map(row => ({ scope, row }))) : [];
  const needsLink = data && filter === couple && !linked;
  const complete = rows.filter(({ row }) => contributionTotal(row) >= row.target).length;

  async function save({ scope, kind, target, title, deadline }) {
    const latest = data.records[scope].value;
    if (draft.action === 'new') {
      await resource.save(scope, [...latest, { id: randomUUID(), title, kind, target, deadline,
        scope: scope === couple ? 'casal' : 'individual', entries: [] }]);
      if (filter !== 'all' && filter !== scope) setFilter(scope);
    } else {
      const current = latest.find(row => row.id === draft.row.id);
      if (!current) throw new Error('A meta foi removida. Volte à lista.');
      const person = household.data?.viewer;
      if (draft.action === 'progress' && scope === couple && !person) throw new Error('Aguarde o vínculo carregar para registrar.');
      const changes = draft.action === 'progress' ?
        { entries: [...current.entries, { person: person || 'eduardo', amount: target }] } : { title, target, deadline };
      await resource.save(scope, latest.map(row => row === current ? { ...row, ...changes } : row));
    }
    setDraft(null);
    setError('');
  }

  function remove() {
    const { row, scope } = draft;
    Alert.alert('Excluir meta?', row.title, [{ text: 'Cancelar', style: 'cancel' }, {
      text: 'Excluir', style: 'destructive', onPress: async () => {
        try {
          await resource.save(scope, data.records[scope].value.filter(value => value.id !== row.id));
          setDraft(null);
        } catch (cause) { setError(cause.message); setDraft(null); }
      },
    }]);
  }

  return <>
    <CoupleHero title={initialScope === couple ? 'Conquistas em dupla' : 'Planos e conquistas'}
      subtitle={initialScope === couple ? 'Acompanhem o que vocês planejaram juntos.' : 'Acompanhe seus objetivos individuais e os planos do casal.'}
      icon={Target} tone={tones.plum} />
    <Card style={styles.overview}>
      <SectionHeading title="Meus objetivos" icon={Flag} tone={tones.plum} />
      <Tabs value={filter} options={filters} onChange={setFilter} />
      {data && !needsLink && <View style={styles.goalTotals}>
        <View style={[styles.totalTile, { backgroundColor: colors.selected }]}><Target size={17} color={colors.brand} />
          <Label style={styles.totalValue}>{rows.length - complete}</Label><Label style={styles.caption}>Em andamento</Label></View>
        <View style={[styles.totalTile, { backgroundColor: '#E5F3EC' }]}><Trophy size={17} color="#28634D" />
          <Label style={styles.totalValue}>{complete}</Label><Label style={styles.caption}>Concluídas</Label></View>
      </View>}
      <Pressable accessibilityRole="button" accessibilityLabel="Nova meta" disabled={!data || needsLink}
        onPress={() => setDraft({ action: 'new', scope: filter === couple && linked ? couple : individual })}
        style={[styles.new, (!data || needsLink) && styles.disabled]}>
        <Plus size={16} color="#FFFFFF" /><Label style={styles.newLabel}>Nova meta</Label>
      </Pressable>
    </Card>
    <Status resource={resource} />
    {!!error && <Copy error>{error}</Copy>}
    {needsLink ? <Card style={styles.empty}><Flag size={23} color={colors.brand} />
      <Label style={styles.goalTitle}>Planejem em conjunto</Label>
      <Label style={styles.caption}>Vinculem suas contas para acompanhar metas e contribuições do casal.</Label>
      <Button secondary onPress={() => open('shared')}>Abrir Compartilhados</Button>
    </Card> : data && !rows.length && <EmptyCouple icon={Target} tone={tones.plum} title="Nenhuma meta cadastrada"
      description="Crie um objetivo em reais ou por etapas." />}
    {rows.map(({ scope, row }) => <GoalCard key={row.id} scope={scope} row={row}
      onEdit={() => setDraft({ action: 'edit', scope, row })} onProgress={() => setDraft({ action: 'progress', scope, row })} />)}
    {draft && <GoalEditor draft={draft} linked={linked} onClose={() => setDraft(null)} onSave={save} onRemove={remove} />}
  </>;
}

const styles = StyleSheet.create({
  topLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  sectionTitle: { fontWeight: '800', fontSize: 21, letterSpacing: -0.4 },
  caption: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  overview: { padding: 14, gap: 11 },
  goalTotals: { flexDirection: 'row', gap: 8 },
  totalTile: { flex: 1, borderRadius: 13, padding: 10, gap: 4 },
  totalValue: { fontSize: 21, fontWeight: '800' },
  new: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, backgroundColor: colors.brand,
    borderRadius: 12, paddingHorizontal: 10, minHeight: 48 },
  newLabel: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  disabled: { opacity: 0.45 },
  empty: { padding: 16, gap: 8, alignItems: 'flex-start' },
  goal: { padding: 15, gap: 9 },
  goalIcon: { height: 34, width: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.selected },
  badge: { borderRadius: 15, paddingHorizontal: 9, paddingVertical: 5 },
  badgeLabel: { fontSize: 11, fontWeight: '800' },
  goalTitleGroup: { gap: 2 },
  goalTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  amountLine: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 5 },
  amount: { fontSize: 21, fontWeight: '800', letterSpacing: -0.5 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { flex: 1, borderRadius: 5, height: 7, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 5 },
  percent: { minWidth: 29, textAlign: 'right', fontSize: 11, fontWeight: '800' },
  completed: { fontWeight: '700', fontSize: 12 },
  goalActions: { borderTopWidth: 1, borderColor: colors.border, paddingTop: 8, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  actionLabel: { fontWeight: '800', color: colors.brand, fontSize: 13 },
  textButton: { minHeight: 43, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 2 },
  progressButton: { minHeight: 43, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 10 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#28173466' },
  sheet: { maxHeight: '88%', borderTopLeftRadius: 23, borderTopRightRadius: 23, backgroundColor: colors.panel, paddingHorizontal: 16 },
  sheetContent: { paddingTop: 12, gap: 9 },
  close: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.selected, borderRadius: 10 },
  fieldLabel: { fontSize: 13, fontWeight: '700' },
  deleteLabel: { fontSize: 13, fontWeight: '700', color: '#973A52' },
});
