import { APP_CONFIG } from '../config';
import type {
  ActionResult,
  AppState,
  Booking,
  Category,
  LedgerEntry,
  Member,
  SessionDuration,
  SkillLevel,
  SkillOffer,
  TimeSlot,
} from '../types';

export const CATEGORIES: Category[] = [
  'Programming',
  'Languages',
  'Music',
  'Design',
  'Academics',
  'Career',
];

export const SKILL_LEVELS: SkillLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

export const SESSION_DURATIONS: SessionDuration[] = [30, 60];

const TWO_HOURS_MS = APP_CONFIG.cancellationFullRefundHours * 60 * 60 * 1000;

export function getMemberById(state: AppState, memberId: string): Member | undefined {
  return state.members.find((m) => m.id === memberId);
}

/**
 * Computes a member's wallet balance directly from startingCredits + sum(ledger entries).
 * Because balance is derived rather than stored separately, wallet and ledger can never disagree.
 */
export function getMemberBalance(state: AppState, memberId: string): number {
  const member = getMemberById(state, memberId);
  if (!member) return 0;
  const ledgerSum = state.ledger
    .filter((entry) => entry.memberId === memberId)
    .reduce((sum, entry) => sum + entry.amount, 0);
  return member.startingCredits + ledgerSum;
}

export interface ReconciledLedgerRow extends LedgerEntry {
  runningBalance: number;
}

export function getMemberLedgerWithBalance(
  state: AppState,
  memberId: string
): ReconciledLedgerRow[] {
  const member = getMemberById(state, memberId);
  if (!member) return [];

  const chronological = [...state.ledger]
    .filter((entry) => entry.memberId === memberId)
    .sort((a, b) => a.timestamp - b.timestamp || a.id.localeCompare(b.id));

  let running = member.startingCredits;
  const withRunning = chronological.map((entry) => {
    running += entry.amount;
    return {
      ...entry,
      runningBalance: running,
    };
  });

  // Return newest-first for UI display
  return withRunning.reverse();
}

export function getActiveBookingsCount(state: AppState, learnerId: string): number {
  return state.bookings.filter(
    (b) => b.learnerId === learnerId && b.status === 'Booked'
  ).length;
}

export interface OfferStats {
  openSlotsCount: number;
  isFullyBooked: boolean;
  averageRating: number | null;
  ratingCount: number;
}

export function getOfferStats(
  state: AppState,
  offerId: string,
  now: number = Date.now()
): OfferStats {
  const offer = state.offers.find((o) => o.id === offerId);
  const openSlotsCount = offer
    ? offer.slots.filter((s) => s.bookedByBookingId === null && s.startTime > now).length
    : 0;

  const ratings = state.bookings
    .filter((b) => b.offerId === offerId && typeof b.rating === 'number')
    .map((b) => b.rating as number);

  const ratingCount = ratings.length;
  const averageRating =
    ratingCount > 0
      ? Number((ratings.reduce((sum, r) => sum + r, 0) / ratingCount).toFixed(1))
      : null;

  return {
    openSlotsCount,
    isFullyBooked: openSlotsCount === 0,
    averageRating,
    ratingCount,
  };
}

export function hasTimeOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function previewCancellationRefund(
  booking: Pick<Booking, 'startTime' | 'creditCost'>,
  now: number = Date.now()
): { refundAmount: number; isFullRefund: boolean; hoursRemaining: number } {
  const msUntilStart = booking.startTime - now;
  const isFullRefund = msUntilStart >= TWO_HOURS_MS;
  const refundAmount = isFullRefund
    ? booking.creditCost
    : Math.floor(booking.creditCost * 0.5);
  return {
    refundAmount,
    isFullRefund,
    hoursRemaining: msUntilStart / (60 * 60 * 1000),
  };
}

