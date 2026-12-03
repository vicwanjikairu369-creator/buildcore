# BUILDCORE SOLUTIONS — Design System

**File:** `docs/DESIGN_SYSTEM.md`
**Status:** Foundational — v1.0
**Owner:** Design & Frontend
**Applies to:** Public website, authenticated dashboards, admin console, BuildCore Intelligence interfaces, email and notification templates

---

## 0. Document control

This document is the single source of truth for the visual identity and user
interface of BuildCore Solutions. It is subordinate to, and must remain
consistent with:

- `docs/PROJECT_OVERVIEW.md` — brand, divisions, business model, compliance.
- `docs/ARCHITECTURE.md` — application structure, technology choices, module
  boundaries.

This file defines **what the interface looks like and behaves like**. It does not
define database schemas, API contracts or business rules. It contains no
application code; it contains specifications that code must implement.

**Precedence rule:** if a future design request conflicts with this document,
this document wins until it is formally amended. Amendments require an explicit
version bump and a recorded reason.

---

## 1. Brand identity

### 1.1 Core marks

| Element | Value |
|---|---|
| Brand name | **BUILDCORE SOLUTIONS** |
| Primary tagline | *Your Vision. Our Expertise. One Solution.* |
| Supporting slogan | *Connecting Expertise. Building Possibilities.* |
| Origin | Kenya, with a global outlook |

### 1.2 Name treatment

- The brand name is written in **uppercase** in logotype and headline contexts:
  `BUILDCORE SOLUTIONS`.
- In running body text, it is written as **BuildCore Solutions**.
- The short form **BuildCore** is acceptable in body text and UI after first
  mention.
- Never stylise as "Build Core", "BuildCore™", "BC", "buildcore" (lowercase) or
  "BUILDCORE" alone as a standalone brand mark.

### 1.3 What the identity must communicate

Every screen should be readable as possessing these seven qualities. They are
the acceptance criteria for design review.

| Quality | How it is expressed visually |
|---|---|
| **Professionalism** | Restrained palette, precise alignment, consistent spacing, no gimmicks |
| **Engineering excellence** | Grid discipline, tabular numbers, technical annotations, accurate data display |
| **Innovation** | Modern type, purposeful motion, intelligent search, clean data visualisation |
| **Reliability** | Predictable components, honest states, clear error and success messaging |
| **International credibility** | Multilingual readiness, RTL support, regional formats, editorial-quality imagery |
| **Simplicity** | One primary action per view, generous whitespace, short labels |
| **Accessibility** | WCAG 2.2 AA minimum, keyboard parity, high contrast, reduced-motion support |

### 1.4 What the identity must never communicate

- Cheapness or template-origin ("generic SaaS dashboard").
- Playfulness, novelty or trend-chasing.
- Visual noise used to simulate sophistication.
- Artificial intelligence clichés (glowing orbs, robot imagery, neon).
- Anything resembling another company's proprietary interface.

---

## 2. Colour system

### 2.1 The approved palette — complete and closed

These seven values are the **entire** brand palette. There are no others.

| Token | Name | Hex | RGB | Role |
|---|---|---|---|---|
| `white` | White | `#FFFFFF` | 255,255,255 | Primary canvas |
| `black` | Black | `#171717` | 23,23,23 | Primary text, dark surfaces |
| `blue` | Primary Blue | `#0866FF` | 8,102,255 | Brand, primary action, links, focus |
| `grey-light` | Light Grey | `#F2F4F7` | 242,244,247 | Secondary surfaces, dividers, table stripes |
| `grey-medium` | Medium Grey | `#65676B` | 101,103,107 | Secondary text, icons, metadata |
| `green` | Success Green | `#16A36A` | 22,163,106 | Success, verified, available, positive |
| `amber` | Warning Amber | `#E6A23C` | 230,162,60 | Warning, pending, in-progress, attention |

### 2.2 Absolute prohibition

**Purple, violet, lavender, lilac, indigo, magenta and any hue in the 260°–320°
range are forbidden across the entire product.**

This prohibition applies without exception to:

- Page and section backgrounds
- Buttons, links and interactive states
- Gradients of any kind
- Shadows, glows and blurs
- Borders, rules and dividers
- Charts, graphs and data visualisation
- Icons and illustrations
- Notifications, toasts and badges
- Dashboard components and widgets
- Animations and transitions
- Email templates and social assets
- Empty states, error states and illustrations
- Photography filters and colour grading

**No additional brand colour may be introduced without written approval and a
version bump to this document.** If a design problem appears to need a new
colour, the correct answer is to solve it with hierarchy, spacing, weight,
opacity or one of the seven approved values.

### 2.3 Opacity rules

Transparency of approved colours is permitted **only** as listed. All values are
the approved hex at the stated alpha over white unless noted.

| Use | Value | Notes |
|---|---|---|
| Hover wash on light surfaces | `#171717` at 4% | Replaces "hover grey" |
| Pressed wash | `#171717` at 8% | |
| Divider on white | `#F2F4F7` at 100% | Default hairline |
| Divider on dark | `#FFFFFF` at 12% | |
| Focus ring | `#0866FF` at 100% | Never faded; must remain visible |
| Disabled text | `#65676B` at 60% | |
| Disabled fill | `#F2F4F7` at 100% | |
| Image scrim (for text on photo) | `#171717` at 0–60% | Linear, never coloured |

Opacity must never be used to create a colour that reads as a new hue.

### 2.4 Semantic colour assignments

**Surfaces**

| Surface | Token |
|---|---|
| Page background | `white` |
| Section alternate background | `grey-light` |
| Card background | `white` |
| Card background on grey section | `white` |
| Dark section / immersive band | `black` |
| Dashboard content background | `grey-light` |
| Dashboard panel background | `white` |
| Table header | `grey-light` |
| Table row hover | `black` @ 4% |
| Modal backdrop | `black` @ 48% |

**Text**

| Text role | Token | Minimum contrast |
|---|---|---|
| Primary text | `black` | 16.5:1 on white |
| Secondary text | `grey-medium` | 5.67:1 on white |
| Text on dark surface | `white` | 18.1:1 on black |
| Secondary text on dark | `white` @ 70% | ≈ 8:1 |
| Link | `blue` | 4.82:1 on white |
| Link hover | `black` | — |
| Disabled text | `grey-medium` @ 60% | Exempt (WCAG 1.4.3) |
| Text on blue button | `white` | 4.82:1 |
| Text on green chip | `black` | 5.60:1 |
| Text on amber chip | `black` | 8.29:1 |

**Actions**

| Action | Fill | Text | Border |
|---|---|---|---|
| Primary | `blue` | `white` | none |
| Primary hover | `#0557DB`* | `white` | none |
| Primary pressed | `#0448B8`* | `white` | none |
| Secondary | `white` | `black` | 1px `#D6D9DE`* |
| Secondary hover | `grey-light` | `black` | 1px `#C9CDD3`* |
| Tertiary / ghost | transparent | `blue` | none |
| Destructive-outline | `white` | `black` | 1px `black` |
| Disabled | `grey-light` | `grey-medium` @ 60% | none |

\* Hover and pressed values are **derived tints/shades of `#0866FF` and neutral
greys only**. They are mechanical adjustments of approved colours, not new brand
colours, and must be generated programmatically (a consistent lightness delta of
roughly −10% and −20% from `#0866FF`, and neutrals at −8 and −15 on the `#F2F4F7`
scale). Their sole purpose is state feedback; they never appear as decoration.

**Status**

| Status | Meaning | Fill | Text/Icon | Typical usage |
|---|---|---|---|---|
| Success | Complete, verified, approved, available | `green` @ 12% | `green` | Verified professional, project complete, payment received |
| Warning | Pending, in review, expiring, attention | `amber` @ 16% | `black` | Awaiting verification, quote expiring, deadline near |
| Neutral | Draft, archived, informational | `grey-light` | `grey-medium` | Draft project, inactive listing |
| Critical | Failed, rejected, overdue, blocked | `black` | `white` | Payment failed, listing rejected, overdue task |
| Brand | New, featured, promoted | `blue` @ 10% | `blue` | New feature, featured project |

**Critical uses black, not red.** There is no red in the palette. Errors gain
their urgency from the black fill, the warning icon and explicit wording, not
from colour. This is a deliberate decision: it keeps the system honest and
prevents the palette from growing.

### 2.5 Contrast verification table

Measured against WCAG 2.2 (AA requires 4.5:1 for normal text, 3:1 for large text
and UI components).

| Foreground | Background | Ratio | AA normal | AA large / UI |
|---|---|---|---|---|
| `#171717` | `#FFFFFF` | 16.5:1 | Pass | Pass |
| `#171717` | `#F2F4F7` | 15.6:1 | Pass | Pass |
| `#65676B` | `#FFFFFF` | 5.67:1 | Pass | Pass |
| `#65676B` | `#F2F4F7` | 5.15:1 | Pass | Pass |
| `#0866FF` | `#FFFFFF` | 4.82:1 | Pass | Pass |
| `#0866FF` | `#F2F4F7` | 4.38:1 | **Fail (marginal)** | Pass |
| `#FFFFFF` | `#0866FF` | 4.82:1 | Pass | Pass |
| `#FFFFFF` | `#171717` | 18.1:1 | Pass | Pass |
| `#16A36A` | `#FFFFFF` | 3.24:1 | **Fail** | Pass |
| `#171717` | `#16A36A` | 5.60:1 | Pass | Pass |
| `#E6A23C` | `#FFFFFF` | 2.19:1 | **Fail** | **Fail** |
| `#171717` | `#E6A23C` | 8.29:1 | Pass | Pass |

