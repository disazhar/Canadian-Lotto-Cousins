export let POOL = 52;
export let PICK = 7;

export function choose(n, k) {
  if (k < 0 || k > n) return 0;
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return result;
}

export let TOTAL = choose(POOL, PICK); // 133,784,560 for Lotto Max

export function setSize(pool, pick) {
  POOL = pool;
  PICK = pick;
  TOTAL = choose(pool, pick);
}

// Position (1..TOTAL) of a line in sorted (lexicographic) order.
export function rank(numbers) {
  const sorted = [...numbers].sort((a, b) => a - b);
  let position = 0;
  let previous = 0;
  sorted.forEach((value, i) => {
    for (let v = previous + 1; v < value; v++) position += choose(POOL - v, PICK - 1 - i);
    previous = value;
  });
  return position + 1;
}

export function unrank(position) {
  if (!Number.isInteger(position) || position < 1 || position > TOTAL) {
    throw new RangeError(`position must be 1..${TOTAL}`);
  }
  let remaining = position - 1;
  const numbers = [];
  let v = 1;
  for (let i = 0; i < PICK; i++) {
    while (remaining >= choose(POOL - v, PICK - 1 - i)) {
      remaining -= choose(POOL - v, PICK - 1 - i);
      v++;
    }
    numbers.push(v++);
  }
  return numbers;
}
