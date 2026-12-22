import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

// Icons
import tankerIcon from '../../../assets/icons/tanker-icon.webp';
import excavatorIcon from '../../../assets/icons/excavator-icon.webp';

// Backgrounds
import heroBg1 from '../../../assets/images/hero-bg.webp';
import heroBg2 from '../../../assets/images/hero-bg-2.webp';
import heroBg3 from '../../../assets/images/hero-bg-3.webp';

// Ambient background crossfade (no dots: the text never changes, so there is nothing to choose).
// Each slide has its own crop so the trucks stay on the right, away from the text.
// Every slide must be as realistic as hero-bg.webp; remove any old AI image from
// this list (the slider switches itself off if only one slide is left).
const backgrounds = [
  { src: heroBg1, position: '65% 60%' },
  { src: heroBg2, position: '60% center' },
  { src: heroBg3, position: '70% 70%' },
];

const WRAP = 'max-w-[1440px] mx-auto w-full px-5 sm:px-8 lg:px-16';

const FOCUS_DARK =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1a2831]';
const FOCUS_LIGHT =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D4552] focus-visible:ring-offset-2';

const PATHS = {
  shield:
    'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
  pin: [
    'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z',
    'M15 11a3 3 0 11-6 0 3 3 0 016 0z',
  ],
  calculator:
    'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z',
  clock: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
  droplet: 'M12 3.5C12 3.5 5.5 10 5.5 14.25a6.5 6.5 0 0013 0C18.5 10 12 3.5 12 3.5z',
  map: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7',
  cash: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z',
  calendar: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  doc: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  check: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  bolt: 'M13 10V3L4 14h7v7l9-11h-7z',
  chevron: 'M19 9l-7 7-7-7',
};

const Icon = ({ name, className = 'w-5 h-5', strokeWidth = 1.8 }) => (
  <svg
    className={className}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    {[].concat(PATHS[name]).map((d, i) => (
      <path key={i} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d={d} />
    ))}
  </svg>
);

const trustItems = [
  // Customer benefits (not tech terms); one icon colour to match the navy brand
  { icon: 'shield', color: 'text-slate-100', title: 'Verified Fleet', sub: 'Every license & Mulkiya checked' },
  { icon: 'pin', color: 'text-slate-100', title: 'Live Tracking', sub: 'Follow your truck to the gate' },
  { icon: 'calculator', color: 'text-slate-100', title: 'Upfront Pricing', sub: 'See the price before you book' },
  { icon: 'clock', color: 'text-slate-100', title: '24/7 Dispatch', sub: 'Across Masafi & Fujairah' },
];

const portals = [
  {
    id: 'water',
    tag: 'Bulk Water Dispatch',
    dot: 'bg-emerald-400',
    tagColor: 'text-emerald-300',
    title: 'Bulk Water Delivery',
    desc: 'Scheduled and on-demand tanker deliveries for construction sites, labor camps, and industrial facilities.',
    img: tankerIcon,
    alt: 'Water Tanker',
    features: [
      { icon: 'droplet', title: '1,000–5,000 Gal', sub: 'Tanker Capacities' },
      { icon: 'map', title: 'Real-Time GPS ETA', sub: 'Live Route Tracking' },
      { icon: 'cash', title: 'COD & Digital Slip', sub: 'Instant Delivery Proof' },
    ],
    cta: 'Order Water Tanker',
    to: '/login',
  },
  {
    id: 'fleet',
    tag: 'Commercial Equipment',
    dot: 'bg-sky-400',
    tagColor: 'text-sky-300',
    title: 'Heavy Fleet Leasing',
    desc: 'Daily, weekly, and monthly commercial rentals for excavators, dump trucks, and dedicated tankers.',
    img: excavatorIcon,
    alt: 'Heavy Fleet',
    features: [
      { icon: 'calendar', title: 'Live Availability', sub: 'Instant Slot Booking' },
      { icon: 'doc', title: 'Auto PDF Lease', sub: 'Digital Agreement' },
      { icon: 'check', title: 'Mulkiya Verified', sub: 'UAE Safety Compliant' },
    ],
    cta: 'Browse Rental Showroom',
    to: '/login',
  },
];

