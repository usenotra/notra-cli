# Notra

Command-line interface for the [Notra](https://www.usenotra.com) API.

## Install

```bash
bun add -g notra
# or
npm i -g notra
```

The CLI runs on Node.js 22.12 or newer. Bun can also run it directly with
`bunx --bun notra`.

## Preview a local site

From your Notra Sites folder, run:

```bash
notra dev
```

Or run it without a global installation:

```bash
npx notra@latest dev
bunx --bun notra@latest dev
```

The folder must contain `blog.json`, `blog/`, or `changelog/`; `blog.json` is
optional. In a folder without a site, `notra dev` offers to create a starter
site (a `blog.json`, a first post and a changelog entry) and previews it;
`notra dev --create` does the same without asking, and existing files are never
overwritten. The preview runs at `http://localhost:4321` with live reload for
content, components, CSS, assets, and configuration; if 4321 is taken, the
next free port is used. Errors show in the terminal and in the browser, which
reloads once they are fixed. It includes drafts and does not load analytics
integrations. It needs Node.js 22.12 or newer, or Bun. No login, API key, or deployment is
required. The Sites renderer ships in this package's `sites/` folder, exported
from the Notra monorepo (`apps/sites-builder`, see its `release.md`), and runs
on the Node or Bun that started the CLI. Node users do not need Bun installed.
Its Astro toolchain is not a dependency of `notra`, so API commands stay a
small install: the first `notra dev` or `notra sites build|dev|validate`
installs it once (with npm on Node, or Bun) into your cache folder
(`~/Library/Caches/notra/sites` on macOS, `$XDG_CACHE_HOME/notra/sites` or
`~/.cache/notra/sites` on Linux, `%LOCALAPPDATA%\notra\sites` on Windows).
Set `NOTRA_SITES_CACHE_DIR` to use another folder, for example a cached
directory in CI.
The renderer is licensed AGPL-3.0-only (`sites/LICENSE`); the rest of the CLI
is MIT.

```bash
notra dev --source ./hosted-site --port 4400
```

The blog and changelog are served at `/blog` and `/changelog` when the site has
a `blog/` or `changelog/` folder (both when it has neither), and `/` redirects to
the first one. Stop with Ctrl+C. `dev` prints server logs rather than JSON.
`notra sites dev` is the same command.

To preview at the path you will serve the site from, for example behind your
own proxy, pass `--mount <section>=<path>` once per section. Only the sections
you list are served:

```bash
notra dev --mount blog=/newsroom
notra dev --mount blog=/news --mount changelog=/releases
```

Paths start with `/` and use lowercase letters, digits, and dashes, at most
three segments deep; `/` mounts a section at the root.

### Check and build a site

```bash
notra sites validate --mount blog=/newsroom
notra sites build --mount blog=/newsroom
```

`notra sites validate` checks `blog.json`, MDX, snippets, and links without
building (`--json` prints the diagnostics). Pass the same `--mount` and
`--origin` you build with, so links and images are checked at the paths the
site is served from. `notra sites build` makes the same static
output a hosted deployment serves, in `./.notra/out` by default (`--out <dir>`
to change it; the folder is emptied first), with each section in the folder of
its path, such as `.notra/out/newsroom/`. Sections and `--mount` work as in
`notra dev`. The build leaves out drafts and is marked `noindex`; canonical
links, feeds, and sitemaps use `http://localhost` unless you pass
`--origin https://www.example.com`. Both commands exit with 1 when the site has
errors and need no login.

### Themes

```bash
notra themes list
notra themes add paper
notra dev
```

`notra themes add` lets you pick a theme from a list, and
`notra themes add <name>` adds that one. It downloads the theme from the
[Notra themes registry](https://notrathemes.com) into `themes/<name>/`
(`theme.json` and its CSS files) and sets `"theme": "./themes/<name>"` in
`blog.json`, keeping the rest of the file as it is. Without a `blog.json`, it
creates one. Pass a full `https://` URL to a theme JSON file instead of a name
to install from another registry, or `--registry <url>` to use another
registry for names and `notra themes list`. The CLI checks every file before
writing: only `theme.json` and flat `.css` files inside `themes/<name>/` are
accepted. They are yours to edit afterwards. Adding a theme
again updates it: if your files differ from the registry version, the CLI can
show the changes before it replaces anything. Scripts pass `--diff` to print
them and `--overwrite` to replace the files.
`--no-select` only copies the files, `--dry-run` shows what would change, and
`--json` prints the result. Like `notra dev`, it runs in the current folder or
`--source <folder>` and needs no login.
## Sign in

```bash
notra auth login
```

Starts a WorkOS Connect authorization-code flow with PKCE: the CLI opens
the sign-in and consent page in your browser, where you choose a workspace
and access level. A temporary callback listens only on `127.0.0.1` and
checks the login state before exchanging the code. Tokens are saved locally
with owner-only file permissions and refreshed automatically. No copy-pasting
tokens or embedding client secrets.

The CLI signs in with Notra's own public WorkOS application, so there is nothing
to set up. With another `NOTRA_OAUTH_ISSUER`, it registers a public Connect client
and saves its ID, which needs dynamic client registration enabled there.
Use `notra auth login --no-browser` to open the printed URL manually **on the
same computer**. In a regular terminal, the callback closes after ten minutes.

| Environment | How to authenticate |
|---|---|
| Cursor, Claude Code, or Codex on your machine | The agent keeps `notra auth login` running and gives you the auth URL. Approve it in a browser on the machine running Notra within 90 seconds. If it times out, no new session is saved. |
| Non-interactive shell with no detected agent | Browser sign-in exits immediately. Set `NOTRA_API_KEY` or sign in from an interactive terminal on a machine with a browser. |
| SSH | Set `NOTRA_API_KEY` on the remote host. The OAuth callback goes to `127.0.0.1` on that host, not on your laptop. Only use `--no-browser` from an interactive SSH terminal if the browser can reach the callback, for example through a forwarded port. |
| Cloud sandbox | Add `NOTRA_API_KEY` as a sandbox secret. |
| CI | Add `NOTRA_API_KEY` as a CI secret and expose it to the job. Browser sign-in is disabled. |

The user creates the [Notra API key](https://www.usenotra.com/docs/api/getting-started#create-an-api-key)
and sets it where Notra runs. Never paste the key into chat.
If the sandbox does not identify itself, set `NOTRA_CLOUD_SANDBOX=1` to disable
browser sign-in and get sandbox-specific guidance. To switch from an API key to
OAuth, unset `NOTRA_API_KEY` and omit `--api-key` before signing in.
On Linux and macOS, `BROWSER` can set an executable and arguments for interactive
sign-in. In SSH sessions, Notra only treats the known VS Code and Cursor server
browser helpers as bridges; other `BROWSER` values do not change the SSH guidance.

The hosted device-code page currently does not preserve the external-auth
context with Notra's Standalone Connect login, so the CLI uses the same
authorization-code flow as MCP clients rather than sending you to that page.
Sessions from the old AuthKit device flow require signing in again.

Credential updates are serialized across CLI processes so parallel commands
cannot reuse the same rotating refresh token, and a delayed refresh cannot restore
credentials after logout.
`notra auth logout` revokes this device's refresh token before clearing local
credentials. If the server can't confirm logout, the CLI still clears local
credentials and exits with an error. Issued access tokens can work until they
expire. Other devices and API keys are not revoked. Disconnect the CLI in
Settings > Account to stop refreshes across devices and workspaces.

## Commands

```bash
notra posts list
notra posts generate --content-type changelog --brand-identity-id <id> --project-id <project> --wait
notra posts list --project-id <project> --status draft
notra geo visibility overview <projectId> --days 30
notra api operations --tag GEO
```

Run `notra --help` for the topics and `notra <topic> --help` for every command
and flag. Every API command accepts `--json` for machine-readable output.

Most commands are generated from the bundled OpenAPI catalog: each body or
query field is a flag named after it (`brandIdentityId` becomes
`--brand-identity-id`), and `--body-file` takes the whole JSON body.

Commands that create or start something take `--idempotency-key`. Run the same
command again with the same key within 24 hours, for example after a timeout,
and you get the first answer instead of a second post or scan. Create the key
once and keep it for the retry:

```bash
key=$(uuidgen)
notra geo scans start <projectId> --yes --idempotency-key "$key"
```

#### Renamed flags

These old flag names still work for one more release and print a warning on
stderr that names the new flag:

| Command | Old | New |
|---|---|---|
| `posts list` | `--brand` | `--brand-identity-id` |
| `posts generate` | `--brand`, `--brand-voice`, `--lookback` | `--brand-identity-id`, `--brand-voice-id`, `--lookback-window` |
| `brands update` | `--tone`, `--default` | `--tone-profile`, `--is-default` |
| `schedules list` | `--repo` | `--repository-ids` |
| `schedules create` | `--config-file`, `--lookback` | `--body-file`, `--lookback-window` |
| `schedules update`, `geo settings update`, `geo competitors upsert`, `geo sequences create\|update`, `geo briefs create` | `--config-file` | `--body-file` |
| `geo briefs create` | `--brand-voice`, `--competitor` | `--brand-voice-ids`, `--competitor-ids` |
| `geo competitors upsert` | `--synonym` | `--synonyms` |
| `geo sequences create\|update` | `--step` | `--steps` |

`schedules create` keeps its cron flags (`--frequency`, `--hour`, `--minute`,
`--day-of-week`, `--day-of-month`, `--interval-days`, `--anchor-date`,
`--timezone`) and `--repository`, `--linear-integration` and `--brand-voice`.
`--publish-destination` is accepted and ignored, as the API ignores it.
`posts update` keeps `--author-id` and `--clear-authors`.

GEO commands cover projects and settings, prompts, sequences, personas,
competitors and brand-name collisions, scans, visibility, sentiment, content
gaps, briefs and claims, agent readiness, and AI, MCP and website analytics.
Rescan a single prompt with `notra geo scans start <projectId> --prompt <promptId>`.
`--one-shot` runs a scan once while brand tracking is paused, without turning it
on, and `--no-include-sequences` leaves multi-step conversations out of this scan.
Rank citation and outreach targets with `notra geo shelf scores <projectId>`,
or use `notra geo visibility competitor-share <projectId> --summary` for
each leading brand's share of all mentions. Run `notra geo --help` to browse
the complete command tree.

`notra geo settings update <projectId> --body-file <file>` requires a
complete settings document. The API does not support atomic partial updates.

### Content and workspace workflows

| Command group | Available workflows |
|---|---|
| `posts` | Manage posts and credited authors, generate from activity or a single pull request, open a draft pull request, read agent reach, and manage publishing schedules. `posts summaries` lists posts without their text, `posts authors` the people you can credit |
| `sites` | Inspect and deploy remote sites, manage authors and sections, change settings, publish design changes to production, or publish a saved post through a pull request |
| `sites branding get`, `sites branding update` | Read live, base and draft branding, and stage logos, favicons, the logo link, colors, fonts and the theme. `update` needs the `--revision` from `get`; an empty value clears a field |
| `sites upload-image` | Stage a Site image from `--file`, `--url` or `--base64` (`--kind logo`, `favicon`, `background` or `share`, up to 3 MB) and print its path. Read the branding again before using it |
| `posts upload-image` | Upload a post image from `--file`, `--url` or `--base64` (up to 20 MB, no SVG) and print its public URL |
| `sites publish-design` | Publish staged Design changes; `--revision` is required for blogs hosted without GitHub |
| `sites settings` | Change only the settings you pass: repository, branch, previews, branding, analytics or headless mode (`--headless-enabled`, `--no-hosted-site-enabled`, `--frontend-origin`). Owners and admins only; preview passwords, domains and content keys stay in the dashboard |
| `sites preview`, `sites preview-status` | Preview a saved post on a Notra Site without a branch or pull request; rerun to rebuild it; `preview-status --watch` waits until the latest build is live |
| `sites publish-post`, `sites publication-status` | `publish-post` queues the job that opens or updates a saved post's pull request on a Notra Site, waits until it succeeded or failed, and exits with 1 on failure (`--no-wait` prints the queued job, whose pull request fields are `null` until known); `publication-status` reads that job, and `--watch` follows it |
| `comments` | Find posts with open comments (also by preview link), read threads, reply, resolve |
| `schedules` | List, create from GitHub and/or Linear integrations, update only the fields you send, delete; run once now, list recent runs |
| `autopilot` | Inspect or update settings, review briefs and runs, manage findings and standing rules, and create, edit, run, enable, disable or delete custom workflows |
| `autopilot outreach` | List and read pitches, log contacts you made yourself, edit drafts, send or schedule, cancel, mark sent or listed, correct stage, follow-up, deal or notes, delete; show or disconnect the mailbox |
| `brands colors` | List, create, update, delete brand guideline colors |
| `integrations activity` | List merged pull requests, commits or releases of a connected GitHub repository |
| `event-triggers` | List, get, create, replace configuration, delete |
| `webhooks endpoints` | List, create, delete subscriptions |
| `webhooks deliveries` | List, inspect payload and attempts, retry failed deliveries |
| `chats` | List, get, find by external channel, create, send messages or tool approvals |
| `skills` | List, get, create, update or rename, delete |
| `feedback` | List, get, update triage status, submit with a key or to a public organization URL |
| `agents` | List durable sessions, create, send messages or input responses, stream events |
| `members list`, `members invitations` | Read members, their roles and project access, and pending invitations. Inviting, role changes and removals stay in the dashboard |
| `alerts` | List GEO and feedback alerts, check `destinations` (Slack channel, members who can get emails), create, replace (`--no-enabled` pauses) or delete them. Writes need a member who sees every project |
| `credits` | Show the workspace's AI credit balance |
| `notifications show`, `notifications update` | Read or change which emails you get for a workspace. `update` needs `--expected-workspace-id`, so it can't change the wrong one |
| `whoami`, `workspaces list`, `workspaces use` | Inspect the current workspace, discover accepted or pending memberships, pick the workspace for an account API key |

Workspace discovery does not switch an OAuth session or an organization API
key: those stay bound to one workspace. To use another workspace with them,
sign in again for that workspace or pass its organization API key.

Account API keys (also `ntra_…`) belong to your user and work in every
workspace you are a member of. If you belong to more than one, choose the
workspace the CLI acts on:

```bash
notra workspaces list --api-key ntra_xxx
notra workspaces use acme                # saves the workspace (ID or slug)
notra posts list --org acme              # one-off override (ID or slug)
NOTRA_ORGANIZATION_ID=acme notra posts list
notra workspaces use --clear             # forget the saved workspace
```

`--org` (long form `--organization-id`) wins over `NOTRA_ORGANIZATION_ID`, which
wins over the saved `organization-id` config value. Each accepts a workspace ID
or slug. The CLI sends the choice as the `X-Notra-Organization-Id` header.
An organization key only accepts its own workspace there (any other gives a
403), and OAuth tokens ignore it.

### Autopilot

Find project IDs with `notra geo projects list --json` (requires `projects.read`)
or ask the user for the ID. If the workspace runs
Autopilot on more than one project, pass `--project-id` to each Autopilot
command except `outreach mailbox show` and `outreach mailbox disconnect`,
which apply to the whole workspace. With one project you can omit it.

```bash
notra autopilot status --project-id project_123
notra autopilot run --project-id project_123 --kind links --yes
notra autopilot run-workflow workflow_123 --project-id project_123 --yes
notra autopilot stop run_123 --project-id project_123 --yes
```

Use `status` to find run and workflow IDs. Without `--kind`, `run` starts the
full Autopilot run. Starting a run can use AI credits and act on connected
services under your existing approval settings. Starting or stopping a run
prompts for confirmation; scripts must pass `--yes`.

Use `autopilot findings list` and `autopilot findings get <findingId>` to
review findings. To merge a finding's pull request, pass the reviewed
commit as `--head-sha <sha>` and confirm with `--yes`. If the branch moved,
review the new commit before retrying.

```bash
notra autopilot setup --project-id project_123 --yes
notra autopilot approvals list
notra autopilot approvals approve <itemId> --action write --yes
notra autopilot approvals decline <itemId> --action merge --reason "Wrong angle" --yes
notra autopilot findings list --ready true
notra autopilot findings claim <findingId> --agent "Claude Code"
notra autopilot findings shipped <findingId> --url https://acme.com/blog/post
```

`approvals list` shows what waits for a yes, and each item's `action` is what
`--action` takes. Merging also needs `--head-sha`, the commit you reviewed.
Claim a ready finding before you work on it, so nobody else
picks it up; `findings release` gives it back.

Status and settings need `autopilot.read` and accept organization API keys.
Changing settings and viewing Slack or publishing choices require a workspace
owner or admin using `notra auth login` or an account API key. Changes need
`autopilot.write`. An organization key granted `autopilot.write` by an owner
or admin can also start or stop runs. If you signed in before
Autopilot was added, sign in again to grant its permissions.

### Custom workflows

Use an owner's or admin's OAuth session or account key, not an organization
key. Reading a definition needs `autopilot.read`, creating needs
`autopilot.write`, and editing needs both. Add `--project-id` on each request
when the workspace has several Autopilots.

```bash
notra autopilot workflows steps
notra autopilot workflows create --body-file workflow.json --yes
notra autopilot workflows get workflow_123 | jq '.definition' > saved.json
jq '(.nodes[] | select(.id == "links").config.maxPages) = 10' saved.json |
  notra autopilot workflows edit workflow_123 --body-file - --yes
```

Use a JSON definition like this for `workflow.json`:

```json
{
  "name": "Monday link check",
  "schedule": { "frequency": "weekly", "dayOfWeek": 1 },
  "nodes": [
    { "id": "start", "type": "core.trigger", "title": "Start" },
    { "id": "links", "type": "autopilot.check-links", "title": "Check links" }
  ],
  "edges": [{ "source": "start", "target": "links" }]
}
```

`steps` lists step types, settings and branch names offline. `edit` reads the
saved definition first and keeps omitted fields. If you supply `nodes` or
`edges`, include the **whole list**. Confirm with `--yes` when using `--json`
or piping input or output. Saving switches the workflow off, even on edits.
An owner or admin must review and turn it on in the dashboard before it can run.

### Autopilot settings

Read the current settings and `canManage` before editing. Add one `--options`
value to see available sites and repositories (`publishing`), timezones and
hours (`schedule`), credits (`usage`), or Slack channels (`slack`). For Slack,
select a workspace with `--integration-id` and add `--channel-id` to see who
you can mention.

```bash
notra autopilot settings show --project-id project_123 --json
notra autopilot settings show --project-id project_123 --options publishing
notra autopilot settings show --project-id project_123 --options slack \
  --integration-id integration_123 --channel-id C123
```

`update` changes only the fields you send and prompts for confirmation.
Use `--yes` in scripts after reviewing the change. The brief runs at the
specified hour in the workspace timezone. Changing `--timezone` affects all
projects and Automations.

```bash
notra autopilot settings update --project-id project_123 --daily-brief --brief-hour 9 --yes
notra autopilot settings update --project-id project_123 --no-daily-brief --yes
notra autopilot settings update --project-id project_123 \
  --jobs '{"links":true,"commits":false}' --approvals '{"posts":"ask"}' --yes
notra autopilot settings update --project-id project_123 --site-id site_123 --yes
notra autopilot settings update --project-id project_123 --site-id null \
  --repository '{"owner":"acme","name":"docs","branch":"main"}' --content-path content/blog --yes
notra autopilot settings update --project-id project_123 \
  --slack '{"integrationId":"integration_123","channelId":"C123"}' --yes
```

A linked site sets the repository and folder. Unlink it with `--site-id null`
before or while selecting a repository. `--repository null` clears the
repository, and `--slack null` disconnects the Slack brief. Using `"channelId":"me"`
instead of a channel ID sends a welcome DM to the verified caller and selects
that conversation for the brief.

Use `--body-file` for nested settings or empty lists. For example, to clear
the reviewers and brief mentions:

```bash
echo '{"reviewers":[],"slackBriefMentions":[]}' | notra autopilot settings update --project-id project_123 --body-file - --yes
```

Only when `show` returns `canResetOnboarding: true`, use `notra autopilot
settings update --project-id project_123 --reset-onboarding` to pause
Autopilot and restart setup. Confirm explicitly and send no other settings.

### Autopilot outreach

Pitches Autopilot drafts to pages that AI answers cite without your brand, sent
from the workspace's own Gmail or Outlook, and contacts you made yourself.

```bash
notra autopilot outreach list --status draft
notra autopilot outreach list --follow-up-due true
notra autopilot outreach get pitch_123
notra autopilot outreach log --url https://techcrunch.com/best-ai-seo-tools --name "Jane Doe" --email jane@techcrunch.com --note "Met her at Web Summit"
notra autopilot outreach edit pitch_123 --subject "your AI search tools guide"
notra autopilot outreach send pitch_123 --send-at suggested --yes
notra autopilot outreach send pitch_123 --yes          # now
notra autopilot outreach cancel pitch_123
notra autopilot outreach details pitch_123 --stage negotiating
notra autopilot outreach details pitch_123 --note "Wants a demo first"
notra autopilot outreach mark-listed pitch_123
notra autopilot outreach later pitch_123         # back in the next daily brief
notra autopilot outreach undo-later pitch_123
notra autopilot outreach delete pitch_123 --yes
notra autopilot outreach mailbox show
```

`send` emails a real person, so it prompts for confirmation; scripts must pass
`--yes`. `--send-at suggested` picks the next weekday morning in the
recipient's time zone, shown as `suggestedSendAt` by `get`. Every pitch goes
out as plain text with an unsubscribe link. Connecting a mailbox needs the
owner's sign-in in a browser: open the `connectUrl` from `mailbox show`.
`log` records a contact you made outside Notra (by email, a form, a call or in
person) as already sent, so it gets a stage, a follow-up date and notes like any
pitch; nothing is sent. A page that already has a pitch answers with its id:
use `mark-sent` or `details` on that one instead. Reading needs
`autopilot.read`; everything else needs `autopilot.write` and a workspace owner
or admin.

### JSON request bodies

Commands with JSON bodies accept individual field flags or `--body-file` with a JSON
object; field flags override values in that file. Use `--body-file -` for stdin.
Object and complex-array flags accept JSON. String-array flags such as `--events`
are repeatable. Boolean fields support `--no-<flag>` to send an explicit `false`.

```bash
notra event-triggers create --body-file ./trigger.json
notra webhooks endpoints create --url https://example.com/hooks \
  --events post.created --events post.published
notra skills create --name humanizer --description "Write naturally" --content-file ./SKILL.md
notra skills update humanizer --new-name natural-writing
notra feedback submit-public acme --message "Search timed out" --kind bug
notra agents events <sessionId> --start-index 7 --timeout 300
```

Webhook creation returns a signing secret only once. Store it securely. Post
publishing schedules are separate from recurring content-generation `schedules`.
Deleting resources or cancelling publishing requires confirmation; use `--yes`
in scripts. Creating chats, sending chat messages or tool approvals, and starting
or continuing durable agent sessions also require confirmation because they use
AI credits and their tools may act on data or external services. So do GEO
scans, prompt rescans, and `schedules run`.

Chat commands return `{ "chatId": "…", "text": "…" }` after reading the reply
stream. When tools need approval, `pendingApprovals` includes their IDs, tool-call
IDs, and available tool inputs so you can inspect them before sending
`--approvals '[{"id":"approval_123","approved":true}]'` to `chats message`.
Automatic or already-answered approvals are not reported as pending.
Their default timeout is 300 seconds. `agents events` prints live NDJSON,
supports `--start-index` for replay, and stops after `--timeout` seconds (default
30). Each event is limited to 1 MiB of UTF-8 JSON; malformed or oversized events
fail the command rather than being returned as strings. Pending tool approvals
or questions can be answered with `--body-file` on
`chats message` or `agents message`.

`posts generate --body-file` accepts full source selection, including GitHub
repositories, data-point toggles, selected commits/PRs/releases/Linear issues,
and timezone. Existing generation flags override those fields. Integration
flags replace alternative selectors for the same source: `--github-integration`
replaces `github.repositories` and legacy `repositoryIds`, while
`--linear-integration` replaces legacy `linearIntegrationIds`. Conflicting
selectors in a JSON body without an override are rejected locally.

### GEO diagnostics

```bash
notra geo changes <projectId>
notra geo whats-next <projectId>
notra geo whats-next done <projectId> --key <key> --url <changedPage> --recheck
notra geo whats-next get <projectId> --key <key>
notra geo whats-next dismiss <projectId> --key <key>
notra geo whats-next reopen <projectId> --key <key>
notra geo prompts history <projectId> <promptId> --scan-id <scanId>
notra geo visibility prompt-summaries <projectId> --limit 20 --mentioned false
notra geo visibility prompt-detail <projectId> <checkId>
notra geo visibility content-citations <projectId> --days 90
notra geo sentiment get <projectId> --days 30
notra geo sentiment analysis <projectId> --days 30
notra geo sentiment evidence <projectId> --cursor <cursor>
notra geo shelf list <projectId> --offset 0 --limit 20
notra geo visibility fan-outs <projectId>
notra geo visibility prompt-fan-outs <projectId> <promptId>
```

`geo whats-next` lists everything waiting on a person in the project, ranked
by what it returns for the time it takes; `featured` marks the items, at most five,
the dashboard's What's next card shows. Report finished work with `done` and the
item's `key`. Content gaps need `--recheck` or `--no-recheck`. A recheck looks at
the page after a day, then daily for up to 7 days, and scans the gap's prompts
again, which uses AI answers from your plan, so the CLI asks first (`--yes` skips
the question). `get` shows what the checks found.

Use compact prompt summaries before fetching full answers. `geo snapshot`
combines eight read-only signals into a bounded diagnosis with recommended next
actions. Optional sections have a five-second timeout and become warnings when
unavailable; a failed visibility overview still fails the command. Stored
sentiment analysis does not start a billed analysis run.

### GEO brand and search engines

```bash
notra geo languages <projectId>
notra geo products list <projectId>
notra geo products create <projectId> --name Changelog --niche "Release notes"
notra geo competitors ignore <projectId> --name Initech --ignored
notra geo translations list <projectId>
notra geo translations select <projectId> German <promptId> --selected
notra geo translations translate <projectId> --yes   # uses AI credits
notra geo search-console select <projectId> --site-url sc-domain:acme.com
notra geo search-console sync <projectId>
notra geo bing sites <projectId>
notra geo bing select <projectId> --site-url https://acme.com/
notra geo search-console disconnect <projectId> --yes
```

Connecting Google or Bing stays in the dashboard. When nothing is connected,
the error names the page to connect it on. `disconnect` removes the connection
for the whole workspace, and `search-console data --no-enabled` drops the
project's pending Search Console suggestions, so both ask for `--yes`.

### GEO search, keywords, Shelf Space and shopping reads

```bash
notra geo search-console get <projectId>
notra geo search-console analytics <projectId> --dimensions query,page --days 28
notra geo search-console ai-performance <projectId>
notra geo search-console declining <projectId>
notra geo search-console opportunities <projectId>
notra geo search-console inspect <projectId> --url https://acme.com/pricing
notra geo search-console sitemaps <projectId>
notra geo search-console sites <projectId>
notra geo bing get <projectId>
notra geo keywords list <projectId>
notra geo keywords get <projectId> <clusterId>
notra geo shelf pages <projectId> --filter opportunities
notra geo shelf next <projectId> --limit 5
notra geo shelf page <projectId> <entryId>
notra geo shopping brands <projectId> --days 30
notra geo shopping products <projectId>
notra geo shopping merchants <projectId>
notra geo shopping issues <projectId>
notra geo shelf platforms <projectId>
notra events list --types geo.scan.completed --limit 50
notra events types
```

These are read-only. To act on them, queue a keyword cluster's next step for
Autopilot, refresh the clusters, or track a page on Shelf Space yourself:

```bash
notra geo keywords refresh <projectId>
notra geo keywords queue <projectId> <clusterId>
notra geo shelf add <projectId> --url https://www.g2.com/categories/seo
notra geo shelf update <projectId> <entryId> --status in_progress --priority high
```

`geo shelf list` and `geo shelf scores` read cited shelf
sources; `geo shelf pages`, `next` and `page` read Shelf Space pages with their
next steps. `events list` returns the events webhooks deliver, oldest first;
pass `nextCursor` back as `--cursor`.

### GEO data export

```bash
notra geo export checks <projectId> --since 2026-12-01 --output checks.csv
notra geo export citations <projectId> --engine chatgpt,perplexity --format ndjson > citations.ndjson
notra geo export checks <projectId> --updated-since 2026-12-19T00:00:00Z --format json
```

`checks` writes one row per stored answer, `citations` one row per cited URL
in each answer. The command follows the cursor until every page is written, as
CSV (default), NDJSON or one JSON array; `--output` only creates the file once
the export finished. `--limit` stops early and prints the cursor to resume from
on stderr. For an incremental sync, pass the largest `updatedAt` you exported as
`--updated-since`. Columns are listed in the GEO data export guide.

### Analytics setup

```bash
notra geo projects create --name acme.com --analytics-only --website-url https://acme.com
notra geo traffic setup --project-id <projectId>
notra geo traffic status --project-id <projectId>
notra geo traffic track-domain <projectId> --host acme.dev
```

`--analytics-only` saves a project for website, AI traffic, and MCP analytics
without the website analysis, and needs no GEO plan. `--website-url` links the
brand identity on that host or creates one. `setup` returns the install
snippets and coding-agent prompts. After deploying, `status` reports whether
notra.js page views, AI crawler requests, and MCP server requests have arrived,
plus `rejectedHosts`: hosts that sent events but aren't tracked. Add one that
belongs to the site with `track-domain`. A project created with
`--analytics-only` can't take extra domains until GEO tracking is set up.

### Web analytics (private beta)

```bash
notra geo traffic web <projectId> --days 30 --host www.example.com
notra geo traffic web-breakdowns <projectId> --from 2026-10-01 --to 2026-10-31 --path /pricing
notra geo traffic journey-stats <projectId> --days 7
notra geo traffic imports <projectId>
```

`web` returns page views, visitors, sessions, and AI-referred visitors against
the previous window, with a daily trend and the hosts seen. `web-breakdowns`
returns top pages, sources, countries, devices, languages, AI visitor outcomes,
outbound link clicks, Core Web Vitals, and JavaScript errors. Both accept
`--host`, `--path`, and `--sites exclude` (leave out Notra Sites traffic).
`journey-stats` returns AI journey counts per source and page, and `imports`
lists history imports from Plausible, Cloudflare, or Vercel; start imports in
the dashboard. Workspaces without `web-analytics` access get HTTP 403, which
the CLI reports as a private beta error with exit code 3.

### Tracking token

```bash
notra geo traffic token --project <projectId> --save-env .env.local
notra geo traffic rotate-token --project <projectId> --save-env .env.local
```

`--save-env` writes the token to the file as `NOTRA_GEO_TOKEN` without printing
it, so a coding agent can set up AI traffic or MCP analytics without the token
passing through its context. An existing `NOTRA_GEO_TOKEN` line is replaced in
place and every other byte of the file is kept; otherwise the line is appended.
A symlinked file is updated at its target. A new file is created readable by you
only; an existing file keeps its permissions, with a warning when other users
can read it. The CLI checks that it can update the file before it issues or
rotates anything. Add the same value at your hosting provider. Without
`--save-env`, the token stays hidden unless you pass `--show-token`. The flag
isn't called `--env-file` because Node.js reads that flag itself.

### Complete API access

The curated commands above optimize common workflows. The `api` commands expose
the complete public OpenAPI surface without a generated SDK:

```bash
# Browse every bundled operation
notra api operations
notra api operations --search feedback

# Call an operation by operationId
notra api call getPost --param postId=post_123
notra api call createSkill --body-file ./skill.json

# Direct escape hatch for newly deployed endpoints
notra api request GET /v1/status
notra api request GET /v1/posts --query limit=20 --query status=draft
```

Path, query, and header parameters use repeatable `--param NAME=VALUE` flags.
Request bodies come from `--body-file`; use `-` to read JSON from stdin. The raw
`api request` command remains available when an API deployment is newer than the
catalog bundled with the installed CLI. Both commands prompt before DELETE
requests and actions marked for confirmation in the catalog; scripts must pass
`--yes`.

## Output

Commands default to formatted output in a terminal and JSON when stdout is
redirected. Explicit output flags take precedence over that automatic choice;
for example, `notra posts get <postId> --markdown` always prints Markdown.
`--json` never adds tables, spinners, success text, or ANSI styling to stdout.

`notra auth login --json` streams newline-delimited JSON (NDJSON), with one
compact object per line. The `pending` event contains `flow: "authorization_code"`,
`authorizationUrl`, `expiresIn` (seconds), and a `guidance` array, followed by either
a `ready` event or an `error` event. Auth errors include next steps in a `guidance`
string when available. JSON mode does not open the browser automatically.

## Config

The local config file lives at the OS-standard config path. Show it with:

```bash
notra config path
```

Environment overrides:

| Var | Default | Purpose |
|---|---|---|
| `NOTRA_API_KEY` | – | API key for requests (bypasses `auth login`) |
| `NOTRA_CLOUD_SANDBOX` | – | Set to `1` for cloud sandboxes the CLI cannot detect |
| `NOTRA_BASE_URL` | `https://api.usenotra.com` | API base URL |
| `NOTRA_ORGANIZATION_ID` | – | Workspace ID or slug an account API key acts on (same as `--org`) |
| `NOTRA_WORKOS_CLIENT_ID` | Notra's CLI application; registered automatically for another `NOTRA_OAUTH_ISSUER` | Optional public **Connect application** client ID, not the WorkOS environment client ID; its redirect settings must permit the loopback callback |
| `NOTRA_OAUTH_ISSUER` | `https://oauth.usenotra.com` | Connect authorization server for dev/staging; HTTPS required except for loopback test servers |

Or persist them:

```bash
notra config set api-key sk_live_xxx
notra config set base-url https://api.usenotra.com
notra config set organization-id acme
```

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Success |
| 1 | Generic failure |
| 2 | Usage error (bad flag, missing required, unreadable input file) |
| 3 | Auth failure (no key, 401, 403) |
| 4 | Rate-limited (429) |
| 5 | Not found (404, missing resource) |
| 6 | Network failure |

## Develop

```bash
git clone https://github.com/usenotra/notra-cli && cd notra-cli
bun install
bun run dev -- posts list --help
bun run openapi:sync http://localhost:3000/openapi.json
bun run test
bun run typecheck
bun run knip
```

Source is TypeScript with extensionless imports (`moduleResolution: Bundler`). A
small in-repo parser and dispatcher power the CLI; there is no generated SDK or
CLI framework in the runtime dependency graph. `bun run dev` executes the source
dispatcher. For distribution, `bun run build` bundles the command entrypoints
into `dist`; `prepack` runs that build automatically. The published package
contains `dist` and the Notra Sites renderer in `sites`.

The parser infers required, optional, repeatable, enum, integer, and boolean
types from each command definition. The shared HTTP client returns `unknown`
unless a response decoder is supplied. API commands print the API payload as is,
except the generation commands, which wrap a queued job as `{ jobId, job }`; a
command's `render` only formats it for a terminal.

Effect is intentionally not a runtime dependency. The API backend benefits from
Effect services, typed domain errors, and schedules; this short-lived CLI mostly
performs one request and exits. A local Effect v4 experiment increased an
isolated bundled Bun startup from 2.61 ms to 6.92 ms. Effect remains a reasonable
future choice for a genuinely complex retry or concurrent workflow, but it does
not replace decoding untrusted OpenAPI responses.

`bun run openapi:sync [URL|FILE]` refreshes the bundled operation catalog and
request schemas together in `src/constants/openapi.ts`, using one atomic file
replacement. It defaults to production and accepts a local API server URL or
saved OpenAPI JSON file. It writes one operation per line, so a sync diff shows
only what changed. CI runs it against production and fails when the committed
catalog is out of date. API commands derive field flags and
validation from these schemas; no SDK is required. Domain-specific request rules
live in `src/schemas/` and are supplied to the command factory via `bodySchema`,
rather than added as operation-ID branches in the shared command runner.

`bun run test` builds the package and tests the API commands against a local
mock server from both TypeScript/Bun and the packaged JavaScript/Node entrypoint.
It also checks help for every command, validation, authentication, confirmation,
stdin/file inputs, streaming, timeouts, API errors, and GEO snapshot fallbacks.
Tests do not modify production data or spend AI credits.
