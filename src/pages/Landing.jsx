import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import heroImg from '../assets/hero.png';
import bgImg from '../assets/outpost_loading_bg.png';
import './Landing.css';

const RELEASES = [
  {
    code: 'OP-01',
    title: 'Basecamp Channels',
    desc: 'Encrypted tactical rooms with real-time presence, threaded replies, and instant file relays.',
    meta: 'CORE // ACTIVE',
  },
  {
    code: 'OP-02',
    title: 'Ai-Scout Nexus',
    desc: 'Local-first neural assistant for automated campsite provisioning, live clock, and voice modulation.',
    meta: 'AI // NEURAL',
  },
  {
    code: 'OP-03',
    title: 'Voice Expeditions',
    desc: 'Low-latency WebRTC audio rooms built for technical teams, squads, and late-night builds.',
    meta: 'AUDIO // LIVE',
  },
  {
    code: 'OP-04',
    title: 'Scout-Guardian',
    desc: 'Zero-trust perimeter defense with payload sanitization, rate limiting, and auto-recovery.',
    meta: 'SEC // AEGIS',
  },
];

const ROSTER = [
  { tag: 'COMMS', name: 'Encrypted Basecamps', count: '24/7' },
  { tag: 'AI CORE', name: 'Ai-Scout Engine', count: '294 INTENTS' },
  { tag: 'SPEECH', name: 'Real-Time Dictation', count: 'LIVE STT' },
  { tag: 'DEFENSE', name: 'Scout-Guardian WAF', count: 'LEVEL 1' },
];

const DATES = [
  { release: 'OP-01 · Basecamp Core', scope: 'WebSocket & E2EE', status: 'Operational', date: '2026-06-17' },
  { release: 'OP-02 · Ai-Scout Nexus', scope: 'Neural Classifier', status: 'Operational', date: '2026-11-11' },
  { release: 'OP-03 · Voice & STT', scope: 'Live Speech Stream', status: 'Operational', date: '2026-11-11' },
  { release: 'OP-04 · Portal Release', scope: 'Dark Label v3.1', status: 'Live', date: '2026-12-09' },
];

