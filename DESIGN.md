---
name: poe2-ai-design-system
version: 1.0.0
product: LuminarchAI
brand: Path of Exile 2

colors:
  # Surfaces
  surface.base: "#0a0804"
  surface.raised: "#110d0a"
  surface.overlay: "#1a1410"
  surface.border: "#2a1f14"
  surface.border.subtle: "#1c1510"

  # Text
  text.primary: "#f1e4c2"
  text.secondary: "#9d9d9d"
  text.muted: "#8c8c8c"
  text.gold: "#c8a862"
  text.gold.bright: "#e8c87a"
  text.rust: "#837053"
  text.danger: "#c0392b"
  text.disabled: "#4a4540"

  # Accent — gold/amber
  accent.primary: "#c8a862"
  accent.primary.hover: "#e8c87a"
  accent.primary.active: "#a88842"
  accent.primary.muted: "#2a1f0a"

  # Accent — crimson (danger / corrupted)
  accent.danger: "#8b1a1a"
  accent.danger.hover: "#c0392b"
  accent.danger.muted: "#1a0808"

  # Accent — teal (connected / active)
  accent.success: "#1a5c56"
  accent.success.hover: "#0f766e"
  accent.success.muted: "#0a1a18"

  # Focus ring
  focus.ring: "#c8a862"
  focus.ring.offset: "#0a0804"

typography:
  font.family.primary: "FontinRegular, Verdana, Arial, Helvetica, sans-serif"
  font.family.mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
  font.size.xs: "11px"
  font.size.sm: "13.33px"
  font.size.md: "16px"
  font.size.lg: "20px"
  font.size.xl: "24px"
  font.size.2xl: "32px"
  font.size.3xl: "40px"
  font.size.4xl: "56px"
  font.size.5xl: "72px"
  font.weight.regular: "400"
  font.weight.medium: "500"
  font.weight.semibold: "600"
  font.weight.bold: "700"
  font.lineHeight.tight: "1.15"
  font.lineHeight.base: "1.5"
  font.lineHeight.relaxed: "1.75"
  font.tracking.wide: "0.08em"
  font.tracking.wider: "0.14em"
  font.tracking.widest: "0.18em"

spacing:
  space.1: "4px"
  space.2: "8px"
  space.3: "12px"
  space.4: "16px"
  space.5: "20px"
  space.6: "24px"
  space.7: "28px"
  space.8: "32px"
  space.10: "40px"
  space.12: "48px"
  space.16: "64px"
  space.20: "80px"
  space.24: "96px"

rounded:
  radius.none: "0px"
  radius.xs: "2px"
  radius.sm: "4px"
  radius.md: "6px"
  radius.lg: "8px"
  radius.xl: "12px"
  radius.pill: "9999px"

elevation:
  shadow.sm: "0 1px 3px rgba(0,0,0,0.6)"
  shadow.md: "0 4px 12px rgba(0,0,0,0.7), 0 0 0 1px rgba(200,168,98,0.06)"
  shadow.lg: "0 8px 32px rgba(0,0,0,0.8), 0 0 0 1px rgba(200,168,98,0.08)"
  shadow.gold: "0 0 24px rgba(200,168,98,0.15)"
  shadow.inner: "inset 0 1px 4px rgba(0,0,0,0.6)"

motion:
  duration.fast: "120ms"
  duration.base: "200ms"
  duration.slow: "350ms"
  easing.standard: "cubic-bezier(0.4, 0, 0.2, 1)"
  easing.enter: "cubic-bezier(0, 0, 0.2, 1)"
  easing.exit: "cubic-bezier(0.4, 0, 1, 1)"

components:
  button.primary:
    background: "{accent.primary}"
    color: "{surface.base}"
    hover.background: "{accent.primary.hover}"
    active.background: "{accent.primary.active}"
    disabled.background: "{accent.primary.muted}"
    disabled.color: "{text.disabled}"
    font.weight: "{font.weight.bold}"
    font.tracking: "{font.tracking.wider}"
    padding: "{space.3} {space.5}"
    radius: "{radius.sm}"

  button.ghost:
    background: "transparent"
    border: "1px solid {surface.border}"
    color: "{text.primary}"
    hover.border: "1px solid {accent.primary}"
    hover.color: "{text.gold}"
    disabled.opacity: "0.35"

  button.danger:
    background: "{accent.danger}"
    color: "{text.primary}"
    hover.background: "{accent.danger.hover}"

  input:
    background: "{surface.raised}"
    border: "1px solid {surface.border}"
    color: "{text.primary}"
    placeholder.color: "{text.muted}"
    focus.border: "1px solid {accent.primary}"
    focus.shadow: "0 0 0 2px rgba(200,168,98,0.2)"
    radius: "{radius.sm}"
    padding: "{space.3} {space.4}"

  card:
    background: "{surface.raised}"
    border: "1px solid {surface.border}"
    radius: "{radius.md}"
    padding: "{space.6}"
    shadow: "{shadow.md}"

  badge:
    radius: "{radius.xs}"
    font.size: "{font.size.xs}"
    font.tracking: "{font.tracking.widest}"
    font.weight: "{font.weight.semibold}"
    padding: "2px {space.2}"
