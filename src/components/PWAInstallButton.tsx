import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types/smc';

interface PWAInstallButtonProps {
  language?: Language;
  variant?: 'header' | 'login';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  language = 'en',
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const label = language === 'so' ? 'Rakib' : 'Install';

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await promptInstall();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title={label}
        className={
          variant === 'login'
            ? 'w-full py-2.5 px-4 rounded-xl border border-[#0F2547]/20 bg-[#F4F7FB] hover:bg-[#FFF7ED] hover:border-[#F97316] text-[#0F2547] font-display font-bold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap'
            : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold shadow-sm transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-[#0A1931]/65 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-[#0F2547] px-5 py-4 text-white flex items-center justify-between border-b-2 border-[#F97316]">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-5 h-5 text-[#F97316]" />
                <h3 id="pwa-install-title" className="font-display font-bold text-sm">
                  {language === 'so' ? 'Rakib App-ka SMC' : 'Install SMC App'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close"
                className="text-white/75 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-[#0A1931]">
              {isIOS ? (
                <div className="space-y-2.5 text-xs leading-relaxed text-slate-600">
                  <p className="font-bold text-[#0F2547] text-sm">
                    {language === 'so' ? 'iPhone / iPad (Safari):' : 'iPhone / iPad (Safari):'}
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#FFF7ED] text-[#F97316] font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span className="flex items-center gap-1 flex-wrap">
                      {language === 'so' ? 'Taabo Share' : 'Tap Share'}
                      <Share className="w-3.5 h-3.5 text-[#0F2547] inline" />
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#FFF7ED] text-[#F97316] font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span>
                      {language === 'so'
                        ? 'Dooro "Add to Home Screen".'
                        : 'Tap "Add to Home Screen".'}
                    </span>
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 text-xs leading-relaxed text-slate-600">
                  <p className="font-bold text-[#0F2547] text-sm">
                    {language === 'so' ? 'Android / Desktop:' : 'Android / Desktop:'}
                  </p>
                  <p className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#3BA54C] shrink-0 mt-0.5" />
                    <span>
                      {language === 'so'
                        ? 'Ku fur Chrome ama Edge.'
                        : 'Open in Chrome or Edge.'}
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#3BA54C] shrink-0 mt-0.5" />
                    <span>
                      {language === 'so'
                        ? 'Dooro "Install" ama "Add to Home screen".'
                        : 'Click "Install" or "Add to Home screen".'}
                    </span>
                  </p>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="px-4 py-2 rounded-xl bg-[#0F2547] hover:bg-[#173463] text-white font-bold text-xs"
                >
                  {language === 'so' ? 'OK' : 'OK'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
