import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  CalendarCheck2,
  Coins,
  Lightbulb,
  Presentation,
  ShieldCheck,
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
      <section className="landing-hero" aria-label="Welcome to SkillSwap">
        <div>
          <div className="landing-eyebrow">
            <span className="roll-badge" data-testid="roll-number">
              Roll No: {APP_CONFIG.rollNumber}
            </span>
            <span className="author-badge">
              <Sparkles size={13} />
              Created by {APP_CONFIG.studentName}
            </span>
          </div>

          <h1 className="landing-title">
            Teach One Hour.{' '}
            <span className="gradient-text">Learn One Hour.</span>
            <br />
            Keep Every Credit Honest.
          </h1>

          <p className="landing-subtitle">
            <strong>SkillSwap</strong> is a fair peer-to-peer student exchange
            where time replaces money. Earn credits by mentoring peers, book
            verified slots without clashes, and track every credit in an
            auditable ledger.
          </p>

          <div className="landing-cta-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('marketplace')}
            >
              <Store size={17} />
              Explore Marketplace
              <ArrowRight size={16} />
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate('mentor')}
            >
              <Presentation size={16} />
              Open Mentor Desk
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

        <div className="landing-right-panel">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div className="mentor-chip">
              <span
                className="member-avatar"
                style={{
                  backgroundColor: activeMember.avatarColor,
                  width: 34,
                  height: 34,
                  fontSize: '0.82rem',
                }}
              >
                {activeMember.avatarInitials}
              </span>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                  {activeMember.name}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {activeMember.major}
                </div>
              </div>
            </div>
            <span className="badge badge-success">Active Member</span>
          </div>

          <div className="landing-stats-grid">
            <div className="metric-box">
              <div className="metric-value tabular" style={{ color: 'var(--gold)' }}>
                {balance}
              </div>
              <div className="metric-label">Your Credits</div>
            </div>
            <div className="metric-box">
              <div className="metric-value tabular">
                {activeBookings}/{APP_CONFIG.maxActiveBookings}
              </div>
              <div className="metric-label">Active Bookings</div>
            </div>
            <div className="metric-box">
              <div
                className="metric-value tabular"
                style={{ color: 'var(--primary)' }}
              >
                {openOffersCount}/{state.offers.length}
              </div>
              <div className="metric-label">Open Skill Offers</div>
            </div>
            <div className="metric-box">
              <div
                className="metric-value tabular"
                style={{ color: 'var(--secondary-text)' }}
              >
                {completedCount}
              </div>
              <div className="metric-label">Completed Swaps</div>
            </div>
          </div>

          <div
            style={{
              marginTop: 14,
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--surface-alt)',
              fontSize: '0.8rem',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <ShieldCheck size={16} color="var(--success)" style={{ flexShrink: 0 }} />
            <span>
              Press <strong>⌘K</strong> / <strong>Ctrl+K</strong> anytime to
              jump pages, switch members, or change color themes.
            </span>
          </div>
        </div>
      </section>

      {/* Live Analytics & Activity Pulse */}
      <section className="analytics-grid" aria-label="Live Platform Pulse">
        <div className="card">
          <div className="section-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="live-dot" aria-hidden="true" />
              <Activity size={17} color="var(--primary)" />
              <h2 className="section-title" style={{ fontSize: '1.04rem' }}>
                Live Platform Ledger Feed
              </h2>
            </div>
            <span className="badge badge-neutral">Real-Time State</span>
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
                    style={{
                      fontSize: '0.75rem',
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
                  {ev.amount > 0 ? `+${ev.amount}` : ev.amount} cr
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="section-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BarChart3 size={17} color="var(--secondary-accent)" />
              <h2 className="section-title" style={{ fontSize: '1.04rem' }}>
                Skill Supply by Category
              </h2>
            </div>
            <span className="badge badge-primary tabular">
              {state.offers.length} total
            </span>
          </div>

          <CategoryDistributionChart state={state} />
        </div>
      </section>

      {/* How It Works */}
      <section style={{ marginTop: 24 }} aria-label="Platform Rules">
        <div className="section-header">
          <div>
            <h2 className="section-title">Fair Exchange Protocol</h2>
            <p className="section-subtitle">
              Built-in guarantees enforced across every booking, cancellation, and
              payout
            </p>
          </div>
        </div>

        <div className="steps-flow">
          <div className="flow-card">
            <div className="flow-num">1</div>
            <h3 style={{ fontSize: '1.02rem', marginBottom: 6 }}>
              10 Credits on Day One
            </h3>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              Every member begins with 10 time credits. Balances always equal{' '}
              <strong>10 + sum(ledger entries)</strong>.
            </p>
          </div>

          <div className="flow-card">
            <div className="flow-num">2</div>
            <h3 style={{ fontSize: '1.02rem', marginBottom: 6 }}>
              Clash-Free Booking Limits
            </h3>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              Maximum 3 active bookings at once, no overlapping schedules, 1 learner
              per slot, and no self-booking.
            </p>
          </div>

          <div className="flow-card">
            <div className="flow-num">3</div>
            <h3 style={{ fontSize: '1.02rem', marginBottom: 6 }}>
              2-Hour Refund &amp; Honest Payout
            </h3>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              Cancel ≥2h before start for 100% back, or &lt;2h for 50% rounded down.
              Mentors earn credits only after completion.
            </p>
          </div>
        </div>
      </section>

      {/* Dedicated Pages Directory */}
      <section style={{ marginTop: 26 }} aria-label="Platform Modules">
        <div className="section-header">
          <div>
            <h2 className="section-title">Navigate SkillSwap Pages</h2>
            <p className="section-subtitle">
              Each workspace module has its own dedicated page
            </p>
          </div>
        </div>

        <div className="bento-modules">
          <button
            type="button"
            className="module-jump-card"
            onClick={() => onNavigate('marketplace')}
          >
            <div>
              <div className="badges-row" style={{ marginBottom: 10 }}>
                <span className="badge badge-primary">
                  <Store size={13} /> {state.offers.length} Offers
                </span>
              </div>
              <h3 style={{ fontSize: '1.05rem', marginBottom: 5 }}>
                Skill Marketplace
              </h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Search by title or mentor, filter by category and level, sort, and
                book open slots.
              </p>
            </div>
            <span
              style={{
                fontSize: '0.84rem',
                fontWeight: 700,
                color: 'var(--primary-text)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              Open Marketplace <ArrowRight size={14} />
            </span>
          </button>

          <button
            type="button"
            className="module-jump-card"
            onClick={() => onNavigate('requests')}
          >
            <div>
              <div className="badges-row" style={{ marginBottom: 10 }}>
                <span className="badge badge-warning tabular">
                  <Lightbulb size={13} />{' '}
                  {state.skillRequests.filter((r) => r.status === 'Open').length}{' '}
                  Open
                </span>
              </div>
              <h3 style={{ fontSize: '1.05rem', marginBottom: 5 }}>
                Skill Request Board
              </h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Post skills you want to learn or fulfill peer requests into real
                Marketplace offers.
              </p>
            </div>
            <span
              style={{
                fontSize: '0.84rem',
                fontWeight: 700,
                color: 'var(--primary-text)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              Open Request Board <ArrowRight size={14} />
            </span>
          </button>

          <button
            type="button"
            className="module-jump-card"
            onClick={() => onNavigate('wallet')}
          >
            <div>
              <div className="badges-row" style={{ marginBottom: 10 }}>
                <span className="badge badge-warning tabular">
                  <Coins size={13} /> {balance} Credits
                </span>
              </div>
              <h3 style={{ fontSize: '1.05rem', marginBottom: 5 }}>
                Credit Wallet
              </h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Inspect your time-credit card, balance trajectory chart, ledger,
                and CSV/Print export.
              </p>
            </div>
            <span
              style={{
                fontSize: '0.84rem',
                fontWeight: 700,
                color: 'var(--primary-text)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              Open Wallet <ArrowRight size={14} />
            </span>
          </button>

          <button
            type="button"
            className="module-jump-card"
            onClick={() => onNavigate('sessions')}
          >
            <div>
              <div className="badges-row" style={{ marginBottom: 10 }}>
                <span className="badge badge-primary tabular">
                  <CalendarCheck2 size={13} /> {activeBookings} Active
                </span>
              </div>
              <h3 style={{ fontSize: '1.05rem', marginBottom: 5 }}>My Sessions</h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                View list or calendar, enter Live Session Rooms, cancel with the
                2h rule, and rate.
              </p>
            </div>
            <span
              style={{
                fontSize: '0.84rem',
                fontWeight: 700,
                color: 'var(--primary-text)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              Open My Sessions <ArrowRight size={14} />
            </span>
          </button>

          <button
            type="button"
            className="module-jump-card"
            onClick={() => onNavigate('mentor')}
          >
            <div>
              <div className="badges-row" style={{ marginBottom: 10 }}>
                <span className="badge badge-success">
                  <Presentation size={13} /> Mentor Studio
                </span>
              </div>
              <h3 style={{ fontSize: '1.05rem', marginBottom: 5 }}>Mentor Desk</h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Publish new offers with time slots and mark started sessions
                Completed to earn credits.
              </p>
            </div>
            <span
              style={{
                fontSize: '0.84rem',
                fontWeight: 700,
                color: 'var(--primary-text)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              Open Mentor Desk <ArrowRight size={14} />
            </span>
          </button>

          <button
            type="button"
            className="module-jump-card"
            onClick={() => onNavigate('leaderboard')}
          >
            <div>
              <div className="badges-row" style={{ marginBottom: 10 }}>
                <span className="badge badge-warning">
                  <Award size={13} /> Top Mentors
                </span>
              </div>
              <h3 style={{ fontSize: '1.05rem', marginBottom: 5 }}>
                Mentor Leaderboard
              </h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                See top-rated peer mentors ranked by completed teaching sessions and
                student reviews.
              </p>
            </div>
            <span
              style={{
                fontSize: '0.84rem',
                fontWeight: 700,
                color: 'var(--primary-text)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              View Leaderboard <ArrowRight size={14} />
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
