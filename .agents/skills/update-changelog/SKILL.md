---
name: update-changelog
description: >-
  Maintains a date-headed CHANGELOG.md in the project root. Bootstraps from git
  commit history if CHANGELOG.md does not exist, or adds new pre-merge bullets
  for pending branch commits and uncommitted changes. ONLY activate when the
  user explicitly invokes this skill or asks to update the changelog (e.g.,
  before merging); do not run automatically.
---

# Update Changelog

Maintain `CHANGELOG.md` at the repository root with `## YYYY-MM-DD` date headings in reverse chronological order (newest date first).

## Rules

- **Manual invocation only**: Only edit `CHANGELOG.md` when explicitly asked.
- **No auto-commit or merge**: Update `CHANGELOG.md` on disk, then let the user review and commit it unless they explicitly ask you to commit.
- **Truthful & concise**: Base every bullet strictly on real git commits or diffs. Summarize *what* changed (and *why* if non-obvious) in one clear line—do not dump raw commit hashes or long file lists.

## Format

```markdown
# Changelog

## 2026-12-14

- Add initial project specification and roadmap constitution
- Scaffold monorepo with Docker MySQL 8, Spring Boot health API, and React status UI
```

- Top heading: `# Changelog`
- Date headings: `## YYYY-MM-DD` (ISO 8601), strictly newest first, never duplicated.
- Bullets: `- <Summary>` starting with a capitalized verb (e.g., `Add`, `Update`, `Fix`, `Refactor`, `Remove`). Keep tone consistent with existing entries.

## Workflow

### 1. Locate Repository Root & Check Existing Changelog

1. Find the repository root:
   ```text
   git rev-parse --show-toplevel
   ```
2. Check whether `<repo-root>/CHANGELOG.md` exists:
   - If it **does not exist**, follow **Mode A (Bootstrap)**.
   - If it **already exists**, follow **Mode B (Pre-Merge Update)**.

---

### 2. Mode A — Bootstrap from Git History

Use this mode when `<repo-root>/CHANGELOG.md` does not exist yet.

1. Inspect the commit history (excluding merge commits):
   ```text
   git log --no-merges --date=short --format="%ad | %h | %s"
   ```
   If any commit subject is vague, inspect its details with `git show --stat <hash>` or `git log -1 <hash>`.
2. Also check for uncommitted work (`git status --short`) in case there are staged/unstaged changes ready to be included under today's date; if present, note them clearly or include them under today's date if they are part of the pending merge.
3. Group commits by date (`YYYY-MM-DD`), newest date first.
4. Synthesize clear bullets for each date:
   - Rewrite raw commit messages (including conventional prefixes like `feat(scope):`) into clean, readable bullets while keeping useful scope context.
   - Consolidate tightly related commits from the same day (e.g., a feature commit plus an immediate follow-up fixup) into a single bullet when clearer.
   - Skip pure noise commits (e.g., empty commits or trivial reverts of same-day mistakes).
5. Create `<repo-root>/CHANGELOG.md` using the required format.

---

### 3. Mode B — Pre-Merge Update

Use this mode when `<repo-root>/CHANGELOG.md` already exists.

1. Read `<repo-root>/CHANGELOG.md` to understand the existing style and see what is already recorded.
2. Gather all undocumented changes for the upcoming merge:
   - Check the current branch:
     ```text
     git branch --show-current
     ```
   - **If on a feature/topic branch** (not `main` / `master`, or the target branch named by the user):
     - Inspect commits not yet on the base branch:
       ```text
       git log --no-merges --date=short --format="%ad | %h | %s" <base>..HEAD
       ```
   - **If directly on the base branch** (or if `<base>..HEAD` has no commits):
     - Find the last commit that modified `CHANGELOG.md`:
       ```text
       git log -n 1 --format=%H -- CHANGELOG.md
       ```
     - Inspect commits since that commit:
       ```text
       git log --no-merges --date=short --format="%ad | %h | %s" <last_changelog_commit>..HEAD
       ```
   - **Always check uncommitted work** (in case the skill is invoked before the final commit):
     ```text
     git status --short
     git diff --cached --stat
     git diff --stat
     ```
     Read relevant diffs if needed to write accurate bullets.
   - Exclude commits/changes that only touch `CHANGELOG.md` itself.
3. If there are no undocumented commits or working-tree changes, tell the user `CHANGELOG.md` is already up to date and make no edits.
4. Draft concise bullets for the new changes, avoiding any duplicates of bullets already in `CHANGELOG.md`.
5. Choose the date heading (`## YYYY-MM-DD`):
   - For a pre-merge feature branch or uncommitted work, group the new bullets under **today's date** (`YYYY-MM-DD`).
   - When catching up multiple days of direct commits on the base branch, group commits under their respective commit dates (`YYYY-MM-DD`).
6. Update `<repo-root>/CHANGELOG.md`:
   - If the target `## YYYY-MM-DD` heading already exists, add the new bullets under that heading (do not create a duplicate heading).
   - Otherwise, insert the new `## YYYY-MM-DD` section in reverse chronological position (typically right below `# Changelog`).
   - Preserve all older sections intact.

---

### 4. Validate & Report

1. Re-read `<repo-root>/CHANGELOG.md` and verify:
   - Single `# Changelog` header at the top.
   - Date headings follow `## YYYY-MM-DD` in strict reverse chronological order with no duplicates.
   - Every new bullet accurately matches actual commits/diffs and is not duplicated.
2. Present a brief summary of the added or updated entries so the user can review and commit before merging.
