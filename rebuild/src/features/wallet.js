import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { randomUUID } from 'expo-crypto';
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, CalendarDays, CreditCard, FileDown, House, Landmark, ReceiptText, Wallet as WalletIcon } from 'lucide-react-native';
import { accountKinds, budgetSummary, categories, dateForMonthDay, householdShares, householdTotals, walletBalances, walletInvoices } from '../../../wallet-data.mjs';
import { parseStatement } from '../../../statement.mjs';
import { HouseSummary, MonthPager, StatementActions, Tabs, WalletSummary } from '../finance-panels';
import { CoupleHero, EmptyCouple, EntryRow, SectionHeading, tones } from '../couple-ui';
import { colors } from '../ui';
import { Button, Card, Copy, Form, Row, Status, Title, amountInput, cents, countField, dateField, displayDate,
  field, isoDate, money, moneyField, option, useResource } from './ui';

const monthToday = () => isoDate().slice(0, 7);
const name = field('name', 'Descrição', { required: true, maxLength: 65 });
const category = field('category', 'Categoria', { options: categories, required: true });
const date = dateField('date', 'Data');
const dueDate = field('dueDate', 'Data de vencimento', { calendar: 'date' });
const dueDay = field('dueDay', 'Dia do vencimento', { calendar: 'monthly', required: true });
const amount = moneyField('amount', 'Valor em reais');
const entryDesign = {
  income: { icon: ArrowUpRight, tone: tones.mint },
  expense: { icon: ArrowDownRight, tone: tones.pink },
  transfer: { icon: ArrowLeftRight, tone: tones.blue },
  bill: { icon: CreditCard, tone: tones.plum },
};

function upload(exported, onError) {
  return async () => {
    try {
      const file = new File(Paths.cache, exported.filename);
      file.create({ overwrite: true });
      file.write(exported.text);
      await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Salvar ou compartilhar extrato' });
    } catch (error) { onError(error.message); }
  };
}

function csv(records, month) {
  const string = value => '"' + (/^[=+@-]/.test(String(value)) ? "'" : '') + String(value).replaceAll('"', '""') + '"';
  const types = { income: 'Receita', expense: 'Despesa', transfer: 'Transferência', bill: 'Pagamento de fatura' };
  const lines = records.map(item => [item.date, types[item.type], item.name, amountInput(item.amount), item.category || ''].map(string).join(';'));
  return { filename: 'stellardo-extrato-' + month + '.csv', text: '\uFEFFData;Tipo;Descrição;Valor;Categoria\r\n' + lines.join('\r\n') };
}