---

# LuminarchAI — Design System

## Overview

LuminarchAI bridges Path of Exile 2 accounts to GPT Actions. Interface must feel native to the PoE2 universe — dark gothic atmosphere, gold accent hierarchy, FontinRegular typography — while meeting WCAG 2.2 AA contrast and keyboard-first interaction standards.

---

## Colors

### Surface Hierarchy

Dark depth layering creates visual hierarchy without borders alone:

| Token | Hex | Use |
|---|---|---|
| `surface.base` | `#0a0804` | Page background, fullscreen backgrounds |
| `surface.raised` | `#110d0a` | Cards, panels, sidebars |
| `surface.overlay` | `#1a1410` | Modals, dropdowns, tooltips |
| `surface.border` | `#2a1f14` | Default borders |
| `surface.border.subtle` | `#1c1510` | Dividers, low-emphasis separation |

Never place `surface.raised` directly on `surface.overlay` — always maintain one step of depth separation.

### Text

| Token | Hex | Use |
|---|---|---|
| `text.primary` | `#f1e4c2` | Headlines, labels, all primary content |
| `text.gold` | `#c8a862` | Eyebrow labels, accents, active states |
| `text.gold.bright` | `#e8c87a` | Hover state text on gold, hero callouts |
| `text.secondary` | `#9d9d9d` | Body copy, descriptions |
| `text.muted` | `#8c8c8c` | Placeholders, helper text, timestamps |
| `text.rust` | `#837053` | Tertiary labels, subtle separators |
| `text.danger` | `#c0392b` | Error messages, destructive warnings |
| `text.disabled` | `#4a4540` | Disabled controls — never interactive content |

Minimum contrast: `text.primary` on `surface.base` = 10.2:1. `text.secondary` on `surface.raised` must maintain ≥ 4.5:1.

### Accent

Gold (`#c8a862`) is the single primary accent — used for CTAs, active state indicators, focus rings, and interactive affordances. Crimson is exclusively danger/destructive. Teal is exclusively success/connected state.

**Never mix accent colors on a single interactive element.**

---

## Typography

### Font Stack

```css
font-family: FontinRegular, Verdana, Arial, Helvetica, sans-serif;
```

FontinRegular is GGG's gothic serif — it carries the PoE brand weight. When unavailable (fallback chain), Verdana preserves readability at small sizes.

### Scale

| Token | Size | Use |
|---|---|---|
| `font.size.xs` | 11px | Badges, footnotes, legal copy |
| `font.size.sm` | 13.33px | Body small, table cells, metadata |
| `font.size.md` | 16px | Body default, form labels |
| `font.size.lg` | 20px | Section headers, card titles |
| `font.size.xl` | 24px | Page subtitles |
| `font.size.2xl` | 32px | Dashboard headings |
| `font.size.3xl` | 40px | Section hero text |
| `font.size.4xl` | 56px | Landing page H1 |
| `font.size.5xl` | 72px | Max display — hero only, never body |

### Tracking

Uppercase labels must use `tracking.widest` (0.18em). Navigation items use `tracking.wider` (0.14em). Body text: no forced tracking.

### Eyebrow Pattern

Eyebrow text above headings = `font.size.sm` + `font.weight.medium` + `tracking.widest` + `text.gold` + `uppercase`. This is the primary brand pattern — used consistently on homepage, dashboard, and feature sections.

```
SECURE OAUTH BRIDGE          ← eyebrow (gold, xs/sm, tracking.widest)
LuminarchAI           ← H1 (text.primary, 4xl–5xl, tight)
Connect your account...      ← body (text.secondary, md, relaxed)
```

---

## Layout

### Container

```
max-width: 1152px  (max-w-6xl)
padding-x: 24px    (px-6)
```

Dashboard max-width: 1024px (max-w-5xl).

### Grid