export function bookSession(
  state: AppState,
  input: { learnerId: string; offerId: string; slotId: string },
  now: number = Date.now()
): ActionResult<{ booking: Booking }> {
  const learner = getMemberById(state, input.learnerId);
  if (!learner) {
    return { ok: false, error: 'Selected member account was not found.' };
  }

  const offer = state.offers.find((o) => o.id === input.offerId);
  if (!offer) {
    return { ok: false, error: 'Skill offer was not found.' };
  }

  const slot = offer.slots.find((s) => s.id === input.slotId);
  if (!slot) {
    return { ok: false, error: 'Selected time slot was not found.' };
  }

  // 1. Self-booking check
  if (offer.mentorId === input.learnerId) {
    return {
      ok: false,
      error: 'Blocked: You cannot book your own skill offer.',
    };
  }

  // 2. Slot taken or in the past check
  if (slot.bookedByBookingId !== null) {
    return {
      ok: false,
      error: 'Slot unavailable: This time slot has already been booked by another learner.',
    };
  }
  if (slot.startTime <= now) {
    return {
      ok: false,
      error: 'Slot unavailable: This time slot is in the past.',
    };
  }

  // 3. Max 3 active bookings check
  const activeCount = getActiveBookingsCount(state, input.learnerId);
  if (activeCount >= APP_CONFIG.maxActiveBookings) {
    return {
      ok: false,
      error: `Booking limit reached: You already have ${activeCount} active bookings (maximum ${APP_CONFIG.maxActiveBookings} allowed).`,
    };
  }

  // 4. Credit balance check
  const currentBalance = getMemberBalance(state, input.learnerId);
  if (currentBalance < offer.creditCost) {
    return {
      ok: false,
      error: `Not enough credits: "${offer.title}" costs ${offer.creditCost} credits, but you only have ${currentBalance}.`,
    };
  }

  // 5. Overlapping session check (learner's active booked sessions or mentoring sessions)
  const conflictingBooking = state.bookings.find(
    (b) =>
      b.status === 'Booked' &&
      (b.learnerId === input.learnerId || b.mentorId === input.learnerId) &&
      hasTimeOverlap(b.startTime, b.endTime, slot.startTime, slot.endTime)
  );
  if (conflictingBooking) {
    const roleLabel =
      conflictingBooking.learnerId === input.learnerId
        ? 'booked session'
        : 'mentoring session';
    return {
      ok: false,
      error: `Time overlap: This slot overlaps with your ${roleLabel} "${conflictingBooking.skillTitle}" (${conflictingBooking.id}).`,
    };
  }

  const mentor = getMemberById(state, offer.mentorId);
  const bookingId = `SS-${state.nextBookingSeq}`;
  const ledgerId = `LED-${state.nextLedgerSeq}`;

  const newBooking: Booking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    mentorId: offer.mentorId,
    learnerId: input.learnerId,
    skillTitle: offer.title,
    category: offer.category,
    startTime: slot.startTime,
    endTime: slot.endTime,
    durationMinutes: offer.durationMinutes,
    creditCost: offer.creditCost,
    status: 'Booked',
    createdAt: now,
  };

  const newLedgerEntry: LedgerEntry = {
    id: ledgerId,
    memberId: input.learnerId,
    type: 'booking',
    amount: -offer.creditCost,
    timestamp: now,
    bookingId,
    offerId: offer.id,
    skillTitle: offer.title,
    description: `Booked ${offer.durationMinutes}m session with ${mentor?.name ?? 'Mentor'}`,
  };

  const nextOffers = state.offers.map((o) =>
    o.id === offer.id
      ? {
          ...o,
          slots: o.slots.map((s) =>
            s.id === slot.id ? { ...s, bookedByBookingId: bookingId } : s
          ),
        }
      : o
  );

  const nextState: AppState = {
    ...state,
    offers: nextOffers,
    bookings: [newBooking, ...state.bookings],
    ledger: [...state.ledger, newLedgerEntry],
    nextBookingSeq: state.nextBookingSeq + 1,
    nextLedgerSeq: state.nextLedgerSeq + 1,
  };

  return {
    ok: true,
    state: nextState,
    booking: newBooking,
    message: `Booking confirmed! Reference ID: ${bookingId} (-${offer.creditCost} credits).`,
  };
}

