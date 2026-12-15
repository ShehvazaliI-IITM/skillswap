import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  CalendarCheck2,
  Coins,
  Lightbulb,
  Presentation,
  Radio,
  Sparkles,
  Store,
} from 'lucide-react';
import { APP_CONFIG } from '../config';
import {
  getActiveBookingsCount,
  getMemberBalance,
  getMemberById,
  getOfferStats,
} from '../engine/skillswapEngine';
import type { AppState } from '../types';
import { formatRelativeTime } from '../utils/formatters';
import { CategoryDistributionChart } from './AnalyticsCharts';

export type PageRoute =
  | 'home'
  | 'marketplace'
  | 'requests'
  | 'wallet'
  | 'sessions'
  | 'mentor'
  | 'leaderboard'
  | `session/${string}`;

interface LandingViewProps {
  state: AppState;
  now: number;
  onNavigate: (route: PageRoute) => void;
  onReplayIntro: () => void;
}

export function LandingView({
  state,
  now,
  onNavigate,
  onReplayIntro,
}: LandingViewProps) {
  const activeMember =
    getMemberById(state, state.activeMemberId) ?? state.members[0];
  const balance = getMemberBalance(state, activeMember.id);
  const activeBookings = getActiveBookingsCount(state, activeMember.id);
  const openOffersCount = state.offers.filter(
    (o) => !getOfferStats(state, o.id, now).isFullyBooked
  ).length;
  const completedCount = state.bookings.filter(
    (b) => b.status === 'Completed'
  ).length;

  const recentEvents = [...state.ledger]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 5)
    .map((entry) => {
      const actor = getMemberById(state, entry.memberId);
      return {
        id: entry.id,
        actorName: actor?.name ?? 'Member',
        type: entry.type,
        amount: entry.amount,
        skillTitle: entry.skillTitle,
        bookingId: entry.bookingId,
        timestamp: entry.timestamp,
      };
    });

  return (
    <div className="page-transition">
      {/* Live Exchange Ticker */}
      <div className="ticker-strip" aria-label="Live Exchange Ticker">
        <span className="ticker-label">
          <Radio size={13} />
          LIVE EXCHANGE
        </span>
        <div className="ticker-items">
          <span>ROLL {APP_CONFIG.rollNumber}</span>
          <span>•</span>
          <span>{state.members.length} ACTIVE STUDENTS</span>
          <span>•</span>
          <span>{openOffersCount} OPEN OFFERS</span>
          <span>•</span>
          <span>{completedCount} COMPLETED SWAPS</span>
          {recentEvents[0] && (
            <>
              <span>•</span>
              <span>
                LATEST: {recentEvents[0].actorName.toUpperCase()} (
                {recentEvents[0].amount > 0
                  ? `+${recentEvents[0].amount}`
                  : recentEvents[0].amount}{' '}
                CR)
              </span>
            </>
          )}
        </div>
      </div>

      {/* Hero Split Stage */}
      <section className="landing-hero" aria-label="Welcome to SkillSwap">
        <div>
          <div className="landing-eyebrow">
            <span className="roll-badge" data-testid="roll-number">
              ROLL NO: {APP_CONFIG.rollNumber}
            </span>
            <span className="author-badge">
              <Sparkles size={13} />
              BUILT BY {APP_CONFIG.studentName.toUpperCase()}
            </span>
          </div>

          <h1 className="landing-title">
            Teach One Hour.
            <br />
            <span className="gradient-text">Learn One Hour.</span>
          </h1>

          <p className="landing-subtitle">
            <strong>SkillSwap</strong> replaces tutoring fees with an honest
            time-credit economy. Every student starts with{' '}
            <strong className="mono">10 CR</strong>, books clash-free 30/60m
            slots, and settles every exchange on a reconciled ledger.
          </p>

          <div className="landing-cta-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('marketplace')}
            >
              <Store size={16} />
              Explore Marketplace
              <ArrowRight size={15} />
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate('mentor')}
            >
              <Presentation size={15} />
              Mentor Studio
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={onReplayIntro}
            >
              <Sparkles size={15} />
              Replay Intro
            </button>
          </div>
        </div>

        {/* Orbital Exchange Visual + Live Profile Snapshot */}
        <div className="orbital-stage">
          <svg
            viewBox="0 0 200 200"
            className="orbital-ring-svg"
            role="img"
            aria-label="Time-Credit Exchange Orbit"
          >
            <circle
              cx="100"
              cy="100"
              r="78"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
            <circle
              cx="100"
              cy="100"
              r="52"
              fill="none"
              stroke="var(--primary)"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
            <g className="orbital-rotator">
              <circle cx="100" cy="22" r="7" fill="var(--primary)" />
              <circle cx="178" cy="100" r="5" fill="var(--secondary-accent)" />
              <circle cx="100" cy="178" r="6" fill="var(--gold)" />
            </g>
            <text
              x="100"
              y="95"
              textAnchor="middle"
              fontFamily="JetBrains Mono, monospace"
              fontSize="24"
              fontWeight="700"
              fill="var(--text)"
            >
              {balance} CR
            </text>
            <text
              x="100"
              y="115"
              textAnchor="middle"
              fontFamily="JetBrains Mono, monospace"
              fontSize="9"
              fontWeight="600"
              fill="var(--text-muted)"
            >
              {activeMember.name.toUpperCase()}
            </text>
          </svg>

          <div className="landing-stats-grid">
            <div className="metric-box">
              <div className="metric-value">{activeBookings}/3</div>
              <div className="metric-label">Active Slots</div>
            </div>
            <div className="metric-box">
              <div className="metric-value" style={{ color: 'var(--primary-text)' }}>
                {openOffersCount}/{state.offers.length}
              </div>
              <div className="metric-label">Open Offers</div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Analytics & Activity Pulse */}
      <section className="analytics-grid" aria-label="Live Platform Pulse">
        <div className="card">
          <div className="section-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="live-dot" aria-hidden="true" />
              <Activity size={16} color="var(--primary)" />
              <h2 className="section-title" style={{ fontSize: '1.02rem' }}>
                Live Platform Ledger Feed
              </h2>
            </div>
            <span className="badge badge-neutral mono">REAL-TIME</span>
          </div>

          <div className="live-feed-list">
            {recentEvents.map((ev) => (
              <div key={ev.id} className="live-feed-item">
                <div>
                  <div>
                    <strong>{ev.actorName}</strong>{' '}
                    {ev.type === 'booking'
                      ? 'booked'
                      : ev.type === 'refund'
                      ? 'received refund on'
                      : 'earned credits teaching'}{' '}
                    <strong>{ev.skillTitle}</strong>
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: '0.73rem',
                      color: 'var(--text-muted)',
                      marginTop: 2,
                    }}
                  >
                    {ev.bookingId} · {formatRelativeTime(ev.timestamp, now)}
                  </div>
                </div>
                <span
                  className={`tabular ${
                    ev.amount > 0 ? 'amount-pos' : 'amount-neg'
                  }`}
                >
                  {ev.amount > 0 ? `+${ev.amount}` : ev.amount} CR
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="section-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BarChart3 size={16} color="var(--secondary-accent)" />
              <h2 className="section-title" style={{ fontSize: '1.02rem' }}>
                Skill Supply by Category
              </h2>
            </div>
            <span className="badge badge-primary tabular">
              {state.offers.length} OFFERS
            </span>
          </div>

          <CategoryDistributionChart state={state} />
        </div>
      </section>

      {/* Protocol Rules */}
      <section style={{ marginTop: 24 }} aria-label="Platform Rules">
        <div className="steps-flow">
          <div className="flow-card">
            <span className="flow-num">RULE 01</span>
            <h3 style={{ fontSize: '1rem', marginBottom: 6 }}>
              10 Starting Credits
            </h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Every member begins with 10 credits. Balance always reconciles to{' '}
              <strong className="mono">10 + sum(ledger)</strong>.
            </p>
          </div>

          <div className="flow-card">
            <span className="flow-num">RULE 02</span>
            <h3 style={{ fontSize: '1rem', marginBottom: 6 }}>
              5 Booking Safeguards
            </h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Blocks low credits, taken/past slots, 3+ active bookings, time
              overlaps, and self-booking.
            </p>
          </div>

          <div className="flow-card">
            <span className="flow-num">RULE 03</span>
            <h3 style={{ fontSize: '1rem', marginBottom: 6 }}>
              2-Hour Refund &amp; Payout
            </h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Cancel ≥2h for 100% back or &lt;2h for 50% rounded down. Mentors
              earn on completion.
            </p>
          </div>
        </div>
      </section>

      {/* Dedicated Pages Directory */}
      <section style={{ marginTop: 24 }} aria-label="Platform Modules">
        <div className="bento-modules">
          <button
            type="button"
            className="module-jump-card"
            onClick={() => onNavigate('marketplace')}
          >
            <div>
              <span className="badge badge-primary mono" style={{ marginBottom: 8 }}>
                <Store size={12} /> 02 · MARKETPLACE
              </span>
              <h3 style={{ fontSize: '1.02rem', marginBottom: 4 }}>
                Skill Marketplace
              </h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Filter by category &amp; level, search mentors, and reserve open
                slots.
              </p>
            </div>
            <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--primary-text)' }}>
              OPEN →
            </span>
          </button>

          <button
            type="button"
            className="module-jump-card"
            onClick={() => onNavigate('requests')}
          >
            <div>
              <span className="badge badge-warning mono" style={{ marginBottom: 8 }}>
                <Lightbulb size={12} /> 03 · REQUESTS
              </span>
              <h3 style={{ fontSize: '1.02rem', marginBottom: 4 }}>
                Skill Request Board
              </h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Post learning bounties or fulfill requests into open offers.
              </p>
            </div>
            <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--primary-text)' }}>
              OPEN →
            </span>
          </button>

          <button
            type="button"
            className="module-jump-card"
            onClick={() => onNavigate('wallet')}
          >
            <div>
              <span className="badge badge-primary mono" style={{ marginBottom: 8 }}>
                <Coins size={12} /> 04 · WALLET
              </span>
              <h3 style={{ fontSize: '1.02rem', marginBottom: 4 }}>
                Credit Wallet
              </h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Time-credit pass, balance trajectory chart, CSV &amp; print ledger.
              </p>
            </div>
            <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--primary-text)' }}>
              OPEN →
            </span>
          </button>

          <button
            type="button"
            className="module-jump-card"
            onClick={() => onNavigate('sessions')}
          >
            <div>
              <span className="badge badge-neutral mono" style={{ marginBottom: 8 }}>
                <CalendarCheck2 size={12} /> 05 · SESSIONS
              </span>
              <h3 style={{ fontSize: '1.02rem', marginBottom: 4 }}>
                Sessions &amp; Rooms
              </h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Calendar, live peer session rooms, 2h refunds, and ratings.
              </p>
            </div>
            <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--primary-text)' }}>
              OPEN →
            </span>
          </button>

          <button
            type="button"
            className="module-jump-card"
            onClick={() => onNavigate('mentor')}
          >
            <div>
              <span className="badge badge-success mono" style={{ marginBottom: 8 }}>
                <Presentation size={12} /> 06 · MENTOR DESK
              </span>
              <h3 style={{ fontSize: '1.02rem', marginBottom: 4 }}>
                Mentor Studio
              </h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Publish offers and mark started sessions Completed to earn.
              </p>
            </div>
            <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--primary-text)' }}>
              OPEN →
            </span>
          </button>

          <button
            type="button"
            className="module-jump-card"
            onClick={() => onNavigate('leaderboard')}
          >
            <div>
              <span className="badge badge-warning mono" style={{ marginBottom: 8 }}>
                <Award size={12} /> 07 · MENTORS
              </span>
              <h3 style={{ fontSize: '1.02rem', marginBottom: 4 }}>
                Top Mentors Podium
              </h3>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Ranked leaderboard by completed sessions &amp; star ratings.
              </p>
            </div>
            <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--primary-text)' }}>
              OPEN →
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
