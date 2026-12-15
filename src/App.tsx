import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Coins,
  Home,
  Lightbulb,
  Moon,
  Presentation,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BookingModal } from './components/BookingModal';
import { ConfettiBurst } from './components/ConfettiBurst';
import { IntroSplash } from './components/IntroSplash';
import { LandingView, type PageRoute } from './components/LandingView';
import { LeaderboardView } from './components/LeaderboardView';
import { MarketplaceView } from './components/MarketplaceView';
import { MentorDeskView } from './components/MentorDeskView';
import { MySessionsView } from './components/MySessionsView';
import { NewMemberModal } from './components/NewMemberModal';
import { OfferDetailModal } from './components/OfferDetailModal';
import { RequestsView } from './components/RequestsView';
import { SessionRoomView } from './components/SessionRoomView';
import { SystemAuditModal } from './components/SystemAuditModal';
import { WalletView } from './components/WalletView';
import { APP_CONFIG } from './config';
import {
  bookSession,
  cancelBooking,
  completeBooking,
  createMember,
  createOffer,
  createSkillRequest,
  fulfillSkillRequest,
  getActiveBookingsCount,
  getMemberBalance,
  getMemberById,
  markNotificationsRead,
  rateBooking,
  sendSessionMessage,
  toggleBookmark,
  updateSessionNotes,
} from './engine/skillswapEngine';
import type {
  AppState,
  Category,
  SessionDuration,
  SkillLevel,
  SkillOffer,
} from './types';
import { formatRelativeTime } from './utils/formatters';
import { playChime } from './utils/sound';
import {
  loadAppState,
  loadSoundEnabled,
  loadTheme,
  resetAppState,
  saveAppState,
  saveSoundEnabled,
  saveTheme,
} from './utils/storage';

interface BannerFeedback {
  kind: 'success' | 'error' | 'info';
  text: string;
}

const STATIC_ROUTES = [
  'home',
  'marketplace',
  'requests',
  'wallet',
  'sessions',
  'mentor',
  'leaderboard',
] as const;

function parseHashRoute(): PageRoute {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const lower = raw.toLowerCase();
  if ((STATIC_ROUTES as readonly string[]).includes(lower)) {
    return lower as PageRoute;
  }
  if (raw.startsWith('session/') && raw.length > 'session/'.length) {
    return raw as PageRoute;
  }
  return 'home';
}

const PAGE_META: Record<
  Exclude<PageRoute, 'home' | `session/${string}`>,
  { title: string; subtitle: string }
