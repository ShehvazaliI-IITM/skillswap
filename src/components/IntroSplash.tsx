import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { APP_CONFIG } from '../config';

interface IntroSplashProps {
  onComplete: () => void;
}

export function IntroSplash({ onComplete }: IntroSplashProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setExiting(true);
    }, 2400);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, 2950);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const handleSkip = () => {
    setExiting(true);
    window.setTimeout(onComplete, 320);
  };

  return (
    <div
      className={`intro-overlay ${exiting ? 'intro-exit' : ''}`}
      role="dialog"
      aria-label="Welcome to Shehvaz's SkillSwap"
    >
      <div className="intro-aurora" aria-hidden="true" />
      <div className="intro-grid-bg" aria-hidden="true" />

      <div className="intro-center">
        <div className="intro-monogram-wrap">
          <div className="intro-ring" aria-hidden="true" />
          <div className="intro-monogram">SS</div>
        </div>

        <div className="intro-kicker">
          <Sparkles size={14} />
          <span>PEER SKILL EXCHANGE &amp; TIME-CREDIT PLATFORM</span>
        </div>

        <h1 className="intro-headline">
          Welcome to{' '}
          <span className="intro-name-glow">Shehvaz&apos;s</span>{' '}
          <span className="intro-brand-accent">SkillSwap</span>
        </h1>

        <p className="intro-subline">
          Built by <strong>{APP_CONFIG.studentName}</strong> · Roll No:{' '}
          <span className="tabular">{APP_CONFIG.rollNumber}</span>
        </p>

        <div className="intro-progress-track" aria-hidden="true">
          <div className="intro-progress-bar" />
        </div>
      </div>

      <button
        type="button"
        className="intro-skip-btn"
        onClick={handleSkip}
      >
        Skip Intro →
      </button>
    </div>
  );
}
