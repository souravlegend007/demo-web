import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Bell,
  Calendar,
  ChevronRight,
  Pause,
  Play,
  FileText,
  Sparkles,
  X,
  AlertCircle,
  Clock,
  MapPin,
  Building,
  Maximize2,
  Minimize2,
  Search,
  Filter,
  Printer,
  BookOpen,
  ArrowUpRight,
} from 'lucide-react';
import { Notice } from '../types';
import { getLiveNoticesList, subscribeToNoticesUpdates } from '../data/noticeManager';

interface ScrollingNoticeBoardProps {
  onNavigate?: (pageId: string) => void;
  className?: string;
}

export const ScrollingNoticeBoard: React.FC<ScrollingNoticeBoardProps> = ({
  onNavigate,
  className = '',
}) => {
  const [notices, setNotices] = useState<Notice[]>(() => getLiveNoticesList());
  const [isPaused, setIsPaused] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isHoveredRef = useRef(false);

  // Keep notices updated in real-time when changed from admin portal
  useEffect(() => {
    return subscribeToNoticesUpdates(() => {
      setNotices(getLiveNoticesList());
    });
  }, []);

  // Auto-scroll mechanism for the compact board
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || isFullScreen) return;

    let animationFrameId: number;
    let lastTime = performance.now();
    const scrollSpeed = 0.5; // pixels per frame at 60fps

    const step = (currentTime: number) => {
      if (!isPaused && !isHoveredRef.current && container) {
        const delta = (currentTime - lastTime) / 16.67; // normalize to ~60fps
        container.scrollTop += scrollSpeed * delta;

        // When reached the bottom, smoothly loop back to top
        if (container.scrollTop + container.clientHeight >= container.scrollHeight - 2) {
          container.scrollTop = 0;
        }
      }
      lastTime = currentTime;
      animationFrameId = requestAnimationFrame(step);
    };

    animationFrameId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isPaused, isFullScreen]);

  // Handle ESC key to exit full screen or close modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedNotice) {
          setSelectedNotice(null);
        } else if (isFullScreen) {
          setIsFullScreen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNotice, isFullScreen]);

  // Lock body scroll when in full screen or modal
  useEffect(() => {
    if (isFullScreen || selectedNotice) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isFullScreen, selectedNotice]);

  const handleMouseEnter = () => {
    isHoveredRef.current = true;
  };

  const handleMouseLeave = () => {
    isHoveredRef.current = false;
  };

  const handleTouchStart = () => {
    isHoveredRef.current = true;
  };

  const handleTouchEnd = () => {
    setTimeout(() => {
      isHoveredRef.current = false;
    }, 1500);
  };

  const handleViewAllClick = () => {
    if (isFullScreen) {
      setIsFullScreen(false);
    }
    if (onNavigate) {
      onNavigate('notices');
    }
  };

  // Distinct categories list for filtering
  const categories = useMemo(() => {
    const set = new Set<string>();
    notices.forEach((n) => {
      if (n.category) set.add(n.category);
    });
    return ['All', ...Array.from(set)];
  }, [notices]);

  // Filtered notices for full screen view
  const filteredNotices = useMemo(() => {
    return notices.filter((notice) => {
      const matchesCat =
        selectedCategory === 'All' ||
        notice.category.toLowerCase() === selectedCategory.toLowerCase();
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        notice.title.toLowerCase().includes(q) ||
        notice.description.toLowerCase().includes(q) ||
        notice.department?.toLowerCase().includes(q) ||
        notice.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [notices, searchQuery, selectedCategory]);

  return (
    <>
      {/* ================= COMPACT NOTICE BOARD (14cm x 12cm) ================= */}
      <div
        id="homepage-notice-board"
        style={{ width: '12cm', height: '14cm' }}
        className={`w-full sm:w-[12cm] h-[14cm] max-w-full bg-white rounded-xl shadow-lg border-2 border-[#183648]/15 flex flex-col overflow-hidden shrink-0 transition-all hover:shadow-xl ${className}`}
        aria-label="School Notice Board"
      >
        {/* Notice Board Header with Military Navy & Coral Theme */}
        <div className="bg-[#183648] text-white px-3 py-2.5 flex items-center justify-between shrink-0 border-b-2 border-[#f3b745] select-none">
          <div
            className="flex items-center gap-2 cursor-pointer group"
            onClick={() => setIsFullScreen(true)}
            title="Click to expand to full-screen view"
          >
            <div className="relative flex items-center justify-center">
              <div className="w-6 h-6 rounded-full bg-[#ef5a5a] text-white flex items-center justify-center shadow-xs">
                <Bell className="w-3.5 h-3.5 animate-bounce" />
              </div>
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-white group-hover:text-amber-300 transition-colors">
                  Notice Board
                </h3>
                <span className="bg-[#ef5a5a] text-[9px] font-extrabold px-1.5 py-0.2 rounded-full text-white uppercase tracking-wider shadow-xs">
                  Live
                </span>
              </div>
              <p className="text-[10px] text-slate-300 font-medium leading-none mt-0.5 flex items-center gap-1">
                <span>Circulars &amp; Updates</span>
                <span className="text-amber-300 text-[9px] hidden sm:inline">(Click to expand)</span>
              </p>
            </div>
          </div>

          {/* Action Buttons in Header: Play/Pause and Expand Full Screen */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsPaused((prev) => !prev)}
              className="p-1 rounded bg-white/10 hover:bg-white/20 text-white transition text-xs flex items-center gap-1 px-1.5 cursor-pointer"
              title={isPaused ? 'Resume auto-scroll' : 'Pause auto-scroll'}
              aria-label={isPaused ? 'Resume auto-scroll' : 'Pause auto-scroll'}
            >
              {isPaused ? (
                <>
                  <Play className="w-3 h-3 text-emerald-400 fill-emerald-400" />
                  <span className="text-[9px] font-bold text-emerald-400">Play</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3 text-amber-300 fill-amber-300" />
                  <span className="text-[9px] font-bold text-amber-300">Pause</span>
                </>
              )}
            </button>

            {/* Expand / Full-Screen Button */}
            <button
              id="expand-notice-board-btn"
              onClick={() => setIsFullScreen(true)}
              className="p-1 rounded bg-[#38b6d8] hover:bg-[#2da3c2] text-slate-950 font-bold transition text-xs flex items-center gap-1 px-2 cursor-pointer shadow-xs"
              title="Expand to Full-Screen View"
              aria-label="Expand to Full-Screen View"
            >
              <Maximize2 className="w-3 h-3" />
              <span className="text-[9px] font-black uppercase">Expand</span>
            </button>
          </div>
        </div>

        {/* Scrollable Notice Area */}
        <div
          ref={scrollContainerRef}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2.5 bg-slate-50/70 select-text scroll-smooth focus:outline-none"
          tabIndex={0}
          role="region"
          aria-label="Scrolling Notices List"
        >
          {/* Duplicate list to enable continuous loop without jumping */}
          {notices.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-4 text-slate-400">
              <Bell className="w-8 h-8 text-slate-300 mb-2" />
              <p className="text-xs font-bold text-slate-600">No Active Circulars</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Notices published in the Admin Portal will appear here.</p>
            </div>
          ) : (
            [...notices, ...notices].map((notice, idx) => {
              const isNew = notice.isNew ?? (idx < 2 || notice.isUrgent);
              return (
                <div
                  key={`${notice.id}-${idx}`}
                  onClick={() => setSelectedNotice(notice)}
                  className="group relative p-2.5 bg-white rounded-lg border border-slate-200 hover:border-[#38b6d8] shadow-xs hover:shadow-sm transition-all duration-200 cursor-pointer"
                >
                {/* Notice Top Meta: Category + Date */}
                <div className="flex items-center justify-between gap-1 mb-1">
                  <div className="flex items-center gap-1">
                    <span
                      className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-sm ${
                        notice.isUrgent
                          ? 'bg-red-100 text-red-700 border border-red-200'
                          : 'bg-[#38b6d8]/15 text-[#1b7e9b] border border-[#38b6d8]/30'
                      }`}
                    >
                      {notice.category}
                    </span>
                    {isNew && (
                      <span className="text-[8px] font-black uppercase px-1 py-0.2 rounded-xs bg-[#f3b745] text-slate-900 animate-pulse">
                        NEW
                      </span>
                    )}
                  </div>

                  <span className="flex items-center gap-1 text-[10px] text-slate-500 font-medium shrink-0">
                    <Calendar className="w-2.5 h-2.5 text-slate-400" />
                    <span>{notice.date}</span>
                  </span>
                </div>

                {/* Notice Title */}
                <h4 className="text-xs font-bold text-slate-800 group-hover:text-[#ef5a5a] transition-colors leading-snug line-clamp-2">
                  {notice.title}
                </h4>

                {/* Short Snippet */}
                <p className="text-[11px] text-slate-600 line-clamp-2 mt-1 leading-relaxed">
                  {notice.description}
                </p>

                {/* Footer read prompt */}
                <div className="mt-1.5 pt-1.5 border-t border-slate-100 flex items-center justify-between text-[10px]">
                  <span className="text-slate-400 font-medium truncate max-w-[150px]">
                    {notice.department}
                  </span>
                  <span className="text-[#38b6d8] font-bold group-hover:underline flex items-center gap-0.5 shrink-0">
                    Details
                    <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </div>
            );
          })
        )}
        </div>

        {/* Notice Board Footer with Full Screen Trigger */}
        <div className="p-2 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-[11px] shrink-0">
          <button
            onClick={() => setIsFullScreen(true)}
            className="text-slate-700 hover:text-[#183648] font-bold text-[10px] flex items-center gap-1 bg-white hover:bg-slate-200/80 px-2 py-1 rounded-md border border-slate-300/80 shadow-2xs transition cursor-pointer"
            title="Expand to Full Screen View"
          >
            <Maximize2 className="w-3 h-3 text-[#38b6d8]" />
            <span>Full View</span>
          </button>
          <button
            onClick={handleViewAllClick}
            className="text-[11px] font-extrabold text-[#ef5a5a] hover:text-[#c43636] flex items-center gap-1 group transition cursor-pointer"
          >
            <span>View All Notices</span>
            <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </div>

      {/* ================= FULL-SCREEN EXPANDED VIEW ================= */}
      {isFullScreen && (
        <div
          id="fullscreen-notice-board-overlay"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex flex-col p-2 sm:p-4 md:p-6 animate-in fade-in zoom-in-95 duration-200"
          role="dialog"
          aria-modal="true"
          aria-label="Full-Screen School Notice Board"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full h-full max-w-6xl mx-auto flex flex-col overflow-hidden border border-slate-200">
            {/* Full-Screen Top Header Bar */}
            <div className="bg-[#183648] text-white px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0 border-b-4 border-[#f3b745]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#ef5a5a] text-white flex items-center justify-center shadow-md shrink-0">
                  <Bell className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-black uppercase tracking-wide text-white">
                      Official Notice Board &amp; Circulars
                    </h2>
                    <span className="bg-[#ef5a5a] text-[10px] font-extrabold px-2 py-0.5 rounded-full text-white uppercase tracking-wider shadow-xs">
                      {notices.length} Circulars
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 font-medium">
                    Assam Rifles Public School, Agartala — Academic, Administrative &amp; Examination Notices
                  </p>
                </div>
              </div>

              {/* Close and Controls */}
              <div className="flex items-center gap-2">
                <span className="hidden md:inline-block text-[11px] text-slate-400 bg-white/10 px-2.5 py-1 rounded">
                  Press <kbd className="font-bold text-amber-300">ESC</kbd> to exit
                </span>
                <button
                  onClick={() => setIsFullScreen(false)}
                  className="bg-white/15 hover:bg-red-600 text-white font-bold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Close Full Screen (Esc)"
                  aria-label="Close Full Screen"
                >
                  <Minimize2 className="w-4 h-4" />
                  <span>Exit Full View</span>
                </button>
              </div>
            </div>

            {/* Filter and Search Toolbar */}
            <div className="bg-slate-50 p-3 sm:p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
                <span className="text-xs font-bold text-slate-600 flex items-center gap-1 mr-1 shrink-0">
                  <Filter className="w-3.5 h-3.5 text-[#38b6d8]" />
                  Category:
                </span>
                {categories.map((cat) => {
                  const isActive = selectedCategory.toLowerCase() === cat.toLowerCase();
                  return (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                        isActive
                          ? 'bg-[#183648] text-white shadow-xs'
                          : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Search Box */}
              <div className="relative min-w-[240px] sm:min-w-[280px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search notices, exams, forms..."
                  className="w-full pl-9 pr-8 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#38b6d8] focus:border-transparent"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Full-Screen Scrollable Content Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100/60">
              {filteredNotices.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center text-center p-6 bg-white rounded-xl border border-slate-200">
                  <AlertCircle className="w-10 h-10 text-slate-300 mb-2" />
                  <h4 className="text-sm font-bold text-slate-700">No notices found</h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm">
                    No circulars matched "{searchQuery}" under {selectedCategory}. Try resetting your search or filter.
                  </p>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                    }}
                    className="mt-3 px-3 py-1.5 text-xs font-bold bg-[#38b6d8] text-white rounded-md hover:bg-[#2da3c2] transition cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredNotices.map((notice, idx) => {
                    const isNew = idx < 2 || notice.isUrgent;
                    return (
                      <div
                        key={notice.id}
                        onClick={() => setSelectedNotice(notice)}
                        className="bg-white rounded-xl border border-slate-200 hover:border-[#38b6d8] p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group cursor-pointer relative"
                      >
                        {notice.isUrgent && (
                          <div className="absolute -top-2 right-4 bg-red-600 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full shadow-xs flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            Urgent
                          </div>
                        )}

                        <div>
                          {/* Metadata row */}
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-[#38b6d8]/15 text-[#1b7e9b] border border-[#38b6d8]/30">
                                {notice.category}
                              </span>
                              {isNew && !notice.isUrgent && (
                                <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded-xs bg-[#f3b745] text-slate-900">
                                  NEW
                                </span>
                              )}
                            </div>
                            <span className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              {notice.date}
                            </span>
                          </div>

                          {/* Title */}
                          <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#ef5a5a] transition-colors leading-snug">
                            {notice.title}
                          </h3>

                          {/* Description */}
                          <p className="text-xs text-slate-600 mt-2 leading-relaxed line-clamp-3">
                            {notice.description}
                          </p>

                          {/* Department & Location */}
                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col gap-1 text-[11px] text-slate-500">
                            {notice.department && (
                              <div className="flex items-center gap-1.5 truncate">
                                <Building className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="truncate">{notice.department}</span>
                              </div>
                            )}
                            {notice.location && (
                              <div className="flex items-center gap-1.5 truncate">
                                <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="truncate">{notice.location}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Read Full Circular button */}
                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                          <span className="text-[11px] font-semibold text-slate-400">
                            Ref: {notice.id.toUpperCase()}
                          </span>
                          <span className="text-[#38b6d8] font-bold group-hover:underline flex items-center gap-1">
                            <span>Read Full Notice</span>
                            <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Full-Screen Footer Bar */}
            <div className="bg-slate-50 px-4 sm:px-6 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-slate-600 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Showing <strong>{filteredNotices.length}</strong> of <strong>{notices.length}</strong> circulars published by ARPS Agartala</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleViewAllClick}
                  className="px-3.5 py-1.5 bg-[#ef5a5a] hover:bg-[#d84848] text-white text-xs font-bold rounded-lg transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Notices Archive Page</span>
                </button>
                <button
                  onClick={() => setIsFullScreen(false)}
                  className="px-3.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-lg transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= NOTICE DETAIL MODAL ================= */}
      {selectedNotice && (
        <div
          className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setSelectedNotice(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl relative border-t-4 border-[#ef5a5a] max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedNotice(null)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              aria-label="Close Notice Modal"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Tags */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span
                className={`text-xs font-bold uppercase px-2.5 py-0.5 rounded-full ${
                  selectedNotice.isUrgent
                    ? 'bg-red-100 text-red-800'
                    : 'bg-[#38b6d8]/20 text-[#1b7e9b]'
                }`}
              >
                {selectedNotice.category}
              </span>
              {selectedNotice.isUrgent && (
                <span className="flex items-center gap-1 text-xs font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Urgent Notice
                </span>
              )}
            </div>

            {/* Modal Title */}
            <h3 className="text-lg font-bold text-slate-900 leading-snug">
              {selectedNotice.title}
            </h3>

            {/* Meta Info */}
            <div className="grid grid-cols-2 gap-2 my-4 p-3 bg-slate-50 rounded-xl text-xs text-slate-600">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>Date: <strong>{selectedNotice.date}</strong></span>
              </div>
              <div className="flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">Dept: <strong>{selectedNotice.department}</strong></span>
              </div>
              {selectedNotice.location && (
                <div className="flex items-center gap-1.5 col-span-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Venue / Office: <strong>{selectedNotice.location}</strong></span>
                </div>
              )}
            </div>

            {/* Notice Full Description */}
            <div className="text-slate-700 text-sm leading-relaxed space-y-3 font-sans">
              <p>{selectedNotice.description}</p>
              <p className="text-xs text-slate-500 italic">
                Note: For further queries or verification, students and guardians are advised to contact the administrative desk during official working hours (8:00 AM – 2:00 PM).
              </p>
            </div>

            {/* Action Buttons */}
            <div className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => {
                  setSelectedNotice(null);
                  if (!isFullScreen) setIsFullScreen(true);
                }}
                className="px-4 py-2 text-xs font-bold bg-[#183648] hover:bg-[#102432] text-white rounded-lg shadow-sm transition flex items-center gap-1.5 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>View In Full Screen</span>
              </button>

              <button
                onClick={() => setSelectedNotice(null)}
                className="px-4 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
