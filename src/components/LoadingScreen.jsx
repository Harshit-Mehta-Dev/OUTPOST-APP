import React from 'react';
import { motion } from 'motion/react';
import './LoadingScreen.css';
import loadingBg from '../assets/outpost_loading_bg.png';

const LoadingScreen = () => {
  return (
    <div className="loading-screen" role="status" aria-live="polite" aria-label="Connecting to Outpost">
      <motion.div
        className="loading-content"
        initial={{ opacity: 0, y: 12, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="loading-emblem">
          <span className="loading-emblem-halo" aria-hidden="true" />
          <span className="loading-emblem-ripple" aria-hidden="true" />
          <img className="loading-logo" src={loadingBg} alt="Outpost watchtower logo" />
        </div>
        <div className="loading-status" aria-hidden="true">
          <span>CONNECTING</span>
          <span className="loading-status-dots"><i /><i /><i /></span>
        </div>
      </motion.div>
    </div>
  );
};

export default LoadingScreen;
