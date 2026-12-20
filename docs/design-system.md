# Pulsar design system

> Status: applied to the M3 screens. Tokens, base styles and the focus rule live in `apps/web/src/index.css`; the primitives live in `apps/web/src/ui/`. M5 screens (Overview, Health trends, Mission context) use them too, plus the chart tokens below.
> Source: the exported **Pulsar Design System** archive (namespace `PulsarDesignSystem_a7effa`, last synced with this repo 2026-11-25). It is kept outside the repo; this file summarises it so implementation can proceed without the archive. Where the archive contradicts itself or leaves a value out, this file records the resolution to use, and **this file wins over the archive**.
> Decisions recorded 2026-12-02: wordmark font and size, inline icons, saved-row highlight, missing tokens, keyboard focus (see [section 7](#7-decisions-and-remaining-gaps)).

Visual direction in one line: **dark aerospace**. Pure black canvas, white uppercase display type with wide tracking, ghost pill buttons, tabular telemetry numerals, and full-width horizontal bands separated by 1px hairlines. Black and white only; severity is shown by fill and outline, never by hue.

Contents: [1 Color and surface](#1-color-and-surface-tokens) · [2 Typography](#2-typography-and-telemetry-formatting) · [3 Layout, spacing, radii, elevation](#3-layout-spacing-radii-and-flat-elevation) · [4 Components](#4-component-inventory-and-contracts) · [5 Content and domain rules](#5-content-data-and-domain-rules) · [6 Do's, don'ts and scope](#6-dos-donts-and-scope-guardrails) · [7 Decisions and remaining gaps](#7-decisions-and-remaining-gaps)

Tokens marked **(repo)** are additions made in this file; they are not in the archive's `tokens.css`.

---

## 1. Color and surface tokens

There is one theme (dark). All values are exact; reference **role tokens**, not base palette names.

### Base palette

| Token | Hex | Feeds |
|---|---|---|
| `--black` | `#000000` | `primary`, `ink`, `canvas-night` |
| `--near-black` | `#0A0A0A` | `canvas-night-soft` |
| `--white` | `#FFFFFF` | `on-primary`, `canvas-light`, `link-on-dark` |
| `--cool-white` | `#F0F0FA` | `on-primary-mute`, `canvas-cool` |
| `--grey-700` | `#3A3A3F` | `hairline-on-dark`, dashed pending outline |
| `--grey-500` | `#5A5A5F` | `ink-mute` |
| `--grey-200` | `#E0E0E8` | `hairline-on-light` |
| `--link-blue-fallback` | `#0000EE` | Documented only. **Never** a brand colour |

### Semantic roles

| Role token | Hex | Alias of | Use |
|---|---|---|---|
| `--primary` | `#000000` | `black` | Brand primary. The brand has no accent hue |
| `--surface-page` | `#000000` | `canvas-night` | Page background (`html`, `body`), hero and photo bands |
| `--surface-band` | `#0A0A0A` | `canvas-night-soft` | Alternate content band; the rare card fill |
| `--surface-inverse` | `#FFFFFF` | `canvas-light` | Rare light block |
| `--text-primary` | `#FFFFFF` | `on-primary` | Body text on page and band (≥ 19.8:1) |
| `--text-secondary` | `#F0F0FA` | `on-primary-mute` / `canvas-cool` | Labels, eyebrows, units next to inputs and readouts, secondary copy (≥ 17.5:1) |
| `--text-tertiary` | `#9A9AA3` | (own value) | Captions, hints, inline units in `Value`, meta (≥ 7.1:1 on black). An addition to the original spec |
| `--text-inverse` | `#000000` | `ink` | Text on `surface-inverse` |
| `--ink` | `#000000` | `black` | Text on light / cool surfaces and on any inverted white block |
| `--ink-mute` | `#5A5A5F` | `grey-500` | Secondary text on light surfaces (≥ 6.1:1) |
| `--border-default` | `#3A3A3F` | `hairline-on-dark` | Default 1px rule and resting border on dark |
| `--border-strong` | `#FFFFFF` | `on-primary` | Focused / errored inputs, ghost buttons, nominal outline, focus ring on dark |
| `--link-on-dark` | `#FFFFFF` | `white` | Underlined inline links on black (on light surfaces links use `ink`) |
| `--canvas-cool` | `#F0F0FA` | `cool-white` | `filled-cool` button fill; secondary light surface |
| `--hairline-on-light` | `#E0E0E8` | `grey-200` | Borders on light surfaces |

The archive's components reference the alias names directly (`--on-primary`, `--hairline-on-dark`, `--canvas-night` …). New code in `apps/web/src` uses the role names in the left column; the aliases stay defined so both resolve to the same value.

### Status treatments (no hue)

| State | Token(s) | Treatment |
|---|---|---|
| **Worth reviewing** / alert notice / selected mood chip / hovered ghost button | `--status-attention-bg` `#FFFFFF`, `--status-attention-fg` `#000000` | **Inverted**: white fill, black ink, bold. Severity is the inverted fill (21:1) |
| **Within baseline** (nominal) | `--status-nominal-border` `#FFFFFF` | Solid 1px white outline, white text, no fill |
| **Collecting baseline** (pending) and **Simulated** provenance | `--status-pending-border` `#3A3A3F` | **Dashed** 1px outline, `text-secondary` text |

### Focus ring (repo)

The archive defines no keyboard focus style for buttons, links, nav items or mood chips, and sets `outline: none` on inputs. Every interactive control gets a visible ring on `:focus-visible`:

| Token | Value | Notes |
|---|---|---|
| `--focus-ring-width` | `2px` | |
| `--focus-ring-offset` | `2px` | Outside the control, so the ring stays visible when a ghost button is hovered (inverted) |
| `--focus-ring-color` | `var(--border-strong)` (`#FFFFFF`) | Redefine as `var(--ink)` inside light surfaces, the alert Notice and `ghost-light` / `filled-cool` contexts |

Rule: `:focus-visible { outline: var(--focus-ring-width) solid var(--focus-ring-color); outline-offset: var(--focus-ring-offset); }`. Use `outline`, never `box-shadow`, so elevation stays flat. Applies to Button, TextLink, link-styled buttons (Retry, Sign out, Clear), NavBar items, TextInput (in addition to the border raise) and MoodSelect chips (the radio input is visually hidden, so the ring goes on the chip `label` via `:has(input:focus-visible)`).

### Hairline contrast caveat
`#3A3A3F` is 1.86:1 on black and 1.75:1 on `#0A0A0A`; `#E0E0E8` is 1.31:1 on white. Both are below the 3:1 floor for control borders. The source values are kept on purpose, so:
- **Rules and separators** may stay at hairline contrast; they are decorative.
- **Controls** must not rely on the hairline alone: focus and error raise the input border to `border-strong` (white on dark, ink on light), the focus ring above marks keyboard focus, and labels / text carry the meaning of pending and simulated states.

---

## 2. Typography and telemetry formatting

### Families
- **Sans (everything):** `system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif` (`--font-sans`). No bundled webfont, no third family, no serif or humanist fallback. Rendering varies by OS (SF Pro, Segoe UI, Roboto); that is accepted.
- **Mono (wordmark only, decided):** `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` (`--font-mono`, exposed as `--wordmark-family`). Used for the PULSAR wordmark and **nothing else**. Telemetry numbers, timestamps and codes such as `CREW-C` are **not** mono.

### Scale

| Style | Size | Weight | Line height | Tracking | Case | Use |
|---|---|---|---|---|---|---|
| `display-xxl` | 80px | 700 | 0.95 | 1.6px | UPPER | Hero headline; Readout `xl` |
| `display-xl` | 60px | 700 | 1.2 | 1.2px | UPPER | Section opener |
| `display-lg` | 48px | 700 | 1.25 | 0.96px | UPPER | Sub-section heading; Band default; Readout `lg` |
| `display-md` **(repo)** | 32px | 700 | 0.95 | 0.96px | (figure) | Readout `md` figure |
| `display-sm` **(repo)** | 28px | 700 | 1.2 | 0.96px | UPPER | Band `md` title |
| `body-lg` | 16px | 400 | 1.7 | 0.32px | Sentence | Lead paragraph |
| `body-md` | 16px | 400 | 1.5 | 0.32px | Sentence | Default UI body (`html, body` default), input text |
| `body-sm` **(repo)** | 14px | 400 | 1.5 | 0 | Sentence | Table cells, Notice body, table empty text |
| `button-cap` | 13.008px | 700 | 0.94 | 1.17px | UPPER | Button labels, nav items, Notice title (line height 1.4 there) |
| `micro-cap` | 12px | 400 | 2.0 | 0.96px | UPPER | Eyebrows, field labels, table headers, units, badges |
| `caption` | 13.008px | 400 | 1.5 | 0 | Sentence | Hints, helper text, errors, footer, mood chips |

Readout figures always use line height 0.95 regardless of size; tracking is 1.6px at 60px and above, 0.96px below.

CSS:
- Shorthands `--text-<style>` (e.g. `--text-display-xxl: 700 80px/0.95 var(--font-sans)`) and per-property variables `--<style>-size | -weight | -lh | -ls`. Add the same set for the three **(repo)** styles: `--text-display-md: 700 32px/0.95 var(--font-sans)`, `--text-display-sm: 700 28px/1.2 var(--font-sans)`, `--text-body-sm: 400 14px/1.5 var(--font-sans)`, plus `--display-md-size: 32px`, `--display-sm-size: 28px`, `--body-sm-size: 14px` and their `-weight / -lh / -ls`.
- Utility classes: `.p-display-xxl`, `.p-display-xl`, `.p-display-lg`, `.p-body-lg`, `.p-button-cap`, `.p-micro-cap`, `.p-caption`, `.p-num`, plus **(repo)** `.p-display-sm` and `.p-body-sm`.
- The archive's `tokens.css` also ships unprefixed `.display-xxl`, `.body-md`, `.wordmark` … classes that set size but **not** uppercase. Do not use them; use the `.p-*` set so display is always uppercase.

Rules:
- **Display is always uppercase** (via `text-transform`, not by typing capitals), bold, tight leading, positive tracking. Never sentence or title case. Titles may use `text-wrap: balance`.
- **Caps chrome** (buttons, eyebrows, labels, nav, badges, table headers) is uppercase via CSS; body text, hints and error messages stay sentence case.
- **Responsive display steps:** 80 → 60 (tablet, ≤ 960px) → 48 (mobile, ≤ 767px) → 40px (< 600px). Applies to `display-xxl` and Readout `xl`; smaller styles do not step.

### Telemetry numbers
- Every numeric readout, table cell, input value, timestamp, eyebrow with a mission day, and mood number uses `font-variant-numeric: tabular-nums` (`--numeric`, `.p-num`), so digits do not shift.
- A number always travels with its unit (`78 bpm`, `6.25 h`, `2.41 mmHg`). Unit colour depends on context: next to an input or a Readout figure it is `micro-cap` in `text-secondary`; inline in `Value` (tables, summaries) it is `text-tertiary` with a 0.3em gap. Never a different family.

### Wordmark: PULSAR ("Flight-Deck Open")
- Text only, no logo graphic exists. Uppercase `PULSAR`, `--wordmark-family` (system mono), unboxed, `--text-primary` (`#FFFFFF`) on `#000000`, no descriptor. Not a heading element.
- Sizes (**decided:** the nav uses **17px**, matching the archive's NavBar code; the spec's 13px is superseded):

| Use | Size | Weight | Tracking | Token |
|---|---|---|---|---|
| Hero / cover | 48px | 600 | `0.22em` | `--text-wordmark`, `--wordmark-ls` |
| NavBar | **17px** | 600 | `0.24em` | `--wordmark-size-nav: 17px` **(repo)**, `--wordmark-ls-sm` |
| Smallest (11px) | 11px | 700 | `0.26em` | Not used in the first pass |

- Line height 1. Offset the trailing tracking (`margin-right: calc(-1 * <letter-spacing>)`) so the word stays optically centred.

---

## 3. Layout, spacing, radii and flat elevation

### Spacing scale (8px base with denser steps)

| Token | Value | Typical use |
|---|---|---|
| `--space-xxs` | 4px | Icon to label, chip internals, Notice title to body |
| `--space-stack` **(repo)** | 6px | Label → field → hint stack (TextInput), Readout stack, legend → chips, badge internal gap, error under a field |
| `--space-xs` | 8px | Chip rows, Band eyebrow → title, Readout figure → unit |
| `--space-sm` | 12px | Input vertical padding, input → unit gap, table cell padding |
| `--space-md` | 16px | Input horizontal padding, notice padding, readout gutters, mood chip horizontal padding |
| `--space-lg` | 18px | Ghost button vertical padding, notice horizontal padding |
| `--space-xl` | 24px | Ghost button horizontal padding, nav vertical padding, gaps inside a band |
| `--space-xxl` | 32px | Band and nav horizontal padding, footer padding |
| `--space-huge` | 48px | Band vertical padding |

### Component padding tokens (repo)

| Token | Value | Use |
|---|---|---|
| `--pad-badge` | `1px 10px` | ReviewLabel and ProvenanceBadge |
| `--pad-notice` | `var(--space-md) var(--space-lg)` (16px 18px) | Notice |

Other fixed component dimensions (button icon gap 10px, nav item gap 28px, wordmark → nav gap 40px, table header padding 10px, highlighted first-cell padding 10px) are component-local constants listed in each contract in section 4; they are not reused and get no token.

### Page structure
- Pages are **stacked full-width bands**. Each band has a centred reading column of `--container-max: 1200px` with **48px 32px** padding and a 1px `border-default` hairline as its bottom seam.
- Alternate `surface-page` (`#000`) and `surface-band` (`#0A0A0A`) to separate content bands.
- Groups of readouts are laid out in a grid divided by 1px hairlines, **not** card tiles.
- Every hairline rule and resting border is `--border-hairline: 1px`.
- Breakpoints (from the spec): wide ≥ 1500, desktop 1280–1499, laptop 961–1279, tablet 768–960, mobile 600–767, small < 600px. The nav collapses to a menu below 768px (only once there are nav items; the first pass has none).
- Below 600px, band and nav horizontal padding drops to `--space-md` (16px) so the column keeps a usable width. The archive does not specify this; it is a repo resolution.
- Touch targets: inputs and mood chips ≥ 44px tall; ghost pill buttons ≈ 50px.
- Z-index: only the overlay NavBar is raised (`z-index: 10`). Nothing else stacks.

### Radii

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 4px | Inputs, chips, review labels, provenance badges, notices |
| `--radius-sm` | 8px | Media / photo frames |
| `--radius-md` | 16px | Larger surface chrome |
| `--radius-pill` | 32px | Ghost pill buttons (signature shape) |
| `--radius-full` | 9999px | Circular controls (e.g. play button overlays) |

### Elevation: flat
- Level 0 is the only UI level: **no drop shadows (including inset shadows), blurs, glows, transparency effects, or gradient scrims or overlays**, including over imagery.
- Level 1 is photographic only: a full-bleed photograph, **graded** (darkened at the image or with a CSS `filter`) so type lands cleanly. Never a scrim or gradient layer.
- Separation is always a hairline, a 2px `border-strong` rule (the just-saved row), or a `#0A0A0A` band. If a card is unavoidable: `#0A0A0A` fill, 1px `#3A3A3F` hairline, 4px radius, no shadow.
- State opacity is allowed and is not a "transparency effect": `--opacity-disabled: 0.4` **(repo)** for disabled controls and fieldsets, `--opacity-inactive: 0.72` **(repo)** for non-active nav items. Never used for overlays.

### Charts (repo, M5)
- Recharts, drawn in black and white only: line `--text-primary`, grid `--border-default`, axis text `--text-tertiary`, "your usual" band and event periods `--chart-band` (#1C1C21, decorative fill, no transparency).
- Points: self-reported = filled dot; simulated = hollow dot; worth reviewing = ring around the dot; selected = square. Missing days are gaps (`connectNulls={false}`), never 0.
- Reference lines: solid for the primary limit, dashed for guidance and higher levels; labelled with value and source.
- Chart pages are lazy-loaded so sign-in and check-in do not download the chart library.

### Motion
`--duration-fast: 150ms`, `--duration-base: 250ms`, `--ease-standard: cubic-bezier(0.2, 0, 0, 1)`. Colour and background transitions only (button hover uses `background` and `color` over `duration-fast`); no bounce, parallax or press-shrink. Honour `prefers-reduced-motion: reduce` by removing the transitions.

---

## 4. Component inventory and contracts

Fifteen exports. The archive's versions are React components with inline styles over CSS variables; reimplement them as TypeScript components in `apps/web/src/` rather than importing the archive bundle. Props below are the archive's type contracts (`components/index.d.ts`); dimensions come from the component sources. Where the repo changes a contract it is marked **(repo)**.

General rules for every component:
- Interactive elements show the focus ring from section 1.
- Actions that do not navigate (Retry, Sign out, Clear) are `<button type="button">` styled as TextLink, not `<a href="#">`.
- Raw hex is not allowed in components (the archive NavBar uses `#fff`; use `--text-primary`).

### Core

**Button**: the ghost pill.
- Props: `variant?: 'ghost' | 'ghost-light' | 'filled-cool'` (default `ghost`), `size?: 'md' | 'sm'` (md 18px 24px; sm 12px 18px for dense rows), `arrow?` (trailing `arrow-right` icon at 14px), `fullWidth?`, `disabled?`, `type?` (default `button`), `onClick?`, `children` (rendered uppercase).
- Layout: `inline-flex`, centred, 10px gap between label and arrow, `radius-pill`, `button-cap` type.
- `ghost`: transparent, 1px `border-strong`, `text-primary` text. Hover inverts (white fill, ink text) over `duration-fast`. For dark surfaces; the default.
- `ghost-light`: transparent, 1px ink border, ink text; hover inverts to ink fill, white text. For light surfaces.
- `filled-cool`: `#F0F0FA` fill and border, ink text; hover goes to `canvas-light` (white). **Light surfaces only.**
- Disabled: `opacity-disabled`, `cursor: not-allowed`, no hover change.
- **Focus (repo):** focus ring on `:focus-visible`; ring colour is ink for `ghost-light` and `filled-cool`.
- One primary CTA per band; never two CTAs side by side on a band.

**TextLink**: underlined inline link, `text-underline-offset: 3px`, 1px thickness. `--link-on-dark` on dark; `onLight` switches to ink. Hover on dark goes to `on-primary-mute`. Props: `href`, `onLight`, `onClick`, `children`. Focus ring on `:focus-visible`. **LinkButton** is the same look on a real `<button>` for actions that do not navigate (Retry, Sign out); `disabled` (repo) keeps it in place for an in-flight action at `--opacity-disabled`, no underline.

**Icon** (**decided: inline SVG, no CDN**): restricted to **`arrow-right`, `chevron-right`, `menu`, `x`** (CTA arrow, nav chevron, menu / close).
- Props: `name: 'arrow-right' | 'chevron-right' | 'menu' | 'x'` **(repo: narrowed from `string`)**, `size` (default 16), `label` (omit for decorative → `aria-hidden="true"`; with a label → `role="img"` and `aria-label`).
- Implementation: the four SVGs are inlined in the component source. No runtime fetch, no CSS mask from a URL, no new dependency. Geometry follows Lucide (`lucide-static@0.460.0`, the version the archive referenced): `viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, `width` / `height` = `size`, `flex: none`.

| Name | Children |
|---|---|
| `arrow-right` | `<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>` |
| `chevron-right` | `<path d="m9 18 6-6-6-6"/>` |
| `menu` | `<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>` |
| `x` | `<path d="M18 6 6 18"/><path d="m6 6 12 12"/>` |

- Licence: Lucide is ISC-licensed. Keep a one-line attribution comment ("Icon paths from Lucide, ISC licence") in the icon module.
- Check the four paths against the Lucide site once when implementing; the table is transcribed, not copied from a file.

### Forms

**TextInput**: labelled field with unit, hint and inline error.
- Props: `id`, `label` (rendered `micro-cap`, `text-secondary`; ink on light), `unit` (e.g. `hours`, `bpm`), `hint`, `error`, `tone?: 'dark' | 'light'` (default `dark`), `width` (default 100%; ~128px for numeric telemetry), `type` (default `text`), `inputMode: 'text' | 'decimal' | 'numeric' | 'email'`, `value`, `placeholder`, `disabled`, `step` / `min` / `max`, `autoComplete`, `onChange`. Sets `aria-invalid` when `error` is present.
- Stack: column with `--space-stack` gaps (label → field row → hint or error). Field row: input then unit, 12px gap; unit is `micro-cap` in `text-secondary` (`ink-mute` on light).
- Dark tone: `surface-page` (black) fill (**repo resolution:** the archive's notes say "transparent", its code says black; use black so the field reads the same on `#0A0A0A` bands), 1px `border-default`, `text-primary` text in `body-md`, tabular nums, min-height 44px, padding 12px 16px, `radius-xs`.
- Focus → 1px `border-strong` plus the focus ring.
- Error → **2px** `border-strong` (reduce padding by 1px to 11px 15px so the text does not shift) + message in bold `caption` led by an em dash (`— Enter …`), `role="alert"`, replacing the hint. **No red.**
- Hint: `caption` in `text-tertiary` (`ink-mute` on light).
- Light tone: white field, `hairline-on-light`, ink text; focus / error raise to ink.
- Disabled: `opacity-disabled`.

**MoodSelect** + **`MOOD_LABELS`**: five radio chips on the `pulsar-mood-1to5-v1` scale.
- `MOOD_LABELS = {1: 'Very low', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'Very good'}`. The single source is `apps/web/src/checkin/validation.ts`; the archive duplicates it inside `CheckinTable` too, which must not be copied.
- Props: `value` (`'1'`–`'5'` or `''`), `onChange(value)`, `disabled`, `error`, `legend` (default `Mood`). **(repo)** add `name` (default `mood`) so two selects on a page do not share a radio group.
- Structure: `fieldset` (no border or padding) with a `legend` in `micro-cap` `text-secondary`; chips in a wrapping row with 8px gap, `--space-stack` below the legend.
- Chip: `label` wrapping a visually hidden radio, min-height 44px, padding 0 16px, `radius-xs`, 1px `border-default`, `caption` size with 0.32px tracking; bold tabular number + label, 8px apart. Selected: inverted (white fill and border, ink text).
- `Clear`: link-styled `<button>` in `caption`, `text-secondary`, underlined, padding 0 8px; shown only once a value is set.
- Error text: bold `caption` with the em-dash lead, `role="alert"`. Disabled: whole fieldset at `opacity-disabled`.
- **Focus (repo):** ring on the chip via `:has(input:focus-visible)`. Arrow keys move between chips (native radio behaviour); do not replace the radios with buttons.

### Data

**Readout**: large tabular telemetry figure.
- Props: `label` (required, micro-cap `text-secondary`), `value` (required; `null` → em dash `—` in `text-tertiary`, unit hidden), `unit` (micro-cap `text-secondary`, 8px after the figure, baseline-aligned), `baseline` (renders `Your usual <baseline> <unit>` in `caption` `text-tertiary`, tabular), `note` (joined to the baseline with ` · `), `size?: 'xl' | 'lg' | 'md'` (80 / 48 / 32px; default `lg`).
- Figure: bold, line height 0.95, tracking per section 2. Stack gap `--space-stack`; `min-width: 0` so it can shrink in a grid.
- Lay several out in a hairline-divided grid; never in shadowed cards.

**ReviewLabel**: visual for the `/analyze` `label`. Prop: `label` (default `within_baseline`); an unknown value renders as its raw text.

| `label` | Text | Treatment |
|---|---|---|
| `within_baseline` | Within baseline | Solid 1px white outline, white text |
| `worth_reviewing` | Worth reviewing | Inverted white fill and border, ink text, bold |
| `insufficient_data` | Collecting baseline | Dashed 1px `#3A3A3F` outline, `text-secondary` |

Micro-cap, `radius-xs`, `--pad-badge`, `inline-flex`, `white-space: nowrap`. Out of scope for the first pass (section 6).

**ProvenanceBadge**: who or what produced a reading.
- Props: `source?: 'self_report' | 'wearable' | 'synthetic'` (default `self_report`), `isSimulated?` (forces the simulated treatment).
- `isSimulated || source === 'synthetic'` → **`Simulated · synthetic`**, dashed 1px `border-default` outline, `text-secondary` text.
- `self_report` → **`Self-reported`**, `wearable` → **`Wearable`**: solid 1px `text-secondary` outline, `text-primary` text.
- Micro-cap, `radius-xs`, `--pad-badge`, `white-space: nowrap`.

**Value**: inline number + unit. Props: `value` (required), `unit`, `size` (optional font size). `null` / `undefined` / `''` → italic **`missing`** in `text-tertiary`, **never 0**. Otherwise tabular nums, unit in `text-tertiary` with a 0.3em left margin.

**CheckinTable**: recent check-ins history.
- Props: `rows: CheckinRow[]` (`id, recorded_at, sleep_duration_hours, resting_heart_rate, mood_rating, source, is_simulated`; numbers nullable), `highlightId` (just-saved row), `loading` (`aria-busy` + "Refreshing…" caption in `text-tertiary`, 8px above), `emptyText` (default `No check-ins yet.`, `body-sm` `text-secondary`, shown only when not loading and there are no rows).
- Columns: Recorded · Sleep · Resting HR · Mood · Source, plus an optional **Review** column (repo) when a `review(row)` render prop is passed: the stored `ReviewLabel`, or a pending badge (`Review pending`) followed by a Retry `LinkButton`, or a "View in trends" `TextLink`. The cell does not wrap. Recorded uses `formatUtc` from `lib/format.ts` (the archive re-implements it inside the table; do not copy that) and does not wrap.
- Headers: micro-cap `text-secondary`, weight 400, left-aligned, padding 10px 12px 10px 0, 1px hairline bottom.
- Cells: `body-sm`, padding 12px 12px 12px 0, vertically centred, 1px hairline bottom. Whole table tabular nums, `border-collapse: collapse`, min-width 576px inside a horizontal scroller (`overflow-x: auto`).
- Mood shows the number plus its label in `text-tertiary`; null mood → `Value` missing.
- **Highlighted row (decided):** `surface-band` (`#0A0A0A`) fill and a **2px solid `border-strong` left border on the row's first cell**, with that cell's left padding 10px. No `box-shadow` (the archive's `inset 2px 0 0` shadow is replaced).

### Feedback

**Notice**: inline status or alert block.
- Props: `tone?: 'neutral' | 'success' | 'alert'` (default `neutral`), `title` (`button-cap`, line height 1.4), `children` (`body-sm`, `text-secondary`; ink on alert), `action` (e.g. a Retry link-styled button, placed at the trailing edge).
- `neutral`: `#0A0A0A` fill, hairline border, `role="status"`. `success`: `#0A0A0A` fill, **white** 1px border, `role="status"`. `alert`: **inverted** white block, ink text and white border, `role="alert"`; set `--focus-ring-color: var(--ink)` inside it.
- `radius-xs`, `--pad-notice`, flex row with 16px gap (content and action, top-aligned, space-between); title to body gap `--space-xxs`.
- No hue, no exclamation marks.

### Navigation

**NavBar**: top bar.
- Props: `items: {id?, label, href?}[]`, `active` (id or label; underlined, others at `opacity-inactive`), `onNavigate(id)`, `right` (e.g. user email + Sign out), `overlay` (transparent, absolutely positioned over a photo band; otherwise `surface-page` with a hairline bottom), `brand` (default `PULSAR`).
- Layout: `<header>`, flex space-between, 24px gap, padding 24px 32px. Left group: wordmark, then 40px, then `<nav>` with items 28px apart. Right slot: `caption` size, 16px gap.
- Wordmark: **17px** / 600 / `0.24em` mono, `--text-primary`, with the trailing-tracking offset (section 2).
- Items: `button-cap`, line height 1, 6px bottom padding, 1px bottom border (`border-strong` when active, transparent otherwise). Focus ring on `:focus-visible`.
- In the first pass there are no items; NavBar carries the wordmark and the right slot only.

**Footer**:
- Props: optional `columns: {title, links}[]` and `legal`, which defaults to the required disclaimer (section 5).
- Black, 1px hairline top border, `caption` text.
- Columns (if any): auto-fit grid `minmax(140px, 1fr)`, 24px gap, 32px below; titles micro-cap `text-tertiary`, links micro-cap `text-primary` without underline. None in the first pass.
- Bottom row: legal text left in `text-secondary`, `PULSAR · UTC MISSION CLOCK` right (tabular), wrapping with 16px gap.
- **Padding (repo resolution):** the archive uses 32px 24px with no max width, so the legal line does not align with band content. Put the footer content in the same 1200px column with 32px 32px padding (16px horizontal below 600px).

### Layout

**Band**: the section primitive; compose every page from stacked bands.
- Props: `eyebrow` (micro-cap `text-secondary`, tabular, e.g. `CREW-C · Mission day 47`), `title` (uppercase display), `size?: 'xxl' | 'xl' | 'lg' | 'md'` (80 / 60 / 48 / 28px; default `lg`), `tone?: 'night' | 'soft' | 'none'` (default `night`), `image` (full-bleed graded photo, **no scrim**), `minHeight`, `align?: 'start' | 'center' | 'end'` (vertical placement in a tall band), `children`, `action` (one CTA).
- **(repo)** `headingLevel?: 1 | 2 | 3` (default 2). The archive always renders `h2`; the page's first band uses `1` so every screen keeps one `h1` once the header's `<h1>Pulsar</h1>` becomes the NavBar wordmark.
- `<section>`, 1200px column, 48px 32px padding, 24px gap between header, children and action; eyebrow to title 8px; hairline bottom seam.

### Mapping to `apps/web/src/`

| Design system piece | Current code | Notes for the styling pass |
|---|---|---|
| Tokens, body reset, `.p-*` utilities, focus ring | `index.css` (only `@import "tailwindcss"`) | Add the variables (including the **(repo)** tokens), the reset (`html, body` on `surface-page`, `box-sizing: border-box`, default link style) and the `:focus-visible` rule here. Tailwind 4 can expose them via `@theme` so utility classes use the tokens |
| Page shell: NavBar + bands + Footer | `App.tsx` (`Shell`, header, footer text) | Header becomes NavBar (wordmark + email + Sign out as a link-styled button); footer text becomes Footer with the same disclaimer; the page title moves to the first Band (`headingLevel={1}`) |
| Config error | `App.tsx` ("Supabase is not configured. …") | Notice `alert` |
| Session loading | `App.tsx` ("Loading…") | `caption` `text-tertiary` inside a Band |
| SignIn screen | `components/SignIn.tsx` | Band (title `Sign in`, subtitle as body text) instead of the white card; TextInput ×2 (email, password, keep `autoComplete`); Button `Sign in` (`fullWidth`, `type="submit"`); error as inline bold `caption` with `role="alert"` |
| Daily check-in band | `pages/CheckinPage.tsx` → `LinkedCheckin` | Band (eyebrow = display name · profile code · mission label, title `Daily check-in`); saved / already-today states become Notice (`success` / `neutral`); `TodaySummary` can use Readout or Value |
| Profile states (loading / error / unlinked) | `pages/CheckinPage.tsx` → `CheckinPage` | Notice `neutral` / `alert` with a Retry link-styled button |
| Form fields | `components/CheckinForm.tsx` (`Field`, mood radios, submit) | `Field` → TextInput (units `hours`, `bpm`); mood radios → MoodSelect; submit → Button `Save check-in`; `errors.form` / `submitError` → inline error / Notice `alert` |
| History table | `components/CheckinHistory.tsx` | Table → CheckinTable; keep exported `ProvenanceBadge` and `Value`, restyled (currently amber / emerald / slate); error + Retry → Notice `alert` |
| Mood labels | `checkin/validation.ts` → `MOOD_LABELS`, `MOOD_SCALE` | Already identical to the archive's `MOOD_LABELS`; keep this as the single source |
| Timestamps | `lib/format.ts` → `formatUtc` | Already produces `YYYY-MM-DD HH:MM UTC`, the format the system uses; the only formatter |
| ReviewLabel, Readout (analysis view) | none yet | `/analyze` has no web client yet; out of scope for the first pass |
| Icon | none | Inline SVG component (above); needed only for a CTA arrow or a future mobile menu |

---

## 5. Content, data and domain rules

These restate `AGENTS.md` ground rules in the system's terms; AGENTS.md wins if they ever differ.

- **Voice:** calm, factual, second person ("your usual", "your own history"). Never alarmist, never medical. **No exclamation marks, no emoji.**
  - Do: "Resting heart rate was 78 bpm, above your usual 63.5 bpm."
  - Don't: "Elevated HR detected — possible cardiac stress!"
- **Review vocabulary:** "differs from your usual pattern and is worth reviewing", "within baseline", "collecting baseline". Never "risk", "condition", "disease", "predicts", "abnormal". Where an analysis is shown, keep the disclaimer from `/analyze`: "This compares you only with your own history; it is not validated on astronaut medical data and is not a diagnosis."
- **Numbers carry units and baselines.** No health thresholds or "normal range" labels; input bounds (0–24 h, 20–250 bpm, 1–5) are what the field accepts, not health limits.
- **Missing is never zero.** Render `null` as italic *missing* in text and tables, and `—` in large readouts. Form copy: "Leave a field blank if you don't have it today; it is saved as missing, not as zero."
- **Time is UTC**, always `YYYY-MM-DD HH:MM UTC` (e.g. `2026-10-16 07:12 UTC`), produced by `lib/format.ts` `formatUtc`.
- **Provenance is always visible** on every reading: `Self-reported` · `Wearable` · `Simulated · synthetic`. Mission-context readings additionally show source, unit, timestamp and freshness (`is_stale`), per AGENTS.md rule 5.
- **Errors state the fix**, sentence case, led by an em dash in the UI: "Enter a whole number of bpm between 20 and 250.", "Enter hours between 0 and 24.", "Pick a mood from 1 to 5.", "Fill in at least one indicator. Any you skip are saved as missing." Supabase sign-in errors are shown as returned. The em dash is added by the component, not stored in the message.
- **Progress states (exact):** "Loading…", "Loading your crew profile…", "Loading it…", "Saving…", "Signing in…", "Refreshing…". Always the single `…` character.
- **Fixed messages already in code:** "You’ve already checked in today (UTC)" (`data/errors.ts` `ALREADY_CHECKED_IN_TODAY`), "Check-in saved at … as self-reported.", "It will appear in the history below.", "No check-ins yet.", "Use the demo account for your fictional crew profile.", "Supabase is not configured. …". The styling pass does not change copy.
- **Casing:** display, eyebrows, nav, buttons, badges, table headers: uppercase via CSS. Body, hints, errors, notices: sentence case. Labels are short nouns ("Sleep last night", "Resting heart rate (morning)").
- **Required footer on every screen**, verbatim: **"Decision-support prototype, not a diagnostic tool. All crew profiles are fictional."**

---

## 6. Do's, don'ts and scope guardrails

### Do
- Use role tokens (`--surface-page`, `--text-secondary`, `--border-strong` …), never raw hex in components.
- Uppercase, bold, positively tracked display headings; tabular numerals on all telemetry.
- One ghost pill CTA per band; hover inverts.
- Separate with 1px hairlines and `#0A0A0A` bands.
- Carry severity with fill weight and copy: inverted = worth reviewing / alert, solid outline = nominal, dashed = pending / simulated.
- Show the focus ring on every interactive control (`:focus-visible`, outline, 2px, 2px offset); inputs also raise their border.
- Keep one `h1` per screen (the first Band) and use real `button`, `fieldset`, `legend`, `label` and `table` elements.

### Don't
- **No brand accent colours.** No red, amber, green, blue, or any hue for status, errors, links or buttons. `#0000EE` is never used.
- **No sentence- or title-case display headlines.**
- **No drop shadows (inset included), blurs, glows, or gradient scrims or overlays**, on UI or over imagery. Grade photos instead. Focus rings use `outline`, not `box-shadow`.
- No filled buttons on dark bands (`filled-cool` is light-surface only); no two CTAs side by side.
- No serif, humanist or webfont families; no mono outside the wordmark.
- No illustrations, patterns, textures or decorative icons; icons limited to the four inline SVGs.
- No runtime asset fetches from CDNs (icons, fonts, images).
- No `outline: none` without the focus ring replacing it.
- No medical language, health thresholds, or "normal range" labels.

### Scope guardrails for the first styling / primitives pass
- **In scope:** tokens + reset + focus rule in `index.css`; restyle the existing M3 screens (sign-in, check-in form, history, notices, header, footer) with the primitives above. Behaviour, copy and data flow stay as they are.
- **Out of scope until M5 (now built on `ui/m5-core-screens`):** Mission Overview, Health Trends and charts, the Flag Details panel, the analysis / ReviewLabel screen, and the **mission-context panel with environment status labels** (`ppco2_above_1h_limit`, `ppco2_above_7d_guidance`, `solar_storm_S1` to `solar_storm_S5`). Those labels are shown only on the mission-context panel, never on a crew health flag (AGENTS.md rule 6, `synthetic-data.md` §8). The archive's `AnalysisScreen` and `NotBuiltScreen` are not built.
- No full-bleed photography in the first pass: bands default to solid black, NavBar is not `overlay`. The archive's one photo (NASA ISS047e001114, public domain) is not copied into the repo; adding imagery is a separate decision.
- Do not copy the archive's files, `components/bundle.js` or the UI kit (`ui_kits/web`, which also fakes sign-in with localStorage) into the repo.

---

## 7. Decisions and remaining gaps

### Decided (2026-12-02)

| Issue | In the archive | Decision |
|---|---|---|
| "No mono" vs the wordmark | README and spec say no mono; the adopted wordmark is system mono | Mono is allowed **only** for the PULSAR wordmark |
| Wordmark size in the nav | NavBar code uses 17px; the spec and `tokens.css` comment say 13px | **17px** / 600 / `0.24em` (`--wordmark-size-nav`); the 13px spec value is superseded |
| Icon loads from a CDN | `Icon` masks SVGs from `unpkg.com/lucide-static@0.460.0` at runtime | **Inline** the four SVGs (`arrow-right`, `chevron-right`, `menu`, `x`) in the component; no CDN, no new dependency |
| Highlighted table row uses `box-shadow` | `inset 2px 0 0 white` on the just-saved row | **2px solid `border-strong` left border** on the row's first cell, `#0A0A0A` fill; no shadow |
| Untokenised sizes | 14px body in table cells and notices; Readout `md` 32px; Band `md` 28px; badge padding 1px 10px; notice padding 16px 18px | Tokens `body-sm` (14px), `display-md` (32px), `display-sm` (28px), `--pad-badge`, `--pad-notice` (section 2, 3) |
| Keyboard focus | Hover and disabled only; inputs set `outline: none` | `:focus-visible` outline ring on every interactive control (section 1) |

### Also resolved in this file

| Issue | In the archive | Resolution |
|---|---|---|
| 6px stack gap | Used in five components, not a token | `--space-stack: 6px` |
| State opacity vs "no transparency effects" | Disabled 0.4 and inactive nav 0.72 are hard-coded | Allowed as state, tokenised as `--opacity-disabled` / `--opacity-inactive`; never for overlays |
| TextInput dark fill | Notes say transparent, code says black | Black (`surface-page`) |
| Unit colour | `text-secondary` next to inputs and readouts, `text-tertiary` in `Value` | Kept as two documented contexts (section 2) |
| Footer alignment | 32px 24px padding, no max width | Same 1200px column and 32px horizontal padding as bands |
| Heading level | Band always renders `h2`; the header `h1` disappears with the wordmark | Band `headingLevel` prop; first band is `h1` |
| Duplicated helpers | `CheckinTable` re-implements `formatUtc` and the mood labels | Use `lib/format.ts` and `checkin/validation.ts` |
| Hard-coded radio group | MoodSelect always uses `name="mood"` | `name` prop, default `mood` |
| Raw hex | NavBar wordmark uses `#fff` | `--text-primary` |
| Link vs button | Archive suggests a Retry `TextLink` (`<a href="#">`) | Non-navigating actions are link-styled `<button>`s |
| Unprefixed type classes | `tokens.css` ships `.display-*` etc. without uppercase | Use `.p-*` only |
| Shop-site components | The spec includes a shop product card and light shop pages | Not applicable: Pulsar has no shop |

### Still open (not blocking the first pass)

| Issue | Note |
|---|---|
| Hairline contrast | Below 3:1 for controls. Values kept; focus ring, border raise and text carry meaning (section 1). Revisit only if an accessibility review asks |
| Narrow-screen padding | The 16px horizontal padding below 600px is a repo choice, not from the archive; confirm visually during the styling pass |
| Mobile menu | Spec collapses the nav below 768px; not needed until there are nav items (M5) |
| Icon paths | Transcribed from Lucide; verify once against the Lucide source when implementing |
