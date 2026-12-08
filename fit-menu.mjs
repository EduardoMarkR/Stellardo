const catalog = {
  banana: ['Banana', 'un.', 'Hortifruti', 'bananas'],
  apple: ['Maçã', 'un.', 'Hortifruti', 'macas'],
  papaya: ['Mamão', 'g', 'Hortifruti', 'mamao papaia'],
  strawberry: ['Morango', 'g', 'Hortifruti', 'morangos'],
  mango: ['Manga', 'g', 'Hortifruti', 'mangas'],
  orange: ['Laranja', 'un.', 'Hortifruti', 'laranjas'],
  carrot: ['Cenoura', 'g', 'Hortifruti', 'cenouras'],
  tomato: ['Tomate', 'g', 'Hortifruti', 'tomates'],
  onion: ['Cebola', 'g', 'Hortifruti', 'cebolas'],
  kale: ['Couve', 'g', 'Hortifruti', 'couve manteiga'],
  zucchini: ['Abobrinha', 'g', 'Hortifruti', 'abobrinhas'],
  pumpkin: ['Abóbora', 'g', 'Hortifruti', 'aboboras', 'cabotia', 'cabotiá', 'moranga'],
  sweetPotato: ['Batata-doce', 'g', 'Hortifruti', 'batatas doces'],
  broccoli: ['Brócolis', 'g', 'Hortifruti', 'brocolos'],
  cucumber: ['Pepino', 'g', 'Hortifruti', 'pepinos'],
  lime: ['Limão', 'un.', 'Hortifruti', 'limoes', 'limao taiti', 'limao tahiti', 'limao siciliano'],
  oats: ['Aveia em flocos', 'g', 'Grãos e mercearia', 'aveia', 'flocos de aveia'],
  chia: ['Chia', 'g', 'Grãos e mercearia', 'semente de chia', 'sementes de chia'],
  rice: ['Arroz integral seco', 'g', 'Grãos e mercearia', 'arroz', 'arroz integral', 'arroz seco', 'arroz cozido'],
  beans: ['Feijão seco', 'g', 'Grãos e mercearia', 'feijao', 'feijoes', 'feijao preto', 'feijao carioca', 'feijao cozido'],
  chickpea: ['Grão-de-bico seco', 'g', 'Grãos e mercearia', 'grao de bico', 'grao de bico cozido'],
  lentil: ['Lentilha seca', 'g', 'Grãos e mercearia', 'lentilha', 'lentilhas', 'lentilha cozida'],
  couscous: ['Flocão de milho', 'g', 'Grãos e mercearia', 'milho', 'flocos de milho', 'cuscuz de milho', 'cuscuz', 'flocao'],
  tapioca: ['Goma de tapioca hidratada', 'g', 'Grãos e mercearia', 'mandioca', 'goma de mandioca', 'tapioca', 'goma de tapioca', 'polvilho'],
  chicken: ['Peito de frango', 'g', 'Proteínas', 'frango', 'ave', 'aves', 'carne de frango', 'frango cozido', 'frango desfiado'],
  fish: ['Filé de tilápia', 'g', 'Proteínas', 'tilapia', 'file de peixe', 'peixe branco'],
  egg: ['Ovo', 'un.', 'Proteínas', 'ovos', 'ovo de galinha', 'ovos de galinha', 'clara', 'clara de ovo', 'claras de ovo', 'gema', 'gema de ovo', 'gemas de ovo'],
  tofu: ['Tofu natural', 'g', 'Proteínas', 'tofu', 'queijo de soja'],
  yogurt: ['Iogurte natural', 'g', 'Laticínios', 'iogurte', 'iogurtes', 'iogurte sem acucar'],
  milk: ['Leite', 'ml', 'Laticínios', 'leite de vaca', 'leite integral', 'leite desnatado'],
  cheese: ['Queijo minas frescal', 'g', 'Laticínios', 'queijo', 'queijos', 'queijo minas', 'queijo fresco'],
  oil: ['Azeite de oliva', 'ml', 'Temperos', 'azeite', 'oleo', 'oleo vegetal', 'oliva', 'azeitona'],
  salt: ['Sal', 'g', 'Temperos', 'sodio', 'sal de cozinha'],
  cinnamon: ['Canela', 'g', 'Temperos', 'canela em po']
};

