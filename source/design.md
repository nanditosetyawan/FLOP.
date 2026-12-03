---
version: alpha
name: Punkwebdesign
description: |
  Punk Web Design embodies a bold, energetic aesthetic that merges contemporary
  minimalism with rebellious flair. The design philosophy centers on
  unapologetic visual impact—a dark, moody canvas contrasted against vibrant
  hot-pink accents that command attention and evoke creativity, passion, and
  fearlessness. The atmosphere is intentionally edgy yet refined, marrying
  high-impact typography with generous whitespace and understated elegance. This
  is a system built for creative entrepreneurs: designers, makers, and
  businesses that refuse to be ordinary. The brand feels personal, human, and
  deliberately unconventional—rejecting cookie-cutter templates in favor of
  bespoke personality.
source:
  url: "https://www.punkwebdesign.com/"
  pagesAnalyzed: 1
  extractedAt: 2026-12-03
  tokensMeasured: true
colors:
  primary: "#F23A50"
  canvas: "#0E232F"
  surface-alt: "#FBEAE1"
  on-primary: "#FFFFFF"
  ink: "#FFFFFF"
  body: "#F7F6F3"
  accent-1: "#2F4858"
typography:
  display-lg:
    fontFamily: "Lexend Variable"
    fontSize: 59.68px
    fontWeight: 900
    lineHeight: 1.3
    letterSpacing: 0px
  display-md:
    fontFamily: "Lexend Variable"
    fontSize: 49.76px
    fontWeight: 900
    lineHeight: 1.3
    letterSpacing: 0px
  display-sm:
    fontFamily: "Lexend Variable"
    fontSize: 41.44px
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: 0px
  heading-md:
    fontFamily: "Lexend Variable"
    fontSize: 34.56px
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: 0px
  heading-sm:
    fontFamily: "Lexend Variable"
    fontSize: 24px
    fontWeight: 900
    lineHeight: 1.5
    letterSpacing: 0px
  body-md:
    fontFamily: "Lexend Variable"
    fontSize: 17.6px
    fontWeight: 300
    lineHeight: 1.3
    letterSpacing: 0px
  body-md-loose:
    fontFamily: "Lexend Variable"
    fontSize: 17.6px
    fontWeight: 300
    lineHeight: 1.5
    letterSpacing: 0px
  body-md-tight:
    fontFamily: "Lexend Variable"
    fontSize: 17.6px
    fontWeight: 300
    lineHeight: 1.2
    letterSpacing: 0px
  body-md-strong:
    fontFamily: "Lexend Variable"
    fontSize: 17.6px
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: 0px
  body-sm:
    fontFamily: "Lexend Variable"
    fontSize: 16px
    fontWeight: 300
    lineHeight: 1.3
    letterSpacing: 0px
  body-xs:
    fontFamily: "Lexend Variable"
    fontSize: 14px
    fontWeight: 900
    lineHeight: 1.3
    letterSpacing: 1.38px
    textTransform: capitalize
rounded:
  none: 0px
  xs: 2px
spacing:
  xxs: 8px
  xs: 12px
  sm: 16px
  md: 20px
  lg: 24px
  xl: 32px
  xxl: 48px
  xxxl: 60px
  section: 96px
  band: 100px
elevationStrategy: color-blocking
themes:
  derived: light   # the other theme is the site's measured palette
  light:
    bg: "#FFF7F9"
    surface: "#F5EDEF"
    surfaceRaised: "#EDE6E8"
    text: "#1C1314"
    textMuted: "#70696A"
    border: "#DBD4D6"
    accent: "#E00F28"
    accentFg: "#FFFFFF"
    focusRing: "#F23A50"
    elevation: shadow
  dark:
    bg: "#0E232F"
    surface: "#FBEAE1"
    surfaceRaised: "#FBECE3"
    text: "#FFFFFF"
    textMuted: "#F7F6F3"
    border: "#2B3D48"
    accent: "#F23A50"
    accentFg: "#0B0B0C"
    focusRing: "#F23A50"
    elevation: "border+surface"
  contrastFailures:
    - "dark: text on surface = 1.17:1 (needs 4.5:1)"
gradients:
  - context: hero
    kind: linear
    value: "linear-gradient(65deg, rgb(47, 72, 88) 25%, rgba(255, 255, 255, 0) 55%)"
