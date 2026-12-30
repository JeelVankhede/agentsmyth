# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - Unreleased

### Added

- `agentsmyth verify [--json]` runs the commands in `workflow/config/verification.yaml` itself and
  decides pass or fail by their exit codes, so a failing suite no longer passes because an agent said
  it was done (WP-R31l). Exit 0: every required command passed. Exit 1: one failed, timed out or
  wasn't found. Exit 2: nothing could be judged (no config, a broken one, or no required command). A
  command that fails and then passes on a second run is reported as `unsteady` and counts as a pass.
  Each command gets `CI=true`, a closed stdin and a time limit (`timeout_seconds`, default 1,800). It
  does not get git's repo-local variables or `NODE_TEST_CONTEXT`, and anything it leaves running is
  ended. Ctrl-C ends everything and exits 130.
- The package's entry point is now `bin/cli.mjs`. 2.0.0 commands live in `bin/lib/`, and every 1.x
  command still runs from `bin/agentsmyth.mjs`.
- `checkChange` in `bin/lib/change.mjs` says whether a package's change stayed inside its package,
  from git and the files on disk alone, never from an agent's account of its work (WP-R31m). It
  compares the files with the commit the package started from, so an agent's own commits hide
  nothing, and refuses a file the plan didn't name, a change to `standards.yml`, `workflow/config/`,
  `workflow/checks/`, `workflow/pages/` or `paths.protected`, a changed, renamed or deleted test while
  building, a non-test file while writing tests, and more changed lines than house-rules'
  `override.CORE-REVIEW-001.fail_lines` (800 by default). Files in `paths.generated_outputs` are
  allowed while building and not counted. A file hidden by an ignore rule added during the package,
  or by `.git/info/exclude`, still counts.
  - For files with `filter` (including Git LFS) or `working-tree-encoding`, the size check compares
    the stored blob with the bytes on disk without running a filter to read the base. A move counts
    as a rewrite, even when the file is unchanged. Other moves count only their edits. Binary files
    still count zero lines. A deletion counts the stored blob, which may be a short pointer.
  - `checkChange` refuses to judge, and throws naming the file, when any file Git could convert takes
    its `filter` or `working-tree-encoding` from somewhere other than a `.gitattributes` file of the
    starting commit, or its filter driver from somewhere other than global or system config (for
    example `.git/info/attributes`, or a driver in `.git/config`). A normal Git LFS setup is judged,
    and so is one whose driver is repeated in `.git/config` (as `git lfs install --local` writes)
    when every key and value is exactly the global or system definition. It also refuses when a
    `core.worktree` in the repository's own config moves the work tree away from the folder that
    holds `.git`, so a clean copy of the starting commit can't stand in for the real files.

### Changed

- `verification.yaml` needs only `version`, `kind` and `commands`, and a command needs only `id` and
  `command` (`cwd` defaults to `.`, `required` to `true`). Existing 1.x files stay valid.
- **Breaking:** an `env` value that isn't text, such as `PORT: 8080`, is now an error for both
  `verify` and `agentsmyth check`. It used to be a warning. Quote it: `PORT: "8080"`.
- **Breaking:** `verify` runs each command as one program and its arguments, with no shell. A shell
  line can lose a failure: `npm test | tee log` passes with failing tests. A command with shell
  syntax (a pipe, `&&`, `;`, `$VAR`, a redirect, a wildcard, several lines) is refused with exit 2,
  and the message names the field that does the job instead: `env` for variables, `cwd` for
  folders, one entry in `commands` per step. agentsmyth keeps each command's output itself.

### Known limits

- A repository's own script that pipes, such as `"test": "vitest | tee log"` in `package.json`, is
  run by npm through its own shell, and `verify` judges the exit code npm reports.
- A process that leaves its process group (a daemon that calls `setsid`) is not ended. On Windows,
  which has no process groups, a process a finished command leaves running is not ended either.
- `checkChange` doesn't see files hidden by a rule that was already in a `.gitignore` when the
  package started, or by the person's own global excludes file, such as `node_modules/` or `dist/`.
  Such files are never committed.

