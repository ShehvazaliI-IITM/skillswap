import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Coins,
  Home,
  Moon,
  Presentation,
  RotateCcw,
  Sparkles,
  Store,
  Sun,
  X,
} from 'lucide-react';
import { BookingModal } from './components/BookingModal';
import { IntroSplash } from './components/IntroSplash';
import { LandingView, type PageRoute } from './components/LandingView';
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

interface BannerFeedback {
  kind: 'success' | 'error' | 'info';
  text: string;
}

const VALID_ROUTES: PageRoute[] = [
  'home',
  'marketplace',
  'wallet',
  'sessions',
  'mentor',
  'leaderboard',
];

function parseHashRoute(): PageRoute {
  const clean = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (VALID_ROUTES.includes(clean as PageRoute)) {
    return clean as PageRoute;
  }
  return 'home';
}

const PAGE_META: Record<
  Exclude<PageRoute, 'home'>,
  { title: string; subtitle: string }
> = {
  marketplace: {
    title: 'Skill Marketplace',
    subtitle: 'Browse peer-led offers, filter by level & category, and book open slots',
  },
  wallet: {
    title: 'Credit Wallet & Ledger',
    subtitle: 'Your time-credit card, live balance equation, and auditable history',
  },
  sessions: {
    title: 'My Learning Sessions',
    subtitle: 'Manage bookings, 2-hour cancellation refunds, and mentor reviews',
  },
  mentor: {
    title: 'Mentor Desk',
    subtitle: 'Create skill offers, manage time slots, and complete taught sessions',
  },
  leaderboard: {
    title: 'Top Mentors Leaderboard',
    subtitle: 'Celebrating top student mentors by completed swaps and ratings',
  },
};

export function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [route, setRoute] = useState<PageRoute>(() => parseHashRoute());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [now, setNow] = useState<number>(() => Date.now());
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerFeedback | null>(null);
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem('skillswap_intro_seen') !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const navigate = useCallback((nextRoute: PageRoute) => {
    const targetHash = nextRoute === 'home' ? '#/' : `#/${nextRoute}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      setRoute(nextRoute);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleIntroComplete = useCallback(() => {
    try {
      window.sessionStorage.setItem('skillswap_intro_seen', '1');
    } catch {
      // ignore
    }
    setShowIntro(false);
  }, []);

  const handleReplayIntro = useCallback(() => {
    setShowIntro(true);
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
      {showIntro && <IntroSplash onComplete={handleIntroComplete} />}

      <header className="topbar">
        <div className="container topbar-inner">
          <button
            type="button"
            className="brand"
            onClick={() => navigate('home')}
          >
            <div className="brand-mark" aria-hidden="true">
              SS
            </div>
            <div>
              <div className="brand-title">{APP_CONFIG.appName}</div>
              <div className="brand-sub">
                Shehvaz&apos;s Edition · Roll {APP_CONFIG.rollNumber}
              </div>
            </div>
          </button>

          <nav className="top-nav-links" aria-label="Primary Pages">
            <button
              type="button"
              className={`top-nav-link ${route === 'home' ? 'active' : ''}`}
              onClick={() => navigate('home')}
            >
              <Home size={15} />
              Home
            </button>

            <button
              type="button"
              className={`top-nav-link ${route === 'marketplace' ? 'active' : ''}`}
              onClick={() => navigate('marketplace')}
            >
              <Store size={15} />
              Marketplace
              <span className="tab-count tabular">{state.offers.length}</span>
            </button>

            <button
              type="button"
              className={`top-nav-link ${route === 'wallet' ? 'active' : ''}`}
              onClick={() => navigate('wallet')}
            >
              <Coins size={15} />
              Wallet
              <span className="tab-count tabular">{balance}</span>
            </button>

            <button
              type="button"
              className={`top-nav-link ${route === 'sessions' ? 'active' : ''}`}
              onClick={() => navigate('sessions')}
            >
              <CalendarCheck2 size={15} />
              My Sessions
              <span className="tab-count tabular">{activeBookingsCount}</span>
            </button>

            <button
              type="button"
              className={`top-nav-link ${route === 'mentor' ? 'active' : ''}`}
              onClick={() => navigate('mentor')}
            >
              <Presentation size={15} />
              Mentor Desk
              <span className="tab-count tabular">{mentorPendingCount}</span>
            </button>

            <button
              type="button"
              className={`top-nav-link ${route === 'leaderboard' ? 'active' : ''}`}
              onClick={() => navigate('leaderboard')}
            >
              <Award size={15} />
              Mentors
            </button>
          </nav>

          <div className="topbar-controls">
            <div className="member-switcher">
              <span
                className="member-avatar"
                style={{ backgroundColor: activeMember.avatarColor }}
              >
                {activeMember.avatarInitials}
              </span>
              <label
                htmlFor="member-select"
                style={{ position: 'absolute', left: -9999 }}
              >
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
              onClick={() => navigate('wallet')}
              title="Open Credit Wallet"
            >
              <Coins size={15} />
              {balance} cr
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleResetDemo}
              title="Restore initial demo data"
            >
              <RotateCcw size={14} />
              Reset
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={handleReplayIntro}
              aria-label="Replay welcome intro animation"
              title="Replay welcome intro"
            >
              <Sparkles size={15} />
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
        {route !== 'home' && (
          <div className="page-header-strip">
            <div>
              <div className="badges-row" style={{ marginBottom: 6 }}>
                <span className="roll-badge" style={{ fontSize: '0.74rem', padding: '3px 10px' }}>
                  Roll No: {APP_CONFIG.rollNumber}
                </span>
                <span className="badge badge-neutral">
                  Active: {activeMember.name}
                </span>
              </div>
              <h1 style={{ fontSize: '1.45rem', fontWeight: 800 }}>
                {PAGE_META[route].title}
              </h1>
              <p className="section-subtitle">{PAGE_META[route].subtitle}</p>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => navigate('home')}
            >
              <ArrowLeft size={15} />
              Back to Home
            </button>
          </div>
        )}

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

        {/* Routed Page Content */}
        {route === 'home' && (
          <LandingView
            state={state}
            now={now}
            onNavigate={navigate}
            onReplayIntro={handleReplayIntro}
          />
        )}

        {route === 'marketplace' && (
          <div className="page-transition">
            <MarketplaceView
              state={state}
              now={now}
              onSelectOfferToBook={(offer) => setSelectedOfferId(offer.id)}
              onAttemptSelfBooking={handleAttemptSelfBooking}
            />
          </div>
        )}

        {route === 'wallet' && <WalletView state={state} />}

        {route === 'sessions' && (
          <div className="page-transition">
            <MySessionsView
              state={state}
              now={now}
              onCancelBooking={handleCancelBooking}
              onRateBooking={handleRateBooking}
            />
          </div>
        )}

        {route === 'mentor' && (
          <div className="page-transition">
            <MentorDeskView
              state={state}
              now={now}
              onCreateOffer={handleCreateOffer}
              onCompleteBooking={handleCompleteBooking}
            />
          </div>
        )}

        {route === 'leaderboard' && <LeaderboardView state={state} />}

        <footer className="footer">
          <span>
            <strong>Shehvaz&apos;s SkillSwap</strong> · Created by{' '}
            <strong>{APP_CONFIG.studentName}</strong> · Roll No:{' '}
            <strong>{APP_CONFIG.rollNumber}</strong>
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
          onGoToMySessions={() => navigate('sessions')}
        />
      )}
    </div>
  );
}

export default App;
