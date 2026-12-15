import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Coins,
  Moon,
  Presentation,
  RotateCcw,
  Store,
  Sun,
  X,
} from 'lucide-react';
import { BookingModal } from './components/BookingModal';
import { LeaderboardView } from './components/LeaderboardView';
import { MarketplaceView } from './components/MarketplaceView';
import { MentorDeskView } from './components/MentorDeskView';
import { MySessionsView } from './components/MySessionsView';
import { WalletView } from './components/WalletView';
import { APP_CONFIG } from './config';
import {
  bookSession,
  cancelBooking,
  completeBooking,
  createOffer,
  getActiveBookingsCount,
  getMemberBalance,
  getMemberById,
  rateBooking,
} from './engine/skillswapEngine';
import type {
  AppState,
  Category,
  SessionDuration,
  SkillLevel,
  SkillOffer,
} from './types';
import {
  loadAppState,
  loadTheme,
  resetAppState,
  saveAppState,
  saveTheme,
} from './utils/storage';

type TabId = 'marketplace' | 'wallet' | 'sessions' | 'mentor' | 'leaderboard';

interface BannerFeedback {
  kind: 'success' | 'error' | 'info';
  text: string;
}

export function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<TabId>('marketplace');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [now, setNow] = useState<number>(() => Date.now());
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerFeedback | null>(null);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
  }, [theme]);

  // Keep real current time fresh for past/future and 2-hour checks
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeMember =
    getMemberById(state, state.activeMemberId) ?? state.members[0];
  const balance = getMemberBalance(state, activeMember.id);
  const activeBookingsCount = getActiveBookingsCount(state, activeMember.id);
  const mentorPendingCount = state.bookings.filter(
    (b) => b.mentorId === activeMember.id && b.status === 'Booked'
  ).length;

  const selectedOffer =
    selectedOfferId !== null
      ? state.offers.find((o) => o.id === selectedOfferId) ?? null
      : null;

  const handleSwitchMember = (memberId: string) => {
    const nextMember = getMemberById(state, memberId);
    setState((prev) => ({ ...prev, activeMemberId: memberId }));
    setSelectedOfferId(null);
    setNow(Date.now());
    if (nextMember) {
      setBanner({
        kind: 'info',
        text: `Switched active member to ${nextMember.name}. Wallet, sessions, and Mentor Desk updated.`,
      });
    }
  };

  const handleResetDemo = () => {
    const fresh = resetAppState();
    setState(fresh);
    setSelectedOfferId(null);
    setNow(Date.now());
    setBanner({
      kind: 'info',
      text: 'Demo data restored to initial state (10 starting credits, 14 offers, clean sample bookings).',
    });
  };

  const handleAttemptSelfBooking = (offer: SkillOffer) => {
    const currentNow = Date.now();
    setNow(currentNow);
    const firstSlot = offer.slots[0];
    if (firstSlot) {
      const res = bookSession(
        state,
        {
          learnerId: state.activeMemberId,
          offerId: offer.id,
          slotId: firstSlot.id,
        },
        currentNow
      );
      if (!res.ok) {
        setBanner({ kind: 'error', text: res.error });
        return;
      }
    }
    setBanner({
      kind: 'error',
      text: 'Blocked: You cannot book your own skill offer.',
    });
  };

  const handleConfirmBook = (offerId: string, slotId: string) => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = bookSession(
      state,
      {
        learnerId: state.activeMemberId,
        offerId,
        slotId,
      },
      currentNow
    );
    if (!res.ok) {
      setBanner({ kind: 'error', text: res.error });
      return res;
    }
    setState(res.state);
    setBanner({ kind: 'success', text: res.message });
    return { ok: true as const, booking: res.booking, message: res.message };
  };

  const handleCancelBooking = (bookingId: string) => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = cancelBooking(
      state,
      { memberId: state.activeMemberId, bookingId },
      currentNow
    );
    if (!res.ok) {
      setBanner({ kind: 'error', text: res.error });
      return;
    }
    setState(res.state);
    setBanner({ kind: 'success', text: res.message });
  };

  const handleRateBooking = (
    bookingId: string,
    rating: number,
    reviewNote?: string
  ): boolean => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = rateBooking(
      state,
      {
        learnerId: state.activeMemberId,
        bookingId,
        rating,
        reviewNote,
      },
      currentNow
    );
    if (!res.ok) {
      setBanner({ kind: 'error', text: res.error });
      return false;
    }
    setState(res.state);
    setBanner({ kind: 'success', text: res.message });
    return true;
  };

  const handleCompleteBooking = (bookingId: string) => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = completeBooking(
      state,
      { mentorId: state.activeMemberId, bookingId },
      currentNow
    );
    if (!res.ok) {
      setBanner({ kind: 'error', text: res.error });
      return;
    }
    setState(res.state);
    setBanner({ kind: 'success', text: res.message });
  };

  const handleCreateOffer = (input: {
    title: string;
    description: string;
    category: Category;
    level: SkillLevel;
    durationMinutes: SessionDuration;
    creditCost: number;
    slotStartTimes: number[];
  }): boolean => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = createOffer(
      state,
      {
        mentorId: state.activeMemberId,
        ...input,
      },
      currentNow
    );
    if (!res.ok) {
      setBanner({ kind: 'error', text: res.error });
      return false;
    }
    setState(res.state);
    setBanner({ kind: 'success', text: res.message });
    return true;
  };

  return (
    <div>
      <header className="topbar">
        <div className="container topbar-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              SS
            </div>
            <div>
              <div className="brand-title">{APP_CONFIG.appName}</div>
              <div className="brand-sub">{APP_CONFIG.tagline}</div>
            </div>
          </div>

          <div className="topbar-controls">
            <div className="member-switcher">
              <span
                className="member-avatar"
                style={{ backgroundColor: activeMember.avatarColor }}
              >
                {activeMember.avatarInitials}
              </span>
              <label htmlFor="member-select" className="sr-only" style={{ position: 'absolute', left: -9999 }}>
                Active Demo Member
              </label>
              <select
                id="member-select"
                className="member-select"
                value={activeMember.id}
                onChange={(e) => handleSwitchMember(e.target.value)}
              >
                {state.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({getMemberBalance(state, m.id)} cr)
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="wallet-pill tabular"
              onClick={() => setActiveTab('wallet')}
              title="Open Credit Wallet"
            >
              <Coins size={16} />
              {balance} credits
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleResetDemo}
              title="Restore initial demo data"
            >
              <RotateCcw size={14} />
              Reset Demo
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={() =>
                setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
              }
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </div>
        </div>
      </header>

      <main className="container">
        {/* Landing Hero Banner with Roll Number */}
        <section className="hero-banner" aria-label="Platform Overview">
          <div className="hero-left">
            <div className="hero-eyebrow">
              <span className="roll-badge" data-testid="roll-number">
                Roll No: {APP_CONFIG.rollNumber}
              </span>
              <span className="rule-chip">10 Starting Credits</span>
              <span className="rule-chip">Max 3 Active Bookings</span>
              <span className="rule-chip">2-Hour Refund Rule</span>
            </div>
            <h1 className="hero-title">
              Teach one hour. Learn one hour. Keep every credit honest.
            </h1>
            <p className="hero-desc">
              Signed in as <strong>{activeMember.name}</strong> ({activeMember.major}).{' '}
              Switch demo members anytime in the header to test both sides of a session.
            </p>
          </div>

          <div className="hero-metrics">
            <div className="metric-box">
              <div className="metric-value tabular" style={{ color: 'var(--primary)' }}>
                {balance}
              </div>
              <div className="metric-label">Credits</div>
            </div>
            <div className="metric-box">
              <div className="metric-value tabular">
                {activeBookingsCount}/{APP_CONFIG.maxActiveBookings}
              </div>
              <div className="metric-label">Active Bookings</div>
            </div>
            <div className="metric-box">
              <div className="metric-value tabular" style={{ color: 'var(--accent)' }}>
                {state.offers.length}
              </div>
              <div className="metric-label">Skill Offers</div>
            </div>
          </div>
        </section>

        {/* Primary Module Navigation */}
        <nav className="nav-tabs" aria-label="SkillSwap Modules">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'marketplace' ? 'active' : ''}`}
            onClick={() => setActiveTab('marketplace')}
          >
            <Store size={16} />
            Marketplace
            <span className="tab-count tabular">{state.offers.length}</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'wallet' ? 'active' : ''}`}
            onClick={() => setActiveTab('wallet')}
          >
            <Coins size={16} />
            Credit Wallet
            <span className="tab-count tabular">{balance}</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'sessions' ? 'active' : ''}`}
            onClick={() => setActiveTab('sessions')}
          >
            <CalendarCheck2 size={16} />
            My Sessions
            <span className="tab-count tabular">{activeBookingsCount}</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'mentor' ? 'active' : ''}`}
            onClick={() => setActiveTab('mentor')}
          >
            <Presentation size={16} />
            Mentor Desk
            <span className="tab-count tabular">{mentorPendingCount}</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'leaderboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('leaderboard')}
          >
            <Award size={16} />
            Top Mentors
          </button>
        </nav>

        {/* Global Feedback Banner */}
        {banner && (
          <div className={`alert alert-${banner.kind}`} role="status">
            <div className="alert-body">
              {banner.kind === 'success' ? (
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              ) : banner.kind === 'error' ? (
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              ) : (
                <BookOpen size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              className="alert-close"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Active Module View */}
        {activeTab === 'marketplace' && (
          <MarketplaceView
            state={state}
            now={now}
            onSelectOfferToBook={(offer) => setSelectedOfferId(offer.id)}
            onAttemptSelfBooking={handleAttemptSelfBooking}
          />
        )}

        {activeTab === 'wallet' && <WalletView state={state} />}

        {activeTab === 'sessions' && (
          <MySessionsView
            state={state}
            now={now}
            onCancelBooking={handleCancelBooking}
            onRateBooking={handleRateBooking}
          />
        )}

        {activeTab === 'mentor' && (
          <MentorDeskView
            state={state}
            now={now}
            onCreateOffer={handleCreateOffer}
            onCompleteBooking={handleCompleteBooking}
          />
        )}

        {activeTab === 'leaderboard' && <LeaderboardView state={state} />}

        <footer className="footer">
          <span>
            <strong>SkillSwap</strong> · Peer Skill Exchange &amp; Time-Credit
            Platform · Roll No: <strong>{APP_CONFIG.rollNumber}</strong>
          </span>
          <span>
            All credits derive from Starting Grant (10) + Ledger Entries ·
            Persisted in Local Storage
          </span>
        </footer>
      </main>

      {selectedOffer && (
        <BookingModal
          state={state}
          offer={selectedOffer}
          now={now}
          onConfirmBook={handleConfirmBook}
          onClose={() => setSelectedOfferId(null)}
          onGoToMySessions={() => setActiveTab('sessions')}
        />
      )}
    </div>
  );
}

export default App;
