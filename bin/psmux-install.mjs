#!/usr/bin/env node

/**
 * psmux-install — Install the psmux agent orchestrator skill for any agent harness.
 *
 * Usage:
 *   psmux-install [--claude|--codex|--omp|--omc|--agy|--cursor|--all]
 *
 * Each harness has different skill loading conventions:
 *
 *   Claude Code  (.claude/skills/)   — SKILL.md + agents/ subfolder
 *   Codex        (.codex/skills/)    — SKILL.md + agents/ subfolder
 *   OhMyPi       (.omp/skills/)      — SKILL.md + agents/ subfolder
 *   OhMyClaude   (.omc/skills/)      — SKILL.md + agents/ subfolder
 *   agy          (.agy/skills/)      — SKILL.md + agents/ subfolder
 *   Cursor       (.cursor/skills/)   — SKILL.md + agents/ subfolder
 *
 * Differences handled:
 *   - Claude Code: reads agents/ subfolder for sub-agent definitions
 *   - Codex: reads agents/openai.yaml for UI metadata
 *   - OhMyPi: uses pi.skills config in package.json
 *   - OhMyClaude: reads agents/ for OMC agent routing
 *   - agy: reads agents/ for agy agent definitions
 *   - Cursor: reads agents/ for Cursor rules
 */

