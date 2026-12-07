import React, { useEffect, useState } from 'react';
import { CLUB_LOGO_DEFAULT } from '../types';

interface SplashProps {
  onFinish: () => void;
}

export const Splash: React.FC<SplashProps> = ({ onFinish }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setFading(true);
      setTimeout(onFinish, 600);
    }, 2000);

    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <div
      onClick={() => {
        setFading(true);
        setTimeout(onFinish, 300);
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[radial-gradient(1000px_700px_at_50%_30%,_#54142c,_#0b0710_75%)] transition-opacity duration-700 cursor-pointer ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-36 h-36 rounded-full overflow-hidden border-4 border-amber-400/80 shadow-[0_0_50px_rgba(217,178,76,0.5)] animate-pulse flex items-center justify-center bg-transparent">
        <img
          src={CLUB_LOGO_DEFAULT}
          alt="Futsabadão FC"
          className="w-full h-full object-cover rounded-full select-none"
        />
      </div>
      <h1 className="font-display text-4xl font-black tracking-widest text-[#f6efe3] mt-6">
        FUTSABADÃO
      </h1>
      <p className="text-xs text-stone-400 tracking-widest font-semibold mt-2 uppercase">
        Carregando o campo...
      </p>
    </div>
  );
};
