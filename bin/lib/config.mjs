// Finds, reads and checks workflow/config/verification.yaml for `agentsmyth verify`.
//
// Kept apart from verify.mjs so later pieces (the run loop) can load a repo's checks without
// running them. Reads with bin/lib/yaml.mjs and checks with bin/lib/schema.mjs against this
// package's own copy of the schema, never through definitions_root, so it works when
// definitions_root points nowhere.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, posix, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';
import { commandEnv, parseCommand, refusalMessage } from './command.mjs';
import { checkSchema } from './schema.mjs';
import { parseYaml } from './yaml.mjs';

export const CONFIG_REL = 'workflow/config/verification.yaml';
export const DEFAULT_SECONDS = 1800;

const SCHEMA_PATH = fileURLToPath(new URL('../../src/workflow/schemas/verification.schema.yaml', import.meta.url));

export const COPY = {
  missing: `agentsmyth: ${CONFIG_REL} not found. Run "agentsmyth init" first.`,
  invalid: (message) => `agentsmyth: ${CONFIG_REL} is not valid: ${message}`,
  noCommands: `agentsmyth: no commands to run. Add one under "commands" in ${CONFIG_REL}.`,
  noRequired: `agentsmyth: no required command to run. Set "required: true" on a command in ${CONFIG_REL}.`,
};

// Another copy of the root resolution in lib.mjs (_resolveRepoRoot), check-setup-complete.mjs and
// bin/agentsmyth.mjs (resolveExistingRepoRoot). Neither of those can be imported here: lib.mjs
// exits on a missing definitions_root, and bin/agentsmyth.mjs acts on import.
// test/run-root-resolution-drift-tests.mjs keeps all of them in step; change them together.
//
// configRoot is where workflow/ lives: workspace_root for a polyrepo member, otherwise the git top
// level, otherwise `dir`. gitRoot is where a command's cwd starts: the git top level of `dir`.
export function resolveRoots(dir) {
  const gitRoot = gitTopLevel(dir) ?? dir;
  let configRoot = gitRoot;
  const profilePath = join(dir, 'workflow', 'config', 'repo-profile.yaml');
  if (existsSync(profilePath)) {
    try {
      const text = readFileSync(profilePath, 'utf8');
      if (text.match(/^\s*mode:\s*(.+)$/m)?.[1]?.trim() === 'polyrepo-member') {
        const workspaceRoot = text.match(/^\s*workspace_root:\s*(.+)$/m)?.[1]?.trim();
        if (workspaceRoot) configRoot = workspaceRoot.startsWith('~/') ? join(homedir(), workspaceRoot.slice(2)) : workspaceRoot;
      }
    } catch { /* fall back to git */ }
  }
  return { gitRoot, configRoot };
}

function gitTopLevel(dir) {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: dir, env: commandEnv(process.env, {}), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

// Returns { ok: true, gitRoot, configRoot, configPath, commands } with every default applied, or
// { ok: false, error } with the message to print. Never throws for a problem in the repo's config.
export function loadConfig(dir) {
  const { gitRoot, configRoot } = resolveRoots(dir);
  const configPath = join(configRoot, CONFIG_REL);
  if (!existsSync(configPath)) return { ok: false, error: COPY.missing };

  let value;
  try {
    value = parseYaml(readFileSync(configPath, 'utf8'));
  } catch (err) {
    return { ok: false, error: COPY.invalid(err.message) };
  }
  const schema = parseYaml(readFileSync(SCHEMA_PATH, 'utf8'));
  const errors = checkSchema(value, schema);
  if (errors.length === 0) errors.push(...extraChecks(value.commands));
  if (errors.length > 0) return { ok: false, error: COPY.invalid(errors.join('; ')) };

  if (value.commands.length === 0) return { ok: false, error: COPY.noCommands };
  const commands = value.commands.map((c) => ({
    id: c.id,
    command: c.command,
    cwd: c.cwd ?? '.',
    required: c.required ?? true,
    timeout_seconds: c.timeout_seconds ?? DEFAULT_SECONDS,
    env: c.env ?? {},
  }));
  // Shell syntax is refused here, before anything runs, not when its turn comes (brief R8).
  for (const c of commands) {
    const parsed = parseCommand(c.command);
    if (parsed.refused) return { ok: false, error: refusalMessage(c.id, parsed.refused) };
  }
  if (!commands.some((c) => c.required)) return { ok: false, error: COPY.noRequired };
  return { ok: true, gitRoot, configRoot, configPath, commands };
}

// Rules the schema can't express: ids are unique, and cwd stays a path inside the repo. An absolute
// path is refused on every system, whichever system wrote it.
function extraChecks(commands) {
  const errors = [];
  const seen = new Set();
  commands.forEach((c, i) => {
    if (seen.has(c.id)) errors.push(`the id "${c.id}" is used twice`);
    seen.add(c.id);
    if (typeof c.cwd === 'string' && (isAbsolute(c.cwd) || posix.isAbsolute(c.cwd) || win32.isAbsolute(c.cwd))) {
      errors.push(`"commands[${i}].cwd" of "${c.id}" must be a path inside the repository, not an absolute one`);
    }
  });
  return errors;
}
