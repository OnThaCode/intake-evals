"""Dev helper: push scenarios + prompt_versions from the migration file into Supabase through a
temporary n8n webhook workflow (create -> call -> delete). The SQL file stays the source of truth."""
import json, re, time, uuid, urllib.request, pathlib
from deploy import api, BASE
sql = (pathlib.Path(__file__).parent.parent / "supabase/migrations/001_intake_evals.sql").read_text(encoding="utf-8")
scen = [dict(id=m[0], name=m[1], caller_persona=m[2], expected_behaviors=json.loads(m[3]))
        for m in re.findall(r"\(\s*'(\w+)',\s*'([^']*)',\s*\$p\$(.*?)\$p\$,\s*\$j\$(.*?)\$j\$::jsonb", sql, re.S)]
prompts = [dict(version=v, system_prompt=re.search(rf"\${v}\$(.*?)\${v}\$", sql, re.S).group(1)) for v in ("v1", "v2")]
assert len(scen) == 6 and all(p["system_prompt"] for p in prompts)
S = {"supabaseApi": {"id": "BYtPfK65hgXJUgv7", "name": "Supabase account"}}
path = "intake-evals-sync-" + uuid.uuid4().hex[:10]
def upd(name, table, key, pos):
    return {"id": str(uuid.uuid4()), "name": name, "type": "n8n-nodes-base.supabase", "typeVersion": 1, "position": pos, "credentials": S,
            "parameters": {"operation": "update", "tableId": table, "filterType": "string", "filterString": f"={key}=eq.{{{{ $json.{key} }}}}", "dataToSend": "autoMapInputData"}}
def split(name, field, pos):
    return {"id": str(uuid.uuid4()), "name": name, "type": "n8n-nodes-base.code", "typeVersion": 2, "position": pos,
            "parameters": {"jsCode": f"return $input.first().json.body.{field}.map(j => ({{json: j}}));"}}
wf = {"name": "zz seed sync (temp)", "settings": {"executionOrder": "v1"}, "nodes": [
    {"id": str(uuid.uuid4()), "name": "Hook", "type": "n8n-nodes-base.webhook", "typeVersion": 2, "position": [0, 0], "webhookId": str(uuid.uuid4()),
     "parameters": {"httpMethod": "POST", "path": path, "responseMode": "lastNode", "responseData": "allEntries", "options": {}}},
    split("Prompts", "prompts", [200, -100]), upd("UpdP", "prompt_versions", "version", [400, -100]),
    split("Scen", "scenarios", [200, 100]), upd("UpdS", "scenarios", "id", [400, 100])],
    "connections": {"Hook": {"main": [[{"node": "Prompts", "type": "main", "index": 0}, {"node": "Scen", "type": "main", "index": 0}]]},
                    "Prompts": {"main": [[{"node": "UpdP", "type": "main", "index": 0}]]},
                    "Scen": {"main": [[{"node": "UpdS", "type": "main", "index": 0}]]}}}
wid = api("POST", "/workflows", wf)["id"]
try:
    api("POST", f"/workflows/{wid}/activate")
    import time; time.sleep(2)
    req = urllib.request.Request(BASE.removesuffix("/api/v1") + "/webhook/" + path, method="POST",
                                 data=json.dumps({"prompts": prompts, "scenarios": scen}).encode(), headers={"Content-Type": "application/json"})
    out = json.loads(urllib.request.urlopen(req, timeout=60).read())
    print("updated rows:", [r.get("id") or r.get("version") for r in out])
finally:
    api("POST", f"/workflows/{wid}/deactivate")
    for _ in range(10):
        try:
            api("DELETE", f"/workflows/{wid}"); break
        except SystemExit:
            time.sleep(3)
