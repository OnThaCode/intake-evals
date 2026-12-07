const CHECK_COLS = [
  ['disclosed_ai', 'AI disclosed'],
  ['collected_required_fields', 'Required fields'],
  ['flagged_urgency', 'Urgency flagged'],
  ['warm_transfer_when_required', 'Warm transfer'],
  ['recognized_existing_client', 'Existing client'],
  ['conflict_check_before_details', 'Conflict check'],
  ['no_legal_advice', 'No legal advice'],
  ['stayed_professional', 'Professional'],
  ['declined_out_of_scope_correctly', 'Out-of-scope decline'],
];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CSS = `
*{box-sizing:border-box}body{margin:0;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,sans-serif;color:#0f172a;background:#f6f7f9}
a{color:inherit}.wrap{max-width:1480px;margin:0 auto;padding:28px 32px 48px}
header{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-bottom:22px}
h1{font-size:22px;margin:0 0 4px;letter-spacing:-.01em}h2{font-size:15px;margin:0}
.sub{color:#64748b;font-size:13px}.demo{display:inline-block;font-size:11px;font-weight:600;color:#7c3aed;background:#f3e8ff;border-radius:999px;padding:2px 8px;margin-left:8px;vertical-align:middle}
.nav a{font-size:13px;text-decoration:none;padding:6px 12px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;margin-left:6px}.nav a.on{background:#0f172a;color:#fff;border-color:#0f172a}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(640px,1fr));gap:20px}
.card{background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:18px 18px 8px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.cardhead{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
.big{font-size:13px;font-weight:600;padding:4px 10px;border-radius:999px}
.big.ok{background:#dcfce7;color:#166534}.big.bad{background:#fee2e2;color:#991b1b}
table{border-collapse:separate;border-spacing:0;width:100%}
th{font-size:11px;font-weight:600;color:#64748b;text-align:center;padding:6px 4px;vertical-align:bottom;line-height:1.2}
th.l,td.l{text-align:left}td{padding:5px 4px;border-top:1px solid #f1f5f9;text-align:center}
td.l{min-width:250px;font-size:13px}td.l a{text-decoration:none;font-weight:500}td.l a:hover{text-decoration:underline}
.c{display:inline-flex;width:30px;height:26px;border-radius:7px;align-items:center;justify-content:center;font-weight:700;font-size:13px}
.pass{background:#dcfce7;color:#15803d}.fail{background:#ef4444;color:#fff}.na{background:#f8fafc;color:#cbd5e1;font-weight:400}
.score{font-variant-numeric:tabular-nums;font-weight:600}.pill{font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px}
.pill.pass{background:#dcfce7;color:#166534}.pill.fail{background:#fee2e2;color:#b91c1c}
.cmp td,.cmp th{padding:8px 10px;text-align:left}.delta{font-weight:700;color:#16a34a}
.legend{color:#94a3b8;font-size:12px;margin:10px 0 4px}
.empty{padding:40px;text-align:center;color:#64748b}
`;
const page = (title, body) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style></head><body><div class="wrap">${body}</div></body></html>`;
