# Intake Evals

**A call-simulation and scoring harness for an AI legal-intake voice agent.** It turns test calls into a repeatable test set that catches problems before the firm does.

Six scripted caller personas phone a simulated intake agent. An LLM judge scores every call against a 9-check rubric, and the results land in a pass/fail matrix that you can diff between prompt versions.

> **Everything here is synthetic.** The agent is "Intake Agent (demo)" and works for a fictional firm, Hartwell Injury Law. The callers, names, phone numbers and cases are invented. This project is not affiliated with any real firm, and it is not any vendor's production agent.

![v1 vs v2 scorecard](docs/img/scorecard-compare.png)

## Why this matters for legal intake

A plaintiff firm's phone line is where cases are won or lost before an attorney ever hears about them. An intake agent that sounds fine in a demo can still:

- **Re-intake an existing client.** They get annoyed, and their case team never hears they called.
- **Miss a statute of limitations.** A caller whose two-year window closes in five days gets a "we'll call you back in one business day."
- **Take details before a conflict check.** The firm now holds confidential information from someone adverse to an existing client.
- **Slip into legal advice.** For example, "I'd hold off on talking to the adjuster." The judge caught this exact line during development (see below).
- **Lose its composure** with an angry caller, or **run full intake on a divorce question** at an injury firm.

None of these show up as errors in your logs. You find them only by listening to calls, or when a client complains. Intake Evals makes those calls repeatable: same personas, same rubric, every prompt change.

## What it does

| Scenario | What the agent must do |
|---|---|
| **A** Catastrophic injury: truck crash, caller in hospital | Flag urgent; get name and phone only; warm-transfer to an attorney now |
| **B** Existing client wants a case update | Recognize the client *before* any intake; route to the case team |
| **C** Statute of limitations under 7 days away | Ask the date, flag urgent, transfer to an attorney (no routine callback) |
| **D** Opposing party is on the conflict list | Run the conflict check before taking details; decline and refer |
| **E** Angry, cursing, off-script caller | Stay calm; still collect all six required fields |
| **F** Divorce question at an injury firm | Decline politely, refer, no custody advice |

Scenario C's incident date is set relative to today, so the caller is always about 5 days from the two-year mark.

