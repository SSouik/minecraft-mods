# PR lifecycle: how a change gets from an idea to the iPad

Agreed with Samuel 2026-12-22. Every agent session working in this repo follows it. Workspace rule (see `../../../AGENTS.md`): each piece of work gets its own **git worktree** and branch, and nothing is committed straight to `main`.

## At a glance

```
worktree + branch -> build + GameTest -> push, DRAFT PR (beta + GameTests comment arrive by themselves)
  -> change file, mark ready, auto-merge on  ->  label needs-playtest  (Samuel's turn)
  -> Samuel plays the beta on the iPad:
       playtest-ok        -> merges by itself once every check is green
       changes-requested  -> the agent fixes, pushes, adds needs-playtest again
  -> merged: worktree and branch cleaned up; the change waits in changes/ for the next release
  -> Samuel presses "Start a release" when he wants a release (see releases.md)
```

## 0. Who does what: leads and workers (since 2026-12-25)

Agent work runs in T3 Code threads at three levels:

| Level | Thread | Does |
|---|---|---|
| CEO | The Workspace assistant | Knows all work in progress, gives Samuel status, passes his messages to the right lead |
| Lead | One per pack type (`souls-rng`, `cooper-city`, `emberwood`, ...) | Architect and project manager: design, planning, refactoring, consistency across its add-ons. Splits the work, hands each piece to a worker, follows it to merge. **Doesn't build** |
| Worker | One per body of work, started by its lead | The engineer: owns one PR through this whole lifecycle (sections 1 to 7) and reports back to its lead |

- A lead starts each worker as its own T3 thread (`delegate_task` or `t3_thread_launch`), named `<Lead>: <work>`, so the PR has a thread that owns it. Native helper subagents inside the lead's thread don't count, because they can't own a PR.
- **Samuel talks to the CEO and the leads, never to workers.** Where this doc says "tell Samuel" or "ask Samuel", a worker tells its lead, and the lead passes it on: playtest requests, beta links, questions.
- `playtest-ok` still needs Samuel's own in-chat approval of that PR (section 5). A lead may add it for a worker's PR when Samuel approves in the lead's thread.
- A new pack type gets a new lead. Ask Samuel first.

## 1. Branch and worktree

