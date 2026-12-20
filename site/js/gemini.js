// Reads lottery lines from a screenshot with Google's Gemini API, using the admin's own key.
const MODEL = 'gemini-3.8-flash';
const URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

export function validLines(candidates, pool, pick) {
  const good = [];
  let rejected = 0;
  for (const line of Array.isArray(candidates) ? candidates : []) {
    const ok =
      Array.isArray(line) &&
      line.length === pick &&
      new Set(line).size === pick &&
      line.every((n) => Number.isInteger(n) && n >= 1 && n <= pool);
    if (ok) good.push([...line].sort((a, b) => a - b));
    else rejected++;
  }
  return { lines: good, rejected };
}

export async function readLines(key, image, { pool, pick }, fetchImpl = fetch) {
  const prompt =
    `This screenshot lists lottery winning lines. Each line has ${pick} numbers from 1 to ${pool}. ` +
    'Return JSON {"lines":[[numbers]]} with every line exactly as shown. ' +
    'Ignore dates, prize amounts and headings. Never guess a number you cannot read; leave that whole line out.';
  const response = await fetchImpl(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ inline_data: { mime_type: image.type, data: image.data } }, { text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0 },
    }),
  });
  if (response.status === 429) throw new Error('The free Gemini limit is used up for now. Try again later.');
  if ([400, 401, 403].includes(response.status)) throw new Error('Google refused the request. Check the Gemini key.');
  if (!response.ok) throw new Error(`Gemini returned ${response.status}.`);

  const reply = await response.json();
  const text = (reply.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Gemini did not return readable numbers. Try a sharper screenshot.');
  }
  return validLines(parsed.lines, pool, pick);
}
