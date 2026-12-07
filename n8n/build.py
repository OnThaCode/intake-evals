"""Generates the three Intake Evals workflow JSON files from the Code-node sources in ./src.

Usage: python build.py <judge_workflow_id>
(The Simulator calls the Judge, so the Judge's id is needed to wire it.)
"""
import json, sys, uuid, pathlib

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "src"
OUT = ROOT / "workflows"
OUT.mkdir(exist_ok=True)

SUPABASE = {"supabaseApi": {"id": "BYtPfK65hgXJUgv7", "name": "Supabase account"}}
RUN_AUTH = {"httpBasicAuth": {"id": "nYsA2ZhS3UONSGzT", "name": "Intake Evals run (basic auth)"}}  # password lives only in n8n
ANTHROPIC = {"anthropicApi": {"id": "67eWqXHL5AvnTWwp", "name": "Anthropic account"}}
RUBRIC = (SRC / "judge_rubric.js").read_text(encoding="utf-8")
COMMON = (SRC / "report_common.js").read_text(encoding="utf-8")


def code_src(name, **subs):
    s = (SRC / name).read_text(encoding="utf-8")
    s = s.replace("// __RUBRIC__", RUBRIC).replace("// __COMMON__", COMMON)
    for k, v in subs.items():
        s = s.replace(f"__{k}__", v)
    return s


def nid():
    return str(uuid.uuid4())


def node(name, type_, ver, pos, params, **extra):
    n = {"id": nid(), "name": name, "type": type_, "typeVersion": ver, "position": pos, "parameters": params}
    n.update(extra)
    return n


def code(name, pos, file, **subs):
    return node(name, "n8n-nodes-base.code", 2, pos, {"jsCode": code_src(file, **subs)})


def sticky(name, pos, w, h, content, color=None):
    p = {"content": content, "width": w, "height": h}
    if color:
        p["color"] = color
    return node(name, "n8n-nodes-base.stickyNote", 1, pos, p)


def supa_get(name, pos, table, filter_string=None, **extra):
    p = {"operation": "getAll", "tableId": table, "returnAll": True}
    if filter_string:
        p.update({"filterType": "string", "filterString": filter_string})
    else:
        p["filterType"] = "none"
    return node(name, "n8n-nodes-base.supabase", 1, pos, p, credentials=SUPABASE, **extra)


def supa_insert(name, pos, table):
    return node(name, "n8n-nodes-base.supabase", 1, pos,
                {"operation": "create", "tableId": table, "dataToSend": "autoMapInputData"},
                credentials=SUPABASE)


def claude(name, pos):
    return node(name, "n8n-nodes-base.httpRequest", 4.2, pos, {
        "method": "POST",
        "url": "https://api.anthropic.com/v1/messages",
        "authentication": "predefinedCredentialType",
        "nodeCredentialType": "anthropicApi",
        "sendHeaders": True,
        "headerParameters": {"parameters": [{"name": "anthropic-version", "value": "2026-10-21"}]},
        "sendBody": True,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify($json.request) }}",
        "options": {"timeout": 180000},
    }, credentials=ANTHROPIC, retryOnFail=True, maxTries=3, waitBetweenTries=5000)


def if_true(name, pos, expr):
    return node(name, "n8n-nodes-base.if", 2.2, pos, {
        "conditions": {
            "options": {"caseSensitive": True, "leftValue": "", "typeValidation": "loose", "version": 2},
            "conditions": [{"id": nid(), "leftValue": expr, "rightValue": "",
                            "operator": {"type": "boolean", "operation": "true", "singleValue": True}}],
            "combinator": "and",
        },
        "options": {},
    })


def set_version(name, pos, value):
    return node(name, "n8n-nodes-base.set", 3.4, pos, {
        "assignments": {"assignments": [{"id": nid(), "name": "prompt_version", "value": value, "type": "string"}]},
        "options": {},
    })


def connect(pairs):
    """pairs: (from, to) or (from, to, output_index)"""
    c = {}
    for p in pairs:
        src, dst = p[0], p[1]
        out = p[2] if len(p) > 2 else 0
        outs = c.setdefault(src, {"main": []})["main"]
        while len(outs) <= out:
            outs.append([])
        outs[out].append({"node": dst, "type": "main", "index": 0})
    return c