components:
  button-primary:
    typography: "{typography.body-xs}"
    textColor: "{colors.ink}"
    height: 42.1875px
    padding: "12px 28px 12px 28px"
    rounded: "{rounded.xs}"
    backgroundColor: "{colors.primary}"
  button-secondary:
    typography: "{typography.body-xs}"
    textColor: "{colors.primary}"
    height: 42.1875px
    padding: "12px 28px 12px 28px"
    rounded: "{rounded.xs}"
    backgroundColor: "{colors.on-primary}"
  navigation:
    typography: "{typography.body-md-loose}"
    textColor: "{colors.ink}"
    height: 42.1875px
  footer:
    typography: "{typography.body-md-loose}"
    textColor: "{colors.body}"
    backgroundColor: "{colors.canvas}"
  link:
    typography: "{typography.body-md}"
    textColor: "{colors.body}"
  link-sm:
    typography: "{typography.body-md}"
    textColor: "{colors.canvas}"
breakpoints:
  - width: 375
    containerWidth: 315
    gridColumns: 1
    navLinksVisible: 0
    menuToggleVisible: true
    headingPx: 31
    bodyPx: 16
    sectionPaddingX: 30
  - width: 768
    containerWidth: 708
    gridColumns: 1
    navLinksVisible: 0
    menuToggleVisible: true
    headingPx: 45
    bodyPx: 18
    sectionPaddingX: 30
  - width: 1024
    containerWidth: 904
    gridColumns: 1
    navLinksVisible: 4
    menuToggleVisible: false
    headingPx: 54
    bodyPx: 18
    sectionPaddingX: 60
  - width: 1280
    containerWidth: 1160
    gridColumns: 1
    navLinksVisible: 4
    menuToggleVisible: false
    headingPx: 60
    bodyPx: 18
    sectionPaddingX: 60
  - width: 1440
    containerWidth: 1400
    gridColumns: 1
    navLinksVisible: 4
    menuToggleVisible: false
    headingPx: 60
    bodyPx: 18
    sectionPaddingX: 60
coverage:
  statesFound: 0
  gradientsFound: 1
  rolesUnassigned: 1
  archetypesUnnamed: 0
  archetypesDetected: 0
  responsiveMeasured: true
  stylesheetsBlocked: false
  semanticRampDeclared: false
---

# Design System Inspired by Punk Web Design

## 1. Visual Theme & Atmosphere

Punk Web Design embodies a bold, energetic aesthetic that merges contemporary minimalism with rebellious flair. The design philosophy centers on unapologetic visual impact—a dark, moody canvas contrasted against vibrant hot-pink accents that command attention and evoke creativity, passion, and fearlessness. The atmosphere is intentionally edgy yet refined, marrying high-impact typography with generous whitespace and understated elegance. This is a system built for creative entrepreneurs: designers, makers, and businesses that refuse to be ordinary. The brand feels personal, human, and deliberately unconventional—rejecting cookie-cutter templates in favor of bespoke personality.

**Key Characteristics:**
- **Bold, oversized typography** with maximum visual weight for dominance
- **High-contrast colour blocking** between dark charcoal backgrounds and electric pink accents
- **Minimal use of decoration**—depth comes from colour shift, not shadow or texture
- **Generous negative space** allowing content to breathe and hierarchy to emerge naturally
- **Playful, unapologetic energy** conveyed through scale, weight, and strategic colour pop
- **Variable typography system** supporting fluid scaling across responsive viewports
- **Sharp, angular geometry** (minimal border radius) reinforcing contemporary, cutting-edge feel

## 2. Color Palette & Roles

### Primary
- **Primary / Brand** (`{colors.primary}` — `#F23A50`): Energetic hot pink used for primary CTAs, brand mark, active states, and critical accents. Demands attention and reinforces creative identity.

### Accent Colors
- **Decorative Accent** (`{colors.accent-1}` — `#2F4858`): A muted slate blue-grey with no specific UI role; appears as decorative background treatment or gradient overlay. Provides subtle depth without competing with primary brand colour.

### Neutral Scale
- **Canvas** (`{colors.canvas}` — `#0E232F`): Deep charcoal background forming the primary surface. Sets the dark, moody foundation.
- **Surface Alt** (`{colors.surface-alt}` — `#FBEAE1`): Warm beige used for alternating section bands, creating subtle rhythm and visual rest.
- **On Primary** (`{colors.on-primary}` — `#FFFFFF`): Pure white for headings, primary text, and labels on brand surfaces. Maximum contrast and readability.
- **Body** (`{colors.body}` — `#F7F6F3`): Off-white for body copy and secondary text, slightly warmer than pure white to reduce eye strain on dark backgrounds.

## 3. Typography Rules

### Font Family
**Primary:** Lexend Variable (supports variable weight across the full spectrum)  
**Fallback:** sans-serif