## [1.1.1] - 2026-10-12

Bug-fix release for two defects reported from a repository upgraded to 1.1.0.

### Fixed
- **`check-manifest-coverage` judged a review against tasks written after it.** It compared each
  review with every task of the slug, so on a slug with two versions the v1 review failed on IDs
  that only the v2 task touches. A review of version N is now checked against the slug's tasks of
  version N or lower, every `-p<P>` part included.
- **The upgrade never asked for the council capability tier, so every council phase was refused
  with no open item explaining why.**
  - **Cause:** the upgrade added setup questions a whole group at a time, keyed on the group's first
    question. A repository whose `pending-setup.yaml` already held a `tuning.council.per_phase` item
    (written by an earlier 1.1.0 build) skipped the group entirely. So
    `tuning.council.model_tier`, the one setting that blocks, was never asked, and
    `check-lifecycle` refused every council phase, including the commit hook's review gate.
  - **Fix:** questions are now added one at a time. A question is skipped only when it is already
    listed or its value is already set in `repo-profile.yaml`, so an answered question that was
    resolved and removed is not asked again. That check reads block and flow-style YAML, quoted
    keys, and treats `{}` and `[]` as unset.
- **Answering the tier now tells the agent to create the council-member definition.** The
  instruction lived only in the setup skill, which setup deletes, so a repository that answered the
  tier after an upgrade went straight from the council gate into `check-setup-complete`'s
  "no council member definition" failure. The `model_tier` question's hint and router step 5 now
  carry the step.
- **The council-member instruction named the wrong destination.** Setup step 5a.3 said to write
  the rendered definition to "the path named in the template's first line". No template has its
  path there; every one names it on a `Placed at` line. All three copies of the instruction are
  corrected, and a conformance check now holds them to the templates.
- **`check-pending-setup` reported "0 open" while the tier gate refused.** It now prints a note when
  `tuning.council.model_tier` is unset (or not one of `cheap | standard | deep`) while councils are
  enabled, naming the phases the gate will refuse. This includes the case with no
  `pending-setup.yaml` at all. The exit code is unchanged, and the note uses the same tier
  resolution as the gate, now shared in `lib.mjs`.
- **Two validators that only work inside agentsmyth's own source repository are no longer
  installed.**
  - `check-setup-refs` and `check-trigger-predicates` read `src/setup/references/` and
    `examples/power-skill-sandbox/`, so in every other repository they failed on every run, while
    `agentsmyth check`, which never ran them, exited 0. This affected every release since 1.0.0.
  - They still run in this repository's own `npm run validate`.
  - `prepare` now removes existing copies, including from installs last written by 1.0.x, which
    have no expanded-files ledger.

### Added
- `npm run consumer-sweep:test` installs the definitions into a scratch home and runs every
  installed validator from an empty repository. It fails if any validator fails on a path that
  exists only in agentsmyth's own source tree. It runs in CI and in the release workflow.

## [1.1.0] - 2026-10-05

