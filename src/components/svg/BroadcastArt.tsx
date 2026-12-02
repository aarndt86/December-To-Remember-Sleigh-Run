import React from 'react';

export const RudolphEmblemSvg: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="Santa's Little Helpers Emblem">
    <circle cx="32" cy="32" r="30" fill="#8B1228" stroke="#F5C542" strokeWidth="3" />
    {/* Festive Elf Hat */}
    <path
      d="M15 41 C18 24 27 14 45 14 C40 22 44 29 49 41 Z"
      fill="#167A56"
      stroke="#FFE07D"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Gold Bell Tip */}
    <circle cx="48" cy="16" r="4.5" fill="#FFE07D" stroke="#B8860B" strokeWidth="1.4" />
    {/* Zig-Zag White Fur Brim */}
    <path
      d="M13 40 L18 46 L23 40 L28 46 L33 40 L38 46 L43 40 L48 46 L51 40 L48 35 H16 Z"
      fill="#FFFFFF"
      stroke="#FFE07D"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Sparkling Star */}
    <path
      d="M30 22 L31.8 26.2 L36.4 26.6 L32.9 29.6 L34 34 L30 31.6 L26 34 L27.1 29.6 L23.6 26.6 L28.2 26.2 Z"
      fill="#FFE07D"
    />
  </svg>
);

export const BlitzenEmblemSvg: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="Snow Balls Emblem">
    <circle cx="32" cy="32" r="30" fill="#0B3B2B" stroke="#93D5FA" strokeWidth="3" />
    {/* Trio of Crisp Illuminated Snowballs */}
    <circle cx="23" cy="40" r="10.5" fill="#E8F6FF" stroke="#8FD3F4" strokeWidth="2" />
    <circle cx="41" cy="40" r="10.5" fill="#E8F6FF" stroke="#8FD3F4" strokeWidth="2" />
    <circle cx="32" cy="24" r="11" fill="#FFFFFF" stroke="#8FD3F4" strokeWidth="2.2" />
    {/* Highlights */}
    <circle cx="28.5" cy="20.5" r="2.8" fill="#BAE6FD" fillOpacity="0.8" />
    <circle cx="20" cy="37" r="2.2" fill="#BAE6FD" fillOpacity="0.7" />
    <circle cx="38" cy="37" r="2.2" fill="#BAE6FD" fillOpacity="0.7" />
    {/* Snowflake sparkle on top snowball */}
    <path d="M32 18 V30 M26 24 H38 M28 20 L36 28 M36 20 L28 28" stroke="#38BDF8" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const RudolphSleighSvg: React.FC<{ width?: number }> = ({ width = 88 }) => (
  <svg width={width} height={width * 0.56} viewBox="0 0 140 78" fill="none" aria-label="Team Rudolph Sleigh">
    {/* Runners */}
    <path d="M10 66 H82 C92 66 96 58 92 52" stroke="#F5C542" strokeWidth="4" strokeLinecap="round" />
    <path d="M26 66 V54 M66 66 V54" stroke="#F5C542" strokeWidth="3.2" />
    {/* Sleigh Body */}
    <path
      d="M12 34 C12 22 24 22 30 34 H72 C80 34 86 24 90 28 C92 38 82 54 68 54 H22 C14 54 12 44 12 34 Z"
      fill="#C41E3A"
      stroke="#FFE07D"
      strokeWidth="2.4"
    />
    {/* Gift sack */}
    <circle cx="31" cy="27" r="10" fill="#167A56" stroke="#FFE07D" strokeWidth="1.5" />
    <rect x="27" y="18" width="8" height="4" rx="1.5" fill="#F5C542" />
    {/* Santa */}
    <circle cx="53" cy="26" r="8" fill="#FFE0C2" />
    <path d="M45 24 C46 14 60 14 61 24 Z" fill="#C41E3A" />
    <circle cx="62" cy="18" r="3" fill="#FFFFFF" />
    <rect x="44" y="23" width="18" height="3.5" rx="1.7" fill="#FFFFFF" />
    <path d="M48 31 C50 37 57 37 59 31 Z" fill="#FFFFFF" />
    {/* Reins */}
    <path d="M84 36 L112 34" stroke="#FFE07D" strokeWidth="1.8" />
    {/* Rudolph Reindeer */}
    <ellipse cx="116" cy="46" rx="12" ry="7" fill="#B56E38" />
    <path d="M109 52 L106 65 M122 52 L127 64" stroke="#8C4E22" strokeWidth="3" strokeLinecap="round" />
    <circle cx="127" cy="36" r="6" fill="#C47A42" />
    <path d="M125 30 L122 22 M129 30 L132 22" stroke="#FFE07D" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="134" cy="36" r="3.4" fill="#FF2E4D" />
  </svg>
);

