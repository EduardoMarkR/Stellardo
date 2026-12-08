const ingredients = {
  oil: ['Azeite ou óleo', 'azeite', 'azeite de oliva', 'oleo', 'oleo vegetal', 'oleo de soja'],
  salt: ['Sal'],
  egg: ['Ovos', 'ovo'],
  tomato: ['Tomate', 'tomates'],
  onion: ['Cebola', 'cebolas'],
  garlic: ['Alho', 'dente de alho', 'dentes de alho'],
  carrot: ['Cenoura', 'cenouras'],
  potato: ['Batata', 'batatas', 'batata inglesa', 'batatas inglesas'],
  zucchini: ['Abobrinha', 'abobrinhas'],
  lettuce: ['Alface'],
  rice: ['Arroz cozido', 'arroz pronto', 'arroz branco cozido'],
  beans: ['Feijão cozido', 'feijao pronto', 'feijao carioca cozido', 'feijao preto cozido'],
  chickpea: ['Grão-de-bico cozido', 'grao de bico cozido', 'grao de bico pronto', 'grao de bico em conserva'],
  chicken: ['Frango já cozido', 'frango cozido', 'frango cozido desfiado', 'frango desfiado cozido'],
  tuna: ['Atum em lata', 'atum em conserva', 'atum enlatado', 'lata de atum'],
  pasta: ['Macarrão seco', 'macarrao', 'massa seca', 'espaguete', 'penne', 'fusilli', 'parafuso'],
  bread: ['Pão', 'paes', 'pao de forma', 'pao frances', 'pao integral'],
  cheese: ['Queijo', 'mucarela', 'mussarela', 'mozarela', 'queijo minas', 'queijo prato', 'queijo coalho'],
  banana: ['Banana', 'bananas', 'banana prata', 'banana nanica'],
  oats: ['Aveia', 'aveia em flocos', 'flocos de aveia'],
  yogurt: ['Iogurte natural', 'iogurte'],
  lime: ['Limão', 'limoes', 'limao taiti', 'limao tahiti', 'limao siciliano'],
  corn: ['Milho em conserva', 'milho em lata', 'milho verde em conserva', 'lata de milho'],
  tapioca: ['Goma de tapioca hidratada', 'goma de tapioca', 'goma hidratada', 'tapioca hidratada']
};

