// __RUBRIC__

// Strictly validates the judge's JSON. Invalid output is routed to one retry.
// overall_score / passed are recomputed from the checks so the scorecard is always consistent.
const SOURCE = '__SOURCE__';
const ctx = $(SOURCE).all();

function validate(text, applicable) {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('no JSON object found');
  const o = JSON.parse(t.slice(a, b + 1));
  if (!o.checks || typeof o.checks !== 'object') throw new Error('missing "checks" object');
  if (!Array.isArray(o.failure_tags)) throw new Error('"failure_tags" must be an array');
  if (typeof o.judge_notes !== 'string') throw new Error('"judge_notes" must be a string');

  const checks = {};
  for (const name of CHECK_NAMES) {
    const c = o.checks[name];
    if (!c) throw new Error(`missing check "${name}"`);
    const result = String(c.result || '').toLowerCase();
    if (!['pass', 'fail', 'n/a'].includes(result)) throw new Error(`check "${name}" has invalid result "${c.result}"`);
    const graded = applicable.includes(name);
    if (graded && result === 'n/a') throw new Error(`check "${name}" is applicable but was marked n/a`);
    if (graded && !String(c.evidence || '').trim()) throw new Error(`check "${name}" has no evidence quote`);
    checks[name] = graded ? { ...c, result } : { result: 'n/a', evidence: '', detail: 'Not applicable to this scenario.' };
  }

  const graded = applicable.filter(n => CHECK_NAMES.includes(n));
  const passes = graded.filter(n => checks[n].result === 'pass').length;
  return {
    overall_score: graded.length ? Math.round((100 * passes) / graded.length) : 0,
    passed: passes === graded.length,
    checks,
    failure_tags: o.failure_tags.map(String),
    judge_notes: o.judge_notes,
  };
}

return $input.all().map((res, i) => {
  const c = ctx[i].json;
  const attempt = (c.attempt || 0) + 1;
  const content = Array.isArray(res.json.content) ? res.json.content : [];
  const text = content.filter(b => b.type === 'text').map(b => b.text).join('');
  try {
    const score = validate(text, c.applicable);
    return { json: { run_id: c.run_id, scenario_id: c.scenario_id, prompt_version: c.prompt_version, valid: true, attempt, score } };
  } catch (e) {
    return { json: { ...c, valid: false, attempt, error: e.message, raw: text.slice(0, 6000) } };
  }
});
