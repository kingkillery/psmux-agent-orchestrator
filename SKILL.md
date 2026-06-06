---
name: psmux-agent-orchestrator
description: "Orchestrate multiple sub-agents on Windows using psmux (tmux-compatible terminal multiplexer). Use when spawning parallel agent sessions (Codex, Claude Code, OMP), running interactive TUI agents in background panes, capturing pane output for monitoring, or coordinating multi-agent workflows on Windows. Do NOT use on Linux/macOS — use native tmux instead. psmux is installed as `psmux`, `pmux`, and `tmux` on this machine."
---

# psmux — Windows Terminal Multiplexer for Agent Orchestration

psmux is a tmux-compatible terminal multiplexer for Windows. It ships as `psmux`, `pmux`, and `tmux` — all three names work. On this machine, it's installed at `C:\Users\prest\AppData\Local\Microsoft\WinGet\Links\psmux.exe`.

## When to use

- **Parallel agent spawning**: run Codex, Claude Code, or OMP agents in separate panes/sessions and coordinate them
- **Interactive TUI agents**: launch agents that need a real terminal (e.g., `codex` TUI mode, `claude` interactive) in background panes
- **Multi-agent coordination**: fan out work to N agents, monitor progress via pane capture, relay context between them
- **Long-running background agents**: keep agents alive beyond a single reasoning burst
- **Pane output capture**: read agent progress without attaching to the session

## When NOT to use

- On Linux/macOS — use native `tmux` instead
- For single-turn headless agent calls — use `codex exec`, `claude -p`, or direct CLI instead
- For in-process subagent fanout — use the harness's native `task`/`spawn_agent` tools instead

## Sub-Agent Roster

This skill bundles specialized sub-agents in `agents/` for the orchestrator to dispatch:

| Agent | File | Specialty |
|-------|------|-----------|
| orchestrator | `agents/orchestrator.md` | Decompose work, dispatch to psmux sessions, monitor, merge results |
| design | `agents/design.md` | UI/UX design, DESIGN.md generation from brand references (awesome-design-md) |
| research | `agents/research.md` | Multi-source research across Reddit, X, YouTube, HN, GitHub (last30days pattern) |
| ml-engineer | `agents/ml-engineer.md` | ML training, datasets, Hugging Face ecosystem, papers (ml-intern pattern) |
| evaluator | `agents/evaluator.md` | LLM-as-a-judge scoring, heuristic/statistical evals (AutoEvals) |
| preview | `agents/preview.md` | Native WebView preview windows via Glimpse (no browser needed) |
| hooks-master | `agents/hooks-master.md` | Claude Code hooks lifecycle, security validators, TTS/notifications |

### Orchestration flow

1. **Orchestrator** receives a complex request and decomposes it into sub-tasks
2. Each sub-task is dispatched to a specialized agent in its own psmux session/pane
3. The orchestrator monitors progress via `psmux capture-pane` and polls for completion
4. Results are collected, merged, and cleaned up

See `agents/orchestrator.md` for full orchestration patterns and dispatch templates.

## Quick Reference

### Session lifecycle

```powershell
# Create a new session (detached)
psmux new-session -d -s agent-work

# Create a session running a specific command
psmux new-session -d -s codex-agent -- codex

# List all sessions
psmux list-sessions

# Attach to a session (interactive)
psmux attach -t agent-work

# Kill a session
psmux kill-session -t agent-work

# Kill all sessions and the server
psmux kill-server
```

### Window management

```powershell
# Create a new window in an existing session
psmux new-window -t agent-work -n backend

# Rename current window
psmux rename-window -t agent-work:1 "worker-1"

# Select window by index
psmux select-window -t agent-work:2

# List windows
psmux list-windows -t agent-work
```

### Pane management

