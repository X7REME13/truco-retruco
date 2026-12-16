import type { Suit } from '../engine/types';

interface SuitIconProps {
  suit: Suit;
  size?: number;
}

export function SuitIcon({ suit, size = 18 }: SuitIconProps) {
  switch (suit) {
    case 'espada':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          aria-hidden="true"
          style={{ color: 'var(--suit-espada)' }}
        >
          <path
            fill="currentColor"
            d="M12 2L14.5 7.5V15H17.5V17H13.5V22H10.5V17H6.5V15H9.5V7.5L12 2Z"
          />
        </svg>
      );
    case 'basto':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          aria-hidden="true"
          style={{ color: 'var(--suit-basto)' }}
        >
          <path
            fill="currentColor"
            d="M14.5 3C16.2 3 17.5 4.3 17.5 6C17.5 7.1 16.9 8.1 16 8.6L14.2 14.5L15.4 15.1L14.6 16.9L13.3 16.3L11.7 21H8.7L10.3 15.2L9 14.6L9.8 12.8L11.1 13.4L12.7 8.4C11.9 7.8 11.5 6.9 11.5 6C11.5 4.3 12.8 3 14.5 3Z"
          />
        </svg>
      );
    case 'oro':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          aria-hidden="true"
          style={{ color: 'var(--suit-oro)' }}
        >
          <circle cx="12" cy="12" r="8.5" fill="currentColor" />
          <circle cx="12" cy="12" r="5" fill="none" stroke="#fff7df" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="1.8" fill="#fff7df" />
        </svg>
      );
    case 'copa':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          aria-hidden="true"
          style={{ color: 'var(--suit-copa)' }}
        >
          <path
            fill="currentColor"
            d="M6 3H18V7.5C18 10.8 15.6 13.5 13 13.9V18H16.5V21H7.5V18H11V13.9C8.4 13.5 6 10.8 6 7.5V3Z"
          />
        </svg>
      );
  }
}
