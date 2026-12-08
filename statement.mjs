import { categories, suggestedCategory } from './wallet-data.mjs';

const simplify = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const error = message => new Error(message);

function csvRows(contents, delimiter) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < contents.length; index++) {
    const char = contents[index];
    if (char === '"') {
      if (quoted && contents[index + 1] === '"') {
        field += '"';
        index++;
      } else if (quoted || !field.trim()) quoted = !quoted;
      else field += char;
    } else if (!quoted && (char === delimiter || char === '\n' || char === '\r')) {
      row.push(field.trim());
      field = '';
      if (char !== delimiter) {
        if (char === '\r' && contents[index + 1] === '\n') index++;
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else {
      field += char;
    }
  }
  if (quoted) throw error('O CSV contém aspas sem fechamento.');
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function dateFrom(text) {
  const value = String(text ?? '').trim();
  const iso = /^(20\d\d)[-/]?(\d\d)[-/]?(\d\d)/.exec(value);
  const brazil = /^(\d{1,2})[/-](\d{1,2})[/-](20\d\d)$/.exec(value);
  const date = iso ? [iso[1], iso[2], iso[3]].join('-') : brazil
    ? [brazil[3], brazil[2].padStart(2, '0'), brazil[1].padStart(2, '0')].join('-') : '';
  return date && new Date(date + 'T00:00:00Z').toJSON()?.slice(0, 10) === date ? date : '';
}

function centsFrom(text) {
  let value = String(text ?? '').replace(/R\$|\s/g, '');
  if (value.startsWith('(') && value.endsWith(')')) value = '-' + value.slice(1, -1);
  const negative = value.startsWith('-');
  value = value.replace(/^[+-]/, '');
  const brazil = /^(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(value);
  const us = /^(?:\d+|\d{1,3}(?:,\d{3})+)\.\d{1,2}$/.test(value);
  if (brazil) value = value.replaceAll('.', '').replace(',', '.');
  else if (us) value = value.replaceAll(',', '');
  else if (!/^\d+$/.test(value)) return 0;
  const [whole, decimal = ''] = value.split('.');
  const amount = Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
  return Number.isSafeInteger(amount) && amount <= 99_999_999 ? (negative ? -amount : amount) : 0;
}

function parseCsv(contents) {
  let detected;
  for (const delimiter of [';', ',', '\t']) {
    let rows;
    try { rows = csvRows(contents, delimiter); } catch { continue; }
    if (!rows.length) continue;
    const header = rows[0].map(simplify);
    const index = names => header.findIndex(value => names.includes(value));
    const keys = {
      date: index(['data', 'date', 'data lancamento', 'data do lancamento']),
      name: index(['descricao', 'historico', 'description', 'titulo', 'title', 'movimentacao', 'nome']),
      amount: index(['valor', 'valor (r$)', 'amount', 'valor (brl)']),
      type: index(['tipo', 'type', 'natureza']),
      category: index(['categoria', 'category']),
      id: index(['identificador', 'id', 'fitid', 'transaction id']),
      currency: index(['moeda', 'currency'])
    };
    if ([keys.date, keys.name, keys.amount].every(value => value >= 0)) {
      detected = rows.slice(1).map(row => Object.fromEntries(Object.entries(keys).map(([field, at]) => [field, row[at] ?? ''])));
      break;
    }
  }
  if (!detected) throw error('O CSV precisa ter as colunas Data, Descrição ou Histórico, e Valor.');
  return detected;
}

function parseOfx(contents) {
  const field = (block, name) => new RegExp('<' + name + '\\s*>\\s*([^<\\r\\n]+)', 'i').exec(block)?.[1]?.trim() ?? '';
  if ((contents.match(/<(BANKACCTFROM|CCACCTFROM)\s*>/gi) ?? []).length > 1) throw error('Exporte um extrato por conta bancária.');
  const currency = field(contents, 'CURDEF');
  const chunks = contents.split(/<STMTTRN\s*>/i).slice(1);
  return chunks.map(chunk => {
    const block = chunk.split(/<\/STMTTRN\s*>/i)[0];
    return { date: field(block, 'DTPOSTED'), amount: field(block, 'TRNAMT'), id: field(block, 'FITID'),
      name: field(block, 'NAME') || field(block, 'MEMO'), type: '', currency };
  });
}

export function parseStatement(contents, filename) {
  const format = /\.(ofx|qfx)$/i.test(filename) ? 'ofx' : 'csv';
  const source = format === 'ofx' ? parseOfx(contents) : parseCsv(contents.replace(/^\uFEFF/, ''));
  const rows = [];
  const repetitions = new Map();
  let invalid = 0;
  for (const raw of source) {
    const date = dateFrom(raw.date);
    const signed = centsFrom(raw.amount);
    const kind = simplify(raw.type || '');
    const amount = Math.abs(signed);
    const name = raw.name.trim().replace(/\s+/g, ' ').slice(0, 65);
    if (!date || !amount || !name || (raw.currency && !['brl', 'real', 'r$'].includes(simplify(raw.currency)))
      || /transferencia|pagamento de fatura/i.test(kind)) {
      invalid++;
      continue;
    }
    const type = /receita|credito|entrada|^credit$|^income$/.test(kind) ? 'income'
      : /despesa|debito|saida|^debit$|^expense$/.test(kind) ? 'expense' : signed < 0 ? 'expense' : 'income';
    const fingerprint = [date, type, amount, simplify(name)].join('|');
    const ordinal = (repetitions.get(fingerprint) ?? 0) + 1;
    repetitions.set(fingerprint, ordinal);
    const explicitCategory = raw.category && categories.find(category => simplify(category) === simplify(raw.category));
    rows.push({ date, name, amount, type, category: explicitCategory || suggestedCategory(name, type),
      reference: raw.id.trim() ? format + ':id:' + raw.id.trim().slice(0, 150) : 'linha:' + fingerprint + ':' + ordinal });
  }
  if (!rows.length) throw error('Nenhum lançamento válido foi encontrado neste arquivo.');
  if (rows.length > 200) throw error('O extrato tem mais de 200 lançamentos. Exporte um período menor e tente novamente.');
  return { rows, invalid };
}
