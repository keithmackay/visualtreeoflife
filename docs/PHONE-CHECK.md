# Phone check: tours, Surprise me and "How are they related?"

Driven in headless Chromium with an emulated iPhone 13 (390 x 844) and a small Android size (360 x 640), against the dev server, in all four looks (steampunk, notebook, modern, atomic), with screenshots looked at. A 1400 px desktop was checked for steampunk afterwards. The scratch scripts were throwaway and are not in the repository.

Result key: **pass** (nothing wrong), **fixed** (was wrong, now right), **still wrong**.
Where a row says "all four looks" the same result was seen in each look; the looks differ in colour and type, not in layout.

| # | Step | Result | What was wrong, and what was done |
| --- | --- | --- | --- |
| 1a | Menu > Tours: the list | pass | Fit the width and every choice was already tall; the panel now sits 8 px from the edges and choices have a 44 px minimum. |
| 1b | Starting a tour; every stop of "Your own address" (7) and "Whales are mammals" (5); Back / Next / Exit; progress dots; finishing | fixed | The caption (about half the screen) covered the taxon it was about: at stop 1 Eukaryota was entirely behind it. Now, on a phone, the camera lifts the taxon into the part of the tree left above the caption (`cameraLift` in `src/features/phone/frame.ts`). Buttons were 34 px tall, now 44 px. Every stop of both tours (7 and 5 stops) was walked in all four looks at both sizes (8 runs), measuring that the selected taxon is not under the caption, the caption ends above the tab bar and the three buttons are 44 px; screenshots of several were looked at. On 360 x 640 a long stop pushed the buttons off the card; now only the text scrolls inside the card and the buttons and dots always show. Each stop starts at the top of its text. Text is 15 px. The caption sits above the tab bar (bottom edge 8 px above it) in every look. |
| 1c | Starting a tour from the Card tab | fixed | The menu and caption live over the tree, so on the Card tab they were drawn invisibly. Starting a tour, opening the list or Surprise me now switches to the Tree tab first. |
| 2 | Menu > Surprise me: the hook card; the visitor sees the tree | fixed | The organism was just above the card (no overlap, but tight); it is now lifted the same way. The tree, not the Card tab, is what shows (also from the Card tab, see 1c). The Card tab gets its usual dot for the new taxon. |
| 3a | How are they related?: the pickers panel | fixed | Fit the width already. Fields and buttons are now 44 px tall with 16 px text (iOS zooms in on a field smaller than that). Matches are 48 px rows in a list capped at 30% of the screen height, and the example pairs hide while matches are listed. Focusing a field scrolls it to the top of the panel so the matches sit above the keyboard. |
| 3b | Example pairs | fixed | All five pairs were played to the end in all four looks at both sizes (8 runs): each draws its route, ends on the tree with the button and the Card tab dot, and opens the card. My first edit hid the pairs whenever a field had focus, which is always; caught while driving and changed to hide them only while matches are listed. Pills are 40 px tall. |
| 3c | The animation: route on screen, camera follows | pass / fixed | The camera follows the marker at 0.5x or more and the route is on screen throughout. The words at the shared group ("Both are eukaryotes...") were centred and ran off the left edge of the screen when the shared group is near the root; on a phone they now start at the ring and run right. |
| 3d | The result card (Card tab): is the visitor told? | fixed | Nothing said so: the journey ended on an overview of the tree and the card was on the other tab. Now, on a phone, a button "See how they are related" appears over the tree (bottom right, clear of the legend and the tab bar) and the Card tab shows its dot; tapping either opens the card. The result card also leads the Card tab, above the taxon's own card. The app does not switch tabs by itself, so the visitor can look at the route first. |
| 3e | Clear / swap / replay | fixed | Buttons are now 44 px tall. Replay and Swap are on the Card tab, so they now switch to the Tree tab to show the journey, then offer the button above again (covered by a unit test that plays from the card tab; not driven by hand). Clear removes the button. |
| 3f | A shared link `#relate=a,b` opened cold | pass | Starts on the tree, plays, ends with the button and the dot. |
| 4 | Panels and cards against the legend, breadcrumbs, tab bar | pass / fixed | The tours list and the pickers panel now leave 8 px at the sides and sit over the breadcrumbs (they are modal-like and close on choosing). The caption, Skip and the new button all end above the tab bar and do not touch the folded legend (bottom left). |

## Desktop (1400 x 850, steampunk)

Tours caption: 560 px wide, centred, as before. Relate: the result card appears in the side column, no "See how they are related" button, the label stays centred over the ring. All phone rules are inside `@media (max-width: 760px)` or gated on `matchMedia('(max-width: 760px)')`.

## What changed

- `src/features/phone/frame.ts` (new, with tests): `isPhone`, `showTreeView`, `cameraLift`, `anchorX`. Features read the media query and `data-view`; none imports `phone.ts`.
- `src/features/tours.ts` / `.css`: camera lift, switch to the tree, compact caption, 44 px buttons, text-only scrolling.
- `src/features/relate.ts` / `.css`: switch to the tree, the result button and dot, label anchoring, scroll the focused field up, phone sizes, card first.
- Tests beside each (`tours.test.ts`, `relate.test.ts`, `phone/frame.test.ts`).

## Could not fix, or not verified

- **The on-screen keyboard.** Headless Chromium does not open one, so "the results stay usable above the keyboard" is by reasoning (short list, field scrolled to the top of the panel, examples hidden), not seen. Worth a try on a real phone.
- **The end of a journey is not the whole route on a phone.** It rests on the shared group at zoom 0.82 (names readable), so the two ends may be off screen until the visitor pans; desktop still fits the whole route.
- **`phone.ts` keeps its own tab dot.** The new button adds `has-news` to the Card tab directly; `phone.ts` clears it when the tab is opened. A shared event would be tidier.
- **`anchorX` duplicates the rule in `TreeView.centerOn`** for where a taxon sits across the stage; if that rule changes, change it there too (the test pins the current values).

## Also seen, not changed

- **Wording in the result sentence:** "Both are molluscses" / "animalses" (the plural of a group name is built by adding "es"). It is in `relate/story.ts`'s output and reads oddly on any screen; not a phone problem, so left for its own task.
- **Card-tab starts:** from the Card tab, Tours, Surprise me and the pickers panel each switched to the Tree tab and showed (driven in steampunk on the iPhone size and atomic on Android; unit tested).
- **Clearing:** clearing a relationship from the Tree tab removes the button and the Card tab dot.
