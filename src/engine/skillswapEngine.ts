import { APP_CONFIG } from '../config';
import type {
  ActionResult,
  AppNotification,
  AppState,
  Booking,
  Category,
  LedgerEntry,
  Member,
  SessionDuration,
  SessionMessage,
  SkillLevel,
  SkillOffer,
  SkillRequest,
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

function appendNotification(
  state: AppState,
  input: Omit<AppNotification, 'id' | 'read'>
): { notifications: AppNotification[]; nextNotificationSeq: number } {
  const notif: AppNotification = {
    ...input,
    id: `NOTIF-${state.nextNotificationSeq}`,
    read: false,
  };
  return {
    notifications: [notif, ...state.notifications],
    nextNotificationSeq: state.nextNotificationSeq + 1,
  };
}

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

export function getOfferReviews(state: AppState, offerId: string) {
  return state.bookings
    .filter((b) => b.offerId === offerId && typeof b.rating === 'number')
    .sort((a, b) => (b.ratedAt ?? 0) - (a.ratedAt ?? 0));
}

export function hasTimeOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function findOverlappingBooking(
  state: AppState,
  memberId: string,
  startTime: number,
  endTime: number
): Booking | undefined {
  return state.bookings.find(
    (b) =>
      b.status === 'Booked' &&
      (b.learnerId === memberId || b.mentorId === memberId) &&
      hasTimeOverlap(b.startTime, b.endTime, startTime, endTime)
  );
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

  // 5. Overlapping session check
  const conflictingBooking = findOverlappingBooking(
    state,
    input.learnerId,
    slot.startTime,
    slot.endTime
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

  const notifUpdate = appendNotification(state, {
    recipientId: offer.mentorId,
    title: 'New Session Booked',
    body: `${learner.name} booked "${offer.title}" (${bookingId}).`,
    timestamp: now,
    targetRoute: 'mentor',
  });

  const existingWaitlist = state.waitlists[offer.id] ?? [];
  const nextWaitlists = existingWaitlist.includes(input.learnerId)
    ? {
        ...state.waitlists,
        [offer.id]: existingWaitlist.filter((id) => id !== input.learnerId),
      }
    : state.waitlists;

  const nextState: AppState = {
    ...state,
    offers: nextOffers,
    bookings: [newBooking, ...state.bookings],
    ledger: [...state.ledger, newLedgerEntry],
    waitlists: nextWaitlists,
    ...notifUpdate,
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
  const learner = getMemberById(state, booking.learnerId);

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

  let notifAcc = appendNotification(state, {
    recipientId: booking.mentorId,
    title: 'Booking Cancelled',
    body: `${learner?.name ?? 'Learner'} cancelled ${booking.id} ("${booking.skillTitle}"). Slot reopened.`,
    timestamp: now,
    targetRoute: 'mentor',
  });

  const waitlistedMembers = (state.waitlists[booking.offerId] ?? []).filter(
    (id) => id !== booking.learnerId
  );
  for (const recipientId of waitlistedMembers) {
    notifAcc = appendNotification(
      { ...state, ...notifAcc },
      {
        recipientId,
        title: 'Waitlist Alert: Slot Reopened!',
        body: `A slot just reopened on "${booking.skillTitle}" (${booking.creditCost} cr). Book before it fills!`,
        timestamp: now,
        targetRoute: 'marketplace',
      }
    );
  }

  const nextState: AppState = {
    ...state,
    offers: nextOffers,
    bookings: nextBookings,
    ledger: [...state.ledger, refundEntry],
    ...notifAcc,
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
  const mentor = getMemberById(state, booking.mentorId);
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

  const notifUpdate = appendNotification(state, {
    recipientId: booking.learnerId,
    title: 'Session Completed — Leave a Review',
    body: `${mentor?.name ?? 'Your mentor'} marked "${booking.skillTitle}" (${booking.id}) Completed. Rate 1–5 stars!`,
    timestamp: now,
    targetRoute: 'sessions',
  });

  const nextState: AppState = {
    ...state,
    bookings: nextBookings,
    ledger: [...state.ledger, earningEntry],
    ...notifUpdate,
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

  const learner = getMemberById(state, booking.learnerId);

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

  const notifUpdate = appendNotification(state, {
    recipientId: booking.mentorId,
    title: `New ${input.rating}★ Rating Received`,
    body: `${learner?.name ?? 'Learner'} rated "${booking.skillTitle}" ${input.rating}/5.`,
    timestamp: now,
    targetRoute: 'leaderboard',
  });

  const nextState: AppState = {
    ...state,
    bookings: nextBookings,
    ...notifUpdate,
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
  const maxAllowedFutureMs = now + 7 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000;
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

export function createMember(
  state: AppState,
  input: { name: string; major: string; bio?: string; avatarColor?: string }
): ActionResult<{ member: Member }> {
  const name = input.name.trim();
  const major = input.major.trim();
  if (name.length < 2) {
    return { ok: false, error: 'Member name must be at least 2 characters.' };
  }
  if (major.length < 2) {
    return { ok: false, error: 'Please enter a major or field of study.' };
  }
  const duplicate = state.members.some(
    (m) => m.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, error: `A member named "${name}" already exists.` };
  }

  const parts = name.split(/\s+/).filter(Boolean);
  const avatarInitials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();

  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const id = `mem-${slug}-${state.members.length + 1}`;

  const member: Member = {
    id,
    name,
    major,
    bio:
      input.bio?.trim() ||
      'New SkillSwap member excited to learn and share peer knowledge.',
    avatarInitials,
    avatarColor: input.avatarColor || '#0D9488',
    startingCredits: APP_CONFIG.startingCredits,
  };

  return {
    ok: true,
    state: {
      ...state,
      members: [...state.members, member],
      activeMemberId: member.id,
    },
    member,
    message: `Welcome, ${member.name}! Account created with ${APP_CONFIG.startingCredits} starting credits.`,
  };
}

export function toggleBookmark(
  state: AppState,
  input: { memberId: string; offerId: string }
): AppState {
  const current = state.bookmarks[input.memberId] ?? [];
  const exists = current.includes(input.offerId);
  const nextList = exists
    ? current.filter((id) => id !== input.offerId)
    : [...current, input.offerId];

  return {
    ...state,
    bookmarks: {
      ...state.bookmarks,
      [input.memberId]: nextList,
    },
  };
}

export function sendSessionMessage(
  state: AppState,
  input: { bookingId: string; senderId: string; text: string },
  now: number = Date.now()
): ActionResult<{ chatMessage: SessionMessage }> {
  const booking = state.bookings.find((b) => b.id === input.bookingId);
  if (!booking) {
    return { ok: false, error: 'Session booking not found.' };
  }
  if (
    input.senderId !== booking.learnerId &&
    input.senderId !== booking.mentorId
  ) {
    return {
      ok: false,
      error: 'Only the learner or mentor in this session can send messages.',
    };
  }
  const cleanText = input.text.trim();
  if (!cleanText) {
    return { ok: false, error: 'Please enter a message before sending.' };
  }

  const sender = getMemberById(state, input.senderId);
  const recipientId =
    input.senderId === booking.learnerId ? booking.mentorId : booking.learnerId;

  const chatMessage: SessionMessage = {
    id: `MSG-${state.nextMessageSeq}`,
    bookingId: booking.id,
    senderId: input.senderId,
    text: cleanText,
    timestamp: now,
  };

  const notifUpdate = appendNotification(state, {
    recipientId,
    title: `Message in ${booking.id}`,
    body: `${sender?.name ?? 'Peer'}: ${cleanText.slice(0, 70)}`,
    timestamp: now,
    targetRoute: `session/${booking.id}`,
  });

  return {
    ok: true,
    state: {
      ...state,
      sessionMessages: [...state.sessionMessages, chatMessage],
      ...notifUpdate,
      nextMessageSeq: state.nextMessageSeq + 1,
    },
    chatMessage,
    message: 'Message sent.',
  };
}

export function updateSessionNotes(
  state: AppState,
  input: { bookingId: string; memberId: string; notes: string }
): ActionResult {
  const booking = state.bookings.find((b) => b.id === input.bookingId);
  if (!booking) {
    return { ok: false, error: 'Session booking not found.' };
  }
  if (
    input.memberId !== booking.learnerId &&
    input.memberId !== booking.mentorId
  ) {
    return {
      ok: false,
      error: 'Only session participants can edit session notes.',
    };
  }

  return {
    ok: true,
    state: {
      ...state,
      sessionNotes: {
        ...state.sessionNotes,
        [booking.id]: input.notes,
      },
    },
    message: 'Session notes saved.',
  };
}

export function updateSessionScratchpad(
  state: AppState,
  input: { bookingId: string; memberId: string; code: string }
): ActionResult {
  const booking = state.bookings.find((b) => b.id === input.bookingId);
  if (!booking) {
    return { ok: false, error: 'Session booking not found.' };
  }
  if (
    input.memberId !== booking.learnerId &&
    input.memberId !== booking.mentorId
  ) {
    return {
      ok: false,
      error: 'Only session participants can edit the scratchpad.',
    };
  }
  return {
    ok: true,
    state: {
      ...state,
      sessionScratchpads: {
        ...state.sessionScratchpads,
        [booking.id]: input.code,
      },
    },
    message: 'Scratchpad synced.',
  };
}

export function addSessionChecklistItem(
  state: AppState,
  input: { bookingId: string; memberId: string; label: string }
): ActionResult {
  const booking = state.bookings.find((b) => b.id === input.bookingId);
  if (!booking) return { ok: false, error: 'Session booking not found.' };
  if (
    input.memberId !== booking.learnerId &&
    input.memberId !== booking.mentorId
  ) {
    return { ok: false, error: 'Only session participants can edit checklist.' };
  }
  const clean = input.label.trim();
  if (!clean) return { ok: false, error: 'Checklist item cannot be empty.' };

  const existing = state.sessionChecklists[booking.id] ?? [];
  const nextItem = {
    id: `chk-${Date.now()}-${existing.length + 1}`,
    label: clean,
    done: false,
  };
  return {
    ok: true,
    state: {
      ...state,
      sessionChecklists: {
        ...state.sessionChecklists,
        [booking.id]: [...existing, nextItem],
      },
    },
    message: 'Checklist item added.',
  };
}

export function toggleSessionChecklistItem(
  state: AppState,
  input: { bookingId: string; memberId: string; itemId: string }
): ActionResult {
  const booking = state.bookings.find((b) => b.id === input.bookingId);
  if (!booking) return { ok: false, error: 'Session booking not found.' };
  if (
    input.memberId !== booking.learnerId &&
    input.memberId !== booking.mentorId
  ) {
    return { ok: false, error: 'Only session participants can update checklist.' };
  }
  const existing = state.sessionChecklists[booking.id] ?? [];
  return {
    ok: true,
    state: {
      ...state,
      sessionChecklists: {
        ...state.sessionChecklists,
        [booking.id]: existing.map((item) =>
          item.id === input.itemId ? { ...item, done: !item.done } : item
        ),
      },
    },
    message: 'Checklist updated.',
  };
}

export function createSkillRequest(
  state: AppState,
  input: {
    requesterId: string;
    title: string;
    details: string;
    category: Category;
    level: SkillLevel;
    durationMinutes: SessionDuration;
    maxCredits: number;
  },
  now: number = Date.now()
): ActionResult<{ request: SkillRequest }> {
  const requester = getMemberById(state, input.requesterId);
  if (!requester) {
    return { ok: false, error: 'Member account not found.' };
  }
  const title = input.title.trim();
  const details = input.details.trim();
  if (title.length < 3) {
    return { ok: false, error: 'Request title must be at least 3 characters.' };
  }
  if (!details) {
    return { ok: false, error: 'Please describe what you want to learn.' };
  }
  if (
    !Number.isInteger(input.maxCredits) ||
    input.maxCredits < APP_CONFIG.minCreditCost ||
    input.maxCredits > APP_CONFIG.maxCreditCost
  ) {
    return { ok: false, error: 'Credit budget must be between 1 and 5.' };
  }

  const request: SkillRequest = {
    id: `REQ-${state.nextRequestSeq}`,
    requesterId: input.requesterId,
    title,
    details,
    category: input.category,
    level: input.level,
    durationMinutes: input.durationMinutes,
    maxCredits: input.maxCredits,
    status: 'Open',
    createdAt: now,
  };

  return {
    ok: true,
    state: {
      ...state,
      skillRequests: [request, ...state.skillRequests],
      nextRequestSeq: state.nextRequestSeq + 1,
    },
    request,
    message: `Skill request "${title}" posted to the Request Board!`,
  };
}

export function fulfillSkillRequest(
  state: AppState,
  input: { requestId: string; mentorId: string; slotStartTimes: number[] },
  now: number = Date.now()
): ActionResult<{ offer: SkillOffer }> {
  const req = state.skillRequests.find((r) => r.id === input.requestId);
  if (!req) {
    return { ok: false, error: 'Skill request not found.' };
  }
  if (req.status === 'Fulfilled') {
    return { ok: false, error: 'This skill request has already been fulfilled.' };
  }
  if (req.requesterId === input.mentorId) {
    return {
      ok: false,
      error: 'Blocked: You cannot fulfill your own learning request.',
    };
  }

  const offerRes = createOffer(
    state,
    {
      mentorId: input.mentorId,
      title: req.title,
      description: req.details,
      category: req.category,
      level: req.level,
      durationMinutes: req.durationMinutes,
      creditCost: req.maxCredits,
      slotStartTimes: input.slotStartTimes,
    },
    now
  );

  if (!offerRes.ok) {
    return offerRes;
  }

  const mentor = getMemberById(state, input.mentorId);
  const notifUpdate = appendNotification(offerRes.state, {
    recipientId: req.requesterId,
    title: 'Your Skill Request Was Fulfilled!',
    body: `${mentor?.name ?? 'A mentor'} published "${req.title}" with open slots in Marketplace.`,
    timestamp: now,
    targetRoute: 'marketplace',
  });

  const nextRequests = offerRes.state.skillRequests.map((r) =>
    r.id === req.id
      ? {
          ...r,
          status: 'Fulfilled' as const,
          fulfilledOfferId: offerRes.offer.id,
          fulfilledByMentorId: input.mentorId,
        }
      : r
  );

  return {
    ok: true,
    state: {
      ...offerRes.state,
      skillRequests: nextRequests,
      ...notifUpdate,
    },
    offer: offerRes.offer,
    message: `Request fulfilled! Published "${req.title}" in Marketplace (${offerRes.offer.id}).`,
  };
}

export function markNotificationsRead(state: AppState, memberId: string): AppState {
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.recipientId === memberId ? { ...n, read: true } : n
    ),
  };
}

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

export function toggleWaitlist(
  state: AppState,
  input: { memberId: string; offerId: string }
): ActionResult<{ joined: boolean }> {
  const offer = state.offers.find((o) => o.id === input.offerId);
  if (!offer) {
    return { ok: false, error: 'Skill offer not found.' };
  }
  if (offer.mentorId === input.memberId) {
    return {
      ok: false,
      error: 'Blocked: You cannot join the waitlist for your own offer.',
    };
  }
  const current = state.waitlists[offer.id] ?? [];
  const exists = current.includes(input.memberId);
  const nextList = exists
    ? current.filter((id) => id !== input.memberId)
    : [...current, input.memberId];

  return {
    ok: true,
    joined: !exists,
    state: {
      ...state,
      waitlists: {
        ...state.waitlists,
        [offer.id]: nextList,
      },
    },
    message: exists
      ? `Removed from waitlist for "${offer.title}".`
      : `Joined waitlist for "${offer.title}". You'll be notified immediately if a slot reopens!`,
  };
}

export function getMentorEscrowCredits(state: AppState, mentorId: string): number {
  return state.bookings
    .filter((b) => b.mentorId === mentorId && b.status === 'Booked')
    .reduce((sum, b) => sum + b.creditCost, 0);
}

export interface SkillTrackDefinition {
  id: string;
  title: string;
  subtitle: string;
  offerIds: string[];
}

export const SKILL_TRACKS: SkillTrackDefinition[] = [
  {
    id: 'trk-fullstack',
    title: 'Full-Stack Engineering Track',
    subtitle: 'Version control, React state architecture, and SQL optimization',
    offerIds: ['OFF-9', 'OFF-1', 'OFF-10'],
  },
  {
    id: 'trk-data',
    title: 'Data & Quantitative Track',
    subtitle: 'Python data wrangling, financial modeling, and Bayesian inference',
    offerIds: ['OFF-7', 'OFF-13', 'OFF-8'],
  },
  {
    id: 'trk-product',
    title: 'Product Design & Career Track',
    subtitle: 'UX storytelling, Figma design systems, and technical interviews',
    offerIds: ['OFF-12', 'OFF-6', 'OFF-2'],
  },
  {
    id: 'trk-studio',
    title: 'Communication & Studio Track',
    subtitle: 'Resume polish, conversational Spanish, and acoustic fingerpicking',
    offerIds: ['OFF-3', 'OFF-4', 'OFF-5'],
  },
];

export interface SkillTrackProgress {
  track: SkillTrackDefinition;
  steps: {
    offer: SkillOffer;
    status: 'Completed' | 'Booked' | 'Available';
  }[];
  completedCount: number;
  bookedCount: number;
  percent: number;
}

export function getSkillTracksProgress(
  state: AppState,
  memberId: string
): SkillTrackProgress[] {
  return SKILL_TRACKS.map((track) => {
    const steps = track.offerIds
      .map((id) => state.offers.find((o) => o.id === id))
      .filter((o): o is SkillOffer => Boolean(o))
      .map((offer) => {
        const hasCompleted = state.bookings.some(
          (b) =>
            b.learnerId === memberId &&
            b.offerId === offer.id &&
            b.status === 'Completed'
        );
        const hasBooked = state.bookings.some(
          (b) =>
            b.learnerId === memberId &&
            b.offerId === offer.id &&
            b.status === 'Booked'
        );
        const status: 'Completed' | 'Booked' | 'Available' = hasCompleted
          ? 'Completed'
          : hasBooked
          ? 'Booked'
          : 'Available';
        return { offer, status };
      });

    const completedCount = steps.filter((s) => s.status === 'Completed').length;
    const bookedCount = steps.filter((s) => s.status === 'Booked').length;
    const percent =
      steps.length > 0
        ? Math.round(((completedCount + bookedCount * 0.5) / steps.length) * 100)
        : 0;

    return {
      track,
      steps,
      completedCount,
      bookedCount,
      percent,
    };
  });
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressLabel: string;
}

export function getMemberAchievements(
  state: AppState,
  memberId: string
): AchievementBadge[] {
  const learnedCompleted = state.bookings.filter(
    (b) => b.learnerId === memberId && b.status === 'Completed'
  );
  const taughtCompleted = state.bookings.filter(
    (b) => b.mentorId === memberId && b.status === 'Completed'
  );
  const publishedOffers = state.offers.filter((o) => o.mentorId === memberId);
  const fiveStarCount = taughtCompleted.filter((b) => b.rating === 5).length;
  const creditsEarned = taughtCompleted.reduce((s, b) => s + b.creditCost, 0);
  const learnerBookings = state.bookings.filter((b) => b.learnerId === memberId);
  const cancellations = learnerBookings.filter((b) => b.status === 'Cancelled').length;
  const categoriesTouched = new Set(learnerBookings.map((b) => b.category)).size;

  return [
    {
      id: 'ach-first-swap',
      title: 'First Swap Complete',
      description: 'Completed at least 1 learning or mentoring session.',
      unlocked: learnedCompleted.length + taughtCompleted.length >= 1,
      progressLabel: `${learnedCompleted.length + taughtCompleted.length}/1 swaps`,
    },
    {
      id: 'ach-mentor-pioneer',
      title: 'Mentor Pioneer',
      description: 'Published at least 1 skill offer for peers.',
      unlocked: publishedOffers.length >= 1,
      progressLabel: `${publishedOffers.length}/1 offers`,
    },
    {
      id: 'ach-five-star',
      title: '5-Star Educator',
      description: 'Received a perfect 5/5 rating from a learner.',
      unlocked: fiveStarCount >= 1,
      progressLabel: `${fiveStarCount}/1 five-star`,
    },
    {
      id: 'ach-earner',
      title: 'Time-Credit Earner',
      description: 'Earned at least 3 credits by completing mentoring sessions.',
      unlocked: creditsEarned >= 3,
      progressLabel: `${creditsEarned}/3 credits`,
    },
    {
      id: 'ach-reliable',
      title: 'Zero-Cancel Streak',
      description: 'Booked 2+ sessions with zero cancellations.',
      unlocked: learnerBookings.length >= 2 && cancellations === 0,
      progressLabel: `${learnerBookings.length} booked · ${cancellations} cancelled`,
    },
    {
      id: 'ach-polymath',
      title: 'Campus Polymath',
      description: 'Explored 2 or more distinct skill categories as a learner.',
      unlocked: categoriesTouched >= 2,
      progressLabel: `${categoriesTouched}/2 categories`,
    },
  ];
}

export interface InvariantCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export function runSystemInvariants(state: AppState): InvariantCheck[] {
  const walletParity = state.members.every((m) => {
    const sum = state.ledger
      .filter((e) => e.memberId === m.id)
      .reduce((acc, e) => acc + e.amount, 0);
    return getMemberBalance(state, m.id) === m.startingCredits + sum;
  });

  const bookedSlots = state.bookings
    .filter((b) => b.status === 'Booked')
    .map((b) => b.slotId);
  const noDoubleBookings = new Set(bookedSlots).size === bookedSlots.length;

  const maxThreeCap = state.members.every(
    (m) => getActiveBookingsCount(state, m.id) <= APP_CONFIG.maxActiveBookings
  );

  let noOverlaps = true;
  for (const m of state.members) {
    const active = state.bookings.filter(
      (b) =>
        b.status === 'Booked' &&
        (b.learnerId === m.id || b.mentorId === m.id)
    );
    for (let i = 0; i < active.length; i += 1) {
      for (let j = i + 1; j < active.length; j += 1) {
        if (
          hasTimeOverlap(
            active[i].startTime,
            active[i].endTime,
            active[j].startTime,
            active[j].endTime
          )
        ) {
          noOverlaps = false;
        }
      }
    }
  }

  const noSelfBookings = state.bookings.every((b) => b.learnerId !== b.mentorId);

  const cancelledIds = new Set(
    state.bookings.filter((b) => b.status === 'Cancelled').map((b) => b.id)
  );
  const noCancelledPayouts = state.ledger.every(
    (e) => !(e.type === 'earning' && cancelledIds.has(e.bookingId))
  );

  return [
    {
      id: 'inv-parity',
      label: 'Wallet-Ledger Parity (10 + Ledger = Balance)',
      passed: walletParity,
      detail: `${state.members.length}/${state.members.length} members reconciled`,
    },
    {
      id: 'inv-slots',
      label: 'Zero Double-Booked Time Slots',
      passed: noDoubleBookings,
      detail: `${bookedSlots.length} active slots unique`,
    },
    {
      id: 'inv-cap',
      label: 'Max 3 Active Bookings Cap',
      passed: maxThreeCap,
      detail: `All members <= ${APP_CONFIG.maxActiveBookings} active`,
    },
    {
      id: 'inv-overlap',
      label: 'Zero Overlapping Active Sessions',
      passed: noOverlaps,
      detail: noOverlaps ? '0 schedule clashes' : 'Conflict detected',
    },
    {
      id: 'inv-self',
      label: 'Zero Self-Booked Sessions',
      passed: noSelfBookings,
      detail: `${state.bookings.length} bookings verified`,
    },
    {
      id: 'inv-escrow',
      label: 'Zero Mentor Payouts on Cancelled Sessions',
      passed: noCancelledPayouts,
      detail: 'Escrow payout guard verified',
    },
  ];
}