- **Hero**: `grid-cols-[1.1fr_0.9fr]` at md — content left, feature cards right.
- **Feature cards**: single column on mobile, up to 3 columns on desktop.
- **Dashboard**: single column; sections separated by `space.8` vertical gap.

### Spacing Rhythm

Sections separated by `space.16`–`space.20`. Within sections: `space.8`. Within components: `space.4`–`space.6`. Inline: `space.2`–`space.3`.

---

## Elevation & Depth

Depth communicates hierarchy. Three layers:

1. **Base** — page bg, no shadow.
2. **Raised** — cards, panels. `shadow.md` + 1px border `surface.border`.
3. **Overlay** — modals, dropdowns. `shadow.lg` + 1px border at higher opacity.

Gold ambient glow (`shadow.gold`) used sparingly — only on primary CTAs and active/highlighted card states. Never stack glows.

---

## Shapes

- Default interactive: `radius.sm` (4px) — buttons, inputs, badges.
- Cards and panels: `radius.md` (6px).
- Pills / tags: `radius.pill`.
- Never `radius.none` on interactive elements — always at least `radius.xs`.

PoE2 UI aesthetic favors sharp angles with minimal rounding. Avoid rounded-xl or rounded-2xl — too modern, breaks game feel.

---

## Components

### Button

**Primary (Gold)**
```
bg: accent.primary (#c8a862)
text: surface.base (#0a0804)
font: bold, tracking.wider, uppercase
padding: space.3 space.5
radius: radius.sm
hover: accent.primary.hover (#e8c87a)
active: accent.primary.active (#a88842)
focus-visible: 2px solid focus.ring, offset 3px
disabled: opacity 0.35, cursor not-allowed
```

**Ghost**
```
bg: transparent
border: 1px solid surface.border
text: text.primary
hover border: accent.primary
hover text: text.gold
```

**Danger**
```
bg: accent.danger (#8b1a1a)
text: text.primary
hover: accent.danger.hover (#c0392b)
```

All buttons must expose `:focus-visible` ring — never suppress outline entirely. Loading state: replace label with spinner, aria-busy="true", pointer-events none.

### Input / Form Field

```
bg: surface.raised
border: 1px solid surface.border
text: text.primary
placeholder: text.muted
focus: border accent.primary + box-shadow 0 0 0 2px rgba(200,168,98,0.2)
error: border accent.danger + error message below in text.danger
radius: radius.sm
padding: space.3 space.4
```

Labels sit above field, `text.primary`, `font.size.sm`, `font.weight.medium`. Required fields get `*` in `text.danger`, not "(required)".

### Card

```
bg: surface.raised (#110d0a)
border: 1px solid surface.border (#2a1f14)
radius: radius.md
padding: space.6
shadow: shadow.md
```

Hover state (interactive cards only): border transitions to `1px solid rgba(200,168,98,0.3)`, `shadow.gold` at 50% opacity. Transition: `200ms easing.standard`.

Card anatomy:
- **Icon** (optional): `text.gold`, h-5 w-5, mb-4.
- **Title**: `text.primary`, `font.size.lg`, `font.weight.semibold`.
- **Body**: `text.secondary`, `font.size.sm`, `lineHeight.relaxed`.
- **Action** (optional): ghost button or link, bottom-aligned.

### Badge / Tag

```
font: xs, semibold, tracking.widest, uppercase
radius: radius.xs
padding: 2px space.2
```

Variants:
- **Default**: `surface.border` bg, `text.muted` text.
- **Gold**: `accent.primary.muted` bg, `text.gold` text.
- **Danger**: `accent.danger.muted` bg, `text.danger` text.
- **Success**: `accent.success.muted` bg, `accent.success.hover` text.

### Navigation

```
Logo/wordmark: text.gold, font.size.sm, font.weight.semibold, tracking.widest, uppercase
Nav links: text.secondary → text.gold on hover, font.size.sm, tracking.wider
CTA button: ghost or primary, right-aligned
```

Nav sits flush top, no border. Background transparent over hero, `surface.raised/80` with backdrop-blur on scroll.

---

## Accessibility

### Requirements

