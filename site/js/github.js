// Starts the results workflow with the admin's token and waits for it to finish.
const REPO = 'https://api.github.com/repos/disazhar/Canadian-Lotto-Cousins';
const WORKFLOW = `${REPO}/actions/workflows/update-and-deploy.yml`;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const headers = (token) => ({
  Accept: 'application/vnd.github+json',
  Authorization: `Bearer ${token}`,
});

async function getJson(fetchImpl, url, token) {
  const response = await fetchImpl(url, { headers: headers(token), cache: 'no-store' });
  if (!response.ok) throw new Error(`GitHub returned ${response.status}.`);
  return response.json();
}

export async function runWorkflow(token, inputs = {}, { fetchImpl = fetch, sleep = pause, tries = 60 } = {}) {
  const started = Date.now() - 60000; // allows for a slightly wrong device clock
  const response = await fetchImpl(`${WORKFLOW}/dispatches`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ ref: 'main', inputs }),
  });
  if ([401, 403, 404].includes(response.status)) {
    throw new Error('GitHub refused the token. It needs "Actions: Read and write" on this repository and must not be expired.');
  }
  if (!response.ok) throw new Error(`GitHub returned ${response.status}.`);

  // Newer API versions return the run id; older ones return an empty 204.
  let id = response.status === 204 ? null : (await response.json()).workflow_run_id;

  for (let i = 0; i < tries; i++) {
    await sleep(5000);
    if (!id) {
      const list = await getJson(fetchImpl, `${WORKFLOW}/runs?event=workflow_dispatch&per_page=5`, token);
      id = list.workflow_runs.find((run) => Date.parse(run.created_at) >= started)?.id;
      continue;
    }
    const run = await getJson(fetchImpl, `${REPO}/actions/runs/${id}`, token);
    if (run.status === 'completed') {
      if (run.conclusion !== 'success') throw new Error(`The GitHub run ended with "${run.conclusion}".`);
      return;
    }
  }
  throw new Error('GitHub is taking longer than usual. Press Update results again in a few minutes.');
}
