import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../config';
import {
  findOverlappingBooking,
  getActiveBookingsCount,
  getMemberBalance,
  getMemberById,
} from '../engine/skillswapEngine';
import type { AppState, Booking, SkillOffer } from '../types';
import { formatRelativeTime, formatTimeRange } from '../utils/formatters';

interface BookingModalProps {
  state: AppState;
  offer: SkillOffer;
  now: number;
  onConfirmBook: (
    offerId: string,
    slotId: string
  ) => { ok: true; booking: Booking; message: string } | { ok: false; error: string };
  onClose: () => void;
  onGoToMySessions: () => void;
}

export function BookingModal({
  state,
  offer,
  now,
  onConfirmBook,
  onClose,
  onGoToMySessions,
}: BookingModalProps) {
  const mentor = getMemberById(state, offer.mentorId);
  const balance = getMemberBalance(state, state.activeMemberId);
  const activeCount = getActiveBookingsCount(state, state.activeMemberId);

  const sortedSlots = useMemo(
    () => [...offer.slots].sort((a, b) => a.startTime - b.startTime),
    [offer.slots]
  );

  const firstOpenSlot = sortedSlots.find(
    (s) => s.bookedByBookingId === null && s.startTime > now
  );
  const [selectedSlotId, setSelectedSlotId] = useState<string>(
    firstOpenSlot?.id ?? sortedSlots[0]?.id ?? ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  const handleConfirm = () => {
    if (!selectedSlotId) {
      setErrorMsg('Please select a time slot.');
      return;
    }
    const result = onConfirmBook(offer.id, selectedSlotId);
    if (!result.ok) {
      setErrorMsg(result.error);
      return;
    }
    setErrorMsg(null);
    setConfirmedBooking(result.booking);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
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
            <h2 id="booking-modal-title" className="section-title">
              {confirmedBooking ? 'Booking Confirmed' : offer.title}
            </h2>
            <p className="section-subtitle">
              Mentor: <strong>{mentor?.name}</strong> · Cost:{' '}
              <strong>
                {offer.creditCost} credit{offer.creditCost === 1 ? '' : 's'}
              </strong>
            </p>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {confirmedBooking ? (
          <div>
            <div className="alert alert-success">
              <div className="alert-body">
                <CheckCircle2 size={20} style={{ flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 700 }}>
                    Session reserved! Booking ID:{' '}
                    <span className="tabular">{confirmedBooking.id}</span>
                  </div>
                  <div style={{ fontSize: '0.85rem', marginTop: 4 }}>
                    {formatTimeRange(
                      confirmedBooking.startTime,
                      confirmedBooking.endTime
                    )}{' '}
                    ({formatRelativeTime(confirmedBooking.startTime, now)})
                  </div>
                  <div style={{ fontSize: '0.85rem', marginTop: 4 }}>
                    {confirmedBooking.creditCost} credit(s) deducted. New balance:{' '}
                    <strong>{balance}</strong> credits.
                  </div>
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 10,
                marginTop: 16,
              }}
            >
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
              >
                Back to Marketplace
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onClose();
                  onGoToMySessions();
                }}
              >
                View in My Sessions
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div
              style={{
                display: 'flex',
                gap: 12,
                flexWrap: 'wrap',
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--surface-alt)',
                fontSize: '0.84rem',
                marginBottom: 12,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Coins size={15} color="var(--primary)" />
                Your balance: <strong>{balance} credits</strong>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Calendar size={15} color="var(--accent)" />
                Active bookings:{' '}
                <strong>
                  {activeCount} / {APP_CONFIG.maxActiveBookings}
                </strong>
              </span>
            </div>

            {errorMsg && (
              <div className="alert alert-error" role="alert">
                <div className="alert-body">
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{errorMsg}</span>
                </div>
              </div>
            )}

            <div
              style={{
                fontWeight: 600,
                fontSize: '0.86rem',
                marginBottom: 6,
              }}
            >
              Select a time slot (1 learner per slot)
            </div>

            <div className="slots-picker">
              {sortedSlots.map((slot) => {
                const isTaken = slot.bookedByBookingId !== null;
                const isPast = slot.startTime <= now;
                const isUnavailable = isTaken || isPast;
                const isSelected = selectedSlotId === slot.id;
                const conflict =
                  !isUnavailable
                    ? findOverlappingBooking(
                        state,
                        state.activeMemberId,
                        slot.startTime,
                        slot.endTime
                      )
                    : undefined;

                return (
                  <button
                    key={slot.id}
                    type="button"
                    className={`slot-option ${isSelected ? 'selected' : ''} ${
                      isUnavailable ? 'unavailable' : ''
                    }`}
                    onClick={() => {
                      setSelectedSlotId(slot.id);
                      if (isTaken) {
                        setErrorMsg(
                          'Slot unavailable: This time slot has already been booked by another learner.'
                        );
                      } else if (isPast) {
                        setErrorMsg(
                          'Slot unavailable: This time slot is in the past.'
                        );
                      } else {
                        setErrorMsg(null);
                      }
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                        {formatTimeRange(slot.startTime, slot.endTime)}
                      </div>
                      <div
                        style={{
                          fontSize: '0.78rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {formatRelativeTime(slot.startTime, now)}
                      </div>
                    </div>

                    {isTaken ? (
                      <span className="badge badge-danger">Taken</span>
                    ) : isPast ? (
                      <span className="badge badge-neutral">Past</span>
                    ) : conflict ? (
                      <span className="badge badge-warning">
                        Overlaps {conflict.id}
                      </span>
                    ) : (
                      <span className="badge badge-success">Available</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div
              style={{
                fontSize: '0.8rem',
                color: 'var(--text-muted)',
                marginBottom: 14,
              }}
            >
              Cancellation policy: Full refund at least 2 hours before start;
              50% refund (rounded down) under 2 hours.
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirm}
              >
                Confirm Booking ({offer.creditCost} credit
                {offer.creditCost === 1 ? '' : 's'})
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