**Binding rules derived from this table:**

1. `blue` text is permitted on `white` only. On `grey-light`, blue is restricted
   to large text (≥ 24px, or ≥ 19px bold) and non-text elements such as icons and
   borders.
2. `green` must never be used as small text on white. Use it as a fill, icon or
   border, always paired with `black` text.
3. `amber` must never be used as text on white at all. Use it as a fill or icon,
   always paired with `black` text.
4. `grey-medium` is the darkest light text permitted. Do not lighten it.

### 2.6 Data visualisation palette

Charts use this fixed sequence. Never cycle beyond it; aggregate remaining series
into "Other" in `grey-medium`.

Chart rules:

- Gridlines: `#F2F4F7`, 1px, horizontal only.
- Axis labels: `grey-medium`, 12px.
- Axis lines: hidden, or 1px `#D6D9DE` for dense technical charts.
- No gradients, no drop shadows, no 3D, no donut charts with more than four segments.
- Every chart requires a legend and a text alternative describing the trend.
- Never encode meaning by colour alone; pair with direct labels, patterns or icons.

### 2.7 Gradients

Gradients are **not** part of the brand. The only permitted use is a single
linear scrim of `#171717` at 0% → 60% opacity over photography so white text
remains legible. No colour-to-colour gradients. No mesh gradients. No glow
effects. No coloured shadows.

---

## 3. Design philosophy

### 3.1 The reference point

The clarity, hierarchy and interaction economy of **Meta's product interfaces**
is the inspiration: dense information made calm, obvious affordances, minimal
chrome, fast scanning. This is inspiration only. We do not copy Meta's brand
marks, proprietary layouts, iconography or component code.

### 3.2 Principles

**1. Clarity over decoration.**
If an element does not help the user understand, decide or act, remove it.

**2. Hierarchy does the work.**
Size, weight, spacing and position create importance. Colour is used sparingly
and always with a fixed meaning.

**3. Generous whitespace is structural, not luxurious.**
Whitespace separates groups. It is applied systematically from the spacing scale,
never eyeballed.

**4. One primary action per view.**
A screen may have many secondary actions but exactly one primary button.

**5. Show real work.**
Photography is of actual projects, professionals, sites and people. Data is real
or clearly labelled as sample. Interfaces should look like they are in use, not
like a marketing mock-up.

**6. Restraint is the premium signal.**
Premium quality is expressed through typographic precision, alignment, and
consistent spacing — not through effects.

### 3.3 Anti-patterns — explicitly forbidden

- Purple, violet, lavender or lilac in any form.
- Multi-stop colour gradients; glassmorphism; frosted panels; neumorphism.
- Coloured drop shadows or "glows" behind buttons and cards.
- Border radius above 8px on containers (pills and avatars excepted).
- Uniform rounded cards floating on grey, used for everything.
- Emoji used as interface iconography.
- Decorative blobs, abstract wireframe illustrations, or stock 3D shapes.
- Autoplaying audio; intrusive full-screen interstitials.
- Parallax, scroll-jacking, or animation that delays access to content.
- Skeletons that shimmer in colour; use neutral pulse only.
- Fake dashboards on marketing pages.
- AI-generated people in photography.
- Placeholder "Lorem ipsum" in any shipped screen.
- Carousels as the primary container for essential content.

---

## 4. Typography

### 4.1 Typeface selection

| Role | Typeface | Justification | Fallback stack |
|---|---|---|---|
| **Primary** (UI, body, headings) | **Inter** | Open-source, exceptional at small sizes, tabular figures, wide language coverage (Latin, Greek, Cyrillic), professional and neutral | `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif` |
| **Display** (hero, division titles) | **Inter Tight** | Same skeleton as Inter, tighter apertures for large headline use | `Inter, ui-sans-serif, system-ui` |
| **Numeric / technical** | **Inter** with tabular figures enabled | BOQ tables, dimensions, quantities, project codes must align in columns | as primary |
| **Monospace** (codes, coordinates, drawing refs) | **JetBrains Mono** | Technical identifiers only; never body copy | `ui-monospace, "SF Mono", Menlo, Consolas, monospace` |
| **Arabic** | **IBM Plex Sans Arabic** | Correct metrics and shaping for RTL | `Tahoma, Arial, sans-serif` |
| **Ethiopic / other African scripts** | **Noto Sans** family per script | Coverage for Amharic, Oromo and others | system |

**Licensing note:** Inter, Inter Tight, JetBrains Mono and Noto are open-source.
A licensed premium alternative (for example a grotesque with a full engineering
feel) may be substituted for Inter **only** after approval and only if the
fallback stack and all metrics below remain achievable.

**Loading rules:**

- Self-host font files. Do not rely on third-party font CDNs.
- Subset to the scripts required per locale route.
- `font-display: swap`.
- Preload only the two weights used above the fold (400 and 600).
- Maximum four font files on any first paint.
- Provide a low-bandwidth mode that falls back to system fonts entirely (§8.7).

### 4.2 Weights

Only four weights exist in the system.

| Weight | Token | Use |
|---|---|---|
| 400 | `regular` | Body, table cells, form values, long copy |
| 500 | `medium` | Labels, navigation, table headers, captions, buttons at small sizes |
| 600 | `semibold` | Headings, emphasis, primary button text, key figures |
| 700 | `bold` | Reserved: hero display and single-figure KPI numerals only |

Weights 100–300 and 800–900 are not used. Thin text fails on low-DPI screens and
in bright outdoor light, which matters for a construction audience.

### 4.3 Type scale

Fluid where marked; fixed otherwise. Values are rendered sizes in CSS pixels.
Line heights are unitless.

| Token | Size | Line height | Tracking | Weight | Typeface | Use |
|---|---|---|---|---|---|---|
| `display-xl` | `clamp(44px, 5vw, 72px)` | 1.02 | −0.030em | 600 | Inter Tight | Homepage hero only |
| `display-l` | `clamp(36px, 3.6vw, 56px)` | 1.05 | −0.025em | 600 | Inter Tight | Division landing heroes |
| `display-m` | `clamp(30px, 2.8vw, 44px)` | 1.10 | −0.020em | 600 | Inter Tight | Section openers, story headlines |
| `h1` | `clamp(30px, 2.4vw, 40px)` | 1.12 | −0.020em | 600 | Inter | Page title |
| `h2` | `clamp(24px, 2.0vw, 32px)` | 1.18 | −0.015em | 600 | Inter | Major section heading |
| `h3` | `clamp(20px, 1.5vw, 24px)` | 1.25 | −0.010em | 600 | Inter | Card group heading, panel title |
| `h4` | `18px` | 1.35 | −0.005em | 600 | Inter | Card title, modal title |
| `h5` | `16px` | 1.40 | 0 | 600 | Inter | Sub-heading inside panels |
| `body-l` | `18px` | 1.60 | 0 | 400 | Inter | Editorial lead paragraph |
| `body` | `16px` | 1.60 | 0 | 400 | Inter | Default body copy |
| `body-s` | `14px` | 1.55 | 0 | 400 | Inter | Table cells, secondary copy, form help |
| `label` | `14px` | 1.40 | 0.005em | 500 | Inter | Form labels, navigation, buttons |
| `caption` | `12px` | 1.40 | 0.010em | 400 | Inter | Metadata, timestamps, footnotes |
| `overline` | `12px` | 1.40 | 0.080em | 600 | Inter | Section eyebrows, uppercase |
| `mono-s` | `13px` | 1.50 | 0 | 400 | JetBrains Mono | Codes, drawing references |

**Rules:**

- One `display-*` per viewport. Never two competing displays.
- Never skip heading levels in the document outline (no `h2` → `h4`).
- `overline` is the only uppercase style. Do not uppercase headings.
- Maximum line length for body copy: **72 characters** (~66ch target). Legal and
  sidebar copy: 48–60 characters.
- Paragraph spacing is one step of the spacing scale (16px) between blocks, and
  never margin collapse beyond that.
- Do not use `text-align: justify` in any language.

### 4.4 Numerals

- Enable tabular figures (`font-variant-numeric: tabular-nums`) in all tables,
  dashboards, quotations, BOQ figures, KPI blocks and project timelines.
- Currency, dimensions and quantities always pair the number with its unit or
  symbol, with a non-breaking space: `KES 1,250,000`, `12.5 m`, `1 200 mm`.
- Localise separators per locale (§10.4). Do not hardcode `.` as a decimal mark
  in the component.

### 4.5 Typography by context

