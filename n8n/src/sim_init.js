// Turns the 6 scenarios + the chosen prompt version into 6 conversation "states".
// Each state flows around the conversation loop until the call ends.
const pv = $('Load Prompt Version').first().json;
if (!pv || !pv.system_prompt) throw new Error('Prompt version not found in prompt_versions. Use v1 or v2.');

const today = $now.setZone('America/Chicago').startOf('day');
const fmt = d => d.toFormat('MMMM d, yyyy');

// Firm prompt placeholders: today's date and the "about 21 months ago" urgency cutoff (v2 only).
const agentSystem = pv.system_prompt
  .replaceAll('{{today}}', today.toFormat('cccc, MMMM d, yyyy'))
  .replaceAll('{{sol_alert_date}}', fmt(today.minus({ months: 21 })));

// One batch id per Simulator run, so a run of all 6 scenarios can be grouped later.
const batchId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
  const r = (Math.random() * 16) | 0;
  return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
});

return $('Load Scenarios').all()
  .map(i => i.json)
  .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  .map(s => ({
    json: {
      batch_id: batchId,
      prompt_version: pv.version,
      scenario_id: s.id,
      scenario_name: s.name,
      agent_system: agentSystem,
      // {{days_ago:N}} keeps dates relative to today (scenario C is always ~5 days from the 2-year mark).
      caller_persona: s.caller_persona.replace(/\{\{days_ago:(\d+)\}\}/g, (_, n) => fmt(today.minus({ days: Number(n) }))),
      transcript: [],
      turns: 0,
      done: false,
      ended_reason: null,
      pending_note: null,
    },
  }));