> = {
  marketplace: {
    title: 'Skill Marketplace',
    subtitle: 'Browse peer-led offers, filter by level & category, and book open slots',
  },
  requests: {
    title: 'Skill Request Board',
    subtitle: 'Post skills you want to learn or fulfill requests into open Marketplace offers',
  },
  wallet: {
    title: 'Credit Wallet & Ledger',
    subtitle: 'Your time-credit card, live balance equation, and auditable history',
  },
  sessions: {
    title: 'My Learning Sessions',
    subtitle: 'Manage bookings, 2-hour cancellation refunds, session rooms, and reviews',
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
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadSoundEnabled()
  );
  const [now, setNow] = useState<number>(() => Date.now());
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [inspectOfferId, setInspectOfferId] = useState<string | null>(null);
  const [showNewMember, setShowNewMember] = useState(false);
  const [showAudit, setShowAudit] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);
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
    saveSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
      setShowNotifs(false);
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
    setShowNotifs(false);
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
    playChime('intro', soundEnabled);
    setShowIntro(true);
  }, [soundEnabled]);

  const activeMember =
    getMemberById(state, state.activeMemberId) ?? state.members[0];
  const balance = getMemberBalance(state, activeMember.id);
  const activeBookingsCount = getActiveBookingsCount(state, activeMember.id);
  const mentorPendingCount = state.bookings.filter(
    (b) => b.mentorId === activeMember.id && b.status === 'Booked'
  ).length;
  const openRequestsCount = state.skillRequests.filter(
    (r) => r.status === 'Open'
  ).length;

  const memberNotifications = state.notifications.filter(
    (n) => n.recipientId === activeMember.id
  );
  const unreadCount = memberNotifications.filter((n) => !n.read).length;

  const selectedOffer =
    selectedOfferId !== null
      ? state.offers.find((o) => o.id === selectedOfferId) ?? null
      : null;

  const inspectOffer =
    inspectOfferId !== null
      ? state.offers.find((o) => o.id === inspectOfferId) ?? null
      : null;

  const activeBookmarks = new Set(state.bookmarks[activeMember.id] ?? []);

  const handleSwitchMember = (memberId: string) => {
    const nextMember = getMemberById(state, memberId);
    setState((prev) => ({ ...prev, activeMemberId: memberId }));
    setSelectedOfferId(null);
    setInspectOfferId(null);
    setShowNotifs(false);
    setNow(Date.now());
    if (nextMember) {
      setBanner({
        kind: 'info',
        text: `Switched active member to ${nextMember.name}. Wallet, sessions, and Mentor Desk updated.`,
      });
    }
  };

  const handleResetData = () => {
    const fresh = resetAppState();
    setState(fresh);
    setSelectedOfferId(null);
    setInspectOfferId(null);
    setShowNotifs(false);
    setNow(Date.now());
    setBanner({
      kind: 'info',
      text: 'Platform data restored to initial state (10 starting credits, 14 offers, clean sample records).',
    });
  };

  const handleCreateMember = (input: {
    name: string;
    major: string;
    bio: string;
    avatarColor: string;
  }) => {
    const res = createMember(state, input);
    if (!res.ok) {
      playChime('error', soundEnabled);
      return res;
    }
    setState(res.state);
    playChime('success', soundEnabled);
    setConfettiKey((k) => k + 1);
    setBanner({ kind: 'success', text: res.message });
    return { ok: true as const };
  };

  const handleToggleBookmark = (offerId: string) => {
    setState((prev) => toggleBookmark(prev, { memberId: activeMember.id, offerId }));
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
        playChime('error', soundEnabled);
        setBanner({ kind: 'error', text: res.error });
        return;
      }
    }
    playChime('error', soundEnabled);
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
      playChime('error', soundEnabled);
      setBanner({ kind: 'error', text: res.error });
      return res;
    }
    setState(res.state);
    playChime('success', soundEnabled);
    setConfettiKey((k) => k + 1);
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
      playChime('error', soundEnabled);
      setBanner({ kind: 'error', text: res.error });
      return;
    }
    setState(res.state);
    playChime('notify', soundEnabled);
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
      playChime('error', soundEnabled);
      setBanner({ kind: 'error', text: res.error });
      return false;
    }
    setState(res.state);
    playChime('success', soundEnabled);
    if (rating === 5) setConfettiKey((k) => k + 1);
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
      playChime('error', soundEnabled);
      setBanner({ kind: 'error', text: res.error });
      return;
    }
    setState(res.state);
    playChime('success', soundEnabled);
    setConfettiKey((k) => k + 1);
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
      playChime('error', soundEnabled);
      setBanner({ kind: 'error', text: res.error });
      return false;
    }
    setState(res.state);
    playChime('success', soundEnabled);
    setBanner({ kind: 'success', text: res.message });
    return true;
  };

  const handleSendSessionMessage = (bookingId: string, text: string): boolean => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = sendSessionMessage(
      state,
      { bookingId, senderId: state.activeMemberId, text },
      currentNow
    );
    if (!res.ok) {
      playChime('error', soundEnabled);
      setBanner({ kind: 'error', text: res.error });
      return false;
    }
    setState(res.state);
    playChime('notify', soundEnabled);
    return true;
  };

  const handleSaveSessionNotes = (bookingId: string, notes: string) => {
    const res = updateSessionNotes(state, {
      bookingId,
      memberId: state.activeMemberId,
      notes,
    });
    if (!res.ok) {
      setBanner({ kind: 'error', text: res.error });
      return;
    }
    setState(res.state);
    setBanner({ kind: 'success', text: res.message });
  };

  const handleCreateRequest = (input: {
    title: string;
    details: string;
    category: Category;
    level: SkillLevel;
    durationMinutes: SessionDuration;
    maxCredits: number;
  }): boolean => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = createSkillRequest(
      state,
      { requesterId: state.activeMemberId, ...input },
      currentNow
    );
    if (!res.ok) {
      playChime('error', soundEnabled);
      setBanner({ kind: 'error', text: res.error });
      return false;
    }
    setState(res.state);
    playChime('success', soundEnabled);
    setBanner({ kind: 'success', text: res.message });
    return true;
  };

  const handleFulfillRequest = (
    requestId: string,
    slotStartTimes: number[]
  ): boolean => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = fulfillSkillRequest(
      state,
      { requestId, mentorId: state.activeMemberId, slotStartTimes },
      currentNow
    );
    if (!res.ok) {
      playChime('error', soundEnabled);
      setBanner({ kind: 'error', text: res.error });
      return false;
    }
    setState(res.state);
    playChime('success', soundEnabled);
    setConfettiKey((k) => k + 1);
    setBanner({ kind: 'success', text: res.message });
    return true;
  };

  const isSessionRoomRoute = route.startsWith('session/');
  const sessionRoomId = isSessionRoomRoute ? route.slice('session/'.length) : '';
  const isStandardSubpage = route !== 'home' && !isSessionRoomRoute;
  const subpageKey = isStandardSubpage
    ? (route as Exclude<PageRoute, 'home' | `session/${string}`>)
    : null;

  return (
    <div>
      {showIntro && <IntroSplash onComplete={handleIntroComplete} />}
      <ConfettiBurst triggerKey={confettiKey} />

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
              className={`top-nav-link ${route === 'requests' ? 'active' : ''}`}
              onClick={() => navigate('requests')}
            >
              <Lightbulb size={15} />
              Requests
              <span className="tab-count tabular">{openRequestsCount}</span>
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
              className={`top-nav-link ${
                route === 'sessions' || isSessionRoomRoute ? 'active' : ''
              }`}
              onClick={() => navigate('sessions')}
            >
              <CalendarCheck2 size={15} />
              Sessions
              <span className="tab-count tabular">{activeBookingsCount}</span>
            </button>

            <button
              type="button"
              className={`top-nav-link ${route === 'mentor' ? 'active' : ''}`}
              onClick={() => navigate('mentor')}
            >
              <Presentation size={15} />
              Mentor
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
                Active Member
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
              className="icon-btn"
              onClick={() => setShowNewMember(true)}
              aria-label="Create new member"
              title="Join as New Member (+10 credits)"
            >
              <UserPlus size={15} />
            </button>

            <div className="notif-wrap">
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowNotifs((prev) => !prev)}
                aria-label="Notifications"
                title="Activity Notifications"
              >
                <Bell size={15} />
              </button>
              {unreadCount > 0 && (
                <span className="notif-dot tabular">{unreadCount}</span>
              )}

              {showNotifs && (
                <div className="notif-popover" role="region" aria-label="Notifications">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 10,
                    }}
                  >
                    <strong style={{ fontSize: '0.88rem' }}>
                      Notifications ({memberNotifications.length})
                    </strong>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          setState((prev) =>
                            markNotificationsRead(prev, activeMember.id)
                          )
                        }
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  {memberNotifications.length === 0 ? (
                    <div
                      style={{
                        textAlign: 'center',
                        padding: 18,
                        color: 'var(--text-muted)',
                        fontSize: '0.84rem',
                      }}
                    >
                      No notifications yet for {activeMember.name}.
                    </div>
                  ) : (
                    memberNotifications.slice(0, 8).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className={`notif-item ${!n.read ? 'unread' : ''}`}
                        onClick={() => {
                          setState((prev) =>
                            markNotificationsRead(prev, activeMember.id)
                          );
                          navigate(n.targetRoute as PageRoute);
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                          {n.title}
                        </div>
                        <div
                          style={{
                            fontSize: '0.8rem',
                            color: 'var(--text-secondary)',
                            marginTop: 2,
                          }}
                        >
                          {n.body}
                        </div>
                        <div
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--text-muted)',
                            marginTop: 4,
                          }}
                        >
                          {formatRelativeTime(n.timestamp, now)}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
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
              className="icon-btn"
              onClick={() => setShowAudit(true)}
              aria-label="Open ledger and rules audit"
              title="Ledger & Rules Audit"
            >
              <ShieldCheck size={15} />
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleResetData}
              title="Restore initial platform data"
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
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              title={soundEnabled ? 'Sound On' : 'Sound Muted'}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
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
        {subpageKey && (
          <div className="page-header-strip">
            <div>
              <div className="badges-row" style={{ marginBottom: 6 }}>
                <span
                  className="roll-badge"
                  style={{ fontSize: '0.74rem', padding: '3px 10px' }}
                >
                  Roll No: {APP_CONFIG.rollNumber}
                </span>
                <span className="badge badge-neutral">
                  Active: {activeMember.name}
                </span>
              </div>
              <h1 style={{ fontSize: '1.45rem', fontWeight: 800 }}>
                {PAGE_META[subpageKey].title}
              </h1>
              <p className="section-subtitle">
                {PAGE_META[subpageKey].subtitle}
              </p>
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
              onInspectOffer={(offer) => setInspectOfferId(offer.id)}
              onToggleBookmark={handleToggleBookmark}
              onAttemptSelfBooking={handleAttemptSelfBooking}
            />
          </div>
        )}

        {route === 'requests' && (
          <RequestsView
            state={state}
            now={now}
            onCreateRequest={handleCreateRequest}
            onFulfillRequest={handleFulfillRequest}
            onGoToMarketplace={() => navigate('marketplace')}
          />
        )}

        {route === 'wallet' && <WalletView state={state} />}

        {route === 'sessions' && (
          <div className="page-transition">
            <MySessionsView
              state={state}
              now={now}
              onCancelBooking={handleCancelBooking}
              onRateBooking={handleRateBooking}
              onOpenRoom={(id) => navigate(`session/${id}`)}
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
              onOpenRoom={(id) => navigate(`session/${id}`)}
            />
          </div>
        )}

        {route === 'leaderboard' && <LeaderboardView state={state} />}

        {isSessionRoomRoute && (
          <div style={{ marginTop: 22 }}>
            <SessionRoomView
              state={state}
              bookingId={sessionRoomId}
              onBack={() => navigate('sessions')}
              onSendMessage={handleSendSessionMessage}
              onSaveNotes={handleSaveSessionNotes}
              onCancelBooking={handleCancelBooking}
              onCompleteBooking={handleCompleteBooking}
              onRateBooking={handleRateBooking}
            />
          </div>
        )}

        <footer className="footer">
          <span>
            <strong>Shehvaz&apos;s SkillSwap</strong> · Created by{' '}
            <strong>{APP_CONFIG.studentName}</strong> · Roll No:{' '}
            <strong>{APP_CONFIG.rollNumber}</strong>
          </span>
          <span style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowAudit(true)}
            >
              <ShieldCheck size={14} />
              System Ledger Audit
            </button>
            <span>Persisted in Local Storage</span>
          </span>
        </footer>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        <button
          type="button"
          className={`mobile-nav-item ${route === 'home' ? 'active' : ''}`}
          onClick={() => navigate('home')}
        >
          <Home size={18} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-item ${route === 'marketplace' ? 'active' : ''}`}
          onClick={() => navigate('marketplace')}
        >
          <Store size={18} />
          <span>Market</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-item ${route === 'requests' ? 'active' : ''}`}
          onClick={() => navigate('requests')}
        >
          <Lightbulb size={18} />
          <span>Requests</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-item ${route === 'wallet' ? 'active' : ''}`}
          onClick={() => navigate('wallet')}
        >
          <Coins size={18} />
          <span>Wallet</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-item ${
            route === 'sessions' || isSessionRoomRoute ? 'active' : ''
          }`}
          onClick={() => navigate('sessions')}
        >
          <CalendarCheck2 size={18} />
          <span>Sessions</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-item ${route === 'mentor' ? 'active' : ''}`}
          onClick={() => navigate('mentor')}
        >
          <Presentation size={18} />
          <span>Mentor</span>
        </button>
      </nav>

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

      {inspectOffer && (
        <OfferDetailModal
          state={state}
          offer={inspectOffer}
          now={now}
          isBookmarked={activeBookmarks.has(inspectOffer.id)}
          onToggleBookmark={handleToggleBookmark}
          onBookNow={(offer) => setSelectedOfferId(offer.id)}
          onAttemptSelfBooking={handleAttemptSelfBooking}
          onClose={() => setInspectOfferId(null)}
        />
      )}

      {showNewMember && (
        <NewMemberModal
          onCreateMember={handleCreateMember}
          onClose={() => setShowNewMember(false)}
        />
      )}

      {showAudit && (
        <SystemAuditModal state={state} onClose={() => setShowAudit(false)} />
      )}
    </div>
  );
}

export default App;
