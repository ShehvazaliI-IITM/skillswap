import { Award, Star } from 'lucide-react';
import { getMentorLeaderboard } from '../engine/skillswapEngine';
import type { AppState } from '../types';

interface LeaderboardViewProps {
  state: AppState;
}

export function LeaderboardView({ state }: LeaderboardViewProps) {
  const rows = getMentorLeaderboard(state);

  return (
    <section aria-label="Top Mentors Leaderboard">
      <div className="card">
        <div className="section-header">
          <div>
            <h2 className="section-title">Top Mentors Leaderboard</h2>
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
                        <div style={{ fontWeight: 700 }}>{row.member.name}</div>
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
                        <span className="rating-muted">({row.ratingCount})</span>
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
    </section>
  );
}
