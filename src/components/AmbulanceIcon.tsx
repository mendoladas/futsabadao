import React from 'react';

interface AmbulanceIconProps {
  className?: string;
  title?: string;
  animate?: boolean;
}

export const AmbulanceIcon: React.FC<AmbulanceIconProps> = ({
  className = 'w-6 h-6',
  title = 'Jogador Lesionado (Departamento Médico)',
  animate = false
}) => {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
      title={title}
    >
      <svg
        viewBox="0 0 160 130"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-md overflow-visible"
      >
        {/* Siren rays (top) */}
        <line
          x1="51"
          y1="23"
          x2="44"
          y2="15"
          stroke="#cbd5e1"
          strokeWidth="3"
          strokeLinecap="round"
          className={animate ? 'animate-pulse' : ''}
        />
        <line
          x1="63"
          y1="19"
          x2="63"
          y2="10"
          stroke="#cbd5e1"
          strokeWidth="3"
          strokeLinecap="round"
          className={animate ? 'animate-pulse' : ''}
        />
        <line
          x1="75"
          y1="23"
          x2="82"
          y2="15"
          stroke="#cbd5e1"
          strokeWidth="3"
          strokeLinecap="round"
          className={animate ? 'animate-pulse' : ''}
        />

        {/* Siren Mount */}
        <rect x="52" y="38" width="22" height="5" rx="1.5" fill="#9ca3af" />
        {/* Siren Dome */}
        <path
          d="M54 38 C54 26, 72 26, 72 38 Z"
          fill="#e11d48"
          className={animate ? 'animate-bounce' : ''}
        />

        {/* Rear taillight */}
        <rect x="18" y="85" width="5" height="13" rx="1.5" fill="#dc2626" />

        {/* Ambulance Main Body */}
        <path
          d="M 23 43
             H 104
             V 46
             H 109
             L 142 80
             V 102
             H 135
             A 14 14 0 0 0 107 102
             H 61
             A 14 14 0 0 0 33 102
             H 23
             Z"
          fill="#e5e7eb"
          stroke="#d1d5db"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Cargo area panel */}
        <rect x="23" y="43" width="81" height="59" fill="#f3f4f6" />

        {/* Cab Separator Line */}
        <line x1="104" y1="43" x2="104" y2="102" stroke="#d1d5db" strokeWidth="2" />

        {/* Front Cab Window (Sky Blue) */}
        <polygon
          points="107,49 107,78 136,78"
          fill="#bbf2f6"
          stroke="#93c5fd"
          strokeWidth="1"
          strokeLinejoin="round"
        />

        {/* Cab Door Handle */}
        <rect x="110" y="84" width="10" height="3" rx="1.5" fill="#9ca3af" />

        {/* Medical Red Circle in center of cargo */}
        <circle cx="63" cy="72" r="18" fill="#dc2626" />
        {/* White Equal-arm Cross */}
        <rect x="60" y="60" width="6" height="24" rx="1" fill="#ffffff" />
        <rect x="51" y="69" width="24" height="6" rx="1" fill="#ffffff" />

        {/* Wheels (Dark Grey with White Rims) */}
        <circle cx="47" cy="103" r="13" fill="#4b5563" />
        <circle cx="47" cy="103" r="6" fill="#ffffff" />

        <circle cx="121" cy="103" r="13" fill="#4b5563" />
        <circle cx="121" cy="103" r="6" fill="#ffffff" />
      </svg>
    </span>
  );
};
