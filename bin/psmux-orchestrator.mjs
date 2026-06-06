#!/usr/bin/env node

/**
 * psmux-orchestrator — CLI entry point for the psmux agent orchestrator.
 *
 * Usage:
 *   psmux-orchestrator [command] [options]
 *
 * Commands:
 *   list-agents          List available sub-agents
 *   show <agent>         Show agent spec
 *   dispatch <task>      Dispatch a task to a sub-agent in a psmux session
 *   orchestrate <task>   Decompose and orchestrate across multiple agents
 *   install              Install the skill for the current agent harness
 *   help                 Show this help
 */

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync, execSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = resolve(__dirname, "..");
const AGENTS_DIR = resolve(SKILL_DIR, "agents");

function getAgents() {
  if (!existsSync(AGENTS_DIR)) return [];
  return readdirSync(AGENTS_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.replace(/\.md$/, ""));
}

function readAgent(name) {
  const path = resolve(AGENTS_DIR, `${name}.md`);
  if (!existsSync(path)) return null;
  const content = readFileSync(path, "utf-8");
  const desc = content.match(/^description:\s*"(.+?)"/m);
  return { name, description: desc ? desc[1] : "(no description)", content };
}

function listAgents() {
  const agents = getAgents();
  console.log("\n  psmux Agent Roster\n");
  console.log("  Available sub-agents:\n");
  for (const name of agents) {
    const agent = readAgent(name);
    if (agent) {
      console.log(`  ${name.padEnd(16)} ${agent.description.slice(0, 70)}...`);
    }
  }
  console.log(
    "\n  Use: psmux-orchestrator show <agent>  to see full spec\n"
  );
}

function showAgent(name) {
  const agent = readAgent(name);
  if (!agent) {
    console.error(`Agent "${name}" not found.`);
    console.error(`Available: ${getAgents().join(", ")}`);
    process.exit(1);
  }
  console.log(`\n  === ${agent.name} ===\n`);
  console.log(`  ${agent.description}\n`);
  console.log("  ---\n");
  // Print the body (skip frontmatter)
  const body = agent.content.replace(/^---[\s\S]*?---\n/, "");
  console.log(body);
}

function dispatchTask(task, agentName) {
  if (!agentName) {
    console.error("Usage: psmux-orchestrator dispatch <task> --agent <name>");
    process.exit(1);
  }
  const agent = readAgent(agentName);
  if (!agent) {
    console.error(`Agent "${agentName}" not found.`);
    process.exit(1);
  }

  // Check psmux is available
  try {
    execSync("psmux --version", { stdio: "pipe" });
  } catch {
    console.error("psmux is not installed. Install it first.");
    process.exit(1);
  }

  const sessionName = `agent-${agentName}-${Date.now().toString(36)}`;
  const cmd = `codex exec "${task}"`;

  console.log(`\n  Dispatching to ${agentName} in session "${sessionName}"...\n`);

  try {
    execSync(`psmux new-session -d -s "${sessionName}" -- ${cmd}`, {
      stdio: "inherit",
    });
    console.log(`  Session "${sessionName}" created.`);
    console.log(`  Monitor: psmux capture-pane -p -S -30 -t "${sessionName}"`);
    console.log(`  Attach:  psmux attach -t "${sessionName}"`);
    console.log(`  Kill:    psmux kill-session -t "${sessionName}"\n`);
  } catch (e) {
    console.error(`Failed to dispatch: ${e.message}`);
    process.exit(1);
  }
}

function orchestrate(task) {
  console.log(`\n  Orchestrating: "${task}"\n`);
  console.log("  This task requires the orchestrator agent to decompose and dispatch.\n");
  console.log("  Load the orchestrator spec:\n");
  console.log(`    psmux-orchestrator show orchestrator\n`);
  console.log("  Then follow the orchestration patterns in agents/orchestrator.md\n");
}

function installForHarness() {
  const harness = detectHarness();
  if (!harness) {
    console.error(
      "Could not detect agent harness. Use --claude, --codex, --omp, --omc, --agy, or --cursor."
    );
    process.exit(1);
  }
  installSkill(harness);
}