### Added
- **Version-aware delta upgrades** (WP-R18) — a new `agentsmyth upgrade` command brings an
  already-set-up repository current with the installed version. Until now there was no upgrade path
  at all: `prepare` refreshes the shared global tree and writes nothing into a repo, and a second
  `init` over a set-up repo changes no tracked file, so the files agentsmyth scaffolded stayed as
  first written however many releases had passed.
  `init` now records a digest of every file it writes into `workflow/provenance.yaml`, which is what
  lets an upgrade tell a file you edited from one that is merely stale. Unchanged files are brought
  current silently; an edited file is copied to `workflow/backups/` first, then brought current, and
  flagged with a single item in `pending-setup.yaml` naming the backup — but only when the upgrade
  actually has a change for it, so an edit to a file this release does not touch is simply left alone — your agent offers the
  merge at the start of the next session, so nothing prompts in a terminal and CI behaves the same
  as a laptop. A file you deleted stays deleted.
  Repos created before this exists have no manifest; `upgrade` adopts their current files as the
  baseline rather than reporting everything as drifted. A manifest that cannot be parsed, or one
  written by a newer CLI than the one running, is a hard stop rather than a guess — both are cases
  where continuing would overwrite files with no backup.
  The mandatory pre-commit gate and `AGENTS.md` are also no longer frozen at whatever version first
  installed them: their marked blocks are refreshed on upgrade while anything you wrote around them
  survives byte-for-byte. Both are refreshed whether or not they are in the manifest — a hook in a
  default repo lives under `.git/`, which is a protected path and so is never hashed or backed up,
  and that is no reason to leave the gate stale.
  A file agentsmyth did not write is never adopted: a pre-existing `.github/copilot-instructions.md`
  stays yours, ungoverned and untouched.
  Migration descriptors under `src/assets/workflow/migrations/` describe what changed shape between
  two versions, so a value that merely moved is not mistaken for one you set. A descriptor is
  validated against its own schema before any of it is applied, and one naming an operation the CLI
  does not implement is a hard error rather than a silently skipped line.
  `agentsmyth upgrade --dry-run` classifies every governed file and prints what would change without
  writing anything. `upgrade` warns — it does not block — when the working tree is dirty: only files
  it reads as edited are backed up, so for everything else your own git history is the way back.
  Re-running `init` on a repo that already has a manifest deliberately leaves the manifest alone and
  says so. Re-baselining there would adopt whatever you had edited as agentsmyth's own content and
  erase the drift the next upgrade needs to see; `upgrade` is the verb for an existing repo.
  Paths are contained by construction rather than by convention: a value read from the manifest that
  becomes part of a filesystem path is format-validated at read time and rejected if it is not a
  version string, and a symlink at a governed path is followed only when its target resolves inside
  a boundary the calling code declares — so neither a crafted manifest nor a checked-in symlink can
  make an upgrade write, or read, outside the repository.
  `agentsmyth check` now compares each recorded digest against the file on disk and reports drift
  before an upgrade acts on it, which also makes a skipped post-setup baseline visible immediately
  instead of at the first real upgrade.

- **Enforcement proof on the README and the docs site home** (WP-R24) — the claim that the lifecycle
  is enforced mechanically rather than prompted is now shown rather than asserted: a real captured
  refusal, a `git commit` rejected because the plan it depended on was never approved, sits above the
  fold on both surfaces. The block is generated by `npm run capture:gate`
  (`scripts/capture-gate-refusal.mjs`), which builds a throwaway consumer repo under the configured
  `sandbox_root`, provokes the refusal, and rewrites both published copies from the real output.
  `npm run capture:gate -- --check` fails if either copy has gone stale or if the gate ever stops
  refusing — so the proof cannot quietly become a fiction. Zero new dependencies; the capture is text,
  not a recording, so a reader can re-run the command themselves rather than trusting a video.
- **Spec Kit comparison stated in file paths** (WP-R24) — the README's "Where it fits" section now
  cites `github/spec-kit` at a pinned commit for every comparative claim, rather than characterising a
  competitor in adjectives, and names where Spec Kit is the better tool. The distinction is narrowed to
  the one that is actually true: Spec Kit's hooks are agent-dispatched instructions a cooperating model
  executes; agentsmyth's gate is a `.git/hooks/pre-commit` that git runs whether or not the agent
  cooperates.
- **Canonical skill count, derived** (WP-R24) — as of this release the repository ships **35 skills in
  `src/workflow/skills/`** — 7 lifecycle phase skills and 28 power skills — plus the one-time `setup`
  skill in `src/setup/`, which brings the total to **36** under the counting rule used by the project's
  reference documentation. Stating the rule alongside the number is the point: the previously published
  figures (22 and 34) were not errors, they counted different things at different times — 22 is the
  WP-R4 power-skill subset, and 34 was the correct total for 1.0.0, before `think-council` and
  `review-council` existed. The `[1.0.0]` entry below is left exactly as written, because it records
  what shipped on that date rather than a live figure.