Lexend's proportional, geometric structure ensures clarity at all scales and weights, from delicate 300-weight body text to aggressive 900-weight display heads.

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|---|---|---|---|---|---|---|
| Display Large | Lexend Variable | 59.68px | 900 | 1.3 | 0px | Hero statements, page titles |
| Display Medium | Lexend Variable | 49.76px | 900 | 1.3 | 0px | Major section headers |
| Display Small | Lexend Variable | 41.44px | 900 | 1.2 | 0px | Secondary headings |
| Heading Medium | Lexend Variable | 34.56px | 900 | 1.2 | 0px | Subsection titles |
| Heading Small | Lexend Variable | 24px | 900 | 1.5 | 0px | Card titles, prominent labels |
| Body MD | Lexend Variable | 17.6px | 300 | 1.3 | 0px | Standard body copy |
| Body MD Loose | Lexend Variable | 17.6px | 300 | 1.5 | 0px | List items, spaced content |
| Body MD Tight | Lexend Variable | 17.6px | 300 | 1.2 | 0px | Condensed body text |
| Body MD Strong | Lexend Variable | 17.6px | 700 | 1.5 | 0px | Emphasized body text, bold accents |
| Body Small | Lexend Variable | 16px | 300 | 1.3 | 0px | Captions, fine print |
| Label / Button | Lexend Variable | 14px | 900 | 1.3 | 1.38px | CTA text, button labels (capitalized) |

### Principles
- **Weight as hierarchy:** 900-weight (extra bold) is reserved exclusively for display and heading roles, creating instant visual dominance. Body copy sits at 300-weight (light) for extended readability.
- **Line height scales inversely with size:** Larger display text uses tighter 1.2–1.3 line heights; body text opens to 1.3–1.5 for comfortable scanning.
- **Letter spacing:** Tight throughout (0px or 1.38px only on caps), reflecting a compact, contemporary typographic voice. No loose tracking on body.
- **Variable typography:** Lexend's single font family eliminates system fallback risks and ensures visual consistency across all contexts.

## 4. Component Stylings

### Buttons

**Primary Button**
- Background: `{colors.primary}` (`#F23A50`)
- Text colour: `{colors.on-primary}` (`#FFFFFF`)
- Font: Lexend Variable, 14px, weight 900, line-height 18.2px
- Padding: 12px 28px
- Border radius: `{rounded.xs}` (2px)
- Border: none
- Box shadow: none
- Usage: Primary calls-to-action (e.g. "Tell Me About Your Project", "Get In Touch")

**Secondary Button**
- Background: `{colors.on-primary}` (`#FFFFFF`)
- Text colour: `{colors.primary}` (`#F23A50`)
- Font: Lexend Variable, 14px, weight 900, line-height 18.2px
- Padding: 12px 28px
- Border radius: `{rounded.xs}` (2px)
- Border: none
- Box shadow: none
- Usage: Alternative actions, less prominent CTAs

### Navigation

**Navigation Link (default)**
- Text colour: `{colors.on-primary}` (`#FFFFFF`)
- Font: Lexend Variable, 17.6px, weight 300, line-height 26.4px
- Background: transparent
- Border radius: `{rounded.none}` (0px)
- Border: none
- Box shadow: none
- Padding: 0px
- Usage: Header navigation menu items; visible at viewport ≥ 1024px

**Navigation Link (mobile menu hidden)**
- Toggles to menu icon at viewport < 1024px
- Menu appears as overlay or slide-in (interaction pattern not measured; see Known Gaps)

### Links

**Link (default, body context)**
- Text colour: `{colors.body}` (`#F7F6F3`)
- Font: Lexend Variable, 17.6px, weight 300, line-height 22.88px
- Background: transparent
- Border: none
- Box shadow: none
- Usage: Inline links in body copy; underline assumed (interaction state not extracted)

**Link (small, secondary context)**
- Text colour: `{colors.canvas}` (`#0E232F`)
- Font: Lexend Variable, 17.6px, weight 300, line-height 22.88px
- Background: transparent
- Border: none
- Box shadow: none
- Usage: Footer links, secondary navigation

### Footer

**Footer Container**
- Background: `{colors.canvas}` (`#0E232F`)
- Text colour: `{colors.body}` (`#F7F6F3`)
- Font: Lexend Variable, 17.6px, weight 300, line-height 26.4px
- Border radius: `{rounded.none}` (0px)
- Border: none
- Box shadow: none
- Usage: Page footer wrapping secondary links, copyright, contact info

## 5. Layout Principles

### Spacing System

Base unit: 4px. All spacing values scale in multiples of this unit.

