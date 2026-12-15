import { useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../config';

interface IntroSplashProps {
  onComplete: () => void;
}

export function IntroSplash({ onComplete }: IntroSplashProps) {
  const [exiting, setExiting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setExiting(true);
    }, 2950);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, 3650);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  // Lightweight constellation particle canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const nodes = Array.from({ length: 42 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.55,
      vy: (Math.random() - 0.5) * 0.55,
      r: 1.2 + Math.random() * 1.8,
      accent: Math.random() > 0.45 ? '#ccff00' : '#8b5cf6',
    }));

    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > canvas.width) a.vx *= -1;
        if (a.y < 0 || a.y > canvas.height) a.vy *= -1;

        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 135) {
            ctx.strokeStyle = `rgba(204, 255, 0, ${(1 - dist / 135) * 0.16})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        ctx.fillStyle = a.accent;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleSkip = () => {
    setExiting(true);
    window.setTimeout(onComplete, 420);
  };

  return (
    <div
      className={`intro-overlay ${exiting ? 'intro-exit' : ''}`}
      role="dialog"
      aria-label="Welcome to Shehvaz's SkillSwap"
    >
      <canvas ref={canvasRef} className="intro-canvas" aria-hidden="true" />
      <div className="intro-curtain-top" aria-hidden="true" />
      <div className="intro-curtain-bottom" aria-hidden="true" />
      <div className="intro-aurora" aria-hidden="true" />
      <div className="intro-aurora-secondary" aria-hidden="true" />
      <div className="intro-beam" aria-hidden="true" />

      <div className="intro-center">
        <div className="intro-emblem-stage" aria-hidden="true">
          <div className="intro-shockwave" />
          <svg viewBox="0 0 140 140" className="intro-emblem-svg">
            <defs>
              <linearGradient id="introStrokeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ccff00" />
                <stop offset="50%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#8b5cf6" />
              </linearGradient>
            </defs>
            <circle
              cx="70"
              cy="70"
              r="64"
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="1"
              strokeDasharray="3 6"
              className="intro-dial-spin"
            />
            <circle
              cx="70"
              cy="70"
              r="54"
              fill="none"
              stroke="rgba(139,92,246,0.35)"
              strokeWidth="1.2"
              strokeDasharray="16 10"
              className="intro-dial-reverse"
            />
            <rect
              x="26"
              y="26"
              width="88"
              height="88"
              rx="22"
              fill="rgba(17,19,25,0.85)"
              stroke="url(#introStrokeGrad)"
              strokeWidth="2.4"
              className="intro-rect-draw"
            />
            <text
              x="70"
              y="81"
              textAnchor="middle"
              fontFamily="Space Grotesk, sans-serif"
              fontSize="34"
              fontWeight="700"
              fill="#ccff00"
              className="intro-ss-pop"
            >
              SS
            </text>
          </svg>
        </div>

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
