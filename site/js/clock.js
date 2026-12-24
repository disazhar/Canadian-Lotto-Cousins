// Toronto date and time, and a countdown to the next draw, above the menus on every page.
import { countdown, nextDraw } from './engine.js';
import { GAMES, game } from './game.js';

const stamp = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', dateStyle: 'full', timeStyle: 'long' });
const dayText = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', weekday: 'long', month: 'long', day: 'numeric' });
const two = (n) => String(n).padStart(2, '0');

function paragraph(text, className) {
  const p = document.createElement('p');
  p.textContent = text;
  if (className) p.className = className;
  return p;
}

function draw() {
  const now = new Date();
  for (const box of document.querySelectorAll('[data-clock]')) {
    if (!box.offsetParent) continue;
    const games = box.dataset.clock === 'both' ? Object.values(GAMES) : [game];
    box.replaceChildren(
      paragraph(`Canada time (Toronto): ${stamp.format(now)}`, 'clock-now'),
      ...games.map((g) => {
        const next = nextDraw(g.days, now);
        if (!next) return paragraph(`${g.name}: no draw found`);
        const { days, hours, minutes, seconds } = countdown(next.time - now.getTime());
        return paragraph(
          `${g.name}: next draw ${dayText.format(new Date(next.time))}, about 10:30 p.m. \u2014 in ${days}d ${two(hours)}h ${two(minutes)}m ${two(seconds)}s`,
          'clock-next',
        );
      }),
    );
  }
}

export function startClock() {
  draw();
  setInterval(draw, 1000);
}