const normalize = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const restrictions = new Map();
for (const [id, [name, , , ...aliases]] of Object.entries(catalog)) {
  for (const label of [name, ...aliases]) restrictions.set(normalize(label), [id]);
}

const restrictionGroups = [
  [['Glúten', 'sem glúten', 'trigo', 'centeio', 'cevada', 'malte'], ['oats']],
  [['Leite e derivados', 'laticínios', 'lactose', 'sem lactose', 'alergia à proteína do leite', 'intolerância à lactose', 'aplv', 'proteína do leite', 'caseína', 'whey', 'soro de leite', 'manteiga', 'creme de leite'], ['milk', 'yogurt', 'cheese']],
  [['Peixes', 'peixe', 'pescado', 'pescados', 'pescados em geral'], ['fish']],
  [['Carnes', 'carne', 'carne animal'], ['chicken', 'fish']],
  [['Proteína animal', 'alimentos de origem animal'], ['chicken', 'fish', 'egg', 'milk', 'cheese', 'yogurt']],
  [['Leguminosas', 'leguminosa'], ['tofu', 'beans', 'chickpea', 'lentil']],
  [['Soja', 'proteína de soja'], ['tofu']],
  [['Sementes', 'sementes oleaginosas'], ['chia']],
  [['Frutas cítricas', 'cítricos', 'cítricas'], ['orange', 'lime']],
  [['Verduras e legumes', 'verduras', 'hortaliças', 'legumes'], ['carrot', 'tomato', 'onion', 'kale', 'zucchini', 'pumpkin', 'sweetPotato', 'broccoli', 'cucumber']],
  [['Frutas', 'fruta'], ['banana', 'apple', 'papaya', 'mango', 'strawberry', 'orange', 'lime']],
  [['Pescados e frutos do mar', 'frutos do mar'], ['fish']],
  [['Amendoim', 'amendoins', 'Castanhas e nozes', 'castanha', 'castanhas', 'oleaginosas', 'castanha de caju', 'castanha do pará', 'noz', 'nozes', 'amêndoa', 'amêndoas', 'avelã', 'pistache', 'macadâmia', 'crustáceos', 'mariscos', 'moluscos', 'camarão', 'siri', 'caranguejo', 'lagosta', 'ostra', 'lula', 'salmão', 'atum', 'sardinha', 'gergelim', 'mostarda', 'aipo', 'salsão', 'tremoço', 'sulfitos', 'coco', 'abacate', 'alho', 'mel', 'açúcar', 'pimenta', 'pimentão'], []]
];
for (const [aliases, keys] of restrictionGroups) {
  for (const alias of aliases) restrictions.set(normalize(alias), keys);
}

const item = (id, amount) => ({ id, amount });
const foods = {
  rice: 'Cozinhe o arroz integral em água conforme o tempo indicado na embalagem.',
  beans: 'Prepare o feijão seco conforme a embalagem até os grãos ficarem macios.',
  chickpea: 'Prepare o grão-de-bico seco conforme a embalagem e escorra quando estiver macio.',
  lentil: 'Cozinhe a lentilha em água até amaciar e escorra.',
  sweetPotato: 'Corte a batata-doce e cozinhe em água até ficar macia.',
  pumpkin: 'Cozinhe a abóbora em cubos até ficar macia e escorra.',
  chicken: 'Cozinhe o frango até atingir 74 °C na parte mais grossa.',
  fish: 'Cozinhe a tilápia até atingir 63 °C na parte mais grossa.',
  egg: 'Cozinhe os ovos até clara e gema firmarem, descasque e corte ao meio.',
  tofu: 'Escorra o tofu e doure os cubos em frigideira antiaderente.'
};