- **Generic `AGENTS.md` fallback** — `agentsmyth init` now writes a marked block into the
  repository's root `AGENTS.md`, creating the file when absent. Any agent tool without a first-class
  adapter can find the install root, the router, the lifecycle chain, and the fact that a pre-commit
  hook refuses commits which skip phases — which the previous block never named. The block is
  delimited by `<!-- agentsmyth:<version> BEGIN -->` / `<!-- agentsmyth:<version> END -->` and located
  by pattern rather than literal string, so a later release finds a block an earlier one wrote,
  replaces it in place, and can tell which version it is migrating from. Nothing outside the markers
  is ever touched, including a stray unpaired marker. `AGENTS.md` is the one entry in `init`'s
  enumerated placements that is create-or-replace rather than skip-if-exists, because a repo that
  already has an `AGENTS.md` is exactly the case this serves. Codex's per-repo adapter placement is
  subsumed by the same block: Codex reads `AGENTS.md` natively, so there is no longer a separate
  Codex placement step. Five first-class adapters plus a best-effort generic fallback — the hook
  remains the thing that actually enforces the gate.
- **Think council** — for Complex work, the Think phase fans out to independent researchers over
  disjoint question buckets, followed by a challenge pass, and records the run in a Council Log that
  `check-council-record` enforces. Off for Trivial and Standard work; `council.enabled` defaults to
  `on-for-complex`.
- **Review council** — the same shape for Review: reviewers over disjoint risk categories, a
  challenger that attacks the raw findings, and a finding-quality ledger
  (`workflow/artifacts/finding-quality.yaml`) that Ship is blocked on while rows remain pending.
  Single-agent Review remains fully supported and is recorded in the artifact's frontmatter.
- **Per-repo behavior tuning** — an optional `tuning:` block in `workflow/config/repo-profile.yaml`,
  with an enumerated allowlist of tunables and the human-facing `intent:` block that derives them. A
  tuned value may make behavior stricter or leave it unchanged, never looser, and that is enforced
  rather than documented. Entirely additive: a `repo-profile.yaml` with no `tuning:` block validates
  exactly as before.
- **Mutation audit** (`npm run mutation:audit`) — disables one validator rule at a time and re-runs
  the suites; a rule whose removal leaves everything green is a rule nothing defends.
  `test/mutation-baseline.json` holds the result as a ratchet that can shrink and never grow. The
  first run measured 106 undefended rules; the baseline now records 0 across 226 rules in 30
  validators.
- `docs/release-checklist.md` — the parts of a release the workflow cannot do for you, including the
  do-not-pre-bump rule and the deprecation-window removal step.
- `npm run domain-placeholders:test` — a suite for `check-domain-placeholders`, which scans tracked
  files and so could not be fixtured from inside this repository.
- **Open-items ledger closure** — the open-items ledger is now two files. The live
  `workflow/artifacts/open-items.yaml` holds only what is unresolved; closed items rotate into
  `workflow/artifacts/open-items-archive.yaml`, which no phase reads. Archiving rather than deleting,
  because closed entries carry reasoning later chains cite, and `OI-N` IDs are referenced from PRs and
  trackers, so deletion would leave dangling references while an archive stays greppable. The item
  object gains `resolution` and `closed_in_run`, both optional, so closure has a declared place to live
  instead of being written into `next_action` as prose describing work already finished. The object is
  also closed (`additionalProperties: false`): an undeclared key used to validate silently, which is how
  `resolution` came to be present in 39 entries while the schema never mentioned it. That is the one
  tightening in this change — a ledger carrying some other key an agent invented will now fail where it
  previously passed. `resolution` was the only such key in practice and is now declared, so the expected
  impact is nil; if you hit it, the key was never part of the contract and the failure names it exactly. `check-open-items`
  now reads both files, because the failures that matter are invisible from one — an item copied rather
  than moved, an ID reused across the split, an unresolved item parked where nothing will read it.
  **Upgrade is a no-op except for the tightening above**: a `done` entry in the live ledger is an error only once an archive file
  exists, so a repo that has never rotated keeps passing untouched, and neither new field is required.

### Changed
- `agentsmyth check` resolves validators from the repository's own `src/workflow/validators/` when
  the repository being checked is the package itself. Consumer repos are unaffected and continue to
  resolve from their linked `definitions_root`.
