import React from 'react';

export const ARTWORK_OPTIONS = [
  { key: 'art:impact-drill', label: 'Impact Drill' },
  { key: 'art:circular-saw', label: 'Circular Saw' },
  { key: 'art:grinding-disc', label: 'Grinding Disc' },
  { key: 'art:measuring-tape', label: 'Measuring Tape' },
  { key: 'art:screwdriver-set', label: 'Screwdriver Set' },
  { key: 'art:safety-helmet', label: 'Safety Helmet' },
  { key: 'art:welding-machine', label: 'Welding Machine' },
  { key: 'art:safety-boots', label: 'Safety Boots' },
  { key: 'art:carbon-brush', label: 'Spare Parts / Brush' },
] as const;

export const ProductArtwork: React.FC<{
  imageRef: string;
  alt: string;
  variant?: 'card' | 'detail';
}> = ({ imageRef, alt, variant = 'card' }) => {
  const isCustomDataOrUrl =
    imageRef.startsWith('data:') ||
    imageRef.startsWith('http') ||
    imageRef.startsWith('/');

  if (isCustomDataOrUrl) {
    return (
      <img
        src={imageRef}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`h-full w-full ${
          variant === 'detail' ? 'object-contain p-4' : 'object-contain p-2'
        }`}
      />
    );
  }

  return (
    <div
      className={`flex h-full w-full items-center justify-center ${
        variant === 'detail' ? 'p-6' : 'p-3'
      }`}
    >
      {renderToolSvg(imageRef)}
    </div>
  );
};

function renderToolSvg(key: string) {
  switch (key) {
    case 'art:impact-drill':
      return (
        <svg viewBox="0 0 240 150" className="h-full w-full max-h-36">
          <rect x="45" y="42" width="115" height="40" rx="8" fill="#185A7D" />
          <rect x="135" y="42" width="38" height="40" rx="5" fill="#111827" />
          <rect x="173" y="50" width="24" height="24" rx="3" fill="#374151" />
          <rect x="197" y="58" width="32" height="8" rx="2" fill="#9CA3AF" />
          <path d="M126 82h26l14 48h-28z" fill="#185A7D" />
          <rect x="132" y="122" width="42" height="14" rx="4" fill="#1F2937" />
          <rect x="75" y="82" width="16" height="44" rx="5" fill="#1F2937" />
          <rect x="108" y="82" width="18" height="12" rx="3" fill="#FF6B00" />
          <rect x="65" y="50" width="48" height="12" rx="3" fill="#FF6B00" />
        </svg>
      );
    case 'art:circular-saw':
      return (
        <svg viewBox="0 0 240 150" className="h-full w-full max-h-36">
          <circle cx="115" cy="84" r="44" fill="#D1D5DB" stroke="#6B7280" strokeWidth="4" />
          <circle cx="115" cy="84" r="10" fill="#374151" />
          <path d="M72 80A44 44 0 0 1 160 80Z" fill="#0F766E" />
          <rect x="52" y="106" width="136" height="12" rx="3" fill="#9CA3AF" />
          <path d="M95 36h65c12 0 18 14 14 26h-79z" fill="#115E59" />
          <rect x="150" y="34" width="32" height="14" rx="5" fill="#1F2937" />
          <rect x="98" y="44" width="22" height="8" rx="2" fill="#FF6B00" />
        </svg>
      );
    case 'art:grinding-disc':
      return (
        <svg viewBox="0 0 240 150" className="h-full w-full max-h-36">
          <circle cx="138" cy="82" r="46" fill="#7F1D1D" stroke="#450A0A" strokeWidth="4" />
          <circle cx="106" cy="72" r="52" fill="#1F2937" />
          <circle cx="106" cy="72" r="42" fill="#FF6B00" />
          <circle cx="106" cy="72" r="24" fill="#111827" />
          <circle cx="106" cy="72" r="10" fill="#E5E7EB" />
          <rect x="82" y="38" width="48" height="12" rx="3" fill="#111827" />
        </svg>
      );
    case 'art:measuring-tape':
      return (
        <svg viewBox="0 0 240 150" className="h-full w-full max-h-36">
          <rect x="64" y="30" width="104" height="92" rx="34" fill="#1F2937" />
          <rect x="74" y="40" width="84" height="72" rx="26" fill="#F59E0B" />
          <circle cx="116" cy="76" r="22" fill="#111827" />
          <rect x="154" y="96" width="44" height="18" rx="3" fill="#FBBF24" />
          <rect x="192" y="92" width="8" height="26" rx="2" fill="#6B7280" />
          <path d="M162 96v7m10-7v5m10-5v7" stroke="#111827" strokeWidth="2" />
        </svg>
      );
    case 'art:screwdriver-set':
      return (
        <svg viewBox="0 0 240 150" className="h-full w-full max-h-36">
          <rect x="46" y="22" width="148" height="106" rx="10" fill="#D97706" />
          <rect x="54" y="30" width="132" height="90" rx="6" fill="#1F2937" />
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i} transform={`translate(${66 + i * 24}, 38)`}>
              <rect x="0" y="0" width="12" height="28" rx="4" fill="#FF6B00" />
              <rect x="4" y="28" width="4" height="44" rx="1" fill="#D1D5DB" />
            </g>
          ))}
        </svg>
      );
    case 'art:safety-helmet':
      return (
        <svg viewBox="0 0 240 150" className="h-full w-full max-h-36">
          <path
            d="M52 96c0-38 29-66 68-66s68 28 68 66H52z"
            fill="#F59E0B"
          />
          <rect x="108" y="28" width="24" height="68" rx="8" fill="#FBBF24" />
          <path d="M40 96h160c4 0 6 10-4 12H44c-10-2-8-12-4-12z" fill="#D97706" />
        </svg>
      );
    case 'art:welding-machine':
      return (
        <svg viewBox="0 0 240 150" className="h-full w-full max-h-36">
          <rect x="54" y="36" width="132" height="86" rx="8" fill="#1F2937" />
          <rect x="64" y="44" width="112" height="70" rx="4" fill="#FF6B00" />
          <rect x="78" y="22" width="84" height="14" rx="4" fill="#111827" />
          <rect x="78" y="56" width="42" height="20" rx="3" fill="#111827" />
          <circle cx="148" cy="66" r="11" fill="#111827" />
          <circle cx="96" cy="98" r="8" fill="#111827" />
          <circle cx="126" cy="98" r="8" fill="#111827" />
        </svg>
      );
    case 'art:safety-boots':
      return (
        <svg viewBox="0 0 240 150" className="h-full w-full max-h-36">
          <path
            d="M72 34h46l8 50 48 12c10 3 16 11 16 20v6H66V40c0-3 3-6 6-6z"
            fill="#78350F"
          />
          <rect x="64" y="114" width="128" height="14" rx="4" fill="#111827" />
          <rect x="150" y="96" width="38" height="18" rx="6" fill="#374151" />
          <rect x="78" y="44" width="32" height="10" rx="3" fill="#FF6B00" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 240 150" className="h-full w-full max-h-36">
          <rect x="68" y="42" width="42" height="66" rx="4" fill="#1F2937" />
          <rect x="130" y="42" width="42" height="66" rx="4" fill="#1F2937" />
          <path d="M89 42V28h62v14" fill="none" stroke="#FF6B00" strokeWidth="5" />
          <rect x="76" y="108" width="26" height="12" rx="2" fill="#D97706" />
          <rect x="138" y="108" width="26" height="12" rx="2" fill="#D97706" />
        </svg>
      );
  }
}