export function cancelBooking(
  state: AppState,
  input: { memberId: string; bookingId: string },
  now: number = Date.now()
): ActionResult<{ refundAmount: number; isFullRefund: boolean }> {
  const booking = state.bookings.find((b) => b.id === input.bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking not found.' };
  }

  if (booking.learnerId !== input.memberId) {
    return {
      ok: false,
      error: 'Only the learner who booked this session can cancel it.',
    };
  }

  if (booking.status === 'Completed') {
    return {
      ok: false,
      error: 'Not allowed: Completed sessions cannot be cancelled.',
    };
  }

  if (booking.status === 'Cancelled') {
    return {
      ok: false,
      error: 'This session has already been cancelled.',
    };
  }

  const { refundAmount, isFullRefund } = previewCancellationRefund(booking, now);
  const ledgerId = `LED-${state.nextLedgerSeq}`;

  const nextOffers = state.offers.map((o) =>
    o.id === booking.offerId
      ? {
          ...o,
          slots: o.slots.map((s) =>
            s.id === booking.slotId ? { ...s, bookedByBookingId: null } : s
          ),
        }
      : o
  );

  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id
      ? {
          ...b,
          status: 'Cancelled' as const,
          cancelledAt: now,
          refundAmount,
        }
      : b
  );

  const refundEntry: LedgerEntry = {
    id: ledgerId,
    memberId: booking.learnerId,
    type: 'refund',
    amount: refundAmount,
    timestamp: now,
    bookingId: booking.id,
    offerId: booking.offerId,
    skillTitle: booking.skillTitle,
    description: isFullRefund
      ? `Full refund (>= ${APP_CONFIG.cancellationFullRefundHours}h before start)`
      : `50% refund (< ${APP_CONFIG.cancellationFullRefundHours}h before start, rounded down)`,
  };

  const nextState: AppState = {
    ...state,
    offers: nextOffers,
    bookings: nextBookings,
    ledger: [...state.ledger, refundEntry],
    nextLedgerSeq: state.nextLedgerSeq + 1,
  };

  return {
    ok: true,
    state: nextState,
    refundAmount,
    isFullRefund,
    message: isFullRefund
      ? `Booking ${booking.id} cancelled. Full refund of ${refundAmount} credit(s) credited and time slot reopened.`
      : `Booking ${booking.id} cancelled within 2 hours of start. 50% rounded-down refund of ${refundAmount} credit(s) credited and time slot reopened.`,
  };
}

export function completeBooking(
  state: AppState,
  input: { mentorId: string; bookingId: string },
  now: number = Date.now()
): ActionResult {
  const booking = state.bookings.find((b) => b.id === input.bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking not found.' };
  }

  if (booking.mentorId !== input.mentorId) {
    return {
      ok: false,
      error: 'Only the mentor for this offer can mark the session as completed.',
    };
  }

  if (booking.status === 'Cancelled') {
    return {
      ok: false,
      error: 'Not allowed: A cancelled session cannot be marked as Completed.',
    };
  }

  if (booking.status === 'Completed') {
    return {
      ok: false,
      error: 'This session has already been marked as Completed.',
    };
  }

  if (now < booking.startTime) {
    return {
      ok: false,
      error: 'Not allowed: You can only mark a session Completed after its scheduled start time.',
    };
  }

  const learner = getMemberById(state, booking.learnerId);
  const ledgerId = `LED-${state.nextLedgerSeq}`;

  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id
      ? {
          ...b,
          status: 'Completed' as const,
          completedAt: now,
        }
      : b
  );

  const earningEntry: LedgerEntry = {
    id: ledgerId,
    memberId: booking.mentorId,
    type: 'earning',
    amount: booking.creditCost,
    timestamp: now,
    bookingId: booking.id,
    offerId: booking.offerId,
    skillTitle: booking.skillTitle,
    description: `Earned from teaching ${learner?.name ?? 'Learner'}`,
  };

  const nextState: AppState = {
    ...state,
    bookings: nextBookings,
    ledger: [...state.ledger, earningEntry],
    nextLedgerSeq: state.nextLedgerSeq + 1,
  };

  return {
    ok: true,
    state: nextState,
    message: `Session ${booking.id} marked Completed! +${booking.creditCost} credit(s) added to your wallet.`,
  };
}

