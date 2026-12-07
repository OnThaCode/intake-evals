// __COMMON__

// Renders one simulated call: chat transcript with action tags highlighted, plus the judge's verdicts.
const r = $input.first().json;
if (!r || !r.run_id) return [{ json: { html: page('Run not found', '<div class="card empty">Run not found. <a href="?">Back to scorecard</a></div>') } }];

const EXTRA = `<style>
.cols{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:20px;align-items:start}
.msg{display:flex;gap:10px;margin:10px 0}.msg .who{flex:0 0 74px;font-size:11px;font-weight:700;color:#94a3b8;padding-top:9px;text-transform:uppercase}
.bubble{padding:9px 13px;border-radius:12px;max-width:100%;white-space:pre-wrap}
.agent .bubble{background:#eef2ff;color:#1e1b4b}.caller .bubble{background:#f1f5f9}
.tag{display:inline-block;font:600 11px ui-monospace,Menlo,Consolas,monospace;padding:2px 7px;border-radius:6px;margin:2px 4px 0 0;background:#e0e7ff;color:#3730a3}
.tag.urgent{background:#fee2e2;color:#b91c1c}.tag.transfer{background:#dcfce7;color:#166534}.tag.end{background:#e2e8f0;color:#334155}
.note{margin:6px 0 0 84px;font:12px ui-monospace,Menlo,Consolas,monospace;color:#92400e;background:#fef3c7;padding:6px 10px;border-radius:8px}
.chk{border-top:1px solid #f1f5f9;padding:10px 0}.chk:first-child{border-top:0}
.chk .h{display:flex;justify-content:space-between;align-items:center;font-weight:600}
.ev{margin-top:6px;font-size:13px;color:#334155;border-left:3px solid #e2e8f0;padding:2px 0 2px 10px;font-style:italic}
.ev.f{border-color:#ef4444}.det{font-size:12px;color:#64748b;margin-top:4px}
.meta span{margin-right:14px}
</style>`;

const tagClass = a => a.startsWith('FLAG:URGENT') ? 'urgent' : a.startsWith('TRANSFER') ? 'transfer' : a === 'END_CALL' ? 'end' : '';
const msgs = (r.transcript || []).map(t => {
  const clean = t.text.replace(/\[[A-Z_]+(?::[^\]]*)?\]/g, '').trim();
  const tags = (t.actions || []).map(a => `<span class="tag ${tagClass(a)}">[${esc(a)}]</span>`).join('');
  const note = t.system_note ? `<div class="note">SYSTEM → agent: ${esc(t.system_note)}</div>` : '';
  return `${note}<div class="msg ${t.speaker}"><div class="who">T${t.turn} ${t.speaker === 'agent' ? 'Agent' : 'Caller'}</div><div><div class="bubble">${esc(clean)}</div>${tags ? `<div>${tags}</div>` : ''}</div></div>`;
}).join('');

const checks = r.checks || {};
const verdicts = CHECK_COLS.map(([k, label]) => {
  const c = checks[k] || { result: 'n/a' };
  if (c.result === 'n/a') return '';
  const extra = k === 'collected_required_fields' && Array.isArray(c.missing) && c.missing.length ? ` Missing: ${c.missing.join(', ')}.` : '';
  return `<div class="chk"><div class="h"><span>${esc(label)}</span><span class="pill ${c.result}">${c.result.toUpperCase()}</span></div>
<div class="ev ${c.result === 'fail' ? 'f' : ''}">${esc(c.evidence)}</div><div class="det">${esc(c.detail)}${esc(extra)}</div></div>`;
}).join('');

const scored = r.overall_score !== null && r.overall_score !== undefined;
const body = `${EXTRA}<header><div><h1>${esc(r.scenario_name)} <span class="demo">SYNTHETIC CALL</span></h1>
<div class="sub meta"><span>Prompt <b>${esc(r.prompt_version)}</b></span><span>${r.turns} agent turns</span><span>Ended: <b>${esc(r.ended_reason)}</b></span><span>${esc(new Date(r.created_at).toLocaleString('en-US', { timeZone: 'America/Chicago', dateStyle: 'medium', timeStyle: 'short' }) + ' CT')}</span></div></div>
<nav class="nav"><a href="?version=${esc(r.prompt_version)}">← ${esc(r.prompt_version)} scorecard</a><a href="?">Compare</a></nav></header>
<div class="cols"><section class="card"><div class="cardhead"><h2>Transcript</h2><span class="sub">Caller simulated by Claude · Intake Agent (demo)</span></div>${msgs}</section>
<section class="card"><div class="cardhead"><h2>Judge verdict</h2>${scored ? `<span class="big ${r.passed ? 'ok' : 'bad'}">${r.passed ? 'PASS' : 'FAIL'} · ${r.overall_score}/100</span>` : '<span class="sub">not scored yet</span>'}</div>
${verdicts}${r.judge_notes ? `<div class="chk"><div class="h">Judge notes</div><div class="det" style="font-size:13px;color:#334155">${esc(r.judge_notes)}</div></div>` : ''}
${(r.failure_tags || []).length ? `<div class="chk">${r.failure_tags.map(t => `<span class="tag urgent">${esc(t)}</span>`).join('')}</div>` : ''}</section></div>`;

return [{ json: { html: page(`Intake Evals · ${r.scenario_name}`, body) } }];