export function Wallet({ api, open }) {
  const resource = useResource(api, 'wallet', 20000);
  const connection = useResource(api, 'finance/status');
  const couple = useResource(api, 'couple');
  const [month, setMonth] = useState(monthToday);
  const [page, setPage] = useState('entries');
  const [editor, setEditor] = useState(null);
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState('');
  const [notes, setNotes] = useState([]);
  const wallet = resource.data;
  if (!wallet) return <Status resource={resource} />;
  const balances = walletBalances(wallet);
  const accounts = wallet.accounts.map(item => option(item.id, item.name));
  const cards = wallet.cards.map(item => option(item.id, item.name));
  const entries = wallet.entries.filter(item => item.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
  const summary = budgetSummary(wallet, month);
  const invoices = walletInvoices(wallet).filter(item => item.month === month);
  const home = couple.data?.household;
  const homeBalance = home ? householdTotals(home.expenses.filter(item => item.month === month),
    home.transfers.filter(item => item.month === month)).outstanding * (couple.data.viewer === 'eduardo' ? 1 : -1) : 0;
  const account = field('account', 'Conta', { options: accounts, required: true });
  const setForm = (title, fields, initial, onSave) => setEditor({ title, fields, initial, onSave });
  function edit(title, type, fields, initial, normalize = value => value) {
    setForm(title, fields, initial, values => resource.write({ ...normalize(values), type }));
  }
  const entry = (label, entryType) => {
    if (!accounts.length || (entryType === 'transfer' && accounts.length < 2)) {
      setMessage(entryType === 'transfer' ? 'Cadastre duas contas para transferir.' : 'Cadastre uma conta antes de lançar.');
      setPage('accounts');
      return;
    }
    edit(label, 'entry', [name, amount, date, ...(entryType === 'expense' ? [dueDate] : []), account, entryType === 'transfer'
      ? field('target', 'Conta de destino', { options: accounts, required: true }) : category],
    { date: isoDate(), account: accounts[0].value, category: entryType === 'income' ? 'Renda' : 'Outros' },
    values => ({ ...values, entryType, amount: cents(values.amount), dueDate: values.dueDate || null }));
  };
  async function selectStatement() {
    setMessage('');
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (asset.size > 2000000 || !/\.(csv|ofx|qfx)$/i.test(asset.name)) throw new Error('Escolha um CSV, OFX ou QFX de até 2 MB.');
      setPreview(parseStatement(await new File(asset.uri).text(), asset.name));
    } catch (error) { setMessage(error.message); }
  }
  async function analyze() {
    setMessage('');
    try { setNotes((await api('finance/analysis', { month })).notes); }
    catch (error) { setMessage(error.message); }
  }
  return <>
    <CoupleHero title="Minha carteira" icon={WalletIcon} tone={tones.plum} subtitle="Organize suas contas, lançamentos e vencimentos." />
    <Status resource={resource} />
    {!!message && <Copy error>{message}</Copy>}
    <MonthPager month={month} onChange={value => { setMonth(value); setNotes([]); }} />
    <WalletSummary balance={[...balances.values()].reduce((total, value) => total + value, 0)}
      income={summary.income} expenses={summary.expenses} />
    <Tabs options={[option('entries', 'Extrato'), option('accounts', 'Contas'), option('cards', 'Cartões'),
      option('budget', 'Orçamento'), option('reminders', 'Vencimentos'), option('files', 'Arquivos')]} value={page}
      onChange={value => { setPage(value); setEditor(null); setMessage(''); }} />
    {editor && <Card><Title small>{editor.title}</Title><Form key={editor.title} fields={editor.fields}
      initial={editor.initial} onCancel={() => setEditor(null)} onSubmit={async values => { await editor.onSave(values); setEditor(null); }} /></Card>}
    {page === 'entries' && <>
      <Card>
        <SectionHeading title="Extrato do mês" icon={ReceiptText} tone={tones.plum} />
        <StatementActions onExpense={() => entry('Nova despesa', 'expense')}
          onIncome={() => entry('Nova receita', 'income')} onTransfer={() => entry('Transferência', 'transfer')} />
        {!entries.length && <Copy>Nenhum lançamento neste mês.</Copy>}
      </Card>
      {couple.data?.partner && <EntryRow title="Despesas do casal" description={homeBalance ?
        (homeBalance > 0 ? 'A receber ' : 'A pagar ') + money(Math.abs(homeBalance)) + ' neste mês' : 'Sem acerto pendente neste mês'}
        icon={House} tone={tones.blue} onPress={() => open('household')} />}
      {entries.map(item => <Card key={item.id}>
        <SectionHeading {...(entryDesign[item.type] ?? entryDesign.expense)} title={item.name}
          description={item.date + ' · ' + (item.category || (item.type === 'transfer' ? 'Transferência' : 'Fatura'))} />
        <Copy strong>{money(item.amount)}</Copy>
        {!!item.dueDate && <Copy>Vencimento {displayDate(item.dueDate)}</Copy>}
        {['expense', 'income'].includes(item.type) && <Row><Button label="Editar categoria" secondary onPress={() =>
          edit('Categoria de ' + item.name, 'category', [category], { category: item.category }, data => ({ id: item.id, ...data }))} />
          {item.type === 'expense' && <Button label={item.dueDate ? 'Editar vencimento' : 'Definir vencimento'} secondary onPress={() =>
            edit('Vencimento de ' + item.name, 'entry-due-date', [{ ...dueDate, defaultMonth: item.date.slice(0, 7) }],
              { dueDate: item.dueDate }, values => ({ id: item.id, dueDate: values.dueDate || null }))} />}
          {couple.data?.partner && <Button label={couple.data.own.includes(item.id) ? 'Remover compartilhamento' : 'Compartilhar com o casal'} secondary
            onPress={async () => { try { await couple.write({ type: 'share', id: item.id, enabled: !couple.data.own.includes(item.id) }); }
            catch (error) { setMessage(error.message); } }} />}</Row>}
      </Card>)}
    </>}
    {page === 'accounts' && <>
      <SectionHeading title="Minhas contas" icon={Landmark} tone={tones.mint} />
      <Button label="Adicionar conta" onPress={() => edit('Nova conta', 'account', [name,
        field('kind', 'Tipo de conta', { options: accountKinds }), moneyField('initial', 'Saldo inicial')], { initial: '0', kind: accountKinds[0] },
      values => ({ ...values, initial: cents(values.initial) }))} />
      {!accounts.length && <Copy>Adicione uma conta para registrar lançamentos.</Copy>}
      {wallet.accounts.map(item => <Card key={item.id}><SectionHeading title={item.name} description={item.kind} icon={Landmark} tone={tones.mint} />
        <Copy strong>{money(balances.get(item.id))}</Copy></Card>)}
    </>}
    {page === 'cards' && <>
      <SectionHeading title="Cartões e faturas" icon={CreditCard} tone={tones.plum} />
      <Row><Button label="Adicionar cartão" onPress={() => edit('Novo cartão', 'card', [name, moneyField('limit', 'Limite'), countField('dueDay', 'Dia do vencimento')],
        {}, values => ({ ...values, limit: cents(values.limit), dueDay: Number(values.dueDay) }))} />
        <Button label="Registrar compra" secondary disabled={!cards.length} onPress={() => edit('Compra no cartão', 'purchase',
          [name, amount, field('card', 'Cartão', { options: cards, required: true }), countField('installments', 'Parcelas')],
          { card: cards[0].value, installments: '1' }, values => ({ ...values, month, amount: cents(values.amount), installments: Number(values.installments) }))} /></Row>
      {wallet.cards.map(item => <Card key={item.id}><SectionHeading title={item.name} description={'Vence dia ' + item.dueDay}
        icon={CreditCard} tone={tones.plum} /><Copy>Limite {money(item.limit)}</Copy></Card>)}
      {invoices.map(item => <Card key={item.key}><Copy strong>{wallet.cards.find(card => card.id === item.card)?.name} · Fatura {money(item.amount)}</Copy>
        <Copy>Vencimento {item.date} · Restante {money(item.remaining)}</Copy>
        {item.details.map((part, index) => <Copy key={index}>{part.name} · {money(part.amount)} · {part.part}/{part.count}</Copy>)}
        {item.remaining > 0 && <Button label="Pagar fatura" secondary disabled={!accounts.length} onPress={() =>
          edit('Pagar fatura', 'pay', [account, date], { account: accounts[0].value, date: isoDate() }, values => ({ ...values, invoice: item.key }))} />}
      </Card>)}
    </>}
    {page === 'budget' && <>
      <SectionHeading title="Orçamento do mês" icon={WalletIcon} tone={tones.mint} />
      <Row><Button label="Definir limite" onPress={() => edit('Limite de orçamento', 'budget', [category, moneyField('limit', 'Limite')],
        { category: 'Outros' }, values => ({ ...values, month, limit: cents(values.limit) }))} />
        <Button label="Análise por IA" secondary disabled={!connection.data?.ai} onPress={analyze} /></Row>
      {notes.map(note => <Copy key={note}>{note}</Copy>)}
      {summary.categories.map(item => <Card key={item.category}><Copy strong>{item.category}</Copy>
        <Copy>Gasto {money(item.spent)} · {item.limit ? 'Limite ' + money(item.limit) : 'Sem limite definido'}</Copy></Card>)}
    </>}
    {page === 'reminders' && <>
      <SectionHeading title="Vencimentos" icon={CalendarDays} tone={tones.gold} />
      <Button label="Adicionar vencimento" onPress={() => edit('Novo vencimento', 'reminder', [name, amount, { ...dueDate, name: 'date', required: true }],
        { date: isoDate() }, values => ({ ...values, amount: cents(values.amount) }))} />
      {wallet.reminders.map(item => <Card key={item.id}><Copy strong>{item.name} · {money(item.amount)}</Copy><Copy>{item.date}</Copy>
        <Button label={item.completed ? 'Reabrir' : 'Marcar como pago'} secondary onPress={() =>
          resource.write({ type: 'reminder-status', id: item.id, completed: !item.completed }).catch(error => setMessage(error.message))} />
      </Card>)}
    </>}
    {page === 'files' && <Card><SectionHeading title="Importar e exportar" icon={FileDown} tone={tones.blue} /><Copy>{connection.data?.bank ? 'Conexão bancária disponível no servidor.' : 'Open Finance indisponível. Você pode importar um extrato.'}</Copy>
      <Row><Button label="Selecionar CSV, OFX ou QFX" onPress={selectStatement} disabled={!accounts.length} />
        <Button label="Compartilhar CSV do mês" secondary onPress={upload(csv(entries, month), setMessage)} disabled={!entries.length} /></Row>
      {preview && <><Copy strong>{preview.rows.length} lançamentos · {preview.invalid} linhas ignoradas</Copy>
        {preview.rows.slice(0, 5).map(item => <Copy key={item.reference}>{item.date} · {item.name} · {money(item.amount)}</Copy>)}
        <Form fields={[account]} initial={{ account: accounts[0]?.value }} label="Confirmar importação" onCancel={() => setPreview(null)}
          onSubmit={async data => { await resource.write({ type: 'import', source: 'file', rows: preview.rows, ...data }); setPreview(null); }} /></>}
    </Card>}
  </>;
}

