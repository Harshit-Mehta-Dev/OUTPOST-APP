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
import heroImg from '../assets/hero.png';
import './Landing.css';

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

    const update = () => {
      rafId = null;
      const portal = portalRef.current;
      if (!portal) return;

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
        const tracking = 0.06 - p * 0.09;
        titleRef.current.style.transform = `scale(${titleScale.toFixed(4)})`;
        titleRef.current.style.letterSpacing = `${tracking.toFixed(4)}em`;
      }
      if (halfLeftRef.current) {
        halfLeftRef.current.style.transform = `translate3d(${(-p * 52).toFixed(2)}%, 0, 0)`;
      }
      if (halfRightRef.current) {
        halfRightRef.current.style.transform = `translate3d(${(p * 52).toFixed(2)}%, 0, 0)`;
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

  return (
    <section ref={portalRef} className="lp-portal">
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
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <div style={{ flexGrow: 1 }}>
        {isLegalView ? (
          <LegalHub />
        ) : (
          <>
            <PortalHero />
            <div style={{ position: 'relative' }}>
              <GeometricBorder side="left" opacity={0.35} />
              <GeometricBorder side="right" opacity={0.35} />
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
