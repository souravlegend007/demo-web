import React, { useState, useEffect } from 'react';
import { getLiveNoticesList, subscribeToNoticesUpdates } from '../data/noticeManager';
import { Notice } from '../types';

interface TopBarProps {
  onOpenTcModal?: () => void;
  onOpenDisclosureModal?: () => void;
  onOpenAdmissionModal?: () => void;
  onNavigate?: (pageId: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onNavigate }) => {
  const [notices, setNotices] = useState<Notice[]>(() => getLiveNoticesList());

  useEffect(() => {
    return subscribeToNoticesUpdates(() => {
      setNotices(getLiveNoticesList());
    });
  }, []);

  const urgentNotices = notices.filter((n) => n.isUrgent);
  // Display up to 6 latest notices in the ticker marquee
  const tickerNotices = notices.slice(0, 6);

  return (
    <header className="text-xs">
      {/* Running Marquee Alert in Warm Golden Yellow (#f3b745) */}
      <div className="bg-[#f3b745] text-slate-900 font-semibold py-1.5 px-3 sm:px-4 overflow-hidden flex items-center border-b border-[#e5a832]">
        <div className="flex items-center overflow-hidden flex-1 min-w-0">
          <div className="bg-[#ef5a5a] text-white uppercase tracking-wider text-[10px] px-2.5 py-0.5 rounded-full mr-3 shrink-0 font-extrabold flex items-center gap-1 shadow-xs">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-white animate-pulse mr-0.5"></span>
            Flash Alert
          </div>
          <div className="relative overflow-hidden w-full whitespace-nowrap">
            <div className="animate-marquee inline-flex items-center gap-6 text-xs font-semibold text-slate-900 tracking-wide">
              {/* Urgent notices highlighted first */}
              {urgentNotices.map((uNotice) => (
                <React.Fragment key={`urgent-${uNotice.id}`}>
                  <button
                    type="button"
                    onClick={() => onNavigate?.('notices')}
                    className="inline-flex items-center gap-1.5 bg-red-600 text-white font-extrabold px-2 py-0.5 rounded text-[11px] hover:bg-red-700 transition cursor-pointer shadow-xs"
                  >
                    <span className="uppercase tracking-wider">URGENT:</span>
                    <span>{uNotice.title}</span>
                  </button>
                  <span className="text-slate-600">•</span>
                </React.Fragment>
              ))}

              {/* Dynamic live notices from Admin Portal */}
              {tickerNotices.map((notice) => (
                <React.Fragment key={`notice-${notice.id}`}>
                  <button
                    type="button"
                    onClick={() => onNavigate?.('notices')}
                    className="hover:text-red-800 transition cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <span className="font-extrabold text-[#183648]">★ [{notice.category.toUpperCase()}]:</span>
                    <span>{notice.title}</span>
                    <span className="text-[10px] font-normal text-slate-700 opacity-80">({notice.date})</span>
                  </button>
                  <span className="text-slate-600">•</span>
                </React.Fragment>
              ))}

              {/* School Motto and CBSE Affiliation info */}
              <span>★ MOTTO: <strong className="text-[#ef5a5a]">COME TO LEARN, GO TO SERVE</strong></span>
              <span className="text-slate-600">•</span>
              <span>★ CBSE AFFILIATION NO: 2080002 | SCHOOL CODE: 35375</span>
              <span className="text-slate-600">•</span>
              <span>★ NO DONATION &amp; NO CAPITATION FEE</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
