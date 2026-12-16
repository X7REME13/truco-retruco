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

        <h3>4. Layout, Drag-and-Drop Card Sliding &amp; 2-Party Call Dialogue</h3>
        <ul>
          <li>
            <strong>Top-to-Bottom Play Flow:</strong> Live Win Probability
            hero (with <em>No Mentiroso / Mentiroso</em> toggle &amp; pot-odds
            banner) sits at the top, followed by the always-visible{' '}
            <strong>Contador de Truco</strong> matchstick scoreboard + 3-trick{' '}
            <strong>Table</strong> (and live 2-party <strong>Calls</strong>{' '}
            drawer), your <strong>#1 / #2 / #3 Hand</strong> drop zone, and the
            full <strong>40-card Spanish deck</strong> at the bottom.
          </li>
          <li>
            <strong>Slide Cards Upward (Pointer Drag + Tap Fallback):</strong>{' '}
            Touch or click any card in the 4&times;10 deck and slide it upward
            into slot <strong>#1/#2/#3</strong> or straight onto a{' '}
            <strong>Primera / Segunda / Tercera</strong> table slot—or slide
            from My Hand onto the table. Quick taps still assign or quick-play
            immediately, with Undo support.
          </li>
          <li>
            <strong>2-Party Truco &amp; Envido Dialogue:</strong> Explicitly
            tracks who sang (<em>Yo canto</em> vs <em>Rival canta</em>), whose
            turn it is to answer (<em>Quiero</em> / <em>No Quiero</em> / legal
            raises), who holds <em>el quiero</em> for Retruco/Vale Cuatro, and
            live <em>Falta Envido</em> stakes.
          </li>
          <li>
            <strong>Flex (Tabletop) &amp; Book (Dual-Pane) + Privacy:</strong>{' '}
            Foldable split puts <strong>only public information</strong>{' '}
            (matchstick scoreboard + face-up table cards, with 180&deg; Flip in
            Flex) on the public pane. Unplayed cards stay masked when{' '}
            <em>Hide</em> is on (tap or hold <em>Peek 3s</em> to glimpse),{' '}
            <em>Stealth</em> dims bright win gauges, and <strong>Cover</strong>{' '}
            (<code>Esc</code>) switches to a decoy scoreboard.
          </li>
        </ul>
      </div>
    </dialog>
  );
}