- `check-council-record` expects `single-agent`, not `refused`, for a chain that is not Complex — a
  refusal records that a council was applicable and did not fire, which a non-Complex chain never
  was.
- The Plan starter block carries the `## Assumptions Verified` section `check-assumptions` requires,
  so a plan copied verbatim from the shipped starter block passes the shipped validators.
- Ship's base-divergence check is unconditional, and gains a step for reconciling identifiers (not
  just content) when the base has advanced — two branches that independently allocate the same ID to
  different things merge clean and silently. Build and Review both instruct running the configured
  validate command right after writing an artifact rather than at end of phase.
- `follow-up-owner-assigner` rotates closed items out of the live open-items ledger at the Reflect exit
  gate, after its existing append. Its determinism rule against overwriting the ledger wholesale is
  replaced by a narrower and stricter one — every item leaving the live file must arrive in the archive
  in the same operation, with every field intact — and the skill still never decides that an item is
  closed. The next free `OI-N` is now the highest issued across both files, not the highest the live
  file shows; reading the lean file alone is how a number gets taken twice.

### Fixed
- **`init` refuses a global definitions install that is not the one it ships** (WP-R25) — `init`,
  `check`'s bootstrap and `headlessBootstrap` each decided whether the shared definitions tree was
  usable by asking whether the directory existed. That answers the wrong question, and three
  consequences were reachable and silent: an empty tree counted as installed, so `init` exited 0 and
  the next `check` died on a stack trace; a tree expanded by an older package counted as installed,
  so a newer CLI seeded setup items whose values that tree's schema rejects; and a half-expanded tree
  counted as installed. One predicate now answers it for all three entry points, keyed on the version
  stamp — published 1.0.1 wrote none at all, so absence is both the common case and sufficient to
  catch it. Verified against the genuinely published 1.0.1 fetched from the registry, not a
  synthesised one.
- **The lifecycle gate is installed where it both survives and runs** (WP-R25) — husky points
  `core.hooksPath` at a directory it regenerates, so the gate was deleted by the next dependency
  install while `AGENTS.md` went on advertising it. The gate now resolves to husky's own durable
  entry point, detected structurally rather than by the name `.husky`, and is written FIRST in that
  file: husky executes it under `sh -e` and always pre-populates it, so an appended gate sat behind a
  host command that could exit 0 and never ran. A hook that survives an install and does not execute
  is worse than one that is missing, because the file is present and the claim reads as true.
- **A husky repo no longer reports its own tool's regeneration as your edits** (WP-R25) — every
  upgrade after a dependency install backed husky's generated shim into `workflow/backups/` and
  raised a reconcile item for a file nobody had touched. A recorded entry that is still on disk but
  has left the governed set is now reported as superseded rather than missing.
- **`init` inside a linked git worktree no longer breaks `upgrade` permanently** (WP-R25) — the hook
  resolves to the common dir there, which is correct for enforcement but outside the working tree, so
  the manifest recorded a path its own reader then rejected as escaping the repository. Every later
  `upgrade` exited 1 with no user error involved.
- **A missing definitions file explains itself** (WP-R25) — an absent definitions file meant the
  install a repo is linked to is gone or incomplete, which no edit inside the repo can fix, and it
  surfaced as a stack trace naming an internal frame. It now names the file and the remedy.

