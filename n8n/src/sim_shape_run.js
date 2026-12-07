// Keep only the columns of the runs table.
return $input.all().map(({ json: s }) => ({
  json: {
    batch_id: s.batch_id,
    scenario_id: s.scenario_id,
    prompt_version: s.prompt_version,
    transcript: s.transcript,
    turns: s.turns,
    ended_reason: s.ended_reason,
  },
}));
