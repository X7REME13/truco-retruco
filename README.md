# Truco Retruco

A real-time 1v1 **Argentine Truco** hand tracker, exact Bayesian win-probability calculator, 2-party Truco/Envido call dialogue, touch drag-and-drop 40-card deck, foldable-phone split interface with multi-layered anti-peeking privacy controls, and prominent SVG matchstick (*fósforos*) **Contador de Truco**.

## Layout & Features

- **Top-to-Bottom Play Flow**:
  1. **Compact Single-Row `HeaderBar`**: *Mano* toggle (`Yo` / `Rival`), `+ Hand` rotation, `Hide` card masking, instant `Cover` (`Esc`), and settings shelf (`Auto`/`Flat`/`Flex`/`Book`, Stealth HUD, Reset Hand, Math & Rules).
  2. **Top — `BigProbHero` Live Win Probability**: Bold tabular `Yo XX%` vs `Rival YY%` matchup bar, Envido % badge, solver precision pill (`Exact` / `MC`), 1-tap `NO MENTIROSO` / `MENTIROSO` toggle with live Bayesian delta, pot-odds `QUIERO` / `NO QUIERO` banner, 1-click `Award +X & Next Hand` CTA, and monochrome Stealth HUD mode.
  3. **Second — Prominent `TrucoScoreboard` + `TableBoard` + `CallsDialogue`**:
     - **Always-Visible Matchstick Contador de Truco**: Wooden/felt *tablero* with *Malas* (0–15) and *Buenas* (16–30) SVG *fósforos*, `15`/`30` target toggle, quick `-1`/`+1`/`+2`/`+3` controls, undo, reset, editable names, and 1-click Truco/Envido point sync (side-by-side with Table on desktop, compactly stacked on mobile).
     - **3-Column Felt `TableBoard`**: Visual *Primera*, *Segunda*, and *Tercera* columns showing Rival cards on top, trick winner/status pill in the middle (`Yo Won`, `Rival Won`, `Parda`, `Next Turn`), and Yo cards on the bottom with live drop-zone highlighting.
     - **2-Party `CallsDialogue` Drawer**: Sits right beneath the Table with the live call headline in `<summary>` (auto-opens when any call is active or on desktop; 1 tap to toggle). Tracks who called (*Yo canto* vs *Rival canta*), whose turn it is to answer (*Quiero*, *No Quiero*, or legal raises), who holds *el quiero* for *Retruco* / *Vale Cuatro*, live *Falta Envido* stakes, and Envido showdown declarations (*points* or *Son buenas*).
  4. **Third — `MyHandDropZone` (#1, #2, #3)**: Three prominent hand slots right above the deck showing Envido score, per-card 1-ply equity %, face-down backs when masked, **Peek 3s** (hold or 3s tap), tap-to-quick-play on your turn, and upward drag to Table slots.
  5. **Fourth (Bottom) — `FullDeckGrid`**: All 40 Spanish cards (*Espada, Basto, Oro, Copa* × `1–7, 10–12`) visible at once without horizontal scrolling, paired with a Target mode strip and Hand Undo stack.
  6. **Collapsed `ThreatPanel` Drawer**: Unseen opponent threat cards and Envido point buckets tucked cleanly below the deck.

- **Pointer-Event Drag-and-Drop Card Sliding + Tap Fallback**:
  - Custom Pointer Events drag-and-drop (`useCardDragDrop` + `DragGhostCard`) lets you slide any card upward from the 40-card deck into `#1`/`#2`/`#3` or straight onto a *Primera* / *Segunda* / *Tercera* table slot, and slide cards from My Hand onto the Table.
  - Quick taps (`< 6 px` movement) continue to assign, remove, or quick-play immediately.

- **Exact Combinatorial Win Probability + Minimax Solver**:
  - Enumerates 100% of legal opponent 3-card combinations (`C(37,3) = 7,770` at the start of *Primera*, `630` after 1 card, `35` after 2) in real time (`<10 ms`), with deterministic seeded Monte Carlo fallback when both players have incomplete hands.
  - Encodes every Argentine Truco *Parda* rule and evaluates **1-ply Information-Set Move Equity** when it is your turn.

- **Foldable Phone Split & Anti-Peeking Privacy Suite**:
  - **Device Posture & Viewport Segments**: Automatically adapts to vertical **Flex** (tabletop 90° fold) and horizontal **Book** (side-by-side dual pane) postures via W3C Device Posture and Viewport Segments APIs, with manual overrides.
  - **Public / Private Screen Split**: In Flex and Book modes, the public pane displays **only public information** (compact *Contador de Truco* + read-only face-up *TableBoard*, with `180° Flip` in Flex), while the private pane holds `HeaderBar` → `BigProbHero` → `TableBoard` + `CallsDialogue` → `MyHandDropZone` → `FullDeckGrid` → `ThreatPanel`.
  - **Card Masking, Peek 3s, Stealth HUD & Cover (`Esc`)**: Mask unplayed cards (`Hide`), glimpse for 3s or while holding (`Peek 3s`), dim win gauges (`Stealth HUD`), or switch instantly to a full-screen decoy scoreboard (`Cover` / `Esc`).
  - **Full `F5` Session Persistence**: Current hand cards, trick placements, Envido/Truco calls, `Mentiroso` profile, hand undo stack, scoreboard, and UI/privacy preferences persist in `localStorage`.

## Scripts

```bash
npm install
npm run dev        # Start local Vite dev server
npm run typecheck  # Strict TypeScript check
npm test           # Run Vitest rules, Envido, call flow, persistence, and probability tests
npm run build      # Typecheck and build production bundle into dist/
```

## Architecture

- `src/engine/` — Pure zero-DOM TypeScript domain, rules, 2-party call flow helpers, zero-allocation minimax solver, Bayesian likelihoods, persistence, and probability engine.
- `src/hooks/` — `useCardDragDrop` (Pointer Events card sliding) and `useFoldablePosture` (W3C Device Posture & Viewport Segments).
- `src/components/` — Accessible, container-query responsive React UI components (`BigProbHero`, `TrucoScoreboard`, `TableBoard`, `CallsDialogue`, `MyHandDropZone`, `FullDeckGrid`, `DragGhostCard`, `HeaderBar`, `ThreatPanel`, `CoverOverlay`, `MathModal`).
- `src/styles/` — Layered modern CSS (`@layer reset, tokens, layout, components`) across `tokens.css`, `layout.css`, `components.css`, `board-hero.css`, `calls.css`, and `deck-dnd.css`.

## Deployment (GitHub Pages)

- **Live URL:** https://x7reme13.github.io/truco-retruco/
- Pushes to `main` automatically run unit tests, build with `base: '/truco-retruco/'`, add `.nojekyll`, and publish `dist/` to the `gh-pages` branch via [deploy.yml](.github/workflows/deploy.yml).
