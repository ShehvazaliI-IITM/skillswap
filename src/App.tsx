import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Coins,
  Command,
  Home,
  Lightbulb,
  Palette,
  Presentation,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Store,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BookingModal } from './components/BookingModal';
import { CommandPalette } from './components/CommandPalette';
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
import { SkillSwapAssistant } from './components/SkillSwapAssistant';
import { SystemAuditModal } from './components/SystemAuditModal';
import { WalletView } from './components/WalletView';
import { APP_CONFIG } from './config';
import {
  addSessionChecklistItem,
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
  toggleSessionChecklistItem,
  toggleWaitlist,
  updateSessionNotes,
  updateSessionScratchpad,
} from './engine/skillswapEngine';
import type {
  AppState,
  Category,
  SessionDuration,
  SkillLevel,
  SkillOffer,
  ThemeId,
} from './types';
import { formatRelativeTime } from './utils/formatters';
import { playChime } from './utils/sound';
import {
  loadAppState,
  loadSoundEnabled,
  loadThemeId,
  resetAppState,
  saveAppState,
  saveSoundEnabled,
  saveThemeId,
} from './utils/storage';

interface BannerFeedback {
  kind: 'success' | 'error' | 'info';
  text: string;
}

const THEME_OPTIONS: {
  id: ThemeId;
  name: string;
  colors: [string, string];
}[] = [
  { id: 'cyber-lime', name: 'Cyber Lime (Dark)', colors: ['#08090c', '#ccff00'] },
  { id: 'aurora-prism', name: 'Aurora Prism (Teal)', colors: ['#060911', '#00f5d4'] },
  { id: 'solaris-amber', name: 'Solaris Amber (Dark)', colors: ['#0c0a09', '#ff6b2c'] },
  { id: 'nordic-cobalt', name: 'Nordic Cobalt (Dark)', colors: ['#050914', '#22d3ee'] },
  { id: 'editorial-paper', name: 'Editorial Paper (Light)', colors: ['#f3efe6', '#dc4726'] },
];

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
  { title: string; subtitle: string; code: string }
> = {
  marketplace: {
    code: '02 // MARKETPLACE',
    title: 'Skill Marketplace',
    subtitle: 'Browse peer-led offers, filter by level & category, and book open slots',
  },
  requests: {
    code: '03 // REQUEST BOARD',
    title: 'Skill Request Board',
    subtitle: 'Post skills you want to learn or fulfill requests into open Marketplace offers',
  },
  wallet: {
    code: '04 // CREDIT WALLET',
    title: 'Credit Wallet & Ledger',
    subtitle: 'Your time-credit pass, balance trajectory, and auditable history',
  },
  sessions: {
    code: '05 // MY SESSIONS',
    title: 'My Learning Sessions',
    subtitle: 'Manage bookings, 2-hour cancellation refunds, session rooms, and reviews',
  },
  mentor: {
    code: '06 // MENTOR DESK',
    title: 'Mentor Desk',
    subtitle: 'Create skill offers, manage time slots, and complete taught sessions',
  },
  leaderboard: {
    code: '07 // LEADERBOARD',
    title: 'Top Mentors Leaderboard',
    subtitle: 'Celebrating top student mentors by completed swaps and ratings',
  },
};