export default function Landing() {
  const portalRef = useRef(null);
  const imgRef = useRef(null);
  const duotoneRef = useRef(null);
  const panelLeftRef = useRef(null);
  const panelRightRef = useRef(null);
  const dotAmberRef = useRef(null);
  const dotTealRef = useRef(null);
  const titleRef = useRef(null);
  const halfLeftRef = useRef(null);
  const halfRightRef = useRef(null);
  const circleRef = useRef(null);
  const statementRef = useRef(null);

  // Throwable Deck State
  const [order, setOrder] = useState([0, 1, 2, 3]);
  const [drag, setDrag] = useState({ active: false, x: 0, y: 0, startX: 0, startY: 0 });
  const [throwing, setThrowing] = useState(null); // { dir: 1 | -1 }
  const deckRef = useRef(null);

  // 1. Scroll-bound Portal & Statement Circle (reversible)
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = null;

    const update = () => {
      rafId = null;
      const portal = portalRef.current;
      if (portal) {
        const rect = portal.getBoundingClientRect();
        const scrollable = Math.max(1, portal.offsetHeight - window.innerHeight);
        const p = Math.min(1, Math.max(0, -rect.top / scrollable));

        if (imgRef.current) {
          const scale = 1.18 - p * 0.18;
          imgRef.current.style.transform = `scale(${scale.toFixed(4)})`;
        }
        if (duotoneRef.current) {
          duotoneRef.current.style.opacity = (p * 0.32).toFixed(3);
        }
        if (panelLeftRef.current) {
          panelLeftRef.current.style.transform = `translate3d(${(-p * 105).toFixed(2)}%, 0, 0)`;
        }
        if (panelRightRef.current) {
          panelRightRef.current.style.transform = `translate3d(${(p * 105).toFixed(2)}%, 0, 0)`;
        }
        if (dotAmberRef.current) {
          dotAmberRef.current.style.transform = `translate3d(${(-p * 42).toFixed(2)}vw, ${(-p * 38).toFixed(2)}vh, 0)`;
        }
        if (dotTealRef.current) {
          dotTealRef.current.style.transform = `translate3d(${(p * 42).toFixed(2)}vw, ${(p * 38).toFixed(2)}vh, 0)`;
        }
        if (titleRef.current) {
          const titleScale = 1 + p * 0.18;
          const tracking = 0.06 - p * 0.09; // tightens from +0.06em to -0.03em as it grows
          titleRef.current.style.transform = `scale(${titleScale.toFixed(4)})`;
          titleRef.current.style.letterSpacing = `${tracking.toFixed(4)}em`;
        }
        if (halfLeftRef.current) {
          halfLeftRef.current.style.transform = `translate3d(${(-p * 52).toFixed(2)}%, 0, 0)`;
        }
        if (halfRightRef.current) {
          halfRightRef.current.style.transform = `translate3d(${(p * 52).toFixed(2)}%, 0, 0)`;
        }
      }

      const stmt = statementRef.current;
      if (stmt && circleRef.current) {
        const sRect = stmt.getBoundingClientRect();
        const sp = Math.min(1, Math.max(0, (window.innerHeight - sRect.top) / (window.innerHeight + sRect.height)));
        const driftY = (sp - 0.5) * 90;
        const rot = sp * 36;
        circleRef.current.style.transform = `translate3d(0, calc(-50% + ${driftY.toFixed(1)}px), 0) rotate(${rot.toFixed(1)}deg)`;
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  // 2. One-shot Entry Reveals (scoped to .reveal-ready only if reduced-motion is not set)
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    document.documentElement.classList.add('reveal-ready');
    const els = document.querySelectorAll('[data-reveal]');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // 3. Throwable Card Deck Handlers
  const advanceDeck = useCallback((dir = 1) => {
    if (throwing) return;
    setThrowing({ dir });
    setTimeout(() => {
      setOrder((prev) => [...prev.slice(1), prev[0]]);
      setThrowing(null);
    }, 240);
  }, [throwing]);

  const onPointerDown = (e) => {
    if (throwing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ active: true, x: 0, y: 0, startX: e.clientX, startY: e.clientY });
  };

  const onPointerMove = (e) => {
    if (!drag.active) return;
    setDrag((d) => ({ ...d, x: e.clientX - d.startX, y: e.clientY - d.startY }));
  };

  const onPointerUp = (e) => {
    if (!drag.active) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const width = deckRef.current?.offsetWidth || 360;
    const threshold = width * 0.1;
    if (Math.abs(drag.x) > threshold) {
      advanceDeck(drag.x > 0 ? 1 : -1);
    }
    setDrag({ active: false, x: 0, y: 0, startX: 0, startY: 0 });
  };

  const onDeckKeyDown = (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      advanceDeck(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      advanceDeck(-1);
    }
  };

  const activeIdx = order[0];

  return (
    <div className="lp-root">
      {/* NAVIGATION */}
      <nav className="lp-nav">
        <a href="#top" className="lp-nav-brand">
          OUTPOST<span className="lp-nav-brand-dot">.</span>
        </a>
        <div className="lp-nav-links">
          <a href="#statement" className="lp-nav-link">Manifesto</a>
          <a href="#releases" className="lp-nav-link">Releases</a>
          <a href="#roster" className="lp-nav-link">Roster</a>
          <a href="#dates" className="lp-nav-link">Dates</a>
          <Link to="/app" className="lp-nav-pill">Open App</Link>
        </div>
      </nav>

      {/* 1. PORTAL HERO */}
      <section id="top" ref={portalRef} className="lp-portal">
        <div className="lp-portal-stage">
          <img ref={imgRef} src={heroImg} alt="Outpost Basecamp" className="lp-portal-img" />
          <div ref={duotoneRef} className="lp-portal-duotone" style={{ opacity: 0 }} />
          <div className="lp-portal-veil" />

          <div ref={panelLeftRef} className="lp-portal-panel lp-portal-panel--left" />
          <div ref={panelRightRef} className="lp-portal-panel lp-portal-panel--right" />

          <span ref={dotAmberRef} className="lp-portal-dot lp-portal-dot--amber" />
          <span ref={dotTealRef} className="lp-portal-dot lp-portal-dot--teal" />

          <h1 ref={titleRef} className="lp-portal-title">
            <span ref={halfLeftRef} className="lp-portal-half">OUT</span>
            <span ref={halfRightRef} className="lp-portal-half">POST</span>
          </h1>

          <div className="lp-portal-meta lp-portal-meta--top">
            <span className="lp-label">OUTPOST // BASECAMP</span>
            <span className="lp-label">SCROLL TO OPEN</span>
          </div>
          <div className="lp-portal-meta lp-portal-meta--bottom">
            <span className="lp-label">E2EE TACTICAL COMMS</span>
            <span className="lp-label">2026 EDITION</span>
          </div>
        </div>
      </section>

      {/* 2. STATEMENT FOLD */}
      <section id="statement" ref={statementRef} className="lp-statement">
        <div className="lp-statement-inner" data-reveal>
          <div className="lp-statement-numeral" aria-hidden="true">01</div>
          <span className="lp-label">01 / MANIFESTO</span>
          <p className="lp-statement-copy">
            Digital basecamps built for teams who demand{' '}
            <span className="lp-statement-amber">sovereign signal</span>{' '}
            over noisy feeds.
          </p>
        </div>
        <img ref={circleRef} src={bgImg} alt="" className="lp-statement-circle" aria-hidden="true" />
      </section>

      {/* 3. RELEASES + THROWABLE CARD DECK */}
      <section id="releases" className="lp-releases">
        <div className="lp-releases-grid">
          <div data-reveal>
            <span className="lp-label">02 / CATALOGUE</span>
            <h2 className="lp-releases-title">Four core systems. One basecamp.</h2>
            <p className="lp-releases-lede">
              Every module in Outpost is engineered for low-latency collaboration, local-first AI assistance, and zero-trust perimeter defense.
            </p>
            <div className="lp-btn-row">
              <Link to="/app" className="lp-btn">Enter Basecamp</Link>
              <Link to="/auth" className="lp-btn lp-btn--teal">Create Account</Link>
            </div>
          </div>

          <div className="lp-deck-wrap" data-reveal>
            <div
              ref={deckRef}
              className="lp-deck"
              tabIndex={0}
              role="region"
              aria-label="Outpost system releases deck"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onKeyDown={onDeckKeyDown}
            >
              {order.map((idx, pos) => {
                const item = RELEASES[idx];
                const isTop = pos === 0;
                let transform = `translate3d(${pos * 6}px, ${-pos * 5}px, 0) scale(${1 - pos * 0.035}) rotate(${pos * 1.8}deg)`;
                let transition = 'transform 0.32s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease';
                let opacity = 1 - pos * 0.14;

                if (isTop && drag.active) {
                  const rot = drag.x * 0.06;
                  transform = `translate3d(${drag.x}px, ${drag.y * 0.35}px, 0) scale(1.02) rotate(${rot}deg)`;
                  transition = 'none';
                } else if (isTop && throwing) {
                  const w = deckRef.current?.offsetWidth || 380;
                  transform = `translate3d(${throwing.dir * w * 1.15}px, -28px, 0) scale(0.96) rotate(${throwing.dir * 18}deg)`;
                  opacity = 0;
                }

                return (
                  <article
                    key={item.code}
                    className="lp-card"
                    style={{
                      zIndex: RELEASES.length - pos,
                      transform,
                      transition,
                      opacity,
                    }}
                  >
                    <div className="lp-card-top">
                      <span className="lp-label lp-card-code">{item.code}</span>
                      <span className="lp-label">{pos + 1} / {RELEASES.length}</span>
                    </div>
                    <div>
                      <h3 className="lp-card-title">{item.title}</h3>
                      <p className="lp-card-desc">{item.desc}</p>
                    </div>
                    <div className="lp-card-foot">
                      <span className="lp-label">{item.meta}</span>
                      <span className="lp-label" style={{ color: 'var(--lp-teal)' }}>OUTPOST</span>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="lp-deck-meta">
              <span className="lp-label">Drag, throw, or use ← → keys</span>
              <div className="lp-dots">
                {RELEASES.map((r, i) => (
                  <button
                    key={r.code}
                    type="button"
                    aria-label={`Show ${r.title}`}
                    className={`lp-dot ${activeIdx === i ? 'is-active' : ''}`}
                    onClick={() => advanceDeck(1)}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. ROSTER */}
      <section id="roster" className="lp-roster">
        <div className="lp-section-inner" data-reveal>
          <span className="lp-label">03 / ROSTER</span>
          <div className="lp-roster-list">
            {ROSTER.map((row) => (
              <div key={row.name} className="lp-roster-row">
                <span className="lp-label lp-roster-tag">{row.tag}</span>
                <span className="lp-roster-name">{row.name}</span>
                <span className="lp-roster-count">{row.count}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. DATES TABLE */}
      <section id="dates" className="lp-dates">
        <div className="lp-section-inner" data-reveal>
          <span className="lp-label">04 / RELEASE LOG</span>
          <table className="lp-dates-table">
            <thead>
              <tr>
                <th>Release</th>
                <th>Scope</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {DATES.map((d) => (
                <tr key={d.release}>
                  <td>{d.release}</td>
                  <td>{d.scope}</td>
                  <td>{d.status}</td>
                  <td>{d.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 6. CLOSE */}
      <footer className="lp-close">
        <div className="lp-close-top" data-reveal>
          <div>
            <h2 className="lp-close-headline">Ready to deploy your basecamp?</h2>
            <p className="lp-close-fine">End-to-end encrypted. Built for technical teams &amp; squads.</p>
          </div>
          <div className="lp-btn-row">
            <Link to="/app" className="lp-btn">Open App</Link>
            <Link to="/auth" className="lp-btn lp-btn--teal">Sign In</Link>
          </div>
        </div>

        <div className="lp-close-strip">
          <span className="lp-label">&copy; 2026 OUTPOST BASECAMP</span>
          <span className="lp-label">SIGNAL FREQUENCY // LEVEL 1</span>
        </div>

        <div className="lp-close-wordmark" aria-hidden="true">
          OUTPOST
        </div>
      </footer>
    </div>
  );
}