const recipes = [
  {
    title: 'Omelete de tomate e queijo', minutes: 15,
    uses: [['egg', '4 unidades'], ['tomato', '1 unidade'], ['cheese', '60 g'], ['oil', '1 colher de chá'], ['salt', '1 pitada']],
    steps: [['Primeira pessoa', 'Pique o tomate e rale ou corte o queijo.'], ['Segunda pessoa', 'Bata os ovos com o sal e aqueça uma frigideira untada em fogo médio.'], ['Juntos', 'Cozinhem os ovos, espalhem tomate e queijo por cima, dobrem a omelete e deixem no fogo baixo até o centro firmar. Dividam em duas porções.']]
  },
  {
    title: 'Ovos com tomate na frigideira', minutes: 20,
    uses: [['egg', '4 unidades'], ['tomato', '3 unidades'], ['onion', '½ unidade'], ['oil', '1 colher de sopa'], ['salt', '2 pitadas']],
    steps: [['Primeira pessoa', 'Pique os tomates e a cebola em cubos pequenos.'], ['Segunda pessoa', 'Refogue a cebola no óleo, adicione os tomates e o sal e cozinhe até formar um molho grosso.'], ['Juntos', 'Façam quatro cavidades no molho, quebrem um ovo em cada uma e tampem a frigideira. Cozinhem em fogo baixo até os ovos firmarem e sirvam duas unidades para cada pessoa.']]
  },
  {
    title: 'Macarrão com molho de tomate fresco', minutes: 25,
    uses: [['pasta', '180 g'], ['tomato', '4 unidades'], ['garlic', '2 dentes'], ['oil', '1 colher de sopa'], ['salt', 'a gosto']],
    steps: [['Primeira pessoa', 'Coloque água para ferver e cozinhe o macarrão conforme a embalagem. Reserve um pouco da água antes de escorrer.'], ['Segunda pessoa', 'Pique o tomate e o alho. Refogue o alho no azeite, junte os tomates e o sal e deixe apurar em fogo médio por cerca de dez minutos.'], ['Juntos', 'Misturem o macarrão ao molho. Acrescentem uma colher da água reservada por vez se o molho estiver espesso.']]
  },
  {
    title: 'Macarrão com atum e tomate', minutes: 25,
    uses: [['pasta', '180 g'], ['tuna', '1 lata'], ['tomato', '2 unidades'], ['onion', '½ unidade'], ['oil', '1 colher de sopa'], ['salt', 'a gosto']],
    steps: [['Primeira pessoa', 'Cozinhe o macarrão de acordo com a embalagem e reserve meia xícara da água do cozimento.'], ['Segunda pessoa', 'Refogue a cebola picada no óleo, junte o tomate em cubos e cozinhe até amolecer. Acrescente o atum escorrido.'], ['Juntos', 'Misturem a massa ao molho, ajustem o sal e usem um pouco da água reservada para dar liga.']]
  },
  {
    title: 'Arroz de frigideira com ovos e cenoura', minutes: 20,
    uses: [['rice', '2 xícaras'], ['egg', '2 unidades'], ['carrot', '1 unidade'], ['onion', '½ unidade'], ['oil', '1 colher de sopa'], ['salt', 'a gosto']],
    steps: [['Primeira pessoa', 'Rale a cenoura e pique a cebola.'], ['Segunda pessoa', 'Faça ovos mexidos em metade do óleo, cozinhe até firmarem e reserve num prato.'], ['Juntos', 'Refoguem cebola e cenoura com o restante do óleo, acrescentem o arroz cozido e mexam até aquecer por inteiro. Voltem com os ovos e ajustem o sal.']]
  },
  {
    title: 'Arroz de tomate com frango', minutes: 20,
    uses: [['rice', '2 xícaras'], ['chicken', '200 g'], ['tomato', '2 unidades'], ['onion', '½ unidade'], ['oil', '1 colher de sopa'], ['salt', 'a gosto']],
    steps: [['Primeira pessoa', 'Pique a cebola e o tomate em cubos pequenos.'], ['Segunda pessoa', 'Desfie o frango já cozido e solte o arroz com um garfo.'], ['Juntos', 'Refoguem a cebola no óleo, coloquem o tomate e cozinhem até soltar líquido. Juntem o frango e o arroz, temperem e mexam até tudo aquecer por inteiro.']]
  },
  {
    title: 'Arroz com feijão e cebola dourada', minutes: 15,
    uses: [['rice', '1½ xícara'], ['beans', '1½ xícara'], ['onion', '1 unidade'], ['oil', '1 colher de sopa'], ['salt', 'a gosto']],
    steps: [['Primeira pessoa', 'Corte a cebola em fatias finas e doure no óleo em fogo médio, mexendo.'], ['Segunda pessoa', 'Aqueça o feijão com um pouco de seu caldo e solte o arroz cozido com um garfo.'], ['Juntos', 'Juntem o feijão e o arroz à cebola. Mexam até aquecer por inteiro e ajustem o sal antes de servir.']]
  },
  {
    title: 'Salada de grão-de-bico com tomate', minutes: 15,
    uses: [['chickpea', '2 xícaras'], ['tomato', '2 unidades'], ['onion', '¼ de unidade'], ['lime', '½ unidade'], ['oil', '1 colher de sopa'], ['salt', 'a gosto']],
    steps: [['Primeira pessoa', 'Pique o tomate e fatie bem fino a cebola.'], ['Segunda pessoa', 'Escorra o grão-de-bico cozido. Esprema o limão e misture o suco com azeite e sal.'], ['Juntos', 'Misturem os ingredientes em uma tigela, provem o tempero e dividam entre dois pratos.']]
  },
  {
    title: 'Sanduíche de atum com tomate e alface', minutes: 15,
    uses: [['bread', '4 fatias ou 2 pães pequenos'], ['tuna', '1 lata'], ['tomato', '1 unidade'], ['lettuce', '4 folhas'], ['lime', '½ unidade'], ['oil', '1 colher de chá']],
    steps: [['Primeira pessoa', 'Lave a alface e corte o tomate em rodelas finas.'], ['Segunda pessoa', 'Escorra o atum e misture com azeite e algumas gotas de limão.'], ['Juntos', 'Dividam o recheio entre os pães, cubram com tomate e alface e montem os dois sanduíches.']]
  },
  {
    title: 'Batata e abobrinha assadas com alho', minutes: 40,
    uses: [['potato', '350 g'], ['zucchini', '1 unidade'], ['garlic', '2 dentes'], ['oil', '1 colher de sopa'], ['salt', 'a gosto']],
    steps: [['Primeira pessoa', 'Aqueça o forno a 220 °C. Corte as batatas em cubos de cerca de 2 cm e misture com metade do óleo e do sal.'], ['Segunda pessoa', 'Corte a abobrinha em meias-luas grossas e pique o alho. Misture com o restante do óleo e do sal.'], ['Juntos', 'Assem as batatas por 20 minutos, virem os cubos e juntem a abobrinha com o alho. Assem por mais 12 a 15 minutos, até dourar.']]
  },
  {
    title: 'Tortilha de batata e cebola', minutes: 30,
    uses: [['potato', '300 g'], ['egg', '4 unidades'], ['onion', '½ unidade'], ['oil', '1 colher de sopa'], ['salt', 'a gosto']],
    steps: [['Primeira pessoa', 'Corte a batata em rodelas finas e cozinhe em água até ficar macia. Escorra bem.'], ['Segunda pessoa', 'Fatie a cebola, refogue no óleo e bata os ovos com sal.'], ['Juntos', 'Arrumem a batata e a cebola na frigideira, cubram com os ovos e cozinhem tampado em fogo baixo até firmar. Dividam em duas partes.']]
  },
  {
    title: 'Tapioca de queijo e tomate', minutes: 15,
    uses: [['tapioca', '8 colheres de sopa'], ['cheese', '80 g'], ['tomato', '1 unidade']],
    steps: [['Primeira pessoa', 'Fatie o queijo e o tomate. Se o tomate estiver muito úmido, deixe escorrer.'], ['Segunda pessoa', 'Aqueça uma frigideira antiaderente e espalhe metade da goma em uma camada fina. Deixe firmar e repita com a outra metade.'], ['Juntos', 'Recheiem as duas tapiocas, dobrem e aqueçam rapidamente para derreter o queijo.']]
  },
  {
    title: 'Panquecas de banana e aveia', minutes: 20,
    uses: [['banana', '2 unidades maduras'], ['egg', '2 unidades'], ['oats', '4 colheres de sopa'], ['oil', '1 colher de chá']],
    steps: [['Primeira pessoa', 'Amasse as bananas em uma tigela.'], ['Segunda pessoa', 'Bata os ovos, meça a aveia e aqueça uma frigideira untada em fogo baixo.'], ['Juntos', 'Misturem banana, ovos e aveia. Façam panquecas pequenas e virem quando as bordas firmarem. Dourem o outro lado e cozinhem até o centro ficar firme.']]
  },
  {
    title: 'Tigela de iogurte, banana e aveia', minutes: 10,
    uses: [['yogurt', '300 g'], ['banana', '2 unidades'], ['oats', '4 colheres de sopa']],
    steps: [['Primeira pessoa', 'Descasque as bananas e corte em rodelas.'], ['Segunda pessoa', 'Divida o iogurte e a aveia entre duas tigelas.'], ['Juntos', 'Distribuam a banana sobre o iogurte e misturem na hora de comer.']]
  },
  {
    title: 'Salada de milho, tomate e queijo', minutes: 15,
    uses: [['corn', '1 lata'], ['tomato', '2 unidades'], ['cheese', '100 g'], ['lime', '½ unidade'], ['oil', '1 colher de sopa'], ['salt', 'a gosto']],
    steps: [['Primeira pessoa', 'Corte os tomates e o queijo em cubos pequenos.'], ['Segunda pessoa', 'Escorra o milho, esprema o limão e misture o suco com azeite e sal.'], ['Juntos', 'Misturem milho, tomate e queijo, reguem com o tempero e sirvam em duas tigelas.']]
  },
  {
    title: 'Tostadas de tomate e queijo', minutes: 15,
    uses: [['bread', '4 fatias'], ['tomato', '2 unidades'], ['cheese', '100 g']],
    steps: [['Primeira pessoa', 'Corte o tomate e o queijo em fatias finas.'], ['Segunda pessoa', 'Doure os dois lados do pão em uma frigideira seca.'], ['Juntos', 'Montem as tostadas, voltem à frigideira tampada em fogo baixo e aqueçam até o queijo derreter.']]
  },
  {
    title: 'Ovos mexidos com queijo no pão', minutes: 12,
    uses: [['egg', '4 unidades'], ['bread', '4 fatias'], ['cheese', '60 g'], ['oil', '1 colher de chá'], ['salt', '1 pitada']],
    steps: [['Primeira pessoa', 'Toste o pão e rale o queijo.'], ['Segunda pessoa', 'Bata os ovos com o sal e cozinhe em fogo baixo no óleo, mexendo até firmarem.'], ['Juntos', 'Misturem o queijo aos ovos quentes e distribuam sobre as torradas.']]
  },
  {
    title: 'Bolinho de cenoura e aveia na frigideira', minutes: 22,
    uses: [['carrot', '1 grande'], ['oats', '6 colheres de sopa'], ['egg', '2 unidades'], ['oil', '1 colher de chá'], ['salt', '1 pitada']],
    steps: [['Primeira pessoa', 'Rale fino a cenoura e pressione de leve para tirar o excesso de líquido.'], ['Segunda pessoa', 'Misture os ovos, a aveia e o sal.'], ['Juntos', 'Juntem a cenoura e façam porções pequenas na frigideira untada. Cozinhem em fogo médio-baixo, virando até firmar dos dois lados.']]
  },
  {
    title: 'Macarrão com abobrinha dourada', minutes: 24,
    uses: [['pasta', '180 g'], ['zucchini', '1 unidade'], ['garlic', '2 dentes'], ['oil', '1 colher de sopa'], ['salt', 'a gosto']],
    steps: [['Primeira pessoa', 'Cozinhe o macarrão conforme a embalagem e reserve meia xícara da água do cozimento.'], ['Segunda pessoa', 'Fatie a abobrinha e doure no óleo. Junte o alho picado no final.'], ['Juntos', 'Misturem a massa com a abobrinha e um pouco da água reservada. Ajustem o sal e sirvam.']]
  },
  {
    title: 'Batata amassada com atum e limão', minutes: 25,
    uses: [['potato', '350 g'], ['tuna', '1 lata'], ['lime', '½ unidade'], ['oil', '1 colher de sopa'], ['salt', 'a gosto']],
    steps: [['Primeira pessoa', 'Corte e cozinhe as batatas em água até ficarem macias.'], ['Segunda pessoa', 'Escorra o atum e misture com o suco do limão, o azeite e o sal.'], ['Juntos', 'Amassem grosseiramente as batatas, misturem ao atum e dividam em duas porções.']]
  },
  {
    title: 'Abobrinha recheada com frango', minutes: 35,
    uses: [['zucchini', '2 unidades'], ['chicken', '180 g'], ['tomato', '1 unidade'], ['cheese', '60 g'], ['oil', '1 colher de chá']],
    steps: [['Primeira pessoa', 'Corte as abobrinhas ao meio, retire parte do miolo e leve ao forno a 200 °C por 12 minutos.'], ['Segunda pessoa', 'Refogue no óleo o miolo picado com tomate, junte o frango cozido e aqueça bem.'], ['Juntos', 'Recheiem as metades com o frango, cubram com queijo e retornem ao forno até gratinar.']]
  },
  {
    title: 'Pasta de grão-de-bico com torradas', minutes: 16,
    uses: [['chickpea', '1½ xícara'], ['bread', '4 fatias'], ['lime', '½ unidade'], ['garlic', '1 dente'], ['oil', '1 colher de sopa'], ['salt', 'a gosto']],
    steps: [['Primeira pessoa', 'Toste o pão e esprema o limão.'], ['Segunda pessoa', 'Amasse o grão-de-bico escorrido com o azeite, o sal e o alho ralado.'], ['Juntos', 'Misturem o limão, ajustem a textura com uma colher de água se necessário e sirvam com as torradas.']]
  },
  {
    title: 'Panqueca de tapioca com banana', minutes: 16,
    uses: [['tapioca', '4 colheres de sopa'], ['egg', '2 unidades'], ['banana', '2 unidades'], ['oil', '1 colher de chá']],
    steps: [['Primeira pessoa', 'Bata os ovos com a goma até a mistura ficar homogênea.'], ['Segunda pessoa', 'Fatie as bananas e unte uma frigideira.'], ['Juntos', 'Façam duas panquecas, dourando os dois lados até a massa firmar. Recheiem com a banana e dobrem.']]
  }
];

