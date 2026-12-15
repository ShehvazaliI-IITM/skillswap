import { Bookmark, Clock, Star, Users, X } from 'lucide-react';
import {
  getMemberById,
  getOfferReviews,
  getOfferStats,
} from '../engine/skillswapEngine';
import type { AppState, SkillOffer } from '../types';
import { formatDateTime } from '../utils/formatters';

interface OfferDetailModalProps {
  state: AppState;
  offer: SkillOffer;
  now: number;
  isBookmarked: boolean;
  onToggleBookmark: (offerId: string) => void;
  onToggleWaitlist: (offerId: string) => void;
  onBookNow: (offer: SkillOffer) => void;
  onAttemptSelfBooking: (offer: SkillOffer) => void;
  onClose: () => void;
}

export function OfferDetailModal({
  state,
  offer,
  now,
  isBookmarked,
  onToggleBookmark,
  onToggleWaitlist,
  onBookNow,
  onAttemptSelfBooking,
  onClose,
}: OfferDetailModalProps) {
  const mentor = getMemberById(state, offer.mentorId);
  const stats = getOfferStats(state, offer.id, now);
  const reviews = getOfferReviews(state, offer.id);
  const isOwnOffer = offer.mentorId === state.activeMemberId;

  const mentorCompleted = state.bookings.filter(
    (b) => b.mentorId === offer.mentorId && b.status === 'Completed'
  ).length;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="offer-detail-title"
    >
      <div className="modal">
        <div className="modal-header">
          <div>
            <div className="badges-row" style={{ marginBottom: 6 }}>
              <span className="badge badge-primary">{offer.category}</span>
              <span className="badge badge-neutral">{offer.level}</span>
              <span className="badge badge-neutral">
                <Clock size={12} /> {offer.durationMinutes} min
              </span>
            </div>
            <h2 id="offer-detail-title" className="section-title">
              {offer.title}
            </h2>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onToggleBookmark(offer.id)}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Save offer'}
              title={isBookmarked ? 'Saved' : 'Save offer'}
            >
              <Bookmark
                size={16}
                fill={isBookmarked ? 'var(--gold)' : 'none'}
                color={isBookmarked ? 'var(--gold)' : 'currentColor'}
              />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)' }}>
          {offer.description}
        </p>

        {/* Mentor Card */}
        <div
          style={{
            padding: 14,
            borderRadius: 'var(--radius-md)',
            background: 'var(--surface-alt)',
            border: '1px solid var(--border)',
            marginBottom: 16,
          }}
        >
          <div className="mentor-chip" style={{ marginBottom: 6 }}>
            <span
              className="member-avatar"
              style={{
                backgroundColor: mentor?.avatarColor ?? '#0d9488',
                width: 34,
                height: 34,
                fontSize: '0.82rem',
              }}
            >
              {mentor?.avatarInitials ?? 'M'}
            </span>
            <div>
              <div style={{ fontWeight: 700 }}>{mentor?.name}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {mentor?.major} · {mentorCompleted} completed session
                {mentorCompleted === 1 ? '' : 's'}
              </div>
            </div>
          </div>
          {mentor?.bio && (
            <p
              style={{
                margin: 0,
                fontSize: '0.84rem',
                color: 'var(--text-secondary)',
              }}
            >
              {mentor.bio}
            </p>
          )}
        </div>

        {/* Offer Summary Stats */}
        <div
          style={{
            display: 'flex',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 16,
            fontSize: '0.86rem',
          }}
        >
          <span className="badge badge-warning tabular">
            {offer.creditCost} credit{offer.creditCost === 1 ? '' : 's'}
          </span>
          <span
            className={`badge ${
              stats.isFullyBooked ? 'badge-danger' : 'badge-success'
            }`}
          >
            <Users size={13} />
            {stats.isFullyBooked
              ? 'Fully Booked'
              : `${stats.openSlotsCount} open slot(s)`}
          </span>
          {stats.averageRating !== null ? (
            <span className="rating-chip tabular">
              <Star size={14} fill="currentColor" />
              {stats.averageRating.toFixed(1)} ({stats.ratingCount} review
              {stats.ratingCount === 1 ? '' : 's'})
            </span>
          ) : (
            <span className="rating-muted">No student reviews yet</span>
          )}
        </div>

        {/* Reviews */}
        <div style={{ marginBottom: 18 }}>
          <h3 style={{ fontSize: '0.94rem', marginBottom: 8 }}>
            Learner Reviews ({reviews.length})
          </h3>
          {reviews.length === 0 ? (
            <div
              style={{
                padding: 12,
                borderRadius: 'var(--radius-sm)',
                background: 'var(--surface-alt)',
                fontSize: '0.84rem',
                color: 'var(--text-muted)',
              }}
            >
              Be the first learner to complete and review this skill session.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {reviews.map((rev) => {
                const reviewer = getMemberById(state, rev.learnerId);
                return (
                  <div
                    key={rev.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--surface-alt)',
                      border: '1px solid var(--border)',
                      fontSize: '0.84rem',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 4,
                      }}
                    >
                      <strong>{reviewer?.name ?? 'Student'}</strong>
                      <span className="rating-chip tabular">
                        <Star size={13} fill="currentColor" /> {rev.rating}/5
                      </span>
                    </div>
                    {rev.reviewNote && (
                      <div style={{ color: 'var(--text-secondary)' }}>
                        &ldquo;{rev.reviewNote}&rdquo;
                      </div>
                    )}
                    {rev.ratedAt && (
                      <div
                        style={{
                          fontSize: '0.74rem',
                          color: 'var(--text-muted)',
                          marginTop: 4,
                        }}
                      >
                        {formatDateTime(rev.ratedAt)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            Close
          </button>
          {stats.isFullyBooked ? (
            <>
              <button type="button" className="btn btn-secondary" disabled>
                Fully Booked
              </button>
              {!isOwnOffer && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onToggleWaitlist(offer.id)}
                >
                  {(state.waitlists[offer.id] ?? []).includes(
                    state.activeMemberId
                  )
                    ? 'On Waitlist ✓'
                    : `Join Waitlist (${(state.waitlists[offer.id] ?? []).length})`}
                </button>
              )}
            </>
          ) : isOwnOffer ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                onClose();
                onAttemptSelfBooking(offer);
              }}
            >
              Your Offer
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onClose();
                onBookNow(offer);
              }}
            >
              Choose Slot &amp; Book
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
