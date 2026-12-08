import { budgetSummary, categories } from './wallet-data.mjs';
import { parseStatement } from './statement.mjs';

export function walletTools(ctx) {
  const { get, element, button, request, brl, dayLabel } = ctx;
  const statement = get('statement-dialog');
  const statementForm = get('statement-form');
  const bankDialog = get('bank-statement-dialog');
  const bankForm = get('bank-statement-form');
  const insights = get('insights-dialog');
  const pairForm = get('redeem-invite');
  const pairFeedback = get('invite-feedback');
  const bankDisconnect = get('bank-disconnect-dialog');
  let pair = null;
  let pairCode = '';
  let pairBusy = false;
  let pairVersion = 0;
  let householdSignature = '';
  let settings = null;
  let statementRows = [];
  let invalidRows = 0;
  let statementSource = 'file';
  let statementVersion = 0;
  let importBusy = false;
  let bankSelection;
  let disconnectSelection;
  let closeConnect;

  function identity() { return ctx.user()?.id; }
  const errorMessage = error => error.message || 'Não foi possível concluir a operação.';

  function renderCouple() {
    const signedIn = Boolean(ctx.user());
    const linked = Boolean(pair?.partner);
    get('couple-login').hidden = signedIn;
    get('couple-controls').hidden = !signedIn;
    get('shared-ledger').hidden = !linked;
    get('expense-shortcuts-caption').textContent = linked
      ? 'Use a Carteira para despesas pessoais ou a aba Casal para dividir os gastos da casa.'
      : 'Para registrar despesas da casa ou despesas fixas, vinculem as contas abaixo.';
    get('redeem-card').hidden = linked;
    get('couple-controls').classList.toggle('is-linked', linked);
    get('invite-title').textContent = linked ? 'Vínculo do casal' : 'Convidar para vincular';
    get('invite-caption').textContent = linked ? 'As duas contas podem registrar despesas e repasses da casa.' : 'O código vence em 24 horas e pode ser aceito uma vez.';
    get('make-invite').hidden = linked;
    get('unlink-couple').hidden = !linked;
    get('open-linked-household').hidden = !linked;
    get('invite-result').hidden = !pairCode || linked;
    get('invite-code').value = pairCode;
    get('pair-state').textContent = pair?.partner ? 'Conta vinculada a ' + pair.partner.name : pair?.inviteExpires
      ? 'Há um convite ativo. Você pode gerar outro código se precisar.' : 'Contas ainda sem vínculo.';
    const list = get('received-entries');
    const entries = (pair?.shared ?? []).toSorted((a, b) => b.date.localeCompare(a.date));
    list.replaceChildren(...(entries.length ? entries.map(entry => ctx.row(
      entry.type === 'income' ? '↑' : '↓', entry.type === 'income' ? 'positive' : 'negative',
      entry.name, [entry.owner, dayLabel(entry.date), entry.category].filter(Boolean).join(' · '), brl(entry.amount)
    )) : [element('p', 'Nenhum lançamento compartilhado ainda.', 'wallet-empty muted')]));
    const detail = pair?.partner && { pairId: pair.pairId, household: pair.household, names: pair.names, viewer: pair.viewer };
    const signature = detail ? JSON.stringify(detail) : '';
    if (signature !== householdSignature) {
      householdSignature = signature;
      const save = async body => {
        if (!await actPair({ ...body, pairId: detail?.pairId }, 'Despesa do casal atualizada.')) throw new Error(pairFeedback.textContent || 'Não foi possível salvar a despesa.');
      };
      window.dispatchEvent(new CustomEvent('stellardo-household', { detail: detail ? { ...detail, save } : null }));
    }
  }

  async function refreshPair() {
    const id = identity();
    if (!id || pairBusy) return;
    const version = pairVersion;
    try {
      const result = await request('couple');
      if (id !== identity() || pairBusy || version !== pairVersion) return;
      pair = result;
      if (pair.partner || !pair.inviteExpires) pairCode = '';
      renderCouple();
    } catch (error) {
      if (id === identity() && [401, 409].includes(error.status)) {
        pair = null;
        pairCode = '';
        renderCouple();
        ctx.resession();
      }
      if (location.hash === '#compartilhados' && id === identity()) pairFeedback.textContent = errorMessage(error);
    }
  }

  async function actPair(body, success) {
    if (pairBusy || !identity()) return false;
    pairVersion++;
    pairBusy = true;
    const id = identity();
    pairFeedback.textContent = '';
    try {
      const result = await request('couple', body);
      if (identity() !== id) return false;
      pair = result;
      pairCode = result.code ? result.code.slice(0, 4) + '-' + result.code.slice(4) : '';
      pairFeedback.textContent = success;
      renderCouple();
      return true;
    } catch (error) {
      if (identity() === id) {
        pairFeedback.textContent = errorMessage(error);
        if (body.type === 'share') get('wallet-feedback').textContent = errorMessage(error);
      }
      return false;
    } finally {
      pairBusy = false;
    }
  }

  function shareControl(entry) {
    if (!pair?.partner || !ctx.user()) return null;
    const shared = pair.own.includes(entry.id);
    const control = button(shared ? 'Retirar acesso deste lançamento' : 'Compartilhar este lançamento', async () => {
      const enabled = !pair?.own.includes(entry.id);
      control.disabled = true;
      if (await actPair({ type: 'share', id: entry.id, enabled }, enabled ? 'Lançamento compartilhado.' : 'Acesso retirado.')) {
        control.textContent = enabled ? 'Retirar acesso deste lançamento' : 'Compartilhar este lançamento';
        get('wallet-feedback').textContent = enabled ? 'Compartilhado com ' + pair.partner.name + '.' : 'Lançamento privado.';
      }
      control.disabled = false;
    }, 'text-button');
    return control;
  }

  get('make-invite').addEventListener('click', () => actPair({ type: 'invite' }, 'Convite criado. Envie o código à outra pessoa.'));
  get('copy-invite').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(pairCode);
      pairFeedback.textContent = 'Código copiado.';
    } catch {
      pairFeedback.textContent = 'Selecione e copie o código exibido.';
    }
  });
  pairForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (await actPair({ type: 'accept', code: pairForm.elements.code.value }, 'Contas vinculadas.')) pairForm.reset();
  });
  get('unlink-couple').addEventListener('click', () => get('couple-unlink-dialog').showModal());
  get('confirm-unlink').addEventListener('click', async () => {
    if (await actPair({ type: 'unlink' }, 'Contas desvinculadas.')) get('couple-unlink-dialog').close();
  });

  function renderBudget() {
    const summary = budgetSummary(ctx.wallet(), ctx.month());
    const active = summary.categories.filter(item => item.limit > 0);
    const over = active.filter(item => item.spent > item.limit).length;
    const highlight = over ? (over === 1 ? 'Uma categoria passou do limite.' : over + ' categorias passaram do limite.')
      : active.length ? 'As categorias com limite estão dentro do orçamento.' : 'Defina limites mensais para acompanhar os gastos.';
    const overview = element('p', highlight, 'budget-overview');
    return [overview, ...summary.categories.map(item => {
      const usage = item.limit ? Math.round(item.spent * 100 / item.limit) : 0;
      const exceeded = item.spent > item.limit;
      const line = element('article', undefined, 'budget-row');
      const info = element('div', undefined, 'budget-info');
      info.append(element('strong', item.category), element('span', brl(item.spent) + (item.limit ? ' de ' + brl(item.limit) : ' · sem limite'), 'muted'));
      if (item.limit) {
        const meter = element('progress', undefined, exceeded ? 'budget-exceeded' : '');
        meter.max = 100;
        meter.value = Math.min(100, usage);
        meter.setAttribute('aria-label', item.category + ' · ' + usage + '% do limite usado');
        info.append(meter);
        if (item.spent * 5 >= item.limit * 4) info.append(element('small', exceeded ? 'Limite ultrapassado · ' + usage + '%' : usage + '% do limite usado'));
      }
      const action = button(item.limit ? 'Editar limite' : 'Definir limite', () => ctx.openBudget(item), 'text-button');
      action.setAttribute('aria-label', action.textContent + ' · ' + item.category);
      line.append(info, action);
      return line;
    })];
  }

  function renderReview() {
    const account = statementForm.elements.account.value;
    const saved = new Set(ctx.wallet()?.entries.filter(item => item.account === account).map(item => item.importKey));
    const lines = statementRows.map(row => {
      const exists = saved.has(statementSource + ':' + row.reference);
      row.exists = exists;
      const item = element('div', undefined, 'statement-row');
      const label = element('label', undefined, 'statement-select');
      const check = element('input');
      check.type = 'checkbox';
      check.disabled = exists;
      check.checked = row.selected && !exists;
      check.setAttribute('aria-label', 'Importar ' + row.name + ', ' + brl(row.amount));
      check.addEventListener('change', () => {
        row.selected = check.checked;
        reviewCount();
      });
      const detail = element('span');
      detail.append(element('strong', row.name), element('small', dayLabel(row.date) + ' · ' + (row.type === 'income' ? '+' : '−') + brl(row.amount) + (exists ? ' · já importado' : '')));
      label.append(check, detail);
      const categoryLabel = element('label', 'Categoria');
      const category = element('select');
      category.setAttribute('aria-label', 'Categoria de ' + row.name);
      category.append(...categories.map(value => new Option(value, value, false, value === row.category)));
      category.disabled = exists;
      category.addEventListener('change', () => { row.category = category.value; });
      categoryLabel.append(category);
      item.append(label, categoryLabel);
      return item;
    });
    get('statement-review').replaceChildren(...lines);
    reviewCount();
  }

  function reviewCount() {
    const selected = statementRows.filter(item => item.selected && !item.exists).length;
    const repeats = statementRows.filter(item => item.exists).length;
    get('confirm-statement').disabled = selected === 0 || importBusy;
    get('statement-feedback').textContent = statementRows.length || invalidRows
      ? selected + ' selecionado(s)' + (repeats ? ' · ' + repeats + ' já importado(s)' : '') + (invalidRows ? ' · ' + invalidRows + ' ignorado(s)' : '') : '';
  }

  function openImport(data, source = 'file') {
    statementVersion++;
    statementSource = source;
    statementForm.reset();
    statementForm.elements.account.replaceChildren(...ctx.wallet().accounts.map(account => new Option(account.name, account.id)));
    get('statement-file-label').hidden = source !== 'file';
    get('statement-title').textContent = source === 'bank' ? 'Revisar extrato bancário' : 'Importar extrato';
    get('statement-caption').textContent = source === 'bank' ? 'Confira categorias e selecione o que deseja salvar na conta de destino.'
      : 'Abra um CSV, OFX ou QFX para conferir as categorias antes de salvar.';
    statementRows = (data?.rows ?? []).map(row => ({ ...row, selected: true }));
    invalidRows = data?.invalid ?? 0;
    renderReview();
    if (!statementRows.length && source === 'bank') get('statement-feedback').textContent = 'Não há lançamentos compatíveis neste período.';
    if (!statement.open) statement.showModal();
  }

  statementForm.elements.file.addEventListener('change', async () => {
    const version = ++statementVersion;
    const file = statementForm.elements.file.files[0];
    statementRows = [];
    invalidRows = 0;
    renderReview();
    if (!file) return;
    try {
      if (file.size > 2_000_000 || !/\.(csv|ofx|qfx)$/i.test(file.name)) throw new Error('Escolha um CSV, OFX ou QFX de até 2 MB.');
      const bytes = await file.arrayBuffer();
      let contents;
      try { contents = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch { contents = new TextDecoder('windows-1252').decode(bytes); }
      if (version !== statementVersion || !statement.open) return;
      const parsed = parseStatement(contents, file.name);
      statementRows = parsed.rows.map(row => ({ ...row, selected: true }));
      invalidRows = parsed.invalid;
      renderReview();
    } catch (error) {
      if (version === statementVersion && statement.open) get('statement-feedback').textContent = errorMessage(error);
    }
  });
  statementForm.elements.account.addEventListener('change', renderReview);
  statement.addEventListener('close', () => { statementVersion++; });
  statementForm.addEventListener('submit', async event => {
    event.preventDefault();
    const rows = statementRows.filter(item => item.selected && !item.exists)
      .map(({ name, date, amount, type, category, reference }) => ({ name, date, amount, type, category, reference }));
    if (!rows.length || importBusy) return;
    importBusy = true;
    get('confirm-statement').disabled = true;
    try {
      await ctx.save({ type: 'import', source: statementSource, account: statementForm.elements.account.value, rows });
      statement.close();
      get('wallet-status').textContent = 'Extrato importado.';
    } catch (error) {
      get('statement-feedback').textContent = errorMessage(error);
    } finally {
      importBusy = false;
      if (statement.open) get('confirm-statement').disabled = !statementRows.some(item => item.selected && !item.exists);
    }
  });

  async function refreshSettings(redraw = false) {
    const id = identity();
    if (!id) return;
    try {
      const result = await request('finance/status');
      if (id !== identity()) return;
      settings = result;
      if (redraw && ctx.tab() === 'bank') ctx.redraw();
    } catch { /* In-app imports and budget still work independently. */ }
  }

  function openInsights() {
    get('insights-notes').replaceChildren();
    get('run-insights').disabled = !settings?.ai || !ctx.user();
    get('insights-feedback').textContent = settings?.ai && ctx.user() ? '' : 'A análise por IA precisa ser ativada no servidor.';
    insights.showModal();
    if (ctx.user() && !settings) refreshSettings().then(() => {
      if (insights.open && settings?.ai) {
        get('run-insights').disabled = false;
        get('insights-feedback').textContent = '';
      }
    });
  }

  get('run-insights').addEventListener('click', async () => {
    const control = get('run-insights');
    const id = identity();
    control.disabled = true;
    get('insights-feedback').textContent = 'Gerando análise dos totais…';
    get('insights-notes').replaceChildren();
    try {
      const result = await request('finance/analysis', { month: ctx.month(), agreed: true });
      if (!insights.open || id !== identity()) return;
      get('insights-notes').replaceChildren(...result.notes.map(note => element('li', note)));
      get('insights-feedback').textContent = 'Análise gerada.';
    } catch (error) {
      if (insights.open && id === identity()) get('insights-feedback').textContent = errorMessage(error);
    } finally {
      if (id === identity()) control.disabled = false;
    }
  });

  function openConnect() {
    if (!settings?.bank || !identity()) return;
    if (closeConnect) closeConnect();
    const id = identity();
    const origin = settings.connectOrigin;
    const url = new URL('/bank-connect.html', origin);
    url.hash = new URLSearchParams({ from: location.origin });
    const popup = window.open(url, 'stellardo-open-finance', 'popup,width=620,height=760');
    const status = get('wallet-status');
    if (!popup) { status.textContent = 'Permita a abertura da janela de autorização e tente novamente.'; return; }
    status.textContent = 'Aguardando a autorização na outra janela…';
    let attaching = false;
    let ready = false;
    function end() {
      window.removeEventListener('message', receive);
      clearInterval(timer);
      closeConnect = undefined;
      if (!popup.closed) popup.close();
    }
    async function receive(event) {
      if (event.origin !== origin || event.source !== popup || identity() !== id) return;
      const type = event.data?.type;
      try {
        if (type === 'stellardo-bank-ready' && !ready) {
          ready = true;
          const access = await request('finance/connect', {});
          if (identity() !== id || popup.closed) return;
          popup.postMessage({ type: 'stellardo-connect', ...access }, origin);
        } else if (type === 'stellardo-bank-success' && !attaching) {
          attaching = true;
          const result = await request('finance/attach', { id: event.data.id });
          if (identity() !== id) return;
          settings = { ...settings, connections: result.connections };
          ctx.redraw();
          status.textContent = 'Conexão salva. Você pode buscar um extrato.';
          end();
        } else if (type === 'stellardo-bank-error') {
          status.textContent = 'A autorização da instituição não foi concluída.';
          end();
        } else if (type === 'stellardo-bank-close' && !attaching) {
          status.textContent = 'Janela de autorização fechada.';
          end();
        }
      } catch (error) {
        if (identity() === id) status.textContent = errorMessage(error);
        end();
      }
    }
    const timer = setInterval(() => {
      if (!popup.closed || attaching) return;
      status.textContent = 'Janela de autorização fechada.';
      end();
    }, 800);
    closeConnect = end;
    window.addEventListener('message', receive);
  }

  async function openBankStatement(connection) {
    if (!ctx.wallet().accounts.length) { ctx.openAccount(); return; }
    const id = identity();
    const status = get('wallet-status');
    status.textContent = 'Carregando contas bancárias…';
    try {
      const result = await request('finance/accounts', { id: connection.id });
      if (id !== identity() || ctx.tab() !== 'bank') return;
      if (!result.accounts.length) { status.textContent = 'O banco ainda não disponibilizou contas em reais para esta conexão.'; return; }
      bankSelection = connection.id;
      bankForm.elements.account.replaceChildren(...result.accounts.map(account => new Option(account.name, account.id)));
      const month = ctx.month();
      const [year, number] = month.split('-').map(Number);
      bankForm.elements.start.value = month + '-01';
      bankForm.elements.end.value = month + '-' + new Date(Date.UTC(year, number, 0)).getUTCDate();
      get('bank-statement-feedback').textContent = '';
      status.textContent = '';
      if (!bankDialog.open) bankDialog.showModal();
    } catch (error) {
      if (id === identity()) status.textContent = errorMessage(error);
    }
  }

  bankForm.addEventListener('submit', async event => {
    event.preventDefault();
    const control = bankForm.querySelector('[type=submit]');
    if (control.disabled) return;
    const id = identity();
    control.disabled = true;
    get('bank-statement-feedback').textContent = 'Buscando lançamentos…';
    try {
      const result = await request('finance/transactions', { id: bankSelection, ...Object.fromEntries(new FormData(bankForm)) });
      if (id !== identity() || !bankDialog.open) return;
      bankDialog.close();
      openImport(result, 'bank');
    } catch (error) {
      if (id === identity() && bankDialog.open) get('bank-statement-feedback').textContent = errorMessage(error);
    } finally { control.disabled = false; }
  });

  get('confirm-bank-disconnect').addEventListener('click', async event => {
    const control = event.currentTarget;
    control.disabled = true;
    const id = identity();
    try {
      const result = await request('finance/disconnect', { id: disconnectSelection });
      if (id !== identity()) return;
      settings = { ...settings, connections: result.connections };
      bankDisconnect.close();
      ctx.redraw();
      get('wallet-status').textContent = 'Acesso bancário revogado.';
    } catch (error) {
      if (id === identity()) get('bank-disconnect-feedback').textContent = errorMessage(error);
    } finally { control.disabled = false; }
  });

  function renderBank() {
    const info = element('div', undefined, 'bank-card');
    info.append(element('h3', 'Conexões bancárias'));
    if (!identity() || !settings?.bank) {
      info.append(element('p', 'A conexão com instituições depende da configuração da Pluggy no servidor. Você já pode importar um arquivo pelo Extrato.', 'muted'));
    } else {
      info.append(element('p', settings.sandbox ? 'Ambiente de teste da Pluggy · dados fictícios.' : 'Autorize a instituição e revise o extrato antes de importar.', 'muted'),
        button('Conectar instituição', openConnect));
    }
    return [info, ...(settings?.connections ?? []).map(connection => {
      const row = element('div', undefined, 'bank-card');
      const controls = element('div', undefined, 'wallet-actions');
      controls.append(button('Buscar extrato', () => openBankStatement(connection)), button('Revogar acesso', () => {
        disconnectSelection = connection.id;
        get('bank-disconnect-feedback').textContent = '';
        bankDisconnect.showModal();
      }, 'text-button'));
      row.append(element('h3', connection.name), controls);
      return row;
    })];
  }

  function reset() {
    pairVersion++;
    pair = null;
    pairCode = '';
    settings = null;
    statementRows = [];
    statementVersion++;
    if (closeConnect) closeConnect();
    for (const dialog of [statement, bankDialog, bankDisconnect, insights, get('couple-unlink-dialog')]) if (dialog.open) dialog.close();
    get('received-entries').replaceChildren();
    pairFeedback.textContent = '';
    renderCouple();
    refreshPair();
    refreshSettings(true);
  }

  window.addEventListener('hashchange', () => {
    if (['#compartilhados', '#casal', '#despesas-da-casa', '#despesas-fixas', '#inicio', '#metas', '#cuidado'].includes(location.hash)) refreshPair();
  });
  setInterval(() => {
    if (!document.hidden && ['#compartilhados', '#casal', '#despesas-da-casa', '#despesas-fixas', '#inicio', '#metas', '#cuidado'].includes(location.hash)) refreshPair();
  }, 4000);
  return { renderCouple, reset, refreshSettings, shareControl, renderBudget, openImport, openInsights, renderBank };
}
