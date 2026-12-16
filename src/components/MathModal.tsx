import { useEffect, useRef } from 'react';

interface MathModalProps {
  open: boolean;
  onClose: () => void;
}

export function MathModal({ open, onClose }: MathModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="math-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      aria-labelledby="math-modal-title"
    >
      <div className="math-dialog-body">
        <div className="section-head">
          <h2 id="math-modal-title" style={{ color: 'var(--gold)' }}>
            Engine Math &amp; Foldable Anti-Peek Guide
          </h2>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>

        <h3>1. Exact Combinatorial Enumeration + Minimax Solver</h3>
        <p>
          With 40 Spanish cards and your 3 cards known, there are at most{' '}
          <code>C(37, 3) = 7,770</code> possible opponent hands (dropping to{' '}
          <code>630</code> after 1 opponent card and <code>35</code> after 2).
          The engine enumerates 100% of legal worlds in real time (&lt;10 ms)
          and solves every remaining trick sequence using exact minimax play
          with all Argentine <strong>Parda</strong> rules. When it is your turn,
          reported odds use <strong>1-ply Information-Set Move Equity</strong>{' '}
          so cards are evaluated without peeking at hidden opponent holdings.
        </p>

        <h3>2. Bayesian Inference: NO MENTIROSO vs MENTIROSO</h3>
        <p>
          Observed Envido/Truco calls re-weight every candidate opponent hand via
          Bayes&apos; theorem:
        </p>
        <ul>
          <li>
            <strong>NO MENTIROSO (Honest):</strong> Steep monotonic likelihood
            curves centered at strong thresholds (e.g., Envido &ge; 26, Real
            Envido &ge; 29, Retruco strength &ge; 0.68) with a 1.5–5% bluff floor.
          </li>
          <li>
            <strong>MENTIROSO (Bluffer):</strong> Wider value calling range plus
            explicit polarized bluff mass on air Envido (&le; 7) and weak Truco
            hands (&lt; 0.32), reflecting players who bluff with weak cards.
          </li>
          <li>
            <strong>Hard Envido Filters:</strong> Entering exact declared points
            or <em>Son buenas</em> filters out every inconsistent hand.
          </li>
        </ul>

        <h3>3. Pot-Odds Decision Thresholds</h3>
        <p>
          Accepting (<em>Quiero</em>) worth <code>A</code> points over folding (
          <em>No Quiero</em>) losing <code>R</code> points breaks even at{' '}
          <code>p* = (A - R) / (2A)</code>: Truco <strong>25.0%</strong>,
          Retruco <strong>16.7%</strong>, Vale Cuatro <strong>12.5%</strong>,
          Real Envido <strong>33.3%</strong>.
        </p>

        <h3>4. Foldable Phone, 2-Tap Pad &amp; Anti-Peeking Privacy</h3>
        <ul>
          <li>
            <strong>Zero-Drag 2-Tap Card Pad:</strong> Tap one of the 4 suit
            tabs (<em>Espada, Basto, Oro, Copa</em>) and then tap the card
            number in the 5&times;2 grid — zero horizontal scrolling or dragging.
          </li>
          <li>
            <strong>Flex (Tabletop) &amp; Book (Dual-Pane):</strong> Splits
            the screen across the physical hinge. The top/left pane shows{' '}
            <strong>only public information</strong> (Contador de Truco +
            face-up table cards, with 180&deg; Flip for tabletop use). Your
            private hand, probability HUD, and <em>Mentiroso</em> controls stay
            shielded in the bottom/right pane.
          </li>
          <li>
            <strong>Hide Cards + Peek 3s:</strong> Unplayed cards stay face-down
            and masked in the pad. Tap <em>Peek 3s</em> for a 3-second glimpse
            that auto-hides, or press and hold to peek until release.
          </li>
          <li>
            <strong>Stealth &amp; Cover (Esc):</strong> Stealth collapses bright
            win gauges to a low-glare strip; <strong>Cover</strong> instantly
            replaces the entire screen with a decoy matchstick scoreboard.
          </li>
        </ul>
      </div>
    </dialog>
  );
}
