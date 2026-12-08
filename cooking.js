import { matchRecipes } from './recipes.mjs';

const get = id => document.getElementById(id);
const form = get('cooking-form');
const input = get('cooking-ingredients');
const staples = get('cooking-staples');
const title = get('cooking-result-title');
const status = get('cooking-status');
const panel = get('cooking-result');
const used = get('cooking-used');
const missing = get('cooking-missing');
const steps = get('cooking-steps');
const next = get('cooking-next');
const feedback = get('cooking-feedback');
const unrecognized = get('cooking-unrecognized');
let choices = [];
let selected = 0;

function listItem(entry) {
  const item = document.createElement('li');
  const name = document.createElement('span');
  const amount = document.createElement('span');
  name.textContent = entry.name;
  amount.textContent = entry.amount;
  amount.className = 'muted';
  item.append(name, amount);
  return item;
}

function stepItem([role, instruction]) {
  const item = document.createElement('li');
  const label = document.createElement('strong');
  const text = document.createElement('p');
  label.textContent = role;
  text.textContent = instruction;
  item.append(label, text);
  return item;
}

function render() {
  const recipe = choices[selected];
  const available = recipe?.items.filter(item => item.available) ?? [];
  const needed = recipe?.items.filter(item => !item.available) ?? [];
  feedback.textContent = '';
  panel.hidden = !recipe;
  title.textContent = recipe?.title ?? 'Sugestão para dois';
  if (!recipe) return;
  get('cooking-meta').textContent = '2 porções · ' + recipe.minutes + ' min';
  get('cooking-used-title').textContent = needed.length ? 'O que vocês já têm' : 'Ingredientes da receita';
  used.replaceChildren(...available.map(listItem));
  missing.replaceChildren(...needed.map(listItem));
  get('cooking-missing-block').hidden = needed.length === 0;
  steps.replaceChildren(...recipe.steps.map(stepItem));
  next.hidden = choices.length < 2;
  status.textContent = needed.length ? 'Esta é uma das opções mais próximas. Vejam o que falta.' : 'Esta receita combina com os ingredientes informados.';
}

function suggest(focus = true) {
  const result = matchRecipes(input.value, staples.checked);
  choices = result.choices;
  selected = 0;
  unrecognized.hidden = result.unrecognized.length === 0;
  unrecognized.textContent = result.unrecognized.length ? 'Ingredientes não reconhecidos na busca: ' + result.unrecognized.join(', ') + '.' : '';
  render();
  if (!choices.length) status.textContent = 'Nenhuma receita encontrada. Experimente acrescentar mais ingredientes ou informar se eles já estão cozidos.';
  if (focus) title.focus();
}

function clearSuggestion() {
  if (choices.length || !unrecognized.hidden) {
    choices = [];
    unrecognized.hidden = true;
    render();
  }
  status.textContent = 'Selecione Sugerir receita para buscar com a lista atual.';
}

function example(focus) {
  input.value = '4 ovos, 1 tomate, 60 g de muçarela';
  staples.checked = true;
  suggest(focus);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  suggest();
});
input.addEventListener('input', clearSuggestion);
staples.addEventListener('change', clearSuggestion);
get('cooking-example').addEventListener('click', () => example(true));
next.addEventListener('click', () => {
  selected = (selected + 1) % choices.length;
  render();
  title.focus();
});
get('cooking-copy').addEventListener('click', async () => {
  const recipe = choices[selected];
  if (!recipe) return;
  const text = [recipe.title, '2 porções · ' + recipe.minutes + ' min', '', 'Ingredientes',
    ...recipe.items.map(item => '- ' + item.name + ' · ' + item.amount + (item.available ? '' : ' (falta)')),
    '', 'Preparo', ...recipe.steps.map(([role, instruction], index) => (index + 1) + '. ' + role + ' — ' + instruction)].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    if (recipe === choices[selected]) feedback.textContent = 'Receita copiada.';
  } catch {
    if (recipe === choices[selected]) feedback.textContent = 'A cópia falhou. Você pode selecionar e copiar o texto da receita.';
  }
});

if (new URLSearchParams(location.search).get('demo') === 'cozinhar') example(false);
