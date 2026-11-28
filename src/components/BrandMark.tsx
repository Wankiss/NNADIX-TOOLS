import React from 'react';

export const BrandMark: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  theme?: 'dark' | 'light';
  logoDataUrl?: string;
  showWordmark?: boolean;
  businessName?: string;
}> = ({
  size = 'md',
  theme = 'dark',
  logoDataUrl,
  showWordmark = false,
  businessName = 'NNADIX TOOLS',
}) => {
  const iconDim =
    size === 'lg' ? 'h-11 w-11' : size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const lockupDim =
    size === 'lg'
      ? 'h-14 max-w-[230px]'
      : size === 'sm'
      ? 'h-9 max-w-[150px]'
      : 'h-11 max-w-[190px]';
  const titleCls =
    size === 'lg'
      ? 'text-xl tracking-wider'
      : size === 'sm'
      ? 'text-sm tracking-wider'
      : 'text-base tracking-wider';

  const hasCustomLogo = Boolean(logoDataUrl && logoDataUrl.trim().length > 0);
  const cleanName = (businessName || 'NNADIX TOOLS').trim().toUpperCase();
  const isDefaultNnadix = cleanName === 'NNADIX TOOLS' || cleanName === 'NNADIX';

  if (hasCustomLogo && !showWordmark) {
    return (
      <div className="flex items-center whitespace-nowrap shrink-0">
        <img
          src={logoDataUrl}
          alt={businessName || 'Company Logo'}
          className={`${lockupDim} w-auto object-contain shrink-0`}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
      {hasCustomLogo ? (
        <img
          src={logoDataUrl}
          alt={businessName || 'Company Logo'}
          className={`${iconDim} w-auto max-w-[72px] rounded-md object-contain shrink-0`}
        />
      ) : (
        <svg
          viewBox="0 0 64 64"
          className={`${iconDim} shrink-0`}
          aria-hidden="true"
        >
          <path d="M10 54V10h13l20 27V10h11v44H41L21 27v27H10z" fill="#FF6B00" />
          <path d="M23 10l20 27v17L21 27V10z" fill="#FF8C2A" />
        </svg>
      )}
      <div className="flex flex-col leading-none">
        {isDefaultNnadix ? (
          <>
            <span
              className={`font-display font-extrabold ${titleCls} ${
                theme === 'light' ? 'text-zinc-900' : 'text-white'
              }`}
            >
              NNADIX
            </span>
            <span className="font-display text-[11px] font-bold tracking-[0.22em] text-[#FF6B00]">
              TOOLS
            </span>
          </>
        ) : (
          <span
            className={`font-display font-extrabold ${titleCls} ${
              theme === 'light' ? 'text-zinc-900' : 'text-white'
            }`}
          >
            {cleanName}
          </span>
        )}
      </div>
    </div>
  );
};