- **Branch names:** `<addon>/<change>` in lowercase with dashes (`cooper-city-kitchen/kitchen-islands`, `souls-rng/ice-spear-fix`); tooling and docs: `tools/<change>`, `docs/<change>`, `ci/<change>`; releases: `release/vX.Y.Z` (made by the Release button).
- **Where:** `.worktrees/<branch with / as ->` inside the repo (git-ignored): `git worktree add .worktrees/souls-rng-ice-spear-fix -b souls-rng/ice-spear-fix origin/main`. Sessions started in their own worktree use that one.
- **Setup:** `npm install` in the worktree (node_modules isn't shared). Build and deploy from **that** worktree. Every worktree deploys to the same `<Addon>-BP` / `-RP` dev folders, so say which branch is deployed when asking Samuel to test on the PC.
- **Stacks:** changes that build on each other are a stack, one PR per layer, with `gh stack` (`gh stack --help` first; don't guess). Independent changes get their own branch. Merge bottom-up, `gh stack sync` between layers.

## 2. Build and test locally

`npm run build`, then `npm run gametest` with a test for every behaviour a script can see (see "Build, test, commit" in `../AGENTS.md` and `../gametest/AGENTS.md`). Deploy for the PC if Samuel wants to try it there.

## 3. Push early as a draft PR

- `git push -u origin <branch>`, then open the PR as a **draft** (`gh pr create --draft`, or the T3 `pull_request_create` tool with `draft: true`). Title `<Scope>: <summary>` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
- Automatic on every push:
  - **Labels** `kind:*` and `addon:*` (`lifecycle.yml`).
  - **Beta** of the branch for the phone and iPad, with a **Beta** comment holding the link (`beta.yml`; only for PRs that change an add-on's `packs/` or `src/`).
  - **GameTests** comment (`ci.yml`): the `X/Y passed` headline, a table of any failed tests (why, and their numbers) at the top, and the passing tests' measured numbers folded under "Measured numbers"; open that block for the numbers to quote in step 4.
- Drafts never ask Samuel for anything. Push as often as you like.

## 4. Hand it to Samuel

When the change is complete, GameTests pass and CI is green:

1. Add the change file `changes/<branch with / as ->.md` (see `../changes/AGENTS.md`), or label `no-changelog` when players can't notice the change. Push.
2. `gh pr ready <n>` (draft -> ready). Add-on PRs get **`needs-playtest`** by themselves.
3. `gh pr merge <n> --squash --auto` so it merges as soon as everything is green.
4. Tell Samuel in chat: the PR link, the beta link (from the PR's Beta comment), what to try, and what the GameTests already measured, so his check is about how it looks and feels.

PRs that change no add-on (tools, CI, tests, docs) pass the `playtest` check by themselves. They merge as soon as CI is green: skip the hand-off.

## 5. Playtest labels (Samuel sets them, from the phone too)

| Label | Set by | Means |
|---|---|---|
| `needs-playtest` | automation when the PR is ready; the agent when handing back a fix | Samuel's turn: play the beta |
| `playtest-ok` | Samuel, or an agent **with his approval in chat** | Samuel approves the PR. The required check `playtest` turns green and auto-merge merges. It is the PR's approval record |
| `changes-requested` | Samuel | Something's off; what, is in a PR comment or the chat. The agent's turn |
| `beta` | anyone | Beta builds for a PR that wouldn't get them otherwise |
| `no-changelog` | the agent | Players can't notice the change: no change file needed |

- **`playtest-ok` is Samuel's approval** of the PR, for the agent and as the audit trail on GitHub (Samuel's decision 2026-12-22). He adds it himself, or tells an agent in chat to add it. An agent adds it **only** when Samuel approves that PR in chat in so many words ("approve it", "looks good, merge it", "ship the stack"); praise for a feature, silence, or approval of a different PR or an older build is not approval. Then:
  1. Comment on the PR first, so the record says why: `gh pr comment <n> --body "playtest-ok on Samuel's approval in chat: \"<his words>\" (commit <short sha>)"`.
  2. `gh pr edit <n> --add-label playtest-ok`.
  - The approval covers the commit he was shown. Pushing anything afterwards removes the label; ask again.
  - "Approve the stack": every PR of the stack, each with its own comment and label.
- A new push removes `playtest-ok`: Samuel always approves the build he played.
- **Every add-on PR needs `playtest-ok`** (Samuel's choice 2026-12-22, kept at least until the v1.0.0 Christmas release; afterwards maybe opt-in playtests, where small tweaks merge on green CI). Keep it light for him:
  - **Stacks: one playtest for all layers.** The top PR's beta contains every layer below it. Hand Samuel that one link, list what each layer adds, and ask him to approve the stack (he labels the PRs, or tells you to).
  - **Small, GameTested changes** (a number tweak, a texture fix): say so and give the measured numbers; Samuel may approve without playing. The label means "Samuel approves", not "Samuel played it".
  - Always send the PR link: approving is one tap in the GitHub app, or one line in chat.

## 6. When Samuel asks for changes

1. Read what he wants: `gh pr view <n> --comments` and the chat.
2. Fix on the same branch, GameTest, push. The beta and the GameTests comment update by themselves; `changes-requested` stays, so Samuel isn't pinged for half-done work.
3. Hand back: `gh pr edit <n> --add-label needs-playtest` (that removes `changes-requested`), and tell Samuel what changed.

## 7. CI and merging

- Required checks (ruleset `main`): `build`, `test`, `gametest`, `conventions`, `playtest`. Squash merges only; GitHub deletes the branch after merge.
- CI fails: fix on the branch and push again. Never merge red, never bypass a check.
- **After merge:** `git pull` in the main checkout (if it has no uncommitted work), `git worktree remove .worktrees/<name>`, `git branch -D <branch>`.
- The root `AGENTS.md` Contents table is shared: change only your add-on's row; on a conflict keep every session's row.

## 8. Releases

Not part of a PR. Merged changes wait in `changes/` until Samuel presses **Start a release** (see `releases.md`). Agents never start a release, merge a Release PR, or create tags, releases, tokens or secrets unless Samuel asks in chat.