| Context | Specification |
|---|---|
| **Marketing headings** | `display-l` / `display-m`, Inter Tight, tight tracking, `black`, max 2 lines on desktop, 3 on mobile |
| **Marketing body** | `body-l` for lead, `body` for paragraphs, `grey-medium` for support copy, never lighter |
| **Navigation (top)** | `label` 14px/500, `black`; active item `black` 600 with a 2px `blue` underline offset 12px; inactive hover → `blue` |
| **Navigation (sidebar)** | `label` 14px/500, `grey-medium`; active `black` 600 with `blue` 3px left bar and `grey-light` fill |
| **Forms** | Label `label` 14px/500 `black`; input text `body` 16px `black`; help `body-s` `grey-medium`; error `body-s` `black` with warning icon |
| **Tables** | Header `caption` 12px/600 uppercase-free, `grey-medium`; cell `body-s` 14px `black`; numeric cells right-aligned, tabular |
| **Dashboards** | Panel title `h4`; KPI value 32–40px/600 tabular `black`; KPI label `caption` `grey-medium`; deltas 13px/500 using `green` or `black` only |
| **Buttons** | `label` 14px/500, tracking 0.005em; large buttons 16px/500 |
| **BuildCore Intelligence** | Assistant prose `body` 16px; citations `body-s` `grey-medium`; user input `body`; never use a distinct "AI font" or AI colour |

### 4.6 Type in RTL and multilingual contexts

- Arabic uses IBM Plex Sans Arabic at the same scale but with line height +0.15
  and tracking 0 (never negative tracking in Arabic).
- Do not apply uppercase transformations to any non-Latin script.
- Budget +30% width for translated strings (§10.3).

---

## 5. Layout and components

### 5.1 Grid, spacing and sizing tokens

**Spacing scale** (4px base). Only these values may be used for margin, padding
and gap.

| Token | px | Typical use |
|---|---|---|
| `0` | 0 | — |
| `1` | 4 | Icon-to-label, chip inner |
| `2` | 8 | Tight stacks, badge padding |
| `3` | 12 | Button padding vertical, input inner |
| `4` | 16 | Default gap, card padding (compact) |
| `5` | 20 | Card padding (default) |
| `6` | 24 | Grid gutter desktop, card padding (large) |
| `8` | 32 | Block separation inside a section |
| `10` | 40 | Section separation (dashboards) |
| `12` | 48 | Section separation (marketing, mobile) |
| `16` | 64 | Section separation (marketing, tablet) |
| `20` | 80 | Section separation (marketing, desktop) |
| `24` | 96 | Hero vertical rhythm |
| `32` | 128 | Maximum section separation |

**Layout grid**

| Breakpoint | Columns | Gutter | Page margin | Max content width |
|---|---|---|---|---|
| Mobile < 640 | 4 | 16 | 16 | fluid |
| Tablet 640–1023 | 8 | 24 | 24 | fluid |
| Desktop 1024–1279 | 12 | 24 | 32 | 1200 |
| Wide 1280–1535 | 12 | 32 | 40 | 1280 |
| Ultra ≥ 1536 | 12 | 32 | 64 | 1440 (marketing), 1600 (dashboards) |

- Marketing content max width: **1280px**. Long-form reading columns: **720px**.
- Dashboard content: full width minus sidebar, max **1600px**.
- Admin console: full width, max **1600px**, denser spacing (use `4`/`6` instead
  of `6`/`8`).

**Radius scale** — deliberately restrained.

| Token | px | Use |
|---|---|---|
| `radius-none` | 0 | Tables, full-bleed media, dividers |
| `radius-sm` | 2 | Inputs, chips, tags, small buttons |
| `radius-md` | 4 | Buttons, dropdowns, tooltips, cards (default) |
| `radius-lg` | 6 | Modals, panels, feature cards |
| `radius-xl` | 8 | Hero media frames, large feature surfaces |
| `radius-full` | 9999 | Avatars, status dots, pill filters only |

Nothing above 8px except avatars and pills. **No card receives a 12px, 16px or
24px radius.**

**Elevation** — neutral, low, and used only to lift interactive surfaces.

| Token | Value | Use |
|---|---|---|
| `elevation-0` | none; 1px `#E4E7EC` border | Cards, tables, inputs (default) |
| `elevation-1` | `0 1px 2px rgba(23,23,23,0.06)` | Card hover, sticky table header |
| `elevation-2` | `0 4px 12px rgba(23,23,23,0.08)` | Dropdowns, popovers, tooltips |
| `elevation-3` | `0 12px 32px rgba(23,23,23,0.12)` | Modals, dialogs, mobile sheets |

No coloured shadows. No shadows on flat sections. Most surfaces use
`elevation-0` with a hairline border.

**Borders**

| Token | Value | Use |
|---|---|---|
| `border-hairline` | 1px `#E4E7EC` | Card, panel, table outer |
| `border-subtle` | 1px `#F2F4F7` | Table row divider, list separator |
| `border-strong` | 1px `#C9CDD3` | Input default, secondary button |
| `border-focus` | 2px `#0866FF` | Focus ring, active input |
| `border-dark` | 1px `rgba(255,255,255,0.12)` | Dividers on black surfaces |

**Iconography**

- Style: outline, 1.5px stroke at 24px; 1.25px at 20px.
- Grid: 24×24 with a 20×20 live area, 2px padding.
- Corners: 2px radius joins. Geometric, engineering-flavoured, not soft or blobby.
- No filled duotone icons. Filled variants permitted only for a selected state of
  a toggle.
- Sizes: 16 (inline with caption), 20 (inputs, dense tables), 24 (default), 32
  (feature callouts). Never scale a 24px icon below 16px.
- Icons never carry meaning alone — always paired with a label or an accessible
  name.
- No emoji in product UI. Emoji permitted only inside user-generated content.

**Photography and media direction**

- Real projects, real professionals, real sites. No AI-generated people.
- Consistent grade: neutral white balance, slight desaturation, natural contrast.
  Never apply a blue or amber filter to unify images.
- Natural and site lighting preferred. Avoid heavy HDR.
- Aspect ratios: `16:9` hero and video, `3:2` editorial, `4:3` property and
  supply, `1:1` avatars, `9:16` story/reel thumbnails.
- All photography requires a meaningful `alt` description, or an explicit empty
  `alt` when decorative.
- Every image ships with explicit width and height or an aspect-ratio wrapper to
  prevent layout shift.

### 5.2 Navigation bar (public site)

- **Height:** 64px mobile, 72px tablet and up. Sticky on scroll with a 1px
  `border-hairline` appearing only after 24px of scroll.
- **Background:** `white`; on hero-overlay variant, transparent with `white`
  text and a `#171717` scrim, reverting to solid white after scroll.
- **Contents (desktop):** logo left · primary nav centre-left · search icon ·
  language switcher · "Sign in" (ghost) · "Get started" (primary blue).
- **Primary nav items:** Services, Projects, Professionals, Supply, Properties,
  Academy, Stories. Max 7. Items beyond 7 move into a "More" menu.
- **Dropdown:** `elevation-2`, `radius-md`, 240–320px wide, item height 40px,
  `body-s` labels, grouped with `overline` group headers.
- **Mobile:** logo left, search and menu right. Menu opens a full-height sheet
  from the logical start edge; 48px minimum row height; divisions expand as
  accordions; language switcher and sign-in pinned to the sheet footer.
- **Keyboard:** Tab order follows visual order; Escape closes menus; arrow keys
  move within menus; focus returns to the trigger on close.

### 5.3 Headers and footers

**Page header (interior pages)**

- Breadcrumb (`caption`, `grey-medium`, `/` separators, current page `black`).
- `h1` page title, optional `body` description at 72ch max.
- Optional action cluster right-aligned on desktop, stacked below on mobile.
- Separated from content by 32px, then a `border-subtle` only if the page scrolls
  under a sticky element.

**Global footer**

- Four-tier structure: (1) brand block with tagline and short description,
  (2) four link columns — Divisions, Company, Resources, Legal, (3) language and
  region selector plus contact details, (4) legal line with registration and
  compliance statements, copyright, and social links.
- Background `grey-light`, text `black` for headings and `grey-medium` for links,
  links underline on hover.
- Column count: 4 desktop → 2 tablet → accordion on mobile.
- Include physical address, support email, support phone and operating hours.
- Include the professional-compliance statement required by
  `docs/PROJECT_OVERVIEW.md` (EBK/NCA/advocate references) in the legal tier.

### 5.4 Buttons

**Sizes**

| Size | Height | Padding X | Text | Icon | Use |
|---|---|---|---|---|---|
| `sm` | 32px | 12px | 14/500 | 16px | Table row actions, chips |
| `md` | 40px | 16px | 14/500 | 20px | Default |
| `lg` | 48px | 20px | 16/500 | 20px | Hero and form submit |
| `xl` | 56px | 24px | 16/500 | 24px | Homepage primary CTA only |

**Variants:** primary (blue fill), secondary (white fill, `border-strong`),
tertiary/ghost (text only, `blue`), destructive-outline (white fill, `black`
border, `black` text).

**States**

| State | Primary | Secondary | Ghost |
|---|---|---|---|
| Default | `#0866FF` fill, white text | white, `#C9CDD3` border | `#0866FF` text |
| Hover | −10% lightness | `#F2F4F7` fill | `#171717` text, 4% wash |
| Pressed | −20% lightness | 8% `#171717` wash | 8% wash |
| Focus-visible | 2px `#0866FF` ring, 2px offset, 2px white inner gap | same | same |
| Loading | fill unchanged, label replaced by 16px spinner, width locked | same | same |
| Disabled | `#F2F4F7` fill, 60% `#65676B` text | same | 60% `#65676B` text |

**Rules:** minimum touch target 44×44px on touch devices (apply padding or a
pseudo-element to reach it). One primary button per view. Buttons never change
width on hover. Label is a verb phrase: "Request quotes", "Book a consultation",
"Start learning" — never "Submit", "Click here", "Go".

