import React from 'react';

const EmergencySection = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full bg-[#121c24] text-white border-t border-slate-800">
      <div className="max-w-[1440px] mx-auto w-full px-5 sm:px-8 lg:px-16 pt-6 pb-5">
        {/* Main Row */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          {/* Left: Text */}
          <div className="max-w-lg">
            <h3 className="text-xl sm:text-2xl font-bold text-white mb-1">
              Need Roadside Assistance?
            </h3>
            <p className="text-slate-300 text-sm leading-relaxed">
              Our heavy-duty recovery team is available 24/7 across Masafi and Fujairah.
            </p>
          </div>

          {/* Center: 3 Service Assurances */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:gap-9">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-[#1e2f38] border border-slate-700/80 text-amber-300 flex items-center justify-center flex-shrink-0">
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Fast Dispatch
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-[#1e2f38] border border-slate-700/80 text-emerald-400 flex items-center justify-center flex-shrink-0">
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Certified Crew
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-[#1e2f38] border border-slate-700/80 text-sky-300 flex items-center justify-center flex-shrink-0">
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                24/7 Service
              </span>
            </div>
          </div>

          {/* Right: Action Button */}
          <div className="w-full lg:w-auto flex lg:justify-end">
            <a
              href="tel:+971508821944"
              title="Call +971-50-882-1944"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white px-6 py-3 rounded-xl text-sm font-bold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121c24]"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
              <span>Call Recovery</span>
            </a>
          </div>
        </div>

        {/* Integrated Centered Copyright Line */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 text-center text-xs text-slate-400">
          &copy; {currentYear} Al-Waqar Transport L.L.C. All rights reserved.
        </div>
      </div>
    </footer>
  );
};

export default EmergencySection;