import { existsSync, mkdirSync, cpSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = resolve(__dirname, "..");

const HARNESS_CONFIG = {
  claude: {
    dir: ".claude",
    skillPath: ["skills", "psmux-agent-orchestrator"],
    postInstall: (target) => {
      // Claude Code: write a .claude/agents/psmux-orchestrator.md reference
      const agentsDir = resolve(target, "..", "..", "agents");
      mkdirSync(agentsDir, { recursive: true });
      const src = resolve(SKILL_DIR, "agents", "orchestrator.md");
      if (existsSync(src)) {
        cpSync(src, resolve(agentsDir, "psmux-orchestrator.md"));
      }
    },
  },
  codex: {
    dir: ".codex",
    skillPath: ["skills", "psmux-agent-orchestrator"],
    postInstall: () => {
      // Codex: agents/openai.yaml is already in the agents/ folder
    },
  },
  omp: {
    dir: ".omp",
    skillPath: ["skills", "psmux-agent-orchestrator"],
    postInstall: () => {
      // OhMyPi: pi.skills in package.json handles discovery
    },
  },
  omc: {
    dir: ".omc",
    skillPath: ["skills", "psmux-agent-orchestrator"],
    postInstall: (target) => {
      // OhMyClaude: write OMC agent config
      const omcDir = resolve(target, "..", "..");
      const agentsDir = resolve(omcDir, "agents");
      mkdirSync(agentsDir, { recursive: true });
      const src = resolve(SKILL_DIR, "agents", "orchestrator.md");
      if (existsSync(src)) {
        cpSync(src, resolve(agentsDir, "psmux-orchestrator.md"));
      }
    },
  },
  agy: {
    dir: ".agy",
    skillPath: ["skills", "psmux-agent-orchestrator"],
    postInstall: (target) => {
      // agy: write agent definitions
      const agyDir = resolve(target, "..", "..");
      const agentsDir = resolve(agyDir, "agents");
      mkdirSync(agentsDir, { recursive: true });
      for (const agent of ["orchestrator", "design", "research", "ml-engineer", "evaluator", "preview", "hooks-master"]) {
        const src = resolve(SKILL_DIR, "agents", `${agent}.md`);
        if (existsSync(src)) {
          cpSync(src, resolve(agentsDir, `psmux-${agent}.md`));
        }
      }
    },
  },
  cursor: {
    dir: ".cursor",
    skillPath: ["skills", "psmux-agent-orchestrator"],
    postInstall: (target) => {
      // Cursor: write .cursorrules reference
      const rulesPath = resolve(target, "..", "..", ".cursorrules");
      const content = [
        "# psmux Agent Orchestration",
        "",
        "This project uses psmux for multi-agent orchestration on Windows.",
        "See .cursor/skills/psmux-agent-orchestrator/SKILL.md for the full skill definition.",
        "See .cursor/skills/psmux-agent-orchestrator/agents/ for sub-agent specifications.",
        "",
        "Available agents: orchestrator, design, research, ml-engineer, evaluator, preview, hooks-master",
      ].join("\n");
      writeFileSync(rulesPath, content, "utf-8");
    },
  },
};

function getHome() {
  return process.env.USERPROFILE || process.env.HOME || resolve("~");
}

function installForHarness(name) {
  const config = HARNESS_CONFIG[name];
  if (!config) {
    console.error(`Unknown harness: ${name}`);
    return false;
  }

  const home = getHome();
  const target = resolve(home, config.dir, ...config.skillPath);

  console.log(`\n  Installing psmux for ${name}...`);

  // Create target directory
  mkdirSync(target, { recursive: true });

  // Copy SKILL.md
  const skillSrc = resolve(SKILL_DIR, "SKILL.md");
  if (existsSync(skillSrc)) {
    cpSync(skillSrc, resolve(target, "SKILL.md"));
    console.log(`  ✓ SKILL.md → ${target}/`);
  }

  // Copy agents/ folder
  const agentsSrc = resolve(SKILL_DIR, "agents");
  const agentsTarget = resolve(target, "agents");
  if (existsSync(agentsSrc)) {
    mkdirSync(agentsTarget, { recursive: true });
    const agentFiles = ["orchestrator.md", "design.md", "research.md", "ml-engineer.md", "evaluator.md", "preview.md", "hooks-master.md", "openai.yaml"];
    for (const file of agentFiles) {
      const src = resolve(agentsSrc, file);
      if (existsSync(src)) {
        cpSync(src, resolve(agentsTarget, file));
      }
    }
    console.log(`  ✓ agents/ → ${agentsTarget}/`);
  }

  // Run harness-specific post-install
  if (config.postInstall) {
    config.postInstall(target);
  }

  console.log(`  ✓ Installed for ${name}\n`);
  return true;
}

function showHelp() {
  console.log(`
  psmux-install — Install psmux agent orchestrator for any harness

  Usage:
    psmux-install [--claude|--codex|--omp|--omc|--agy|--cursor|--all]

  Options:
    --claude     Install for Claude Code  (.claude/skills/psmux-agent-orchestrator)
    --codex      Install for Codex         (.codex/skills/psmux-agent-orchestrator)
    --omp        Install for OhMyPi        (.omp/skills/psmux-agent-orchestrator)
    --omc        Install for OhMyClaude    (.omc/skills/psmux-agent-orchestrator)
    --agy        Install for agy CLI       (.agy/skills/psmux-agent-orchestrator)
    --cursor     Install for Cursor        (.cursor/skills/psmux-agent-orchestrator)
    --all        Install for all detected harnesses

  Examples:
    psmux-install --claude
    psmux-install --codex
    psmux-install --all
`);
}

// --- Main ---

const args = process.argv.slice(2);

if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
  showHelp();
  process.exit(0);
}

if (args.includes("--all")) {
  const harnesses = Object.keys(HARNESS_CONFIG);
  let installed = 0;
  for (const name of harnesses) {
    if (installForHarness(name)) installed++;
  }
  console.log(`  Done. Installed for ${installed}/${harnesses.length} harnesses.\n`);
  process.exit(0);
}

const harnessFlags = ["--claude", "--codex", "--omp", "--omc", "--agy", "--cursor"];
let installed = 0;
for (const arg of args) {
  const name = arg.replace("--", "");
  if (harnessFlags.includes(arg) && installForHarness(name)) {
    installed++;
  }
}

if (installed === 0) {
  console.error("No valid harness specified. Use --claude, --codex, --omp, --omc, --agy, --cursor, or --all.");
  showHelp();
  process.exit(1);
}

console.log(`  Done. Installed for ${installed} harness(es).\n`);