- `{spacing.xxs}` = 8px — Minimal gutters, component padding
- `{spacing.xs}` = 12px — Small gaps, button padding vertical
- `{spacing.sm}` = 16px — Standard component padding
- `{spacing.md}` = 20px — Medium block spacing
- `{spacing.lg}` = 24px — Generous component gaps
- `{spacing.xl}` = 32px — Section dividers
- `{spacing.xxl}` = 48px — Major spacing between content blocks
- `{spacing.xxxl}` = 60px — Large section padding
- `{spacing.section}` = 96px — Major vertical rhythm between full-width sections
- `{spacing.band}` = 100px — Alternating section band height

**Usage context:** Buttons use `{spacing.xs}` vertically and `{spacing.sm}` horizontally. Section blocks stack using `{spacing.section}`. Whitespace is generous, emphasizing negative space as a design material.

### Grid & Container

- **Mobile (375px):** Content column 315px, horizontal padding 30px per side
- **Tablet (768px):** Content column 708px, horizontal padding 30px per side
- **Desktop (1024px):** Content column 904px, horizontal padding 60px per side
- **Large (1280px+):** Content column 1160px–1400px (responsive to viewport), horizontal padding 60px per side
- **Grid columns:** Single-column layout maintained across all breakpoints (1 column always)

The system uses a single-column, full-width-band approach. Sections alternate between dark canvas and light surface-alt, with content centered within a constrained column. Max content width caps at approximately 1400px.

### Whitespace Philosophy

Whitespace is a primary design element, not a byproduct. The system embraces silence—sections breathe via `{spacing.section}` (96px) vertical gaps, and horizontal padding expands at desktop to 60px, creating substantial margins around text and imagery. This breathing room reinforces the premium, bespoke positioning of the brand. No section feels cramped.

### Border Radius Scale

- `{rounded.none}` = 0px — All text buttons, navigation, footer; sharp, angular aesthetic
- `{rounded.xs}` = 2px — Minimal softening on CTA buttons only; barely perceptible curve, maintains sharpness

The system is predominantly sharp (`0px`). The tiny 2px radius on buttons provides the slightest visual relief without compromising the contemporary, cutting-edge feel.

## 6. Depth & Elevation

**Elevation Strategy: Colour-Blocking**

This design system does not rely on shadows for depth. Instead, depth emerges from strategic colour shifts between sections:

| Level | Treatment | Use |
|---|---|---|
| Base | Canvas (`{colors.canvas}` — `#0E232F`) | Primary dark background |
| Elevated | Surface Alt (`{colors.surface-alt}` — `#FBEAE1`) | Alternating section bands; visual rhythm |
| Accent | Primary (`{colors.primary}` — `#F23A50`) | CTAs, brand marks; maximum visual hierarchy |

**Shadow Philosophy:**  
No box-shadows are deployed. The brand achieves sophistication and depth through pure colour contrast. The dark canvas against warm beige surface bands, punctuated by electric pink accents, creates a visual stack without need for artificial lift. This colour-blocking approach aligns with the contemporary, flat-design sensibility.

## 7. Do's and Don'ts

### Do
- **Use `{colors.primary}` (`#F23A50`) sparingly.** Reserve it for primary CTAs, brand marks, and critical interactive elements. Its intensity demands purpose.
- **Embrace generous whitespace.** Section padding should not compress; allow breathing room between blocks.
- **Employ weight contrast for hierarchy.** Bold (900) for all display and heading text; light (300) for body. No intermediate weights in body copy.
- **Maintain sharp angles.** Stick to `{rounded.none}` for navigation, containers, and footer; limit `{rounded.xs}` to button surfaces only.
- **Alternate section backgrounds.** Cycle between canvas and surface-alt to create visual rhythm and prevent monotony.
- **Layer with Lexend Variable's weight spectrum.** The font's range supports clear typographic hierarchy without introducing secondary typefaces.

### Don't
- **Use shadows or blur effects.** Depth comes from colour, not elevation effects.
- **Mix border radius styles.** Buttons are `{rounded.xs}` (2px); everything else is `{rounded.none}` (0px). No intermediate radius values.
- **Reduce padding or margins significantly.** Compression contradicts the brand's spacious, premium aesthetic.
- **Introduce additional accent colours.** The primary (`#F23A50`) is the only chromatic accent; neutrals and decorative accent fill the rest.
- **Override Lexend Variable for body text.** Fallback to sans-serif only; do not substitute fonts for specific roles.
- **Apply interaction states without measurement.** Hover, active, focus, and disabled states were not extracted; do not guess.

## 8. Responsive Behavior

### Breakpoints