export const BlitzenSleighSvg: React.FC<{ width?: number }> = ({ width = 88 }) => (
  <svg width={width} height={width * 0.56} viewBox="0 0 140 78" fill="none" aria-label="Team Blitzen Sleigh">
    {/* Silver Runners */}
    <path d="M10 66 H82 C92 66 96 58 92 52" stroke="#D7ECF7" strokeWidth="4" strokeLinecap="round" />
    <path d="M26 66 V54 M66 66 V54" stroke="#D7ECF7" strokeWidth="3.2" />
    {/* Evergreen Sleigh Body */}
    <path
      d="M12 34 C12 22 24 22 30 34 H72 C80 34 86 24 90 28 C92 38 82 54 68 54 H22 C14 54 12 44 12 34 Z"
      fill="#115E42"
      stroke="#BCE7FD"
      strokeWidth="2.4"
    />
    {/* Lightning Emblem on side */}
    <path d="M52 38 L45 46 H50 L48 52 L57 43 H52 Z" fill="#8FD3F4" />
    {/* Gift sack */}
    <circle cx="31" cy="27" r="10" fill="#B81D38" stroke="#D7ECF7" strokeWidth="1.5" />
    <rect x="27" y="18" width="8" height="4" rx="1.5" fill="#D7ECF7" />
    {/* Santa */}
    <circle cx="53" cy="26" r="8" fill="#FFE0C2" />
    <path d="M45 24 C46 14 60 14 61 24 Z" fill="#187954" />
    <circle cx="62" cy="18" r="3" fill="#FFFFFF" />
    <rect x="44" y="23" width="18" height="3.5" rx="1.7" fill="#FFFFFF" />
    <path d="M48 31 C50 37 57 37 59 31 Z" fill="#FFFFFF" />
    {/* Reins */}
    <path d="M84 36 L112 34" stroke="#BCE7FD" strokeWidth="1.8" />
    {/* Blitzen Reindeer */}
    <ellipse cx="116" cy="46" rx="12" ry="7" fill="#8D6548" />
    <path d="M109 52 L106 65 M122 52 L127 64" stroke="#6B4B34" strokeWidth="3" strokeLinecap="round" />
    <circle cx="127" cy="36" r="6" fill="#A17656" />
    {/* Lightning Antlers */}
    <path d="M124 30 L120 23 L124 21 L121 15 M130 30 L135 23 L131 21 L135 15" stroke="#8FD3F4" strokeWidth="2.3" strokeLinecap="round" />
    <circle cx="133" cy="36" r="2.2" fill="#1D2B36" />
  </svg>
);

export const BransonLodgeSvg: React.FC = () => (
  <svg viewBox="0 0 110 150" style={{ width: '100%', height: '100%' }} fill="none" aria-label="Branson Sales Lodge">
    {/* Snow hill */}
    <ellipse cx="55" cy="140" rx="52" ry="14" fill="#DCEEF9" fillOpacity="0.85" />
    {/* Pine tree */}
    <path d="M16 126 L26 94 L36 126 Z" fill="#0F4F37" />
    <path d="M18 108 L26 84 L34 108 Z" fill="#186E4E" />
    {/* Cabin Walls */}
    <rect x="30" y="76" width="62" height="54" rx="4" fill="#6E3F24" stroke="#D9A875" strokeWidth="2" />
    {/* Snowy Roof */}
    <path d="M22 80 L61 42 L100 80 Z" fill="#9E1A30" stroke="#F8FAFC" strokeWidth="3" strokeLinejoin="round" />
    <path d="M26 76 L61 44 L96 76" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    {/* Chimney */}
    <rect x="74" y="46" width="11" height="20" fill="#854D32" />
    <circle cx="80" cy="37" r="4" fill="#E2F1F8" fillOpacity="0.7" />
    <circle cx="85" cy="29" r="5" fill="#E2F1F8" fillOpacity="0.5" />
    {/* Warm Glowing Windows & Door */}
    <rect x="39" y="88" width="14" height="14" rx="2" fill="#FFE07D" stroke="#4D2915" strokeWidth="2" />
    <rect x="69" y="88" width="14" height="14" rx="2" fill="#FFE07D" stroke="#4D2915" strokeWidth="2" />
    <rect x="54" y="102" width="14" height="28" rx="2" fill="#4D2915" stroke="#F5C542" strokeWidth="1.5" />
    <text x="55" y="145" textAnchor="middle" fill="#0A2538" fontSize="9.5" fontWeight="900">
      BRANSON LODGE
    </text>
  </svg>
);

