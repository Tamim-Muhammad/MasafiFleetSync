import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';

// Layout-only wrapper: off-canvas drawer below lg, transparent (display: contents) on lg+.
const ResponsiveSidebar = ({ children }) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label="Toggle navigation"
        onClick={() => setOpen((o) => !o)}
        className="lg:hidden fixed top-5 left-3 z-[60] p-2 rounded-lg bg-[#0B2A4D] text-white shadow-lg"
      >
        {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>
      {open && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/50" onClick={() => setOpen(false)} />
      )}
      <div
        onClick={(e) => { if (e.target.closest('a')) setOpen(false); }}
        className={`fixed inset-y-0 left-0 z-50 max-w-[85vw] overflow-y-auto transition-transform duration-200 lg:contents ${
          open ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        {children}
      </div>
    </>
  );
};

export default ResponsiveSidebar;
