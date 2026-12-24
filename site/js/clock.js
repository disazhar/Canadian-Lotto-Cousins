// Toronto date and time, and a countdown to the next draw, as two widgets above the menus on every page.
import { countdown, nextDraw } from './engine.js';
import { GAMES, game } from './game.js';

const toronto = (options) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', ...options });
const clockFormat = toronto({ hour: 'numeric', minute: '2-digit', second: '2-digit' });
const zoneFormat = toronto({ timeZoneName: 'short' });
const dateFormat = toronto({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const dayText = toronto({ weekday: 'short', month: 'short', day: 'numeric' });
const two = (n) => String(n).padStart(2, '0');

function node(tag, className, text) {
  const made = document.createElement(tag);
  made.className = className;
  if (text !== undefined) made.textContent = text;
  return made;
}

function timeCard(now) {
  const zone = zoneFormat.formatToParts(now).find((p) => p.type === 'timeZoneName').value;
  const card = node('div', 'widget widget-time');
  const big = node('p', 'widget-big', clockFormat.format(now));
  big.append(node('span', 'widget-zone', ` ${zone}`));
  card.append(node('p', 'widget-label', 'Canada \u00b7 Toronto'), big, node('p', 'widget-sub', dateFormat.format(now)));
  return card;
}

function drawCard(g, now) {
  const card = node('div', 'widget widget-draw');
  card.append(node('p', 'widget-label', `${g.name} \u00b7 next draw`));
  const next = nextDraw(g.days, now);
  if (!next) {
    card.append(node('p', 'widget-sub', 'No draw found'));
    return card;
  }
  const left = countdown(next.time - now.getTime());
  const tiles = node('div', 'tiles');
  for (const [value, unit] of [[left.days, 'days'], [two(left.hours), 'hrs'], [two(left.minutes), 'min'], [two(left.seconds), 'sec']]) {
    const tile = node('div', 'tile');
    tile.append(node('strong', 'tile-num', String(value)), node('span', 'tile-unit', unit));
    tiles.append(tile);
  }
  card.append(tiles, node('p', 'widget-sub', `${dayText.format(new Date(next.time))} \u00b7 about 10:30 p.m.`));
  return card;
}

function draw() {
  const now = new Date();
  for (const box of document.querySelectorAll('[data-clock]')) {
    if (!box.offsetParent) continue;
    const games = box.dataset.clock === 'both' ? Object.values(GAMES) : [game];
    const draws = node('div', 'widget-draws');
    draws.append(...games.map((g) => drawCard(g, now)));
    box.replaceChildren(timeCard(now), draws);
  }
}

export function startClock() {
  draw();
  setInterval(draw, 1000);
}