const splitOptions = [option('individual', 'Individual'), option('equal', '50/50'), option('custom', 'Personalizada')];
const splitMode = share => share === 50 ? 'equal' : share === 0 || share === 100 ? 'individual' : 'custom';

function expenseShare(values) {
  if (values.split === 'equal') return 50;
  if (values.split === 'individual') return values.responsible === 'eduardo' ? 100 : 0;
  const percent = String(values.share ?? '').trim();
  if (!/^\d{1,3}$/.test(percent) || Number(percent) > 100) throw new Error('Informe um percentual inteiro de 0 a 100.');
  return Number(percent);
}

function SplitDetails({ value, names }) {
  let share;
  try { share = expenseShare(value); } catch { return null; }
  let shares;
  try {
    const amount = cents(value.amount);
    if (amount > 0 && Number.isSafeInteger(amount)) shares = householdShares(amount, share);
  } catch { /* A divisão continua visível enquanto o valor está sendo preenchido. */ }
  return <Card>{names.map((name, index) => <Copy key={index} strong>
    {name + ' · ' + (index ? 100 - share : share) + '%' + (shares ? ' · ' + money(shares[index]) : '')}
  </Copy>)}</Card>;
}

function describeShare(share, names) {
  if (share === 0 || share === 100) return names[share === 100 ? 0 : 1] + ' assume 100%';
  return names[0] + ' ' + share + '% · ' + names[1] + ' ' + (100 - share) + '%';
}

