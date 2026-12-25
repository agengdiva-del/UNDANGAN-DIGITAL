export function GununganMotif({ className = 'w-28 h-36' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 156"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M60 6C56 26 24 58 18 96C14 118 22 138 30 146H90C98 138 106 118 102 96C96 58 64 26 60 6Z"
        stroke="#9C7838"
        strokeWidth="2.2"
        fill="rgba(156,120,56,0.06)"
      />
      <path
        d="M60 18C56 34 32 62 27 94C24 112 30 129 36 138H84C90 129 96 112 93 94C88 62 64 34 60 18Z"
        stroke="#9C7838"
        strokeWidth="1.2"
      />
      <path d="M60 28V100" stroke="#9C7838" strokeWidth="1.4" />
      <path
        d="M60 46C46 46 38 56 38 66C38 74 44 80 51 80C56 80 60 76 60 72C60 76 64 80 69 80C76 80 82 74 82 66C82 56 74 46 60 46Z"
        stroke="#9C7838"
        strokeWidth="1.2"
      />
      <path
        d="M60 70C46 74 36 86 38 96C40 102 48 102 54 96M60 70C74 74 84 86 82 96C80 102 72 102 66 96"
        stroke="#9C7838"
        strokeWidth="1.2"
      />
      <rect x="44" y="108" width="32" height="30" rx="2" stroke="#9C7838" strokeWidth="1.5" />
      <path d="M60 108V138M40 108H80M34 146H86" stroke="#9C7838" strokeWidth="1.6" />
      <path d="M44 108L60 98L76 108" stroke="#9C7838" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="52" cy="123" r="1.8" fill="#9C7838" />
      <circle cx="68" cy="123" r="1.8" fill="#9C7838" />
      <path d="M28 146H92V150H28V146Z" fill="#9C7838" opacity="0.35" />
    </svg>
  );
}

export function BotanicalCorner({
  position,
  tone = 'emerald',
}: {
  position: 'tl' | 'tr' | 'bl' | 'br';
  tone?: 'emerald' | 'ivory';
}) {
  const transforms: Record<typeof position, string> = {
    tl: '',
    tr: 'scale-x-[-1]',
    bl: 'scale-y-[-1]',
    br: 'scale-x-[-1] scale-y-[-1]',
  };
  const strokeMain = tone === 'emerald' ? '#C9A86A' : '#6A97C9';
  const leafFill = tone === 'emerald' ? '#4F8467' : '#8EB5DC';
  const leafAccent = tone === 'emerald' ? '#D68A6E' : '#4E86C6';

  return (
    <svg
      viewBox="0 0 88 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`w-16 h-16 pointer-events-none select-none ${transforms[position]}`}
      aria-hidden="true"
    >
      <path d="M4 72C6 40 24 14 70 4" stroke={strokeMain} strokeWidth="1.2" opacity="0.85" />
      <path d="M16 42C8 34 8 24 18 20C22 28 22 36 16 42Z" fill={leafFill} opacity="0.85" />
      <path d="M30 26C26 16 32 8 42 10C40 19 36 24 30 26Z" fill={leafFill} opacity="0.72" />
      <path d="M14 58C4 52 2 44 10 38C15 44 16 52 14 58Z" fill={leafAccent} opacity="0.65" />
      <circle cx="48" cy="12" r="2.2" fill={strokeMain} opacity="0.8" />
      <circle cx="10" cy="64" r="2" fill={strokeMain} opacity="0.7" />
    </svg>
  );
}

export function FloralMedallionAccent() {
  return (
    <svg
      viewBox="0 0 200 68"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-40 h-14 mx-auto pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Subtle foliage behind blooms */}
      <path d="M32 38C20 26 24 12 38 14C42 24 40 34 32 38Z" fill="#2A6B52" />
      <path d="M168 38C180 26 176 12 162 14C158 24 160 34 168 38Z" fill="#2A6B52" />
      <path d="M48 48C34 46 28 34 36 26C48 30 52 40 48 48Z" fill="#3B8063" />
      <path d="M152 48C166 46 172 34 164 26C152 30 148 40 152 48Z" fill="#3B8063" />

      {/* Coral-terracotta left rose */}
      <circle cx="64" cy="34" r="15" fill="#B6432B" />
      <circle cx="64" cy="33" r="10" fill="#CE5E43" />
      <circle cx="65" cy="32" r="5" fill="#E68A6E" />

      {/* Warm cream center bloom */}
      <circle cx="96" cy="44" r="16" fill="#EFE4CC" />
      <circle cx="96" cy="43" r="11" fill="#FBF6EA" />
      <circle cx="96" cy="43" r="5" fill="#DFC384" />

      {/* Peach-blush right rose */}
      <circle cx="130" cy="32" r="16" fill="#D47458" />
      <circle cx="130" cy="31" r="10.5" fill="#E5987C" />
      <circle cx="129" cy="30" r="5" fill="#F4C5AE" />

      {/* Gold buds */}
      <circle cx="44" cy="22" r="3" fill="#D8B672" />
      <circle cx="154" cy="20" r="3.2" fill="#D8B672" />
      <circle cx="78" cy="52" r="2.6" fill="#E9CFA0" />
      <circle cx="118" cy="50" r="2.6" fill="#E9CFA0" />
    </svg>
  );
}

export function JavaneseBottomBorder() {
  return (
    <div
      className="w-full h-5 border-t border-[#E5D3A3]/45 flex items-center justify-around overflow-hidden opacity-85"
      style={{
        backgroundImage:
          'repeating-linear-gradient(90deg, rgba(243,227,182,0.22) 0px, rgba(243,227,182,0.22) 10px, transparent 10px, transparent 18px)',
      }}
      aria-hidden="true"
    >
      <div className="w-full h-[2px] bg-[#F3E3B6]/45" />
    </div>
  );
}