const steps = [
  {
    step: '01',
    icon: 'pin',
    tag: 'Distance Matrix API',
    title: 'Pin Location',
    desc: 'Set map coordinates and volume for instant price calculation.',
  },
  {
    step: '02',
    icon: 'shield',
    tag: 'Cloud Vision OCR',
    title: 'Compliance Lock',
    desc: 'System verifies active driver license and Mulkiya status.',
  },
  {
    step: '03',
    icon: 'bolt',
    tag: '30s GPS Telemetry',
    title: 'VRP Dispatch',
    desc: 'Optimized routing with live map tracking and arrival ETA.',
  },
  {
    step: '04',
    icon: 'check',
    tag: '3-State Ledger',
    title: 'COD Settlement',
    desc: 'Cash collection or digital lease is logged and reconciled.',
  },
];

const LandingPage = () => {
  const reduceMotion = useReducedMotion();
  const [currentBg, setCurrentBg] = useState(0);
  const [paused, setPaused] = useState(false);

  const hasSlider = backgrounds.length > 1;

  // Auto-advance; pauses while the mouse is over the hero
  useEffect(() => {
    if (!hasSlider || reduceMotion || paused) return undefined;
    const interval = setInterval(() => {
      setCurrentBg((prev) => (prev + 1) % backgrounds.length);
    }, 6500);
    return () => clearInterval(interval);
  }, [hasSlider, reduceMotion, paused]);

  // Preload the other slides so the crossfade never flashes a blank frame
  useEffect(() => {
    backgrounds.slice(1).forEach(({ src }) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const ease = [0.22, 1, 0.36, 1];

  const fadeUp = reduceMotion
    ? { hidden: { opacity: 1 }, visible: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 18 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease } },
      };

  const heroContainer = {
    hidden: {},
    visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.1, delayChildren: 0.05 } },
  };

  const workflowContainer = {
    hidden: { opacity: reduceMotion ? 1 : 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: reduceMotion ? 0 : 0.14, delayChildren: 0.08 },
    },
  };

  const workflowStep = reduceMotion
    ? { hidden: { opacity: 1 }, visible: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 24, scale: 0.97 },
        visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease } },
      };

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <div className="flex flex-col bg-[#F7F9FA] font-sans text-gray-900 antialiased">
      {/* 1. HERO SECTION */}
      <section
        aria-labelledby="hero-heading"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="relative min-h-[560px] lg:min-h-[620px] flex items-center overflow-hidden bg-[#1a2831] pt-12 pb-16 mt-20"
      >
        <AnimatePresence initial={false}>
          <motion.img
            key={currentBg}
            src={backgrounds[currentBg].src}
            alt=""
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 1.2, ease: 'easeInOut' }}
            className="absolute inset-0 z-0 h-full w-full object-cover"
            style={{ objectPosition: backgrounds[currentBg].position }}
          />
        </AnimatePresence>

        {/* Stronger left scrim so the headline and subtext stay readable on every slide */}
        <div
          className="absolute inset-0 z-10"
          style={{
            background:
              'linear-gradient(90deg, rgba(14,23,30,0.90) 0%, rgba(14,23,30,0.72) 32%, rgba(14,23,30,0.30) 60%, rgba(14,23,30,0.05) 100%)',
          }}
          aria-hidden="true"
        />
        {/* Soft bottom fade into the trust bar */}
        <div
          className="absolute inset-x-0 bottom-0 z-10 h-28"
          style={{ background: 'linear-gradient(0deg, rgba(18,28,36,0.8) 0%, rgba(18,28,36,0) 100%)' }}
          aria-hidden="true"
        />

        <div className={`relative z-20 ${WRAP}`}>
          <motion.div
            className="max-w-xl text-left"
            initial="hidden"
            animate="visible"
            variants={heroContainer}
          >
            <motion.p
              variants={fadeUp}
              className="text-slate-300 text-xs font-semibold tracking-[0.22em] uppercase mb-3.5"
            >
              MASAFI &bull; FUJAIRAH &bull; UAE
            </motion.p>

            <motion.h1
              id="hero-heading"
              variants={fadeUp}
              className="text-4xl sm:text-5xl lg:text-[52px] font-bold text-white tracking-[-0.02em] leading-[1.08] mb-5"
            >
              Bulk Water Delivery &amp; <br />
              <span className="text-[#CBD5E1] font-semibold">Heavy Fleet Leasing</span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              className="text-base sm:text-[17px] text-slate-200/95 mb-8 max-w-md leading-relaxed font-normal"
            >
              Scheduled water tankers, excavators, and dump trucks with upfront pricing and live GPS tracking.
            </motion.p>

            <motion.div variants={fadeUp} className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => scrollToSection('portals')}
                className={`px-6 py-3.5 bg-white hover:bg-slate-100 text-[#121c24] rounded-lg font-bold text-[15px] shadow-md transition-colors cursor-pointer ${FOCUS_DARK}`}
              >
                Explore Services
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('workflow')}
                className={`inline-flex items-center gap-2 px-5 py-3.5 bg-[#121c24]/70 hover:bg-[#121c24]/90 border border-white/25 backdrop-blur-sm text-white rounded-lg font-semibold text-[15px] cursor-pointer transition-colors ${FOCUS_DARK}`}
              >
                <span>How It Works</span>
                <Icon name="chevron" className="w-4 h-4" strokeWidth={2} />
              </button>
            </motion.div>
          </motion.div>
        </div>

      </section>

      {/* 2. TELEMETRY & METRICS BAR */}
      <section
        aria-label="Fleet telemetry and operational metrics"
        className="bg-[#121c24] text-white border-y border-slate-700/80 shadow-md relative z-20"
      >
        <div className={`${WRAP} py-4.5 grid grid-cols-2 lg:grid-cols-4 gap-6 divide-y sm:divide-y-0 sm:divide-x divide-gray-700/60`}>
          {trustItems.map((item, i) => (
            <div
              key={item.title}
              className={`flex items-center gap-3.5 pt-2 sm:pt-0 ${i > 0 ? 'sm:pl-6' : ''}`}
            >
              <div
                className={`w-10 h-10 rounded-lg bg-[#2D4552] flex items-center justify-center flex-shrink-0 ${item.color}`}
              >
                <Icon name={item.icon} className="w-5 h-5" />
              </div>
              <div>
                <div className="text-lg font-bold text-white leading-none mb-1">{item.title}</div>
                <div className="text-xs text-gray-300 font-medium">{item.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. CORE FLEET SERVICES */}
      <section id="portals" aria-labelledby="portals-heading" className="py-10 sm:py-15 bg-[#E6ECF2] border-b border-slate-300">
        <div className={WRAP}>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 'some' }}
            variants={fadeUp}
            className="mb-8 max-w-2xl"
          >
            <span className="text-xs font-bold text-[#2D4552] uppercase tracking-widest block mb-1">
              OUR SERVICES
            </span>
            <h2 id="portals-heading" className="text-2xl sm:text-3xl font-bold text-[#121c24] mb-2">
              Core Fleet Services
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
              Dedicated dispatch and commercial equipment portals built for industrial sites, contractors, and municipal operations across Masafi and Fujairah.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-8 items-stretch">
            {portals.map((p) => (
              <motion.article
                key={p.id}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 'some' }}
                variants={fadeUp}
                className="bg-white border border-slate-300/90 rounded-2xl overflow-hidden shadow-[0_4px_16px_rgba(18,28,36,0.06)] hover:shadow-[0_10px_24px_rgba(18,28,36,0.10)] hover:border-[#2D4552] transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Card Top Header */}
                  <div className="bg-gradient-to-r from-[#121c24] to-[#2D4552] px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-4 text-white">
                    <div>
                      <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider mb-0.5 ${p.tagColor}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${p.dot}`} aria-hidden="true" />
                        {p.tag}
                      </span>
                      <h3 className="text-xl font-bold leading-snug">{p.title}</h3>
                    </div>
                    <div className="w-14 h-12 rounded-xl bg-white/12 border border-white/20 backdrop-blur-sm flex items-center justify-center flex-shrink-0">
                      <img src={p.img} alt={p.alt} className="h-8 w-auto object-contain" />
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 sm:p-6 pb-3 sm:pb-4">
                    <p className="text-slate-700 text-sm sm:text-[15px] leading-relaxed mb-5">
                      {p.desc}
                    </p>

                    <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 list-none p-0">
                      {p.features.map((f) => (
                        <li
                          key={f.title}
                          className="bg-[#F4F7FA] border border-slate-200/90 rounded-xl p-2 sm:p-2.5 flex items-center gap-3 text-left sm:block sm:text-center"
                        >
                          <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 sm:mx-auto sm:mb-1.5 text-[#2D4552]">
                            <Icon name={f.icon} className="w-4 h-4" />
                          </div>
                          <div className="min-w-0"><div className="text-xs sm:text-[13px] font-bold text-[#121c24] leading-snug">
                            {f.title}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            {f.sub}
                          </div></div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Card Footer CTA */}
                <div className="px-4 sm:px-6 pb-4 sm:pb-6 pt-1">
                  <Link
                    to={p.to}
                    className={`w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#2D4552] hover:bg-[#121c24] text-white text-sm font-semibold rounded-xl transition-colors shadow-xs ${FOCUS_LIGHT}`}
                  >
                    <span>{p.cta}</span>
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. VISUAL WORKFLOW STEPPER */}
      <section id="workflow" aria-labelledby="workflow-heading" className="py-12 sm:py-20 bg-white border-b border-gray-200">
        <div className={WRAP}>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 'some' }}
            variants={fadeUp}
            className="text-center max-w-2xl mx-auto mb-8 sm:mb-16"
          >
            <span className="text-xs font-bold text-[#2D4552] uppercase tracking-widest block mb-1.5">
              Dispatch Workflow
            </span>
            <h2 id="workflow-heading" className="text-3xl font-bold text-gray-900">
              How Al-Waqar Transport Operates
            </h2>
          </motion.div>

          <motion.ol
            className="relative grid sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 list-none p-0"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 'some' }}
            variants={workflowContainer}
          >
            <div className="hidden lg:block absolute top-9 left-[12%] right-[12%] h-0.5 bg-gray-200 z-0" aria-hidden="true" />

            {steps.map((item) => (
              <motion.li
                key={item.step}
                variants={workflowStep}
                className="relative z-10 flex flex-col items-center text-center group"
              >
                <div className="w-14 h-14 sm:w-[72px] sm:h-[72px] rounded-2xl bg-[#F7F9FA] border-2 border-gray-200 group-hover:border-[#2D4552] transition-colors flex items-center justify-center mb-3 sm:mb-5 shadow-sm relative">
                  <Icon name={item.icon} className="w-6 h-6 sm:w-8 sm:h-8 text-[#2D4552]" />
                  <span className="absolute -top-2.5 -right-2.5 px-2 py-0.5 rounded-md bg-[#1a2831] text-white font-mono text-xs font-bold shadow-sm">
                    {item.step}
                  </span>
                </div>

                <span className="px-2.5 py-0.5 rounded bg-gray-100 text-[#2D4552] text-xs font-bold uppercase tracking-wider mb-2">
                  {item.tag}
                </span>
                <h3 className="text-lg font-bold text-gray-900 mb-1.5">{item.title}</h3>
                <p className="text-gray-600 text-sm max-w-[250px] leading-relaxed">{item.desc}</p>
              </motion.li>
            ))}
          </motion.ol>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;