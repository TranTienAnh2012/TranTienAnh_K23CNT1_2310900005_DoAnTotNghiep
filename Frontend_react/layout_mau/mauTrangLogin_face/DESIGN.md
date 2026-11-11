---
name: SmartEdu Portal
colors:
  surface: '#faf8ff'
  surface-dim: '#ccdaff'
  surface-bright: '#faf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f1f3ff'
  surface-container: '#e9edff'
  surface-container-high: '#e1e8ff'
  surface-container-highest: '#d9e2ff'
  on-surface: '#001944'
  on-surface-variant: '#434751'
  inverse-surface: '#142f60'
  inverse-on-surface: '#edf0ff'
  outline: '#747782'
  outline-variant: '#c4c6d2'
  surface-tint: '#395ca4'
  primary: '#002c6b'
  on-primary: '#ffffff'
  primary-container: '#1b4389'
  on-primary-container: '#91b3ff'
  inverse-primary: '#afc6ff'
  secondary: '#a04100'
  on-secondary: '#ffffff'
  secondary-container: '#fc7728'
  on-secondary-container: '#5d2300'
  tertiary: '#26313b'
  on-tertiary: '#ffffff'
  tertiary-container: '#3c4752'
  on-tertiary-container: '#aab5c2'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d9e2ff'
  primary-fixed-dim: '#afc6ff'
  on-primary-fixed: '#001944'
  on-primary-fixed-variant: '#1c448a'
  secondary-fixed: '#ffdbcb'
  secondary-fixed-dim: '#ffb693'
  on-secondary-fixed: '#341000'
  on-secondary-fixed-variant: '#7a3000'
  tertiary-fixed: '#d9e4f1'
  tertiary-fixed-dim: '#bdc8d5'
  on-tertiary-fixed: '#121d26'
  on-tertiary-fixed-variant: '#3d4853'
  background: '#faf8ff'
  on-background: '#001944'
  surface-variant: '#d9e2ff'
typography:
  display-lg:
    fontFamily: Be Vietnam Pro
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Be Vietnam Pro
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Be Vietnam Pro
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.015em
  headline-lg-mobile:
    fontFamily: Be Vietnam Pro
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Be Vietnam Pro
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Be Vietnam Pro
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  title-md:
    fontFamily: Be Vietnam Pro
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Be Vietnam Pro
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 26px
  body-md:
    fontFamily: Be Vietnam Pro
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
  body-sm:
    fontFamily: Be Vietnam Pro
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: Be Vietnam Pro
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-md:
    fontFamily: Be Vietnam Pro
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Be Vietnam Pro
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 14px
    letterSpacing: 0.03em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 1rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style
The design system pairs academic authority with next-generation institutional agility, tailored specifically for the modern university ecosystem. Built for faculty, administration, and students, the visual language communicates institutional prestige, clarity, and friction-free digital interaction.

The aesthetic philosophy balances **Modern Corporate Precision** with **Atmospheric Glassmorphism**. Layouts use crisp surfaces set against tinted ambient gradients, delicate translucent overlays, and deliberate accent lighting. Interfaces feel scholarly yet contemporary, replacing dense bureaucratic portals with spacious, legible dashboards and responsive interactive workflows.

## Colors
The color hierarchy is anchored by deep maritime blues and energetic institutional accents:
- **Primary Navy (`#1B4389` & `#0F2B5C`)**: Represents academic depth, institutional rigor, and foundational navigation chrome. `#0F2B5C` governs high-contrast headers, deep primary surfaces, and top-tier structural bars.
- **Accent Orange (`#F37021` & `#E05D10`)**: High-visibility energetic accents reserved for primary action triggers, key metric highlights, pending notifications, and contextual system alerts.
- **Atmospheric Icy Blues (`#F0F6FF` & `#E2EDFB`)**: Ambient canvas backdrops, glassmorphic card fills, hover highlights, and tonal grouping surfaces.
- **Crisp White (`#FFFFFF`)**: Foreground base cards, content modules, and form inputs providing maximum clarity against icy tinted canvases.

### Role Badge Color Matrix
- **Admin**: `#0F2B5C` surface with `#FFFFFF` text or neutral tinted boundary.
- **QL Khoa (Faculty Dean / Department Management)**: Deep navy `#1B4389` text with `#E2EDFB` fill and soft blue border.
- **Giang vien (Lecturers)**: Deep teal-navy tint with high-order contrast for instructional operations.
- **Sinh vien (Students)**: `#F37021` soft fill (`rgba(243, 112, 33, 0.12)`) paired with `#E05D10` active text for vibrant status distinction.

## Typography
**Be Vietnam Pro** is used across all typographic hierarchies, ensuring native, fluid rendering for Vietnamese diacritics and bilingual administrative interfaces.

Typographic hierarchy relies on weight shifts (`400`, `600`, `700`) rather than extreme font sizes. Headlines carry tight negative tracking (`-0.01em` to `-0.02em`) to maintain editorial compactness in complex dashboards, while micro-labels and role chips feature slight positive tracking (`+0.02em` to `+0.03em`) for instant legibility in scannable data grids.

