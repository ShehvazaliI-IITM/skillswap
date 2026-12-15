import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { APP_CONFIG } from '../config';
import {
  getActiveBookingsCount,
  getMemberAchievements,
  getMemberBalance,
  getMemberById,
  getMentorEscrowCredits,
  getOfferStats,
  getRecommendedOffers,
  getSkillTracksProgress,
  previewCancellationRefund,
  runSystemInvariants,
} from '../engine/skillswapEngine';
import type { AppState, SkillOffer } from '../types';
import { formatRelativeTime } from '../utils/formatters';
import type { PageRoute } from './LandingView';

interface AssistantAction {
  label: string;
  onClick: () => void;
}

interface ChatEntry {
  id: string;
  role: 'bot' | 'user';
  text: string;
  actions?: AssistantAction[];
}

interface SkillSwapAssistantProps {
  state: AppState;
  now: number;
  onNavigate: (route: PageRoute) => void;
  onSelectOfferToBook: (offer: SkillOffer) => void;
  onOpenAudit: () => void;
}

const QUICK_PROMPTS = [
  'Summarize my account',
  'Best offers for me',
  'Refund & booking rules',
  'Mentor & escrow summary',
  'Check system health',
];

export function SkillSwapAssistant({
  state,
  now,
  onNavigate,
  onSelectOfferToBook,
  onOpenAudit,
}: SkillSwapAssistantProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [entries, setEntries] = useState<ChatEntry[]>(() => [
    {
      id: 'init-1',
      role: 'bot',
      text: `Hi! I'm SkillSwap Copilot.\nI can summarize your live credits & bookings, calculate exact 2-hour refunds, recommend affordable skills, or run a system audit.`,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries, open]);

  const buildReply = (rawQuery: string): Omit<ChatEntry, 'id' | 'role'> => {
    const q = rawQuery.trim().toLowerCase();
    const member =
      getMemberById(state, state.activeMemberId) ?? state.members[0];
    const balance = getMemberBalance(state, member.id);
    const escrow = getMentorEscrowCredits(state, member.id);
    const activeCount = getActiveBookingsCount(state, member.id);
    const myBooked = state.bookings.filter(
      (b) => b.learnerId === member.id && b.status === 'Booked'
    );
    const myCompleted = state.bookings.filter(
      (b) => b.learnerId === member.id && b.status === 'Completed'
    );
    const unrated = myCompleted.filter((b) => typeof b.rating !== 'number');

    // 1. Account / Summary
    if (
      q.includes('summary') ||
      q.includes('summarize') ||
      q.includes('account') ||
      q.includes('status') ||
      q.includes('my ')
    ) {
      const achievements = getMemberAchievements(state, member.id);
      const unlocked = achievements.filter((a) => a.unlocked).length;
      const tracks = getSkillTracksProgress(state, member.id);
      const topTrack = [...tracks].sort((a, b) => b.percent - a.percent)[0];

      const lines = [
        `📊 Account Summary for ${member.name}:`,
        `• Balance: ${balance} CR (${escrow} CR in Mentor Escrow)`,
        `• Active Bookings: ${activeCount}/${APP_CONFIG.maxActiveBookings}`,
        `• Completed Learned: ${myCompleted.length} (${unrated.length} awaiting your rating)`,
        `• Achievements: ${unlocked}/${achievements.length} unlocked`,
      ];

      if (myBooked.length > 0) {
        const nextSession = [...myBooked].sort(
          (a, b) => a.startTime - b.startTime
        )[0];
        lines.push(
          `• Next Session: "${nextSession.skillTitle}" (${nextSession.id}, ${formatRelativeTime(
            nextSession.startTime,
            now
          )})`
        );
      }

      if (topTrack) {
        lines.push(
          `• Leading Track: ${topTrack.track.title} (${topTrack.percent}%)`
        );
      }

      const actions: AssistantAction[] = [
        { label: 'Open Wallet', onClick: () => onNavigate('wallet') },
        { label: 'My Sessions', onClick: () => onNavigate('sessions') },
      ];
      if (unrated.length > 0) {
        actions.push({
          label: `Rate ${unrated[0].id}`,
          onClick: () => onNavigate('sessions'),
        });
      }

      return { text: lines.join('\n'), actions };
    }

    // 2. Refund & Rules (checked before Offer Recommendations so "booking rules" matches here)
    if (
      q.includes('refund') ||
      q.includes('rule') ||
      q.includes('cancel') ||
      q.includes('2-hour') ||
      q.includes('limit')
    ) {
      const lines = [
        `⚖️ SkillSwap Exchange Rules:`,
        `• Starting Balance: 10 CR (every wallet reconciles to 10 + ledger sum).`,
        `• Max Active Bookings: 3 per learner at any time.`,
        `• 5 Booking Blocks: low credits, taken/past slot, 3-booking cap, time overlap, self-booking.`,
        `• 2-Hour Refund Rule: Cancel ≥ 2h before start = 100% refund; < 2h = floor(50%) refund + slot reopens.`,
      ];

      if (myBooked.length > 0) {
        lines.push(`\nLive Refund Preview on Your Bookings:`);
        myBooked.forEach((b) => {
          const info = previewCancellationRefund(b, now);
          lines.push(
            `• ${b.id} (${b.skillTitle}): ${
              info.isFullRefund ? '100%' : '50%'
            } → ${info.refundAmount} CR refund if cancelled now`
          );
        });
      } else {
        lines.push(`\n(No active bookings right now — book a session to preview live refunds!)`);
      }

      return {
        text: lines.join('\n'),
        actions: [
          { label: 'Manage Sessions', onClick: () => onNavigate('sessions') },
        ],
      };
    }

    // 3. Offer Recommendations
    if (
      q.includes('offer') ||
      q.includes('recommend') ||
      q.includes('learn') ||
      q.includes('book') ||
      q.includes('find')
    ) {
      const recs = getRecommendedOffers(state, member.id, now, 3);
      const affordable = state.offers
        .filter((o) => {
          if (o.mentorId === member.id) return false;
          if (o.creditCost > balance) return false;
          return !getOfferStats(state, o.id, now).isFullyBooked;
        })
        .sort((a, b) => {
          const rA = getOfferStats(state, a.id, now).averageRating ?? 0;
          const rB = getOfferStats(state, b.id, now).averageRating ?? 0;
          return rB - rA || a.creditCost - b.creditCost;
        })
        .slice(0, 3);

      const picks = recs.length > 0 ? recs : affordable;

      if (picks.length === 0) {
        return {
          text: `You currently have ${balance} CR and ${activeCount}/${APP_CONFIG.maxActiveBookings} active bookings. Try earning credits on Mentor Desk or posting on the Request Board!`,
          actions: [
            { label: 'Mentor Desk', onClick: () => onNavigate('mentor') },
            { label: 'Request Board', onClick: () => onNavigate('requests') },
          ],
        };
      }

      const lines = [
        `🎯 Top ${picks.length} Open Offers for ${member.name} (Balance: ${balance} CR):`,
        ...picks.map((o) => {
          const stats = getOfferStats(state, o.id, now);
          const mentor = getMemberById(state, o.mentorId);
          return `• ${o.title} — ${o.creditCost} CR · ${stats.openSlotsCount} slot(s) · Mentor: ${mentor?.name}`;
        }),
      ];

      return {
        text: lines.join('\n'),
        actions: [
          ...picks.map((o) => ({
            label: `Book ${o.id}`,
            onClick: () => onSelectOfferToBook(o),
          })),
          { label: 'All Offers', onClick: () => onNavigate('marketplace') },
        ],
      };
    }

    // 4. Mentor & Escrow
    if (q.includes('mentor') || q.includes('escrow') || q.includes('earn') || q.includes('complete')) {
      const mentorBookings = state.bookings.filter(
        (b) => b.mentorId === member.id && b.status === 'Booked'
      );
      const readyNow = mentorBookings.filter((b) => now >= b.startTime);
      const openReqs = state.skillRequests.filter(
        (r) => r.status === 'Open' && r.requesterId !== member.id
      );

      const lines = [
        `🎓 Mentor & Escrow Summary for ${member.name}:`,
        `• Pending Escrow: ${escrow} CR across ${mentorBookings.length} active booking(s).`,
        `• Ready to Mark Completed Now: ${readyNow.length} session(s) (unlocks +${readyNow.reduce(
          (s, b) => s + b.creditCost,
          0
        )} CR).`,
        `• Open Skill Requests You Can Fulfill: ${openReqs.length}`,
      ];

      return {
        text: lines.join('\n'),
        actions: [
          { label: 'Open Mentor Desk', onClick: () => onNavigate('mentor') },
          { label: 'Skill Requests', onClick: () => onNavigate('requests') },
        ],
      };
    }

    // 5. System Health / Invariants / Roll
    if (
      q.includes('health') ||
      q.includes('audit') ||
      q.includes('invariant') ||
      q.includes('check') ||
      q.includes('roll')
    ) {
      const invs = runSystemInvariants(state);
      const passCount = invs.filter((i) => i.passed).length;
      const lines = [
        `🛡️ Live System Audit (${passCount}/${invs.length} Invariants Passing):`,
        ...invs.map(
          (i) => `${i.passed ? '✓' : '✗'} ${i.label} (${i.detail})`
        ),
        `• Platform Author: ${APP_CONFIG.studentName} · Roll No: ${APP_CONFIG.rollNumber}`,
      ];
      return {
        text: lines.join('\n'),
        actions: [{ label: 'Open Audit Modal', onClick: onOpenAudit }],
      };
    }

    // Default helpful fallback
    return {
      text: `I can help you with:\n• "Summarize my account" — balance, escrow, bookings & tracks\n• "Best offers for me" — affordable open sessions\n• "Refund & booking rules" — live 2h refund preview\n• "Mentor & escrow summary" — sessions ready to complete\n• "Check system health" — live ledger & invariant audit`,
      actions: [
        { label: 'Marketplace', onClick: () => onNavigate('marketplace') },
        { label: 'Top Mentors & Tracks', onClick: () => onNavigate('leaderboard') },
      ],
    };
  };

  const askPrompt = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const userMsg: ChatEntry = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };
    const reply = buildReply(clean);
    const botMsg: ChatEntry = {
      id: `b-${Date.now() + 1}`,
      role: 'bot',
      ...reply,
    };
    setEntries((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  };

  return (
    <>
      <button
        type="button"
        className="copilot-fab"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Close SkillSwap Copilot' : 'Open SkillSwap Copilot'}
      >
        {open ? <X size={17} /> : <Bot size={17} />}
        <span>{open ? 'Close Copilot' : 'SkillSwap AI'}</span>
      </button>

      {open && (
        <aside className="copilot-panel" aria-label="SkillSwap AI Copilot">
          <div className="copilot-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={17} color="var(--primary-text)" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                  SkillSwap Copilot
                </div>
                <div
                  className="mono"
                  style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}
                >
                  LIVE STATE AWARE · ROLL {APP_CONFIG.rollNumber}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 28, height: 28 }}
              onClick={() => setOpen(false)}
              aria-label="Close Copilot"
            >
              <X size={15} />
            </button>
          </div>

          <div className="copilot-messages" ref={scrollRef}>
            {entries.map((entry) => (
              <div key={entry.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div className={`copilot-bubble ${entry.role}`}>
                  {entry.text}
                </div>
                {entry.actions && entry.actions.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {entry.actions.map((act) => (
                      <button
                        key={act.label}
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '4px 10px', fontSize: '0.74rem' }}
                        onClick={act.onClick}
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="copilot-chips">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                className="copilot-chip"
                onClick={() => askPrompt(qp)}
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            className="copilot-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              askPrompt(input);
            }}
          >
            <input
              type="text"
              className="input"
              placeholder="Ask to summarize, find offers, check refunds..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              <Send size={14} />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
