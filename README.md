# daily-todo

A daily markdown-based todo CLI. Tasks are stored as markdown files in a local `todos/` folder, one file per day.

## Installation

```bash
npm install
npm run build
npm link  # makes `todo` available globally
```

## Usage

```bash
todo add "Buy groceries"
todo list
todo list 2026-03-18   # list a specific date
todo list --all        # list every todo file
todo list --last       # list the most recent day with todos before today
todo done 0
todo undo 0
todo delete 1
todo migrate 2026-03-18  # move that date's pending tasks to today
```

All commands accept optional date flags:

```bash
todo list --yesterday
todo add "Fix bug" --date 2026-03-18
```

## Commands

| Command | Description |
|---|---|
| `add <task>` | Add a new task |
| `list [date]` | List tasks for a date (default: today); `--all` lists every file, `--last` the most recent day before today |
| `done <index>` | Toggle a task done/undone |
| `undo <index>` | Mark a done task as not done |
| `delete <index>` | Delete a task |
| `migrate [date]` | Move a date's pending tasks to today (default: yesterday) |

Tasks are saved to `todos/YYYY-MM-DD.md` as standard markdown checkboxes.