export function rateBooking(
  state: AppState,
  input: { learnerId: string; bookingId: string; rating: number; reviewNote?: string },
  now: number = Date.now()
): ActionResult {
  const booking = state.bookings.find((b) => b.id === input.bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking not found.' };
  }

  if (booking.learnerId !== input.learnerId) {
    return {
      ok: false,
      error: 'Only the learner who attended this session can submit a rating.',
    };
  }

  if (booking.status !== 'Completed') {
    return {
      ok: false,
      error: 'Not allowed: You can rate a session only after it is Completed.',
    };
  }

  if (typeof booking.rating === 'number') {
    return {
      ok: false,
      error: 'Blocked: You have already rated this completed session.',
    };
  }

  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    return {
      ok: false,
      error: 'Rating must be an integer between 1 and 5.',
    };
  }

  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id
      ? {
          ...b,
          rating: input.rating,
          reviewNote: input.reviewNote?.trim() || undefined,
          ratedAt: now,
        }
      : b
  );

  const nextState: AppState = {
    ...state,
    bookings: nextBookings,
  };

  return {
    ok: true,
    state: nextState,
    message: `Thanks for your feedback! Rated ${input.rating}/5 for "${booking.skillTitle}".`,
  };
}

export interface CreateOfferInput {
  mentorId: string;
  title: string;
  description: string;
  category: Category;
  level: SkillLevel;
  durationMinutes: SessionDuration;
  creditCost: number;
  slotStartTimes: number[];
}

export function createOffer(
  state: AppState,
  input: CreateOfferInput,
  now: number = Date.now()
): ActionResult<{ offer: SkillOffer }> {
  const mentor = getMemberById(state, input.mentorId);
  if (!mentor) {
    return { ok: false, error: 'Mentor account not found.' };
  }

  const title = input.title.trim();
  if (title.length < 3) {
    return {
      ok: false,
      error: 'Skill title must be at least 3 characters long.',
    };
  }

  const description = input.description.trim();
  if (!description) {
    return {
      ok: false,
      error: 'Please provide a short description of what learners will cover.',
    };
  }

  if (!CATEGORIES.includes(input.category)) {
    return { ok: false, error: 'Please select a valid category.' };
  }

  if (!SKILL_LEVELS.includes(input.level)) {
    return { ok: false, error: 'Please select a valid skill level.' };
  }

  if (!SESSION_DURATIONS.includes(input.durationMinutes)) {
    return { ok: false, error: 'Session duration must be 30 or 60 minutes.' };
  }

  if (
    !Number.isInteger(input.creditCost) ||
    input.creditCost < APP_CONFIG.minCreditCost ||
    input.creditCost > APP_CONFIG.maxCreditCost
  ) {
    return {
      ok: false,
      error: `Credit cost must be a whole number between ${APP_CONFIG.minCreditCost} and ${APP_CONFIG.maxCreditCost}.`,
    };
  }

  if (!Array.isArray(input.slotStartTimes) || input.slotStartTimes.length === 0) {
    return {
      ok: false,
      error: 'Invalid offer: Add at least one valid future time slot.',
    };
  }

  const durationMs = input.durationMinutes * 60 * 1000;
  const maxAllowedFutureMs = now + 7 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000; // next 7 days (+1h grace)
  const sortedStarts = [...input.slotStartTimes].sort((a, b) => a - b);

  for (let i = 0; i < sortedStarts.length; i += 1) {
    const start = sortedStarts[i];
    if (!Number.isFinite(start)) {
      return { ok: false, error: 'One or more time slots have an invalid date/time.' };
    }
    if (start <= now) {
      return { ok: false, error: 'All time slots must be scheduled in the future.' };
    }
    if (start > maxAllowedFutureMs) {
      return {
        ok: false,
        error: 'Time slots should be scheduled within the next 7 days.',
      };
    }
    if (i > 0) {
      const prevStart = sortedStarts[i - 1];
      if (hasTimeOverlap(prevStart, prevStart + durationMs, start, start + durationMs)) {
        return {
          ok: false,
          error: 'Offer time slots cannot overlap with each other.',
        };
      }
    }
  }

  const offerId = `OFF-${state.nextOfferSeq}`;
  const slots: TimeSlot[] = sortedStarts.map((start, idx) => ({
    id: `${offerId}-S${idx + 1}`,
    offerId,
    startTime: start,
    endTime: start + durationMs,
    bookedByBookingId: null,
  }));

  const newOffer: SkillOffer = {
    id: offerId,
    mentorId: input.mentorId,
    title,
    description,
    category: input.category,
    level: input.level,
    durationMinutes: input.durationMinutes,
    creditCost: input.creditCost,
    slots,
    createdAt: now,
  };

  const nextState: AppState = {
    ...state,
    offers: [newOffer, ...state.offers],
    nextOfferSeq: state.nextOfferSeq + 1,
  };

  return {
    ok: true,
    state: nextState,
    offer: newOffer,
    message: `Offer "${title}" published with ${slots.length} open time slot(s).`,
  };
}

