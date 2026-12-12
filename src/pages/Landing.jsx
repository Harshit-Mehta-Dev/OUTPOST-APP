import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import Hero from '../components/Hero';
import Features from '../components/Features';
import About from '../components/About';
import Community from '../components/Community';
import HelpDesk from '../components/HelpDesk';
import OutpostFooter from '../components/OutpostFooter';
import LegalHub from '../components/LegalHub';
import FounderSection from '../components/landing/FounderSection';
import FeedbackForm from '../components/FeedbackForm';
import { GeometricBorder } from '../components/ui/GeometricBorder';
import VideoSection from '../components/landing/VideoSection';
import bgImg from '../assets/outpost_loading_bg.png';
import './Landing.css';

const landingFlakes = Array.from({ length: 26 }, (_, index) => {
  const random = (salt) => {
    const value = Math.sin((index + 1) * salt) * 10000;
    return value - Math.floor(value);
  };
  const duration = 18 + random(12.9898) * 22;
  return {
    '--flake-x': `${random(78.233) * 100}%`,
    '--flake-size': `${9 + random(39.425) * 13}px`,
    '--flake-duration': `${duration}s`,
    '--flake-delay': `${random(54.321) * -duration}s`,
    '--flake-drift': `${(random(91.17) - 0.5) * 150}px`,
    '--flake-opacity': `${0.16 + random(63.77) * 0.34}`,
  };
});

const FlakeField = ({ className = '' }) => (
  <div className={`landing-flake-field ${className}`} aria-hidden="true">
    {landingFlakes.map((style, index) => (
      <span key={index} className="landing-flake" style={style}>❄</span>
    ))}
  </div>
);

const SectionBlendDivider = () => (
  <div style={{
    width: '100%',
    height: '100px',
    background: 'linear-gradient(to bottom, transparent, rgba(0,0,0,0.2) 50%, transparent)',
    marginTop: '-50px',
    marginBottom: '-50px',
    position: 'relative',
    zIndex: 10,
    pointerEvents: 'none'
  }} />
);

const PortalHero = () => {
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

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = null;
    let currentP = 0;
    let targetP = 0;

    const applyTransforms = (p) => {
      if (imgRef.current) {
        const scale = 1.15 - p * 0.15;
        imgRef.current.style.transform = `scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
      }
      if (duotoneRef.current) {
        duotoneRef.current.style.opacity = (p * 0.35).toFixed(3);
      }
      if (panelLeftRef.current) {
        panelLeftRef.current.style.transform = `translate3d(${(-p * 105).toFixed(2)}%, 0, 0)`;
      }
      if (panelRightRef.current) {
        panelRightRef.current.style.transform = `translate3d(${(p * 105).toFixed(2)}%, 0, 0)`;
      }
      if (dotAmberRef.current) {
        dotAmberRef.current.style.transform = `translate3d(${(-p * 42).toFixed(2)}vw, ${(-p * 36).toFixed(2)}vh, 0)`;
      }
      if (dotTealRef.current) {
        dotTealRef.current.style.transform = `translate3d(${(p * 42).toFixed(2)}vw, ${(p * 36).toFixed(2)}vh, 0)`;
      }
      if (titleRef.current) {
        const titleScale = 1 + p * 0.14;
        titleRef.current.style.transform = `scale3d(${titleScale.toFixed(4)}, ${titleScale.toFixed(4)}, 1)`;
        titleRef.current.style.opacity = `${Math.max(0, 1 - Math.max(0, (p - 0.72) / 0.28)).toFixed(3)}`;
      }
      if (halfLeftRef.current) {
        halfLeftRef.current.style.transform = `translate3d(${(-p * 36).toFixed(2)}%, 0, 0)`;
      }
      if (halfRightRef.current) {
        halfRightRef.current.style.transform = `translate3d(${(p * 36).toFixed(2)}%, 0, 0)`;
      }
    };

    const tick = () => {
      currentP += (targetP - currentP) * 0.14;
      if (Math.abs(targetP - currentP) < 0.0005) {
        currentP = targetP;
        applyTransforms(currentP);
        rafId = null;
        return;
      }
      applyTransforms(currentP);
      rafId = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      const portal = portalRef.current;
      if (!portal) return;
      const rect = portal.getBoundingClientRect();
      const scrollable = Math.max(1, portal.offsetHeight - window.innerHeight);
      targetP = Math.min(1, Math.max(0, -rect.top / scrollable));
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    onScroll();
    applyTransforms(targetP);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section ref={portalRef} className="lp-portal">
      <div className="lp-portal-stage">
        <img ref={imgRef} src={bgImg} alt="Outpost Basecamp" className="lp-portal-img" />
        <div ref={duotoneRef} className="lp-portal-duotone" style={{ opacity: 0 }} />
        <div className="lp-portal-veil" />
        <div className="lp-portal-bottom-fade" />

        <div ref={panelLeftRef} className="lp-portal-panel lp-portal-panel--left" />
        <div ref={panelRightRef} className="lp-portal-panel lp-portal-panel--right" />
        <FlakeField className="landing-flake-field--portal" />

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
          <span className="lp-label" />
          <span className="lp-label">2026 EDITION</span>
        </div>
      </div>
    </section>
  );
};

const Landing = () => {
  const location = useLocation();
  const isLegalView = location.hash === '#legal';

  useEffect(() => {
    if (isLegalView) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [isLegalView]);

  return (
    <div className="landing-page-shell" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <FlakeField />
      <div className="landing-page-content" style={{ flexGrow: 1 }}>
        {isLegalView ? (
          <LegalHub />
        ) : (
          <>
            <PortalHero />
            <div style={{ position: 'relative' }}>
              <GeometricBorder side="left" opacity={0.48} />
              <GeometricBorder side="right" opacity={0.48} />
              <Hero />
              <SectionBlendDivider />
              <VideoSection />
              <SectionBlendDivider />
              <Features />
              <SectionBlendDivider />
              <Community />
              <SectionBlendDivider />
              <About />
            </div>
            <SectionBlendDivider />
            <HelpDesk />
            <SectionBlendDivider />
            <FeedbackForm />
            <SectionBlendDivider />
            <FounderSection />
          </>
        )}
      </div>
      <OutpostFooter />
    </div>
  );
};

export default Landing;