function bowl(title, fruit, amount, base, size, extra, extraAmount) {
  const ingredients = [item(fruit, amount), item(base, size), item(extra, extraAmount)];
  const prep = base === 'yogurt' ? 'Divida o iogurte entre duas tigelas.' : 'Cozinhe a aveia em água, mexendo até ficar cremosa, e divida em duas tigelas.';
  return { title, items: ingredients, steps: ['Lave ou descasque a fruta conforme necessário e corte em pedaços.', prep + ' Distribua a fruta e finalize com o último ingrediente da lista.'] };
}

function griddle(title, base, amount, filling, quantity, extra, size) {
  const prep = base === 'couscous' ? 'Hidrate o flocão com água e prepare o cuscuz no vapor conforme a embalagem.'
    : 'Divida a goma em duas porções e firme uma por vez em frigideira antiaderente.';
  return { title, items: [item(base, amount), item(filling, quantity), item(extra, size)],
    steps: [prep, filling === 'egg' ? 'Cozinhe os ovos em frigideira antiaderente até firmarem.' : 'Corte o queijo em fatias finas.',
      'Divida o recheio e o último ingrediente da lista entre as duas porções.'] };
}

function plate(title, base, quantity, protein, grams, vegetable, vegetableGrams, seasoning = 'oil') {
  const dryGrain = ['beans', 'lentil', 'chickpea'].includes(protein);
  const garnish = seasoning === 'oil' ? 'Finalize com o azeite.' : 'Finalize com o suco de limão.';
  const vegetablePrep = ['tomato', 'cucumber'].includes(vegetable) ? 'Lave e corte o vegetal; sirva fresco.'
    : 'Lave, corte e cozinhe o vegetal listado até ficar macio.';
  return { title, items: [item(base, quantity), item(protein, grams), item(vegetable, vegetableGrams), item(seasoning, seasoning === 'oil' ? 10 : 1)],
    steps: [foods[base], foods[protein], vegetablePrep + ' Monte dois pratos. ' + garnish], makeAhead: dryGrain };
}

export const meals = [
  { id: 'breakfast', label: 'Café da manhã' }, { id: 'lunch', label: 'Almoço' }, { id: 'dinner', label: 'Jantar' }
];
export const days = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];

const recipes = {
  breakfast: [
    bowl('Iogurte com banana e aveia', 'banana', 2, 'yogurt', 320, 'oats', 40),
    bowl('Mingau de aveia com maçã e canela', 'apple', 2, 'oats', 80, 'cinnamon', 2),
    griddle('Cuscuz com ovos e tomate', 'couscous', 100, 'egg', 4, 'tomato', 120),
    bowl('Iogurte com mamão e chia', 'papaya', 240, 'yogurt', 320, 'chia', 16),
    griddle('Tapioca de queijo minas e tomate', 'tapioca', 100, 'cheese', 80, 'tomato', 120),
    bowl('Mingau de aveia com morango e chia', 'strawberry', 160, 'oats', 80, 'chia', 12),
    griddle('Tapioca com ovos e tomate', 'tapioca', 100, 'egg', 4, 'tomato', 120),
    griddle('Cuscuz com queijo minas e manga', 'couscous', 100, 'cheese', 80, 'mango', 160),
    { title: 'Salada de mamão, maçã e manga', items: [item('papaya', 200), item('apple', 2), item('mango', 160)], steps: ['Lave as frutas, descasque o mamão e a manga e retire as sementes da maçã.', 'Corte as frutas em pedaços, misture e divida entre duas tigelas.'] },
    { title: 'Mingau de flocão com banana e canela', items: [item('couscous', 90), item('banana', 2), item('cinnamon', 2)], steps: ['Hidrate o flocão em água por dez minutos. Cozinhe em fogo baixo, mexendo e adicionando água até ficar macio e cremoso.', 'Amasse uma banana em cada tigela, cubra com o mingau e finalize com canela.'] }
  ],
  lunch: [
    plate('Frango com arroz integral e brócolis', 'rice', 120, 'chicken', 300, 'broccoli', 240),
    plate('Arroz integral com feijão e couve', 'rice', 100, 'beans', 100, 'kale', 180),
    plate('Tilápia com batata-doce e abobrinha', 'sweetPotato', 360, 'fish', 300, 'zucchini', 240, 'lime'),
    plate('Abóbora com lentilha e cenoura', 'pumpkin', 340, 'lentil', 120, 'carrot', 180),
    plate('Arroz integral com tofu e brócolis', 'rice', 120, 'tofu', 260, 'broccoli', 240),
    plate('Grão-de-bico com batata-doce e tomate', 'sweetPotato', 350, 'chickpea', 120, 'tomato', 220, 'lime'),
    plate('Frango com abóbora e couve', 'pumpkin', 360, 'chicken', 300, 'kale', 180),
    plate('Arroz integral com ovos e cenoura', 'rice', 120, 'egg', 4, 'carrot', 200),
    plate('Abóbora com grão-de-bico e pepino', 'pumpkin', 340, 'chickpea', 120, 'cucumber', 200, 'lime')
  ],
  dinner: [
    plate('Lentilha com arroz integral e abobrinha', 'rice', 100, 'lentil', 100, 'zucchini', 240),
    plate('Tilápia com abóbora e brócolis', 'pumpkin', 340, 'fish', 280, 'broccoli', 240, 'lime'),
    plate('Batata-doce com ovos e couve', 'sweetPotato', 320, 'egg', 4, 'kale', 180),
    plate('Frango com batata-doce e cenoura', 'sweetPotato', 320, 'chicken', 280, 'carrot', 200),
    plate('Abóbora com tofu e abobrinha', 'pumpkin', 340, 'tofu', 260, 'zucchini', 240),
    plate('Grão-de-bico com arroz integral e pepino', 'rice', 100, 'chickpea', 100, 'cucumber', 200, 'lime'),
    plate('Feijão com abóbora e tomate', 'pumpkin', 320, 'beans', 120, 'tomato', 180),
    plate('Ovos com abóbora e brócolis', 'pumpkin', 320, 'egg', 4, 'broccoli', 220, 'lime'),
    plate('Batata-doce com lentilha e couve', 'sweetPotato', 320, 'lentil', 100, 'kale', 180)
  ]
};

