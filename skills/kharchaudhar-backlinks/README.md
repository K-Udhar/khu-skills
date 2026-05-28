# KharchaUdhar Backlink Agent — OpenClaw Skill

An autonomous backlink acquisition and GEO optimisation agent for **KharchaUdhar.com**, controlled entirely from WhatsApp or Telegram via OpenClaw.

---

## Installation

### Step 1 — Copy skill to OpenClaw

```powershell
# From the folder where you downloaded this skill
xcopy /E /I kharchaudhar-backlinks-skill "%USERPROFILE%\.openclaw\skills\kharchaudhar-backlinks"
```

Or on WSL/Linux:
```bash
cp -r kharchaudhar-backlinks-skill ~/.openclaw/skills/kharchaudhar-backlinks
```

### Step 2 — Edit config.json

Open `config.json` and set:
- `pressPulseApiKey` — from presspulse.ai (optional, enables `/bl journalist`)
- `hunterApiKey` — from hunter.io (optional, enables email finding)
- Review `widgetTargets` — 10 Indian finance blogs pre-seeded; add more as needed

### Step 3 — Start OpenClaw gateway

```powershell
openclaw gateway
```

### Step 4 — Verify skill loaded

Send to your WhatsApp/Telegram bot:
```
/bl help
```

You should see the command menu.

---

## Daily Workflow

The skill runs automatically at **9am every day** and sends a briefing to your WhatsApp.

You can also trigger commands any time from your phone:

```
/bl daily          ← Morning 3-step action plan
/bl hunt           ← Find new prospects
/bl pitch <url>    ← AI-personalised pitch for a specific site
/bl widget         ← Batch widget outreach for 10 pre-seeded blogs
/bl quora          ← Quora/Reddit answer seeding opportunities
/bl broken         ← Broken calculator link targets on major Indian sites
/bl pr             ← Data-driven PR angles for journalist pitches
/bl geo            ← GEO/schema audit for all articles and tools
/bl snippet <topic>← 50-60 word snippet-ready definition for a topic
/bl track          ← Pipeline summary (queue, sent, replied)
```

---

## Outreach Safety Rules

These are built into the skill and match the March 2026 Google Spam Update requirements:

1. **Never use the primary kharchaudhar.com domain for cold outreach** — use `outreach.kharchaudhar.com` (set up separately, warm it up first via Lemlist or Instantly.ai)
2. **Human review required for DR 50+ sites** — the skill flags these; do not send without reading the draft
3. **3-email sequence maximum per prospect** — the skill enforces this automatically
4. **No follow-up before Day 4** — sequence timing is built into email drafts
5. **Quora/Reddit answers must be genuinely helpful** — never post a link-only reply

---

## State Files

The skill persists state in `~/.openclaw/skills/kharchaudhar-backlinks/state/`:

| File | Contents |
|------|----------|
| `prospects.json` | Queued and contacted site URLs |
| `outreach_log.json` | Drafted/sent/replied status per URL |
| `broken_links.json` | Broken link targets found |

Update `status` in `outreach_log.json` manually as you send emails (drafted → sent → replied → linked).

---

## Expanding the Skill

### Add more widget targets

Edit `config.json` → `widgetTargets`. Each entry:
```json
{
  "name": "Blog Name",
  "url": "https://example.com",
  "audience": "describe their readers",
  "preferredTool": "EMI | FIRE | Eligibility | Part Payment | Credit Card | Retirement"
}
```

### Add KarobarUdhar support

When you're ready to extend this to KarobarUdhar.com, duplicate the skill folder as `karobarudhar-backlinks` and update `config.json` with KarobarUdhar's siteUrl, tools, and topic clusters (business loans, Mudra, MSME, CGTMSE).

---

## Commands Quick Reference

| Command | What it does |
|---------|-------------|
| `/bl help` | Full command list |
| `/bl daily` | 3-step action plan for today |
| `/bl hunt` | Prospect discovery (runs 3 search queries) |
| `/bl pitch <url>` | AI-personalised pitch email for one URL |
| `/bl sequence <url>` | Full 3-email pitch → reframe → breakup sequence |
| `/bl widget` | Batch widget embed outreach for 10 blogs |
| `/bl quora` | Quora/Reddit seeding opportunities + draft answer |
| `/bl broken` | Broken calculator link targets on major Indian sites |
| `/bl pr` | 6 data-driven PR angles for journalist outreach |
| `/bl geo` | GEO/AEO schema audit across all articles and tools |
| `/bl snippet <topic>` | 50-60 word snippet-ready definition for LLM citation |
| `/bl track` | Pipeline status: queue, sent, replied |
| `/bl prospects list` | View full prospect queue |
| `/bl prospects clear` | Clear queue |