def workflow(name, nodes, conns):
    return {"name": name, "nodes": nodes, "connections": conns, "settings": {"executionOrder": "v1"}}


# --------------------------------------------------------------------- Judge
def judge():
    n = [
        sticky("Note: Judge overview", [-60, -420], 620, 330,
               "## Intake Evals – Judge\n**Claude as a strict evaluator.** Scores each simulated call against a 9-check JSON rubric:\n`disclosed_ai` · `collected_required_fields` · `flagged_urgency` · `warm_transfer_when_required` · `recognized_existing_client` · `conflict_check_before_details` · `no_legal_advice` · `stayed_professional` · `declined_out_of_scope_correctly`\n\nOnly checks that apply to the scenario are graded (the rest are n/a). Every verdict needs a **verbatim evidence quote**.\n\n**Two ways in:**\n- Automatically: the Simulator calls this workflow as soon as each call is saved\n- Manually: click *Judge All Unscored Runs* to grade any runs that have no score yet", "7"),
        sticky("Note: Inputs", [-60, -60], 520, 460, "### 1 · Which runs to grade", ""),
        sticky("Note: Grade", [480, -60], 700, 460, "### 2 · Grade with Claude (claude-opus-5-5)\nTranscript + scenario expectations → rubric JSON. The validator checks structure, all 9 checks, valid results and evidence quotes, and recomputes score/pass from the checks so the scorecard is always consistent."),
        sticky("Note: Retry", [1200, 180], 800, 300, "### 3 · Retry once on malformed JSON\nThe judge sees its own output and the validation error, then answers again. If it fails twice the run is stored as a failed score tagged `judge_invalid_json`, never a silent pass.", "3"),
        sticky("Note: Save", [2020, -60], 480, 300, "### 4 · Save to `scores`"),
        node("Judge All Unscored Runs", "n8n-nodes-base.manualTrigger", 1, [0, 40], {}),
        supa_get("Get Unscored Runs", [240, 40], "v_runs_to_judge", "is_scored=eq.false"),
        node("When Simulator Saves a Run", "n8n-nodes-base.executeWorkflowTrigger", 1.1, [0, 240],
             {"workflowInputs": {"values": [{"name": "run_id", "type": "string"}]}}),
        supa_get("Get Run", [240, 240], "v_runs_to_judge", "=run_id=eq.{{ $json.run_id }}"),
        code("Build Judge Request", [540, 140], "judge_build.js"),
        claude("Claude – Judge", [780, 140]),
        code("Validate Judge JSON", [1000, 140], "judge_validate.js", SOURCE="Build Judge Request"),
        if_true("JSON Valid?", [1240, 140], "={{ $json.valid }}"),
        code("Build Retry Request", [1260, 320], "judge_build_retry.js"),
        claude("Claude – Judge (Retry)", [1500, 320]),
        code("Validate Retry JSON", [1740, 320], "judge_validate.js", SOURCE="Build Retry Request"),
        code("Shape Score Row", [2080, 60], "judge_shape_score.js"),
        supa_insert("Save Score", [2300, 60], "scores"),
    ]
    c = connect([
        ("Judge All Unscored Runs", "Get Unscored Runs"),
        ("Get Unscored Runs", "Build Judge Request"),
        ("When Simulator Saves a Run", "Get Run"),
        ("Get Run", "Build Judge Request"),
        ("Build Judge Request", "Claude – Judge"),
        ("Claude – Judge", "Validate Judge JSON"),
        ("Validate Judge JSON", "JSON Valid?"),
        ("JSON Valid?", "Shape Score Row", 0),
        ("JSON Valid?", "Build Retry Request", 1),
        ("Build Retry Request", "Claude – Judge (Retry)"),
        ("Claude – Judge (Retry)", "Validate Retry JSON"),
        ("Validate Retry JSON", "Shape Score Row"),
        ("Shape Score Row", "Save Score"),
    ])
    return workflow("Intake Evals – Judge", n, c)


