---
title: Environment variables
---

<script setup>
import { dynamicEnvVarColumns, dynamicEnvVarRows } from '../.vitepress/data/dynamic-env-vars'
</script>

# Environment variables

Environments hold reusable key/value pairs you can insert anywhere templated text is accepted — HTTP Client URLs and bodies, Method Executor arguments, Query Builder filters, ORDA Terminal snippets, [Create entity](/guide/browsing#create-entity) / [Anonymize](/guide/selection-tools#anonymize) field values, and more. Manage them in the **Environments editor** ([named parts](/guide/parts#environments)).

Values resolve at **execution** time. Saved drafts and favourites keep the raw <code>&#123;&#123;variable&#125;&#125;</code> text.

![Environment editor](/screenshots/40-environments-editor.png)

## Layers

Three layers merge when a template resolves. Higher layers win when the same key exists in more than one place:

| Priority | Layer        | Where it lives                                        |
| -------- | ------------ | ----------------------------------------------------- |
| Highest  | **Database** | Named environments for the connected `BASEID`         |
| Middle   | **Profile**  | Named environments stored with the current UI profile |
| Lowest   | **Globals**  | Always available across profiles and databases        |

Open the editor from the Status bar **Env switcher** → **Manage…**, or the command palette (**Environments**).

Use the scope control at the top of the editor to switch between **Globals**, **Profile**, and **This database**.

![Environment editor — profile scope](/screenshots/41-environments-profile.png)

### Active environments

Only one profile environment and one database environment can be **active** at a time. The Status bar **Env switcher** selects them; hover it to preview the merged variable list (secrets stay masked until you reveal them).

![Environment switcher](/screenshots/42-environments-switcher.png)

### Variable fields

| Field        | Purpose                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------- |
| **Enabled**  | Disabled variables are ignored during resolution                                            |
| **Variable** | Key referenced as <code>&#123;&#123;key&#125;&#125;</code>                                  |
| **Initial**  | Default value; used when you reset                                                          |
| **Current**  | Live value used at resolve time (stays linked to Initial until you edit Current on its own) |
| **Type**     | **Default** or **Secret** (masked in the UI)                                                |

Export / Import JSON from the editor toolbar to share environments across machines.

## Templates

Write <code>&#123;&#123;name&#125;&#125;</code> in any templated field. On send/run, Data Explorer substitutes the value from the active merge map.

```text
{{baseUrl}}/rest/{{dataclass}}
Authorization: Bearer {{token}}
```

Unresolved keys stay as <code>&#123;&#123;…&#125;&#125;</code> so typos are visible. Templated inputs highlight known variables as chips and warn on missing ones — use **Manage variables** from the chip popover to jump to the editor.

### Pipe filters

Liquid-style filters apply left-to-right after the value is resolved (or generated):

| Filter                                          | Effect                                                        | Example                                                                      |
| ----------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `upper` / `lower`                               | Case                                                          | <code>&#123;&#123;name \| upper&#125;&#125;</code>                           |
| `capitalize` / `title`                          | First letter / each word                                      | <code>&#123;&#123;name \| title&#125;&#125;</code>                           |
| `trim` / `ltrim` / `rtrim`                      | Strip whitespace                                              | <code>&#123;&#123;name \| trim&#125;&#125;</code>                            |
| `squeeze` / `strip_newlines`                    | Collapse spaces / drop newlines                               | <code>&#123;&#123;name \| squeeze&#125;&#125;</code>                         |
| `snake` / `kebab` / `camel` / `pascal` / `slug` | Identifier style                                              | <code>&#123;&#123;title \| snake&#125;&#125;</code>                          |
| `reverse` / `initials` / `length`               | Order, initials, char count                                   | <code>&#123;&#123;name \| reverse&#125;&#125;</code>                         |
| `unwrap`                                        | Strip wrapping <code>&#123;&#123;…&#125;&#125;</code>         | <code>&#123;&#123;email \| unwrap&#125;&#125;</code>                         |
| `replace` / `replace_first`                     | Replace all or first (`replace:search,with`; one arg deletes) | <code>&#123;&#123;name \| replace:a,o&#125;&#125;</code>                     |
| `remove` / `remove_first`                       | Delete substring                                              | <code>&#123;&#123;name \| remove:_&#125;&#125;</code>                        |
| `substring` / `slice`                           | Slice (`start` or `start,end`; negatives like JS)             | <code>&#123;&#123;name \| substring:0,5&#125;&#125;</code>                   |
| `first` / `last` / `drop`                       | Take or skip characters                                       | <code>&#123;&#123;name \| first:3&#125;&#125;</code>                         |
| `take_before` / `take_after`                    | Split on first needle                                         | <code>&#123;&#123;email \| take_before:@&#125;&#125;</code>                  |
| `append` / `prepend` / `wrap`                   | Add prefix/suffix                                             | <code>&#123;&#123;name \| append:@example.com&#125;&#125;</code>             |
| `truncate` / `truncatewords`                    | Length limits (`truncate:n` or `truncate:n,ellipsis`)         | <code>&#123;&#123;bio \| truncate:80&#125;&#125;</code>                      |
| `pad` / `pad_start` / `pad_end`                 | Pad to length                                                 | <code>&#123;&#123;id \| pad_start:4,0&#125;&#125;</code>                     |
| `repeat`                                        | Repeat `n` times                                              | <code>&#123;&#123;sep \| repeat:3&#125;&#125;</code>                         |
| `default`                                       | Fallback when empty                                           | <code>&#123;&#123;nick \| default:anonymous&#125;&#125;</code>               |
| `url_encode` / `url_decode`                     | Percent-encoding                                              | <code>&#123;&#123;q \| url_encode&#125;&#125;</code>                         |
| `escape` / `unescape`                           | HTML entities                                                 | <code>&#123;&#123;html \| escape&#125;&#125;</code>                          |
| `base64` / `unbase64`                           | Base64                                                        | <code>&#123;&#123;token \| base64&#125;&#125;</code>                         |
| `hash`                                          | Digest hex (`md5`, `sha1`, `sha256`, `sha384`, `sha512`)      | <code>&#123;&#123;$faker.person.firstName \| hash:md5&#125;&#125;</code>     |
| `female` / `male`                               | Gender for name/email dynamics                                | <code>&#123;&#123;$faker.person.firstName \| female&#125;&#125;</code>       |
| `min` / `max` / `between`                       | Numeric (or date) bounds                                      | <code>&#123;&#123;$faker.number.int \| between:10,100&#125;&#125;</code>     |
| `after` / `before`                              | Date bounds (`YYYY-MM-DD`)                                    | <code>&#123;&#123;$faker.date.between \| after:2020-01-01&#125;&#125;</code> |

Unknown filters leave the whole <code>&#123;&#123;…&#125;&#125;</code> token unresolved.

Args cannot contain raw <code>&#123;&#125;</code> or <code>&#124;</code>. Use quotes for commas (`replace:"a,b",c`), `\,` for a literal comma, and `\x7b` / `\x7d` / `\u007b` for braces (`replace:\x7b\x7b` deletes leftover `{{`).

```text
{{email | unwrap}}
{{email | replace:\x7b\x7b | replace:\x7d\x7d}}
{{$this.firstname | kebab}}.{{$this.lastname | kebab}}@example.com
{{$faker.person.fullName | female | upper}}
{{$faker.person.firstName | hash:md5}}
{{$faker.number.int | min:1 | max:50}}
{{$faker.date.between | between:2024-01-01,2024-12-31}}
```

### `$this` (call context)

Reserved paths that read the **current execution object**. They are not stored in environments and cannot be overridden by env keys.

| Surface            | Examples                                                                                                                                                                                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Entity create/edit | <code>&#123;&#123;$this.firstName&#125;&#125;</code>, <code>&#123;&#123;$this.email \| lower&#125;&#125;</code>                                                                                                                                                                                                                |
| HTTP Client        | <code>&#123;&#123;$this.method&#125;&#125;</code>, <code>&#123;&#123;$this.path&#125;&#125;</code>, <code>&#123;&#123;$this.url&#125;&#125;</code>, <code>&#123;&#123;$this.headers.Authorization&#125;&#125;</code>, <code>&#123;&#123;$this.params.q&#125;&#125;</code>, <code>&#123;&#123;$this.body.raw&#125;&#125;</code> |
| Method Executor    | <code>&#123;&#123;$this.methodName&#125;&#125;</code>, <code>&#123;&#123;$this.scope&#125;&#125;</code>, <code>&#123;&#123;$this.dataClass&#125;&#125;</code>, <code>&#123;&#123;$this.parent&#125;&#125;</code>, <code>&#123;&#123;$this.key&#125;&#125;</code>, <code>&#123;&#123;$this.args.0&#125;&#125;</code>            |
| Query Builder      | <code>&#123;&#123;$this.dataclass&#125;&#125;</code>, <code>&#123;&#123;$this.filter&#125;&#125;</code>, <code>&#123;&#123;$this.entitySetId&#125;&#125;</code>, <code>&#123;&#123;$this.params.1&#125;&#125;</code>                                                                                                           |

Dotted paths walk objects (header names match case-insensitively) and arrays (numeric segments). Sibling fields that reference each other resolve in multiple passes (e.g. <code>email: &#123;&#123;$this.firstName \| lower&#125;&#125;@example.com</code>). Cyclic `$this` references stay unresolved. An exact leaf <code>&#123;&#123;$this.vector&#125;&#125;</code> in a JSON payload rehydrates to the typed value.

```text
{{$this.firstName | lower}}.{{$this.lastName | lower}}@example.com
Authorization: {{$this.headers.Authorization}}
{{$this.method}} {{$this.path}}
```

## Dynamic variables

Keys that start with `$` are **dynamic variables**. They are not stored in an environment — each resolve generates a fresh value via [Faker](https://fakerjs.dev/).

### Faker paths

Call any Faker module method with <code>&#123;&#123;$faker.module.method&#125;&#125;</code>:

```text
{{$faker.person.fullName}}
{{$faker.airline.airline}}
{{$faker.food.dish}}
{{$faker.string.uuid}}
{{$faker.number.int | min:1 | max:50}}
{{$faker.person.firstName | female}}
{{$faker.date.between | after:2024-01-01 | before:2024-12-31}}
```

Pipe filters (`female` / `male`, `min` / `max` / `between`, `after` / `before`) map onto Faker options when the method supports them.

<code v-pre>{{$faker.company.logo}}</code> and <code v-pre>{{$faker.image.personPortrait}}</code> are **local SVG data URIs** (not CDN URLs). Pipe <code v-pre>female</code> / <code v-pre>male</code> on portraits. Use them on Generate / Create image fields so bulk `$upload` stays small and offline.

### Helper templates (lists & objects)

Ergonomic keys for picking from lists, building arrays, and constructing JSON objects. Nested generators use **bare** <code>$faker…</code> paths in filter args (no nested <code>&#123;&#123;…&#125;&#125;</code>):

```text
{{$pick | from:draft,published,archived}}
{{$pick | from:$lists.companyKeys}}
{{$sample | from:a,b,c,d | count:2}}
{{$sample | from:a,b,c,d | count:2,4}}
{{$unique | from:a,b,c,d | count:>=2}}
{{$repeat | of:$faker.person.firstName | count:5}}
{{$repeat | of:$faker.person.firstName | count:2,5}}
{{$repeat | of:$faker.person.firstName | count:<=4}}
{{$object | name:$faker.person.fullName | email:$faker.internet.email | status:draft}}
{{$vector | dims:8}}
{{$vector | dims:384 | normalize | min:-1 | max:1}}
{{$auto}}
{{$auto | min:1 | step:1}}
{{$auto | min:10 | step:5}}
```

`from` accepts either a **literal** comma-separated list (`from:a,b,c`) or a **named list** (`from:$lists.<name>`).

### Pick lists (this database)

Under **Environments → This database**, declare named `$lists` sources (dataclass + attribute). Declarations persist with the connected database; distinct values are **not** stored — they load on demand the first time Anonymize (or another caller) references <code>&#123;&#123;$pick | from:$lists.name&#125;&#125;</code>. Use **Refresh** in the pick-lists panel to reload a source.

Missing or empty `$lists.<name>` leaves the helper unresolved.

`count` accepts a fixed length (`count:3`), an inclusive range (`count:2,5`), or a one-sided bound (`count:>=2`, `count:>2`, `count:<=4`, `count:<5`). Open lower bounds default the upper end to 10; open upper bounds start at 1. For `$sample` / `$unique`, the range is clamped to the `from` list length.
`$vector` builds a float array for embedding-style fields (`dims:n` or `count:n`, max 8192). Optional `normalize` L2-normalizes the vector; `min` / `max` bound each component (default `-1`…`1`).

`$auto` emits `min + n * step` (default `min=1`, `step=1`). Each attribute keeps its own sequence for one generate, createMany, or anonymize run, including across batches. Several `{{$auto}}` tokens in the same value advance that field's sequence (`ID-{{$auto}}-{{$auto}}` → `ID-1-2`, then `ID-3-4`). A single substitution outside those runs returns `min`. `step:0` or a non-numeric bound leaves the token unresolved.
The same filters work on <code>$faker.helpers.arrayElement</code>, <code>arrayElements</code>, <code>multiple</code>, <code>uniqueArray</code>, and <code>weightedArrayElement</code> (e.g. <code>&#123;&#123;$faker.helpers.weightedArrayElement | from&#58;a&#58;3,b&#58;1&#125;&#125;</code>).

In JSON / entity payloads, a leaf that is **exactly** one <code>$object</code> / <code>$sample</code> / <code>$unique</code> / <code>$repeat</code> / <code>$vector</code> template rehydrates to a real object or array (not a JSON string).

### Trusted folders (`$files`)

On desktop/mobile, [trusted folders](/guide/trusted-folders) expose local files as <code>&#123;&#123;$files.alias&#125;&#125;</code> (random), <code>&#123;&#123;$files.alias/file.jpg&#125;&#125;</code> (specific), or <code>&#123;&#123;$files.alias/**/*.png&#125;&#125;</code> (glob). These resolve to a real file for HTTP Client binary / form-data bodies, entity image/blob `$upload`, and Anonymize image fields — not as strings in URLs. The explorer copies those templates with click-to-copy (tooltip becomes **Copied!**).

### Clock aliases

Wall-clock values that are not Faker methods:

```text
{{$timestamp}}
{{$isoTimestamp}}
```

### Reference

<DocTable :columns="dynamicEnvVarColumns" :rows="dynamicEnvVarRows" variant="meta" caption="Dynamic variables" />

## ORDA Terminal

In the terminal, embed <code>&#123;&#123;variable&#125;&#125;</code> in snippet source (substituted before run), call **`faker`** directly (same instance as <code>&#123;&#123;$faker…&#125;&#125;</code>), or use the `app.environment` API:

```js
faker.person.firstName()
faker.string.uuid()

app.environment.get('baseUrl')
app.environment.set('token', 'abc')
app.environment.use('Local')
app.environment.globals.set('apiKey', '…')
app.environment.profile.set('token', 'abc')
app.environment.base.set('baseUrl', 'https://…')
```

Dot commands: `.env` (show / switch active), `.envs` (list profile and database environments).

See also [ORDA Terminal](/guide/terminal) and [Flows](/guide/flows) (templated block fields).

---
