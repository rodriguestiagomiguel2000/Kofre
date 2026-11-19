import React from 'react';

export function resolveBankId(bankId?: string, bankName?: string): string {
  const raw = `${bankId || ''} ${bankName || ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (raw.includes('montepio')) return 'montepio';
  if (raw.includes('cgd') || raw.includes('caixa geral') || raw.includes('caixa')) return 'cgd';
  if (raw.includes('millennium') || raw.includes('bcp')) return 'millennium';
  if (raw.includes('santander') || raw.includes('totta')) return 'santander';
  if (raw.includes('activo')) return 'activobank';
  if (raw.includes('novobanco') || raw.includes('novo banco')) return 'novobanco';
  if (raw.includes('bpi')) return 'bpi';
  if (raw.includes('revolut')) return 'revolut';
  if (raw.includes('moey') || raw.includes('credito agricola')) return 'moey';
  if (raw.includes('bankinter')) return 'bankinter';
  if (raw.includes('trading212') || raw.includes('trading 212') || raw.includes('t212')) return 'trading212';
  if (raw.includes('traderepublic') || raw.includes('trade republic')) return 'traderepublic';
  if (raw.includes('degiro')) return 'degiro';
  if (raw.includes('xtb')) return 'xtb';
  if (raw.includes('ibkr') || raw.includes('interactive brokers')) return 'ibkr';
  return 'kofre';
}

export const BANK_PNG_LOGOS: Record<string, { src: string; whiteBg?: boolean }> = {
  cgd: { src: '/banks/cgd.png', whiteBg: true },
  montepio: { src: '/banks/montepio.png' },
  bpi: { src: '/banks/bpi.png' },
  bankinter: { src: '/banks/bankinter.png' },
  novobanco: { src: '/banks/novobanco.png?v=2' },
  activobank: { src: '/banks/activobank.png' },
};

interface BankSymbolProps {
  bankId?: string;
  bankName?: string;
  size?: number;
  className?: string;
}

export const BankSymbol: React.FC<BankSymbolProps> = ({
  bankId,
  bankName,
  size = 28,
  className = '',
}) => {
  const id = resolveBankId(bankId, bankName);
  const pngAsset = BANK_PNG_LOGOS[id];

  if (pngAsset) {
    return (
      <img
        src={pngAsset.src}
        alt={bankName || id}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`rounded-lg object-cover shrink-0 ${
          pngAsset.whiteBg ? 'bg-white ring-1 ring-black/10 dark:ring-white/15' : ''
        } ${className}`}
      />
    );
  }

  switch (id) {
    case 'millennium':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <rect width="32" height="32" rx="8" fill="#96004B" />
          <path
            d="M7.5 23V9.5L16 17.5L24.5 9.5V23"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="10" r="1.75" fill="#F5B800" />
        </svg>
      );

    case 'santander':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <rect width="32" height="32" rx="8" fill="#EC0000" />
          <path
            d="M16 7C14 10 17.5 12 16.5 15C19 13.2 21 10.5 20 8.5C22.2 10.6 23.5 13.8 22.8 17C24 18.2 24.5 20.5 23 22.2C21.2 24.2 18.7 25 16 25C11.5 25 8.5 22.4 8.5 18.8C8.5 15.8 10.8 13.8 12.2 11.8C13.3 10.2 13.6 8.3 16 7Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'revolut':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <rect width="32" height="32" rx="8" fill="#191C1F" />
          <path
            d="M10.5 23.5V8.5H17.2C20.2 8.5 22 10.2 22 12.8C22 15.2 20.4 16.7 17.8 17L22.3 23.5H18.8L14.8 17.3H13.3V23.5H10.5ZM13.3 14.8H17C18.4 14.8 19.2 14.1 19.2 12.8C19.2 11.6 18.4 10.9 17 10.9H13.3V14.8Z"
            fill="#FFFFFF"
          />
          <circle cx="23.5" cy="9" r="1.6" fill="#0075EB" />
        </svg>
      );

    case 'moey':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <rect width="32" height="32" rx="8" fill="#44D62C" />
          <path
            d="M7.5 21.5V14.5C7.5 12.6 8.8 11.5 10.4 11.5C11.8 11.5 12.8 12.3 13.2 13.4C13.7 12.2 14.8 11.5 16.2 11.5C17.9 11.5 19.2 12.7 19.2 14.6V21.5"
            stroke="#0F172A"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M13.3 14.3V21.5" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M23.5 10.5V17" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="23.5" cy="21" r="1.45" fill="#0F172A" />
        </svg>
      );

    case 'trading212':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <rect width="32" height="32" rx="8" fill="#0B1622" />
          <path
            d="M6.5 11.5H15.5M11 11.5V22"
            stroke="#00A7E1"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M17.5 13.5C17.5 11.8 18.8 10.8 20.6 10.8C22.4 10.8 23.6 11.8 23.6 13.4C23.6 15.2 21.7 16.7 18.1 20.8H24.2"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'traderepublic':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <rect width="32" height="32" rx="8" fill="#111111" />
          <path
            d="M6.5 10.5H14.5M10.5 10.5V22"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M17 22V10.5H21.2C23.2 10.5 24.4 11.6 24.4 13.3C24.4 14.9 23.4 15.9 21.6 16.2L24.8 22H22L19.1 16.4H19.4V22H17Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'degiro':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <rect width="32" height="32" rx="8" fill="#009FE3" />
          <rect x="7" y="10.5" width="18" height="3.2" rx="1" fill="#FFFFFF" />
          <rect x="7" y="18.3" width="18" height="3.2" rx="1" fill="#004C7A" />
        </svg>
      );

    case 'xtb':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <rect width="32" height="32" rx="8" fill="#121417" />
          <path
            d="M9.5 10.5L22.5 21.5M22.5 10.5L9.5 21.5"
            stroke="#EB1C24"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'ibkr':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <rect width="32" height="32" rx="8" fill="#1F242B" />
          <path d="M11 23V13L18 9V23H11Z" fill="#D81E26" />
          <circle cx="20.5" cy="18.5" r="3" fill="#D81E26" />
        </svg>
      );

    default:
      // Kofre bank temple emblem (Forest Emerald + Alabaster + Gold)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <rect width="32" height="32" rx="8" fill="#0C6B4D" />
          <g fill="#F5F3EE">
            <path d="M16 6.5 6.8 11.7v1.8h18.4v-1.8z" />
            <rect x="8.3" y="15.2" width="3" height="8.5" rx="0.5" />
            <rect x="14.5" y="15.2" width="3" height="8.5" rx="0.5" />
            <rect x="20.7" y="15.2" width="3" height="8.5" rx="0.5" />
            <rect x="6.5" y="24.8" width="19" height="2" rx="0.6" />
          </g>
          <circle cx="16" cy="10.1" r="1.15" fill="#D4AF63" />
        </svg>
      );
  }
};
