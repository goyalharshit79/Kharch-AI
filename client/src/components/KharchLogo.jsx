import React from 'react';

/**
 * KharchAI official logo — wallet + bar chart + trend arrow + ₹ coin.
 * Hand-coded SVG mimicking the premium metallic 3D look.
 */
export default function KharchLogo({ size = 36, className = '' }) {
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        {/* Metallic stroke gradient */}
        <linearGradient id="metal-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="30%" stopColor="#94A3B8" />
          <stop offset="50%" stopColor="#E2E8F0" />
          <stop offset="70%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#F1F5F9" />
        </linearGradient>

        {/* Wallet background gradient (dark teal/grey) */}
        <linearGradient id="wallet-bg" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>

        {/* Card peaking gradient */}
        <linearGradient id="card-top" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>

        {/* Green coin gradient */}
        <linearGradient id="coin-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="50%" stopColor="#059669" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>

        {/* Drop shadow for 3D separation */}
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000" floodOpacity="0.5" />
        </filter>
        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="#10B981" floodOpacity="0.4" />
        </filter>
      </defs>

      {/* Cards peaking out of top */}
      <polygon points="35,45 80,12 105,22 85,45" fill="url(#card-top)" stroke="url(#metal-stroke)" strokeWidth="3" filter="url(#shadow)" strokeLinejoin="round" />
      <polygon points="25,45 80,22 105,32 85,45" fill="url(#card-top)" stroke="url(#metal-stroke)" strokeWidth="3" filter="url(#shadow)" strokeLinejoin="round" />
      
      {/* Main Wallet Body */}
      <rect x="20" y="45" width="75" height="50" rx="6" fill="url(#wallet-bg)" stroke="url(#metal-stroke)" strokeWidth="4" filter="url(#shadow)" />
      
      {/* Inner accent ring */}
      <rect x="25" y="50" width="65" height="40" rx="3" fill="none" stroke="#334155" strokeWidth="1.5" />

      {/* Bar Chart (descending bars) */}
      <rect x="32" y="55" width="8" height="30" rx="1.5" fill="#0D9488" stroke="url(#metal-stroke)" strokeWidth="1.5" />
      <rect x="46" y="65" width="8" height="20" rx="1.5" fill="#0D9488" stroke="url(#metal-stroke)" strokeWidth="1.5" />
      <rect x="60" y="75" width="8" height="10" rx="1.5" fill="#0D9488" stroke="url(#metal-stroke)" strokeWidth="1.5" />

      {/* Trend Arrow pointing downward across the bars */}
      <path d="M28 50 L70 80" stroke="url(#metal-stroke)" strokeWidth="4" strokeLinecap="round" filter="url(#shadow)" />
      <path d="M58 80 L70 80 L70 68" stroke="url(#metal-stroke)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />

      {/* Wallet flap/strap on the right side */}
      <path d="M80 55 L100 55 L100 68 L80 68 Z" fill="url(#wallet-bg)" stroke="url(#metal-stroke)" strokeWidth="3" strokeLinejoin="round" filter="url(#shadow)" />
      {/* Strap button */}
      <circle cx="90" cy="61.5" r="3" fill="url(#metal-stroke)" />

      {/* Prominent green rupee coin overlapping bottom right edge */}
      <circle cx="95" cy="85" r="22" fill="url(#coin-grad)" stroke="url(#metal-stroke)" strokeWidth="3.5" filter="url(#glow)" />
      
      {/* Rupee Symbol */}
      <text
        x="95"
        y="96"
        textAnchor="middle"
        fontSize="32"
        fontWeight="bold"
        fill="white"
        fontFamily="Arial, sans-serif"
        style={{ filter: 'drop-shadow(0px 1px 2px rgba(0,0,0,0.3))' }}
      >
        ₹
      </text>
    </svg>
  );
}