| Viewport | Content Width | Padding X | Nav Links Visible | Menu Toggle | Largest Heading | Body Font |
|---|---|---|---|---|---|---|
| 375px | 315px | 30px | 0 | Yes | 31px | 16px |
| 768px | 708px | 30px | 0 | Yes | 45px | 18px |
| 1024px | 904px | 60px | 4 | No | 54px | 18px |
| 1280px | 1160px | 60px | 4 | No | 60px | 18px |
| 1440px | 1400px | 60px | 4 | No | 60px | 18px |

**Collapse point:** Navigation menu toggles from visible (4 links shown) to hidden menu icon at 1024px breakpoint.

### Touch Targets

Minimum interactive element size: 42px height (observed on button components). Buttons consistently measure 42.1875px in height across all measured states, ensuring adequate finger-tap targets on mobile devices.

### Collapsing Strategy

- **Mobile (< 1024px):** Single-column layout, all content stacks vertically. Horizontal padding holds at 30px. Navigation collapses to menu toggle icon. All heading sizes reduce proportionally but maintain `{typography.body-xs}` (14px) for button labels.
- **Desktop (≥ 1024px):** Single-column layout persists (not multi-column); content column expands, horizontal padding increases to 60px. Navigation links display inline (4 visible). Heading sizes reach their maximum (up to 60px for display-lg).
- **Typographic scaling:** Display headings scale from 31px (mobile) → 60px (desktop), maintaining 1.2–1.3 line height throughout. Body text grows from 16px → 18px, a subtle increase supporting readability at larger viewport widths.

## 9. Agent Prompt Guide

### Quick Color Reference
- **Primary CTA & Brand Accent:** Primary (`#F23A50`) — use for buttons, logo, active states
- **Page Background:** Canvas (`#0E232F`) — dark charcoal, primary surface
- **Alternating Section Band:** Surface Alt (`#FBEAE1`) — warm beige, visual rhythm
- **Text on Dark:** On Primary / Body (`#FFFFFF` or `#F7F6F3`) — white for headings, off-white for body
- **Text on Light:** Canvas (`#0E232F`) — dark charcoal for text on beige sections
- **Decorative Accent (non-functional):** Accent-1 (`#2F4858`) — muted slate blue, overlay/gradient use only

### Iteration Guide

1. **Start with colour blocking, not shadows.** Sections earn depth through background colour alternation (canvas ↔ surface-alt), not box-shadow. No elevation table; pure flat design.
2. **Typography hierarchy is weight-driven.** Display and headings: 900-weight Lexend Variable. Body: 300-weight. Never mix intermediate weights in body copy or use a secondary font.
3. **Buttons are sharp (`2px` radius), everything else is sharp (`0px`).**  No rounded corners on containers, nav, or footer. Minimal radius on interactive elements only.
4. **Spacing is generous.** Use `{spacing.section}` (96px) between major blocks, `{spacing.lg}`–`{spacing.xl}` for component padding. Whitespace is intentional.
5. **Pink accent is precious.** Limit `{colors.primary}` to primary CTAs, brand marks, and critical accents. Overuse dilutes impact.
6. **Navigation hides at < 1024px.** Menu toggle appears on mobile; link count drops from 4 to 0.
7. **Single-column layout always.** No multi-column grids across breakpoints. Content centers within constrained column (max ~1400px).
8. **Responsive typography scales smoothly.** Largest heading grows from 31px (mobile) to 60px (desktop) while maintaining line-height ratios.

## 10. Known Gaps

- **Interaction states undocumented.** No hover, active, focus, or disabled styles were observed or extracted. Hover effects on buttons, nav links, and CTAs are not defined. Focus ring styling for keyboard navigation is absent. Disabled button appearance is unknown.
- **No semantic status palette.** The site does not expose error, success, warning, or info colours. No semantic ramp exists; do not invent one.
- **Decorative accent (Accent-1, `#2F4858`) has no measured UI role.** It appears as a gradient overlay or non-functional background treatment. Do not assign it a semantic purpose.
- **Menu interaction pattern for mobile not extracted.** The toggle exists but its reveal (slide, overlay, dropdown) was not measured. Interaction state and animation are undocumented.
- **Limited page coverage.** Only the homepage hero section was analysed. Internal pages, secondary surfaces, authentication flows, and conditional UI were not visited.
- **No opacity or transparency values documented.** The gradient uses `rgba()` but no specific opacity scale (e.g. for disabled, hover, overlay) was extracted. Only the gradient itself is defined.
- **Z-index / layering minimal.** Only a base z-index of 2 was observed. Stack depth for dropdowns, modals, toasts, or popovers is unknown.
- **Font fallback weight handling not measured.** If Lexend fails to load, sans-serif's default weight behaviour (typically 400) may not align with the 300–900 spectrum used here.