### 5.5 Forms and inputs

**Anatomy:** label (required, `label` style) → optional help text → control →
optional error or success message. Labels sit **above** the control, always
visible. Placeholders are never used as labels.

**Control specifications**

| Control | Height | Radius | Border | Padding |
|---|---|---|---|---|
| Text input / select | 40px (48px on mobile) | 2px | 1px `#C9CDD3` | 12px X |
| Textarea | min 96px, auto-grow | 2px | 1px `#C9CDD3` | 12px |
| Checkbox / radio | 20×20 hit 44×44 | 2px / full | 1.5px `#65676B` | — |
| Toggle | 40×24 track | full | — | — |
| File upload | drop zone 120px min | 4px | 1px dashed `#C9CDD3` | 24px |

**States**

| State | Border | Background | Text |
|---|---|---|---|
| Default | `#C9CDD3` | white | `#171717` |
| Hover | `#A9AEB6` | white | `#171717` |
| Focus | 2px `#0866FF` (inset or outline with 1px offset) | white | `#171717` |
| Filled | `#C9CDD3` | white | `#171717` |
| Error | 2px `#171717` + warning icon in `#E6A23C` | white | `#171717` |
| Success | 1px `#16A36A` | white | `#171717` |
| Disabled | `#E4E7EC` | `#F2F4F7` | 60% `#65676B` |
| Read-only | none | `#F2F4F7` | `#171717` |

**Form rules**

- Required fields marked with a visible "Required" text or an asterisk explained
  at the top of the form. Do not rely on colour.
- Validation on blur, then live on change after first error. Never validate on
  every keystroke before blur.
- Error message placed directly beneath the control, prefixed by an icon, in
  `body-s` `black`. It states what went wrong and how to fix it.
- Do not clear user input on error.
- Group related fields with a `fieldset`/`legend` styled as `h5`, separated by
  32px.
- Long forms (quotations, professional onboarding) are split into steps with a
  visible progress indicator and the ability to go back without losing data.
- Multi-step forms state the number of steps up front ("Step 2 of 4").
- Currency, date and phone inputs adapt to locale (§10.4).

### 5.6 Search interfaces

**Universal search (homepage hero)**

- Single field, height 56px (`xl`), `radius-md`, white fill on any background.
- Left: search icon 24px `grey-medium`. Right: primary "Search" button on
  desktop; icon-only submit on mobile.
- Placeholder: **"What can we help you achieve?"** — this is the only permitted
  placeholder for this component.
- Below the field: 3–5 suggested prompts as pill chips (`radius-full`, white fill,
  1px `border-strong`, `body-s`), for example "Build a house", "Find a quantity
  surveyor", "Hire equipment", "Learn AutoCAD".
- On focus, an inline panel opens with: recent searches, popular divisions, and
  "Ask BuildCore Intelligence". Panel uses `elevation-2`.
- Typing triggers typeahead after 2 characters with a 250ms debounce. Results are
  grouped by type (Services, Professionals, Suppliers, Properties, Courses,
  Projects) with `overline` group headers, maximum 3 per group and a "See all"
  row.

**Scoped search / filter bars (list pages)**

- Sticky under the page header on scroll.
- Search field left; filter chips and a "Filters" button right.
- Active filters render as removable chips below the bar, each with a clear
  remove affordance and accessible label ("Remove filter: Verified only").
- Result count is always visible and announced politely to screen readers.
- Zero-result state must offer the two most likely remedies (clear filters,
  broaden search).

**BuildCore Intelligence input**

- Anchored composer at the bottom of the panel; 48px min height; auto-grow to
  160px.
- `radius-lg`, 1px `border-strong`, `elevation-0`.
- Persistent microcopy beneath the composer: *"BuildCore Intelligence uses
  verified BuildCore data. For professional decisions, always confirm with a
  registered professional."*
- Send button is primary blue; disabled until non-empty; Enter sends, Shift+Enter
  inserts a line break.

### 5.7 Tables

- Container: white, `border-hairline`, `radius-none` on the outer edge when full
  width, otherwise `radius-md`.
- Header: `grey-light` background, `caption`/600 `grey-medium`, height 40px,
  sticky on scroll within a bounded container.
- Rows: height 48px (52px when containing two-line cells). Separated by 1px
  `#F2F4F7`. Hover: `#171717` at 4%. Selected: `#0866FF` at 6% with a 3px `blue`
  leading bar.
- Cells: `body-s`, vertical centre, 16px horizontal padding. Numeric, currency and
  date cells are right-aligned with tabular figures. Text cells left-aligned.
- Actions: right-aligned icon buttons (`sm`), revealed on row hover and always
  visible on touch.
- Sorting: clickable headers with a 16px chevron, `aria-sort` set, only one
  active sort.
- Pagination: rows-per-page selector, range label ("1–25 of 340"), previous/next.
  Infinite scroll is not used in dashboards.
- On screens < 768px: convert to stacked definition cards, preserving labels.
  Horizontal scroll is a last resort and must be indicated by a fade edge.
- Density toggle permitted for admin tables (comfortable / compact 36px rows).

### 5.8 Cards

| Type | Padding | Radius | Border | Use |
|---|---|---|---|---|
| Service card | 24px | 4px | hairline | Division services |
| Project card | 0 (media) + 20px body | 4px | hairline | Case studies, featured work |
| Professional card | 20px | 4px | hairline | EngiConnect, matching results |
| Supplier card | 16px | 4px | hairline | Supply directory |
| Property card | 0 + 16px body | 4px | hairline | Listings |
| Course card | 0 + 16px body | 4px | hairline | Academy |
| Stat / KPI card | 20px | 4px | hairline | Dashboards |
| Media card (Stories) | 0 + 16px | 4px | none | Video-led content |

**Rules:** one image or icon per card, one headline (`h4`), one support line
(`body-s`), one metadata row (`caption`), one action. Whole card is a link only
when it contains no nested interactive elements; otherwise the title is the link
and the card shows a hover border change plus `elevation-1`. Cards never contain
more than one primary-style button.

### 5.9 Modals and dialogs

| Type | Width | Use |
|---|---|---|
| Dialog `sm` | 400px | Confirmation, single field |
| Dialog `md` | 560px | Standard forms, detail views |
| Dialog `lg` | 760px | Multi-field forms, media preview |
| Sheet (mobile) | full width, bottom-anchored | Filters, menus, quick actions |
| Drawer (desktop) | 480px, from logical end edge | Detail preview without losing list context |

- Backdrop: `#171717` at 48%. Content: white, `radius-lg`, `elevation-3`.
- Header: `h4` title, 24px padding, close button 40×40 top-end.
- Body: 24px padding, scrollable, max-height 70vh.
- Footer: right-aligned actions, secondary left of primary, 24px padding, top
  `border-subtle`.
- Behaviour: focus is trapped; Escape and backdrop click close unless the dialog
  is destructive or has unsaved input, in which case a confirmation is required;
  focus returns to the trigger on close; `role="dialog"` and `aria-modal="true"`
  with an accessible name.
- Destructive confirmations: primary action is `black` fill, white text, and the
  verb is repeated in the label ("Delete project").

### 5.10 Dropdowns, selects and menus

- Trigger: a secondary or ghost button with a 16px chevron.
- Panel: white, `radius-md`, `elevation-2`, min-width equal to trigger, max 320px,
  max-height 320px with internal scroll.
- Items: 40px height, 12px horizontal padding, `body-s`, hover `#F2F4F7`.
- Optional item anatomy: icon (20px) · label · shortcut or meta (`caption`,
  `grey-medium`) · checkmark for selected.
- Grouped items use `overline` headers, non-interactive.
- Selected item shows a checkmark and 600 weight, not colour alone.
- Keyboard: Enter/Space opens; Up/Down move; Home/End jump; type-ahead; Escape
  closes and restores focus.
- Native `<select>` is acceptable on mobile where it improves platform
  familiarity, but must be styled to match the control height and border.

### 5.11 Notifications

| Channel | Spec |
|---|---|
| **Inline banner** | Full-width within content, 1px border, 12% fill of the status colour, icon + `body-s` + optional action. Dismissible except critical. |
| **Toast** | Bottom-end on desktop, bottom on mobile; white, `radius-md`, `elevation-3`, 4px start bar in the status colour; auto-dismiss after 6s (success) or persist (warning/critical); max 3 stacked; never contains the only path to a critical action. |
| **Badge** | Count or dot only. Count: `radius-full`, min 20px, `blue` fill white text; critical uses `black` fill. Dot: 8px, status colour, with an accessible text alternative. |
| **In-app notification item** | Avatar/icon · title `body-s`/600 · description `body-s` · timestamp `caption` · unread indicator as a 8px `blue` dot at the leading edge. |
| **Email / SMS templates** | Match brand: white canvas, `black` text, one `blue` primary button, `grey-light` footer. No gradients, no images of text. |

Notifications must never depend on colour alone: always include an icon and
wording ("Payment received", "Verification pending").

### 5.12 Loading states

- **Below 300ms:** show nothing. Do not flash a spinner.
- **300ms–1s:** inline spinner (16–20px, 1.5px stroke, `blue` on light, `white`
  on dark) or a button-level spinner that preserves button width.
