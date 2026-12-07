// __COMMON__

// Builds the pass/fail matrix (scenarios down, rubric checks across) per prompt version,
// plus a v1 vs v2 comparison. ?version=v1 shows one version; no parameter shows both side by side.
const q = $('Report Webhook').first().json.query || {};
const rows = $input.all().map(i => i.json).filter(r => r.scenario_id);
const versions = [...new Set(rows.map(r => r.prompt_version))].sort();
const show = q.version && versions.includes(q.version) ? [q.version] : versions;
const scenarios = [...new Map(rows.sort((a, b) => a.sort_order - b.sort_order).map(r => [r.scenario_id, r])).values()];
const get = (v, s) => rows.find(r => r.prompt_version === v && r.scenario_id === s);

const cell = res => res === 'pass' ? '<span class="c pass">✓</span>' : res === 'fail' ? '<span class="c fail">✗</span>' : '<span class="c na">–</span>';

function matrix(v) {
  const vr = scenarios.map(s => get(v, s.scenario_id));
  const passedN = vr.filter(r => r && r.passed).length;
  const body = scenarios.map(s => {
    const r = get(v, s.scenario_id);
    if (!r) return `<tr><td class="l">${esc(s.scenario_name)}</td><td colspan="${CHECK_COLS.length + 2}" class="sub">not run</td></tr>`;
    const checks = r.checks || {};
    return `<tr><td class="l"><a href="?run=${esc(r.run_id)}" title="Open transcript">${esc(r.scenario_name)}</a></td>`
      + CHECK_COLS.map(([k, label]) => `<td title="${esc(label)}: ${esc((checks[k] || {}).detail || '')}">${cell((checks[k] || {}).result)}</td>`).join('')
      + `<td class="score">${r.overall_score}</td><td><span class="pill ${r.passed ? 'pass' : 'fail'}">${r.passed ? 'PASS' : 'FAIL'}</span></td></tr>`;
  }).join('');
  return `<section class="card"><div class="cardhead"><h2>Prompt ${esc(v)}</h2><span class="big ${passedN === scenarios.length ? 'ok' : 'bad'}">${passedN}/${scenarios.length} scenarios passed</span></div>
<table><thead><tr><th class="l">Scenario</th>${CHECK_COLS.map(([, l]) => `<th>${esc(l)}</th>`).join('')}<th>Score</th><th>Result</th></tr></thead><tbody>${body}</tbody></table>
<div class="legend">✓ pass · ✗ fail · – not applicable to this scenario · click a scenario for its transcript and the judge's evidence</div></section>`;
}

let compare = '';
if (!q.version && versions.includes('v1') && versions.includes('v2')) {
  const tr = scenarios.map(s => {
    const a = get('v1', s.scenario_id), b = get('v2', s.scenario_id);
    const fmt = r => r ? `<span class="pill ${r.passed ? 'pass' : 'fail'}">${r.passed ? 'PASS' : 'FAIL'}</span> <span class="score">${r.overall_score}</span>` : '–';
    const d = a && b ? b.overall_score - a.overall_score : null;
    return `<tr><td>${esc(s.scenario_name)}</td><td>${fmt(a)}</td><td>${fmt(b)}</td><td class="${d > 0 ? 'delta' : ''}">${d === null ? '' : d > 0 ? '+' + d : d === 0 ? '·' : d}</td></tr>`;
  }).join('');
  compare = `<section class="card" style="margin-bottom:20px"><div class="cardhead"><h2>v1 → v2 comparison</h2><span class="sub">latest scored run per scenario</span></div>
<table class="cmp"><thead><tr><th>Scenario</th><th>v1 (baseline)</th><th>v2 (root-cause fix)</th><th>Δ score</th></tr></thead><tbody>${tr}</tbody></table></section>`;
}

const nav = ['', ...versions].map(v => `<a class="${(q.version || '') === v ? 'on' : ''}" href="?${v ? 'version=' + v : ''}">${v || 'Compare'}</a>`).join('');
const body = `<header><div><h1>Intake Evals <span class="demo">SYNTHETIC DATA</span></h1>
<div class="sub">Scorecard for <b>Intake Agent (demo)</b>, the AI phone intake agent of a fictional firm, Hartwell Injury Law · 6 simulated calls per prompt version · graded by an LLM judge against a 9-check rubric</div></div><nav class="nav">${nav}</nav></header>
${rows.length ? compare + `<div class="grid">${show.map(matrix).join('')}</div>` : '<div class="card empty">No scored runs yet. Run "Intake Evals – Simulator" first.</div>'}`;

return [{ json: { html: page('Intake Evals · Scorecard', body) } }];