## Layout & Spacing
The layout follows a fluid-responsive 12-column grid system anchored to a base 8px increment (using 4px increments for sub-element alignment).

### Breakpoints & Reflow
- **Desktop (≥1200px)**: 12 columns, 24px gutters, fixed-width collapsible navigation sidebar (260px wide), 32px safe canvas margins.
- **Tablet (768px – 1199px)**: 8 columns, 20px gutters, 24px canvas margins. Navigation collapses to an icon rail or contextual modal sheet.
- **Mobile (≤767px)**: 4 columns, 16px gutters, 16px margins. Content cards stack vertically into 1-column layouts; role-switch bars translate into a horizontal snap-scrolling ribbon or compact selector dropdown.

## Elevation & Depth
Elevation leverages **soft ambient shadows** balanced with **frosted glass overlays** over `#F0F6FF` background planes:

- **Level 0 (Flat Canvas)**: Pure canvas background (`#F0F6FF`) or muted tonal sections.
- **Level 1 (Default Glass Surface)**: Translucent white (`rgba(255, 255, 255, 0.82)`), backed by a `backdrop-filter: blur(12px)`, framed with a 1px boundary (`rgba(226, 237, 251, 0.8)`), and finished with an ultra-soft blue-tinted drop shadow: `0 4px 20px -2px rgba(15, 43, 92, 0.04)`.
- **Level 2 (Hover & Elevated Modules)**: Solid `#FFFFFF` or elevated glass (`rgba(255, 255, 255, 0.92)`), `backdrop-filter: blur(16px)`, shadow: `0 10px 30px -4px rgba(15, 43, 92, 0.08)`.
- **Level 3 (Modals, Overlays, Contextual Popovers)**: Opaque `#FFFFFF` base, boundary `rgba(27, 67, 137, 0.12)`, shadow: `0 20px 40px -8px rgba(15, 43, 92, 0.16)`.

## Shapes
A roundedness factor of `2` provides a polished, approachable silhouette across all interactive surfaces:
- Default elements (cards, containers, standard dialogs): `rounded-lg` (`1rem` / `16px`).
- Input controls, textareas, and modal frames: `rounded-xl` (`1.5rem` / `24px`), establishing comfortable touch targets and a signature curved styling.
- Role badges, chip selectors, and standard buttons: Full pill geometry (`rounded-full` / `9999px`) to maintain clear interactive delineation against structural rectangles.

## Components

### Buttons
- **Primary Action**: Solid `#F37021` transitioning to `#E05D10` on hover, white typography (`label-lg`), pill shape (`rounded-full`), `0.75rem 1.5rem` padding. Subtle orange aura on hover (`0 4px 14px rgba(243, 112, 33, 0.35)`).
- **Secondary (Institutional)**: Solid deep navy `#1B4389` with white text; transitions to `#0F2B5C` on hover.
- **Tertiary / Ghost**: Transparent fill, 1px border (`#E2EDFB`), `#1B4389` text, background transitions to `rgba(226, 237, 251, 0.5)` on hover.

### Role Selection Badges & Chips
- Fully rounded pills (`rounded-full`) displaying a leading status dot (6px) or role icon.
- Interactive states feature a 200ms ease-out transition. Active tabs use a `#0F2B5C` or `#F37021` background fill with contrasting white text; inactive roles carry a subtle `#E2EDFB` fill, `#1B4389` text, and border of `rgba(27, 67, 137, 0.15)`.

### Form Inputs
- Built on `rounded-xl` (`1.5rem` / `24px`) bounding shapes.
- Base background: Pure `#FFFFFF` with 1px border in `#E2EDFB`.
- Height: 48px for standard single-line fields.
- Focus state: Border smoothly shifts to `#1B4389` with a subtle outer glow ring (`box-shadow: 0 0 0 4px rgba(27, 67, 137, 0.12)`). Transition speed: 150ms.
- Placeholder text in muted `#0F2B5C` at 50% opacity.

### Cards
- Designed with subtle glassmorphism: `backdrop-filter: blur(12px)`, background `rgba(255, 255, 255, 0.85)`, border `1px solid rgba(226, 237, 251, 0.9)`, and `rounded-lg` (16px) or `rounded-xl` (24px).
- Internal layout padding strictly bounded by `space-lg` (24px).

### Checkboxes & Radios
- Crisp 20px controls with a 1.5px border in `#1B4389`.
- Checked state: `#1B4389` fill with a sharp white checkmark or center pip; optional active focus ring matching the orange accent (`rgba(243, 112, 33, 0.2)`).

### Academic Portals Specials (Schedule & Grade Tables)
- Tabular row strips alternate between pure `#FFFFFF` and translucent `#F0F6FF`.
- Table header row anchored with `#0F2B5C` typography over an `#E2EDFB` surface strip, separated by micro-divider borders (`1px solid rgba(27, 67, 137, 0.08)`).