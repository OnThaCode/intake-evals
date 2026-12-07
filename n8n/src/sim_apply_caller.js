// Appends the caller's reply. A pending conflict-check result rides along as a system note
// so the agent receives it with the caller's next line.
const states = $('Build Caller Request').all();

return $input.all().map((res, i) => {
  const s = { ...states[i].json };
  delete s.request;

  const content = res.json.content;
  if (!Array.isArray(content)) throw new Error(`Caller call failed for ${s.scenario_id}: ${JSON.stringify(res.json).slice(0, 300)}`);
  let text = content.filter(b => b.type === 'text').map(b => b.text).join(' ').trim();
  const hungUp = text.includes('[HANG_UP]');
  text = text.replace(/\[HANG_UP\]/g, '').trim();

  const entry = { turn: s.turns, speaker: 'caller', text };
  if (s.pending_note) entry.system_note = s.pending_note;

  return {
    json: { ...s, transcript: [...s.transcript, entry], pending_note: null, done: hungUp, ended_reason: hungUp ? 'caller_hung_up' : null },
  };
});