export const NorthPoleVillageSvg: React.FC<{ lit?: boolean }> = ({ lit = false }) => (
  <svg viewBox="0 0 130 150" style={{ width: '100%', height: '100%' }} fill="none" aria-label="North Pole Village">
    {/* Glow halo when $2.5M or $5M reached */}
    <circle
      cx="66"
      cy="78"
      r={lit ? 58 : 42}
      fill={lit ? 'rgba(255, 224, 125, 0.28)' : 'rgba(143, 211, 244, 0.12)'}
    />
    {/* Snow ground */}
    <ellipse cx="66" cy="140" rx="60" ry="14" fill="#E4F4FD" fillOpacity="0.92" />
    {/* Candy-cane Finish Arch */}
    <path
      d="M14 132 V52 C14 26 42 26 42 52 V132"
      stroke={lit ? '#FFE07D' : '#E63956'}
      strokeWidth="6"
      strokeDasharray="8 6"
      strokeLinecap="round"
    />
    {/* North Pole Sign */}
    <rect x="20" y="42" width="38" height="15" rx="4" fill="#C41E3A" stroke="#FFE07D" strokeWidth="1.5" />
    <text x="39" y="52.5" textAnchor="middle" fill="#FFFFFF" fontSize="7.5" fontWeight="900">
      FINISH
    </text>
    {/* Santa Workshop */}
    <rect x="48" y="72" width="66" height="58" rx="4" fill="#134E3A" stroke="#F5C542" strokeWidth="2" />
    <path d="M42 75 L81 38 L120 75 Z" fill="#C41E3A" stroke="#FFFFFF" strokeWidth="3" strokeLinejoin="round" />
    {/* Star atop roof */}
    <path
      d="M81 18 L84 26 L92 26 L86 31 L88 39 L81 34 L74 39 L76 31 L70 26 L78 26 Z"
      fill={lit ? '#FFE57F' : '#F5C542'}
    />
    {/* Glowing Workshop Windows */}
    <rect x="57" y="84" width="16" height="16" rx="2" fill={lit ? '#FFF3B0' : '#F5C542'} />
    <rect x="89" y="84" width="16" height="16" rx="2" fill={lit ? '#FFF3B0' : '#F5C542'} />
    <rect x="74" y="102" width="14" height="28" rx="3" fill="#7A1023" stroke="#FFE07D" strokeWidth="1.5" />
    <text x="66" y="145" textAnchor="middle" fill="#0A2538" fontSize="9.5" fontWeight="900">
      NORTH POLE
    </text>
  </svg>
);

export const PoloPrizeSvg: React.FC<{ size?: number; lit?: boolean }> = ({ size = 26, lit = false }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-label="Embroidered Team Polo">
    <path
      d="M16 9 L8 16 L12 24 L16 21 V40 H32 V21 L36 24 L40 16 L32 9 L28 13 H20 Z"
      fill={lit ? '#C41E3A' : '#244A64'}
      stroke={lit ? '#FFE07D' : '#93C5DF'}
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path d="M20 9 L24 17 L28 9" stroke={lit ? '#FFE07D' : '#DCEEF9'} strokeWidth="2" fill="none" />
    <circle cx="28.5" cy="21" r="2.2" fill="#F5C542" />
  </svg>
);