function resolveExclusions(input) {
  const blocked = new Set();
  const unknown = [];
  for (const raw of input.split(/[,;\n]+/).map(value => value.trim()).filter(Boolean)) {
    const label = normalize(raw);
    const keys = restrictions.get(label);
    const separate = label.split(/ (?:e|ou) /);
    if (keys) keys.forEach(key => blocked.add(key));
    else if (separate.length > 1 && separate.every(term => restrictions.has(term))) {
      separate.flatMap(term => restrictions.get(term)).forEach(key => blocked.add(key));
    } else unknown.push(raw);
  }
  return { blocked, unknown: [...new Set(unknown)] };
}

export function ingredientInfo(id) {
  const [name, unit, group] = catalog[id];
  return { name, unit, group };
}

export function planFitWeek({ avoided = '', allergies = '', variation = 0 } = {}) {
  const a = resolveExclusions(avoided);
  const b = resolveExclusions(allergies);
  const unknown = { avoided: a.unknown, allergies: b.unknown };
  if (a.unknown.length || b.unknown.length) return { unknown, week: [], shopping: [], unavailable: [] };
  const blocked = new Set([...a.blocked, ...b.blocked]);
  const options = meals.map(meal => recipes[meal.id].filter(recipe => recipe.items.every(entry => !blocked.has(entry.id))));
  const unavailable = meals.filter((_, index) => !options[index].length).map(meal => meal.label);
  const week = days.map((day, index) => ({ day, recipes: options.map((eligible, column) =>
    eligible.length ? eligible[(index + variation * (column + 1)) % eligible.length] : null) }));
  const amounts = new Map();
  for (const recipe of week.flatMap(day => day.recipes).filter(Boolean)) {
    for (const { id, amount } of recipe.items) amounts.set(id, (amounts.get(id) ?? 0) + amount);
  }
  const shopping = [...amounts].map(([id, amount]) => ({ id, amount, ...ingredientInfo(id) }))
    .sort((a, b) => a.group.localeCompare(b.group, 'pt-BR') || a.name.localeCompare(b.name, 'pt-BR'));
  return { unknown, week, shopping, unavailable };
}
