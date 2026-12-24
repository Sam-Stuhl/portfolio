---
version: alpha
name: samstuhl.com app pages
description: Black and white with a pill on every control, started from Uber's design system, for Sam's private phone pages on samstuhl.com (the in-store shopping plan first).
colors:
  canvas: "#ffffff"
  canvas-soft: "#f3f3f3"
  pressed: "#e2e2e2"
  ink: "#000000"
  body: "#5e5e5e"
  mute: "#afafaf"
  rule: "#e2e2e2"
  primary: "#000000"
  on-primary: "#ffffff"
  band: "#000000"
  on-band: "#ffffff"
  band-track: "#4b4b4b"
  negative: "#c4261d"
  on-negative: "#ffffff"
  focus: "#000000"
  photo-ground: "#ffffff"
  scrim: "rgba(0, 0, 0, 0.86)"
  on-scrim: "#ffffff"
  dark:
    canvas: "#000000"
    canvas-soft: "#161616"
    pressed: "#282828"
    ink: "#ffffff"
    body: "#afafaf"
    rule: "#282828"
    primary: "#ffffff"
    on-primary: "#000000"
    band: "#ffffff"
    on-band: "#000000"
    band-track: "#afafaf"
    negative: "#ff7a6e"
    focus: "#ffffff"
typography:
  display-xl:
    fontFamily: Hanken Grotesk, system-ui, sans-serif
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
  display-md:
    fontFamily: Hanken Grotesk, system-ui, sans-serif
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
  display-sm:
    fontFamily: Hanken Grotesk, system-ui, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
  body-md:
    fontFamily: Hanken Grotesk, system-ui, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
  body-md-strong:
    fontFamily: Hanken Grotesk, system-ui, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
  body-sm:
    fontFamily: Hanken Grotesk, system-ui, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  button-md:
    fontFamily: Hanken Grotesk, system-ui, sans-serif
    fontSize: 16px
    fontWeight: 500
    lineHeight: 20px
rounded:
  md: 8px
  xl: 16px
  pill: 999px
spacing:
  xxs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.pill}"
    padding: "{spacing.md} {spacing.lg}"
  button-subtle:
    backgroundColor: "{colors.canvas-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.button-md}"
    rounded: "{rounded.pill}"
    padding: "{spacing.md} {spacing.lg}"
  totals-band:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.display-xl}"
    rounded: "{rounded.xl}"
    padding: "{spacing.lg} {spacing.xl}"
  list-card:
    backgroundColor: "{colors.canvas-soft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
  meta-text:
    backgroundColor: "{colors.canvas-soft}"
    textColor: "{colors.body}"
    typography: "{typography.body-sm}"
  stock-out:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.negative}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
---

<!-- Frozen by the design-direction skill. Tokens are normative: every color and font in an app
     page comes from one. Lint: npx -y @google/design.md@0.5.0 lint DESIGN.md -->

## Overview

- **Source**: brand uber (awesome-design-md@990a5dc)
- **Anchor**: Uber's web design system (brand: consumer). Borrowed: the black and white duet, the pill on every control, flat surfaces with no shadow, the black band as the one depth cue.
- **Mode**: product
- **Scope**: the private app pages: `/shop/<key>` now; `/today/<key>` moves onto it the next time its look changes. The résumé at `/resume` is not covered: it mirrors the PDF (`docs/prototype-pdf-mirror.html`).
- **Why it fits**: Sam reads these on his phone, one-handed, in a store aisle or on the way out the door. Black on white survives bad lighting and a dimmed screen, and with no accent the store's product photos are the only color on the page, which is what he is matching against the shelf.
- **Signature element**: the sticky black totals band (white on black) over an otherwise white and grey page.
- **Changed from the source**: UberMove is proprietary, so Hanken Grotesk (Google Fonts, OFL) stands in. Uber allows no accent; this adds one functional red, only for "out of stock". Uber's illustrations, name and marks are not used. Dark mode inverts the duet (Uber has none on the web).
- **Ledger family**: none

## Colors

Ink on canvas for everything that reads. `body` grey for secondary text (6.4:1 on canvas). `mute` is for disabled and decorative strokes only, never text. `canvas-soft` groups a stop's items; `rule` splits rows inside it. `band` is the totals band and nothing else. `negative` is only for an item the store shows out of stock. `photo-ground` is white in both themes (product shots are on white); the photo zoom is a `scrim` with `on-scrim` text.

## Typography

Hanken Grotesk throughout: 700 for the title, aisles and the total; 400 to 600 for everything else. Sentence case, default tracking, tabular figures for prices and the total.

## Layout

One column, 680px max, 16px side gutters. Gaps inside a group are 8 to 12px; between stops 24px. Item rows: check, photo, name and meta, price.

## Elevation & Depth

Flat. No borders on cards and no shadows, except the active tab pill (`0 2px 8px rgba(0,0,0,.16)`) and the photo zoom. The black band is the only depth cue.

## Shapes

Pill (999px) on every control: tabs, chips, buttons, the check circle. 16px on cards and the band. 8px on photos and notes.

## Components

- **Totals band**: sticky, black, the total in display-xl, the in-cart count and a white progress bar on a grey track.
- **Tabs**: a grey pill track; the active tab is a white pill with the one shadow (dark: a `pressed` grey pill, no shadow).
- **Check**: a 28px circle with a 2px body-grey ring; checked is a filled ink circle with a canvas tick. The row's name strikes through in body grey.
- **Empty state**: one centered line in body grey ("This plan is gone or the link is wrong.").
- **Loading**: the same line, "Loading the plan…".
- **Error**: out of stock is negative text in a white note; a swap is ink text in a white note.
- **Focus**: 2px focus outline, offset 2px, on every control.
- **Motion**: none. A checklist in a store aisle has nothing that needs to move; the bar jumps to its new width.

## Do's and Don'ts

- Do: keep one black thing per screen (the band); controls are grey or white pills.
- Do: let product photos be the only color.
- Don't: add a second accent (green for done, amber for swaps). Done is ink; swaps are a white note.
- Don't: put borders or shadows on cards, or a colored left border on any note.
- Don't: letter-space or uppercase headings.

## Soft tells used on purpose

- One accent color only: the source's whole system is black and white; the red is functional, not brand.
- Pills everywhere: the source's documented signature, applied to controls only, never cards.
- Pure #000 and #fff (sloplint 7b): the black and white duet is the source's whole system and the point of the direction; product photos always sit on white because they are shot on white.
