# @4d/agent-runtime

Provider-agnostic helpers for cost-aware coding agents. Used by the 4D Code
Cline sidecar (`ext/cline`) and safe to reuse from other hosts later.

## Architecture

```
UI chat turn
  → sidecar wrap (session pool, approvals, protocol)
  → @4d/agent-runtime (route · context · limits · cost)
  → @cline/sdk (tools, providers, native compaction)
```

This package does **not** call LLM APIs. It classifies work, shapes prompts,
enforces caps, and meters usage. Provider HTTP stays inside Cline (or another
host runtime).

| Module            | Role                                                         |
| ----------------- | ------------------------------------------------------------ |
| `model-router`    | Heuristic `fast` / `strong` selection                        |
| `model-catalog`   | Per-provider role defaults (Anthropic / OpenAI / OpenRouter) |
| `prompt-builder`  | Stable system prefix vs dynamic user suffix                  |
| `context-manager` | Attachment outline/dedupe, truncation                        |
| `compaction`      | Summarize older turns; keep decisions/errors/edits           |
| `limits`          | Iteration / mistake / repeated-action guards                 |
| `cost-meter`      | Token + pluggable price table → estimated USD                |

## Routing strategy

Roles:

- **fast** — explore, search, summarize, titles, commit messages, simple single-file edits, compaction summarizer
- **strong** — architecture, debugging, multi-file changes, failed prior turn

Modes: `auto` (default), `alwaysStrong`, `alwaysFast`.

Silent utility turns always use **fast**. After a fast run ends with
`max_iterations`, `mistake_limit`, or `error`, the sidecar may escalate **once**
to strong.

Mid-turn per-tool model switching is not available in Cline; routing is per
`start()` / utility call.

## Context-selection strategy

- **Stable prefix**: concatenated AI-pack instructions + project one-liner — byte-stable for a session so providers that cache prefixes can hit cache.
- **Dynamic suffix**: compacted history (cold start only), prepared attachments, latest user message.
- **Session reuse**: follow-up turns call Cline `send()` and omit re-inlined history.
- **Attachments**: small files inline; large files outlined (head/tail + errors); unchanged fingerprints skipped.
- **Tool output**: head/tail truncate with error preservation.

Do not dump the workspace into the prompt. Cline tools still read files as needed;
the host brief reduces exploratory churn.

## Caching strategy

We do not emit provider-specific cache headers. We:

1. Keep the system prefix stable across turns in a session.
2. Reuse `ClineCore` + SDK `sessionId` so the provider sees the same prefix.
3. Recreate the session only when provider/model/api key/workspace/system prompt changes, or on escalation.

Providers that report `cached_tokens` / cache read-write are reflected in the
cost meter. Others still benefit from smaller unique payloads.

## Safety limits (defaults)

| Limit                           | Default        |
| ------------------------------- | -------------- |
| Max iterations                  | 20             |
| Max output tokens / turn        | 8192           |
| Max consecutive mistakes        | 6              |
| Loop / repeated tool detection  | on             |
| Max history tokens (cold start) | ~8000          |
| Attachment inline / outline     | 24k / 8k chars |
| Tool output                     | 6k chars       |

All mergeable via `mergeSafetyLimits()`.

## Cost instrumentation

`CostMeter` aggregates per chat session:

- input / output / cached / cache-write tokens
- model calls, tool calls, peak context size
- estimated USD via a pluggable `PriceTable` (default multi-provider list)

Hosts forward SDK `usage` events into `ingest` / `ingestRaw`.

## Expected savings

Order-of-magnitude (not a guarantee):

- Title / commit / explore turns on Haiku/mini instead of Sonnet/GPT-4o → often ~5–10× cheaper per call
- Follow-ups with session reuse + prefix cache instead of re-sending 10k+ history tokens
- Fewer search/read loops from a focused project brief and outlined attachments
- Hard caps stop runaway iteration loops

Long debugging and multi-file refactors still use the strong model by design.

## Configuration (Cline extension)

| Setting      | Default         | Meaning                                                  |
| ------------ | --------------- | -------------------------------------------------------- |
| `fastModel`  | catalog default | Override fast role model id                              |
| `routing`    | `auto`          | auto / alwaysStrong / alwaysFast                         |
| `compaction` | `true`          | Enable Cline basic compaction + summarizer on fast model |
| `showCost`   | `true`          | Show estimated $ in the chat header                      |

## Tests

```bash
bun --filter @4d/agent-runtime test
```
