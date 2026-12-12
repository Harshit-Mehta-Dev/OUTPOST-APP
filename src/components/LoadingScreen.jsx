import React from 'react';
import './LoadingScreen.css';
import loadingBg from '../assets/outpost_loading_bg.png';

const LoadingScreen = () => {
  return (
    <div className="loading-screen" role="status" aria-live="polite" aria-label="Connecting to Outpost">
      <div className="loading-content">
        <div className="loading-emblem">
          <span className="loading-emblem-halo" aria-hidden="true" />
          <span className="loading-emblem-ripple" aria-hidden="true" />
          <img className="loading-logo" src={loadingBg} alt="Outpost watchtower logo" />
        </div>
        <div className="loading-status" aria-hidden="true">
          <span>CONNECTING</span>
          <span className="loading-status-dots"><i /><i /><i /></span>
        </div>
      </div>
    </div>
  );
};

export default LoadingScreen;
