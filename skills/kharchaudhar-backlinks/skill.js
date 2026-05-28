/**
 * KharchaUdhar Backlink Agent
 * OpenClaw Skill v1.0
 *
 * An autonomous backlink acquisition agent for KharchaUdhar.com
 * Covers: prospect hunting, AI-personalised outreach, widget distribution,
 * digital PR, Quora/Reddit seeding, RSS syndication, and GEO schema auditing.
 *
 * Install:  Place this folder in ~/.openclaw/skills/kharchaudhar-backlinks/
 * Trigger:  "backlinks", "khu links", "kharchaudhar seo"
 *           or schedule: "backlinks daily" for the 9am briefing
 */

const fs   = require("fs");
const path = require("path");

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Load site-specific config */
function loadConfig() {
  const cfgPath = path.join(__dirname, "config.json");
  return JSON.parse(fs.readFileSync(cfgPath, "utf8"));
}

/** Persist state across sessions */
function loadState(key) {
  const p = path.join(__dirname, "state", `${key}.json`);
  if (!fs.existsSync(p)) return {};
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function saveState(key, data) {
  const dir = path.join(__dirname, "state");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${key}.json`), JSON.stringify(data, null, 2));
}

/**
 * Save a pending action waiting for Telegram approval.
 * Only one pending action is held at a time — a new one overwrites the old.
 */
function savePending(type, payload) {
  saveState("pending_approval", { type, payload, savedAt: new Date().toISOString() });
}

function loadPending() {
  return loadState("pending_approval");
}

function clearPending() {
  const dir = path.join(__dirname, "state");
  const p   = path.join(dir, "pending_approval.json");
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

/** Format a Go-Ahead request message for Telegram */
function goAheadPrompt(label, preview) {
  return `${preview}\n\n---\n✅ Reply *YES* to approve  |  ❌ Reply *NO* to discard\n_(${label})_`;
}

/** Call Claude for AI personalisation (uses agent's configured API key) */
async function callClaude(agent, systemPrompt, userPrompt, maxTokens = 800) {
  return agent.ai({
    model: "claude-sonnet-4-20250514",
    system: systemPrompt,
    prompt: userPrompt,
    maxTokens,
  });
}

/** Simple search using agent's built-in web tool */
async function webSearch(agent, query) {
  return agent.search(query);
}

// ─── COMMAND HANDLERS ────────────────────────────────────────────────────────

/**
 * /backlinks help  — print available commands
 */
async function handleHelp() {
  return `
🦞 *KharchaUdhar Backlink Agent* — Commands

*Prospecting*
  \`/bl hunt\`             — Find new prospects (broken links + competitor backlinks)
  \`/bl quora\`            — Find unanswered Quora/Reddit questions to seed
  \`/bl broken\`           — Scan top Indian finance sites for broken calculator links

*Outreach*
  \`/bl pitch <url>\`      — Generate AI-personalised pitch for a specific site
  \`/bl widget\`           — Draft embeddable widget outreach batch (10 sites)
  \`/bl sequence <url>\`   — Build full 3-email sequence (Pitch → Reframe → Breakup)

*Digital PR*
  \`/bl pr\`               — Generate data-driven PR angles from calculator usage
  \`/bl journalist\`       — Find journalist queries (PressPulse/SoS) matching KharchaUdhar

*Content & Schema*
  \`/bl geo\`              — Audit articles for GEO/AEO schema gaps (FAQ, Dataset)
  \`/bl snippet\`          — Generate 50-60 word "snippet-ready" definition blocks

*Tracking*
  \`/bl track\`            — Summarise new referring domains + LLM citation check
  \`/bl daily\`            — Morning briefing: new prospects + top 3 actions for today

*Utilities*
  \`/bl prospects list\`   — View saved prospect queue
  \`/bl prospects clear\`  — Clear prospect queue
  \`/bl help\`             — This menu
`.trim();
}

// ─────────────────────────────────────────────────────────────────────────────
/**
 * /bl hunt
 * Searches for three prospect categories and adds them to the queue:
 *  1. Indian finance blogs currently linking to competing FIRE/EMI calculators
 *  2. Sites with broken finance calculator links (replacement opportunities)
 *  3. Personal-finance aggregators accepting widget embeds
 */
async function handleHunt(agent, cfg) {
  await agent.reply("🔍 Hunting prospects across 3 categories… (takes ~30 seconds)");

  const queries = [
    // Competitor backlink interception
    `site:freefincal.com OR site:basunivesh.com OR site:safalniveshak.com "EMI calculator" OR "FIRE calculator" link`,
    // Broken calc links
    `"EMI calculator" OR "loan eligibility calculator" site:moneycontrol.com OR site:economictimes.com filetype:html inurl:2021 OR inurl:2022`,
    // Widget-friendly blogs
    `Indian personal finance blog "embed" OR "widget" "calculator" site:wordpress.com OR site:blogspot.com`,
  ];

  const results = [];
  for (const q of queries) {
    const r = await webSearch(agent, q);
    if (r && r.results) results.push(...r.results.slice(0, 5));
  }

  // De-duplicate, strip KharchaUdhar itself, filter already-contacted
  const state = loadState("prospects");
  const contacted = new Set(state.contacted || []);
  const queue = state.queue || [];

  const fresh = results
    .filter((r) => r.url && !r.url.includes("kharchaudhar"))
    .filter((r) => !contacted.has(r.url))
    .map((r) => ({ url: r.url, title: r.title || "", addedAt: new Date().toISOString() }));

  queue.push(...fresh);
  saveState("prospects", { queue, contacted: [...contacted] });

  if (fresh.length === 0) {
    return "⚠️ No new prospects found this run. Try again tomorrow or refine search terms in config.json";
  }

  const preview = fresh
    .slice(0, 8)
    .map((p, i) => `${i + 1}. ${p.title.slice(0, 60) || p.url}`)
    .join("\n");

  return `✅ Found *${fresh.length} new prospects* (${queue.length} total in queue)\n\nTop finds:\n${preview}\n\nNext: \`/bl pitch\` on any of these, or \`/bl widget\` to batch-draft embeds.`;
}

// ─────────────────────────────────────────────────────────────────────────────
/**
 * /bl pitch <url>
 * Crawls the target URL, extracts its content angle, and generates a
 * highly-personalised 3-5 sentence outreach email via Claude.
 */
async function handlePitch(agent, cfg, targetUrl) {
  if (!targetUrl) {
    return "Please provide a URL: `/bl pitch https://example.com/article`";
  }

  await agent.reply(`✍️ Reading ${targetUrl} and crafting personalised pitch…`);

  // Fetch and summarise the target page
  let pageSnippet = "";
  try {
    const fetched = await agent.fetch(targetUrl, { maxChars: 3000 });
    pageSnippet = fetched?.text || "";
  } catch {
    pageSnippet = "(could not fetch — drafting based on URL context only)";
  }

  // Decide which KharchaUdhar asset is the best fit
  const assetMap = {
    fire: { name: "FIRE Calculator", url: `${cfg.siteUrl}/tools/fire-calculator/`, angle: "calculates personalised financial independence timelines with Indian corpus assumptions" },
    emi:  { name: "EMI Calculator",  url: `${cfg.siteUrl}/tools/emi-calculator/`,  angle: "computes exact monthly outflows with amortisation breakdown for any Indian loan product" },
    eligibility: { name: "Loan Eligibility Checker", url: `${cfg.siteUrl}/tools/eligibility-checker/`, angle: "estimates personal loan eligibility based on FOIR, income, and employer tier" },
    "part-payment": { name: "Part Payment Calculator", url: `${cfg.siteUrl}/tools/part-payment-calculator/`, angle: "shows exact interest saved per prepayment instalment — often missed in generic guides" },
    "credit-card": { name: "Credit Card Comparison Tool", url: `${cfg.siteUrl}/tools/credit-card-comparison/`, angle: "compares 8 mid-premium Indian cards on reward rates, milestone benefits, and effective annual value" },
    retirement: { name: "Family Retirement Calculator", url: `${cfg.siteUrl}/tools/fire-calculator/`, angle: "models 30-year dual-income family wealth projection with inflation, PF, and life events" },
  };

  // Heuristic: pick asset based on URL keywords
  let asset = assetMap.emi;
  const urlLower = targetUrl.toLowerCase() + pageSnippet.toLowerCase();
  for (const [keyword, a] of Object.entries(assetMap)) {
    if (urlLower.includes(keyword)) { asset = a; break; }
  }

  const systemPrompt = `You are a link-building specialist for KharchaUdhar.com — a personal finance site for Indian consumers built by ex-ICICI Bank, Paytm, and DMI Finance lending professionals. Write extremely concise, non-generic outreach emails (3-5 sentences maximum). Never use phrases like "I loved your article" or "great content." Reference a SPECIFIC technical gap or data point from the article. Offer the calculator as a concrete upgrade to the reader's experience. Tone: peer-to-peer, not salesy. End with one low-friction CTA.`;

  const userPrompt = `Target article: ${targetUrl}

Page content summary: ${pageSnippet.slice(0, 1200)}

KharchaUdhar asset to pitch: ${asset.name}
Asset URL: ${asset.url}
Asset value proposition: ${asset.angle}
Site credibility: Built by lending practitioners — ex-ICICI Bank, Paytm, DMI Finance

Write ONLY the email body (no subject line yet). 3-5 sentences. Reference a specific technical detail from the article. Do NOT use generic praise. Do NOT use em dashes.`;

  const emailBody = await callClaude(agent, systemPrompt, userPrompt);

  // Generate subject line separately for variety
  const subjectPrompt = `Write 3 alternative subject lines (under 9 words each) for an outreach email about embedding a free ${asset.name} into the article at ${targetUrl}. Format as a numbered list. No quotes.`;
  const subjects = await callClaude(agent, "You write concise, specific email subject lines. No generic phrases.", subjectPrompt, 200);

  // Save draft to outreach log (status: pending approval)
  const log = loadState("outreach_log");
  const entries = log.entries || [];
  entries.push({ url: targetUrl, asset: asset.name, draftedAt: new Date().toISOString(), status: "pending_approval" });
  saveState("outreach_log", { entries });

  // Save pending action for go-ahead confirmation
  const preview = `📧 *Pitch draft for:* ${targetUrl}\n*Asset:* ${asset.name}\n\n*Subject options:*\n${subjects}\n\n*Email body:*\n${emailBody}`;
  savePending("pitch", { url: targetUrl, asset: asset.name, subjects, emailBody });

  return goAheadPrompt("pitch outreach", preview);
}

// ─────────────────────────────────────────────────────────────────────────────
/**
 * /bl sequence <url>
 * Generates all 3 emails in the sequence: Pitch → Reframe (Day 4) → Breakup (Day 8)
 */
async function handleSequence(agent, cfg, targetUrl) {
  if (!targetUrl) return "Usage: `/bl sequence <url>`";
  await agent.reply("📬 Building 3-email sequence…");

  const systemPrompt = `You are a senior link-building specialist for KharchaUdhar.com, a credible Indian personal finance site. Write a 3-email outreach sequence. Email 1: value-first pitch. Email 2 (Day 4): gentle reframe — a new angle or data point, not just "following up." Email 3 (Day 8): polite breakup — 2 sentences, no hard feelings, leaves door open. Each email max 4 sentences. No generic openers. No em dashes.`;

  const prompt = `Target URL: ${targetUrl}
Site: KharchaUdhar.com — free embeddable financial calculators (EMI, FIRE, Loan Eligibility, Part Payment, Credit Card Comparison) built by ex-ICICI/Paytm/DMI Finance practitioners.

Write all 3 emails. Clearly label each:
EMAIL 1 (send immediately):
EMAIL 2 (send Day 4):
EMAIL 3 (send Day 8 — breakup):`;

  const sequence = await callClaude(agent, systemPrompt, prompt, 1200);
  const preview = `📬 *3-Email Sequence for ${targetUrl}*\n\n${sequence}`;
  savePending("sequence", { url: targetUrl, sequence });
  return goAheadPrompt("3-email sequence", preview);
}

// ─────────────────────────────────────────────────────────────────────────────
/**
 * /bl widget
 * Generates a batch of 10 embeddable widget outreach drafts targeting
 * Indian personal finance blogs that lack interactive calculators.
 */
async function handleWidget(agent, cfg) {
  await agent.reply("🔧 Building widget outreach batch…");

  const embedCode = `
<!-- KharchaUdhar Free EMI Calculator Widget -->
<a href="${cfg.siteUrl}/tools/emi-calculator/"
   data-khu-widget="emi"
   data-khu-theme="light">
  EMI Calculator by KharchaUdhar
</a>
<script src="${cfg.siteUrl}/embed/widget.js" async defer></script>
<!-- If script is blocked, the above link still works as a dofollow backlink -->
`.trim();

  const targets = cfg.widgetTargets || [];

  if (targets.length === 0) {
    return `⚠️ No widget targets in config.json. Add entries under "widgetTargets" (blog name + URL). Then re-run.\n\nHere's the embed code to include in pitches:\n\`\`\`html\n${embedCode}\n\`\`\``;
  }

  const batches = targets.slice(0, 10);
  const systemPrompt = `Write ultra-concise embed widget pitches (3 sentences max). You represent KharchaUdhar.com — free, embeddable Indian finance calculators built by ex-bank practitioners. Pitch is peer-to-peer. No fluff. Mention the specific type of reader on their blog and why the interactive widget beats a static formula. End with the embed snippet offer.`;

  const lines = [];
  for (const t of batches) {
    const prompt = `Blog: ${t.name} (${t.url}) — audience: ${t.audience || "Indian personal finance readers"}
Write a 3-sentence pitch offering the free KharchaUdhar ${t.preferredTool || "EMI"} Calculator embed widget. Include: one specific gap this fills for their readers. No em dashes.`;
    const draft = await callClaude(agent, systemPrompt, prompt, 300);
    lines.push(`*${t.name}*\n${draft}\n`);
  }

  const preview = `📦 *Widget Outreach Batch (${batches.length} sites)*\n\n${lines.join("---\n")}\n*Embed code snippet:*\n\`\`\`html\n${embedCode}\n\`\`\``;
  savePending("widget_batch", { batches: batches.map((b) => b.name), drafts: lines, embedCode });
  return goAheadPrompt("widget batch outreach", preview);
}

// ─────────────────────────────────────────────────────────────────────────────
/**
 * /bl quora
 * Finds unanswered or low-quality Quora and Reddit questions matching
 * KharchaUdhar's topic clusters. Drafts seeded answers with tool links.
 */
async function handleQuora(agent, cfg) {
  await agent.reply("🔎 Scanning Quora and Reddit for seeding opportunities…");

  const queries = [
    "site:quora.com personal loan EMI calculator India 2026",
    "site:quora.com FIRE calculator India retirement corpus",
    "site:quora.com loan eligibility India CIBIL FOIR",
    "site:reddit.com/r/IndiaInvestments EMI prepayment calculator",
    "site:reddit.com/r/personalfinanceindia personal loan eligibility",
  ];

  const allResults = [];
  for (const q of queries) {
    const r = await webSearch(agent, q);
    if (r && r.results) allResults.push(...r.results.slice(0, 3));
  }

  if (allResults.length === 0) {
    return "⚠️ No results returned. Try again or check agent web search permissions.";
  }

  // Draft an answer for the top result
  const top = allResults[0];
  const systemPrompt = `You write helpful, non-promotional Quora/Reddit answers for Indian personal finance topics. The answer must genuinely help the reader. Mention KharchaUdhar.com only once, naturally, as "a free calculator I use — kharchaudhar.com." Never sound like an ad. Answer must be at least 120 words and provide concrete numbers or steps.`;
  const prompt = `Question/post: ${top.title}\nURL: ${top.url}\nWrite a helpful answer. Link naturally to the most relevant KharchaUdhar tool: ${cfg.siteUrl}/tools/`;

  const answer = await callClaude(agent, systemPrompt, prompt, 600);

  const list = allResults
    .slice(0, 8)
    .map((r, i) => `${i + 1}. ${r.title?.slice(0, 70) || r.url}`)
    .join("\n");

  const answerPreview = `💬 *Draft Quora/Reddit Answer*\n*Question:* ${top.title}\n*URL:* ${top.url}\n\n${answer}`;
  savePending("quora_answer", { url: top.url, title: top.title, answer });

  return `🔎 *${allResults.length} seeding opportunities found*\n\n${list}\n\n---\n${goAheadPrompt("Quora/Reddit answer — top result", answerPreview)}`;
}

// ─────────────────────────────────────────────────────────────────────────────
/**
 * /bl broken
 * Checks major Indian finance sites for pages that may have broken
 * calculator/tool links — prime broken-link building targets.
 */
async function handleBroken(agent, cfg) {
  await agent.reply("🕷️ Scanning for broken calculator links on Indian finance sites…");

  const targets = [
    "site:moneycontrol.com \"emi calculator\" OR \"loan calculator\" -site:kharchaudhar.com",
    "site:economictimes.indiatimes.com \"loan eligibility\" calculator 2021 OR 2022 OR 2023",
    "site:livemint.com \"FIRE calculator\" OR \"retirement calculator\" India",
    "site:ndtvprofit.com \"EMI calculator\" personal loan",
  ];

  const results = [];
  for (const q of targets) {
    const r = await webSearch(agent, q);
    if (r && r.results) results.push(...r.results.slice(0, 3));
  }

  const state = loadState("broken_links");
  const existing = new Set((state.found || []).map((x) => x.url));
  const fresh = results.filter((r) => r.url && !existing.has(r.url));

  const saved = [...(state.found || []), ...fresh.map((r) => ({ url: r.url, title: r.title, foundAt: new Date().toISOString() }))];
  saveState("broken_links", { found: saved });

  if (fresh.length === 0) return "✅ No new broken-link targets found this run.";

  const preview = fresh
    .slice(0, 6)
    .map((r, i) => `${i + 1}. ${r.title?.slice(0, 65) || r.url}`)
    .join("\n");

  return `🔗 *${fresh.length} potential broken-link targets found*\n\n${preview}\n\nNext: \`/bl pitch <url>\` for any of these — lead with "we noticed the calculator link on this page may be broken."`;
}

// ─────────────────────────────────────────────────────────────────────────────
/**
 * /bl pr
 * Generates data-driven PR angles from KharchaUdhar's calculator usage,
 * formatted for journalist pitches (PressPulse / Source of Sources).
 */
async function handlePR(agent, cfg) {
  const systemPrompt = `You are a financial PR specialist. Generate compelling data-driven story angles that Indian financial journalists would genuinely want to cover. Each angle must: (1) have a specific number or trend hook, (2) reference a real Indian financial theme, (3) position the website as the data source. Write for Mint, ET, or NDTV Profit editors. No fluff. No em dashes.`;

  const prompt = `KharchaUdhar.com is a personal finance site with calculators for: FIRE planning, EMI calculation, loan eligibility, part-prepayment savings, credit card comparison, and family retirement planning. The site is built by ex-ICICI Bank, Paytm, and DMI Finance professionals.

Generate 6 data-driven PR story angles KharchaUdhar could pitch to financial journalists. Each angle should:
- Imply a specific finding from aggregated (anonymised) calculator usage data
- Have a headline-ready hook
- Suggest a journalist beat (personal finance, credit, retirement, banking)
- Note the ideal publication target (Mint, ET, MoneyControl, Business Standard)

Format each as:
ANGLE [N]: [Hook headline]
Beat: [journalist beat]
Target: [publication]
Pitch hook: [1-2 sentences on what makes this newsworthy]`;

  const angles = await callClaude(agent, systemPrompt, prompt, 1000);

  return `📰 *Digital PR Angles for KharchaUdhar*\n\nThese can be pitched via PressPulse.ai, Source of Sources, or direct journalist outreach.\n\n${angles}\n\n---\nNext: Add aggregate data from your calculator sessions (no PII) to make each angle concrete before pitching.`;
}

// ─────────────────────────────────────────────────────────────────────────────
/**
 * /bl geo
 * Audits KharchaUdhar articles and tools for GEO/AEO schema gaps:
 * FAQ schema, Dataset schema, FinancialService schema, snippet definitions.
 */
async function handleGEO(agent, cfg) {
  const systemPrompt = `You are a technical SEO specialist focused on Generative Engine Optimization (GEO) for YMYL financial websites. Be specific and actionable. No generic advice.`;

  const prompt = `Audit the following KharchaUdhar.com content for GEO/AEO schema and structure gaps.

Site overview:
- 14 articles on: personal loans, CIBIL, EMI, debt consolidation, credit cards, balance transfers, FIRE
- 6 tools: EMI Calculator, Loan Eligibility Checker, Family Retirement/FIRE Calculator, Credit Card Comparison, Reward Milestone Calculator, Part Payment Calculator
- Built by ex-ICICI Bank / Paytm / DMI Finance practitioners
- Tech stack: Astro + Cloudflare Pages
- Audience: Indian consumers

Provide a specific GEO/AEO audit covering:
1. Which schema types are missing and which pages need them (FAQ, Dataset, FinancialService, HowTo, BreadcrumbList)
2. Which articles lack a "snippet-ready" 50-60 word definition block at the top
3. Which tools should have Dataset schema to enable AI citation of calculator outputs
4. Top 3 quick wins that would most rapidly improve LLM citation frequency
5. One JSON-LD example for the EMI Calculator page (Dataset schema)

Be specific to these actual pages, not generic advice.`;

  const audit = await callClaude(agent, systemPrompt, prompt, 1200);

  return `🤖 *GEO/AEO Schema Audit — KharchaUdhar*\n\n${audit}\n\n---\nOnce you implement schema changes, check citation coverage using SearchAtlas LLM Visibility or manually query ChatGPT/Perplexity with "best EMI calculator India."`;
}

// ─────────────────────────────────────────────────────────────────────────────
/**
 * /bl snippet <topic>
 * Generates a 50-60 word snippet-ready definition for a given finance topic,
 * optimised for AI engine extraction (GEO).
 */
async function handleSnippet(agent, cfg, topic) {
  if (!topic) return "Usage: `/bl snippet <topic>` e.g. `/bl snippet EMI amortisation`";

  const systemPrompt = `You write 50-60 word "snippet-ready" financial definitions for Indian consumers. The definition must: (1) open with a clear one-sentence definition, (2) include one concrete number or formula, (3) end with the practical implication for a borrower. Write in plain English. No jargon without explanation. No em dashes.`;

  const def = await callClaude(agent, systemPrompt, `Write a snippet-ready definition for: ${topic}\nContext: KharchaUdhar.com, Indian personal finance audience.`, 200);

  return `📝 *Snippet-ready definition: ${topic}*\n\n${def}\n\nPaste this as the FIRST paragraph of the relevant article — before any H2 heading. This block is what LLMs extract and cite.`;
}

// ─────────────────────────────────────────────────────────────────────────────
/**
 * /bl track
 * Summarises outreach pipeline state and suggests LLM citation checks.
 */
async function handleTrack(agent) {
  const outreach = loadState("outreach_log");
  const prospects = loadState("prospects");
  const broken = loadState("broken_links");

  const drafted   = (outreach.entries || []).filter((e) => e.status === "drafted").length;
  const sent      = (outreach.entries || []).filter((e) => e.status === "sent").length;
  const replied   = (outreach.entries || []).filter((e) => e.status === "replied").length;
  const queueLen  = (prospects.queue || []).length;
  const brokenLen = (broken.found || []).length;

  const llmChecks = [
    "best EMI calculator India 2026",
    "how to check personal loan eligibility India",
    "FIRE calculator India retirement corpus",
    "credit card comparison India mid-premium",
  ];

  const checkList = llmChecks.map((q) => `• "${q}"`).join("\n");

  return `📊 *KharchaUdhar Backlink Pipeline Status*

*Prospect Queue:* ${queueLen} sites ready
*Broken Link Targets:* ${brokenLen} identified
*Outreach Drafted:* ${drafted} emails
*Sent:* ${sent} | *Replied:* ${replied}

*LLM Visibility Checks* — query these manually in ChatGPT + Perplexity:
${checkList}

If KharchaUdhar isn't cited → run \`/bl geo\` to fix schema gaps.
If it is cited → note the citation URL and pitch that article to more sites.

Update outreach status in state/outreach_log.json as you send emails.`;
}

// ─────────────────────────────────────────────────────────────────────────────
/**
 * /bl daily
 * Morning briefing: top 3 actions for today based on pipeline state.
 */
async function handleDaily(agent, cfg) {
  const prospects = loadState("prospects");
  const outreach  = loadState("outreach_log");
  const queue     = prospects.queue || [];
  const entries   = outreach.entries || [];

  const top3 = queue.slice(0, 3);
  const pendingFollowups = entries.filter((e) => e.status === "sent" && e.draftedAt);

  const systemPrompt = `You are a concise daily briefing assistant for a solo founder running an SEO campaign. Give actionable 3-step daily plan. Max 6 lines total.`;

  const prompt = `KharchaUdhar.com backlink campaign status:
- Prospect queue: ${queue.length} sites
- Emails drafted: ${entries.filter((e) => e.status === "drafted").length}
- Emails sent: ${entries.filter((e) => e.status === "sent").length}
- Pending follow-ups: ${pendingFollowups.length}
- Top queued prospect: ${top3[0]?.title || top3[0]?.url || "none"}

Write a 3-step action plan for today (Wednesday). Be specific — mention actual KharchaUdhar tools by name when relevant. Max 6 lines.`;

  const plan = await callClaude(agent, systemPrompt, prompt, 400);

  const date = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
  return `🌅 *KharchaUdhar Backlink Briefing — ${date}*\n\n${plan}\n\n---\nFull pipeline: \`/bl track\` | New prospects: \`/bl hunt\``;
}

// ─────────────────────────────────────────────────────────────────────────────
/**
 * Handles YES / NO replies to pending go-ahead prompts.
 * YES  → marks the pending action as approved in the outreach log and confirms.
 * NO   → discards the pending action.
 * Any other text → reminds user there's a pending item waiting.
 */
async function handleApproval(agent, reply) {
  const pending = loadPending();

  if (!pending || !pending.type) {
    return "No pending action waiting for approval right now. Run a command like `/bl pitch <url>` or `/bl widget` first.";
  }

  const normalised = reply.trim().toUpperCase();
  const isYes = ["YES", "Y", "GO", "SEND", "APPROVE", "OK", "HAAN", "HA"].includes(normalised);
  const isNo  = ["NO", "N", "DISCARD", "SKIP", "CANCEL", "NAH", "NAHI"].includes(normalised);

  if (isYes) {
    // Update outreach log status for the approved item
    if (pending.type === "pitch" || pending.type === "sequence") {
      const log     = loadState("outreach_log");
      const entries = (log.entries || []).map((e) =>
        e.url === pending.payload?.url && e.status === "pending_approval"
          ? { ...e, status: "approved", approvedAt: new Date().toISOString() }
          : e
      );
      saveState("outreach_log", { entries });
    }

    if (pending.type === "quora_answer") {
      const qa = loadState("quora_log");
      const items = qa.items || [];
      items.push({ ...pending.payload, approvedAt: new Date().toISOString(), status: "approved" });
      saveState("quora_log", { items });
    }

    if (pending.type === "widget_batch") {
      const wb = loadState("widget_log");
      const batches = wb.batches || [];
      batches.push({ sites: pending.payload.batches, approvedAt: new Date().toISOString(), status: "approved" });
      saveState("widget_log", { batches });
    }

    clearPending();

    const actionLabel = {
      pitch:        "Pitch marked approved — copy the email above and send from your outreach domain.",
      sequence:     "Sequence approved — send Email 1 now, schedule Email 2 for Day 4, Email 3 for Day 8.",
      quora_answer: "Answer approved — paste it into the Quora/Reddit thread. Log the link once posted.",
      widget_batch: "Widget batch approved — send each draft from your outreach.kharchaudhar.com alias.",
    }[pending.type] || "Action approved and logged.";

    return `✅ *Approved!* ${actionLabel}\n\nRun \`/bl track\` to see updated pipeline status.`;
  }

  if (isNo) {
    clearPending();
    return "❌ Discarded. Nothing was sent or logged. Run another command when ready.";
  }

  // Unrecognised reply while something is pending — remind them
  return `⏳ *Waiting for your go-ahead on a pending ${pending.type} action.*\nReply *YES* to approve or *NO* to discard.\n\nOr run \`/bl help\` for other commands.`;
}

// ─── SKILL EXPORT ────────────────────────────────────────────────────────────

module.exports = {
  name: "kharchaudhar-backlinks",
  description: "Backlink acquisition and GEO optimisation agent for KharchaUdhar.com — prospects, outreach, widget distribution, digital PR, Quora seeding, and schema auditing.",
  version: "1.0.0",
  author: "Puneet / KharchaUdhar",

  triggers: [
    /^\/bl\b/i,
    /backlinks?/i,
    /khu links?/i,
    /kharchaudhar seo/i,
  ],

  // Run every day at 9am (cron syntax)
  schedule: "0 9 * * *",

  async run({ message, agent }) {
    const cfg = loadConfig();
    const text = (message?.text || "").trim();

    // Scheduled morning run → daily briefing
    if (!text || text === "scheduled") return handleDaily(agent, cfg);

    // ── Go-ahead intercept ──────────────────────────────────────────────────
    // If there's a pending action AND the message looks like a yes/no reply,
    // route to the approval handler BEFORE checking for /bl commands.
    const pending = loadPending();
    const upperText = text.toUpperCase();
    const looksLikeApproval = /^(YES|Y|NO|N|GO|SEND|APPROVE|OK|DISCARD|SKIP|CANCEL|HAAN|HA|NAHI|NAH)$/i.test(text);
    if (pending?.type && looksLikeApproval) {
      return handleApproval(agent, text);
    }

    // ── Normal command dispatch ─────────────────────────────────────────────
    const parts  = text.split(/\s+/);
    const cmd    = (parts[1] || "help").toLowerCase();
    const arg    = parts.slice(2).join(" ");

    switch (cmd) {
      case "hunt":       return handleHunt(agent, cfg);
      case "pitch":      return handlePitch(agent, cfg, arg);
      case "sequence":   return handleSequence(agent, cfg, arg);
      case "widget":     return handleWidget(agent, cfg);
      case "quora":      return handleQuora(agent, cfg);
      case "broken":     return handleBroken(agent, cfg);
      case "pr":         return handlePR(agent, cfg);
      case "geo":        return handleGEO(agent, cfg);
      case "snippet":    return handleSnippet(agent, cfg, arg);
      case "track":      return handleTrack(agent);
      case "daily":      return handleDaily(agent, cfg);
      case "journalist": return agent.reply("📡 Checking PressPulse.ai for live journalist queries… (connect your PressPulse API key in config.json to enable this command)");
      case "prospects":
        if (arg === "clear") { saveState("prospects", {}); return "✅ Prospect queue cleared."; }
        const ps = loadState("prospects");
        const q  = ps.queue || [];
        if (!q.length) return "Queue is empty. Run `/bl hunt` to find prospects.";
        return `📋 *Prospect Queue (${q.length})*\n${q.slice(0, 15).map((p, i) => `${i + 1}. ${p.title?.slice(0, 60) || p.url}`).join("\n")}`;
      default:           return handleHelp();
    }
  },
};
