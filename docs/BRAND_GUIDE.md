# The Good Cart brand guide

The Good Cart takes its cues from Wildwood Consulting's visual language (deep forest greens, warm paper, a restrained brass accent, a literary serif paired with a precise grotesk) and makes it its own. The Good Cart does not use or adapt the Wildwood logo.

## Idea

A trusted friend who happens to know every good deal. Calm, editorial and practical. We earn attention by being useful, not loud.

## Logo system

The mark is a fine-line shopping cart carrying a ring, with a brass dot at its center: a cart holding one good thing. All files are in `public/brand/` (text converted to outlines, so no fonts are needed). An overview page lives at `/brand` (unlisted).

| File | Use |
|---|---|
| `logo-horizontal.svg` | Default. Site header, documents, partner decks. |
| `logo-stacked.svg` | Square-ish spaces: social headers, merch, print. |
| `mark.svg` | When the name is already present nearby, or space is tight. |
| `*-reversed.svg` | On Deep Forest or photography. |
| `*-mono-black.svg` / `*-mono-white.svg` | One-color printing, embossing, partner co-branding. |
| `favicon.svg`, `app-icon.svg/png`, `apple-touch-icon.png` | Browser and device icons (heavier stroke for small sizes). |
| `social-avatar.svg/png` | Social profile images (circle-safe). |
| `newsletter-logo.svg/png` | Email header on Deep Forest. |
| `og-default.jpg` | Default link-share image (1200×630), graded lifestyle photo with logo and tagline. |

**Clear space:** keep space equal to the cart's ring diameter on all sides.
**Minimum size:** horizontal logo 120 px / 30 mm wide; mark alone 20 px / 6 mm.

**Don't:** recolor the mark outside the palette, add effects or shadows, stretch or rotate, put the full-color logo on busy photography, rebuild the wordmark in another font, or place the brass dot anywhere but the ring's center.

## Color

| Name | Hex | Role |
|---|---|---|
| Deep Forest | `#1F3329` | Primary. Header and footer bands, headlines, body text on Paper. |
| Forest | `#2E4A3D` | Buttons, links, active states. |
| Brass | `#B08D57` | Accent only: rules, the cart's dot, small highlights. Use sparingly; never for body text. |
| Paper | `#ECE7DC` | Page backgrounds and reversed type. |

Supporting neutrals (ink, muted grey-green, lines) and an alert red are defined as CSS variables in `src/app/globals.css`. Text color pairs meet WCAG AA. Category colors are used only as small accents to tell categories apart.

## Type

- **Spectral** (serif): headlines, deal titles, editorial. Weights 400–600, italic for the occasional emphasis ("*Save well.*").
- **Space Grotesk** (sans): navigation, labels, prices, codes, buttons, body interface text.
- Eyebrows: Space Grotesk 500, uppercase, wide tracking (0.24–0.32em), brass.

Both are free Google Fonts, loaded with `next/font` (self-hosted, no layout shift).

## Voice

- Clear first, clever never at the expense of clear. "20% off sitewide" beats "Unbelievable savings!"
- Honest about what we know: "Not yet verified", "Ends Dec 1", "Demo data". No fake urgency, no invented scarcity.
- Warm and plain-spoken. Full sentences, short paragraphs, no exclamation marks in headlines.
- Disclose openly: "We may earn a commission when you shop through our links. It never changes your price."

## Photography

Natural light, real homes and hands, warm tones that sit well against Paper. Avoid generic stock smiles and heavy filters. The hero currently uses an illustrated fallback; set a licensed photo in **Admin → Homepage**.
