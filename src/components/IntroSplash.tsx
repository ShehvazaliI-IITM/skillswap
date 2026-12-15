import { useEffect, useState } from 'react';
import { APP_CONFIG } from '../config';

interface IntroSplashProps {
  onComplete: () => void;
}

export function IntroSplash({ onComplete }: IntroSplashProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setExiting(true);
    }, 2850);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, 3450);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const handleSkip = () => {
    setExiting(true);
    window.setTimeout(onComplete, 360);
  };

  return (
    <div
      className={`intro-overlay ${exiting ? 'intro-exit' : ''}`}
      role="dialog"
      aria-label="Welcome to Shehvaz's SkillSwap"
    >
      <div className="intro-aurora" aria-hidden="true" />
      <div className="intro-aurora-secondary" aria-hidden="true" />
      <div className="intro-grid-bg" aria-hidden="true" />
      <div className="intro-beam" aria-hidden="true" />

      <div className="intro-center">
        {/* Stage 1: Self-Drawing SVG Orbital Emblem */}
        <div className="intro-emblem-stage" aria-hidden="true">
          <svg viewBox="0 0 120 120" className="intro-emblem-svg">
            <defs>
              <linearGradient id="introStrokeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ccff00" />
                <stop offset="55%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#8b5cf6" />
              </linearGradient>
            </defs>
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="1"
              strokeDasharray="3 5"
              className="intro-dial-spin"
            />
            <rect
              x="18"
              y="18"
              width="84"
              height="84"
              rx="22"
              fill="rgba(204,255,0,0.05)"
              stroke="url(#introStrokeGrad)"
              strokeWidth="2.2"
              className="intro-rect-draw"
            />
            <text
              x="60"
              y="70"
              textAnchor="middle"
              fontFamily="Space Grotesk, sans-serif"
              fontSize="32"
              fontWeight="700"
              fill="#ccff00"
              className="intro-ss-pop"
            >
              SS
            </text>
          </svg>
        </div>

        {/* Stage 2: Masked Typography Reveal */}
        <div className="intro-presenter">
          {APP_CONFIG.studentName.toUpperCase()} PRESENTS
        </div>

        <h1 className="intro-headline" aria-label="Welcome to Shehvaz's SkillSwap">
          <span className="intro-word-mask">
            <span className="intro-word intro-w1">Welcome</span>
          </span>{' '}
          <span className="intro-word-mask">
            <span className="intro-word intro-w2">to</span>
          </span>{' '}
          <span className="intro-word-mask">
            <span className="intro-word intro-w3 intro-name-shimmer">
              Shehvaz&apos;s
            </span>
          </span>{' '}
          <span className="intro-word-mask">
            <span className="intro-word intro-w4">SkillSwap</span>
          </span>
        </h1>

        {/* Stage 3: Telemetry Badges & Progress */}
        <div className="intro-meta-row">
          <span className="intro-meta-pill">ROLL NO: {APP_CONFIG.rollNumber}</span>
          <span className="intro-meta-pill">TIME-CREDIT EXCHANGE</span>
          <span className="intro-meta-pill">10 CR START</span>
        </div>

        <div className="intro-progress-track" aria-hidden="true">
          <div className="intro-progress-bar" />
        </div>
      </div>

      <button type="button" className="intro-skip-btn" onClick={handleSkip}>
        Skip Intro →
      </button>
    </div>
  );
}