export const BackpackPrizeSvg: React.FC<{ size?: number; lit?: boolean }> = ({ size = 26, lit = false }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-label="Embroidered Work Backpack">
    <path d="M18 12 C18 7 30 7 30 12" stroke={lit ? '#FFE07D' : '#93C5DF'} strokeWidth="3" strokeLinecap="round" />
    <rect
      x="11"
      y="12"
      width="26"
      height="29"
      rx="8"
      fill={lit ? '#146B4B' : '#244A64'}
      stroke={lit ? '#FFE07D' : '#93C5DF'}
      strokeWidth="2.4"
    />
    <rect x="16" y="25" width="16" height="11" rx="3" fill={lit ? '#0B3B2B' : '#163245'} stroke="#FFE07D" strokeWidth="1.4" />
    <line x1="18" y1="29" x2="30" y2="29" stroke="#FFE07D" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const DinnerBellPrizeSvg: React.FC<{ size?: number; lit?: boolean; ringing?: boolean }> = ({
  size = 26,
  lit = false,
  ringing = false,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    aria-label="Team Night Out Dinner Bell"
    style={ringing ? { animation: 'bell-ring 0.65s ease-in-out infinite', transformOrigin: '24px 8px' } : undefined}
  >
    <circle cx="24" cy="9" r="3" fill={lit ? '#FFE07D' : '#93C5DF'} />
    <path
      d="M24 12 C15 12 12 20 12 29 L8 35 H40 L36 29 C36 20 33 12 24 12 Z"
      fill={lit ? '#F5C542' : '#2B516C'}
      stroke={lit ? '#FFF7CC' : '#93C5DF'}
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <circle cx="24" cy="39" r="3.5" fill={lit ? '#FFE07D' : '#93C5DF'} />
  </svg>
);

export const GoldStockingStarSvg: React.FC<{ size?: number; lit?: boolean }> = ({
  size = 24,
  lit = true,
}) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-label="$500K Club Gold Stocking Star">
    {/* Stocking */}
    <path
      d="M12 8 H26 V23 C26 27 24 31 19 33 L13 35 C9 36 6 33 7 29 C8 26 11 25 12 23 V8 Z"
      fill={lit ? '#C41E3A' : '#244157'}
      stroke={lit ? '#FFE07D' : '#5A7B94'}
      strokeWidth="2"
    />
    <rect x="10" y="6" width="18" height="5" rx="2" fill={lit ? '#FFFFFF' : '#7D9BB0'} />
    {/* Gold Star */}
    <path
      d="M28 15 L30.2 20.2 L35.8 20.6 L31.5 24.3 L32.9 29.8 L28 26.8 L23.1 29.8 L24.5 24.3 L20.2 20.6 L25.8 20.2 Z"
      fill={lit ? '#FFE07D' : '#4E6B80'}
      stroke={lit ? '#B8860B' : 'none'}
      strokeWidth="1"
    />
  </svg>
);

export const ChristmasBulbSvg: React.FC<{
  lit: boolean;
  color?: 'red' | 'green' | 'gold';
  size?: number;
}> = ({ lit, color = 'gold', size = 28 }) => {
  const palette = {
    red: { fill: '#FF3B57', glow: 'rgba(255, 59, 87, 0.85)', highlight: '#FFD6DC' },
    green: { fill: '#22C55E', glow: 'rgba(34, 197, 94, 0.85)', highlight: '#DCFCE7' },
    gold: { fill: '#F5C542', glow: 'rgba(245, 197, 66, 0.9)', highlight: '#FEF9C3' },
  }[color];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 42"
      fill="none"
      style={{
        filter: lit ? `drop-shadow(0 0 8px ${palette.glow})` : 'none',
        transition: 'all 0.25s ease',
      }}
    >
      {/* Socket */}
      <rect x="13" y="3" width="10" height="7" rx="2" fill={lit ? '#D4AF37' : '#475569'} />
      {/* Bulb glass */}
      <path
        d="M18 10 C10 10 6 19 8 27 C10 34 14 38 18 39 C22 38 26 34 28 27 C30 19 26 10 18 10 Z"
        fill={lit ? palette.fill : '#1E293B'}
        stroke={lit ? palette.highlight : '#475569'}
        strokeWidth="2"
      />
      {lit && <ellipse cx="14" cy="20" rx="2.5" ry="5" fill={palette.highlight} fillOpacity="0.65" />}
    </svg>
  );
};

export const SantaGiftBoxSvg: React.FC<{ prize: 'polo' | 'backpack' }> = ({ prize }) => (
  <svg width="150" height="140" viewBox="0 0 150 140" fill="none" aria-label="Santa Gift Reveal">
    {/* Rising Prize */}
    <g transform="translate(46, 12)">
      {prize === 'polo' ? <PoloPrizeSvg size={58} lit /> : <BackpackPrizeSvg size={58} lit />}
    </g>
    {/* Gift Box Base */}
    <rect x="30" y="68" width="90" height="62" rx="8" fill="#C41E3A" stroke="#FFE07D" strokeWidth="3" />
    <rect x="68" y="68" width="14" height="62" fill="#F5C542" />
    {/* Animated Opening Lid */}
    <g style={{ animation: 'gift-lid-open 0.8s ease-out forwards', transformOrigin: '30px 68px' }}>
      <rect x="24" y="54" width="102" height="18" rx="5" fill="#DF2946" stroke="#FFE07D" strokeWidth="2.5" />
      <rect x="68" y="54" width="14" height="18" fill="#F5C542" />
    </g>
  </svg>
);
