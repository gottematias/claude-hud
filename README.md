# claude-hud

A zero-dependency, 3-line status line for [Claude Code](https://claude.com/claude-code), built for subscription plans: it shows context-window health, token flow and the 5-hour / weekly quotas instead of dollar cost.

```text
┌─ 📁 claude-hud ⎇ main                 │ [Opus 5.5 · 🧠 high]                   │ ⏱️ 1h 24m
├─ ✎ +120 −30                           │     In:  38.2k    │    Out:   7.1k     │ ⚡ Cache:  41.2k ( 91%)
└─ Ctx: 45.2k/200.0k ( 22.6%) [██░░░░░░] │ 5h:  18% [█░░░░░░░] ↻ 3h 9m            │ Wk:  91% [███████░] ↻ 4d 12h
```

| Line | Left | Middle | Right |
| --- | --- | --- | --- |
| 1 | project and git branch | model and effort | session duration |
| 2 | lines added / removed | session input / output tokens | cache-read tokens and hit ratio of the last request |
| 3 | context window used | 5-hour quota with reset countdown | weekly quota with reset countdown |

Bars turn yellow and red as usage grows (context and 5h: 75% / 90%, weekly: 85% / 95%). Quotas show `n/a` until Claude Code reports `rate_limits` (subscription accounts, after the first response). The layout adapts to the terminal width (`COLUMNS`).

## Install

```bash
npm run install:hud        # or: node scripts/install.js
```

The installer copies the runtime to `~/.claude/hud` (or `$CLAUDE_CONFIG_DIR/hud`), backs up `settings.json` to `settings.json.bak-<timestamp>` and points `statusLine` at it. Restart Claude Code to apply.

Options: `--node <command>` sets the command used to launch Node (default `node`).

## Uninstall

```bash
npm run uninstall:hud
```

Restores the `statusLine` that was configured before installing and removes `~/.claude/hud`.

## Develop

```bash
npm test
echo '{"model":{"display_name":"Opus 5.5"}}' | node bin/hud.js
```

- `src/format.js` – ANSI helpers, bars, token and duration formatting
- `src/metrics.js` – extracts values from the Claude Code payload
- `src/git.js` – branch lookup by reading `.git/HEAD` (no process spawn)
- `src/render.js` – the 3-line grid layout
- `bin/hud.js` – stdin → stdout entrypoint (never throws)

The grid layout and bar thresholds are adapted from [antigravity-hud](https://github.com/gottematias/antigravity-hud).