- All text: WCAG 2.2 AA minimum (4.5:1 body, 3:1 large text ≥ 18px bold or ≥ 24px regular).
- `text.primary` (#f1e4c2) on `surface.base` (#0a0804): ~10.2:1 — passes AAA.
- `text.secondary` (#9d9d9d) on `surface.raised` (#110d0a): ~5.4:1 — passes AA.
- `text.gold` (#c8a862) on `surface.base` (#0a0804): ~6.1:1 — passes AA.

### Focus

Every interactive element must show `:focus-visible` ring:
```css
outline: 2px solid #c8a862;
outline-offset: 3px;
```
Never `outline: none` without a visible replacement. Tab order must follow visual reading order.

### Motion

Respect `prefers-reduced-motion`:
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

### ARIA

- Icon-only buttons: `aria-label` required.
- Loading states: `aria-busy="true"` on container.
- Error messages: `role="alert"` or linked via `aria-describedby`.
- Decorative icons: `aria-hidden="true"`.

---

## Content & Tone

**Voice**: confident, direct, no filler. PoE2 players are experienced — no hand-holding, no exclamation marks for routine actions.

| Context | Example |
|---|---|
| CTA | "Connect account" — not "Get started today!" |
| Error | "Authentication failed. Try again." — not "Oops! Something went wrong." |
| Empty state | "No characters found." — not "It looks like you haven't added any characters yet!" |
| Label | "OAuth token" — not "Your special access token" |

Eyebrow labels: all caps, concise, noun-only. "SECURE OAUTH BRIDGE" not "THIS IS A SECURE OAUTH BRIDGE FOR YOU".

---

## Anti-Patterns

| Prohibited | Reason |
|---|---|
| White or light backgrounds | Breaks game immersion and dark-theme contract |
| Rounded-xl / rounded-2xl on cards | Too modern — destroys gothic edge |
| Colored backgrounds on body text | Ruins legibility against dark surfaces |
| Multiple accent colors on one component | Accent system is strict — one role per color |
| Shadow glow stacking | Kills depth signal, looks cheap |
| Uppercase body text | Legibility — uppercase only for eyebrows and badges |
| Hiding focus indicators | Accessibility violation |
| Raw hex values in components | Always reference design tokens |
| Font sizes below 11px | Below `font.size.xs` — never |
| Gold text on light bg | Only valid on `surface.base` or `surface.raised` |

---

## Do's and Don'ts

**Do**
- Use FontinRegular for headings; fall back to Verdana.
- Layer surfaces: base → raised → overlay. Never skip.
- Use gold for exactly one affordance per screen (primary CTA or active nav item).
- Test every interactive element with keyboard only.
- Use `text.gold` eyebrow pattern above every major heading.
- Keep button labels short — 1–3 words max.

**Don't**
- Don't use amber-400 / amber-300 Tailwind defaults — map to design tokens.
- Don't create one-off spacing outside the scale.
- Don't place `text.muted` on `surface.border`-colored backgrounds.
- Don't animate decorative elements without `prefers-reduced-motion` guard.
- Don't use `stone-*` Tailwind classes directly — reference token equivalents.

---

## Tailwind Token Mapping

Map DESIGN.md tokens to Tailwind config:

```ts
// tailwind.config.ts
colors: {
  // surfaces
  "poe-base":    "#0a0804",
  "poe-raised":  "#110d0a",
  "poe-overlay": "#1a1410",
  "poe-border":  "#2a1f14",

  // text
  "poe-text":    "#f1e4c2",
  "poe-muted":   "#9d9d9d",
  "poe-rust":    "#837053",

  // accents
  "poe-gold":    "#c8a862",
  "poe-gold-bright": "#e8c87a",
  "poe-crimson": "#8b1a1a",
  "poe-teal":    "#0f766e",

  // legacy (migrate out)
  ink:    "#0a0804",  // → poe-base
  ember:  "#c8a862",  // → poe-gold
  steel:  "#9d9d9d",  // → poe-muted
}
```

---

## QA Checklist

- [ ] FontinRegular loads; fallback chain works if font fails.
- [ ] All buttons have `:focus-visible` gold ring (2px, offset 3px).
- [ ] No interactive element has `outline: none` without replacement.
- [ ] Tab order matches visual reading order on all pages.
- [ ] Contrast ratios verified: primary text ≥ 4.5:1, gold text ≥ 4.5:1.
- [ ] `prefers-reduced-motion` suppresses all transitions.
- [ ] No raw hex values in component JSX — token classes only.
- [ ] No `stone-*` / `amber-*` Tailwind defaults — replaced with `poe-*` tokens.
- [ ] Loading states: aria-busy, spinner, pointer-events disabled.
- [ ] Error states: aria-describedby linked, text.danger color, no icon-only error.
- [ ] Empty states present on all data-driven components.
- [ ] Icon-only buttons have aria-label.
- [ ] Decorative icons have aria-hidden="true".
- [ ] Mobile layout tested at 375px, 768px, 1024px, 1440px.
- [ ] Dark-on-dark border visible at all tested screen brightness levels.
