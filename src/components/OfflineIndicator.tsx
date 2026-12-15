import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { Language } from '../types/smc';

interface OfflineIndicatorProps {
  language?: Language;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  language = 'en',
}) => {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-[90] flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#0F2547] text-white border border-[#F97316] shadow-xl text-xs font-bold"
    >
      <WifiOff className="w-4 h-4 text-[#F97316] shrink-0" />
      <span>
        {language === 'so'
          ? 'Internet ma jiro · Xogta offline-ka ah ayaa shaqeyneysa'
          : 'You are offline · Cached portal data available'}
      </span>
    </div>
  );
};