/**
 * Recommends offers based on categories the member has booked before,
 * excluding their own offers and fully booked offers.
 */
export function getRecommendedOffers(
  state: AppState,
  memberId: string,
  now: number = Date.now(),
  limit: number = 3
): SkillOffer[] {
  const bookedCategories = new Set<Category>(
    state.bookings
      .filter((b) => b.learnerId === memberId)
      .map((b) => b.category)
  );

  if (bookedCategories.size === 0) return [];

  const alreadyBookedOfferIds = new Set(
    state.bookings
      .filter((b) => b.learnerId === memberId && b.status === 'Booked')
      .map((b) => b.offerId)
  );

  return state.offers
    .filter((offer) => {
      if (offer.mentorId === memberId) return false;
      if (alreadyBookedOfferIds.has(offer.id)) return false;
      if (!bookedCategories.has(offer.category)) return false;
      const stats = getOfferStats(state, offer.id, now);
      return !stats.isFullyBooked;
    })
    .sort((a, b) => {
      const statsA = getOfferStats(state, a.id, now);
      const statsB = getOfferStats(state, b.id, now);
      return (statsB.averageRating ?? 0) - (statsA.averageRating ?? 0);
    })
    .slice(0, limit);
}

export interface MentorLeaderboardRow {
  member: Member;
  completedSessions: number;
  creditsEarned: number;
  averageRating: number | null;
  ratingCount: number;
}

export function getMentorLeaderboard(state: AppState): MentorLeaderboardRow[] {
  return state.members
    .map((member) => {
      const completed = state.bookings.filter(
        (b) => b.mentorId === member.id && b.status === 'Completed'
      );
      const ratings = completed
        .filter((b) => typeof b.rating === 'number')
        .map((b) => b.rating as number);
      const creditsEarned = completed.reduce((s, b) => s + b.creditCost, 0);
      const averageRating =
        ratings.length > 0
          ? Number(
              (ratings.reduce((s, r) => s + r, 0) / ratings.length).toFixed(1)
            )
          : null;

      return {
        member,
        completedSessions: completed.length,
        creditsEarned,
        averageRating,
        ratingCount: ratings.length,
      };
    })
    .sort(
      (a, b) =>
        b.completedSessions - a.completedSessions ||
        (b.averageRating ?? 0) - (a.averageRating ?? 0) ||
        b.creditsEarned - a.creditsEarned
    );
}
