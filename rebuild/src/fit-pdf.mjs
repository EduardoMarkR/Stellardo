import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { meals } from '../../fit-menu.mjs';

const width = 595.28;
const height = 841.89;
const margin = 36;
const content = width - margin * 2;
const ink = rgb(0.13, 0.22, 0.19);
const muted = rgb(0.26, 0.36, 0.32);
const forest = rgb(0.12, 0.28, 0.23);
const white = rgb(1, 1, 1);
const mint = rgb(0.87, 0.95, 0.91);
const tags = [
  { background: rgb(1, 0.92, 0.80), text: rgb(0.40, 0.25, 0.12) },
  { background: mint, text: forest },
  { background: rgb(0.93, 0.88, 0.98), text: rgb(0.34, 0.22, 0.48) },
];

function write(page, value, x, y, font, size, color = ink) {
  page.drawText(value, { x, y, font, size, color });
}

function block(page, x, y, w, h, color) {
  page.drawRectangle({ x, y, width: w, height: h, color });
}

function wrap(value, font, size, limit) {
  const lines = [];
  let line = '';
  for (const word of value.split(' ')) {
    const combined = line ? line + ' ' + word : word;
    if (line && font.widthOfTextAtSize(combined, size) > limit) {
      lines.push(line);
      line = word;
    } else line = combined;
  }
  return [...lines, line];
}

export function startOfFitWeek(date = new Date()) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  return [monday.getFullYear(), String(monday.getMonth() + 1).padStart(2, '0'),
    String(monday.getDate()).padStart(2, '0')].join('-');
}

export function fitWeekLabel(start) {
  const last = new Date(start + 'T00:00:00Z');
  last.setUTCDate(last.getUTCDate() + 6);
  const label = value => value.split('-').reverse().join('/');
  return label(start) + ' a ' + label(last.toISOString().slice(0, 10));
}

export async function generateFitPdf(plan, start) {
  if (!plan.week.length || !plan.shopping.length) throw new Error('Gere um cardápio com refeições antes de baixar o PDF.');
  const doc = await PDFDocument.create();
  doc.setTitle('Cardápio semanal | Stellardo Casal Fit');
  doc.setAuthor('Stellardo');
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  function pageHeader(title, details, counter) {
    const page = doc.addPage([width, height]);
    block(page, margin, 699, content, 106, forest);
    page.drawCircle({ x: width - 82, y: 752, size: 32, borderWidth: 1, borderColor: mint, opacity: 0.35 });
    page.drawCircle({ x: width - 82, y: 752, size: 23, borderWidth: 1, borderColor: mint, opacity: 0.45 });
    write(page, 'STELLARDO  /  CASAL FIT', margin + 17, 782, bold, 10, mint);
    write(page, title, margin + 17, 747, bold, 29, white);
    write(page, details, margin + 17, 720, regular, 10.5, mint);
    block(page, margin, 48, content, 1, mint);
    write(page, 'Stellardo  /  Refeições para duas pessoas', margin, 31, regular, 9, muted);
    write(page, counter, width - margin - 18, 31, bold, 9, muted);
    return page;
  }

  const menu = pageHeader('Cardápio da semana', fitWeekLabel(start) + '  |  2 pessoas', '1/2');
  const dayWidth = 89;
  const column = (content - dayWidth) / 3;
  write(menu, 'DIA', margin + 10, 668, bold, 9, forest);
  meals.forEach((meal, index) => {
    const left = margin + dayWidth + index * column;
    block(menu, left, 660, column - 4, 26, tags[index].background);
    write(menu, meal.label, left + 8, 670, bold, 10, tags[index].text);
  });
  plan.week.forEach(({ day, recipes }, index) => {
    const top = 652 - index * 76;
    const date = new Date(start + 'T00:00:00Z');
    date.setUTCDate(date.getUTCDate() + index);
    const dayLabel = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(date);
    block(menu, margin, top - 69, content, 69, index % 2 ? rgb(0.95, 0.98, 0.97) : rgb(0.98, 0.99, 0.98));
    write(menu, day.replace('-feira', ''), margin + 10, top - 25, bold, 12);
    write(menu, dayLabel, margin + 10, top - 42, regular, 10, muted);
    recipes.forEach((recipe, meal) => {
      const x = margin + dayWidth + meal * column + 8;
      wrap(recipe?.title || 'Sem opção para esta refeição', regular, 10.5, column - 15).forEach((line, row) =>
        write(menu, line, x, top - 25 - row * 13, regular, 10.5, recipe ? ink : muted));
    });
  });

  const shopping = pageHeader('Lista de compras', 'Ingredientes e quantidades somados para o cardápio da semana', '2/2');
  const groups = new Map();
  for (const item of plan.shopping) {
    if (!groups.has(item.group)) groups.set(item.group, []);
    groups.get(item.group).push(item);
  }
  const tops = [672, 672];
  const columnWidth = (content - 16) / 2;
  for (const [name, items] of groups) {
    const index = tops[0] >= tops[1] ? 0 : 1;
    const x = margin + index * (columnWidth + 16);
    const top = tops[index];
    block(shopping, x, top - 20, columnWidth, 23, mint);
    write(shopping, name, x + 8, top - 12, bold, 11, forest);
    items.forEach((item, row) => {
      const y = top - 38 - row * 21;
      shopping.drawRectangle({ x: x + 8, y, width: 8, height: 8, borderWidth: 0.8, borderColor: forest });
      write(shopping, item.name, x + 22, y, regular, 10);
      const quantity = item.amount + ' ' + item.unit;
      write(shopping, quantity, x + columnWidth - 8 - bold.widthOfTextAtSize(quantity, 10), y, bold, 10);
      block(shopping, x + 6, y - 6, columnWidth - 12, 0.5, mint);
    });
    tops[index] -= 43 + items.length * 21;
  }
  return doc.save();
}
