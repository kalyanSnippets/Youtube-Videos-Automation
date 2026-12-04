# Third-party skills

| Skill | Source | License |
|---|---|---|
| hallmark | https://github.com/nutlope/hallmark | MIT |
| unslop | https://github.com/heydamir/unslop (by heydamir) | CC BY 4.0 |
| hairline-create, hairline-adopt | https://github.com/lucasmarkes/hairline (by Lucas Marques) | MIT |

Copied unchanged from each repo's `skills/` folder (the OpenAI agent configs are left out).

## From "10 NEW Claude Code Repos You Need To Install This Week" (Dec 2026)

All scanned with NVIDIA SkillSpector (static mode) before copying. The high scores on a few
agent-skills (security-and-hardening, shipping-and-launch, context-engineering) were checked by hand:
they come from security checklists that describe attacks, not from anything the skills run.

| Skills | Source (commit) | License |
|---|---|---|
| 26 engineering skills (spec-driven-development, interview-me, planning-and-task-breakdown, code-review-and-quality, ...) + 5 agents in `.claude/agents` | https://github.com/addyosmani/agent-skills (57d90c8) | MIT |
| `ads` and 33 `ads-*` skills + 2 agents in `.claude/agents` | https://github.com/AgriciDaniel/claude-ads (660b533) | MIT |
| seo-audit, keyword-research, rank-tracking, backlink-check, competitor-gap, content-brief, ai-visibility, seo-vs-ads | https://github.com/Ryze-AI-Adgent/open-seo-mcp-skills (8a41725) | MIT |
| logo-design | https://github.com/kaankiziltug/logo-design-skill (e9eaddc) | MIT |
| anatomy (example PDFs left out) | https://github.com/wheresryan22/anatomy (1482e84) | MIT |
| codeburn-cost (renamed from `cost`) | https://github.com/getagentseal/codeburn (3705d1a) | MIT |
| skill-inspector | https://github.com/NVIDIA/SkillSpector (e71ddcf) | Apache-2.0 |
| reverse-engineer-anything | https://github.com/morluto/rea (149378b) | MIT |

Not copied: agent-skills' hooks and Gemini `.toml` commands, and Orca and Magpie, which are desktop
apps for your own computer.

Some skills need an extra tool to do their full job:
- SEO skills: the Ryze connector, `claude mcp add ryze --transport http https://connector.get-ryze.ai/mcp`, then sign in with Google.
- skill-inspector: `pip install skillspector`.
- reverse-engineer-anything: the REA tool (see its repo's install steps).
- codeburn-cost: runs `npx -y codeburn@0.9.28 today` (Node.js 22.15+).
- ads: its Python helpers are optional (`bash install.sh --deps-only` in the claude-ads repo).
