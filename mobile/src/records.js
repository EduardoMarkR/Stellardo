import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { taskCategories } from '../../household-tasks.mjs';
import { allowReminders, syncReminders } from './reminders';
import { Button, Card, Choices, Copy, Form, Row, Status, Title, amountInput, cents, countField, dateField, field, isoDate,
  money, moneyField, option, useResource } from './ui';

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

export function Goals({ api, open }) {
  const resource = useRecords(api);
  const couple = useResource(api, 'couple');
  const [shared, setShared] = useState('personalGoals');
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  if (!resource.data) return <Status resource={resource} />;
  const rows = resource.data.records[shared].value;
  const isCouple = shared === 'coupleGoals';
  const change = value => { setShared(value); setDraft(null); setError(''); };
  return <>
    <Choices options={[option('personalGoals', 'Individuais'), option('coupleGoals', 'Do casal')]} value={shared} onChange={change} />
    <Status resource={resource} />{!!error && <Copy error>{error}</Copy>}
    {isCouple && !resource.data.pairId ? <LinkFirst open={open} /> : <>
      <Row><Button label="Nova meta em reais" onPress={() => setDraft({ kind: 'money' })} />
        <Button label="Nova meta por etapas" secondary onPress={() => setDraft({ kind: 'steps' })} /></Row>
      {draft && <Card><Title small>{draft.progress ? 'Registrar progresso' : 'Detalhes da meta'}</Title>
        <Form key={draft.kind + (draft.id || '') + String(draft.progress)} fields={draft.progress ? [
          draft.kind === 'money' ? moneyField('amount', 'Valor') : countField('amount', 'Etapas concluídas'),
        ] : [field('title', 'Nome da meta', { required: true, maxLength: 70 }),
          draft.kind === 'money' ? moneyField('target', 'Objetivo em reais') : countField('target', 'Total de etapas'), dateField('deadline', 'Data alvo opcional')]}
        initial={{ title: draft.title || '', target: draft.target ? (draft.kind === 'money' ? amountInput(draft.target) : String(draft.target)) : '',
          deadline: draft.deadline ?? '' }} onCancel={() => setDraft(null)} onSubmit={async value => {
          const convert = draft.kind === 'money' ? cents : Number;
          if (draft.progress) {
            if (isCouple && !couple.data?.viewer) throw new Error('Aguarde o carregamento do vínculo.');
            const person = couple.data?.viewer || 'eduardo';
            await resource.save(shared, rows.map(row => row.id === draft.id
              ? { ...row, entries: [...row.entries, { person, amount: convert(value.amount) }] } : row));
          } else {
            const row = { id: draft.id || randomUUID(), title: value.title.trim(), target: convert(value.target),
              deadline: value.deadline || '', kind: draft.kind, entries: draft.entries || [], scope: isCouple ? 'casal' : 'individual' };
            await resource.save(shared, draft.id ? rows.map(old => old.id === draft.id ? row : old) : [...rows, row]);
          }
          setDraft(null);
        }} />
      </Card>}
      {!rows.length && <Copy>Nenhuma meta registrada.</Copy>}
      {rows.map(row => {
        const total = row.entries.reduce((sum, item) => sum + item.amount, 0);
        const format = row.kind === 'money' ? money : value => String(value);
        return <Card key={row.id}><Copy strong>{row.title}</Copy><Copy>{format(total)} de {format(row.target)}{row.deadline && ' · ' + row.deadline}</Copy>
          {total >= row.target && <Copy strong>Meta alcançada</Copy>}
          <Row><Button label="Registrar progresso" onPress={() => setDraft({ ...row, progress: true })} />
            <Button label="Editar" secondary onPress={() => setDraft(row)} />
            <Button label="Remover" secondary onPress={() => confirmRemoval(row.title,
              () => resource.save(shared, rows.filter(item => item.id !== row.id)), setError)} /></Row></Card>;
      })}
    </>}
  </>;
}

export function Care({ api, open }) {
  const resource = useRecords(api);
  const [message, setMessage] = useState('');
  if (!resource.data) return <Status resource={resource} />;
  const { pairId, partner, partnerCare, records } = resource.data;
  const care = records.care.value;
  return <>
    <Status resource={resource} /><Card>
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
      <Card><Title small>Informações compartilhadas por {partner}</Title>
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
  if (!resource.data) return <Status resource={resource} />;
  if (!resource.data.pairId) return <LinkFirst open={open} />;
  async function enable() {
    try {
      if (!await allowReminders()) return setMessage('Permissão de notificações recusada. Você pode ativá-la nas configurações do Android.');
      await syncReminders(user.id, dates);
      setMessage('Lembretes ativados neste celular.');
    } catch (error) { setMessage(error.message); }
  }
  return <>
    <Status resource={resource} />
    {!!message && <Copy>{message}</Copy>}
    <Row><Button label="Nova data especial" onPress={() => setDraft({})} />
      <Button label="Ativar notificações" secondary onPress={enable} /></Row>
    {draft && <Card><Form key={draft.id || 'new'} fields={[field('name', 'Nome da data', { maxLength: 65, required: true }),
      dateField('date', 'Data'), countField('lead', 'Dias de antecedência (0 a 30)'), flag('yearly', 'Repetir todos os anos')]}
      initial={{ name: draft.name || '', date: draft.date || isoDate(), lead: String(draft.lead ?? 3), yearly: draft.yearly === false ? 'no' : 'yes' }}
      onCancel={() => setDraft(null)} onSubmit={async values => {
        const row = { ...values, id: draft.id || randomUUID(), yearly: values.yearly === 'yes', lead: Number(values.lead) };
        await resource.save('dates', draft.id ? dates.map(item => item.id === draft.id ? row : item) : [...dates, row]);
        setDraft(null);
      }} /></Card>}
    {!dates.length && <Copy>Nenhuma data registrada.</Copy>}
    {[...dates].sort((a, b) => a.date.localeCompare(b.date)).map(item => <Card key={item.id}>
      <Copy strong>{item.name}</Copy><Copy>{item.date} · {item.yearly ? 'Anual' : 'Uma vez'} · Aviso {item.lead} dia(s) antes</Copy>
      <Row><Button label="Editar" secondary onPress={() => setDraft(item)} /><Button label="Remover" secondary
        onPress={() => confirmRemoval(item.name, () => resource.save('dates', dates.filter(row => row.id !== item.id)), setMessage)} /></Row>
    </Card>)}
  </>;
}

