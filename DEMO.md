# Demo runbook and 2-minute video script

## Links

`{n8n}` is your n8n instance URL (the same base as `N8N_API_URL`).

| What | Where |
|---|---|
| Start a run | `{n8n}/webhook/intake-evals/run?version=v1` (or `v2`) |
| Compare page (v1 vs v2) | `{n8n}/webhook/intake-evals/report` |
| v1 scorecard | `{n8n}/webhook/intake-evals/report?version=v1` |
| n8n workflows | Intake Evals – Simulator `xiQLH6ugIfnerxN3` · Judge `XR0dZ878VrEFmZLh` · Report `UTU9lytsEOOOIIzE` |

## Before you record (5 minutes)

1. Run both versions once so the scorecard has fresh data: open the two `run?version=` links and wait about 90 seconds.
2. Open the Compare page and check it shows **v1 4/6, v2 6/6**. LLM calls vary. If a run comes out differently, run that version again: the scorecard always shows the latest run per scenario.
3. Open these tabs, in this order:
   1. n8n → *Intake Evals – Simulator* (canvas zoomed to fit)
   2. Supabase → Table editor → `scenarios`
   3. v1 scorecard
   4. Supabase → `prompt_versions` (or the SQL file, scrolled to the v2 "Step 1" and "Urgent cases" sections)
   5. Compare page
4. A live run takes about 60–80 seconds. On camera, start it, show the loop executing for a few seconds, then cut to the results you pre-ran.

## Running it in under 2 minutes

1. **Simulator tab:** in *Choose Prompt Version* set `v1`, then click **Execute workflow**. The six calls flow around the loop. You can also just hit the `run?version=v1` URL.
2. **v1 scorecard:** click **C · Statute of limitations** to show the transcript and the judge's evidence.
3. Go back to the **v1 scorecard** to show the two red rows: B (existing client) and C (statute of limitations).
4. **prompt_versions:** show the v2 additions.
5. Run v2, then open the **Compare page**: all green, with +40 and +33 deltas on B and C.

---

## Video script (~2:00)

**0:00 — Hook** *(screen: Compare page, or your face)*
> "I read your Intake role and built a one-day version of the test set it describes: turning test calls into something repeatable that catches problems before the firm does."

**0:15 — Scenarios + run it** *(screen: Supabase `scenarios`, then the n8n Simulator; click Execute with v1)*
> "Here are six synthetic callers built around a plaintiff firm's real failure modes: a truck-crash victim calling from the hospital, an existing client wanting an update, a statute of limitations about to run out, a conflict check, an angry caller, and a divorce question at an injury firm. One Claude plays the caller, another plays the intake agent, turn by turn. The agent acts through tags like transfer, flag urgent, and conflict check. Every call is saved and graded by a stricter Claude judge against a nine-check rubric, and every verdict needs an evidence quote."

**0:45 — The statute-of-limitations transcript** *(screen: v1 scorecard → click C)*
> "This is the one that should keep an intake manager up at night. The agent is polite and collects everything, but it asks for the date last. Gloria says December 11, 2024, five days from the two-year mark, and the agent says 'an intake specialist will call you back within one business day.' The judge flags it: no urgency flag, no transfer, and it quotes the line."

**1:15 — v1 scorecard** *(screen: v1 scorecard)*
> "Here's version one across all six: two red rows. It missed the statute of limitations, and it re-ran intake on an existing client because it assumes every caller is a new lead. Nothing in the logs would tell you that. You'd hear it from the client."

**1:40 — The fix + rerun to green** *(screen: v2 prompt sections, then the Compare page)*
> "The fix targets the root cause: ask 'are you a current client?' up front, and ask for the incident date early, with an explicit urgency cutoff. Rerun the same six calls and it's six for six, all green. The next step is pointing this at real Vapi calls: same scenarios and judge, real voice, real transfers."

**Close** *(your face)*
> "I've built production voice agents, including DermDesk, and I work frontline crisis intake every day, so I know what a missed call costs. I'd love to build this for real."
