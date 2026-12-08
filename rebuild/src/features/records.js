import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Bell, CalendarDays, Check, ClipboardList, HeartPulse, ListChecks, ShieldCheck, ShoppingBasket } from 'lucide-react-native';
import { randomUUID } from 'expo-crypto';
import { taskCategories } from '../../../household-tasks.mjs';
import { CoupleHero, EmptyCouple, EntryRow, Progress, SectionHeading, tones } from '../couple-ui';
import { preview } from '../supabase';
import { Label, colors } from '../ui';
import { allowReminders, syncReminders } from './reminders';
import { Button, Card, Copy, Form, Row, Status, countField, dateField, field, isoDate,
  option, useResource } from './ui';

export function useRecords(api) {
  const resource = useResource(api, 'records', 10000);
  const data = resource.data;
  async function save(kind, value) {
    try {
      return await resource.write({ kind, value, version: data.records[kind].version, pairId: data.pairId });
    } catch (error) {
      if (error.status === 409) await resource.refresh();
      throw error;
    }
  }
  return { ...resource, save };
}

function LinkFirst({ open }) {
  return <Card><Copy>Vincule as duas contas para usar esta área.</Copy><Button label="Abrir Compartilhados" onPress={() => open('shared')} /></Card>;
}

function confirmRemoval(label, action, onError) {
  Alert.alert('Remover?', label, [{ text: 'Cancelar', style: 'cancel' },
    { text: 'Remover', style: 'destructive', onPress: () => action().catch(error => onError(error.message)) }]);
}

const flag = (name, label, yes = 'Sim', no = 'Não') => field(name, label, { options: [option('yes', yes), option('no', no)] });

export function Care({ api, open }) {
  const resource = useRecords(api);
  const [message, setMessage] = useState('');
  if (!resource.data) return <Status resource={resource} />;
  const { pairId, partner, partnerCare, records } = resource.data;
  const care = records.care.value;
  return <>
    <CoupleHero title="Cuidado em dupla" subtitle="Registrem as informações que podem fazer diferença numa emergência."
      icon={HeartPulse} tone={tones.pink} />
    <Status resource={resource} /><Card>
      <SectionHeading icon={ShieldCheck} title="Minhas informações" tone={tones.pink}
        description="A outra pessoa só vê estas informações quando você ativa o compartilhamento." />
      <Form key={records.care.version + ':' + pairId} fields={[
        field('blood', 'Tipo sanguíneo', { options: [option('', 'Não informado'), 'A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−'] }),
        field('allergies', 'Alergias', { maxLength: 140, multiline: true }),
        field('medication', 'Medicamentos ou observações', { maxLength: 140, multiline: true }),
        field('contact', 'Contato de emergência', { maxLength: 100 }),
        ...(pairId ? [flag('shared', 'Compartilhar com o casal')] : []),
      ]} initial={{ ...care, shared: care.shared ? 'yes' : 'no' }} onSubmit={async value => {
        await resource.save('care', { ...value, shared: pairId ? value.shared === 'yes' : false });
        setMessage('Informações salvas.');
      }} />
      {!!message && <Copy>{message}</Copy>}
    </Card>
    {!pairId ? <Button label="Vincular para compartilhar" secondary onPress={() => open('shared')} /> : partnerCare &&
      <Card><SectionHeading icon={HeartPulse} title={'Informações de ' + partner} tone={tones.pink} />
        <Copy>Tipo sanguíneo {partnerCare.blood || 'não informado'}</Copy>
        {!!partnerCare.allergies && <Copy>Alergias · {partnerCare.allergies}</Copy>}
        {!!partnerCare.medication && <Copy>{partnerCare.medication}</Copy>}
        {!!partnerCare.contact && <Copy>Contato · {partnerCare.contact}</Copy>}
      </Card>}
  </>;
}

