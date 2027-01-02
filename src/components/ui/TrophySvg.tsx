// Shared metallic trophy and laurel branch SVG components
// Used by: TVDisplay (widescreen) and Podium (mobile)

export function TrophySvg({ rank, className }: { rank: 1 | 2 | 3; className?: string }) {
  const u = `tr${rank}`;
  const stops: Record<1 | 2 | 3, [string, string, string, string, string]> = {
    1: ['#FFFCE0', '#F8D86A', '#D4AF37', '#A87E1A', '#6A4E08'],
    2: ['#FFFFFF', '#E4E4EC', '#B8B8C8', '#848494', '#484858'],
    3: ['#FFE0C0', '#F0A870', '#C07030', '#8E4E18', '#4E2208'],
  };
  const rimColor: Record<1 | 2 | 3, string> = {
    1: 'rgba(255,255,210,0.70)', 2: 'rgba(255,255,255,0.70)', 3: 'rgba(255,220,170,0.60)',
  };
  const [s0, s1, s2, s3, s4] = stops[rank];
  return (
    <svg viewBox="0 0 100 110" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <defs>
        <linearGradient id={`${u}m`} x1="0" y1="0.5" x2="1" y2="0.5">
          <stop offset="0%"   stopColor={s0} />
          <stop offset="20%"  stopColor={s1} />
          <stop offset="48%"  stopColor={s2} />
          <stop offset="75%"  stopColor={s3} />
          <stop offset="100%" stopColor={s4} />
        </linearGradient>
        <linearGradient id={`${u}sh`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="rgba(255,255,255,0.28)" />
          <stop offset="60%"  stopColor="rgba(255,255,255,0.05)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.0)" />
        </linearGradient>
        <radialGradient id={`${u}cs`} cx="50%" cy="30%" r="50%">
          <stop offset="0%"   stopColor="rgba(0,0,0,0.60)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.0)" />
        </radialGradient>
      </defs>
      {/* Contact shadow */}
      <ellipse cx="50" cy="108" rx="28" ry="4.5" fill={`url(#${u}cs)`} />
      {/* Cup body — smooth bezier chalice */}
      <path
        d="M 14 12 C 10 12 9 16 11 20 L 17 60 C 17 70 24 76 34 79 Q 50 83 66 79 C 76 76 83 70 83 60 L 89 20 C 91 16 90 12 86 12 Z"
        fill={`url(#${u}m)`}
      />
      {/* Rim top specular arc */}
      <path d="M 14 13 Q 50 9 86 13" stroke={rimColor[rank]} strokeWidth="2.8" strokeLinecap="round" fill="none" />
      {/* Left-edge body specular */}
      <path d="M 14 18 C 12 28 13 44 16 58" stroke="rgba(255,255,255,0.32)" strokeWidth="4" strokeLinecap="round" fill="none" />
      {/* Secondary curved highlight */}
      <path d="M 22 16 C 20 28 21 44 24 58" stroke="rgba(255,255,255,0.10)" strokeWidth="6" strokeLinecap="round" fill="none" />
      {/* Left S-curve handle */}
      <path d="M 14 28 C 1 26 -1 40 1 50 C 3 60 14 62 15 56" stroke={`url(#${u}m)`} strokeWidth="8.5" strokeLinecap="round" fill="none" />
      {/* Left handle inner specular */}
      <path d="M 14 28 C 3 27 1 38 3 47" stroke="rgba(255,255,255,0.20)" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      {/* Right S-curve handle */}
      <path d="M 86 28 C 99 26 101 40 99 50 C 97 60 86 62 85 56" stroke={`url(#${u}m)`} strokeWidth="8.5" strokeLinecap="round" fill="none" />
      {/* Slender stem */}
      <path d="M 42 81 L 39 96 L 61 96 L 58 81 Z" fill={`url(#${u}m)`} />
      <path d="M 42 81 L 39 96 L 43 96 L 44 81 Z" fill="rgba(255,255,255,0.16)" />
      {/* Base upper tier */}
      <rect x="30" y="96" width="40" height="5" rx="1.5" fill={`url(#${u}m)`} />
      <rect x="30" y="96" width="40" height="2.5" rx="1" fill={`url(#${u}sh)`} />
      {/* Base lower tier */}
      <rect x="20" y="101" width="60" height="6" rx="2" fill={`url(#${u}m)`} />
      <rect x="20" y="101" width="60" height="3" rx="1.5" fill={`url(#${u}sh)`} />
      {/* Rank number shadow */}
      <text x="51" y="51" textAnchor="middle" dominantBaseline="middle"
        fontSize="28" fontWeight="900" fill="rgba(0,0,0,0.44)"
        style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>
        {rank}
      </text>
      {/* Rank number highlight */}
      <text x="50" y="50" textAnchor="middle" dominantBaseline="middle"
        fontSize="28" fontWeight="900" fill="rgba(255,255,255,0.18)"
        style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>
        {rank}
      </text>
    </svg>
  );
}

export function LaurelBranch({ flip = false, size = 34 }: { flip?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" fill="none"
      style={{ transform: flip ? 'scaleX(-1)' : undefined, opacity: 0.65, flexShrink: 0 }}>
      <path d="M 32 30 Q 22 20 17 4" stroke="#D4AF37" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.6" />
      <ellipse cx="28" cy="26" rx="5.5" ry="2.4" transform="rotate(-42 28 26)" fill="#D4AF37" opacity="0.52" />
      <ellipse cx="24" cy="20" rx="5" ry="2.2" transform="rotate(-56 24 20)" fill="#D4AF37" opacity="0.46" />
      <ellipse cx="21" cy="14" rx="4.5" ry="2" transform="rotate(-66 21 14)" fill="#D4AF37" opacity="0.40" />
      <ellipse cx="19" cy="9" rx="4" ry="1.8" transform="rotate(-76 19 9)" fill="#D4AF37" opacity="0.34" />
      <ellipse cx="17" cy="4" rx="3.5" ry="1.5" transform="rotate(-84 17 4)" fill="#D4AF37" opacity="0.28" />
    </svg>
  );
}
