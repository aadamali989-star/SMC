import React, { useState } from 'react';

interface SmcLogoSvgProps {
  className?: string;
}

export const SMC_LOGO_URL = '/assets/aistudio/smc-logo-cropped.jpg';

export const SmcLogoSvg: React.FC<SmcLogoSvgProps> = ({
  className = 'w-full h-full',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div
        className={`${className} rounded-full bg-[#0F2547] text-white flex items-center justify-center font-display font-extrabold text-sm tracking-wide select-none border-2 border-[#3BA54C]`}
        role="img"
        aria-label="Skylight Modern College Official Seal"
      >
        SMC
      </div>
    );
  }

  return (
    <img
      src={SMC_LOGO_URL}
      alt="Skylight Modern College Official Seal"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${className} rounded-full object-cover bg-white select-none`}
    />
  );
};