function HouseholdSheet({ children, onClose }) {
  const { bottom } = useSafeAreaInsets();
  return <Modal transparent animationType="slide" onRequestClose={onClose}>
    <View style={houseStyles.backdrop}><View style={[houseStyles.sheet, { paddingBottom: Math.max(bottom, 14) }]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={houseStyles.fields}>
        {children}
      </ScrollView>
    </View></View>
  </Modal>;
}

const houseStyles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#241B3280' },
  sheet: { maxHeight: '91%', backgroundColor: colors.panel, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  fields: { padding: 17, gap: 12 },
});

export function Household({ api, open }) {
  const resource = useResource(api, 'couple', 10000);
  const [month, setMonth] = useState(monthToday);
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState('');
  if (!resource.data) return <Status resource={resource} />;
  const { household, partner, names, viewer, pairId } = resource.data;
  const banner = <CoupleHero title="Contas do lar" subtitle={partner ?
    names.join(' e ') + ' · Despesas, divisão e repasses' : 'Organizem despesas, divisão e repasses da casa.'}
    icon={House} tone={tones.blue} />;
  if (!partner) return <>{banner}
    <Card><Title small>Contas da casa</Title><Copy>Vincule as contas para registrar as despesas da casa.</Copy>
      <Button label="Abrir Compartilhados" onPress={() => open('shared')} /></Card></>;
  const expenses = household.expenses.filter(item => item.month === month);
  const transfers = household.transfers.filter(item => item.month === month);
  const payers = [option('eduardo', names[0]), option('stella', names[1])];
  const totals = householdTotals(expenses, transfers);
  const { outstanding } = totals;
  const act = body => resource.write({ pairId, month, ...body });
  function edit(type, item = null) { setEditor({ type, item, requestId: randomUUID() }); setError(''); }
  const fixed = editor?.type === 'fixed';
  const settlement = editor?.type === 'settlement';
  const selected = editor?.item;
  const fields = values => [field('description', 'Descrição', { required: true, maxLength: 60 }), amount,
    fixed ? dueDay : { ...dueDate, defaultMonth: month },
    field('payer', fixed ? 'Quem costuma pagar' : 'Quem pagou', { options: payers, required: true }),
    field('split', fixed ? 'Divisão padrão' : 'Como dividir', { options: splitOptions, required: true }),
    ...(values.split === 'individual' ? [field('responsible', 'Quem assume a despesa', { options: payers, required: true })] : []),
    ...(values.split === 'custom' ? [countField('share', 'Percentual de ' + names[0])] : [])];
  function registerFixed(item) {
    edit('expense', { description: item.description, amount: item.amount, payer: item.payer, share: item.share,
      fixedId: item.id, dueDate: dateForMonthDay(month, item.dueDay) });
  }
  return <>
    {banner}
    <Status resource={resource} />
    {!!error && <Copy error>{error}</Copy>}
    <MonthPager month={month} onChange={value => { setMonth(value); setEditor(null); }} />
    <HouseSummary names={names} {...totals} onPay={() => edit('settlement')} />
    <Card><SectionHeading icon={ReceiptText} tone={tones.blue} title="Registrar despesas"
      description="Lancem a conta do mês ou cadastrem uma despesa recorrente." />
      <Row><Button label="Nova despesa" onPress={() => edit('expense')} />
        <Button label="Nova despesa fixa" secondary onPress={() => edit('fixed')} /></Row>
      {!expenses.length && <Copy>Nenhuma despesa registrada neste mês.</Copy>}
    </Card>
    {editor && <HouseholdSheet onClose={() => setEditor(null)}><SectionHeading title={settlement ? 'Registrar acerto' : fixed ? 'Despesa fixa' : 'Despesa do casal'}
      icon={settlement ? ArrowLeftRight : ReceiptText} tone={tones.plum} />
      <Form key={editor.requestId} fields={settlement ? [amount,
      field('payer', 'Quem repassou', { options: payers, required: true })] : fields}
      initial={selected ? { ...selected, amount: amountInput(selected.amount), share: String(selected.share), split: splitMode(selected.share),
        responsible: selected.share === 0 ? 'stella' : 'eduardo',
        dueDay: selected.dueDay ? String(selected.dueDay) : '' } : {
        payer: settlement ? outstanding > 0 ? 'stella' : 'eduardo' : viewer, share: '50', split: 'equal', responsible: viewer,
        amount: settlement ? amountInput(Math.abs(outstanding)) : '',
      }} renderDetails={settlement ? undefined : values => <SplitDetails value={values} names={names} />}
      onCancel={() => setEditor(null)} onSubmit={async values => {
        await act({ type: editor.type, id: selected?.id, version: selected?.version, fixedId: selected?.fixedId, requestId: editor.requestId,
          amount: cents(values.amount), payer: values.payer, description: values.description,
          ...(settlement ? {} : { share: expenseShare(values) }),
          ...(fixed ? { dueDay: Number(values.dueDay) } : !settlement ? { dueDate: values.dueDate || null } : {}) });
        setEditor(null);
      }} /></HouseholdSheet>}
    <SectionHeading title="Despesas fixas" icon={CalendarDays} tone={tones.blue} />
    {!household.fixed?.length && <EmptyCouple icon={ReceiptText} tone={tones.blue} title="Nenhuma despesa fixa"
      description="Adicione aluguel, internet e outras contas que vencem todo mês." />}
    {(household.fixed ?? []).map(item => <Card key={item.id}><Copy strong>{item.description} · {money(item.amount)}</Copy>
      <Copy>Dia {item.dueDay} · {item.active ? 'Ativa' : 'Pausada'}</Copy>
      <Copy>Divisão padrão · {describeShare(item.share, names)}</Copy><Row>
        <Button label="Editar" secondary onPress={() => edit('fixed', item)} />
        <Button label={item.active ? 'Pausar' : 'Reativar'} secondary onPress={() => act({ type: 'fixed-status', id: item.id,
          active: !item.active, version: item.version }).catch(cause => setError(cause.message))} />
        <Button label="Registrar no mês" disabled={!item.active || expenses.some(row => row.fixedId === item.id)} onPress={() => registerFixed(item)} />
      </Row></Card>)}
    {expenses.length > 0 && <Title small>Lançamentos do casal</Title>}
    {expenses.map(item => <Card key={item.id}><Copy strong>{item.description} · {money(item.amount)}</Copy>
      <Copy>Pago por {payers.find(person => person.value === item.payer)?.label}</Copy>
      {!!item.dueDate && <Copy>Vencimento {displayDate(item.dueDate)}</Copy>}
      <Copy>{describeShare(item.share, names)}</Copy>
      <Button label="Editar despesa" secondary onPress={() => edit('expense', item)} /></Card>)}
    {transfers.length > 0 && <SectionHeading title="Histórico de acertos" icon={ArrowLeftRight} tone={tones.blue} />}
    {transfers.map((item, index) => <Card key={item.id ?? index}><Copy strong>{money(item.amount)}</Copy>
      <Copy>{item.payer === 'eduardo' ? names[0] + ' repassou a ' + names[1] : names[1] + ' repassou a ' + names[0]}</Copy></Card>)}
  </>;
}