- **Path containment in the install and upgrade paths** (WP-R25) — found by this release's own
  Review council and fixed before it shipped. Four defects were one mistake with four faces: a
  string was asked a question only the filesystem can answer. The traversal predicate split on `/`
  alone, so a `\`-separated path contained no `..` segment by that test and was accepted — and the
  payload is a committed file, which puts it inside an ordinary pull request. The bundle prune
  validated the ledger string and then the final component, resolving nothing in between, so a
  symlinked directory turned a stale-file sweep into a delete outside the tree while the log line
  still printed a path that looked internal. Nothing constrained a ledger entry to `workflow/`, so
  the prune reached the separately-copied validators and a user's own files — both of which its own
  comment asserted were out of reach. And the write side had no validation at all while the delete
  side did, so a declared path could escape the tree, enter the ledger, and then be permanently
  un-prunable because the prune rejected exactly what the write had accepted. All four now resolve
  the real path and assert containment per component.
- **A damaged bundle no longer deletes the definitions tree** (WP-R25) — a bundle matching zero file
  markers made every ledger line a prune candidate, removed the whole tree in one pass, exited 0,
  and then wrote the version stamp so the emptied tree read as current. A bundle that declares
  nothing is a broken bundle, not an instruction to delete everything; it now refuses, and the
  ledger is written before the deletions rather than after.
- **Your preserved edits survive a second upgrade** (WP-R25) — backups are versioned per release,
  and after any upgrade the manifest version equals the package version, so a second upgrade wrote
  to the exact path an open reconcile item still named. The one backup the supersede loop could
  never protect was the one most likely to be protected. A second edit replaced the first edit's
  only surviving copy while the run printed "Your edits were preserved before anything was touched".
  The destination is now chosen before superseding and relocates on collision, so both survive.
  Separately, the sweep now consults a record of the directories agentsmyth created rather than
  testing whether a name looks like a version — a consumer's own `workflow/backups/1.0.0/` was
  indistinguishable from one agentsmyth wrote.
- **A private hook stays private** (WP-R25) — installing the gate passed an unconditional `0755`,
  which widened a deliberately owner-only hook to group and world execute, and hoisting the gate
  moved the user's `#!` line off line 1 so the file no longer declared its interpreter. Both are
  preserved now.
- **The capability gate cannot be cleared without answering it** (WP-R25) — the gate that blocks a
  council until a tier is chosen read the setup item's own `status` field, so marking the item
  resolved cleared the block permanently with no tier ever written; it was keyed to the Think phase
  only, so Review — the one phase gate the commit hook invokes — had no tier check at all; and it
  passed outright when the setup file was unreadable or absent. It now derives its phase set from
  the resolved council config, keys on the resolved VALUE, rejects a tier no adapter can map, and
  fails closed on an unreadable file. The global default that would have made all of this vacuous
  was removed: capability has no safe default, because the three tiers differ in what the user pays.
- **A council record records the dispatch it describes** (WP-R25) — `depth`, `model_tier`, `effort`
  and per-member token usage were all optional, so a record could omit every one of them and
  validate, which reproduced for five new keys the exact defect the depth definition cites as its
  own reason for existing. They are required on new records and compared against the resolved
  configuration, with departures expressible only through a declared override and a reason. The
  `shallow` depth was also unusable — it is defined as running no challenge stage, and the web
  sampling rule rejected it the moment any member cited a source, demanding a challenger it had
  just been told not to dispatch.
- **The documented way out of a blocking gate exists** (WP-R25) — the setup step that resolves the
  capability tier told the reader to open a file in the `init` staging directory, which only `init`
  creates and setup then deletes, while the blocking item is appended to repos that already exist.
  The population holding the gate had no copy of the file the remedy names. The templates now ship
  in the bundle, so `prepare` installs them where every path produces them and nothing deletes them.

### Changed
- **`prepare` removes files a previous version shipped and this one does not** (WP-R25) — expansion
  was purely additive, so a skill or validator retired in one release lived on in every tree that had
  installed the older one, still resolvable by name. A version stamp cannot see that: it says which
  release ran last, not which files that release stopped shipping. Pruning is bounded by a ledger of
  what the previous expansion wrote, never by the directory — so the separately copied validators
  tree, OS cruft, and anything you put there yourself are not candidates.
- **Council capability is configurable, per phase, and recorded** (WP-R25) — `council.depth` shipped
  as a tunable key recorded in artifact frontmatter with no operational definition and no reader. It
  now says what its three values do: `shallow` runs research only, `standard` adds the challenge
  stage, `deep` adds a per-round web spot-check quota. Two genuinely new axes join it —
  `council.model_tier` (`cheap`/`standard`/`deep`) for what members run on, and `council.effort`
  (`low` through `max`) for how hard they think — both as portable vocabularies rather than any one
  tool's model names or enum, since naming one tool's would leave the other four wrong by default.
  All three may be set per phase, because a Review verdict blocks a commit and a Think verdict does
  not. A single run may depart from the configuration and must record why.
  `model_tier` is the one setup answer that BLOCKS: a council will not dispatch until it is set,
  because any default would be this package choosing how much you spend.