function detectHarness() {
  // Check environment variables and common paths
  if (process.env.CODEX_HOME || existsSync(resolve(process.env.HOME || "~", ".codex"))) return "codex";
  if (process.env.CLAUDE_HOME || existsSync(resolve(process.env.HOME || "~", ".claude"))) return "claude";
  if (process.env.OMP_HOME || existsSync(resolve(process.env.HOME || "~", ".omp"))) return "omp";
  if (process.env.OMC_HOME || existsSync(resolve(process.env.HOME || "~", ".omc"))) return "omc";
  if (process.env.AGY_HOME || existsSync(resolve(process.env.HOME || "~", ".agy"))) return "agy";
  if (process.env.CURSOR_HOME || existsSync(resolve(process.env.HOME || "~", ".cursor"))) return "cursor";
  return null;
}

function installSkill(harness) {
  const targets = {
    claude: resolve(process.env.HOME || "~", ".claude", "skills", "psmux"),
    codex: resolve(process.env.HOME || "~", ".codex", "skills", "psmux"),
    omp: resolve(process.env.HOME || "~", ".omp", "skills", "psmux"),
    omc: resolve(process.env.HOME || "~", ".omc", "skills", "psmux"),
    agy: resolve(process.env.HOME || "~", ".agy", "skills", "psmux"),
    cursor: resolve(process.env.HOME || "~", ".cursor", "skills", "psmux"),
  };

  const target = targets[harness];
  if (!target) {
    console.error(`Unknown harness: ${harness}`);
    process.exit(1);
  }

  console.log(`\n  Installing psmux skill for ${harness}...\n`);

  try {
    execSync(`mkdir -p "${target}"`, { stdio: "pipe" });
    execSync(`cp -r "${SKILL_DIR}/SKILL.md" "${target}/"`, { stdio: "pipe" });
    execSync(`cp -r "${AGENTS_DIR}" "${target}/"`, { stdio: "pipe" });
    console.log(`  ✓ Installed to ${target}`);
    console.log(`  ✓ SKILL.md + ${getAgents().length} agent specs\n`);
    console.log(`  Restart ${harness} to pick up the skill.\n`);
  } catch (e) {
    console.error(`Install failed: ${e.message}`);
    process.exit(1);
  }
}

function showHelp() {
  console.log(`
  psmux-orchestrator — Agent Orchestration CLI

  Usage:
    psmux-orchestrator <command> [options]

  Commands:
    list-agents                          List all available sub-agents
    show <agent>                         Show full agent specification
    dispatch <task> --agent <name>       Dispatch task to agent in psmux session
    orchestrate <task>                   Decompose and orchestrate across agents
    install [--claude|--codex|--omp|--omc|--agy|--cursor]
                                         Install skill for the specified harness
    help                                 Show this help

  Examples:
    psmux-orchestrator list-agents
    psmux-orchestrator show orchestrator
    psmux-orchestrator dispatch "Build auth UI" --agent design
    psmux-orchestrator install --claude
    psmux-orchestrator install --codex
`);
}

// --- Main ---

const args = process.argv.slice(2);
const cmd = args[0];

if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") {
  showHelp();
  process.exit(0);
}

switch (cmd) {
  case "list-agents":
  case "ls":
    listAgents();
    break;
  case "show":
    showAgent(args[1]);
    break;
  case "dispatch":
    {
      const agentIdx = args.indexOf("--agent");
      const task = agentIdx > 0 ? args.slice(1, agentIdx).join(" ") : args.slice(1).join(" ");
      const agent = agentIdx > 0 ? args[agentIdx + 1] : null;
      dispatchTask(task, agent);
    }
    break;
  case "orchestrate":
    orchestrate(args.slice(1).join(" "));
    break;
  case "install":
    {
      const harnessFlags = ["--claude", "--codex", "--omp", "--omc", "--agy", "--cursor"];
      const flag = args.find((a) => harnessFlags.includes(a));
      if (flag) {
        installSkill(flag.replace("--", ""));
      } else {
        installForHarness();
      }
    }
    break;
  default:
    console.error(`Unknown command: ${cmd}`);
    showHelp();
    process.exit(1);
}