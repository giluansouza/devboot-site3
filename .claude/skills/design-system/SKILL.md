---
name: design-system
description: Use after the tokens are approved and before the second screen is built — or whenever a request says "a screen like this", "padronizar a UI", "design system", or the screens look different from each other. Covers the first question every screen request must answer (one screen, or the pattern for all of them?), measuring the variants the code already has, the component sheet the owner approves — drawn by Stitch and Codex through screen-bakeoff — (frame, screen header, card, list and table, form, buttons, notices, states), where the components live in each stack, and migrating every listed screen before a new one starts. Comes before screen-bakeoff, which builds from it.
ours: "the owner stated on 09/12/2026 that the work went wrong by building one screen instead of standardising the whole frontend — 'não temos um design system para cores, botões, cards, tabelas, disposição do conteúdo na tela' — after One shipped a new home screen from a screen-bakeoff pick while every other screen kept the old look; the measurement below and every step are ours"
---

# Design system

## Why

Tokens fix the colours. They do not fix the pieces. Measured on 09/12/2026 in One's web, after its
tokens had been approved and consumed — 563 token classes, zero raw colours:

| Piece | In the code |
|---|---|
| button | 40 hand-written `<button>` in 16 files, next to the kit's buttons in the older screens |
| card | 14 different class strings doing the job of "card" |
| corner | 6 radii, `rounded-sm` to `rounded-2xl` |
| type | sizes outside the approved scale, `text-[0.6875rem]` among them |
| notice | one component, filed under `components/home/` — the home's, not shared |

The cause was the chain the factory shipped: `visual-proposal` approved tokens and `screen-bakeoff`
drew **one screen at a time**, and nothing in between decided what a card, a button or a list is. The
owner asked for "a screen like this" meaning *the pattern for every screen*; the office read one
screen, the bake-off ran for one screen, and the product ended with one screen in the new look and
the rest in the old. Every new screen then invents its pieces again, from the same tokens.

## Where it sits

```
flow-map (screens, states)  →  visual-proposal (tokens approved)  →  design-system (pieces approved)
   →  screen-bakeoff (per screen, built from the pieces)  →  every listed screen migrated
```

`design/tokens.json` with an approval is the input. No tokens → `visual-proposal` first.

## 1. The first question, on every screen request

Before writing a brief, a plan or a line of code for a screen: **is this one screen, or the pattern
every screen follows?** Ask the owner when the request does not say. The answer goes at the top of
the request.

- **"One screen"** — it is built from the existing pieces. A piece it needs and the sheet lacks goes
  to the sheet (step 3), never built locally for that screen.
- **"The pattern"** — list **every** screen that changes, read from the routes, in the order people
  use them. That list is the migration (step 5). A pattern applied to one screen is the defect this
  skill exists for.

## 2. Measure what the code already has

Derive, never invent. Count the variants each piece has today and where: buttons, cards, list rows,
tables, forms, notices, empty and error states, corner radii, type sizes off the scale. Each count is
a decision the sheet has to make once; the screens the owner already approved — a bake-off pick, the
proposal's screens — are the starting point for each piece, not a blank page.

Three of those counts are kept for you: the `ui` gate on every push counts hand-made `<button>`, raw
hex colours and distinct radii outside `components/ui/`, and refuses growth in each once its
replacement exists — a `ui/` button piece, tokens from gen-tokens. Before that it only reports. Its
`status` (`ui-ratchet status <repo>`, from the factory) prints the three numbers for step 5's report.

## 3. The component sheet

One page for the owner to approve. In Claude Code publish it as an Artifact; elsewhere, a file path.
Built **only from the approved tokens**, every piece at 375 px and at desktop width, light and dark.

| Piece | What the sheet decides |
|---|---|
| **Layout** | content width, grid, margins; one column on the phone, how many on the desk |
| **Frame** | top bar, navigation, what is always visible, where persistent controls sit |
| **Screen header** | title, period navigation when there is one, the screen's one main action |
| **Card** | label, figure, supporting line; what a tap opens. The few variants it has, named |
| **List and table** | a row on the phone, a table on the desk, never sideways scroll; search and filters |
| **Form** | where it opens (sheet on the phone, side panel on the desk), fields, errors, the save button |
| **Buttons** | primary (one per screen), secondary, danger; sizes, with 44 px targets on the phone |
| **Notices** | saved, error, undo — where they appear and for how long |
| **States** | first use, empty, loading, error, not permitted — the same drawing on every screen |
| **Figures and dates** | money, dates, "late by N days" — one format |
| **Status colours** | which token means what, and nothing else |

Each piece shows **every state it has**, with real content in the customer's language. A sheet with
only the happy state approves a shop window.

**Who draws it: the generators, not this session.** The sheet is a screen with data and actions like
any other, so it goes through `screen-bakeoff`: this session writes **one brief** — the table above,
the counts from step 2, the approved tokens and the screens the owner already picked — sends it
unchanged to Stitch and Codex, builds the comparison page, and the owner picks. The pick is then
built in `ui/` by one session and checked against the sheet by another; the author does not verify
its own pieces.

Present the link and stop. The owner approves in their own words; record it in the commit that adds
the components, with the sheet's link. A piece changed after the approval goes back to the owner.

## 4. One directory, one component per piece

| Stack | Where the pieces live |
|---|---|
| Laravel / Blade | `web/resources/views/components/ui/` — `<x-ui.card>`, `<x-ui.button>` |
| Expo / React Native | `app/components/ui/` |

A screen **composes** pieces; it does not style a card or a button itself. The kit's components
(Flux, a UI library) may be the base — wrapped inside `ui/`, so the decision lives in one file. A
component filed under one screen's folder is that screen's, and the next screen will not find it.

Also add a page that renders every piece in every state, reachable only outside production. It is
how the built pieces are checked against the approved sheet, and how the next session finds them.

## 5. Migrate every listed screen, then build new ones

The screens on the list from step 1 move to the pieces in the listed order, and **no new screen starts
while one of them is still on the old look** — a gradual migration is how the park got two looks in
one product. Each migrated screen deletes the hand-made variants it used; nothing stays "for
compatibility". Report in counts, against step 2: buttons, cards and radii before and after.

## What it refuses

- **A pattern built on one screen.** The pick from a bake-off is the start of the sheet, not a screen
  with a different look from its neighbours.
- **A piece decided per screen.** If a screen needs something new, the sheet grows and the owner sees
  it.
- **Markup copied from a mockup or a generator.** What survives is the decision; the code is the
  component in `ui/`.
