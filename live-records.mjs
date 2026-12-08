const invalid = message => Object.assign(new Error(message), { status: 400 });
const text = (value, limit, optional = false) => typeof value === 'string' && value.length <= limit && (optional || Boolean(value.trim()));
const id = value => typeof value === 'string' && /^[a-f0-9-]{32,36}$/i.test(value);
const int = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
const date = value => typeof value === 'string' && /^(?:19\d{2}|20\d{2}|2100)-\d{2}-\d{2}$/.test(value)
  && new Date(value + 'T00:00:00Z').toJSON()?.slice(0, 10) === value;
const collection = (value, max, validate) => Array.isArray(value) && value.length <= max && value.every(item => item && id(item.id) && validate(item))
  && new Set(value.map(item => item.id)).size === value.length;

const maxAmount = 99_999_999;
const validGoal = (row, scope) => text(row.title, 70) && row.scope === scope && ['money', 'steps'].includes(row.kind)
  && int(row.target, 1, row.kind === 'money' ? maxAmount : 10000) && (row.deadline === '' || date(row.deadline))
  && Array.isArray(row.entries) && row.entries.length <= 300 && row.entries.every(entry => entry && ['eduardo', 'stella'].includes(entry.person)
    && int(entry.amount, 1, row.kind === 'money' ? maxAmount : 10000));

export const sharedRecordKinds = ['coupleGoals', 'dates', 'market'];
export const recordKinds = ['personalGoals', ...sharedRecordKinds, 'care'];
export const emptyCare = () => ({ blood: '', allergies: '', medication: '', contact: '', shared: false });

function validate(kind, value) {
  if (kind === 'personalGoals' || kind === 'coupleGoals') {
    return collection(value, 60, row => validGoal(row, kind === 'personalGoals' ? 'individual' : 'casal'));
  }
  if (kind === 'dates') return collection(value, 120, row => text(row.name, 65) && date(row.date) && typeof row.yearly === 'boolean' && int(row.lead, 0, 30));
  if (kind === 'market') return collection(value, 30, list => text(list.name, 50)
    && collection(list.items, 150, item => text(item.name, 60) && text(item.quantity, 24, true) && typeof item.done === 'boolean'));
  return value && ['', 'A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−'].includes(value.blood)
    && text(value.allergies, 140, true) && text(value.medication, 140, true) && text(value.contact, 100, true) && typeof value.shared === 'boolean';
}

export function liveRecords(pair, user, members, input) {
  if (input) {
    const { kind, value, version } = input;
    if (!recordKinds.includes(kind) || !validate(kind, value)) throw invalid('Confira os campos e o limite de registros antes de salvar.');
    const shared = sharedRecordKinds.includes(kind);
    if ((shared || (kind === 'care' && value.shared)) && (!pair || input.pairId !== pair.id)) {
      throw Object.assign(new Error('O vínculo mudou. Reabra a tela antes de salvar.'), { status: 409 });
    }
    const owner = shared ? pair : user;
    const records = owner.records ??= {};
    if ((records[kind]?.version ?? 0) !== version) {
      throw Object.assign(new Error('Os registros foram atualizados. Revise a versão atual antes de salvar.'), { status: 409 });
    }
    records[kind] = { version: version + 1, value: kind === 'care'
      ? { blood: value.blood, allergies: value.allergies, medication: value.medication, contact: value.contact, shared: value.shared, pairId: value.shared ? pair.id : null }
      : value };
  }
  const other = members.find(member => member.id !== user.id);
  const ownCare = user.records?.care?.value;
  const otherCare = other?.records?.care?.value;
  const records = Object.fromEntries(recordKinds.map(kind => {
    const store = sharedRecordKinds.includes(kind) ? pair?.records : user.records;
    return [kind, { version: store?.[kind]?.version ?? 0, value: kind === 'care'
      ? { ...(ownCare ?? emptyCare()), shared: Boolean(pair && ownCare?.shared && ownCare.pairId === pair.id) }
      : store?.[kind]?.value ?? [] }];
  }));
  const partnerCare = otherCare?.shared && otherCare.pairId === pair?.id ? otherCare : null;
  return { records, pairId: pair?.id ?? null, partner: other?.name ?? null, partnerCare };
}
