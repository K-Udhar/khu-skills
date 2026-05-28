# KHU-SKILLS FEATURE TRACKER
# Single source of truth for all OpenClaw skill work across KharchaUdhar + KarobarUdhar.
# Updated every session. Status: DONE | IN PROGRESS | NEXT | BACKLOG | BLOCKED

---

## SKILL: kharchaudhar-backlinks

**Current version:** 1.1.0
**File:** `skills/kharchaudhar-backlinks/skill.js`
**Installed at:** `%USERPROFILE%\.openclaw\skills\kharchaudhar-backlinks\`

### Live Features
| # | Feature | Version | Notes |
|---|---------|---------|-------|
| 1 | /bl hunt — prospect discovery (3 search strategies) | 1.0.0 | |
| 2 | /bl pitch — AI-personalised email from crawled page | 1.0.0 | |
| 3 | /bl sequence — full 3-email chain per prospect | 1.0.0 | |
| 4 | /bl widget — batch embed outreach for 10 Indian blogs | 1.0.0 | |
| 5 | /bl quora — Quora/Reddit seeding + draft answer | 1.0.0 | |
| 6 | /bl broken — broken calc link targets on major Indian sites | 1.0.0 | |
| 7 | /bl pr — 6 data-driven PR angles for journalist pitches | 1.0.0 | |
| 8 | /bl geo — GEO/AEO schema audit across all 14 articles + 6 tools | 1.0.0 | |
| 9 | /bl snippet — 50-60 word LLM-ready definition block | 1.0.0 | |
| 10 | /bl track — pipeline dashboard | 1.0.0 | |
| 11 | /bl daily — 9am auto-briefing, 3-step action plan | 1.0.0 | |
| 12 | Telegram go-ahead approval loop (YES/NO gate) | 1.1.0 | Covers pitch, sequence, widget, quora |

### Next (PRIORITISED)
| # | Feature | Version target | Notes |
|---|---------|----------------|-------|
| 13 | /bl journalist — live journalist query matching via PressPulse API | 1.2.0 | Needs pressPulseApiKey in config.json |
| 14 | /bl send — Hunter.io lookup + Instantly.ai warmup-aware send | 1.2.0 | Needs hunterApiKey; Phase 2 only |
| 15 | /bl rss — submit article to RSS aggregator targets list | 1.3.0 | rssTargets already in config.json |
| 16 | /bl status update <url> sent/replied/linked | 1.2.0 | Manual pipeline update from Telegram |

### Backlog
| # | Feature | Notes |
|---|---------|-------|
| 17 | /bl karobar — mirror skill for KarobarUdhar | Duplicate skill folder, update config siteUrl + tools |
| 18 | /bl dr check <url> — rough DR estimate via Ahrefs API | Needs ahrefs API key |
| 19 | Weekly Sunday digest — link equity summary | Schedule: 0 9 * * 0 |
| 20 | /bl canonical — check articles for rel=canonical setup | GEO compliance audit |

### Blocked
| # | Feature | Blocked by |
|---|---------|-----------|
| 14 | Automated send | BankBazaar affiliate approved first (need outreach.kharchaudhar.com domain + email warmup) |

---

## SKILL: karobarudhar-backlinks (PLANNED)

**Status:** NOT STARTED
**Target version:** 1.0.0
**Unblock after:** KharchaUdhar backlinks skill is stable for 2 weeks

---

## SKILL: khu-content-monitor (PLANNED)

**Idea:** Agent that monitors Search Console weekly — flags articles with falling impressions,
suggests update priority. Sends Sunday morning Telegram report.
**Status:** BACKLOG

---

## HOW TO USE THIS TRACKER

- Add a row to "Next" when you think of a new feature during a session
- Move row from Next → Live Features when shipped, add version number
- Move row to Blocked with reason when something is waiting on an external dependency
- Never delete rows — move to a "Shipped" section if it clutters the active lists

---

## VERSION HISTORY

| Version | Date | Summary |
|---------|------|---------|
| 1.0.0 | May 28, 2026 | Initial release — 11 commands, config, README |
| 1.1.0 | May 28, 2026 | Telegram go-ahead approval loop added |
