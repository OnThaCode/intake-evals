// Map to the scores table. If the retry also failed, store an explicit judge error (never silently pass).
return $input.all().map(({ json: c }) => ({
  json: c.valid
    ? { run_id: c.run_id, ...c.score, judge_attempts: c.attempt }
    : {
        run_id: c.run_id,
        overall_score: 0,
        passed: false,
        checks: {},
        failure_tags: ['judge_invalid_json'],
        judge_notes: `Judge output was invalid after ${c.attempt} attempts: ${c.error}`,
        judge_attempts: c.attempt,
      },
}));
