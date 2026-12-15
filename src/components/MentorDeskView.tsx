import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  DoorOpen,
  Plus,
  Trash2,
} from 'lucide-react';
import { APP_CONFIG } from '../config';
import {
  CATEGORIES,
  SESSION_DURATIONS,
  SKILL_LEVELS,
  getMemberById,
  getMentorEscrowCredits,
  getOfferStats,
} from '../engine/skillswapEngine';
import type {
  AppState,
  Category,
  SessionDuration,
  SkillLevel,
} from '../types';
import {
  formatRelativeTime,
  formatTimeRange,
  toLocalDateTimeInputValue,
} from '../utils/formatters';

interface MentorDeskViewProps {
  state: AppState;
  now: number;
  onCreateOffer: (input: {
    title: string;
    description: string;
    category: Category;
    level: SkillLevel;
    durationMinutes: SessionDuration;
    creditCost: number;
    slotStartTimes: number[];
  }) => boolean;
  onCompleteBooking: (bookingId: string) => void;
  onOpenRoom: (bookingId: string) => void;
}

export function MentorDeskView({
  state,
  now,
  onCreateOffer,
  onCompleteBooking,
  onOpenRoom,
}: MentorDeskViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category>('Programming');
  const [level, setLevel] = useState<SkillLevel>('Beginner');
  const [durationMinutes, setDurationMinutes] = useState<SessionDuration>(60);
  const [creditCost, setCreditCost] = useState<string>('3');
  const [slotInput, setSlotInput] = useState<string>(() =>
    toLocalDateTimeInputValue(now + 4 * 60 * 60 * 1000)
  );
  const [slotStarts, setSlotStarts] = useState<number[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const mentorBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.mentorId === state.activeMemberId)
      .sort((a, b) => a.startTime - b.startTime);
  }, [state.bookings, state.activeMemberId]);

  const myOffers = useMemo(() => {
    return state.offers.filter((o) => o.mentorId === state.activeMemberId);
  }, [state.offers, state.activeMemberId]);

  const escrowCredits = getMentorEscrowCredits(state, state.activeMemberId);

  const addSlotTimestamp = (ts: number) => {
    setFormError(null);
    if (!Number.isFinite(ts)) {
      setFormError('Please choose a valid date and time for the slot.');
      return;
    }
    if (ts <= Date.now()) {
      setFormError('Time slot must be in the future.');
      return;
    }
    if (slotStarts.includes(ts)) {
      setFormError('That exact time slot is already added.');
      return;
    }
    setSlotStarts((prev) => [...prev, ts].sort((a, b) => a - b));
  };

  const handleAddFromInput = () => {
    const parsed = new Date(slotInput).getTime();
    addSlotTimestamp(parsed);
  };

  const addQuickPreset = (offsetHours: number) => {
    const base = Math.ceil((Date.now() + offsetHours * 60 * 60 * 1000) / (15 * 60 * 1000)) * (15 * 60 * 1000);
    addSlotTimestamp(base);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedCost = Number(creditCost);
    if (!Number.isInteger(parsedCost)) {
      setFormError(
        `Credit cost must be a whole number between ${APP_CONFIG.minCreditCost} and ${APP_CONFIG.maxCreditCost}.`
      );
      return;
    }

    const ok = onCreateOffer({
      title,
      description,
      category,
      level,
      durationMinutes,
      creditCost: parsedCost,
      slotStartTimes: slotStarts,
    });

    if (ok) {
      setTitle('');
      setDescription('');
      setCreditCost('3');
      setSlotStarts([]);
    }
  };

  return (
    <section aria-label="Mentor Desk">
      <div className="mentor-grid">
        {/* Left: Create Offer Form */}
        <div className="card">
          <div className="section-header">
            <div>
              <h2 className="section-title">Create Skill Offer</h2>
              <p className="section-subtitle">
                Publish a new mentoring offer with 1–5 credits and open slots
              </p>
            </div>
          </div>

          {formError && (
            <div className="alert alert-error" role="alert">
              <div className="alert-body">{formError}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="field" style={{ marginBottom: 12 }}>
              <label htmlFor="offer-title">Skill Title</label>
              <input
                id="offer-title"
                type="text"
                className="input"
                placeholder="e.g. Intro to Python Debugging"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="field" style={{ marginBottom: 12 }}>
              <label htmlFor="offer-desc">What learners will practice</label>
              <textarea
                id="offer-desc"
                rows={2}
                className="textarea"
                placeholder="Short summary of session goals..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="form-grid-2" style={{ marginBottom: 12 }}>
              <div className="field">
                <label htmlFor="offer-category">Category</label>
                <select
                  id="offer-category"
                  className="select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Category)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="offer-level">Level</label>
                <select
                  id="offer-level"
                  className="select"
                  value={level}
                  onChange={(e) => setLevel(e.target.value as SkillLevel)}
                >
                  {SKILL_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid-2" style={{ marginBottom: 14 }}>
              <div className="field">
                <label htmlFor="offer-duration">Duration</label>
                <select
                  id="offer-duration"
                  className="select"
                  value={durationMinutes}
                  onChange={(e) =>
                    setDurationMinutes(Number(e.target.value) as SessionDuration)
                  }
                >
                  {SESSION_DURATIONS.map((d) => (
                    <option key={d} value={d}>
                      {d} minutes
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="offer-cost">Credit Cost (1–5)</label>
                <input
                  id="offer-cost"
                  type="number"
                  min={APP_CONFIG.minCreditCost}
                  max={APP_CONFIG.maxCreditCost}
                  step={1}
                  className="input"
                  value={creditCost}
                  onChange={(e) => setCreditCost(e.target.value)}
                />
              </div>
            </div>

            <div
              style={{
                padding: 12,
                borderRadius: 'var(--radius-md)',
                background: 'var(--surface-alt)',
                border: '1px solid var(--border)',
                marginBottom: 14,
              }}
            >
              <div className="field">
                <label htmlFor="offer-slot-picker">
                  Add Time Slots (next 7 days, min 1 required)
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="offer-slot-picker"
                    type="datetime-local"
                    className="input"
                    value={slotInput}
                    onChange={(e) => setSlotInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleAddFromInput}
                  >
                    <Plus size={16} />
                    Add
                  </button>
                </div>
              </div>

              <div className="preset-row">
                <span
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text-muted)',
                    alignSelf: 'center',
                  }}
                >
                  Quick add:
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => addQuickPreset(3)}
                >
                  +3 hrs
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => addQuickPreset(24)}
                >
                  +1 day
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => addQuickPreset(48)}
                >
                  +2 days
                </button>
              </div>

              {slotStarts.length > 0 && (
                <div className="slot-pills">
                  {slotStarts.map((ts) => (
                    <div key={ts} className="slot-pill-item">
                      <span>
                        {formatTimeRange(ts, ts + durationMinutes * 60_000)}
                      </span>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 28, height: 28 }}
                        aria-label="Remove time slot"
                        onClick={() =>
                          setSlotStarts((prev) => prev.filter((x) => x !== ts))
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
            >
              Publish Skill Offer
            </button>
          </form>
        </div>

        {/* Right: Incoming Bookings + Published Offers */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <div className="section-header">
              <div>
                <h2 className="section-title">
                  Bookings on Your Offers ({mentorBookings.length})
                </h2>
                <p className="section-subtitle">
                  Sorted by start time · Mark Booked sessions Completed after
                  start time to unlock{' '}
                  <strong className="mono">{escrowCredits} CR</strong> in Escrow
                </p>
              </div>
            </div>

            {mentorBookings.length === 0 ? (
              <div className="empty-state">
                <h3>No learner bookings yet</h3>
                <p>
                  When students book slots on your offers, they will appear here
                  in chronological order.
                </p>
              </div>
            ) : (
              <div className="sessions-list">
                {mentorBookings.map((booking) => {
                  const learner = getMemberById(state, booking.learnerId);
                  const hasStarted = now >= booking.startTime;

                  return (
                    <div
                      key={booking.id}
                      style={{
                        padding: 14,
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border)',
                        background: 'var(--surface-alt)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div className="badges-row">
                          <span className="badge badge-neutral tabular">
                            {booking.id}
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
                          <span className="badge badge-neutral tabular">
                            {booking.creditCost} credit
                            {booking.creditCost === 1 ? '' : 's'}
                          </span>
                        </div>
                        <div style={{ fontWeight: 700, marginTop: 6 }}>
                          {booking.skillTitle}
                        </div>
                        <div
                          style={{
                            fontSize: '0.84rem',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          Learner: <strong>{learner?.name ?? 'Learner'}</strong>
                        </div>
                        <div
                          style={{
                            fontSize: '0.82rem',
                            color: 'var(--text-muted)',
                            marginTop: 2,
                          }}
                        >
                          {formatTimeRange(booking.startTime, booking.endTime)}{' '}
                          ({formatRelativeTime(booking.startTime, now)})
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-end',
                          gap: 6,
                        }}
                      >
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onOpenRoom(booking.id)}
                        >
                          <DoorOpen size={14} />
                          Open Room
                        </button>

                        {booking.status === 'Booked' && (
                          <>
                            <button
                              type="button"
                              className={`btn btn-sm ${
                                hasStarted ? 'btn-success' : 'btn-secondary'
                              }`}
                              onClick={() => onCompleteBooking(booking.id)}
                            >
                              <CheckCircle2 size={15} />
                              Mark Completed
                            </button>
                            <span
                              style={{
                                fontSize: '0.74rem',
                                color: hasStarted
                                  ? 'var(--success-text)'
                                  : 'var(--text-muted)',
                              }}
                            >
                              {hasStarted
                                ? 'Started · ready to complete'
                                : 'Not started yet'}
                            </span>
                          </>
                        )}

                        {booking.status === 'Completed' && (
                          <span
                            style={{
                              fontSize: '0.82rem',
                              fontWeight: 700,
                              color: 'var(--success)',
                            }}
                          >
                            +{booking.creditCost} cr earned
                          </span>
                        )}

                        {booking.status === 'Cancelled' && (
                          <span
                            style={{
                              fontSize: '0.78rem',
                              color: 'var(--text-muted)',
                            }}
                          >
                            Cancelled (cannot complete)
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card">
            <div className="section-header">
              <div>
                <h2 className="section-title">
                  Your Published Offers ({myOffers.length})
                </h2>
              </div>
            </div>

            {myOffers.length === 0 ? (
              <div className="empty-state">
                <p>You haven&apos;t published any skill offers yet.</p>
              </div>
            ) : (
              <div className="sessions-list">
                {myOffers.map((offer) => {
                  const stats = getOfferStats(state, offer.id, now);
                  return (
                    <div
                      key={offer.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                          {offer.title}
                        </div>
                        <div
                          style={{
                            fontSize: '0.8rem',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {offer.category} · {offer.level} ·{' '}
                          {offer.durationMinutes}m · {offer.creditCost} cr
                        </div>
                      </div>
                      <span
                        className={`badge ${
                          stats.isFullyBooked ? 'badge-danger' : 'badge-success'
                        }`}
                      >
                        {stats.isFullyBooked
                          ? 'Fully Booked'
                          : `${stats.openSlotsCount} open`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
