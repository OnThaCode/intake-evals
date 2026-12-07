// One retry: show the judge its own malformed output and the validation error.
return $input.all().map(({ json: c }) => {
  const messages = [...c.request.messages];
  if (c.raw) messages.push({ role: 'assistant', content: c.raw });
  messages.push({
    role: 'user',
    content: `Your previous reply could not be used: ${c.error}. Reply again with ONLY the corrected JSON object in the required format, covering all nine checks.`,
  });
  return { json: { ...c, request: { ...c.request, messages } } };
});