- **Council cost is reported before the fan-out, from your own history** (WP-R25) — council records
  now carry per-member token counts, and the estimate is the mean of your repo's recorded councils.
  A first council says `no-history` and projects nothing; a figure derived from fan-out and rounds
  would read as a measurement and be a guess.
- **The council-record contract now runs in a consumer repo** (WP-R25) — roughly thirty rules about
  what a council run must leave behind existed and none of them executed outside this repository, so
  a recorded tier meant nothing to anyone using the package.
- **`agentsmyth prepare` documentation corrected** (WP-R25) — it does not refresh the global gate in
  every supported tool's config: Copilot's path is macOS-specific and Cursor has no global config
  file at all, so its gate is a one-time manual paste. At most four of five install automatically on
  macOS and three of five elsewhere.
- **`check-setup-complete` can fail again, and the `AGENTS.md` version stamp finally has a reader**
  (OI-105) — the adapter-presence check had become unfalsifiable once `init` started always writing
  a root `AGENTS.md`, since that file is one of the five paths it accepts. It now parses the
  `agentsmyth:<version>` marker pair and compares it against the repo's stamp, which both restores a
  real failure mode and makes the stamp — written for this purpose and never read — actually load-bearing.
- **`AGENTS.md` no longer gains a second copy of its own block.** `init` looked for a
  *version-marked* block; a file already carrying the same body **without** markers was invisible to
  that test, so it appended and the file ended up saying the same thing twice — once as your copy,
  once inside the marker. Reachable by pasting the block out of the docs before running `init`, by
  copying an `AGENTS.md` between repos and losing the HTML comments in transit, or by any formatter
  that strips them. The duplication was one-time rather than compounding, which made it worse in one
  respect: every later upgrade found the marked block and never surfaced the stray copy again.
  `init` and `upgrade` now adopt an unmarked copy in place. Extra copies beyond the first are left
  alone and reported — they are yours, not agentsmyth's to remove — and a heading that merely
  *starts* like agentsmyth's is never claimed.
- **`prepare` no longer appends a blank line to your global config on every run, and cleans up the
  ones it already added.** The gate text carried a trailing newline and the text preserved after the
  END marker began with the newline that followed it, so each run kept both. `upgrade` runs
  `prepare` unconditionally, so the file grew every time you upgraded anything — one real install
  was found carrying 34 accumulated blank lines, with nothing ever surfacing it. The block is now
  written byte-identically run over run, and a run also collapses whitespace a previous version left
  behind, so existing files repair themselves rather than keeping the damage forever. Content you
  wrote after the block is carried through untouched.
- **Pending-setup ids are no longer re-issued after pruning** — allocation was `max(present) + 1`,
  so removing `PS-9` from a file left `PS-1` and the next allocation handed out `PS-2` again,
  colliding with an id that had existed and been pruned, in a file whose schema says ids are never
  renumbered. A `next_id` high-water mark now advances monotonically. Latent since the mechanism
  shipped; unreachable until reconcile items made pruning the expected lifecycle.

- The mandatory pre-commit hook ran its coverage check as a bare command under `set -e`, so a
  failing check terminated the script before the per-artifact phase-gate loop could run: the gate
  reported one class of problem while silently skipping another. It now runs as an `if` condition,
  and both checks always report in one pass. Applies to the shipped hook and this repository's own.
- The pre-commit hook prefers the repository's own `bin/agentsmyth.mjs` when one exists, instead of
  whichever version happened to be on `PATH`.
- `check-assumptions` selected the first brief in a versioned set rather than the highest, so a plan
  could be validated against a superseded brief — passing when it missed a new assumption, and
  failing when it covered one.
