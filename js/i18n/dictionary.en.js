/* 英文文案（默认语言）。键名与 HTML 的 data-i18n 一一对应。
   值允许包含 <br>、<em>、<b> 这类内联标签，仅限本文件内部字符串，不接受外部输入。 */
window.I18N_EN = {
  "meta.title": "Trust Cote — Enterprise Agent Platform",
  "meta.desc":
    "Trust Cote is the enterprise platform for building, orchestrating and auditing AI agents — model-agnostic, privately deployable, with a signed ledger for every run.",

  "a11y.skip": "Skip to content",
  "a11y.lang": "Language",
  "a11y.theme": "Switch color theme",
  "a11y.menu": "Open menu",
  "a11y.close": "Close menu",

  "nav.platform": "Platform",
  "nav.solutions": "Solutions",
  "nav.developers": "Developers",
  "nav.trust": "Trust",
  "nav.demo": "Book a demo",

  "hero.eyebrow": "Enterprise agent platform",
  "hero.title": "Agents that do real work.<br><em>And prove it.</em>",
  "hero.lead":
    "Trust Cote is the runtime, knowledge and audit layer for enterprise AI agents. Connect your systems, ground every answer in your own data, and ship agents your risk team will actually sign off on.",
  "hero.cta1": "Book a demo",
  "hero.cta2": "Explore the platform",
  "hero.m1": "Model-agnostic",
  "hero.m2": "Private or hybrid deploy",
  "hero.m3": "Every run audited",

  "models.label": "Runs the models you already trust",
  "models.note":
    "Swap providers behind one interface. Run the eval suite before you switch — DeepSeek, Qwen, GLM, GPT, Claude, Llama.",

  "trace.live": "Live run",
  "trace.id": "renewal-brief",
  "trace.time": "1.8s",
  "trace.goalLabel": "goal",
  "trace.goal": "Summarise renewal risk for ACME, Q1",
  "trace.plan": "plan",
  "trace.planMeta": "3 steps · planner",
  "trace.retrieve": "retrieve",
  "trace.retrieveMeta": "orders · usage · tickets",
  "trace.tool": "tool",
  "trace.toolMeta": "query_orders()",
  "trace.reason": "reason",
  "trace.reasonMeta": "deepseek-v3 · 1,204 tok",
  "trace.policy": "policy",
  "trace.policyMeta": "finance.yaml · passed",
  "trace.ledger": "ledger",
  "trace.ledgerMeta": "signed · sha256:9f3c",
  "trace.footL": "6 steps · 3 tools",
  "trace.footR": "0 policy hits",

  "platform.label": "01 — Platform",
  "platform.title": "One runtime for the whole agent lifecycle.",
  "platform.lead":
    "Most agent pilots die somewhere between prototype and production. Trust Cote closes that gap with three layers that ship together.",
  "platform.s1t": "Build",
  "platform.s1b":
    "Compose agents from tools, skills and policy. Version prompts, tools and models like code, with eval gates that block a release before it regresses.",
  "platform.s1m": "studio · versioning · evals",
  "platform.s2t": "Orchestrate",
  "platform.s2b":
    "A planner routes work across models, retries what fails, and escalates to a human the moment confidence drops below your threshold.",
  "platform.s2m": "runtime · planner · hitl",
  "platform.s3t": "Govern",
  "platform.s3b":
    "Inputs, tool calls, model versions and outputs are signed into an append-only ledger. Replay any run and show exactly why an answer exists.",
  "platform.s3m": "ledger · replay · export",


  "sol.label": "03 — Solutions",
  "sol.title": "Generic agents fail at the last mile.",
  "sol.lead":
    "Domain packs ship with the tools, policies and evaluations a specific industry actually needs.",
  "s1.tab": "Financial services",
  "s1.body":
    "KYC review, claims triage and advisor copilots that read the same systems your analysts do — and leave an audit trail regulators accept.",
  "s1.b1": "Cut documentation review from hours to minutes",
  "s1.b2": "Policy checks run before the model is allowed to answer",
  "s1.b3": "Every output traceable to source document and model version",
  "s1.stat": "63%",
  "s1.statLabel": "less review time",
  "s2.tab": "Manufacturing",
  "s2.body":
    "Shift-handover briefs, equipment fault triage and supplier exception handling, grounded in maintenance history rather than the model's memory.",
  "s2.b1": "Connect MES, EAM and quality systems in days",
  "s2.b2": "Runs offline on the plant network",
  "s2.b3": "Escalates to an engineer when confidence is low",
  "s2.stat": "41%",
  "s2.statLabel": "faster fault triage",
  "s3.tab": "Public sector",
  "s3.body":
    "Resident enquiries, document pre-screening and ticket routing, deployed on-prem with a full record of what the agent said and why.",
  "s3.b1": "On-prem or classified network deployment",
  "s3.b2": "Answers restricted to published policy documents",
  "s3.b3": "Full transcript export for every case",
  "s3.stat": "92%",
  "s3.statLabel": "first-contact resolution",
  "s4.tab": "Healthcare",
  "s4.body":
    "Structured patient records, literature screening and follow-up, with PHI kept inside your own environment.",
  "s4.b1": "PHI redaction at the boundary",
  "s4.b2": "Literature screening with traceable citations",
  "s4.b3": "Human sign-off before anything is written back",
  "s4.stat": "5×",
  "s4.statLabel": "faster literature screening",

  "facts.f1": "p95 retrieval latency",
  "facts.f2": "prebuilt enterprise connectors",
  "facts.f3": "of runs signed to the ledger",
  "facts.f4": "customer data used for model training",

  "dev.label": "04 — Developers",
  "dev.title": "An SDK that stays out of the way.",
  "dev.lead":
    "Define tools as functions. Point the agent at a policy file. Get back an answer plus the evidence for it.",
  "dev.b1": "Python and TypeScript SDKs, plus a plain REST API.",
  "dev.b2": "Typed tool schemas generated from your OpenAPI specs.",
  "dev.b3": "Local dev server can replay production runs for debugging.",
  "dev.link": "Read the quickstart",
  "dev.copy": "Copy",
  "dev.copied": "Copied",

  "trust.label": "05 — Trust",
  "trust.title": "The boring parts, done properly.",
  "trust.lead":
    "Enterprise agents fail on governance, not on prompts. These are defaults, not add-ons.",
  "trust.t1t": "Your data stays yours",
  "trust.t1b":
    "On-prem, your own VPC or air-gapped. No customer data is used for model training, ever.",
  "trust.t2t": "Permissions inherited",
  "trust.t2b":
    "Retrieval respects source ACLs. An agent can never surface a document the asking user couldn't open.",
  "trust.t3t": "Every run is evidence",
  "trust.t3b":
    "An append-only ledger with model version, prompt hash, tool calls and approver. Exportable for audit.",
  "trust.t4t": "Swap models, keep behaviour",
  "trust.t4b":
    "One interface across providers. Run the eval suite before and after; ship only when nothing regressed.",
  "trust.chipsLabel": "Built for these controls",
  "trust.chip1": "ISO/IEC 27001",
  "trust.chip2": "China MLPS Level 3",
  "trust.chip3": "Xinchuang compatible",
  "trust.chip4": "SOC 2 Type II · in progress",
  "trust.chip5": "GDPR ready",
  "trust.chip6": "On-prem · VPC · air-gapped",

  "cta.title": "Start with one agent.<br>Keep it auditable.",
  "cta.body":
    "One 30-minute call, one real workflow, and a working prototype on your own data — not a canned demo.",
  "cta.b1": "Book a demo",
  "cta.b2": "Email the team",

  "foot.tagline": "Trusted agents for enterprise operations.",
  "foot.solutions": "Solutions",
  "foot.s1": "Financial services",
  "foot.s2": "Manufacturing",
  "foot.s3": "Public sector",
  "foot.s4": "Healthcare",
  "foot.developers": "Developers",
  "foot.d1": "Documentation",
  "foot.d2": "SDK reference",
  "foot.d3": "Changelog",
  "foot.d4": "Status",
  "foot.company": "Company",
  "foot.c1": "About",
  "foot.c2": "Careers",
  "foot.c3": "Contact",
  "foot.c4": "Security",
  "foot.rights": "© 2026 Trust Cote. All rights reserved."
};
