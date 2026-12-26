// One small box per number: two digits at most, and nothing above the highest number in the game.
export function createBoxes(container, pick, pool) {
  const boxes = () => [...container.querySelectorAll('input')];
  const make = (index) => {
    const box = document.createElement('input');
    box.type = 'text';
    box.inputMode = 'numeric';
    box.maxLength = 2;
    box.autocomplete = 'off';
    box.className = 'num-box';
    box.setAttribute('aria-label', `Number ${index + 1}`);
    box.oninput = () => {
      let digits = box.value.replace(/\D/g, '').slice(0, 2);
      if (Number(digits) > pool) digits = digits.slice(0, 1);
      box.value = digits;
      // Two digits, or one that cannot start a bigger number, moves on.
      if (digits && index < pick - 1 && (digits.length === 2 || Number(digits) * 10 > pool)) boxes()[index + 1].focus();
    };
    box.onkeydown = (event) => {
      if (event.key === 'Backspace' && !box.value && index) boxes()[index - 1].focus();
    };
    box.onpaste = (event) => {
      const numbers = (event.clipboardData.getData('text').match(/\d+/g) ?? []).slice(0, pick - index);
      if (numbers.length < 2) return;
      event.preventDefault();
      numbers.forEach((n, i) => (boxes()[index + i].value = Number(n) <= pool ? String(Number(n)) : ''));
    };
    return box;
  };
  container.replaceChildren(...Array.from({ length: pick }, (_, i) => make(i)));
  return {
    line: () => boxes().map((b) => b.value).filter(Boolean).map(Number),
    set: (line) => boxes().forEach((b, i) => (b.value = line[i] ? String(line[i]) : '')),
    clear: () => boxes().forEach((b) => (b.value = '')),
    focus: () => boxes()[0]?.focus(),
  };
}
