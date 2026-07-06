#!/usr/bin/env node
import * as path from 'path';
import * as fs from 'fs';
import { Command } from 'commander';

// --- Path utils ---
const PROJECT_ROOT = path.resolve(__dirname, '..');
const TODOS_DIR = path.join(PROJECT_ROOT, 'todos');

function getFilePath(date: string): string {
  return path.join(TODOS_DIR, `${date}.md`);
}

function localDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function resolveDate(opts: { date?: string; yesterday?: boolean }): string {
  if (opts.date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(opts.date)) {
      console.error(`Invalid date format: "${opts.date}". Expected YYYY-MM-DD.`);
      process.exit(1);
    }
    return opts.date;
  }
  if (opts.yesterday) {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return localDateString(d);
  }
  return localDateString(new Date());
}

// --- File I/O helpers ---
function readLines(filePath: string): string[] {
  if (!fs.existsSync(filePath)) return [];
  const content = fs.readFileSync(filePath, 'utf-8');
  return content.split('\n');
}

function writeLines(filePath: string, lines: string[]): void {
  fs.mkdirSync(TODOS_DIR, { recursive: true });
  fs.writeFileSync(filePath, lines.join('\n'), 'utf-8');
}

// --- Command functions ---
function addTask(task: string, date: string): void {
  const filePath = getFilePath(date);
  const lines = readLines(filePath);
  // Strip trailing empty string to avoid growing blank lines
  if (lines[lines.length - 1] === '') lines.pop();
  lines.push(`- [ ] ${task}`);
  writeLines(filePath, lines);
  console.log(`Added: ${task}`);
}

function lastTodoDate(): string | null {
  if (!fs.existsSync(TODOS_DIR)) return null;
  const today = localDateString(new Date());
  const dates = fs
    .readdirSync(TODOS_DIR)
    .filter(f => /^\d{4}-\d{2}-\d{2}\.md$/.test(f))
    .map(f => f.replace(/\.md$/, ''))
    .filter(d => d < today)
    .sort();
  return dates.length > 0 ? dates[dates.length - 1] : null;
}

function listAllTasks(): void {
  if (!fs.existsSync(TODOS_DIR)) {
    console.log('No todo files found.');
    return;
  }
  const files = fs
    .readdirSync(TODOS_DIR)
    .filter(f => /^\d{4}-\d{2}-\d{2}\.md$/.test(f))
    .sort();
  if (files.length === 0) {
    console.log('No todo files found.');
    return;
  }
  files.forEach((file, fi) => {
    if (fi > 0) console.log('');
    listTasks(file.replace(/\.md$/, ''));
  });
}

function listTasks(date: string): void {
  const filePath = getFilePath(date);
  const lines = readLines(filePath);
  const tasks = lines.filter(l => l.startsWith('- ['));
  console.log(`tasks for ${date}`);
  if (tasks.length === 0) {
    return;
  }
  tasks.forEach((task, i) => console.log(`[${i}] ${task}`));
}

function doneTask(index: string, date: string): void {
  const i = parseInt(index, 10);
  const filePath = getFilePath(date);
  const lines = readLines(filePath);
  const tasks = lines.filter(l => l.startsWith('- ['));
  if (i < 0 || i >= tasks.length) {
    console.error(`Index ${i} out of range (0–${tasks.length - 1})`);
    process.exit(1);
  }
  const target = tasks[i];
  const fileIndex = lines.indexOf(target);
  if (target.startsWith('- [ ]')) {
    lines[fileIndex] = target.replace('- [ ]', '- [x]');
  } else {
    lines[fileIndex] = target.replace('- [x]', '- [ ]');
  }
  writeLines(filePath, lines);
  console.log(`Toggled: ${lines[fileIndex]}`);
}

function undoTask(index: string, date: string): void {
  const i = parseInt(index, 10);
  const filePath = getFilePath(date);
  const lines = readLines(filePath);
  const tasks = lines.filter(l => l.startsWith('- ['));
  if (i < 0 || i >= tasks.length) {
    console.error(`Index ${i} out of range (0–${tasks.length - 1})`);
    process.exit(1);
  }
  const target = tasks[i];
  const fileIndex = lines.indexOf(target);
  if (!target.startsWith('- [x]')) {
    console.log(`Already not done: ${target}`);
    return;
  }
  lines[fileIndex] = target.replace('- [x]', '- [ ]');
  writeLines(filePath, lines);
  console.log(`Undone: ${lines[fileIndex]}`);
}

