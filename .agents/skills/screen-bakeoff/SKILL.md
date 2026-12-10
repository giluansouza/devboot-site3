---
name: screen-bakeoff
description: Use when a screen has to be drawn — a dashboard, a work panel, any screen with data and actions — after the project's tokens and component sheet are approved, and the drawing should come from external generators (Google Stitch, Codex CLI) instead of this session. Covers the one brief both receive, collecting each output, the side-by-side comparison page with measured contrast and touch targets, the fixed questions the owner answers, and the single revision round. Also when someone says the screens look generic or "like Claude made them".
ours: "the owner stated on 09/12/2026 that Claude's style is weak for dashboards and that screen proposals come from external generators compared side by side; the first run (One, screen Hoje, Stitch against Codex, one revision each) set every step below"
---

# Screen bake-off

## Why

The owner judged it on the park's own screens: pages and sites drawn here came out well, dashboards did
not. So a screen with data and actions is drawn by **two outside generators from one brief**, and the
owner chooses between them on a page that shows both under the same controls. This session writes
the brief, collects the outputs, builds the page and reports numbers. **It does not draw the screen
and does not recommend a winner.**

## Where it sits

```
flow-map (screens, states)  →  visual-proposal (tokens approved)  →  design-system (pieces approved)
   →  screen-bakeoff (per screen)  →  owner picks  →  the screen is built from the pieces,
   using the pick as the reference
```

It needs three inputs. No `design/tokens.json` with an approval → `visual-proposal` first. No
approved component sheet → `design-system` first. No flow map naming this screen's blocks and states
→ `flow-map` first. A bake-off over an unlisted screen compares two happy paths.

**Ask first: one screen, or the pattern for every screen?** On 09/12/2026 the owner asked for "a
screen like this" meaning the whole frontend; the bake-off ran for one screen and the product ended
with one screen in a new look and the rest in the old. If the answer is "the pattern", this is not a
bake-off yet — it is `design-system`, and the pick becomes the start of its sheet.

## 1. One brief, both generators

One text, sent unchanged to both. What one generator is told and the other is not makes the
comparison measure the brief, not the generator — the first run gave the 44 px rule to Codex only,
and Stitch's 8 small targets out of 27 were half the brief's fault.

The brief carries, in the owner's language:

| | |
|---|---|
| **Context** | what the product is and who uses this screen, one line each |
| **Frame** | what surrounds the screen: header, navigation, persistent controls — and **where each persistent control sits**. The first run's only complaint across both proposals was an AI chat input placed in the page top instead of fixed in the footer: the brief had not said where |
| **Blocks** | in display order, each with its actions — from the flow map, never invented |
| **Sample data** | concrete, fictitious, said to be fictitious: names, amounts, dates. Vague data gets lorem-shaped screens |
| **States** | every state the flow map lists, each with an **id** (`data`, `first`, `loading`, `error`, `denied`…) |
| **Palette** | the approved tokens from `design/tokens.json`, light and dark, named as the code names them; the font |
| **Pieces** | the approved component sheet — frame, header, card, list, form, buttons, notices, states — with its link. The generators draw with those pieces; a piece they invent is a finding, not a proposal |
| **Deliverable** | 375 px and 1280 px, light and dark, every state |
| **Rules** | text contrast AA (4.5:1); touch targets at least 44 px on the phone |
| **Preview contract** | every delivered file exposes `window.preview({state, width, theme})`, which switches to that state, width and theme **and hides its own preview controls**. State ids exactly as listed |

## 2. Collect the outputs

Work outside the code tree until the owner picks — a scratch folder, never `resources/` or `src/`.

**Stitch** (the owner pastes the brief, or this session drives the browser if the owner says so): when it
finishes, select all screens on the canvas, **Export → Code to Clipboard**, save the clipboard
(`wl-paste`, `pbpaste`) and split it at each `<!DOCTYPE`. Do not take the `.zip` export: that is a
file download, which needs the owner's permission.

**Codex**: the brief plus three lines — *one self-contained `index.html`*, *CSS variables named as
the project's generated tokens*, *do not ask anything* — then:

```
codex exec --skip-git-repo-check --ephemeral -s workspace-write -C <dir> -o <dir>/last.md - < prompt.md
```

Its sandbox may leave empty `.agents`, `.aws`, `.codex`, `.git` folders in `<dir>`; `rmdir` them.

Before building the page, check each output against the brief: every state present, both widths,
both themes, only approved colours, and **whether `window.preview` exists**. A generator that ignored
the contract gets an adapter (below) and the report says so.

## 3. The comparison page

Copy [`compare.html`](compare.html) from this skill next to the outputs and edit **only its
`CONFIG` block**: title, states, the questions, and each proposal's `src(st)` — the file for that
width and theme. `drive(win, doc, st)` is the adapter for a proposal without `window.preview`; it
reaches into that page to hide its controls and switch the state.

The page drives both frames from one strip, scales them to fit, and measures what is on screen:
text below AA, and on the phone, targets under 44 px. **Not blind** — the owner sees which is which;
the fairness comes from the shared brief, the fixed questions and the numbers.

Open it served (a local port you checked is free, or published), switch a few states, widths and
themes, and read the measurement lines before handing it over. In Claude Code, publish it as an
Artifact with the outputs as its own files — iframes of the artifact's own files are allowed — and
give the owner the link.

## 4. The questions

Five, written **before looking at either output**, from the job the screen does: can the urgent
thing be found in five seconds, is the main action where it is needed, do the states say what
happened, can one act without leaving the screen, does it look like a work tool and not a landing
page. Each answer is a pick or a tie. The owner copies the result back with the page's button.

## 5. One revision each, then the pick

The owner's remarks become **one** revision text, sent unchanged to both — the same rule as the
brief. Stitch revises in its own project; Codex edits its own file in a copy of its folder. Republish
the page with both revisions, measured again. Then the owner picks.

The pick is a **reference**, not code to paste: the screen is built from the tokens, the flow map
and the pieces in `ui/` that `design-system` approved, then reviewed against the pick. A piece the
pick needs and the sheet lacks goes back to the sheet and the owner — never built for this screen
alone. Report what happened in numbers —
the answers, the measurements before and after the revision — never "both looked good".
