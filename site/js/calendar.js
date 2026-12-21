// Month calendar where only draw dates can be clicked. Dates are 'YYYY-MM-DD' strings.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const node = (tag, text, className) => {
  const made = document.createElement(tag);
  if (text !== undefined) made.textContent = text;
  if (className) made.className = className;
  return made;
};

// Returns { select(date), set(dates) }. `onPick(date)` runs when a draw date is chosen.
export function createCalendar(container, dates, onPick) {
  let all = [];
  let set = new Set();
  let chosen = '';
  let year = 0;
  let month = 0;

  const monthSelect = node('select');
  monthSelect.setAttribute('aria-label', 'Month');
  monthSelect.append(...MONTHS.map((name, i) => new Option(name, String(i))));
  const yearSelect = node('select');
  yearSelect.setAttribute('aria-label', 'Year');
  const prev = node('button', '\u2039');
  prev.type = 'button';
  prev.setAttribute('aria-label', 'Previous month');
  const next = node('button', '\u203A');
  next.type = 'button';
  next.setAttribute('aria-label', 'Next month');
  const latest = node('button', 'Latest draw');
  latest.type = 'button';
  const head = node('div', undefined, 'cal-head');
  head.append(prev, monthSelect, yearSelect, next, latest);
  const grid = node('div', undefined, 'cal-grid');
  container.classList.add('calendar');
  container.replaceChildren(head, grid);

  const draw = () => {
    monthSelect.value = String(month);
    yearSelect.value = String(year);
    const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const cells = DAYS.map((d) => node('span', d, 'cal-dow'));
    for (let i = 0; i < first; i += 1) cells.push(node('span'));
    for (let day = 1; day <= length; day += 1) {
      const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (set.has(date)) {
        const button = node('button', String(day), 'cal-draw');
        button.type = 'button';
        button.setAttribute('aria-pressed', String(date === chosen));
        button.setAttribute('aria-label', `Draw on ${date}`);
        button.onclick = () => {
          chosen = date;
          draw();
          onPick(date);
        };
        cells.push(button);
      } else cells.push(node('span', String(day), 'cal-none'));
    }
    grid.replaceChildren(...cells);
    prev.disabled = !all.some((d) => d < `${year}-${String(month + 1).padStart(2, '0')}`);
    next.disabled = !all.some((d) => d > `${year}-${String(month + 1).padStart(2, '0')}-31`);
  };

  const show = (date) => {
    year = Number(date.slice(0, 4));
    month = Number(date.slice(5, 7)) - 1;
    draw();
  };
  const step = (by) => {
    const moved = new Date(Date.UTC(year, month + by, 1));
    year = moved.getUTCFullYear();
    month = moved.getUTCMonth();
    draw();
  };
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  monthSelect.onchange = () => {
    month = Number(monthSelect.value);
    draw();
  };
  yearSelect.onchange = () => {
    year = Number(yearSelect.value);
    draw();
  };
  latest.onclick = () => {
    chosen = all[all.length - 1];
    show(chosen);
    onPick(chosen);
  };

  const load = (list) => {
    all = [...list].sort();
    set = new Set(all);
    const first = Number(all[0].slice(0, 4));
    const last = Number(all[all.length - 1].slice(0, 4));
    yearSelect.replaceChildren(...Array.from({ length: last - first + 1 }, (_, i) => new Option(String(last - i), String(last - i))));
  };
  load(dates);
  chosen = all[all.length - 1];
  show(chosen);

  return {
    select(date) {
      if (!set.has(date)) return;
      chosen = date;
      show(date);
    },
    set(list) {
      load(list);
      if (!set.has(chosen)) chosen = all[all.length - 1];
      show(chosen);
    },
  };
}
