---
name: design-system-path-of-exile-2
description: Creates implementation-ready design-system guidance with tokens, component behavior, and accessibility standards. Use when creating or updating UI rules, component specifications, or design-system documentation.
---

<!-- TYPEUI_SH_MANAGED_START -->

# Path of Exile 2

## Mission
Deliver implementation-ready design-system guidance for Path of Exile 2 that can be applied consistently across my interfaces.

## Brand
- Product/brand: Path of Exile 2
- URL: https://pathofexile2.com/
- Audience: online shoppers and consumers
- Product surface: e-commerce storefront

## Style Foundations
- Visual style: structured, accessible, implementation-first
- Main font style: `font.family.primary=FontinRegular`, `font.family.stack=FontinRegular, Verdana, Arial, Helvetica, sans-serif, serif`, `font.size.base=13.3333px`, `font.weight.base=400`, `font.lineHeight.base=normal`
- Typography scale: `font.size.xs=0px`, `font.size.sm=13.33px`, `font.size.md=16px`, `font.size.lg=20px`, `font.size.xl=24px`, `font.size.2xl=32px`, `font.size.3xl=40px`, `font.size.4xl=48px`
- Color palette: `color.text.primary=#9d9d9d`, `color.text.secondary=#8c8c8c`, `color.text.tertiary=#837053`, `color.text.inverse=#f1e4c2`, `color.surface.base=#000000`
- Spacing scale: `space.1=4px`, `space.2=11.2px`, `space.3=16px`, `space.4=20px`, `space.5=26.56px`, `space.6=28.45px`, `space.7=32px`, `space.8=33.2px`
- Radius/shadow/motion tokens: `radius.xs=50px`

## Accessibility
- Target: WCAG 2.2 AA
- Keyboard-first interactions required.
- Focus-visible rules required.
- Contrast constraints required.

## Writing Tone
concise, confident, implementation-focused

## Rules: Do
- Use semantic tokens, not raw hex values in component guidance.
- Every component must define required states: default, hover, focus-visible, active, disabled, loading, error.
- Responsive behavior and edge-case handling should be specified for every component family.
- Accessibility acceptance criteria must be testable in implementation.

## Rules: Don't
- Do not allow low-contrast text or hidden focus indicators.
- Do not introduce one-off spacing or typography exceptions.
- Do not use ambiguous labels or non-descriptive actions.

## Guideline Authoring Workflow
1. Restate design intent in one sentence.
2. Define foundations and tokens.
3. Define component anatomy, variants, and interactions.
4. Add accessibility acceptance criteria.
5. Add anti-patterns and migration notes.
6. End with QA checklist.

## Required Output Structure
- Context and goals
- Design tokens and foundations
- Component-level rules (anatomy, variants, states, responsive behavior)
- Accessibility requirements and testable acceptance criteria
- Content and tone standards with examples
- Anti-patterns and prohibited implementations
- QA checklist

## Component Rule Expectations
- Include keyboard, pointer, and touch behavior.
- Include spacing and typography token requirements.
- Include long-content, overflow, and empty-state handling.

## Quality Gates
- Every non-negotiable rule must use "must".
- Every recommendation should use "should".
- Every accessibility rule must be testable in implementation.
- Prefer system consistency over local visual exceptions.

<!-- TYPEUI_SH_MANAGED_END -->