export function Dates({ api, user, open }) {
  const resource = useRecords(api);
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState('');
  const dates = resource.data?.records.dates.value;
  useEffect(() => {
    if (dates) syncReminders(user.id, dates).catch(error => setMessage(error.message));
  }, [dates, user.id]);
  const banner = <CoupleHero title="Lembrem do que importa" subtitle="Guardem as datas de vocês e escolham quando receber um lembrete."
    icon={CalendarDays} tone={tones.pink} />;
  if (!resource.data) return <>{banner}<Status resource={resource} /></>;
  if (!resource.data.pairId) return <>{banner}<LinkFirst open={open} /></>;
  async function enable() {
    if (preview) {
      const upcoming = [...dates].sort((a, b) => a.date.localeCompare(b.date)).find(item => item.date >= isoDate());
      Alert.alert('Prévia de notificação', upcoming ? 'Está chegando: ' + upcoming.name :
        'Registre uma data futura para visualizar como o aviso dela vai aparecer.');
      return;
    }
    try {
      if (!await allowReminders()) return setMessage('Permissão de notificações recusada. Você pode ativá-la nas configurações do Android.');
      await syncReminders(user.id, dates);
      setMessage('Lembretes ativados neste celular.');
    } catch (error) { setMessage(error.message); }
  }
  return <>
    {banner}
    <Status resource={resource} />
    {!!message && <Copy>{message}</Copy>}
    <Row><Button label="Nova data especial" onPress={() => setDraft({})} />
      <Button label={preview ? 'Ver exemplo de aviso' : 'Ativar notificações'} secondary onPress={enable} /></Row>
    {draft && <Card><Form key={draft.id || 'new'} fields={[field('name', 'Nome da data', { maxLength: 65, required: true }),
      dateField('date', 'Data'), countField('lead', 'Dias de antecedência (0 a 30)'), flag('yearly', 'Repetir todos os anos')]}
      initial={{ name: draft.name || '', date: draft.date || isoDate(), lead: String(draft.lead ?? 3), yearly: draft.yearly === false ? 'no' : 'yes' }}
      onCancel={() => setDraft(null)} onSubmit={async values => {
        const row = { ...values, id: draft.id || randomUUID(), yearly: values.yearly === 'yes', lead: Number(values.lead) };
        await resource.save('dates', draft.id ? dates.map(item => item.id === draft.id ? row : item) : [...dates, row]);
        setDraft(null);
      }} /></Card>}
    {!dates.length && <EmptyCouple icon={CalendarDays} title="Nenhuma data registrada"
      description="Adicionem uma data, escolham a antecedência do aviso e se ela se repete todo ano." tone={tones.pink} />}
    {[...dates].sort((a, b) => a.date.localeCompare(b.date)).map(item => <Card key={item.id}>
      <SectionHeading icon={CalendarDays} tone={tones.pink} title={item.name}
        description={item.date.split('-').reverse().join('/') + ' · ' + (item.yearly ? 'Anual' : 'Uma vez')} />
      <View style={recordStyles.meta}><Bell size={14} color={tones.pink.accent} /><Copy>
        {item.lead ? 'Aviso ' + item.lead + ' dia(s) antes' : 'Aviso no dia'}</Copy></View>
      <Row><Button label="Editar" secondary onPress={() => setDraft(item)} /><Button label="Remover" secondary
        onPress={() => confirmRemoval(item.name, () => resource.save('dates', dates.filter(row => row.id !== item.id)), setMessage)} /></Row>
    </Card>)}
  </>;
}

export function Market({ api, open, initialListName }) {
  const resource = useRecords(api);
  const [draft, setDraft] = useState(null);
  const [listId, setListId] = useState(() => initialListName ? null : '');
  const [error, setError] = useState('');
  const banner = <CoupleHero title="Compras em equipe" subtitle="Montem a lista e marquem o que já foi para o carrinho."
    icon={ShoppingBasket} tone={tones.gold} />;
  if (!resource.data) return <>{banner}<Status resource={resource} /></>;
  if (!resource.data.pairId) return <>{banner}<LinkFirst open={open} /></>;
  const lists = resource.data.records.market.value;
  const list = lists.find(item => listId === null ? item.name === initialListName : item.id === listId);
  const bought = list?.items.filter(item => item.done).length ?? 0;
  const saveList = changed => resource.save('market', lists.map(item => item.id === changed.id ? changed : item));
  return <>
    {banner}
    <Status resource={resource} />{!!error && <Copy error>{error}</Copy>}
    <Row><Button label="Nova lista" onPress={() => setDraft({ type: 'list' })} />
      {!!list && <Button label="Adicionar item" secondary onPress={() => setDraft({ type: 'item' })} />}</Row>
    {lists.map(item => <EntryRow key={item.id} icon={ShoppingBasket} tone={tones.gold} title={item.name}
      description={item.items.length + (item.items.length === 1 ? ' item' : ' itens')} selected={item.id === list?.id}
      onPress={() => { setListId(item.id); setDraft(null); }} />)}
    {draft && <Card><Form key={draft.type + (draft.item?.id || '')} fields={[
      field('name', draft.type === 'list' ? 'Nome da lista' : 'Nome do item', { required: true, maxLength: draft.type === 'list' ? 50 : 60 }),
      ...(draft.type === 'item' ? [field('quantity', 'Quantidade', { maxLength: 24 })] : []),
    ]} initial={draft.item || {}} onCancel={() => setDraft(null)} onSubmit={async value => {
      if (draft.type === 'list') {
        const id = draft.item?.id || randomUUID();
        const row = { ...draft.item, id, name: value.name.trim(), items: draft.item?.items || [] };
        await resource.save('market', draft.item ? lists.map(item => item.id === id ? row : item) : [...lists, row]);
        setListId(id);
      } else {
        if (!list) throw new Error('Selecione uma lista.');
        const row = { id: draft.item?.id || randomUUID(), name: value.name.trim(), quantity: value.quantity || '', done: !!draft.item?.done };
        await saveList({ ...list, items: draft.item ? list.items.map(item => item.id === row.id ? row : item) : [...list.items, row] });
      }
      setDraft(null);
    }} /></Card>}
    {!lists.length && <EmptyCouple icon={ShoppingBasket} title="Nenhuma lista criada"
      description="Crie uma lista e adicione o que vocês precisam comprar." tone={tones.gold} />}
    {list && <>
      <Card><SectionHeading title={list.name} />
        <Progress label={bought + ' de ' + list.items.length + ' itens comprados'} current={bought} total={list.items.length} tone={tones.gold} />
        <Row><Button label="Renomear lista" secondary onPress={() => setDraft({ type: 'list', item: list })} />
          <Button label="Excluir lista" secondary onPress={() => confirmRemoval(list.name,
            async () => { await resource.save('market', lists.filter(item => item.id !== list.id)); setListId(''); }, setError)} /></Row></Card>
      {list.items.map(item => <Card key={item.id}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: item.done }} accessibilityLabel={item.name}
          style={recordStyles.checkFace} onPress={() =>
          saveList({ ...list, items: list.items.map(row => row.id === item.id ? { ...row, done: !row.done } : row) }).catch(cause => setError(cause.message))}>
          <View style={[recordStyles.box, item.done && recordStyles.boxDone]}>{item.done && <Check size={15} color="#FFFFFF" />}</View>
          <View style={recordStyles.flex}><Label style={[recordStyles.itemTitle, item.done && recordStyles.done]}>{item.name}</Label>
            {!!item.quantity && <Copy>{item.quantity}</Copy>}</View>
        </Pressable>
        <Row><Button label="Editar" secondary onPress={() => setDraft({ type: 'item', item })} />
          <Button label="Remover" secondary onPress={() => confirmRemoval(item.name,
            () => saveList({ ...list, items: list.items.filter(row => row.id !== item.id) }), setError)} /></Row></Card>)}
    </>}
  </>;
}

