#!/usr/bin/env node

/**
 * postinstall.mjs — Runs after npm install to auto-install the psmux skill
 * for detected agent harnesses on the current machine.
 *
 * Detects: Claude Code, Codex, OhMyPi, OhMyClaude, agy CLI, Cursor
 * Installs: SKILL.md + agents/ to the appropriate skill directory
 */

import { existsSync, mkdirSync, cpSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = resolve(__dirname, "..");

const HARNESS_PATHS = [
  { name: "Claude Code",  dir: ".claude",  skillPath: ["skills", "psmux-agent-orchestrator"] },
  { name: "Codex",        dir: ".codex",   skillPath: ["skills", "psmux-agent-orchestrator"] },
  { name: "OhMyPi",       dir: ".omp",     skillPath: ["skills", "psmux-agent-orchestrator"] },
  { name: "OhMyClaude",   dir: ".omc",     skillPath: ["skills", "psmux-agent-orchestrator"] },
  { name: "agy",          dir: ".agy",     skillPath: ["skills", "psmux-agent-orchestrator"] },
  { name: "Cursor",       dir: ".cursor",  skillPath: ["skills", "psmux-agent-orchestrator"] },
];

function getHome() {
  return process.env.USERPROFILE || process.env.HOME || resolve("~");
}

function installForHarness(name, targetDir) {
  const target = resolve(targetDir, ...HARNESS_PATHS.find((h) => h.name === name).skillPath);

  mkdirSync(target, { recursive: true });

  // Copy SKILL.md
  const skillSrc = resolve(SKILL_DIR, "SKILL.md");
  if (existsSync(skillSrc)) {
    cpSync(skillSrc, resolve(target, "SKILL.md"));
  }

  // Copy agents/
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
  }

  return target;
}

// --- Main ---

const home = getHome();
let installed = 0;

console.log("\n  [psmux] Checking for agent harnesses...\n");

for (const harness of HARNESS_PATHS) {
  const harnessDir = resolve(home, harness.dir);
  if (existsSync(harnessDir)) {
    try {
      const target = installForHarness(harness.name, home);
      console.log(`  ✓ ${harness.name} → ${target}`);
      installed++;
    } catch (e) {
      console.warn(`  ✗ ${harness.name}: ${e.message}`);
    }
  }
}

if (installed > 0) {
  console.log(`\n  [psmux] Installed for ${installed} harness(es). Restart to activate.\n`);
} else {
  console.log("  No agent harnesses detected. Install manually:\n");
  console.log("    psmux-install --claude    # Claude Code");
  console.log("    psmux-install --codex     # Codex");
  console.log("    psmux-install --omp       # OhMyPi");
  console.log("    psmux-install --omc       # OhMyClaude");
  console.log("    psmux-install --agy       # agy CLI");
  console.log("    psmux-install --cursor    # Cursor");
  console.log("    psmux-install --all       # All detected\n");
}