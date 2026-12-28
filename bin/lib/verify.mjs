// `agentsmyth verify [--json]` — runs the repository's own checks from
// workflow/config/verification.yaml and decides pass or fail itself (WP-R31l).
//
// Exit 0: every required command passed or was unsteady. Exit 1: a required command failed, timed
// out or wasn't found. Exit 2: nothing could be judged (config missing, broken, or without a
// required command).
//
// runChecks() is the same answer for code: the run loop (WP-R31d) calls it with `wrap` to put each
// command in a sandbox.
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadConfig } from './config.mjs';
import { endAll, runCommand } from './command.mjs';

// Set on every command verify runs, so a verify started by one of them can tell it is nested.
// Matching the command text would miss `npm run verify`, which calls it indirectly.
const RUNNING_ROOT = 'AGENTSMYTH_VERIFY_ROOT';
const RUNNING_ID = 'AGENTSMYTH_VERIFY_COMMAND';

function real(p) {
  try { return realpathSync(p); } catch { return resolve(p); }
}

// Returns { ok, results } — exactly what --json prints — or { ok: false, results: [], error }.
export async function runChecks(dir, { wrap, baseEnv = process.env } = {}) {
  const config = loadConfig(dir);
  if (!config.ok) return { ok: false, results: [], error: config.error };
  const root = real(config.configRoot);
  if (baseEnv[RUNNING_ROOT] && real(baseEnv[RUNNING_ROOT]) === root) {
    return { ok: false, results: [], error: `agentsmyth: verify is already running for this repo; command "${baseEnv[RUNNING_ID]}" can't run it again.` };
  }

  const results = [];
  for (const c of config.commands) {
    const options = {
      cwd: resolve(config.gitRoot, c.cwd),
      env: { ...c.env, [RUNNING_ROOT]: root, [RUNNING_ID]: c.id },
      seconds: c.timeout_seconds,
      wrap,
      baseEnv,
    };
    const first = await runCommand(c.command, options);
    let status = first.status;
    let run = first;
    // A failure runs once more on the same files. Passing then makes it unsteady: a pass, named.
    // A timeout or a missing program is not tried again.
    if (first.status === 'fail') {
      const second = await runCommand(c.command, options);
      status = second.status === 'pass' ? 'unsteady' : 'fail';
      run = status === 'unsteady' ? { ...first, seconds: first.seconds + second.seconds } : second;
    }
    if (status === 'refused') status = 'fail';
    results.push({ id: c.id, required: c.required, status, seconds: Math.round(run.seconds * 10) / 10, tail: run.tail });
  }
  const ok = results.every((r) => !r.required || r.status === 'pass' || r.status === 'unsteady');
  return { ok, results };
}

function write(stream, text) {
  return new Promise((done) => stream.write(text, done));
}

function human(res) {
  const lines = [];
  for (const r of res.results) {
    lines.push(`  ${r.status.padEnd(9)} ${r.id}${r.required ? '' : ' (optional)'}  ${r.seconds}s`);
    if (r.status !== 'pass' && r.status !== 'unsteady' && r.tail) {
      for (const t of r.tail.split('\n')) lines.push(`      ${t}`);
    }
  }
  const failed = res.results.filter((r) => r.required && r.status !== 'pass' && r.status !== 'unsteady');
  const unsteady = res.results.filter((r) => r.status === 'unsteady').map((r) => r.id);
  lines.push('');
  lines.push(failed.length === 0
    ? 'agentsmyth verify: every required check passed.'
    : `agentsmyth verify: ${failed.length} required check(s) did not pass: ${failed.map((r) => r.id).join(', ')}.`);
  if (unsteady.length) lines.push(`  unsteady (failed once, then passed): ${unsteady.join(', ')}`);
  return lines.join('\n') + '\n';
}

const SIGNAL_CODES = { SIGINT: 130, SIGTERM: 143, SIGHUP: 129 };

// The CLI entry. Returns the exit code; bin/cli.mjs exits with it.
export async function main(args) {
  const json = args.includes('--json');
  const unknown = args.filter((a) => a !== '--json');
  if (unknown.length) {
    await write(process.stderr, `agentsmyth: unknown option "${unknown[0]}". Usage: agentsmyth verify [--json]\n`);
    return 2;
  }
  // Commands run in their own process groups, so a Ctrl-C reaches only verify. It ends them and
  // exits the way a shell reports an interrupted program.
  for (const [signal, code] of Object.entries(SIGNAL_CODES)) {
    process.on(signal, () => { endAll(); process.exit(code); });
  }

  const res = await runChecks(process.cwd());
  if (res.error) {
    if (json) await write(process.stdout, `${JSON.stringify({ ok: false, results: [], error: res.error })}\n`);
    else await write(process.stderr, `${res.error}\n`);
    return 2;
  }
  await write(process.stdout, json ? `${JSON.stringify(res)}\n` : human(res));
  return res.ok ? 0 : 1;
}