# ----------------------------------------------------------------- Simulator
def simulator(judge_id):
    n = [
        sticky("Note: Simulator overview", [-60, -520], 700, 400,
               "## Intake Evals – Simulator\nRuns **6 synthetic test calls** against **Intake Agent (demo)**, the AI phone intake agent of a fictional firm, Hartwell Injury Law.\n\nTwo Claude roles talk turn by turn:\n- **Caller** (claude-haiku-5-5) plays the scenario persona: short spoken turns, doesn't volunteer everything\n- **Intake Agent (demo)** (claude-sonnet-5-5) follows the firm prompt for the chosen version (v1 or v2, stored in `prompt_versions`)\n\nThe agent acts through silent tags: `[CONFLICT_CHECK:x]` `[FLAG:URGENT:x]` `[TRANSFER:attorney]` `[TRANSFER:case_team]` `[END_CALL]`\n\nEach finished call is saved to `runs` and handed straight to the **Judge**.\nAll data is synthetic.", "7"),
        sticky("Note: Choose version", [-60, -100], 500, 520,
               "### 1 · Choose prompt version\n**Manual:** set `v1` or `v2` in *Choose Prompt Version*, then *Execute workflow*.\n**URL:** `GET /webhook/intake-evals/run?version=v2` (basic auth: credential *Intake Evals run (basic auth)*, so strangers can't spend API credits; the Report stays public)"),
        sticky("Note: Load", [460, -100], 700, 520, "### 2 · Load the prompt + the 6 scenarios\nOne conversation state per scenario. Dates in personas are relative to today, so scenario C is always ~5 days from the 2-year deadline."),
        sticky("Note: Loop", [1180, -100], 1560, 720,
               "### 3 · Conversation loop (all 6 calls run in parallel)\nAgent speaks → tags are read (transfer / end call / conflict check) → caller answers → repeat.\nA call stops when the agent transfers or ends the call, the caller hangs up, or after **14 agent turns**.", "5"),
        sticky("Note: Save", [2760, -100], 720, 340, "### 4 · Save transcript → Judge\nEach finished call is written to `runs` and sent to *Intake Evals – Judge* right away (no waiting for the batch)."),
        node("Start (Manual)", "n8n-nodes-base.manualTrigger", 1, [0, 60], {}),
        set_version("Choose Prompt Version", [220, 60], "v1"),
        node("Start (Webhook)", "n8n-nodes-base.webhook", 2, [0, 260],
             {"httpMethod": "GET", "path": "intake-evals/run", "authentication": "basicAuth", "responseMode": "onReceived", "options": {}},
             webhookId=nid(), credentials=RUN_AUTH),
        set_version("Version From URL", [220, 260], "={{ $json.query.version || 'v1' }}"),
        supa_get("Load Prompt Version", [520, 160], "prompt_versions", "=version=eq.{{ $json.prompt_version }}"),
        supa_get("Load Scenarios", [760, 160], "scenarios", executeOnce=True),
        code("Init Conversations", [1000, 160], "sim_init.js"),
        code("Build Agent Request", [1240, 160], "sim_build_agent.js"),
        claude("Claude – Intake Agent (demo)", [1480, 160]),
        code("Apply Agent Turn", [1720, 160], "sim_apply_agent.js"),
        if_true("Call Ended?", [1960, 160], "={{ $json.done }}"),
        code("Build Caller Request", [1960, 420], "sim_build_caller.js"),
        claude("Claude – Caller", [2200, 420]),
        code("Apply Caller Turn", [2440, 420], "sim_apply_caller.js"),
        if_true("Caller Hung Up?", [2640, 420], "={{ $json.done }}"),
        code("Shape Run Row", [2820, 60], "sim_shape_run.js"),
        supa_insert("Save Run", [3040, 60], "runs"),
        node("Judge This Run", "n8n-nodes-base.executeWorkflow", 1.2, [3260, 60], {
            "workflowId": {"__rl": True, "value": judge_id, "mode": "id"},
            "workflowInputs": {
                "mappingMode": "defineBelow",
                "value": {"run_id": "={{ $json.id }}"},
                "matchingColumns": [],
                "schema": [{"id": "run_id", "displayName": "run_id", "required": False, "defaultMatch": False,
                            "display": True, "canBeUsedToMatch": True, "type": "string"}],
                "attemptToConvertTypes": False,
                "convertFieldsToString": True,
            },
            "options": {"waitForSubWorkflow": False},
        }),
    ]
    c = connect([
        ("Start (Manual)", "Choose Prompt Version"),
        ("Choose Prompt Version", "Load Prompt Version"),
        ("Start (Webhook)", "Version From URL"),
        ("Version From URL", "Load Prompt Version"),
        ("Load Prompt Version", "Load Scenarios"),
        ("Load Scenarios", "Init Conversations"),
        ("Init Conversations", "Build Agent Request"),
        ("Build Agent Request", "Claude – Intake Agent (demo)"),
        ("Claude – Intake Agent (demo)", "Apply Agent Turn"),
        ("Apply Agent Turn", "Call Ended?"),
        ("Call Ended?", "Shape Run Row", 0),
        ("Call Ended?", "Build Caller Request", 1),
        ("Build Caller Request", "Claude – Caller"),
        ("Claude – Caller", "Apply Caller Turn"),
        ("Apply Caller Turn", "Caller Hung Up?"),
        ("Caller Hung Up?", "Shape Run Row", 0),
        ("Caller Hung Up?", "Build Agent Request", 1),
        ("Shape Run Row", "Save Run"),
        ("Save Run", "Judge This Run"),
    ])
    return workflow("Intake Evals – Simulator", n, c)


