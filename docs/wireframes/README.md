# Wireframes

Low-fidelity wireframes for Slop Bowl Club. They show layout and flow, not visual style: grey boxes stand in for art, and the orange is only an accent for calls to action and callouts. The numbered callouts on each screen match the notes beside it.

- Source: [wireframes.html](wireframes.html) (open in a browser; one section per screen)
- Renders: [png/](png/) (2x, exported from the HTML with Playwright)
- Design: [../superpowers/specs/2026-11-30-slop-bowl-club-design.md](../superpowers/specs/2026-11-30-slop-bowl-club-design.md)

Mobile screens are 375 px wide; W14 is the 1280 px desktop builder. M2 screens (W15, W16) are not part of the first release.

## Flow

```mermaid
flowchart LR
  W01[W01 Landing] -->|Build a bowl| W02[W02 Base]
  W01 -->|Archetype card| W13[W13 Archetype page]
  W13 -->|Build this bowl| W03
  W02 --> W03[W03 Protein]
  W03 --> W05[W05 Veggies]
  W05 --> W06[W06 Sauce station]
  W02 -. Filters .-> W04[W04 Filters sheet]
  W04 -. What do these mean .-> W12[W12 Allergen legend]
  W06 -->|Done| W07[W07 Reveal]
  W07 --> W08[W08 Reveal: recipe, macros, grocery list]
  W07 -->|Share| W09[W09 Share outputs]
  W07 -->|Save| W11[W11 My bowls]
  W07 -->|Remix| W02
  W09 -. link opened by a friend .-> W10[W10 Shared link arrival]
  W10 -->|Remix| W02
  W11 -->|Open| W07
  W07 -. M2 publish .-> W16[W16 Published bowl + spoons]
  W15[W15 M2 Feed] --> W16
```

## Screens

| # | Screen | Route | Design section |
|---|---|---|---|
| W01 | Landing | `/` | Experience > Layout, First visit |
| W02 | Builder: Base step, first visit | `/build` | Steps and selection rules, First visit |
| W03 | Protein picked, portion set | `/build` | Cards and portions, Portions and grams |
| W04 | Filters sheet | `/build` (sheet) | Diet and allergens |
| W05 | Veggies: limit reached | `/build` | Steps and selection rules |
| W06 | Sauce station | `/build` (sheet) | Sauce station |
| W07 | Reveal (top) | `/build` | Reveal, Reveal action grouping |
| W08 | Reveal (scrolled) | `/build` | Reveal, Portions and grams, Macro sanity |
| W09 | Share outputs | n/a | Sharing, Export render, Video export |
| W10 | Shared link arrival + invalid code | `/s/:code` | Sharing, Codec |
| W11 | My bowls + empty state | `/my` | Empty, loading and error states |
| W12 | Allergen legend | sheet / popover | Diet and allergens, Allergen tag contrast |
| W13 | Archetype page | `/bowls/:slug` | Catalog |
| W14 | Desktop builder | `/build` at 1280 | Layout |
| W15 | Feed (M2) | `/feed` | Community (M2) |
| W16 | Published bowl with spoons (M2) | `/b/:id` | Community (M2), Ranking |

![W01](png/w01.png)
![W02](png/w02.png)
![W03](png/w03.png)
![W04](png/w04.png)
![W05](png/w05.png)
![W06](png/w06.png)
![W07](png/w07.png)
![W08](png/w08.png)
![W09](png/w09.png)
![W10](png/w10.png)
![W11](png/w11.png)
![W12](png/w12.png)
![W13](png/w13.png)
![W14](png/w14.png)
![W15](png/w15.png)
![W16](png/w16.png)

## Re-exporting

Edit `wireframes.html`, then screenshot each `section.screen` at deviceScaleFactor 2 into `png/<id>.png` (Playwright, Chromium).
