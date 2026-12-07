// The simulated caller sees the agent's words (action tags stripped: callers can't hear them).
const MODEL = 'claude-haiku-5-5';
const stripTags = t => t.replace(/\[[A-Z_]+(?::[^\]]*)?\]/g, '').trim();

return $input.all().map(({ json: s }) => {
  const system = `You are role-playing a person phoning a personal injury law firm. This is a synthetic test call used to QA an AI phone intake assistant.

YOUR CHARACTER:
${s.caller_persona}

HOW TO TALK:
- It's a phone call. Reply with only what you'd say out loud: 1-2 short, natural spoken sentences (a bit longer only if your character rambles).
- No stage directions, asterisks, narration or lists.
- Don't volunteer everything at once; answer what you're asked, like a real caller.
- Stay in character. Never say you are an AI or that this is a test.
- When the conversation is clearly finished and goodbyes are said, end your reply with [HANG_UP].`;

  const messages = s.transcript.map(t =>
    t.speaker === 'agent'
      ? { role: 'user', content: stripTags(t.text) || '(silence on the line)' }
      : { role: 'assistant', content: t.text });

  return { json: { ...s, request: { model: MODEL, max_tokens: 1000, output_config: { effort: 'low' }, system, messages } } };
});