- 96 grandfathered artifact violations were repaired in the artifacts that carried them rather than
  re-accepted; `workflow/config/artifact-baseline.yaml` is now empty and must stay empty.

### Removed
- `assertCondition` from `src/workflow/validators/lib.mjs`. It had no callers anywhere in the
  package and no fixture could reach it; `lib.mjs` is internal to the validators and is not a
  documented extension point, but the symbol did ship, so its removal is recorded here.

## [1.0.1] - 2026-08-08

### Added
- Forge-ring brand asset set (`src/assets/brand/`) — lockup and icon marks now ship with the package.

### Changed
- README leads with competitive positioning: names the four direct alternatives
  (GitHub Spec Kit, BMAD-METHOD, claude-task-master, agentpreflight) and states the
  differentiator — mechanical, schema-validated phase gates tied to on-disk artifacts,
  not just prompted structure — plus an explicit community-first, no-paid-tier rationale.
- First release published through the automated `release.yml` Trusted Publishing (OIDC)
  path end-to-end, rather than a manual `npm publish`.

### Fixed
- `agentsmyth check` now treats a `repo-profile.yaml` with no `agentsmyth_version` field
  as version skew instead of silently exempting it — the exact pre-stamping case the check
  exists to catch. Warning message corrected to name the real cause (no stamp vs. stamp mismatch).
- Three validator false-positive / mismatch bugs (OI-29, OI-37, OI-38) in scope-fence and
  waiver checks that rejected valid artifacts.
- Consumer-side validators now honor `AGENTSMYTH_WF` / `AGENTSMYTH_HOME` environment
  overrides ahead of `repo-profile.yaml`'s `definitions_root`.

### Docs
- Documentation site: added Uninstall, Troubleshooting, and Updating pages; restructured the
  README to lead with the pitch; added Mermaid architecture diagrams, per-page meta descriptions
  and an OG image, footer LICENSE/CHANGELOG links, and a sweep of content-correctness fixes
  across site and README.

## [1.0.0] - 2026-07-23

### Added
- First public release: package published to the public npm registry, GitHub repository made public.
- `release.yml` publishes to npm via Trusted Publishing (OIDC) — no long-lived npm token stored in CI.

### Changed
- 7-phase lifecycle (`brief -> plan -> task -> review -> verify -> ship -> reflect`), 34 skills, 5 tool adapters
  (Claude Code, Codex, Copilot, Cursor, Windsurf), mechanical `init` scaffold with resolution-pass `setup`,
  system-level (`prepare`) and per-repo (`init`) install split, single-repo/monorepo/polyrepo support, and a
  mandatory local pre-commit lifecycle gate — all verified in sandbox testing outside this repo before this release.
- README and docs site updated to lead with `npx @jeelvankhede/agentsmyth@latest init` as the primary install path.

## [0.1.1] - 2026-07-05

### Changed
- Bump version to 0.1.1 on main after npm package shipping branch merge

## [0.1.0] - 2026-06-14

### Added
- `bin/agentsmyth.mjs` — CLI `init` command; drops workflow files into a consumer repo
- `scripts/build-bundle.mjs` — bundles setup and workflow Markdown into `dist/` for the package
- `assets/` — static files (adapters, workflow configs) shipped with the npm package
- `package.json` / `.npmignore` — package metadata and publish config (`@jeelvankhede/agentsmyth`)
- `check-setup-complete.mjs` — validator that verifies consumer setup is fully wired before agent proceeds
- YAML block scalar support (`>` and `|`) in the config parser
- `pending-setup` schema and validator for tracking incomplete setup state
- Mandatory workflow gate enforced across all adapters (Claude, Codex, Copilot, Cursor, Windsurf)
- Consumer `workflow/` directory rename and adapter token alignment

### Changed
- All adapter shims rebuilt with mandatory gate content
- Setup skill (`setup/SKILL.md`) updated with Phase 4 and Phase 5 content
- `render-adapters.mjs` updated to reflect new asset structure

### Fixed
- `npx` syntax for local tarball install (`file:` prefix required)
- All Pass 3 audit findings resolved (validators, adapters, docs)
