import { useMemo, useState } from 'react';
import { CalendarDays, DoorOpen, List, Star } from 'lucide-react';
import {
  getMemberById,
  previewCancellationRefund,
} from '../engine/skillswapEngine';
import type { AppState, BookingStatus } from '../types';
import { formatRelativeTime, formatTimeRange } from '../utils/formatters';

interface MySessionsViewProps {
  state: AppState;
  now: number;
  onCancelBooking: (bookingId: string) => void;
  onRateBooking: (bookingId: string, rating: number, reviewNote?: string) => boolean;
  onOpenRoom: (bookingId: string) => void;
}

export function MySessionsView({
  state,
  now,
  onCancelBooking,
  onRateBooking,
  onOpenRoom,
}: MySessionsViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [draftRatings, setDraftRatings] = useState<Record<string, number>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  const myBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.learnerId === state.activeMemberId)
      .sort((a, b) => b.startTime - a.startTime);
  }, [state.bookings, state.activeMemberId]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'All') return myBookings;
    return myBookings.filter((b) => b.status === statusFilter);
  }, [myBookings, statusFilter]);

  const upcomingBooked = useMemo(() => {
    return state.bookings
      .filter(
        (b) =>
          b.status === 'Booked' &&
          (b.learnerId === state.activeMemberId ||
            b.mentorId === state.activeMemberId)
      )
      .sort((a, b) => a.startTime - b.startTime);
  }, [state.bookings, state.activeMemberId]);

  const groupedByDay = useMemo(() => {
    const groups = new Map<string, typeof upcomingBooked>();
    for (const b of upcomingBooked) {
      const dayKey = new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }).format(new Date(b.startTime));
      const existing = groups.get(dayKey) ?? [];
      existing.push(b);
      groups.set(dayKey, existing);
    }
    return Array.from(groups.entries());
  }, [upcomingBooked]);

  return (
    <section aria-label="My Sessions">
      <div className="card">
        <div className="section-header">
          <div>
            <h2 className="section-title">My Learning Sessions</h2>
            <p className="section-subtitle">
              Track bookings, cancel with the 2-hour refund rule, and rate
              completed sessions
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className={`btn btn-sm ${
                  viewMode === 'list' ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => setViewMode('list')}
              >
                <List size={15} />
                List
              </button>
              <button
                type="button"
                className={`btn btn-sm ${
                  viewMode === 'calendar' ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => setViewMode('calendar')}
              >
                <CalendarDays size={15} />
                Calendar ({upcomingBooked.length})
              </button>
            </div>

            {viewMode === 'list' && (
              <select
                aria-label="Filter sessions by status"
                className="select"
                style={{ width: 'auto' }}
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'All' | BookingStatus)
                }
              >
                <option value="All">All ({myBookings.length})</option>
                <option value="Booked">
                  Booked ({myBookings.filter((b) => b.status === 'Booked').length})
                </option>
                <option value="Completed">
                  Completed (
                  {myBookings.filter((b) => b.status === 'Completed').length})
                </option>
                <option value="Cancelled">
                  Cancelled (
                  {myBookings.filter((b) => b.status === 'Cancelled').length})
                </option>
              </select>
            )}
          </div>
        </div>

        {viewMode === 'calendar' ? (
          groupedByDay.length === 0 ? (
            <div className="empty-state">
              <CalendarDays size={28} style={{ marginBottom: 8 }} />
              <h3>No upcoming booked sessions</h3>
              <p>Book a skill from the Marketplace to populate your schedule.</p>
            </div>
          ) : (
            <div className="calendar-grid">
              {groupedByDay.map(([dayLabel, items]) => (
                <div key={dayLabel} className="calendar-day">
                  <div className="calendar-day-title">{dayLabel}</div>
                  {items.map((b) => {
                    const isMentoring = b.mentorId === state.activeMemberId;
                    const peer = getMemberById(
                      state,
                      isMentoring ? b.learnerId : b.mentorId
                    );
                    return (
                      <div
                        key={b.id}
                        className="calendar-event"
                        style={{
                          borderLeftColor: isMentoring
                            ? 'var(--gold)'
                            : 'var(--primary)',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 6,
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            marginBottom: 3,
                            color: isMentoring
                              ? 'var(--gold-text)'
                              : 'var(--primary-text)',
                          }}
                        >
                          <span>{isMentoring ? 'MENTORING' : 'LEARNING'}</span>
                          <span className="mono">{b.id}</span>
                        </div>
                        <div style={{ fontWeight: 700 }}>{b.skillTitle}</div>
                        <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>
                          {new Intl.DateTimeFormat(undefined, {
                            hour: 'numeric',
                            minute: '2-digit',
                          }).format(new Date(b.startTime))}{' '}
                          · {b.durationMinutes}m · {peer?.name}
                        </div>
                        <div
                          style={{
                            marginTop: 6,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                            {formatRelativeTime(b.startTime, now)}
                          </span>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                            onClick={() => onOpenRoom(b.id)}
                          >
                            Room
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )
        ) : filteredBookings.length === 0 ? (
          <div className="empty-state">
            <h3>No sessions in this view</h3>
            <p>
              Browse the Marketplace to book a session using your time credits.
            </p>
          </div>
        ) : (
          <div className="sessions-list">
            {filteredBookings.map((booking) => {
              const mentor = getMemberById(state, booking.mentorId);
              const refundInfo = previewCancellationRefund(booking, now);
              const isConfirming = confirmCancelId === booking.id;
              const selectedRating = draftRatings[booking.id] ?? 0;
              const noteValue = draftNotes[booking.id] ?? '';

              return (
                <article key={booking.id} className="card session-card">
                  <div className="session-main">
                    <div className="badges-row">
                      <span className="badge badge-neutral tabular">
                        {booking.id}
                      </span>
                      <span className="badge badge-primary">
                        {booking.category}
                      </span>
                      <span
                        className={`badge ${
                          booking.status === 'Booked'
                            ? 'badge-primary'
                            : booking.status === 'Completed'
                            ? 'badge-success'
                            : 'badge-danger'
                        }`}
                      >
                        {booking.status}
                      </span>
                    </div>

                    <h3 style={{ marginTop: 8, fontSize: '1.05rem' }}>
                      {booking.skillTitle}
                    </h3>
                    <div
                      style={{
                        fontSize: '0.86rem',
                        color: 'var(--text-secondary)',
                        marginTop: 4,
                      }}
                    >
                      Mentor: <strong>{mentor?.name ?? 'Mentor'}</strong> ·{' '}
                      {booking.durationMinutes} min ·{' '}
                      <strong className="tabular">
                        {booking.creditCost} credit
                        {booking.creditCost === 1 ? '' : 's'}
                      </strong>
                    </div>
                    <div
                      style={{
                        fontSize: '0.86rem',
                        color: 'var(--text-muted)',
                        marginTop: 3,
                      }}
                    >
                      {formatTimeRange(booking.startTime, booking.endTime)} (
                      {formatRelativeTime(booking.startTime, now)})
                    </div>

                    {booking.status === 'Cancelled' && (
                      <div
                        style={{
                          marginTop: 8,
                          fontSize: '0.82rem',
                          color: 'var(--warning-text)',
                          fontWeight: 600,
                        }}
                      >
                        Cancelled · Refunded {booking.refundAmount ?? 0}{' '}
                        credit(s)
                      </div>
                    )}

                    {isConfirming && booking.status === 'Booked' && (
                      <div className="cancel-confirm-box">
                        <div style={{ fontWeight: 700, marginBottom: 4 }}>
                          Confirm Cancellation ({booking.id})
                        </div>
                        <p style={{ margin: '0 0 10px' }}>
                          {refundInfo.isFullRefund
                            ? `Session starts in more than 2 hours: you will receive a 100% refund of ${refundInfo.refundAmount} credit(s).`
                            : `Session starts in less than 2 hours: 50% rounded-down refund of ${refundInfo.refundAmount} credit(s) applies.`}
                        </p>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => {
                              onCancelBooking(booking.id);
                              setConfirmCancelId(null);
                            }}
                          >
                            Confirm Cancel &amp; Refund {refundInfo.refundAmount}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setConfirmCancelId(null)}
                          >
                            Keep Booking
                          </button>
                        </div>
                      </div>
                    )}

                    {booking.status === 'Completed' && (
                      <div className="rating-box">
                        {typeof booking.rating === 'number' ? (
                          <div>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                fontWeight: 700,
                                fontSize: '0.86rem',
                              }}
                            >
                              <span>Your Rating:</span>
                              <span
                                className="rating-chip"
                                aria-label={`Rated ${booking.rating} out of 5`}
                              >
                                {Array.from({ length: 5 }, (_, i) => (
                                  <Star
                                    key={i}
                                    size={15}
                                    fill={
                                      i < booking.rating!
                                        ? 'currentColor'
                                        : 'none'
                                    }
                                  />
                                ))}
                                <span style={{ marginLeft: 4 }}>
                                  {booking.rating}/5
                                </span>
                              </span>
                            </div>
                            {booking.reviewNote && (
                              <div
                                style={{
                                  fontSize: '0.83rem',
                                  color: 'var(--text-secondary)',
                                  marginTop: 4,
                                }}
                              >
                                &ldquo;{booking.reviewNote}&rdquo;
                              </div>
                            )}
                          </div>
                        ) : (
                          <div>
                            <div
                              style={{
                                fontWeight: 700,
                                fontSize: '0.86rem',
                                marginBottom: 6,
                              }}
                            >
                              Rate this completed session (1–5 stars, once only)
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 10,
                                flexWrap: 'wrap',
                              }}
                            >
                              <div className="stars-row" role="group" aria-label="Star rating">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <button
                                    key={star}
                                    type="button"
                                    className={`star-btn ${
                                      star <= selectedRating ? 'filled' : ''
                                    }`}
                                    aria-label={`Rate ${star} star${
                                      star > 1 ? 's' : ''
                                    }`}
                                    onClick={() =>
                                      setDraftRatings((prev) => ({
                                        ...prev,
                                        [booking.id]: star,
                                      }))
                                    }
                                  >
                                    <Star
                                      size={20}
                                      fill={
                                        star <= selectedRating
                                          ? 'currentColor'
                                          : 'none'
                                      }
                                    />
                                  </button>
                                ))}
                              </div>
                              <input
                                type="text"
                                className="input"
                                style={{ flex: '1 1 180px', padding: '6px 10px' }}
                                placeholder="Optional quick feedback..."
                                value={noteValue}
                                onChange={(e) =>
                                  setDraftNotes((prev) => ({
                                    ...prev,
                                    [booking.id]: e.target.value,
                                  }))
                                }
                              />
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => {
                                  const ok = onRateBooking(
                                    booking.id,
                                    selectedRating,
                                    noteValue
                                  );
                                  if (ok) {
                                    setDraftRatings((prev) => {
                                      const copy = { ...prev };
                                      delete copy[booking.id];
                                      return copy;
                                    });
                                    setDraftNotes((prev) => {
                                      const copy = { ...prev };
                                      delete copy[booking.id];
                                      return copy;
                                    });
                                  }
                                }}
                              >
                                Submit Rating
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="session-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onOpenRoom(booking.id)}
                    >
                      <DoorOpen size={14} />
                      Open Room
                    </button>

                    {booking.status === 'Booked' && !isConfirming && (
                      <>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => setConfirmCancelId(booking.id)}
                        >
                          Cancel Session
                        </button>
                        <span
                          style={{
                            fontSize: '0.76rem',
                            color: 'var(--text-muted)',
                            textAlign: 'right',
                          }}
                        >
                          {refundInfo.isFullRefund
                            ? `Full refund (${refundInfo.refundAmount} cr)`
                            : `50% refund (${refundInfo.refundAmount} cr)`}
                        </span>
                      </>
                    )}

                    {booking.status === 'Completed' && (
                      <span
                        style={{
                          fontSize: '0.78rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        Completed · Cannot cancel
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
