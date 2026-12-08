import { days, ingredientInfo, meals, planFitWeek } from './fit-menu.mjs';

const get = id => document.getElementById(id);
const form = get('fit-form');
const avoided = get('fit-avoided');
const allergies = get('fit-allergies');
const issues = get('fit-issues');
const plan = get('fit-plan');
const dayPicker = get('fit-days');
const shopping = get('fit-shopping');
const copy = get('fit-copy');
const copyStatus = get('fit-copy-status');
const numbers = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });
const dayShort = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
let result;
let variation = 0;
let selected = 0;
let checked = new Set();

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function quantity(amount, unit) {
  if (amount >= 1000 && unit === 'g') return numbers.format(amount / 1000) + ' kg';
  if (amount >= 1000 && unit === 'ml') return numbers.format(amount / 1000) + ' L';
  return numbers.format(amount) + ' ' + unit;
}

function recipeCard(meal, recipe) {
  const panel = element('article', '', 'fit-meal');
  panel.append(element('h4', meal.label));
  if (!recipe) {
    panel.append(element('p', 'Sem opção com as restrições atuais.', 'muted'));
    return panel;
  }
  const detail = element('details');
  detail.append(element('summary', recipe.title));
  const ingredients = element('ul');
  for (const { id, amount } of recipe.items) {
    const { name, unit } = ingredientInfo(id);
    ingredients.append(element('li', name + ' · ' + quantity(amount, unit)));
  }
  const steps = element('ol');
  for (const step of recipe.steps) steps.append(element('li', step));
  detail.append(element('p', 'Ingredientes para 2 porções', 'fit-detail-label'), ingredients);
  if (recipe.makeAhead) detail.append(element('p', 'Confiram na embalagem se o grão precisa ficar de molho.', 'muted'));
  detail.append(element('p', 'Modo de preparo', 'fit-detail-label'), steps);
  panel.append(detail);
  return panel;
}

function renderDay() {
  const { day, recipes } = result.week[selected];
  get('fit-day-heading').textContent = day;
  get('fit-meals').replaceChildren(...meals.map((meal, index) => recipeCard(meal, recipes[index])));
  [...dayPicker.children].forEach((button, index) => button.setAttribute('aria-pressed', String(index === selected)));
}

function renderShopping() {
  shopping.replaceChildren();
  const groups = new Map();
  for (const item of result.shopping) {
    if (!groups.has(item.group)) groups.set(item.group, []);
    groups.get(item.group).push(item);
  }
  for (const [group, entries] of groups) {
    shopping.append(element('h3', group));
    const list = element('ul', '', 'fit-shopping-list');
    for (const item of entries) {
      const row = element('li');
      const label = element('label');
      const control = element('input');
      control.type = 'checkbox';
      control.checked = checked.has(item.id);
      control.addEventListener('change', () => {
        if (control.checked) checked.add(item.id);
        else checked.delete(item.id);
        copy.disabled = checked.size === result.shopping.length;
        copyStatus.textContent = '';
      });
      label.append(control, element('span', item.name), element('span', quantity(item.amount, item.unit), 'muted'));
      row.append(label);
      list.append(row);
    }
    shopping.append(list);
  }
  copy.disabled = result.shopping.length === 0;
}

function generate(focus = true) {
  const candidate = planFitWeek({ avoided: avoided.value, allergies: allergies.value, variation });
  const unknown = candidate.unknown;
  avoided.setAttribute('aria-invalid', String(Boolean(unknown.avoided.length)));
  allergies.setAttribute('aria-invalid', String(Boolean(unknown.allergies.length)));
  issues.textContent = '';
  copyStatus.textContent = '';
  if (unknown.avoided.length || unknown.allergies.length) {
    const labels = [unknown.avoided.length ? 'Alimentos a evitar · ' + unknown.avoided.join(', ') : '',
      unknown.allergies.length ? 'Alergias ou intolerâncias · ' + unknown.allergies.join(', ') : ''].filter(Boolean);
    issues.textContent = 'Não reconheci estes termos. Confira o nome ou tente o ingrediente principal. ' + labels.join(' | ');
    plan.hidden = true;
    if (focus) (unknown.avoided.length ? avoided : allergies).focus();
    return;
  }
  result = candidate;
  variation++;
  selected = 0;
  checked = new Set();
  plan.hidden = false;
  const count = result.week.flatMap(day => day.recipes).filter(Boolean).length;
  get('fit-summary').textContent = count + ' de 21 refeições planejadas · 2 porções por refeição.';
  if (result.unavailable.length) issues.textContent = 'O catálogo não tem opções para ' + result.unavailable.join(', ') + ' com as restrições informadas. Esses horários ficam em aberto.';
  renderDay();
  renderShopping();
  if (focus) get('fit-plan-title').focus();
}

for (const [index, day] of days.entries()) {
  const button = element('button', dayShort[index]);
  button.type = 'button';
  button.setAttribute('aria-label', day);
  button.addEventListener('click', () => {
    selected = index;
    renderDay();
  });
  dayPicker.append(button);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  generate();
});
form.addEventListener('input', () => {
  plan.hidden = true;
  issues.textContent = '';
  avoided.removeAttribute('aria-invalid');
  allergies.removeAttribute('aria-invalid');
});
copy.addEventListener('click', async () => {
  const pending = result.shopping.filter(item => !checked.has(item.id));
  const text = ['Casal Fit · Compras da semana para dois', ...pending.map(item => '- ' + item.name + ' · ' + quantity(item.amount, item.unit))].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    copyStatus.textContent = 'Lista copiada.';
  } catch {
    copyStatus.textContent = 'A cópia falhou. Você pode selecionar e copiar o texto da lista.';
  }
});

if (new URLSearchParams(location.search).get('demo') === 'fit') generate(false);