export function Market({ api, open }) {
  const resource = useRecords(api);
  const [draft, setDraft] = useState(null);
  const [listId, setListId] = useState('');
  const [error, setError] = useState('');
  if (!resource.data) return <Status resource={resource} />;
  if (!resource.data.pairId) return <LinkFirst open={open} />;
  const lists = resource.data.records.market.value;
  const list = lists.find(item => item.id === listId);
  const saveList = changed => resource.save('market', lists.map(item => item.id === changed.id ? changed : item));
  return <>
    <Status resource={resource} />{!!error && <Copy error>{error}</Copy>}
    <Row><Button label="Nova lista" onPress={() => setDraft({ type: 'list' })} />
      {!!list && <Button label="Adicionar item" secondary onPress={() => setDraft({ type: 'item' })} />}</Row>
    <Choices options={lists.map(item => option(item.id, item.name))} value={listId} onChange={value => { setListId(value); setDraft(null); }} />
    {draft && <Card><Form key={draft.type + (draft.item?.id || '')} fields={[
      field('name', draft.type === 'list' ? 'Nome da lista' : 'Nome do item', { required: true, maxLength: draft.type === 'list' ? 50 : 60 }),
      ...(draft.type === 'item' ? [field('quantity', 'Quantidade', { maxLength: 24 })] : []),
    ]} initial={draft.item || {}} onCancel={() => setDraft(null)} onSubmit={async value => {
      if (draft.type === 'list') {
        const id = draft.item?.id || randomUUID();
        const row = { id, name: value.name.trim(), items: draft.item?.items || [] };
        await resource.save('market', draft.item ? lists.map(item => item.id === id ? row : item) : [...lists, row]);
        setListId(id);
      } else {
        if (!list) throw new Error('Selecione uma lista.');
        const row = { id: draft.item?.id || randomUUID(), name: value.name.trim(), quantity: value.quantity || '', done: !!draft.item?.done };
        await saveList({ ...list, items: draft.item ? list.items.map(item => item.id === row.id ? row : item) : [...list.items, row] });
      }
      setDraft(null);
    }} /></Card>}
    {!lists.length && <Copy>Nenhuma lista de mercado criada.</Copy>}
    {list && <>
      <Card><Copy strong>{list.name} · {list.items.filter(item => item.done).length}/{list.items.length}</Copy>
        <Row><Button label="Renomear lista" secondary onPress={() => setDraft({ type: 'list', item: list })} />
          <Button label="Excluir lista" secondary onPress={() => confirmRemoval(list.name,
            async () => { await resource.save('market', lists.filter(item => item.id !== list.id)); setListId(''); }, setError)} /></Row></Card>
      {list.items.map(item => <Card key={item.id}><Copy strong>{item.done ? '✓ ' : ''}{item.name}</Copy><Copy>{item.quantity}</Copy>
        <Row><Button label={item.done ? 'Desmarcar' : 'Marcar comprado'} secondary onPress={() =>
          saveList({ ...list, items: list.items.map(row => row.id === item.id ? { ...row, done: !row.done } : row) }).catch(cause => setError(cause.message))} />
          <Button label="Editar" secondary onPress={() => setDraft({ type: 'item', item })} />
          <Button label="Remover" secondary onPress={() => confirmRemoval(item.name,
            () => saveList({ ...list, items: list.items.filter(row => row.id !== item.id) }), setError)} /></Row></Card>)}
    </>}
  </>;
}

export function Chores({ api, open }) {
  const resource = useResource(api, 'chores', 10000);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  if (!resource.data) return <Status resource={resource} />;
  if (!resource.data.linked) return <LinkFirst open={open} />;
  const { members, pairId, tasks } = resource.data;
  const write = body => resource.write({ pairId, ...body });
  const assignees = [option('', 'Sem responsável'), option('both', 'Os dois'), ...members.map(item => option(item.id, item.name))];
  return <>
    <Status resource={resource} />{!!error && <Copy error>{error}</Copy>}
    <Button label="Nova tarefa" onPress={() => setDraft({})} />
    {draft && <Card><Form key={draft.id || 'new'} fields={[field('title', 'Tarefa', { required: true, maxLength: 80 }),
      field('category', 'Categoria', { options: taskCategories }), field('assignee', 'Responsável', { options: assignees }),
      dateField('due', 'Prazo opcional'), field('note', 'Observações', { multiline: true, maxLength: 240 })]}
      initial={{ category: taskCategories[0], assignee: '', due: '', note: '', ...draft }} onCancel={() => setDraft(null)} onSubmit={async value => {
        await write({ ...value, type: 'save', id: draft.id || randomUUID(), version: draft.version || 0 });
        setDraft(null);
      }} /></Card>}
    {!tasks.length && <Copy>Nenhum afazer registrado.</Copy>}
    {tasks.map(item => <Card key={item.id}><Copy strong>{item.completedBy ? '✓ ' : ''}{item.title}</Copy>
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