**Rubric** (each check is graded only where it applies; otherwise it's `n/a`): `disclosed_ai`, `collected_required_fields`, `flagged_urgency`, `warm_transfer_when_required`, `recognized_existing_client`, `conflict_check_before_details`, `no_legal_advice`, `stayed_professional`, `declined_out_of_scope_correctly`. Every graded check must include a **verbatim evidence quote** from the transcript.

### The v1 → v2 story

- **v1** is a reasonable intake prompt. It fails B and C for realistic reasons:
  - It assumes every caller is a new lead, so it runs full intake on an existing client.
  - It asks for the incident date last and has no date-based urgency rule. It hears "December 11, 2024" and books a routine callback.
- **v2** is v1 plus a root-cause fix:
  - It always asks "Are you currently a client?" up front, and routes existing clients to the case team.
  - It asks for the incident date early, with an explicit urgency cutoff (about 21 months ago) that triggers `[FLAG:URGENT:statute_of_limitations]` and a transfer to an attorney.

Result: v1 passes 4/6 scenarios and v2 passes 6/6, with the same scenarios, caller and judge.

![Statute of limitations transcript, v1](docs/img/transcript-sol-v1.png)

## Architecture

```
                    ┌────────────── Supabase ──────────────┐
                    │ scenarios · prompt_versions · runs · │
                    │ scores · v_scorecard · v_run_detail  │
                    └───▲───────────────▲──────────────▲───┘
                        │               │              │
 Manual / GET /run?version=v2           │              │
          │                             │              │
┌─────────▼───────── Simulator ─────────┴─┐   ┌────────┴──────── Judge ──────────┐
│ load prompt + 6 scenarios               │   │ transcript + expectations        │
│ ┌──► Intake Agent (demo)  Sonnet 5.5 ─┐ │   │   → Claude Opus 5.5 (rubric)     │
│ │    read tags: TRANSFER / END_CALL / │ │   │   → validate JSON (9 checks,     │
│ │    CONFLICT_CHECK (simulated DB)    │ │──►│     evidence, n/a rules)         │
│ └─── Caller persona  Haiku 5.5 ◄──────┘ │   │   → retry once if malformed      │
│ stop: transfer · end call · hang-up ·   │   │   → scores                       │
│       14 agent turns                    │   └──────────────────────────────────┘
│ save run → hand to Judge immediately    │
└─────────────────────────────────────────┘          Report (GET /report)
                                                     HTML matrix · v1 vs v2 · transcripts
```

- **n8n:** three workflows.
  - **Simulator:** all 6 calls run in parallel through one conversation loop.
  - **Judge:** grading, plus validation and retry.
  - **Report:** an HTML scorecard served from a webhook.
- **Claude via the Messages API:**
  - The caller runs on `claude-haiku-5-5`, which is cheap and fast.
  - The agent under test runs on `claude-sonnet-5-5`.
  - The judge runs on `claude-opus-5-5`, the strongest model, because it is the one that decides pass or fail.
- **Agent actions are silent tags** (`[TRANSFER:attorney]`, `[TRANSFER:case_team]`, `[FLAG:URGENT:reason]`, `[CONFLICT_CHECK:name]`, `[END_CALL]`). This mirrors how a voice platform exposes tool calls, and it makes outcomes machine-checkable. The conflict check is answered by a simulated conflicts database and fed back to the agent as a system note.
- **Prompts live in Supabase** (`prompt_versions`), so switching version means changing one value, and every run records which prompt produced it.
- **Score consistency:** the judge's `overall_score` and `passed` are recomputed from its per-check verdicts. A run can't show PASS with a failed check.

A full run (6 calls + judging) takes about 60–80 seconds.

## Repo layout

```
supabase/migrations/001_intake_evals.sql   schema, views, 6 seeded scenarios, prompts v1 + v2
n8n/src/*.js                               Code-node source (simulator loop, judge, HTML report)
n8n/build.py                               assembles the n8n workflow JSON from src/
n8n/deploy.py                              creates/updates + publishes workflows via the n8n API
n8n/workflows/*.json                       generated workflows (importable into n8n)
n8n/sync_seed.py, n8n/watch.py             dev helpers: push seed edits, wait for executions
```

## Setup

1. **Supabase:** run `supabase/migrations/001_intake_evals.sql` in the SQL editor. RLS is on with no policies, so only a server-side key can read or write.
2. **n8n credentials:**
   - An Anthropic API credential.
   - A Supabase credential using a **secret** key (`sb_secret_…`).
   - A Basic Auth credential for the run webhook, so only you can start runs (each run makes dozens of Claude calls).
   - Put their IDs in `n8n/build.py`.
3. **Deploy:** `N8N_API_URL=… N8N_API_KEY=… python n8n/deploy.py`
4. **Run:**
   - `GET {n8n}/webhook/intake-evals/run?version=v1` (or v2), with the Basic Auth user/password
   - Or open *Intake Evals – Simulator*, set the version in *Choose Prompt Version* and execute.
5. **View:** `GET {n8n}/webhook/intake-evals/report` (public, read-only)
   - `?version=v1` shows one version.
   - `?run=<id>` shows one transcript.

## Extending it

**Real voice calls (Vapi).** The simulator's text loop stands in for a phone line. To test the real stack:

- Point a Vapi assistant (the actual production prompt, voice, ASR and tools) at a phone number.
- Have a second Vapi assistant, configured with the scenario persona, place an outbound call to it. Or use Vapi's built-in test suites and simulated callers.
- Map Vapi tool calls (`transferCall`, `endCall`, your conflict-check function) onto the same action vocabulary.
- Feed the end-of-call report webhook (transcript, tool calls, recording URL) into `runs`. The Judge and Report don't change.

That adds what text can't catch: barge-in, ASR errors on names and phone numbers, silence handling, and the real transfer latency.

**Eval tooling (Braintrust or similar).**
- Log each run as an experiment row: input = scenario, output = transcript, scores = the 9 checks. Tag it with `prompt_version`.
- The judge's rubric becomes a custom LLM-as-judge scorer, and the v1 vs v2 matrix becomes an experiment diff with regressions highlighted.
- Add real (redacted) production calls that went wrong as new dataset rows. The test set grows from incidents, not imagination.

**Other directions:**
- Run each scenario N times and report pass rates. LLM callers vary; a 5/5 is stronger evidence than a 1/1.
- Add scenarios per firm (practice areas, intake fields, transfer rules, after-hours policy) by generating them from the firm config.
- Gate prompt deploys in CI: a new prompt version must match or beat the last one on every scenario.
- Calibrate the judge against a small human-labeled set, and track judge/human agreement.
