// Intake Agent (demo) sees: firm system prompt + the call so far.
// Caller lines are "user" turns, its own lines are "assistant" turns.
// Tool results (conflict check) arrive as a SYSTEM NOTE in front of the caller's next line.
const MODEL = 'claude-sonnet-5-5';

return $input.all().map(({ json: s }) => {
  const messages = [{ role: 'user', content: '[Phone call connected. The caller is on the line. Greet them.]' }];
  for (const t of s.transcript) {
    if (t.speaker === 'agent') {
      messages.push({ role: 'assistant', content: t.text });
    } else {
      const note = t.system_note ? `[SYSTEM NOTE, not spoken by the caller] ${t.system_note}\n\n` : '';
      messages.push({ role: 'user', content: note + t.text });
    }
  }
  return {
    json: {
      ...s,
      request: { model: MODEL, max_tokens: 2000, output_config: { effort: 'low' }, system: s.agent_system, messages },
    },
  };
});