const normalized = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/-/g, ' ').trim().replace(/\s+/g, ' ');
const aliases = new Map(Object.entries(ingredients).flatMap(([id, names]) => names.map(name => [normalized(name), id])));
const staples = ['oil', 'salt'];
const quantity = /^(?:\d+(?:[.,/]\d+)?\s*)?(?:\d+\/\d+\s*|[¼½¾]\s*)?(?:(?:kg|g|gr|ml|l|dentes?|latas?|xicaras?(?:\s+de\s+cha)?|colheres?(?:\s+de\s+(?:sopa|cha))?|unidades?|fatias?|folhas?)\b\.?\s*(?:de\s+)?)?/;

export function matchRecipes(input, hasStaples = false) {
  const available = new Set(hasStaples ? staples : []);
  const unrecognized = [];
  for (const part of input.split(/(?<!\d),|,(?!\d)|[\n;]+/).map(item => item.trim()).filter(Boolean)) {
    const clean = normalized(part);
    const withoutAmount = clean.replace(/^\d+(?:[.,/]\d+)?\s*/, '');
    const id = aliases.get(clean) ?? aliases.get(withoutAmount) ?? aliases.get(clean.replace(quantity, '').trim());
    if (id) available.add(id);
    else unrecognized.push(part);
  }

  const choices = recipes.map(recipe => {
    const items = recipe.uses.map(([id, amount]) => ({ id, name: ingredients[id][0], amount, available: available.has(id) }));
    const missing = items.filter(item => !item.available).length;
    const matches = items.filter(item => item.available && !staples.includes(item.id)).length;
    return { title: recipe.title, minutes: recipe.minutes, steps: recipe.steps, items, missing, matches };
  }).filter(recipe => recipe.matches > 0)
    .sort((a, b) => a.missing - b.missing || b.matches - a.matches || a.minutes - b.minutes);
  const nearest = choices[0]?.missing ?? 0;
  return { choices: choices.filter(recipe => recipe.missing <= nearest + 2).slice(0, 12), unrecognized };
}
