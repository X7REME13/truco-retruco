# Truco Retruco

A real-time 1v1 **Argentine Truco** hand tracker, exact Bayesian win-probability calculator, call analyzer, foldable-phone split interface with multi-layered anti-peeking privacy controls, and authentic matchstick (*fósforos*) **Contador de Truco**.

## Features

- **Exact Combinatorial Win Probability + Minimax Solver**:
  - Enumerates 100% of legal opponent 3-card combinations (`C(37,3) = 7,770` at the start of Primera, `630` after 1 card, `35` after 2) in real time (`<10 ms`), with deterministic seeded Monte Carlo fallback when both players have incomplete hands.
  - Encodes every Argentine Truco *Parda* rule and evaluates **1-ply Information-Set Move Equity** when it is your turn so probabilities reflect realistic imperfect-information play.
- **Bayesian `NO MENTIROSO` / `MENTIROSO` Opponent Profiling**:
  - Tracks **Envido** (*Envido, Envido-Envido, Real Envido, Falta Envido*) and **Truco** (*Truco, Retruco, Vale Cuatro*) calls, accepts/rejects, and post-showdown Envido declarations (*declared points* or *Son buenas*).
  - Computes Raw, Honest (*No Mentiroso*), and Bluffer (*Mentiroso*) posteriors simultaneously in a single pass, plus exact pot-odds `QUIERO` / `NO QUIERO` break-even recommendations.
- **Foldable Phone, Zero-Drag Pad & Anti-Peeking Privacy Suite**:
  - **Zero-Drag 2-Tap Card Pad**: Select one of the 4 suit tabs (*Espada, Basto, Oro, Copa*) and tap the card number in a thumb-friendly 5×2 grid — no horizontal matrix scrolling or dragging.
  - **Collapsible `<details>` Drawers + GlanceBar**: Vital live win odds, Envido %, `Mentiroso / No Mentiroso` toggle, compact 3-card hand, and 3-trick strip remain visible at the top, while secondary controls tuck into accessible native `<details>` drawers.
  - **Device Posture & Viewport Segments**: Automatically detects vertical **Flex** (tabletop 90° fold) and horizontal **Book** (side-by-side dual pane) postures via the W3C Device Posture API, Viewport Segments API, and CSS `vertical/horizontal-viewport-segments` media queries, with manual overrides (`Auto`, `Flat`, `Flex`, `Book`).
  - **Public / Private Screen Split**: In Flex and Book modes, the top/left pane displays **only public information** (matchstick scoreboard + face-up table cards, with a `180° Flip` toggle for tabletop face-out scoring), while your hand, pad, probabilities, and *Mentiroso* controls remain shielded in the bottom/right pane.
  - **Card Masking + Peek 3s**: Unplayed hand cards stay face-down on dark low-glare card backs and are hidden from the pad until you hold to peek or tap **Peek 3s** for an auto-hiding 3-second glimpse.
  - **Stealth HUD & One-Tap Cover (`Esc`)**: Collapse bright win meters to a low-contrast monochrome strip, or trigger an instant full-screen decoy **Contador de Truco**.
  - **Full `F5` Session Persistence**: All current hand cards, trick placements, Envido/Truco calls, `Mentiroso` profile, undo stack, scoreboard, and privacy/foldable preferences persist automatically in `localStorage` across page reloads.
- **Matchstick Contador de Truco**:
  - Classic *Malas* (0–15) and *Buenas* (16–30) SVG *fósforos* scoreboard with 15/30 target switch, editable player names, undo, `localStorage` persistence, and 1-click point sync.

## Scripts

```bash
npm install
npm run dev        # Start local Vite dev server
npm run typecheck  # Strict TypeScript check
npm test           # Run Vitest rules, Envido, and probability unit tests
npm run build      # Typecheck and build production bundle into dist/
```

## Architecture

- `src/engine/` — Pure zero-DOM TypeScript domain, rules, zero-allocation minimax solver, Bayesian likelihoods, and probability engine.
- `src/hooks/useFoldablePosture.ts` — W3C Device Posture & Viewport Segments hook.
- `src/components/` — Accessible, container-query responsive React UI components and matchstick scoreboard.
- `src/styles/` — Layered modern CSS (`@layer reset, tokens, layout, components`) with logical properties, safe-area insets, and `prefers-reduced-motion` support.

## Deployment (GitHub Pages)

- **Live URL:** https://x7reme13.github.io/truco-retruco/
- Pushes to `main` automatically run unit tests, build with `base: '/truco-retruco/'`, add `.nojekyll`, and publish `dist/` to the `gh-pages` branch via [deploy.yml](.github/workflows/deploy.yml).