export function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [route, setRoute] = useState<PageRoute>(() => parseHashRoute());
  const [themeId, setThemeId] = useState<ThemeId>(() => loadThemeId());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadSoundEnabled()
  );
  const [now, setNow] = useState<number>(() => Date.now());
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [inspectOfferId, setInspectOfferId] = useState<string | null>(null);
  const [showNewMember, setShowNewMember] = useState(false);
  const [showAudit, setShowAudit] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const [showCmd, setShowCmd] = useState(false);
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
    document.documentElement.setAttribute('data-theme', themeId);
    saveThemeId(themeId);
  }, [themeId]);

  useEffect(() => {
    saveSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
      setShowNotifs(false);
      setShowThemes(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCmd((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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
    setShowThemes(false);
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
    setShowThemes(false);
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
    setShowThemes(false);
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
    setBanner({ kind: 'success', text: res.message });
    return { ok: true as const };
  };

  const handleToggleBookmark = (offerId: string) => {
    setState((prev) => toggleBookmark(prev, { memberId: activeMember.id, offerId }));
  };

  const handleToggleWaitlist = (offerId: string) => {
    const res = toggleWaitlist(state, { memberId: activeMember.id, offerId });
    if (!res.ok) {
      playChime('error', soundEnabled);
      setBanner({ kind: 'error', text: res.error });
      return;
    }
    setState(res.state);
    playChime('notify', soundEnabled);
    setBanner({ kind: 'info', text: res.message });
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

  const handleSaveScratchpad = (bookingId: string, code: string) => {
    const res = updateSessionScratchpad(state, {
      bookingId,
      memberId: state.activeMemberId,
      code,
    });
    if (!res.ok) {
      setBanner({ kind: 'error', text: res.error });
      return;
    }
    setState(res.state);
    setBanner({ kind: 'success', text: res.message });
  };

  const handleAddChecklistItem = (bookingId: string, label: string): boolean => {
    const res = addSessionChecklistItem(state, {
      bookingId,
      memberId: state.activeMemberId,
      label,
    });
    if (!res.ok) {
      setBanner({ kind: 'error', text: res.error });
      return false;
    }
    setState(res.state);
    return true;
  };

  const handleToggleChecklistItem = (bookingId: string, itemId: string) => {
    const res = toggleSessionChecklistItem(state, {
      bookingId,
      memberId: state.activeMemberId,
      itemId,
    });
    if (res.ok) setState(res.state);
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
    setBanner({ kind: 'success', text: res.message });
    return true;
  };

  const isSessionRoomRoute = route.startsWith('session/');
  const sessionRoomId = isSessionRoomRoute ? route.slice('session/'.length) : '';
  const isStandardSubpage = route !== 'home' && !isSessionRoomRoute;
  const subpageKey = isStandardSubpage
    ? (route as Exclude<PageRoute, 'home' | `session/${string}`>)
    : null;

  const breadcrumbCode = isSessionRoomRoute
    ? `05 // ROOM ${sessionRoomId}`
    : subpageKey
    ? PAGE_META[subpageKey].code
    : '01 // OVERVIEW';

  return (
    <div className="app-shell">
      {showIntro && <IntroSplash onComplete={handleIntroComplete} />}

      {/* Architectural Left Command Rail (Desktop) */}
      <aside className="side-rail" aria-label="SkillSwap Navigation Rail">
        <div>
          <button
            type="button"
            className="rail-brand"
            onClick={() => navigate('home')}
          >
            <div className="brand-mark" aria-hidden="true">
              SS
            </div>
            <div>
              <div className="brand-title">{APP_CONFIG.appName}</div>
              <div className="brand-sub">ROLL {APP_CONFIG.rollNumber}</div>
            </div>
          </button>

          <div className="rail-member-card" style={{ marginTop: 14 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 8,
              }}
            >
              <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                ACTIVE MEMBER
              </span>
              <span className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--primary-text)' }}>
                {balance} CR
              </span>
            </div>

            <div className="member-switcher">
              <span
                className="member-avatar"
                style={{ backgroundColor: activeMember.avatarColor }}
              >
                {activeMember.avatarInitials}
              </span>
              <select
                aria-label="Active Member Rail"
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

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: 8,
                fontSize: '0.74rem',
                color: 'var(--text-muted)',
              }}
            >
              <span>Bookings: {activeBookingsCount}/3</span>
              <button
                type="button"
                onClick={() => setShowNewMember(true)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  color: 'var(--primary-text)',
                  fontWeight: 700,
                  fontSize: '0.74rem',
                }}
              >
                + Join New
              </button>
            </div>
          </div>
        </div>

        <nav className="rail-nav" aria-label="Workspace Pages">
          <button
            type="button"
            className={`rail-nav-btn ${route === 'home' ? 'active' : ''}`}
            onClick={() => navigate('home')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
              <Home size={16} />
              <span>Overview</span>
            </span>
            <span className="rail-num">01</span>
          </button>

          <button
            type="button"
            className={`rail-nav-btn ${route === 'marketplace' ? 'active' : ''}`}
            onClick={() => navigate('marketplace')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
              <Store size={16} />
              <span>Marketplace</span>
            </span>
            <span className="tab-count">{state.offers.length}</span>
          </button>

          <button
            type="button"
            className={`rail-nav-btn ${route === 'requests' ? 'active' : ''}`}
            onClick={() => navigate('requests')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
              <Lightbulb size={16} />
              <span>Requests</span>
            </span>
            <span className="tab-count">{openRequestsCount}</span>
          </button>

          <button
            type="button"
            className={`rail-nav-btn ${route === 'wallet' ? 'active' : ''}`}
            onClick={() => navigate('wallet')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
              <Coins size={16} />
              <span>Wallet</span>
            </span>
            <span className="tab-count">{balance}</span>
          </button>

          <button
            type="button"
            className={`rail-nav-btn ${
              route === 'sessions' || isSessionRoomRoute ? 'active' : ''
            }`}
            onClick={() => navigate('sessions')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
              <CalendarCheck2 size={16} />
              <span>My Sessions</span>
            </span>
            <span className="tab-count">{activeBookingsCount}</span>
          </button>

          <button
            type="button"
            className={`rail-nav-btn ${route === 'mentor' ? 'active' : ''}`}
            onClick={() => navigate('mentor')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
              <Presentation size={16} />
              <span>Mentor Desk</span>
            </span>
            <span className="tab-count">{mentorPendingCount}</span>
          </button>

          <button
            type="button"
            className={`rail-nav-btn ${route === 'leaderboard' ? 'active' : ''}`}
            onClick={() => navigate('leaderboard')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
              <Award size={16} />
              <span>Top Mentors</span>
            </span>
            <span className="rail-num">07</span>
          </button>
        </nav>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%', justifyContent: 'space-between' }}
            onClick={() => setShowAudit(true)}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={14} /> Ledger Audit
            </span>
            <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--success)' }}>
              OK
            </span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
            onClick={handleResetData}
          >
            <RotateCcw size={13} /> Restore Initial Data
          </button>
        </div>
      </aside>

      {/* Main Workspace Canvas */}
      <div className="workspace-main">
        <header className="utility-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="mobile-brand-btn"
              onClick={() => navigate('home')}
            >
              <span className="brand-mark" style={{ width: 32, height: 32, fontSize: 13 }}>
                SS
              </span>
            </button>
            <div className="breadcrumb-chip">
              <span>SHEHVAZ&apos;S SKILLSWAP</span>
              <span>/</span>
              <strong>{breadcrumbCode}</strong>
            </div>
          </div>

          <div className="topbar-controls">
            <button
              type="button"
              className="cmd-trigger"
              onClick={() => setShowCmd(true)}
              title="Open Command Palette (Cmd+K / Ctrl+K)"
            >
              <Command size={13} />
              <span>Quick Jump</span>
              <span className="kbd">⌘K</span>
            </button>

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
                onClick={() => {
                  setShowNotifs((prev) => !prev);
                  setShowThemes(false);
                }}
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
              className="wallet-pill"
              onClick={() => navigate('wallet')}
              title="Open Credit Wallet"
            >
              <Coins size={14} />
              {balance} CR
            </button>

            <div className="popover-wrap">
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setShowThemes((prev) => !prev);
                  setShowNotifs(false);
                }}
                aria-label="Choose color theme"
                title="Color Theme Studio"
              >
                <Palette size={15} />
              </button>

              {showThemes && (
                <div className="theme-popover" role="region" aria-label="Theme Studio">
                  <div
                    className="mono"
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      marginBottom: 6,
                      padding: '0 4px',
                    }}
                  >
                    COLOR THEME STUDIO
                  </div>
                  {THEME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`theme-option-btn ${
                        themeId === opt.id ? 'active' : ''
                      }`}
                      onClick={() => {
                        setThemeId(opt.id);
                        setShowThemes(false);
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <span className="theme-swatch-pair">
                          <span
                            className="theme-swatch"
                            style={{ backgroundColor: opt.colors[0] }}
                          />
                          <span
                            className="theme-swatch"
                            style={{ backgroundColor: opt.colors[1] }}
                          />
                        </span>
                        <span>{opt.name}</span>
                      </span>
                      {themeId === opt.id && <Check size={14} />}
                    </button>
                  ))}
                </div>
              )}
            </div>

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
          </div>
        </header>

        <main className="workspace-content">
          {subpageKey && (
            <div className="page-header-strip">
              <div>
                <div className="badges-row" style={{ marginBottom: 6 }}>
                  <span className="roll-badge">
                    ROLL NO: {APP_CONFIG.rollNumber}
                  </span>
                  <span className="badge badge-neutral">
                    Active: {activeMember.name}
                  </span>
                </div>
                <h1 style={{ fontSize: '1.45rem', fontWeight: 700 }}>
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
                onToggleWaitlist={handleToggleWaitlist}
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

          {route === 'leaderboard' && (
            <LeaderboardView
              state={state}
              now={now}
              onSelectOfferToBook={(offer) => setSelectedOfferId(offer.id)}
            />
          )}

          {isSessionRoomRoute && (
            <SessionRoomView
              state={state}
              bookingId={sessionRoomId}
              onBack={() => navigate('sessions')}
              onSendMessage={handleSendSessionMessage}
              onSaveNotes={handleSaveSessionNotes}
              onSaveScratchpad={handleSaveScratchpad}
              onAddChecklistItem={handleAddChecklistItem}
              onToggleChecklistItem={handleToggleChecklistItem}
              onCancelBooking={handleCancelBooking}
              onCompleteBooking={handleCompleteBooking}
              onRateBooking={handleRateBooking}
            />
          )}

          <footer className="footer">
            <span>
              <strong>Shehvaz&apos;s SkillSwap</strong> · Created by{' '}
              <strong>{APP_CONFIG.studentName}</strong> · Roll No:{' '}
              <strong className="mono">{APP_CONFIG.rollNumber}</strong>
            </span>
            <span
              style={{
                display: 'flex',
                gap: 10,
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowCmd(true)}
              >
                <Command size={13} />
                Quick Jump (⌘K)
              </button>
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
      </div>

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
          onToggleWaitlist={handleToggleWaitlist}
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
        <SystemAuditModal
          state={state}
          onImportState={(nextState) => {
            setState(nextState);
            setBanner({
              kind: 'success',
              text: 'Platform state imported from JSON snapshot.',
            });
          }}
          onClose={() => setShowAudit(false)}
        />
      )}

      <SkillSwapAssistant
        state={state}
        now={now}
        onNavigate={navigate}
        onSelectOfferToBook={(offer) => setSelectedOfferId(offer.id)}
        onOpenAudit={() => setShowAudit(true)}
      />

      {showCmd && (
        <CommandPalette
          state={state}
          currentTheme={themeId}
          onNavigate={navigate}
          onSwitchMember={handleSwitchMember}
          onInspectOffer={(offer) => setInspectOfferId(offer.id)}
          onChangeTheme={setThemeId}
          onOpenAudit={() => setShowAudit(true)}
          onClose={() => setShowCmd(false)}
        />
      )}
    </div>
  );
}

export default App;
