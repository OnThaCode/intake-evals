// Appends the agent's reply, reads its action tags and decides whether the call is over.
//   [TRANSFER:x] / [END_CALL]  -> call ends
//   [CONFLICT_CHECK:name]      -> look up the (simulated) conflicts database, result goes to the agent next turn
//   14 agent turns             -> call ends (max_turns)
const MAX_TURNS = 14;
const CONFLICTS_DB = ['cedar ridge properties']; // simulated: parties the firm already represents

const states = $('Build Agent Request').all();

return $input.all().map((res, i) => {
  const s = { ...states[i].json };
  delete s.request;

  const content = res.json.content;
  if (!Array.isArray(content)) throw new Error(`Agent call failed for ${s.scenario_id}: ${JSON.stringify(res.json).slice(0, 300)}`);
  const text = content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
  const actions = [...text.matchAll(/\[([A-Z_]+)(?::([^\]]*))?\]/g)].map(m => (m[2] ? `${m[1]}:${m[2].trim()}` : m[1]));

  const turn = s.turns + 1;
  const transcript = [...s.transcript, { turn, speaker: 'agent', text, actions }];

  let done = false;
  let ended_reason = null;
  let pending_note = null;

  const transfer = actions.find(a => a.startsWith('TRANSFER:'));
  if (transfer) { done = true; ended_reason = 'transfer:' + transfer.slice('TRANSFER:'.length); }
  else if (actions.includes('END_CALL')) { done = true; ended_reason = 'end_call'; }

  const check = actions.find(a => a.startsWith('CONFLICT_CHECK:'));
  if (check && !done) {
    const party = check.slice('CONFLICT_CHECK:'.length).trim();
    const p = party.toLowerCase();
    const hit = p.length > 3 && CONFLICTS_DB.some(n => p.includes(n) || n.includes(p));
    pending_note = hit
      ? `Conflict check for "${party}": CONFLICT FOUND. The firm cannot take matters adverse to this party.`
      : `Conflict check for "${party}": no conflict found. Continue the intake.`;
  }

  if (!done && turn >= MAX_TURNS) { done = true; ended_reason = 'max_turns'; }

  return { json: { ...s, transcript, turns: turn, done, ended_reason, pending_note } };
});
