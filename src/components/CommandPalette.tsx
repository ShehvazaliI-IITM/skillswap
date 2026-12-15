import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CalendarCheck2,
  Coins,
  Home,
  Lightbulb,
  Palette,
  Presentation,
  Search,
  ShieldCheck,
  Store,
  UserCheck,
  X,
} from 'lucide-react';
import { getMemberBalance } from '../engine/skillswapEngine';
import type { AppState, SkillOffer, ThemeId } from '../types';
import type { PageRoute } from './LandingView';

interface CommandPaletteProps {
  state: AppState;
  currentTheme: ThemeId;
  onNavigate: (route: PageRoute) => void;
  onSwitchMember: (memberId: string) => void;
  onInspectOffer: (offer: SkillOffer) => void;
  onChangeTheme: (theme: ThemeId) => void;
  onOpenAudit: () => void;
  onClose: () => void;
}

interface PaletteCommand {
  id: string;
  group: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
  run: () => void;
}

const THEME_LABELS: { id: ThemeId; label: string }[] = [
  { id: 'cyber-lime', label: 'Cyber Lime (Signature Dark)' },
  { id: 'aurora-prism', label: 'Aurora Prism (Teal & Violet)' },
  { id: 'solaris-amber', label: 'Solaris Amber (Carbon Dark)' },
  { id: 'nordic-cobalt', label: 'Nordic Cobalt (Deep Ink)' },
  { id: 'editorial-paper', label: 'Editorial Paper (Warm Light)' },
];

export function CommandPalette({
  state,
  currentTheme,
  onNavigate,
  onSwitchMember,
  onInspectOffer,
  onChangeTheme,
  onOpenAudit,
  onClose,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const commands = useMemo<PaletteCommand[]>(() => {
    const navItems: PaletteCommand[] = [
      {
        id: 'nav-home',
        group: 'Pages',
        label: 'Go to Home Overview',
        hint: '#/',
        icon: <Home size={15} />,
        run: () => onNavigate('home'),
      },
      {
        id: 'nav-marketplace',
        group: 'Pages',
        label: 'Go to Skill Marketplace',
        hint: `${state.offers.length} offers`,
        icon: <Store size={15} />,
        run: () => onNavigate('marketplace'),
      },
      {
        id: 'nav-requests',
        group: 'Pages',
        label: 'Go to Skill Request Board',
        hint: `${state.skillRequests.length} requests`,
        icon: <Lightbulb size={15} />,
        run: () => onNavigate('requests'),
      },
      {
        id: 'nav-wallet',
        group: 'Pages',
        label: 'Go to Credit Wallet & Ledger',
        hint: `${getMemberBalance(state, state.activeMemberId)} cr`,
        icon: <Coins size={15} />,
        run: () => onNavigate('wallet'),
      },
      {
        id: 'nav-sessions',
        group: 'Pages',
        label: 'Go to My Sessions',
        hint: 'Calendar & bookings',
        icon: <CalendarCheck2 size={15} />,
        run: () => onNavigate('sessions'),
      },
      {
        id: 'nav-mentor',
        group: 'Pages',
        label: 'Go to Mentor Desk',
        hint: 'Create & complete',
        icon: <Presentation size={15} />,
        run: () => onNavigate('mentor'),
      },
      {
        id: 'nav-mentors',
        group: 'Pages',
        label: 'Go to Top Mentors Leaderboard',
        hint: 'Rankings',
        icon: <Award size={15} />,
        run: () => onNavigate('leaderboard'),
      },
      {
        id: 'act-audit',
        group: 'Tools',
        label: 'Open Live Ledger & Rules Audit',
        hint: 'Verify balances',
        icon: <ShieldCheck size={15} />,
        run: () => onOpenAudit(),
      },
    ];

    const memberItems: PaletteCommand[] = state.members.map((m) => ({
      id: `mem-${m.id}`,
      group: 'Switch Member',
      label: `Switch to ${m.name}`,
      hint: `${getMemberBalance(state, m.id)} cr · ${m.major}`,
      icon: <UserCheck size={15} />,
      run: () => onSwitchMember(m.id),
    }));

    const themeItems: PaletteCommand[] = THEME_LABELS.map((t) => ({
      id: `thm-${t.id}`,
      group: 'Color Theme',
      label: `Theme: ${t.label}`,
      hint: currentTheme === t.id ? 'Active' : 'Apply',
      icon: <Palette size={15} />,
      run: () => onChangeTheme(t.id),
    }));

    const offerItems: PaletteCommand[] = state.offers.map((offer) => ({
      id: `off-${offer.id}`,
      group: 'Skill Offers',
      label: offer.title,
      hint: `${offer.category} · ${offer.creditCost} cr`,
      icon: <Store size={15} />,
      run: () => {
        onNavigate('marketplace');
        onInspectOffer(offer);
      },
    }));

    return [...navItems, ...memberItems, ...themeItems, ...offerItems];
  }, [
    state,
    currentTheme,
    onNavigate,
    onSwitchMember,
    onInspectOffer,
    onChangeTheme,
    onOpenAudit,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 14);
    return commands
      .filter(
        (c) =>
          c.label.toLowerCase().includes(q) ||
          c.group.toLowerCase().includes(q) ||
          c.hint.toLowerCase().includes(q)
      )
      .slice(0, 14);
  }, [commands, query]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={onClose}
    >
      <div
        className="modal cmd-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cmd-input-row">
          <Search size={17} color="var(--text-muted)" />
          <input
            type="text"
            className="cmd-input"
            autoFocus
            placeholder="Jump to page, switch member, search skills, or change theme..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="button"
            className="icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={onClose}
            aria-label="Close command palette"
          >
            <X size={15} />
          </button>
        </div>

        <div className="cmd-list">
          {filtered.length === 0 ? (
            <div
              style={{
                padding: 28,
                textAlign: 'center',
                color: 'var(--text-muted)',
                fontSize: '0.88rem',
              }}
            >
              No matching commands or skills.
            </div>
          ) : (
            filtered.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                className="cmd-item"
                onClick={() => {
                  cmd.run();
                  onClose();
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  {cmd.icon}
                  <span>
                    <strong style={{ fontWeight: 600 }}>{cmd.label}</strong>
                    <span
                      style={{
                        marginLeft: 8,
                        fontSize: '0.74rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {cmd.group}
                    </span>
                  </span>
                </span>
                <span
                  style={{
                    fontSize: '0.76rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  {cmd.hint}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
