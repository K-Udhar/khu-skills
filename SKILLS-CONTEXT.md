# KHU-SKILLS CONTEXT
# Stable reference for Claude sessions involving OpenClaw skills.
# Last updated: May 28, 2026 (v1)
# Maintained by: Puneet

---

## 1. WHAT THIS REPO IS

A private GitHub repo (`K-Udhar/khu-skills`) housing all OpenClaw skills for:
- **KharchaUdhar.com** — personal finance tools and content
- **KarobarUdhar.com** — business loan content (planned)

OpenClaw skills are JS modules that live in `%USERPROFILE%\.openclaw\skills\[skill-name]\`
and are controlled via Telegram (or WhatsApp). Each skill has:
- `skill.js` — main logic
- `config.json` — site-specific settings, API keys (NOT committed — see .gitignore)
- `README.md` — setup and usage
- `state/` — local runtime state (NOT committed)

---

## 2. REPO STRUCTURE

```
khu-skills/
├── SKILLS-CONTEXT.md          ← This file (stable reference)
├── SKILLS-CHANGELOG.md        ← Append-only delta log
├── SKILLS-TRACKER.md          ← Feature backlog + status
├── .gitignore                 ← Excludes config.json (API keys) and state/
└── skills/
    └── kharchaudhar-backlinks/
        ├── skill.js           ✅ v1.1.0 LIVE
        ├── config.json        ⚠️  NOT committed (contains API keys)
        ├── config.example.json ← Template with placeholder values
        └── README.md
```

---

## 3. OPENCLAW INSTALL PATH (WINDOWS)

```
%USERPROFILE%\.openclaw\skills\kharchaudhar-backlinks\
```

Full path: `C:\Users\Puneet\.openclaw\skills\kharchaudhar-backlinks\`

After any change to skill.js:
```powershell
# 1. Restart OpenClaw gateway to reload skills
openclaw gateway --restart

# 2. Test on Telegram
/bl help
```

---

## 4. ACTIVE SKILLS

### kharchaudhar-backlinks v1.1.0
**Purpose:** Backlink acquisition + GEO optimisation for KharchaUdhar.com
**Trigger:** `/bl` prefix, or scheduled 9am daily briefing
**Telegram approval gate:** YES — pitch, sequence, widget, quora all require go-ahead

**Key commands:**
```
/bl daily        ← start here every morning
/bl hunt         ← find new prospects
/bl pitch <url>  ← AI-personalised email draft
/bl widget       ← batch embed outreach (10 sites)
/bl quora        ← Quora/Reddit answer seeding
/bl broken       ← broken link targets
/bl pr           ← PR angles for journalist outreach
/bl geo          ← schema audit
/bl track        ← pipeline dashboard
```

**State files** (local only, not in git):
- `state/prospects.json` — queued + contacted sites
- `state/outreach_log.json` — drafted/approved/sent/replied per URL
- `state/broken_links.json` — broken link targets
- `state/pending_approval.json` — current item waiting for Telegram YES/NO
- `state/quora_log.json` — approved Quora answers
- `state/widget_log.json` — approved widget batches

---

## 5. VERSIONING RULES

Follows semantic versioning — same discipline as the KharchaUdhar site.

| Change type | Version bump | Example |
|-------------|-------------|---------|
| New command or major feature | MINOR (1.x.0) | Adding /bl journalist |
| Bug fix, copy tweak, prompt improvement | PATCH (1.1.x) | Fixing a broken search query |
| Breaking change to config.json schema | MAJOR (x.0.0) | Renaming a config key |

**Version is set in two places — keep them in sync:**
1. `skill.js` → `version: "1.1.0"` in the module.exports block
2. `SKILLS-TRACKER.md` → Version History table

---

## 6. GIT WORKFLOW

### Committing a skill update
```powershell
cd C:\Users\Puneet\Cowork\khu-skills
git add skills/kharchaudhar-backlinks/skill.js
git add SKILLS-CHANGELOG.md
git add SKILLS-TRACKER.md
git commit -m "kharchaudhar-backlinks v1.1.0: Telegram go-ahead approval loop"
git push
```

### Never commit
- `config.json` — contains API keys
- `state/` folder — runtime data, machine-specific

### After pulling on a new machine or after git clone
```powershell
# Reinstall skill
xcopy /E /I skills\kharchaudhar-backlinks "%USERPROFILE%\.openclaw\skills\kharchaudhar-backlinks"
# Then manually create config.json from config.example.json and fill in API keys
```

---

## 7. HOW TO START A CLAUDE SESSION FOR SKILL WORK

- **Quick fix / single command change:** Share SKILLS-CHANGELOG.md only
- **New feature / new skill:** Share SKILLS-CONTEXT.md + SKILLS-CHANGELOG.md
- **Merge trigger:** Every 2 weeks or after 5-6 changelog entries — ask Claude to merge into a new versioned context file

---

## 8. WHAT NOT TO DO

1. **Never commit config.json** — it contains Hunter.io / PressPulse API keys
2. **Never commit state/ folder** — runtime data, will conflict across machines
3. **Never bump version in skill.js without updating SKILLS-TRACKER.md**
4. **Never add a new command without a row in SKILLS-TRACKER.md**
5. **Never run openclaw gateway without restarting after a skill.js change**
6. **Never use the same sender domain (kharchaudhar.com) for cold outreach**
   — use outreach.kharchaudhar.com alias
