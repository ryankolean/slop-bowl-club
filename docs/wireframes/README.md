# Wireframes

Low-fidelity wireframes for Slop Bowl Club. They show layout and flow, not visual style: grey boxes stand in for UI, food shows the placeholder photos and sauce bottles from `src/art/placeholders/` (uncut stand-ins, not final art), and the orange is only an accent for calls to action and callouts. The numbered callouts on each screen match the notes beside it.

- Source: [wireframes.html](wireframes.html) (open in a browser; one section per screen)
- Renders: [png/](png/) (2x, exported from the HTML with Playwright)
- Design: [../superpowers/specs/2026-11-30-slop-bowl-club-design.md](../superpowers/specs/2026-11-30-slop-bowl-club-design.md)

Mobile first: phone frames are 375 px wide and every rule starts there. F01-F03 set the layout system, F04 sets how photographed ingredients are built and layered, T01 and D01-D04 say how it stretches to tablet and desktop, and N01-N02 cover installing to the home screen and the later path to iOS and Android apps. M2 screens (W15, W16) are not part of the first release.

Groups:

- **Foundations (F):** zones and sizes, scroll behavior, phone sizes and thumb reach, ingredient art.
- **Screens (W01-W16):** the main path, one screen per state.
- **States and edge cases (W17-W20):** the Sauce step, editing from the bowl, component states, system states.
- **Gestures and motion (W21-W22):** touch gestures and frame-by-frame timing.
- **Tablet and desktop (T01, D01-D04).**
- **Install and native (N01-N02).**

## Flow

```mermaid
flowchart LR
  W01[W01 Landing] -->|Build a bowl| W02[W02 Base]
  W01 -->|Archetype card| W13[W13 Archetype page]
  W13 -->|Build this bowl| W03
  W02 --> W03[W03 Protein]
  W03 --> W05[W05 Veggies]
  W02 -. Filters .-> W04[W04 Filters sheet]
  W04 -. What do these mean .-> W12[W12 Allergen legend]
  W05 --> W17[W17 Sauce step]
  W17 -->|Open sauce station| W06[W06 Sauce station]
  W06 -->|Add to bowl| W17
  W17 -->|Reveal my bowl| W07[W07 Reveal]
  W03 -. tap a wedge .-> W18[W18 Edit from the bowl]
  W07 --> W08[W08 Reveal: recipe, macros, grocery list]
  W07 -->|Share| W09[W09 Share outputs]
  W07 -->|Save| W11[W11 My bowls]
  W07 -->|Remix| W02
  W09 -. link opened by a friend .-> W10[W10 Shared link arrival]
  W10 -->|Remix| W02
  W11 -->|Rebuild| W07
  W11 -. second save .-> N01[N01 Add to home screen]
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
| F01 | Mobile builder anatomy (zones, sizes) | `/build` | Mobile layout (375) |
| F02 | Grid scrolled: bowl collapses | `/build` | Mobile layout (375) |
| F03 | Phone sizes and thumb reach | all | Mobile layout (375) |
| F04 | Ingredient art (asset kit, bowl layers, portions, photo card) | n/a | Ingredient art, Catalog > Ingredient list |
| W17 | Sauce step, before and after a sauce | `/build` | Sauce station, Steps and selection rules |
| W18 | Edit from the bowl (wedge popover, filtered item) | `/build` | Bowl composition, Diet and allergens |
| W19 | Component states (cards, tabs, buttons) | n/a | Cards and portions |
| W20 | System states (loading, offline, no Web Share, toasts) | any | Empty, loading and error states |
| W21 | Gesture map | touch | Gestures |
| W22 | Motion storyboards (pick, Reveal, sauce) | n/a | Animation choreography, Motion vocabulary |
| T01 | Tablet portrait | `/build` | Layout |
| D01 | Desktop sauce station | `/build` | Layout, Sauce station |
| D02 | Desktop Reveal | `/build` | Layout, Reveal |
| D03 | Desktop landing and My bowls | `/`, `/my` | Layout |
| D04 | Desktop hover and keyboard | `/build` | Desktop and keyboard |
| N01 | Install to home screen | all | Install and native apps |
| N02 | Path to native apps | later | Install and native apps |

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
![F01](png/f01.png)
![F02](png/f02.png)
![F03](png/f03.png)
![F04](png/f04.png)
![W17](png/w17.png)
![W18](png/w18.png)
![W19](png/w19.png)
![W20](png/w20.png)
![W21](png/w21.png)
![W22](png/w22.png)
![T01](png/t01.png)
![D01](png/d01.png)
![D02](png/d02.png)
![D03](png/d03.png)
![D04](png/d04.png)
![N01](png/n01.png)
![N02](png/n02.png)

## Re-exporting

Edit `wireframes.html`, then screenshot each `section.screen` at deviceScaleFactor 2 into `png/<id>.png` (Playwright, Chromium).
