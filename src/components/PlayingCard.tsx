import { SUIT_LABELS, getCard } from '../engine/deck';
import type { CardIndex } from '../engine/types';
import { SuitIcon } from './SuitIcon';

interface PlayingCardProps {
  cardIndex: CardIndex | null;
  size?: 'sm' | 'md' | 'lg';
  faceDown?: boolean;
  active?: boolean;
  emptyLabel?: string;
  equityPct?: number | null;
  onClick?: () => void;
  onPeekStart?: () => void;
  onPeekEnd?: () => void;
  className?: string;
  ariaLabel?: string;
}

export function PlayingCard({
  cardIndex,
  size = 'md',
  faceDown = false,
  active = false,
  emptyLabel = 'Tap',
  equityPct = null,
  onClick,
  onPeekStart,
  onPeekEnd,
  className = '',
  ariaLabel,
}: PlayingCardProps) {
  if (cardIndex === null) {
    return (
      <button
        type="button"
        className={`empty-card-slot ${className}`.trim()}
        data-size={size}
        data-active={active ? 'true' : 'false'}
        onClick={onClick}
        aria-label={ariaLabel ?? emptyLabel}
      >
        <span>{emptyLabel}</span>
      </button>
    );
  }

  const card = getCard(cardIndex);

  if (faceDown) {
    return (
      <button
        type="button"
        className={`playing-card ${className}`.trim()}
        data-size={size}
        data-facedown="true"
        data-active={active ? 'true' : 'false'}
        onClick={onClick}
        onPointerDown={() => onPeekStart?.()}
        onPointerUp={() => onPeekEnd?.()}
        onPointerLeave={() => onPeekEnd?.()}
        onPointerCancel={() => onPeekEnd?.()}
        onBlur={() => onPeekEnd?.()}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            onPeekStart?.();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            onPeekEnd?.();
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
        aria-label={ariaLabel ?? 'Hidden card (hold to peek)'}
      >
        <span className="playing-card-suit-text">TRUCO</span>
        <span aria-hidden="true" style={{ fontSize: '1.1rem', opacity: 0.55 }}>
          ✦
        </span>
        <span className="playing-card-suit-text">HOLD</span>
      </button>
    );
  }

  const iconSize = size === 'sm' ? 14 : size === 'lg' ? 24 : 20;

  return (
    <button
      type="button"
      className={`playing-card ${className}`.trim()}
      data-size={size}
      data-facedown="false"
      data-active={active ? 'true' : 'false'}
      onClick={onClick}
      aria-label={ariaLabel ?? card.fullName}
    >
      <span className="playing-card-num">{card.number}</span>
      <SuitIcon suit={card.suit} size={iconSize} />
      {size !== 'sm' && (
        <span className="playing-card-suit-text">{SUIT_LABELS[card.suit]}</span>
      )}
      {equityPct !== null && (
        <span className="card-equity-badge">{Math.round(equityPct * 100)}%</span>
      )}
    </button>
  );
}