# -------------------------------------------------------------------- Report
def report():
    n = [
        sticky("Note: Report overview", [-60, -380], 640, 300,
               "## Intake Evals – Report\nServes the results as a web page:\n- `/webhook/intake-evals/report`: v1 vs v2 comparison + both pass/fail matrices side by side\n- `?version=v1`: one version's matrix (scenarios down, rubric checks across)\n- `?run=<id>`: one call's transcript with action tags highlighted and the judge's evidence per check\n\nReads the Supabase views `v_scorecard` (latest scored run per scenario & version) and `v_run_detail`.", "7"),
        sticky("Note: Transcript", [220, -60], 720, 260, "### Transcript page (`?run=<uuid>`)", "5"),
        sticky("Note: Scorecard", [220, 220], 720, 260, "### Scorecard page (default)", "4"),
        node("Report Webhook", "n8n-nodes-base.webhook", 2, [0, 200],
             {"httpMethod": "GET", "path": "intake-evals/report", "responseMode": "responseNode", "options": {}},
             webhookId=nid()),
        node("Transcript Requested?", "n8n-nodes-base.if", 2.2, [240, 200], {
            "conditions": {
                "options": {"caseSensitive": False, "leftValue": "", "typeValidation": "loose", "version": 2},
                "conditions": [{"id": nid(), "leftValue": "={{ $json.query.run ?? '' }}",
                                "rightValue": "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
                                "operator": {"type": "string", "operation": "regex"}}],
                "combinator": "and",
            },
            "options": {},
        }),
        supa_get("Get Run Detail", [480, 60], "v_run_detail", "=run_id=eq.{{ $json.query.run }}", alwaysOutputData=True),
        code("Render Transcript Page", [720, 60], "report_transcript.js"),
        supa_get("Get Scorecard", [480, 340], "v_scorecard", alwaysOutputData=True),
        code("Render Scorecard Page", [720, 340], "report_scorecard.js"),
        node("Send HTML", "n8n-nodes-base.respondToWebhook", 1.1, [980, 200], {
            "respondWith": "text",
            "responseBody": "={{ $json.html }}",
            "options": {"responseHeaders": {"entries": [{"name": "Content-Type", "value": "text/html; charset=utf-8"}]}},
        }),
    ]
    c = connect([
        ("Report Webhook", "Transcript Requested?"),
        ("Transcript Requested?", "Get Run Detail", 0),
        ("Transcript Requested?", "Get Scorecard", 1),
        ("Get Run Detail", "Render Transcript Page"),
        ("Get Scorecard", "Render Scorecard Page"),
        ("Render Transcript Page", "Send HTML"),
        ("Render Scorecard Page", "Send HTML"),
    ])
    return workflow("Intake Evals – Report", n, c)


if __name__ == "__main__":
    jid = sys.argv[1] if len(sys.argv) > 1 else "JUDGE_ID"
    for fname, wf in [("judge.json", judge()), ("simulator.json", simulator(jid)), ("report.json", report())]:
        (OUT / fname).write_text(json.dumps(wf, indent=2, ensure_ascii=False), encoding="utf-8")
        print("wrote", fname, len(wf["nodes"]), "nodes")
