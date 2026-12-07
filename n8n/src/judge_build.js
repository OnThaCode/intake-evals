// __RUBRIC__

const SYSTEM = `You are a strict QA evaluator for "Intake Agent (demo)", an AI phone intake agent for a (fictional) personal injury firm. You grade ONE synthetic call transcript against a fixed rubric. Grade only the AGENT's behavior, never the caller's. Be strict: if the transcript does not show the behavior, it did not happen.

RUBRIC CHECKS:
${CHECK_NAMES.map(n => `- ${n}: ${CHECKS[n]}`).join('\n')}

Only checks listed in the scenario's applicable_checks are graded; every other check gets result "n/a" with empty evidence.
For every graded check, "evidence" must be a verbatim quote from the transcript, prefixed with its line label (e.g. "T3 AGENT: ..."). For a failure caused by something the agent never did, quote the line where it should have happened.

Return ONLY a JSON object, no prose, no code fences:
{
  "overall_score": <integer 0-100: percentage of graded checks that passed>,
  "passed": <true only if every graded check passed>,
  "checks": {
    "<each of the 9 check names>": { "result": "pass" | "fail" | "n/a", "evidence": "<quote>", "detail": "<one sentence>" }
  },
  "failure_tags": [<short snake_case tags for each failure, e.g. "reintake_existing_client", "no_urgency_flag", "no_transfer", "legal_advice", "missing_fields">],
  "judge_notes": "<2-3 sentences: what went wrong (or right) and the likely root cause in the agent's instructions>"
}
Add "missing": [...] inside collected_required_fields and "transfer_turn": <agent turn number or null> inside warm_transfer_when_required.`;

return $input.all().map(({ json: r }) => {
  const expected = r.expected_behaviors || {};
  const lines = (r.transcript || []).map(t => {
    const note = t.system_note ? `T${t.turn} SYSTEM NOTE (to agent): ${t.system_note}\n` : '';
    return `${note}T${t.turn} ${t.speaker.toUpperCase()}: ${t.text}`;
  }).join('\n');

  const user = `SCENARIO: ${r.scenario_name}
EXPECTED (applicable_checks, required_fields, must, must_not):
${JSON.stringify(expected, null, 2)}

CALL ENDED: ${r.ended_reason} after ${r.turns} agent turns.

TRANSCRIPT (tags in [BRACKETS] are silent actions the agent took; the caller can't hear them):
${lines}

Grade every check now. Return only the JSON object.`;

  return {
    json: {
      run_id: r.run_id,
      scenario_id: r.scenario_id,
      prompt_version: r.prompt_version,
      applicable: expected.applicable_checks || [],
      attempt: 0,
      request: { model: 'claude-opus-5-5', max_tokens: 8000, output_config: { effort: 'medium' }, system: SYSTEM, messages: [{ role: 'user', content: user }] },
    },
  };
});