- **Above 1s:** skeleton placeholders matching the final layout's geometry.
- **Skeletons:** `#F2F4F7` base with a neutral opacity pulse between 100% and 60%
  over 1.6s. No coloured shimmer, no moving highlight sweep.
- **Page-level:** a 2px `blue` progress bar at the top of the viewport for route
  transitions.
- **Long operations** (quotation generation, AI response, report compilation):
  show determinate progress with a labelled stage ("Checking supplier
  availability…", "Preparing your quotation…").
- Never block the entire interface for a single component's load.

### 5.13 Empty states

Structure: icon (32px, `grey-medium`) · `h4` title · one sentence of `body-s`
explanation · one primary action · optional secondary text link.

Tone: factual and helpful, never cute. Examples:

- "No projects yet. Start by describing what you want to build."
- "No suppliers match these filters. Try clearing the location filter."
- "No courses in this category. Browse all courses."

Empty states must distinguish **nothing exists yet** from **nothing matched your
filters** — the remedy differs.

### 5.14 Error states

Three levels, all with explicit language:

| Level | Presentation | Example |
|---|---|---|
| **Field** | Inline beneath the control, warning icon, `body-s` `black` | "Enter a phone number in the format 07XX XXX XXX." |
| **Section** | Inline panel replacing the failed component, `elevation-0`, 1px `#E4E7EC`, retry action | "Supplier prices could not load. Retry." |
| **Page** | Full-page state with icon, title, explanation, reference code, primary recovery action, secondary support link | "We could not open this project. Your data is safe. Reference: PX-4471." |

Rules: never blame the user; never expose raw stack traces, SQL or internal IDs
beyond a short support reference; always offer a next step; for AI failures say
plainly that no verified answer could be found and offer to connect a human.

### 5.15 Success states

- Field-level: 1px `green` border plus a `green` check icon; message in `body-s`
  `black`.
- Action-level: toast with `green` start bar and a specific verb ("Quotation sent
  to 3 suppliers").
- Completion-level (project handover, course certificate, verification approved):
  a dedicated confirmation surface with `h2`, a `green` verification mark, the
  key reference, a summary of what happens next, and one primary next action.
- Avoid confetti, sounds and celebratory animation. Success is communicated with
  clarity and a green mark, not spectacle.

### 5.16 Dashboard sidebar

- **Width:** 260px expanded, 64px collapsed (icon + tooltip). User preference is
  persisted.
- **Background:** white; content area behind it is `grey-light`. Separated by a
  1px `#E4E7EC` border on the content side.
- **Structure:** workspace/role switcher at top (account type per
  `docs/PROJECT_OVERVIEW.md`: Customer, Professional, Contractor, Supplier,
  Property, Student, Trainer, Administrator) → primary navigation grouped by
  `overline` headers → utility section (help, settings) pinned to the bottom.
- **Item:** 40px height, 12px horizontal padding, 20px icon, 10px icon-label gap.
  Active: `grey-light` fill, 3px `blue` start-edge bar, `black` 600 text.
  Hover: 4% `#171717` wash.
- **Nested items:** one level only, indented 32px, revealed by chevron accordion.
- **Badge counts** appear at the trailing edge as `caption` text or a small pill.
- **Mobile (< 1024px):** sidebar becomes an off-canvas sheet opened by a menu
  button in the top bar; same grouping; 48px row height.
- **Keyboard:** a skip link precedes the sidebar; Up/Down traverses items; the
  current page carries `aria-current="page"`.

### 5.17 Mobile navigation

- **Bottom bar** (customer-facing app surfaces only): 4–5 items maximum, 56px
  height, safe-area inset respected, 24px icons with `caption` labels, active item
  `blue`, inactive `grey-medium`. Never used in the admin console.
- **Top bar:** 56px, page title centre or start, back affordance at the start
  edge, one contextual action at the end.
- **Sheets:** slide from the logical end edge, 90% width max, `radius-lg` on the
  leading corners, drag-to-dismiss, focus trapped, body scroll locked.
- All touch targets ≥ 44×44px with ≥ 8px separation.
- Never hide primary navigation behind a hamburger on desktop.

---

## 6. Division-specific visual experiences

All eight divisions share one palette, one type system and one component library.
Differentiation comes from **layout rhythm, imagery treatment, card density and
signature components** — never from new colours.

Each division is assigned a **density mode** and a **signature element**.

| # | Division | Density | Signature element | Imagery |
|---|---|---|---|---|
| 1 | Engineering, Architecture & Consultancy | Spacious | Technical annotation overlay: thin `blue` 1px rule lines, dimension-style labels, drawing-reference codes | Drawings, structural detail, site inspections, mono-leaning grade |
| 2 | Construction & Project Management | Medium | Horizontal phase timeline with status chips (blue → amber → green) | Active sites, crews, machinery, progress sequences |
| 3 | BuildCore Supply | Dense | Product grid with price comparison rows and a sticky quote tray | Product-on-white, material textures, equipment |
| 4 | BuildCore Properties | Airy | Large 4:3 gallery + map-led split view | Interiors, exteriors, aerial neighbourhoods |
| 5 | Legal & Contract Consultancy | Very spacious | Narrow 60ch measure, numbered clause styling, document-preview cards | Documents, meeting rooms, restrained portraiture |
| 6 | BuildCore Digital Solutions | Medium, dark-capable | Case-study cards with metric callouts; permitted `black` full-bleed sections | Screens and devices in context, workspace, no abstract tech art |
| 7 | BuildCore Academy | Medium | Course cards with curriculum accordion and progress bars | Learners, instructors, screen recordings of real tools |
| 8 | EngiConnect – Professional Network | Dense | Profile card with verification mark, availability dot, credential chips | Professional headshots with consistent framing |

### 6.1 Engineering, Architecture & Consultancy

- Hero: split layout — `display-l` headline and `body-l` lead on the start side,
  a drawing or structure photograph on the end side, with a 1px `blue` annotation
  line linking a caption to a point in the image.
- Service listing uses a two-column grid with 1px hairline separators rather than
  boxed cards; each service row expands to a detail panel.
- Technical spec blocks use `mono-s` for codes and tabular figures for
  dimensions.
- Case studies lead with the technical problem, then the intervention, then the
  measured outcome.

### 6.2 Construction & Project Management

- The **phase timeline** is the signature component: horizontal on desktop,
  vertical on mobile, stages as 24px nodes connected by 1px lines, current stage
  filled `blue`, complete `green`, upcoming `grey-medium` outline, delayed
  `amber` with an icon.
- Project dashboards use a two-column layout: progress and milestones on the
  start side, documents and messaging on the end side.
- Photography shows work in progress, not only finished buildings.
- Health-and-safety notices use the warning pattern consistently and are never
  dismissible without acknowledgement.

### 6.3 BuildCore Supply

- Highest information density in the product. Grid: 2 columns mobile, 3 tablet,
  4 desktop.
- Product card: image (4:3, white background), name (`body-s`/600), supplier
  (`caption`), price range with `body`/600 tabular figures, unit (`caption`),
  availability dot, and an "Add to quote" secondary button.
- Comparison table: sticky first column, tabular figures, differences highlighted
  with a 2px `blue` leading border rather than a fill.
- A persistent **quote tray** (bottom bar, max height 56px collapsed) shows item
  count and a "Request quotes" primary action.
- Prices always show currency, unit, and last-updated timestamp.

### 6.4 BuildCore Properties

- Most image-forward division. Listing grid: 1 column mobile, 2 tablet, 3 desktop.
- Property card: 4:3 hero, price as `h4` tabular, location `caption`, three
  attribute chips (beds / baths / area), and a save affordance.
- Split-view map on desktop (list 55% / map 45%), map toggle on mobile.
- Detail page: full-width gallery, then a two-column body with a sticky enquiry
  panel on the end side.
- Never overlay more than two lines of text on an image; use the `#171717` scrim.

### 6.5 Legal & Contract Consultancy

- Deliberately the most restrained division: fewer images, more text, widest
  whitespace.
- Reading measure capped at 60ch; `body-l` for contract summaries.
- Clause blocks use an ordered structure with `overline` numbering and 1px
  `border-subtle` separators.
- Document cards preview the first page with a `radius-sm` frame and a
  `mono-s` reference code.
- Prominent, non-dismissible referral notice: legal services are delivered by
  qualified advocates, per `docs/PROJECT_OVERVIEW.md`.

### 6.6 BuildCore Digital Solutions

- The only division permitted to use full-bleed `black` sections, used for one
  immersive band per page maximum.
- Case-study cards show a metric callout (`display-m` tabular figure + `caption`
  label) beside a device or interface image.
- Process is presented as a numbered 4-step horizontal sequence with 1px
  connectors.
- No abstract "digital" imagery — no glowing networks, no floating cubes, no
  neon.

### 6.7 BuildCore Academy

- Course card: 16:9 thumbnail with duration pill, `h4` title, instructor
  (`caption`), level chip, and either a price (`body`/600) or a progress bar.
- Course detail: video hero, then a two-column layout with curriculum accordion
  on the start side and a sticky enrolment panel on the end side.
- Lesson player: video at 16:9, transcript panel toggle, lesson list in a drawer
  on mobile.
- Progress uses `green` fill on a `grey-light` track, with a numeric percentage
  label — never colour alone.
- Certificates use a restrained layout: `black` text on white, one `blue` rule,
  verification code in `mono-s`, and a `green` verification mark.

### 6.8 EngiConnect – Professional Network

- Profile card: 1:1 avatar (64px), name `h5`, discipline `caption`, verification
  mark (`green` check with accessible text "Verified"), availability dot
  (`green` available / `grey-medium` unavailable), and 2–3 credential chips.
- Directory uses a filter rail on the start side (desktop) and a filter sheet
  (mobile), with a results table option for dense scanning.
- Match results always explain *why* a professional was matched ("Registered
  structural engineer · Nairobi · 12 similar projects").
- Reviews display rating as text plus a numeric value, never stars alone.

### 6.9 Cross-division consistency rules

Regardless of division, these never change: palette, type scale, spacing scale,
button variants and states, form behaviour, focus ring, notification patterns,
accessibility rules and the universal search component. A user must be able to
move from Properties to Academy and never relearn the interface.

---

## 7. Homepage experience

The homepage is a designed experience, not a corporate template. It must load
fast on a constrained connection and remain fully usable with video disabled.

### 7.1 Section order

1. Hero with background video
2. Universal search
3. Trust strip
4. Division showcase
5. Featured projects
6. Professional discovery (EngiConnect)
7. Supplier discovery (Supply)
8. Property discovery (Properties)
9. BuildCore Intelligence
10. BuildCore Stories
11. Academy preview
12. Testimonials
13. Closing call to action
14. Footer

### 7.2 Hero section

- **Height:** `100svh` capped at 780px on desktop; `86svh` on mobile; never taller
  than the viewport minus the header.
- **Layout:** content aligned to the start edge, max 720px wide, vertically
  centred. Text over the video, protected by a `#171717` linear scrim at 0–60%
  from the start edge.
- **Eyebrow:** `overline`, white, e.g. "KENYA · GLOBAL".
- **Headline:** `display-xl`, white, 600, max 2 lines, tight tracking.
  Default copy: **"Every great achievement begins with a problem worth solving."**
- **Sub-headline:** `body-l`, white at 90%, max 60ch, one or two lines.
- **Primary CTA:** `xl` primary blue "Get started". **Secondary CTA:** `xl`
  secondary on dark (white 12% fill, 1px white 32% border, white text).
- **Scroll cue:** 24px chevron, white, gentle 2px vertical loop, disabled under
  reduced motion.
- No more than two CTAs in the hero. No third competing element.

### 7.3 Background video

| Property | Specification |
|---|---|
| Content | Architecture, engineering, construction, technology and people — real footage, no stock clichés, no AI-generated footage |
| Length | 12–20s loop, seamless |
| Encoding | AV1/WebM primary, H.264/MP4 fallback |
| Resolution | 1920×1080 max, plus 1280×720 and 720×405 variants |
| Weight budget | ≤ 2.5 MB for the 1080p variant, ≤ 900 KB for mobile |
| Audio | None. Muted, `playsinline`, no controls |
| Poster | Required, optimised still, ≤ 180 KB, shown until first frame is decoded |
| Autoplay | Only if `prefers-reduced-motion: no-preference` **and** the connection is not `saveData` or `2g`/`slow-2g` |
| Fallback | Poster image alone; identical layout and text contrast |
| Pause control | A visible pause/play toggle at the bottom-end of the hero, 40×40, white 12% fill |
| Overlay | `#171717` scrim, 0–60% linear from the start edge; a constant 24% overall wash |
| Text contrast | White text on the scrimmed video must measure ≥ 4.5:1 at the darkest and lightest frame |

### 7.4 Universal search

As specified in §5.6, placed **overlapping** the bottom edge of the hero on
desktop (negative 48px offset) and directly beneath it on mobile. It sits on a
white card (`radius-lg`, `elevation-2`, 24px padding) so it remains legible over
any hero frame. Suggested-prompt chips sit beneath the field, maximum 5.

### 7.5 Trust strip

A single row beneath search: four to six items separated by 1px `border-subtle`
rules. Each item is a `caption` label plus a `body`/600 figure, for example
"Registered professionals", "Projects coordinated", "Verified suppliers",
"Languages supported". Figures must be real; if a figure is not yet available,
show the capability statement instead of an invented number. Background `white`.

### 7.6 Division showcase

- Eyebrow `overline` + `h2` "One ecosystem. Eight connected capabilities."
- Grid: 1 column mobile, 2 tablet, 4 desktop for the eight division cards.
- Card: 48px icon in `blue` on `grey-light` square (`radius-md`), `h4` division
  name, `body-s` one-line description, `caption` count of services, and a trailing
  arrow that translates 4px on hover.
- Cards are `elevation-0` with `border-hairline`; hover raises to `elevation-1`
  and darkens the border. No colour fill on hover.
- Section background `grey-light`; cards white.
- Each card links to its division landing page, not directly to a service.

### 7.7 Featured projects

- Two-up editorial layout on desktop: one large `16:9` project with an overlaid
  caption block, plus a stack of two smaller `3:2` projects. Single column on
  mobile.
- Overlay caption: `overline` (sector) · `h3` (project name) · `caption`
  (location, year) · a 1px `blue` rule.
- Include a progress story, not only completed work: a project with an active
  phase shows the phase timeline chip.
- Link: "View project" ghost link with arrow. Section ends with a `body-s`
  "Browse all projects" link.

### 7.8 Professional discovery (EngiConnect)

- Headline `h2` "Find the right expertise." plus one `body` line explaining
  verification.
- A horizontal rail of 4–6 professional cards (§6.8) with scroll-snap on mobile
  and a grid on desktop. Rail controls are 40×40 secondary buttons, hidden when
  all items fit.
- A discipline filter row above the rail using pill chips (`radius-full`).
- Every card visibly carries the verification mark and availability state.
- No invented ratings, project counts or credentials. If a field is empty, omit
  it rather than fabricate.

### 7.9 Supplier discovery (Supply)

- Split section: `h2` and a short `body` explanation on the start side; on the end
  side, a compact three-item preview of the supply catalogue using product cards
  at reduced density (image, name, price range, availability).
- A single primary action "Browse materials" plus a ghost link "Become a supplier".
- Background `white`; the product preview sits on `grey-light` to separate it.

### 7.10 Property discovery (Properties)

- Most image-forward section on the page. Three `4:3` property cards in a row on
  desktop, one per view on mobile with scroll-snap.
- Card content per §6.4. Price in `h4` tabular, location in `caption` with a
  location icon.
- A "View all properties" ghost link aligned to the end of the section header.
- Section background `grey-light`; cards white.

### 7.11 BuildCore Intelligence

- This section explains the assistant; it does **not** simulate a fake chat.
- Layout: two columns. Start side: `overline` "BUILDCORE INTELLIGENCE", `h2`,
  `body-l` explanation, three `body-s` capability bullets each with a 20px icon,
  and a primary "Ask BuildCore" button. End side: a real, functional input
  preview in a `radius-lg` white card on `grey-light`, showing the composer and
  the disclaimer microcopy from §5.6.
- Explicit trust statement in `body-s` `grey-medium`: the assistant uses verified
  BuildCore data and refers professional decisions to registered professionals.
- Background `white`. No glow, no orb, no gradient, no animated neural motif.

### 7.12 BuildCore Stories

- Video-led grid: one featured `16:9` with a play affordance, plus four
  thumbnails (`16:9`) in a 2×2 grid on desktop, single column with scroll-snap on
  mobile.
- Thumbnails carry a duration pill (`caption`, `#171717` at 70%, white text) and a
  play icon centred at 48px in a white 12% circular fill.
- Titles `h4`, metadata `caption` (series, duration, date).
- Clicking opens a modal player (§5.9 `lg`) rather than navigating away; the
  transcript link is available in the modal.
- Background `white`; a 1px `border-subtle` separates it from the previous
  section.

### 7.13 Academy preview

- `h2` "Build skills that build projects." with three course cards (§6.7) on
  desktop, one per view on mobile.
- Include a `overline` stat row: courses, learners, certificates — real figures
  only.
- One primary action "Explore the Academy" and one ghost "For employers".
- Background `grey-light`.

### 7.14 Testimonials

- Presented as quotes, not as a carousel of faces.
- Layout: one large quote `display-m` in `black`, attribution as `body-s`
  (name, role, organisation) with a `1:1` 48px avatar, and a `caption` reference
  to the project or service. Three quotes maximum on the homepage, in a single
  column or a three-column grid with 1px dividers.
- A `green` verification mark indicates the reviewer was a verified customer.
- No star ratings on the homepage; no invented metrics inside quotes.

### 7.15 Closing call to action

- Full-bleed `black` band, 96px vertical padding.
- `display-m` white headline, one `body-l` line at white 80%, primary `xl` blue
  button plus a secondary on-dark button.
- This is the only dark full-bleed band on the homepage.

### 7.16 Footer

As specified in §5.3, on `grey-light`, following the closing band with 64px
separation. Must include the language selector, physical address, support
contacts, and the professional-compliance statement.

### 7.17 Homepage performance and accessibility budget

| Metric | Target |
|---|---|
| Largest Contentful Paint (mobile, 4G) | ≤ 2.5s |
| Cumulative Layout Shift | ≤ 0.05 |
| Interaction to Next Paint | ≤ 200ms |
| Total first-load JS (route) | ≤ 180 KB gzipped |
| Hero video on mobile | ≤ 900 KB, or poster only |
| Images above the fold | ≤ 2, each ≤ 120 KB, modern format |
| Fonts on first paint | ≤ 2 files |
| Lighthouse accessibility | 100 |
| Keyboard-complete | Yes, with no traps |

---

## 8. Responsive design and accessibility

### 8.1 Breakpoints

| Token | Min width | Target |
|---|---|---|
| `xs` | 0 | Small phones (360–479) |
| `sm` | 480 | Large phones |
| `md` | 640 | Small tablets, phone landscape |
| `lg` | 768 | Tablets |
| `xl` | 1024 | Small laptops, desktop sidebar breakpoint |
| `2xl` | 1280 | Desktop |
| `3xl` | 1536 | Wide desktop |

The design is authored **mobile-first**. Every component's default styles target
`xs`; wider layouts are additions, never subtractions.

### 8.2 Mobile-first layout rules

- Single column by default. Two columns only where content pairs naturally
  (avatar + text, label + value).
- Full-bleed media; content padding 16px.
- Sticky elements limited to the top bar, the filter bar and the primary action
  bar. Never more than one sticky element at a time on mobile.
- Primary actions sit within thumb reach: bottom of the viewport or bottom bar,
  not top-right.
- Tables convert to stacked cards below `lg` (§5.7).
- Sidebars become sheets below `xl` (§5.16).
- Navigation collapses to a menu sheet and optional bottom bar (§5.17).

### 8.3 Tablet and desktop adaptation

- `lg` (768): 8-column grid, sidebar still off-canvas, two-up card grids.
- `xl` (1024): dashboard sidebar becomes persistent; three-up grids; split views
  (list + map, list + detail) become available.
- `2xl` (1280): full 12-column grid, four-up division grid, hero at full height.
- `3xl` (1536): content max-width engages; additional width becomes margin, not
  larger text.

### 8.4 Keyboard accessibility

- Every interactive element is reachable and operable by keyboard.
- Logical tab order matching visual order; no positive `tabindex`.
- Focus is always visible: 2px `#0866FF` ring with 2px offset and a 2px white
  inner gap so it reads on any background. Focus styling is never removed.
- Skip links: "Skip to main content" first in the DOM, visible on focus.
- Composite widgets (menus, tabs, dialogs, accordions, grids) follow the
  established ARIA authoring patterns for arrow-key navigation.
- Modals trap focus and restore it on close.
- No keyboard traps anywhere, including media players and map embeds.
- Custom controls never replace native ones without full keyboard parity.

### 8.5 Screen reader considerations

- One `h1` per page; heading order never skips levels.
- Landmarks: `header`, `nav`, `main`, `aside`, `footer` used correctly and once
  each where applicable.
- All images have `alt`; decorative images use `alt=""`.
- Icon-only buttons carry an `aria-label` that names the action, not the icon.
- Form controls are associated with labels; errors are linked with
  `aria-describedby` and announced.
- Dynamic updates (search results count, quotation received, message sent) are
  announced via polite live regions; critical errors via assertive.
- Loading states announce "Loading" once, not repeatedly.
- Tables have captions and header scopes.
- Charts have a text summary and a data table alternative.
- Status conveyed by colour (verified, available, delayed) always has a text or
  icon equivalent.
- Language and direction attributes are set at the document and inline level for
  mixed-language content.

### 8.6 Colour contrast

Minimum standards (WCAG 2.2 AA):

- Body text: 4.5:1.
- Large text (≥ 24px, or ≥ 19px bold): 3:1.
- UI components and graphical objects: 3:1.
- Focus indicators: 3:1 against adjacent colours.
- Text over photography: verified against the lightest and darkest frames of the
  video or image.

The binding palette restrictions in §2.5 exist specifically to keep these
thresholds satisfiable. Any new component must be checked against the table
before it is approved.

### 8.7 Reduced motion and low bandwidth

**Reduced motion (`prefers-reduced-motion: reduce`)**

- Disable autoplaying video; show the poster with an explicit play control.
- Remove parallax, scroll-linked animation, looping animations and skeleton
  shimmer (replace with a static tint).
- Reduce transitions to opacity-only, ≤ 100ms, or remove entirely.
- Preserve all state feedback — hover, focus and pressed states must still be
  visible, just not animated.

**Low-bandwidth mode** (automatic when `navigator.connection.saveData` is true or
the effective type is `2g`/`slow-2g`; also available as a user toggle in the
footer)

- System fonts instead of webfonts.
- Poster image instead of hero video; no video autoplay anywhere.
- Images served at reduced resolution with `loading="lazy"` below the fold.
- No decorative illustration; no non-essential background imagery.
- Maps replaced with a static image and an "Open in maps" link.
- Charts render as accessible tables until expanded.
- A persistent, dismissible `caption` notice explains the mode is active.

### 8.8 Accessible forms and navigation

- Labels always visible; placeholders never replace labels.
- Grouped controls use `fieldset`/`legend`.
- Required state expressed in text, not only by an asterisk or colour.
- Errors summarised at the top of long forms with in-page links to each field,
  plus inline messages.
- Inputs use appropriate `type`, `inputmode` and `autocomplete` values.
- Timeouts warn before expiry and allow extension, except where a security
  requirement forbids it (documented per case).
- Navigation is operable with keyboard, screen reader and switch access; the
  current location is marked with `aria-current`.
- Touch targets ≥ 44×44px with ≥ 8px spacing.
- Text remains usable at 200% zoom and 320px width without horizontal scrolling.

### 8.9 Motion and photosensitivity

- No flashing content above 3 flashes per second.
- No large-area rapid brightness changes.
- Auto-playing video must be pausable and must not contain rapid cuts.

---

## 9. Motion and interaction

### 9.1 Principles

Motion explains a change in state; it never performs. Every animation must answer
"what changed and where did it go?" If it does not, remove it.

### 9.2 Duration and easing tokens

| Token | Duration | Easing | Use |
|---|---|---|---|
| `motion-instant` | 80ms | linear | Colour and opacity on hover |
| `motion-fast` | 140ms | `cubic-bezier(0.2, 0, 0, 1)` | Button and input state changes |
| `motion-base` | 220ms | `cubic-bezier(0.2, 0, 0, 1)` | Dropdowns, tooltips, chips |
| `motion-slow` | 320ms | `cubic-bezier(0.4, 0, 0.2, 1)` | Modals, sheets, drawers |
| `motion-page` | 400ms | `cubic-bezier(0.4, 0, 0.2, 1)` | Route transitions |

No easing with overshoot, bounce or elastic behaviour. No spring physics.

### 9.3 Hover states

- Interactive surfaces change background by 4% `#171717` wash, or border colour by
  one step.
- Links change colour from `blue` to `black` and underline.
- Cards raise from `elevation-0` to `elevation-1` and darken the border.
- Trailing arrows translate 4px in the inline direction. Nothing else moves.
- Hover is never the only way to access information or an action, and never
  applies on touch-only devices.

### 9.4 Focus states

A 2px `#0866FF` ring with 2px offset and a 2px white inner gap, applied to all
focusable elements via `:focus-visible`. This is non-negotiable and must remain
visible on both light and dark surfaces (on dark surfaces, add a 1px white inner
ring). Focus transitions are instant — no animation on the ring.

### 9.5 Loading animations

- Spinner: 1.5px stroke, 16/20/32px, 720ms linear rotation.
- Progress bar: 2px, `blue`, indeterminate sweep or determinate fill, no gradient.
- Skeleton: neutral opacity pulse, 1.6s, ease-in-out, 100%↔60%.
- Button loading: spinner replaces label; width is locked to prevent layout shift.
- Nothing bounces, pulses in colour, or loops for more than 3 seconds without
  conveying progress.

### 9.6 Page transitions

- Route change: 2px `blue` top progress bar plus a 140ms opacity cross-fade of the
  main content region. The header and sidebar persist and do not re-animate.
- Scroll position is restored on back navigation.
- Shared-element transitions are permitted only for media cards opening a detail
  view, capped at 320ms, and disabled under reduced motion.
- No full-page white flashes or blocking overlays between routes.

### 9.7 Interaction feedback

- Every action acknowledges within 100ms (pressed state, optimistic update, or
  spinner).
- Destructive actions require explicit confirmation; undo is offered where
  feasible instead of a confirmation.
- Success toasts appear within 200ms of the confirmed result.
- Optimistic UI is used only where the failure path is reversible and clearly
  communicated.

### 9.8 Forbidden motion

- Parallax scrolling.
- Scroll-jacking or scroll-triggered pinning.
- Auto-rotating carousels.
- Bouncing, wobbling or shaking elements.
- Coloured glow pulses.
- Particle effects, confetti or celebratory animation.
- Long entrance animations that delay content access.
- Any animation over 400ms outside of a media player.

---

## 10. Internationalisation

BuildCore targets 20–30+ languages over time, with English and Swahili in the
first release. The interface must be built to accommodate this from day one, not
retrofitted.

### 10.1 Direction and layout mirroring

- Use CSS logical properties throughout (`margin-inline-start`,
  `padding-inline-end`, `border-inline-start`, `inset-inline`). Never use
  left/right physical properties for layout.
- Icons that imply direction (arrows, chevrons, back) mirror in RTL. Icons that
  depict real objects (a hammer, a building) do not mirror.
- Progress bars, timelines and sliders fill from the logical start edge.
- Dropdowns and tooltips flip to remain within the viewport.
- Text alignment follows the document direction; never hardcode `text-align: left`.
- Charts mirror axis order for RTL locales where the reading order demands it.
- The `dir` attribute is set on `<html>` and overridden inline for mixed-direction
  content such as an English project name inside Arabic copy.

### 10.2 Longer translated text

- Budget **+30%** width for translated strings; +40% for German and Finnish.
- Buttons and navigation items must size to content with a sensible minimum and
  must never truncate a label to an unreadable fragment. Prefer wrapping to two
  lines over ellipsis in navigation and primary actions.
- Fixed-width columns in dashboards must accommodate longer labels or allow the
  column to grow.
- Avoid text baked into images, diagrams or video. All labels are live text.
- Avoid abbreviations that do not translate (e.g. "Qty", "Est.") — use full words
  with locale-aware shortening via `Intl`.

### 10.3 Typography per script

- Arabic: IBM Plex Sans Arabic, line-height +0.15, tracking 0, no uppercase, no
  italics (use weight or colour for emphasis). Numerals follow the locale
  convention.
- Ethiopic (Amharic) and other African scripts: Noto Sans per script, line-height
  +0.1, no uppercase.
- Latin-script locales keep the standard scale, but tracking is relaxed for
  uppercase-free overlines where diacritics need clearance.
- Never apply letter-spacing to Arabic, Ethiopic or any cursive script.
- Line length targets remain 60–72 characters where the script permits.

### 10.4 Regional formats

All formatting is locale-aware and never hardcoded in components.

| Item | Rule |
|---|---|
| Dates | `Intl.DateTimeFormat` with the route locale; short and long variants defined per locale |
| Numbers | `Intl.NumberFormat`; group and decimal separators follow locale |
| Currency | `Intl.NumberFormat` with `style: "currency"`; always display the ISO code where ambiguity is possible (KES, USD, EUR) |
| Units | Metric by default; imperial available per locale preference; always display the unit |
| Phone numbers | `Intl` / libphonenumber-style formatting with country selector; never assume a single country code |
| Addresses | Locale-ordered fields; never assume a fixed field order |
| Names | Never assume given/family name ordering or a fixed number of name fields |
| Week start | Locale-derived (Monday vs Sunday) |
| Time | Locale 12h/24h preference; always show the timezone for cross-border project events |
| Sorting | `Intl.Collator` for all alphabetical sorting and search matching |

### 10.5 Language switcher

- Placed in the top navigation on desktop and in the menu sheet footer on mobile,
  plus a duplicate in the global footer.
- Lists languages by **endonym** (the language's own name: "Kiswahili", "العربية",
  "Français") with the English name in `caption` beneath.
- Shows only languages with tested coverage; untested languages are not listed to
  avoid broken experiences.
- Persists choice in the URL locale segment and in user preferences.
- Switching language preserves the current page where a translated route exists;
  otherwise it falls back to the equivalent section landing page with a notice.

### 10.6 Content and AI localisation

- BuildCore Intelligence responses, notifications, emails, form validation and
  error messages must all be translatable — no English strings hardcoded in
  components.
- The interface distinguishes between a **translated interface** and **fully
  supported AI communication**. Each language record carries a support level
  (interface only / full including AI) surfaced in the language switcher.
- Technical and legal terminology requires review by a qualified speaker before a
  language is marked fully supported.

---

## 11. Design implementation standards

This section defines how the system translates into code. It describes
specifications only; no application code is written here.

### 11.1 Tailwind CSS token mapping

All design tokens are expressed once as Tailwind theme extensions and consumed
everywhere. No component may use a raw hex value, raw pixel value or arbitrary
value where a token exists.

| Design token | Tailwind key | Value source |
|---|---|---|
| Colour | `colors.brand.*`, `colors.surface.*`, `colors.text.*`, `colors.status.*` | §2.1, §2.4 |
| Spacing | `spacing.*` | §5.1 scale |
| Radius | `borderRadius.*` | §5.1 radius scale |
| Elevation | `boxShadow.elevation-1..3` | §5.1 |
| Border | `borderColor.*`, `borderWidth.*` | §5.1 |
| Type size | `fontSize.*` | §4.3 scale |
| Type weight | `fontWeight.*` | §4.2 |
| Line height | `lineHeight.*` | §4.3 |
| Tracking | `letterSpacing.*` | §4.3 |
| Font family | `fontFamily.sans`, `.display`, `.mono`, `.arabic` | §4.1 |
| Breakpoints | `screens.*` | §8.1 |
| Motion | `transitionDuration.*`, `transitionTimingFunction.*` | §9.2 |
| Z-index | `zIndex.*` | header 40, dropdown 50, sticky 30, overlay 60, modal 70, toast 80, skip-link 100 |

**Arbitrary values are prohibited** in colour, spacing, radius and typography
utilities. If a needed value is missing, it is added to the token file through a
versioned change to this document, not typed inline.

### 11.2 Component architecture

- Components live under `components/ui/` when they are primitive and shared
  (`Button`, `Input`, `Select`, `Dialog`, `Table`, `Card`, `Badge`, `Toast`,
  `Tabs`, `Accordion`, `Pagination`, `EmptyState`, `ErrorState`, `Skeleton`,
  `Timeline`, `SearchField`).
- Components live under `features/<domain>/components/` when they are
  domain-specific (quotation table, property card, phase timeline, course player),
  consistent with the `features/` structure in `docs/ARCHITECTURE.md`.
- Layout components live under `components/layout/` (site header, site footer,
  dashboard shell, sidebar, mobile nav).
- Primitive components are presentational and stateless where possible; they take
  variant and size props and never fetch data.
- Domain components compose primitives; they never redefine colour, spacing or
  type values.
- Every primitive documents: anatomy, props, variants, sizes, states, keyboard
  behaviour, ARIA requirements, RTL behaviour, and its empty/loading/error
  handling where applicable.
- Every primitive ships with visual regression coverage across the seven palette
  values, both directions, and both reduced-motion settings.

### 11.3 Spacing and sizing discipline

- All padding, margin and gap values come from the spacing scale.
- Component internal spacing is fixed per size variant, not per instance.
- Vertical rhythm between page sections uses the section tokens in §5.1
  (48/64/80px mobile/tablet/desktop), never ad-hoc values.
- Line height, not extra margin, creates paragraph rhythm.
- Icons align to the text baseline using a fixed optical offset per size, not
  manual nudging.

### 11.4 Shared UI patterns

These patterns must be implemented once and reused across all eight divisions:

| Pattern | Owner |
|---|---|
| Page shell (header, breadcrumb, title, actions) | `components/layout` |
| Dashboard shell (sidebar, topbar, content) | `components/layout` |
| List page (search, filters, results, pagination, empty/error) | `components/ui` + feature |
| Detail page (media, summary, tabs, sticky action panel) | feature composition |
| Request/quotation flow (multi-step form, review, submit, confirm) | `features/quotations` |
| Profile page (avatar, verification, credentials, portfolio) | `features/professionals` |
| Media player (video, transcript, chapters) | `components/media` |
| Notification centre | `components/ui` |
| BuildCore Intelligence panel (composer, transcript, citations, disclaimer) | `features/intelligence` |
| Auth screens (sign in, sign up, verify, reset) | `features/authentication` |

A new pattern must be justified in review; duplication of an existing pattern is
rejected by default.

### 11.5 Responsive component behaviour

Every component documents its behaviour at each breakpoint. The default contract:

| Component | `xs`–`md` | `lg` | `xl`+ |
|---|---|---|---|
| Top navigation | Menu sheet | Menu sheet | Full inline nav |
| Dashboard sidebar | Off-canvas sheet | Off-canvas sheet | Persistent, collapsible |
| Data table | Stacked cards | Scrollable table | Full table |
| Card grid | 1 column | 2 columns | 3–4 columns |
| Split view (list + map/detail) | Toggle between views | Toggle | Side-by-side |
| Modal | Bottom sheet, full width | Centred dialog | Centred dialog |
| Filter bar | Filter sheet + chip summary | Inline chips | Inline rail |
| Hero | 86svh, poster-first | 100svh, video | 100svh, video |

### 11.6 Quality gates

No component or screen is considered complete until all of the following hold:

1. Uses only approved palette tokens; automated check confirms no other colour
   values are present.
2. Passes contrast requirements in §2.5 for every state.
3. Keyboard operable with a visible focus ring.
4. Screen-reader labelled, with correct landmarks and heading order.
5. Works in RTL with logical properties only.
6. Handles loading, empty, error and success states.
7. Works with reduced motion enabled.
8. Works with webfonts blocked (system font fallback).
9. No horizontal scroll at 320px width or at 200% zoom.
10. No arbitrary Tailwind values for colour, spacing, radius or type.

### 11.7 Change management

- This document is versioned. Any change to the palette, type scale, spacing
  scale or a shared component's contract requires a version bump, a changelog
  entry and a note in the pull request that implements it.
- Proposed additions must state the problem, why the existing system cannot solve
  it, and the impact on all eight divisions.
- The palette is **closed**. New colours are rejected unless the proposal
  demonstrates that no combination of the seven approved values, opacity, weight
  or spacing can solve the problem — and that the addition preserves the
  no-purple rule and all contrast thresholds.

---

*End of `docs/DESIGN_SYSTEM.md` — v1.0*