"""Create or update the Intake Evals workflows in n8n via the public API, then publish them.
Reads N8N_API_URL / N8N_API_KEY from the environment (falls back to ~/.claude.json n8n-mcp config).
"""
import json, os, pathlib, subprocess, sys, urllib.request, urllib.error

HERE = pathlib.Path(__file__).parent


def cfg():
    url, key = os.environ.get("N8N_API_URL"), os.environ.get("N8N_API_KEY")
    if not (url and key):
        env = json.load(open(pathlib.Path.home() / ".claude.json", encoding="utf-8"))["mcpServers"]["n8n-mcp"]["env"]
        url, key = env["N8N_API_URL"], env["N8N_API_KEY"]
    return url.rstrip("/") + "/api/v1", key


BASE, KEY = cfg()


def api(method, path, body=None):
    req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"X-N8N-API-KEY": KEY, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{method} {path} -> {e.code}: {e.read().decode()[:600]}")


def upsert(wf):
    existing = {w["name"]: w["id"] for w in api("GET", "/workflows?limit=250")["data"]}
    body = {k: wf[k] for k in ("name", "nodes", "connections", "settings")}
    if wf["name"] in existing:
        wid = existing[wf["name"]]
        api("PUT", f"/workflows/{wid}", body)
    else:
        wid = api("POST", "/workflows", body)["id"]
    try:
        api("POST", f"/workflows/{wid}/activate")
        state = "published"
    except SystemExit as e:
        state = f"not published ({str(e)[:160]})"
    print(f"{wf['name']}: {wid} [{state}]")
    return wid


def load(name):
    return json.load(open(HERE / "workflows" / name, encoding="utf-8"))


if __name__ == "__main__":
    subprocess.run([sys.executable, str(HERE / "build.py"), "JUDGE_ID"], check=True, capture_output=True)
    judge_id = upsert(load("judge.json"))
    subprocess.run([sys.executable, str(HERE / "build.py"), judge_id], check=True)
    upsert(load("simulator.json"))
    upsert(load("report.json"))