export function Chores({ api, open }) {
  const resource = useResource(api, 'chores', 10000);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const banner = <CoupleHero title="Missões da casa" subtitle="Dividam as tarefas e acompanhem o que já foi concluído."
    icon={ListChecks} tone={tones.mint} />;
  if (!resource.data) return <>{banner}<Status resource={resource} /></>;
  if (!resource.data.linked) return <>{banner}<LinkFirst open={open} /></>;
  const { members, pairId, tasks } = resource.data;
  const write = body => resource.write({ pairId, ...body });
  const assignees = [option('', 'Sem responsável'), option('both', 'Os dois'), ...members.map(item => option(item.id, item.name))];
  const completed = tasks.filter(item => !!item.completedBy).length;
  return <>
    {banner}
    <Status resource={resource} />{!!error && <Copy error>{error}</Copy>}
    <Card><SectionHeading icon={ClipboardList} title="Afazeres da casa" tone={tones.mint} />
      {!!tasks.length && <Progress label={completed + ' de ' + tasks.length + ' tarefas concluídas'}
        current={completed} total={tasks.length} tone={tones.mint} />}
      <Button label="Nova tarefa" onPress={() => setDraft({})} />
    </Card>
    {draft && <Card><Form key={draft.id || 'new'} fields={[field('title', 'Tarefa', { required: true, maxLength: 80 }),
      field('category', 'Categoria', { options: taskCategories }), field('assignee', 'Responsável', { options: assignees }),
      dateField('due', 'Prazo opcional'), field('note', 'Observações', { multiline: true, maxLength: 240 })]}
      initial={{ category: taskCategories[0], assignee: '', due: '', note: '', ...draft }} onCancel={() => setDraft(null)} onSubmit={async value => {
        await write({ ...value, type: 'save', id: draft.id || randomUUID(), version: draft.version || 0 });
        setDraft(null);
      }} /></Card>}
    {!tasks.length && <EmptyCouple icon={ListChecks} title="Nenhum afazer registrado"
      description="Adicionem a próxima tarefa e definam quem fica responsável." tone={tones.mint} />}
    {tasks.map(item => <Card key={item.id}><SectionHeading title={item.title} icon={item.completedBy ? Check : ListChecks} tone={tones.mint} />
      <Copy>{item.category} · {assignees.find(value => value.value === item.assignee)?.label}{item.due && ' · ' + item.due}</Copy>
      {!!item.note && <Copy>{item.note}</Copy>}<Row>
        <Button label={item.completedBy ? 'Reabrir' : 'Concluir'} onPress={() => write({ type: 'check', id: item.id, version: item.version,
          done: !item.completedBy }).catch(cause => setError(cause.message))} />
        <Button label="Editar" secondary onPress={() => setDraft(item)} />
        <Button label="Remover" secondary onPress={() => confirmRemoval(item.title,
          () => write({ type: 'remove', id: item.id, version: item.version }), setError)} />
      </Row></Card>)}
  </>;
}

const recordStyles = StyleSheet.create({
  flex: { flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  checkFace: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 1, borderColor: tones.gold.accent,
    alignItems: 'center', justifyContent: 'center' },
  boxDone: { backgroundColor: tones.mint.accent, borderColor: tones.mint.accent },
  itemTitle: { fontSize: 16, fontWeight: '800' },
  done: { color: colors.muted, textDecorationLine: 'line-through' },
});
