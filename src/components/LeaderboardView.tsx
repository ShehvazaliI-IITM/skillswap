import { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Compass,
  Lock,
  Printer,
  ShieldCheck,
  Star,
  Trophy,
} from 'lucide-react';
import { APP_CONFIG } from '../config';
import {
  getMemberAchievements,
  getMemberById,
  getMentorLeaderboard,
  getOfferStats,
  getSkillTracksProgress,
} from '../engine/skillswapEngine';
import type { AppState, SkillOffer } from '../types';

interface LeaderboardViewProps {
  state: AppState;
  now: number;
  onSelectOfferToBook: (offer: SkillOffer) => void;
}

export function LeaderboardView({
  state,
  now,
  onSelectOfferToBook,
}: LeaderboardViewProps) {
  const [subTab, setSubTab] = useState<'mentors' | 'tracks' | 'badges'>('mentors');

  const rows = getMentorLeaderboard(state);
  const topThree = rows.slice(0, 3);
  const tracks = getSkillTracksProgress(state, state.activeMemberId);
  const achievements = getMemberAchievements(state, state.activeMemberId);
  const activeMember =
    getMemberById(state, state.activeMemberId) ?? state.members[0];

  const myRow = rows.find((r) => r.member.id === activeMember.id);
  const taughtMinutes = state.bookings
    .filter((b) => b.mentorId === activeMember.id && b.status === 'Completed')
    .reduce((sum, b) => sum + b.durationMinutes, 0);

  return (
    <section aria-label="Mentors, Tracks & Honors" className="page-transition">
      <div className="cat-pills" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={`cat-pill ${subTab === 'mentors' ? 'active' : ''}`}
          onClick={() => setSubTab('mentors')}
        >
          <Trophy size={13} style={{ verticalAlign: -2, marginRight: 5 }} />
          Top Mentors
        </button>
        <button
          type="button"
          className={`cat-pill ${subTab === 'tracks' ? 'active' : ''}`}
          onClick={() => setSubTab('tracks')}
        >
          <Compass size={13} style={{ verticalAlign: -2, marginRight: 5 }} />
          Skill Tracks ({tracks.length})
        </button>
        <button
          type="button"
          className={`cat-pill ${subTab === 'badges' ? 'active' : ''}`}
          onClick={() => setSubTab('badges')}
        >
          <Award size={13} style={{ verticalAlign: -2, marginRight: 5 }} />
          Badges &amp; Certificate (
          {achievements.filter((a) => a.unlocked).length}/{achievements.length})
        </button>
      </div>

      {subTab === 'mentors' && (
        <>
          <div className="podium-grid">
            {topThree.map((row, idx) => (
              <div
                key={row.member.id}
                className={`podium-card ${idx === 0 ? 'rank-1' : ''}`}
              >
                <div style={{ marginBottom: 10 }}>
                  <span
                    className={`badge ${
                      idx === 0 ? 'badge-primary' : 'badge-neutral'
                    }`}
                  >
                    <Trophy size={13} /> Rank #{idx + 1}
                  </span>
                </div>

                <div
                  className="member-avatar"
                  style={{
                    backgroundColor: row.member.avatarColor,
                    width: 48,
                    height: 48,
                    fontSize: '1rem',
                    margin: '0 auto 10px',
                  }}
                >
                  {row.member.avatarInitials}
                </div>

                <div style={{ fontWeight: 800, fontSize: '1.04rem' }}>
                  {row.member.name}
                </div>
                <div
                  style={{
                    fontSize: '0.78rem',
                    color: 'var(--text-muted)',
                    marginBottom: 12,
                  }}
                >
                  {row.member.major}
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    gap: 14,
                    fontSize: '0.84rem',
                  }}
                >
                  <span>
                    <strong className="tabular">{row.completedSessions}</strong>{' '}
                    sessions
                  </span>
                  <span style={{ color: 'var(--success)', fontWeight: 700 }}>
                    +{row.creditsEarned} cr
                  </span>
                  {row.averageRating !== null && (
                    <span className="rating-chip tabular">
                      <Star size={13} fill="currentColor" />
                      {row.averageRating.toFixed(1)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="section-header">
              <div>
                <h2 className="section-title">All Peer Mentors</h2>
                <p className="section-subtitle">
                  Ranked by completed teaching sessions and learner ratings
                </p>
              </div>
              <span className="badge badge-primary">
                <Award size={14} /> Community Honors
              </span>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Mentor</th>
                    <th>Completed Sessions</th>
                    <th>Credits Earned</th>
                    <th>Avg Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => (
                    <tr key={row.member.id}>
                      <td className="tabular" style={{ fontWeight: 800 }}>
                        #{idx + 1}
                      </td>
                      <td>
                        <div className="mentor-chip">
                          <span
                            className="member-avatar"
                            style={{ backgroundColor: row.member.avatarColor }}
                          >
                            {row.member.avatarInitials}
                          </span>
                          <div>
                            <div style={{ fontWeight: 700 }}>
                              {row.member.name}
                            </div>
                            <div
                              style={{
                                fontSize: '0.76rem',
                                color: 'var(--text-muted)',
                                fontWeight: 400,
                              }}
                            >
                              {row.member.major}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="tabular" style={{ fontWeight: 700 }}>
                        {row.completedSessions}
                      </td>
                      <td
                        className="tabular"
                        style={{ fontWeight: 700, color: 'var(--success)' }}
                      >
                        +{row.creditsEarned}
                      </td>
                      <td>
                        {row.averageRating !== null ? (
                          <span className="rating-chip tabular">
                            <Star size={14} fill="currentColor" />
                            {row.averageRating.toFixed(1)}{' '}
                            <span className="rating-muted">
                              ({row.ratingCount})
                            </span>
                          </span>
                        ) : (
                          <span className="rating-muted">No ratings yet</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {subTab === 'tracks' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 16,
          }}
        >
          {tracks.map(({ track, steps, completedCount, percent }) => (
            <div key={track.id} className="card">
              <div className="section-header" style={{ marginBottom: 10 }}>
                <div>
                  <h3 className="section-title" style={{ fontSize: '1.04rem' }}>
                    {track.title}
                  </h3>
                  <p className="section-subtitle">{track.subtitle}</p>
                </div>
                <span className="badge badge-primary mono">{percent}%</span>
              </div>

              <div
                style={{
                  height: 7,
                  borderRadius: 999,
                  background: 'var(--surface-alt)',
                  overflow: 'hidden',
                  marginBottom: 14,
                }}
              >
                <div
                  style={{
                    width: `${percent}%`,
                    height: '100%',
                    background: 'var(--primary)',
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {steps.map(({ offer, status }, idx) => {
                  const stats = getOfferStats(state, offer.id, now);
                  const isOwn = offer.mentorId === state.activeMemberId;
                  return (
                    <div
                      key={offer.id}
                      className="slot-pill-item"
                      style={{ alignItems: 'center' }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                          {idx + 1}. {offer.title}
                        </div>
                        <div
                          className="mono"
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {offer.level} · {offer.creditCost} cr
                        </div>
                      </div>

                      {status === 'Completed' ? (
                        <span className="badge badge-success">Completed</span>
                      ) : status === 'Booked' ? (
                        <span className="badge badge-primary">Booked</span>
                      ) : isOwn ? (
                        <span className="badge badge-neutral">Your Offer</span>
                      ) : stats.isFullyBooked ? (
                        <span className="badge badge-danger">Full</span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => onSelectOfferToBook(offer)}
                        >
                          Book
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div
                className="mono"
                style={{
                  marginTop: 12,
                  fontSize: '0.74rem',
                  color: 'var(--text-muted)',
                }}
              >
                {completedCount}/{steps.length} milestones completed
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'badges' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 12,
            }}
          >
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className="card"
                style={{
                  borderColor: ach.unlocked ? 'var(--primary)' : 'var(--border)',
                  opacity: ach.unlocked ? 1 : 0.72,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}
                >
                  <span
                    className={`badge ${
                      ach.unlocked ? 'badge-success' : 'badge-neutral'
                    }`}
                  >
                    {ach.unlocked ? (
                      <>
                        <CheckCircle2 size={12} /> Unlocked
                      </>
                    ) : (
                      <>
                        <Lock size={12} /> Locked
                      </>
                    )}
                  </span>
                  <span
                    className="mono"
                    style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}
                  >
                    {ach.progressLabel}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>
                  {ach.title}
                </div>
                <p
                  style={{
                    margin: '4px 0 0',
                    fontSize: '0.82rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {ach.description}
                </p>
              </div>
            ))}
          </div>

          {/* Printable Peer Mentoring Certificate */}
          <div
            className="card"
            style={{
              border: '2px solid var(--primary)',
              background:
                'linear-gradient(135deg, var(--surface) 0%, var(--surface-alt) 100%)',
              padding: 26,
            }}
          >
            <div className="section-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={20} color="var(--primary)" />
                <span className="mono" style={{ fontWeight: 700, fontSize: '0.8rem' }}>
                  VERIFIED PEER MENTORING CERTIFICATE
                </span>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => window.print()}
              >
                <Printer size={14} />
                Print / Save PDF
              </button>
            </div>

            <div style={{ textAlign: 'center', padding: '14px 8px' }}>
              <div
                className="mono"
                style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}
              >
                {APP_CONFIG.appName.toUpperCase()} · BUILT BY{' '}
                {APP_CONFIG.studentName.toUpperCase()} · ROLL{' '}
                {APP_CONFIG.rollNumber}
              </div>
              <h2
                style={{
                  fontSize: '1.8rem',
                  fontWeight: 700,
                  margin: '10px 0 6px',
                }}
              >
                {activeMember.name}
              </h2>
              <div style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
                {activeMember.major}
              </div>

              <div
                style={{
                  display: 'inline-flex',
                  gap: 20,
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  padding: '12px 20px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                }}
              >
                <div>
                  <div className="metric-value">
                    {myRow?.completedSessions ?? 0}
                  </div>
                  <div className="metric-label">Sessions Taught</div>
                </div>
                <div>
                  <div className="metric-value">{taughtMinutes}m</div>
                  <div className="metric-label">Mentoring Time</div>
                </div>
                <div>
                  <div className="metric-value">
                    {myRow?.averageRating !== null && myRow?.averageRating !== undefined
                      ? `${myRow.averageRating.toFixed(1)}★`
                      : 'N/A'}
                  </div>
                  <div className="metric-label">Mentor Rating</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