```powershell
# Split pane horizontally (side by side)
psmux split-window -h -t agent-work

# Split pane vertically (top/bottom)
psmux split-window -v -t agent-work

# Split with percentage size
psmux split-window -h -p 50 -t agent-work

# Split into a specific directory
psmux split-window -h -c C:\path\to\project -t agent-work

# Kill current pane
psmux kill-pane -t agent-work:1.1

# List panes
psmux list-panes -t agent-work

# Select pane by direction
psmux select-pane -D -t agent-work  # down
psmux select-pane -R -t agent-work  # right

# Resize pane
psmux resize-pane -D 5 -t agent-work  # grow down 5 rows
psmux resize-pane -R 10 -t agent-work # grow right 10 cols

# Toggle pane zoom
psmux resize-pane -Z -t agent-work
```

### Sending keys and capturing output

```powershell
# Send keystrokes to a pane
psmux send-keys -t agent-work:1.1 "cd C:\project && codex exec 'analyze this'" Enter

# Send literal text (no key parsing)
psmux send-keys -l -t agent-work:1.1 "some text with special chars"

# Capture pane content to stdout
psmux capture-pane -p -t agent-work:1.1

# Capture last N lines
psmux capture-pane -p -S -50 -t agent-work:1.1

# Save buffer to file
psmux save-buffer -a -t agent-work:1.1 C:\temp\pane-output.txt
```

### Target syntax

```
session:window.pane     Full target path
:2                      Window 2 in current session
:2.1                    Pane 1 of window 2
%3                      Pane by pane ID
@4                      Window by window ID
work:2                  Window 2 in session "work"
```

## Agent Orchestration Patterns

### Pattern 1: Parallel agent fanout

Spawn multiple agents in separate sessions, let them work independently, then collect results:

```powershell
# Session A: backend agent
psmux new-session -d -s agent-a -- codex exec "Refactor auth module to use JWT"

# Session B: frontend agent
psmux new-session -d -s agent-b -- codex exec "Build React dashboard for user management"

# Session C: API agent
psmux new-session -d -s agent-c -- claude -p "Design REST API for user management"

# Wait for all to finish, then collect output
sleep 30
$outputA = psmux capture-pane -p -S -100 -t agent-a
$outputB = psmux capture-pane -p -S -100 -t agent-b
$outputC = psmux capture-pane -p -S -100 -t agent-c

# Clean up
psmux kill-session -t agent-a
psmux kill-session -t agent-b
psmux kill-session -t agent-c
```

### Pattern 2: Interactive TUI agent in background

Run an interactive agent (Codex TUI, Claude Code) in a detached pane, send tasks, and monitor:

```powershell
# Start Codex TUI in a detached session
psmux new-session -d -s codex-tui -x 140 -y 40

# Send a task
psmux send-keys -t codex-tui "Refactor the auth module to use JWT tokens" Enter

# Wait and check progress
sleep 15
psmux capture-pane -p -S -60 -t codex-tui

# Send follow-up
psmux send-keys -t codex-tui "Now add unit tests for the new JWT code" Enter

# Exit when done
psmux send-keys -t codex-tui "/exit" Enter
sleep 2
psmux kill-session -t codex-tui
```

### Pattern 3: Multi-pane coordination in one session

Use split panes within one session for closely coordinated agents:

```powershell
# Create session with initial pane
psmux new-session -d -s team -n coordinator

# Split into 3 panes
psmux split-window -h -t team:0  # pane 0.1 (right)
psmux split-window -v -t team:0.0  # pane 0.0 splits into 0.0 (top-left) and 0.2 (bottom-left)

# Launch agents in each pane
psmux send-keys -t team:0.0 "codex exec 'Build data layer'" Enter
psmux send-keys -t team:0.1 "codex exec 'Build API layer'" Enter
psmux send-keys -t team:0.2 "codex exec 'Build UI layer'" Enter

# Monitor all panes
psmux capture-pane -p -S -30 -t team:0.0
psmux capture-pane -p -S -30 -t team:0.1
psmux capture-pane -p -S -30 -t team:0.2

# Clean up
psmux kill-session -t team
```

### Pattern 4: Pipeline with handoff

Chain agents where each stage depends on the previous:

```powershell
# Stage 1: Analysis
psmux new-session -d -s stage-1 -- codex exec "Analyze the codebase and identify refactoring targets"
sleep 30
$analysis = psmux capture-pane -p -S -100 -t stage-1
psmux kill-session -t stage-1

# Stage 2: Plan (receives analysis context)
psmux new-session -d -s stage-2 -- codex exec "Create refactoring plan based on: $analysis"
sleep 20
$plan = psmux capture-pane -p -S -100 -t stage-2
psmux kill-session -t stage-2

# Stage 3: Execute (receives plan)
psmux new-session -d -s stage-3 -- codex exec "Execute the refactoring plan: $plan"
sleep 60
$result = psmux capture-pane -p -S -100 -t stage-3
psmux kill-session -t stage-3
```

### Pattern 5: OMP agent orchestration

Launch multiple OMP agents in parallel sessions:

```powershell
# Start OMP agents in separate sessions
psmux new-session -d -s omp-research -- omp run "Research latest AI papers on agent orchestration"
psmux new-session -d -s omp-code -- omp run "Implement the agent coordination protocol"
psmux new-session -d -s omp-test -- omp run "Write tests for the coordination module"

# Poll for completion
while ($true) {
    $sessions = psmux list-sessions
    if (-not ($sessions -match "omp-")) { break }
    Start-Sleep -Seconds 10
}

# Collect all outputs
$research = psmux capture-pane -p -S -200 -t omp-research
$code = psmux capture-pane -p -S -200 -t omp-code
$test = psmux capture-pane -p -S -200 -t omp-test
```

## Configuration

psmux reads config on startup from the first file found:
- `%USERPROFILE%\.psmux.conf`
- `%USERPROFILE%\.psmuxrc`
- `%USERPROFILE%\.tmux.conf`
- `%USERPROFILE%\.config\psmux\psmux.conf`

Config syntax is tmux-compatible. Example `~/.psmux.conf`:

```ini
# Change prefix to Ctrl+a
set -g prefix C-a

# Use PowerShell 7 as default shell
set -g default-shell pwsh

# Or use cmd.exe
# set -g default-shell cmd
# set -g default-command "cmd /K"

# Status bar
set -g status-left "[#S] "
set -g status-right "%H:%M %d-%b-%y"
set -g status-style "bg=green,fg=black"

# Key bindings
bind-key -T prefix h split-window -h
bind-key -T prefix v split-window -v
```

## Environment Variables

| Variable | Description |
|---|---|
| `PSMUX_SESSION_NAME` | Default session name |
| `PSMUX_DEFAULT_SESSION` | Fallback default session name |
| `PSMUX_CURSOR_STYLE` | Cursor style (block, underline, bar) |
| `PSMUX_CURSOR_BLINK` | Cursor blinking (1/0) |
| `TMUX` | Set inside psmux panes (tmux-compatible) |
| `TMUX_PANE` | Current pane ID (e.g. %1) |

## Key Bindings (default prefix: Ctrl+B)

| Binding | Action |
|---|---|
| `prefix + c` | Create new window |
| `prefix + n/p` | Next/previous window |
| `prefix + "` | Split pane top/bottom |
| `prefix + %` | Split pane left/right |
| `prefix + o` | Switch to next pane |
| `prefix + z` | Toggle pane zoom |
| `prefix + d` | Detach from session |
| `prefix + [` | Enter copy/scroll mode |
| `prefix + ]` | Paste from buffer |
| `prefix + :` | Enter command mode |
| `prefix + Arrow` | Navigate between panes |
| `prefix + C-Arrow` | Resize pane by 1 |
| `prefix + M-Arrow` | Resize pane by 5 |

## Tips

- **Detect if inside psmux**: check if `$env:TMUX` is set
- **Pane IDs**: use `psmux list-panes -t <session>` to find pane IDs like `%0`, `%1`
- **Scrollback**: default 2000 lines; change with `set -g history-limit 10000`
- **Mouse support**: on by default — click to focus panes, scroll to scrollback
- **Config reload**: `psmux source-file ~/.psmux.conf`
- **Namespace isolation**: use `psmux -L <name>` to run separate server instances
- **Shell config**: psmux launches PowerShell 7 (pwsh) by default on this machine