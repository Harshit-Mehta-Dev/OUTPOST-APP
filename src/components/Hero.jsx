import React, { useState, useEffect } from 'react';
import { ArrowRight, Rocket, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './Hero.css';

const FULL_TEXT = 'Connect. Code. Conquer.';

const Hero = () => {
  const navigate = useNavigate();
  const [charCount, setCharCount] = useState(0);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setCharCount(FULL_TEXT.length);
      return;
    }

    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      setCharCount(i);
      if (i >= FULL_TEXT.length) {
        clearInterval(timer);
      }
    }, 65);

    return () => clearInterval(timer);
  }, []);

  const typed = FULL_TEXT.slice(0, charCount);
  const part1 = typed.slice(0, 9); // "Connect. "
  const part2 = typed.slice(9, 14); // "Code."
  const part3 = typed.slice(14); // " Conquer."

  const saved = localStorage.getItem('outpost_user');
  const isLoggedIn = saved && saved !== 'undefined' && saved !== 'null';

  return (
    <section className="hero">
      <div className="hero-background" />

      <div className="container hero-content">
        <div className="badge glass-panel">
          <span className="live-dot"></span> Outpost Beta v3.1 is live
        </div>

        <div className="sticker-container" style={{ display: 'inline-block' }}>
          <div className="sticker sticker-left"><Rocket size={24} /></div>
          <h1 className="hero-title" aria-label={FULL_TEXT}>
            <span>{part1}</span>
            {part2 && <span className="text-gradient">{part2}</span>}
            <span>{part3}</span>
            <span className={`hero-typing-cursor ${charCount >= FULL_TEXT.length ? 'is-done' : ''}`} aria-hidden="true">|</span>
          </h1>
          <div className="sticker sticker-right"><Zap size={24} /></div>
        </div>

        <p className="hero-subtitle">
          The ultimate low-latency communication nexus built for everyone. Seamless voice, instant collaboration, zero compromises.
        </p>

        <div className="hero-actions">
          <button
            className="btn-primary btn-running-shimmer flex-center"
            onClick={() => navigate(isLoggedIn ? '/app' : '/auth')}
          >
            <span className="btn-running-sweep" aria-hidden="true" />
            <span>{isLoggedIn ? 'Open App' : 'Join the Outpost'}</span>
            <ArrowRight size={18} className="ml-2 btn-running-arrow" />
          </button>
        </div>
      </div>
    </section>
  );
};

export default Hero;