function deleteTask(index: string, date: string): void {
  const i = parseInt(index, 10);
  const filePath = getFilePath(date);
  const lines = readLines(filePath);
  const tasks = lines.filter(l => l.startsWith('- ['));
  if (i < 0 || i >= tasks.length) {
    console.error(`Index ${i} out of range (0–${tasks.length - 1})`);
    process.exit(1);
  }
  const target = tasks[i];
  const fileIndex = lines.indexOf(target);
  lines.splice(fileIndex, 1);
  writeLines(filePath, lines);
  console.log(`Deleted: ${target}`);
}

function migrateTasks(fromDate: string, toDate: string): void {
  const fromPath = getFilePath(fromDate);
  const toPath = getFilePath(toDate);
  const fromLines = readLines(fromPath);
  const pending = fromLines.filter(l => l.startsWith('- [ ]'));
  if (pending.length === 0) {
    console.log(`No pending tasks on ${fromDate} to migrate.`);
    return;
  }
  const toLines = readLines(toPath);
  if (toLines[toLines.length - 1] === '') toLines.pop();
  const existing = new Set(toLines.filter(l => l.startsWith('- [')));
  let moved = 0;
  for (const task of pending) {
    if (existing.has(task)) continue;
    toLines.push(task);
    existing.add(task);
    moved++;
  }
  writeLines(toPath, toLines);
  console.log(`Migrated ${moved} task(s) from ${fromDate} to ${toDate}.`);
}

// --- Commander wiring ---
const program = new Command();

program
  .name('todo')
  .description('Daily markdown-based todo CLI')
  .version('1.0.0');

program
  .command('add <task>')
  .description('Add a new task')
  .option('--date <YYYY-MM-DD>', 'Target date (default: today)')
  .option('--yesterday', 'Target yesterday')
  .action((task, opts) => addTask(task, resolveDate(opts)));

program
  .command('list [date]')
  .description('List tasks for a date (default: today), or all dates with --all')
  .option('--all', 'List tasks from all todo files')
  .option('--last', 'List the most recent day with todos before today')
  .option('--date <YYYY-MM-DD>', 'Target date (default: today)')
  .option('--yesterday', 'Target yesterday')
  .action((date, opts) => {
    if (opts.all) {
      listAllTasks();
      return;
    }
    if (opts.last) {
      const last = lastTodoDate();
      if (!last) {
        console.log('No todo files found before today.');
        return;
      }
      listTasks(last);
      return;
    }
    listTasks(resolveDate({ ...opts, date: date ?? opts.date }));
  });

program
  .command('done <index>')
  .description('Toggle a task done/undone by index')
  .option('--date <YYYY-MM-DD>', 'Target date (default: today)')
  .option('--yesterday', 'Target yesterday')
  .action((index, opts) => doneTask(index, resolveDate(opts)));

program
  .command('undo <index>')
  .description('Mark a done task as not done by index')
  .option('--date <YYYY-MM-DD>', 'Target date (default: today)')
  .option('--yesterday', 'Target yesterday')
  .action((index, opts) => undoTask(index, resolveDate(opts)));

program
  .command('delete <index>')
  .description('Delete a task by index')
  .option('--date <YYYY-MM-DD>', 'Target date (default: today)')
  .option('--yesterday', 'Target yesterday')
  .action((index, opts) => deleteTask(index, resolveDate(opts)));

program
  .command('migrate [date]')
  .description("Move a date's pending tasks to today (default source: yesterday)")
  .option('--from <YYYY-MM-DD>', 'Source date (default: yesterday)')
  .option('--to <YYYY-MM-DD>', 'Target date (default: today)')
  .action((date, opts) => {
    if (date) opts.from = date;
    const dateRe = /^\d{4}-\d{2}-\d{2}$/;
    for (const [k, v] of [['from', opts.from], ['to', opts.to]]) {
      if (v && !dateRe.test(v)) {
        console.error(`Invalid ${k} date: "${v}". Expected YYYY-MM-DD.`);
        process.exit(1);
      }
    }
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const from = opts.from ?? localDateString(yesterday);
    const to = opts.to ?? localDateString(new Date());
    migrateTasks(from, to);
  });

program
  .command('help [command]')
  .description('Show help for all commands, or detailed help for one command')
  .action(command => {
    if (command) {
      const cmd = program.commands.find(c => c.name() === command);
      if (!cmd) {
        console.error(`Unknown command: "${command}"`);
        process.exit(1);
      }
      cmd.outputHelp();
    } else {
      program.outputHelp();
    }
  });

program.parse(process.argv);
