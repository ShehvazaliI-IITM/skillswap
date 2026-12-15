import { describe, expect, it } from 'vitest';
import { createSeedState } from '../data/seedData';
import {
  bookSession,
  cancelBooking,
  completeBooking,
  createMember,
  createOffer,
  createSkillRequest,
  findOverlappingBooking,
  fulfillSkillRequest,
  getActiveBookingsCount,
  getMemberAchievements,
  getMemberBalance,
  getMentorEscrowCredits,
  getOfferStats,
  getSkillTracksProgress,
  rateBooking,
  runSystemInvariants,
  sendSessionMessage,
  toggleBookmark,
  toggleWaitlist,
  updateSessionNotes,
} from './skillswapEngine';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

describe('SkillSwap core business engine', () => {
  it('reconciles every seeded member balance with startingCredits + ledger', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);

    expect(state.offers.length).toBeGreaterThanOrEqual(12);
    expect(getMemberBalance(state, 'mem-aarav')).toBe(10);
    expect(getMemberBalance(state, 'mem-maya')).toBe(4);
    expect(getMemberBalance(state, 'mem-daniel')).toBe(5);
    expect(getActiveBookingsCount(state, 'mem-daniel')).toBe(3);

    // Every member balance matches startingCredits + sum of ledger entries
    for (const member of state.members) {
      const sum = state.ledger
        .filter((e) => e.memberId === member.id)
        .reduce((acc, e) => acc + e.amount, 0);
      expect(getMemberBalance(state, member.id)).toBe(10 + sum);
    }
  });

  it('Scenario 1: books a 3-credit session with 10 credits -> balance becomes 7 with ledger entry', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);

    // OFF-7 costs 3 credits and has open slot OFF-7-S1
    const res = bookSession(
      state,
      { learnerId: 'mem-aarav', offerId: 'OFF-7', slotId: 'OFF-7-S1' },
      now
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.booking.id).toMatch(/^SS-\d+$/);
    expect(getMemberBalance(res.state, 'mem-aarav')).toBe(7);

    const latestLedger = res.state.ledger[res.state.ledger.length - 1];
    expect(latestLedger.type).toBe('booking');
    expect(latestLedger.amount).toBe(-3);
    expect(latestLedger.bookingId).toBe(res.booking.id);

    // Mentor (Leo) has NOT received credits yet at booking time
    expect(getMemberBalance(res.state, 'mem-leo')).toBe(
      getMemberBalance(state, 'mem-leo')
    );
  });

  it('Scenario 2: blocks booking a 5-credit session with 4 credits', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);
    expect(getMemberBalance(state, 'mem-maya')).toBe(4);

    // OFF-8 costs 5 credits
    const res = bookSession(
      state,
      { learnerId: 'mem-maya', offerId: 'OFF-8', slotId: 'OFF-8-S1' },
      now
    );
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toMatch(/not enough credits/i);
  });

  it('Scenario 3: blocks booking your own offer', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);

    const res = bookSession(
      state,
      { learnerId: 'mem-aarav', offerId: 'OFF-1', slotId: 'OFF-1-S1' },
      now
    );
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toMatch(/own skill offer/i);
  });

  it('Scenario 4: blocks booking a slot already taken or in the past, and flags Fully Booked offers', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);

    // OFF-4 is Fully Booked (0 open slots)
    expect(getOfferStats(state, 'OFF-4', now).isFullyBooked).toBe(true);

    // OFF-4-S1 is already booked by Daniel
    const takenRes = bookSession(
      state,
      { learnerId: 'mem-aarav', offerId: 'OFF-4', slotId: 'OFF-4-S1' },
      now
    );
    expect(takenRes.ok).toBe(false);
    if (!takenRes.ok) {
      expect(takenRes.error).toMatch(/already been booked/i);
    }

    // OFF-2-S0 is in the past
    const pastRes = bookSession(
      state,
      { learnerId: 'mem-aarav', offerId: 'OFF-2', slotId: 'OFF-2-S0' },
      now
    );
    expect(pastRes.ok).toBe(false);
    if (!pastRes.ok) {
      expect(pastRes.error).toMatch(/already been booked|past/i);
    }
  });

  it('Scenario 5: blocks booking a 4th active session when learner holds 3 active bookings', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);
    expect(getActiveBookingsCount(state, 'mem-daniel')).toBe(3);

    const res = bookSession(
      state,
      { learnerId: 'mem-daniel', offerId: 'OFF-9', slotId: 'OFF-9-S1' },
      now
    );
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toMatch(/booking limit reached/i);
  });

  it('Scenario 6: blocks overlapping session times', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);

    // Elena books OFF-1-S1 at overlapSlotStart
    const first = bookSession(
      state,
      { learnerId: 'mem-elena', offerId: 'OFF-1', slotId: 'OFF-1-S1' },
      now
    );
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    // Elena tries to book OFF-5-S2 at the exact same overlapSlotStart
    const second = bookSession(
      first.state,
      { learnerId: 'mem-elena', offerId: 'OFF-5', slotId: 'OFF-5-S2' },
      now
    );
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toMatch(/time overlap/i);
  });

  it('Scenarios 7 & 8: cancellation applies 2-hour rule with floor rounding and reopens slot', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);

    // SS-1002 is 5 hours before start, cost 3 -> full refund of 3
    const fullCancel = cancelBooking(
      state,
      { memberId: 'mem-maya', bookingId: 'SS-1002' },
      now
    );
    expect(fullCancel.ok).toBe(true);
    if (!fullCancel.ok) return;
    expect(fullCancel.isFullRefund).toBe(true);
    expect(fullCancel.refundAmount).toBe(3);
    expect(getMemberBalance(fullCancel.state, 'mem-maya')).toBe(7);

    // Slot OFF-2-S1 should be reopened
    const reopenedSlot = fullCancel.state.offers
      .find((o) => o.id === 'OFF-2')
      ?.slots.find((s) => s.id === 'OFF-2-S1');
    expect(reopenedSlot?.bookedByBookingId).toBeNull();

    // SS-1001 is 65m (<2h) before start, cost 3 -> 50% rounded down = 1 credit
    const partialCancel = cancelBooking(
      fullCancel.state,
      { memberId: 'mem-maya', bookingId: 'SS-1001' },
      now
    );
    expect(partialCancel.ok).toBe(true);
    if (!partialCancel.ok) return;
    expect(partialCancel.isFullRefund).toBe(false);
    expect(partialCancel.refundAmount).toBe(1);
    expect(getMemberBalance(partialCancel.state, 'mem-maya')).toBe(8);
  });

  it('Scenario 9: blocks cancelling a Completed session', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);

    const res = cancelBooking(
      state,
      { memberId: 'mem-leo', bookingId: 'SS-1010' },
      now
    );
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toMatch(/completed sessions cannot be cancelled/i);
  });

  it('Scenarios 10 & 11: mentor cannot complete before start or on cancelled, but earns credits after start', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);

    // SS-1002 starts 5 hours in the future -> blocked
    const earlyRes = completeBooking(
      state,
      { mentorId: 'mem-sofia', bookingId: 'SS-1002' },
      now
    );
    expect(earlyRes.ok).toBe(false);

    // SS-1008 is Cancelled -> blocked
    const cancelledRes = completeBooking(
      state,
      { mentorId: 'mem-sofia', bookingId: 'SS-1008' },
      now
    );
    expect(cancelledRes.ok).toBe(false);

    // SS-1007 started 45m ago -> allowed, credits Sofia +3
    const beforeSofia = getMemberBalance(state, 'mem-sofia');
    const validRes = completeBooking(
      state,
      { mentorId: 'mem-sofia', bookingId: 'SS-1007' },
      now
    );
    expect(validRes.ok).toBe(true);
    if (!validRes.ok) return;
    expect(getMemberBalance(validRes.state, 'mem-sofia')).toBe(beforeSofia + 3);
  });

  it('Scenario 12: allows rating a completed session once and blocks second rating', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);

    // SS-1010 is Completed for Leo and belongs to OFF-3 (currently has one 5-star rating)
    const firstRate = rateBooking(
      state,
      { learnerId: 'mem-leo', bookingId: 'SS-1010', rating: 4 },
      now
    );
    expect(firstRate.ok).toBe(true);
    if (!firstRate.ok) return;

    const stats = getOfferStats(firstRate.state, 'OFF-3', now);
    expect(stats.ratingCount).toBe(2);
    expect(stats.averageRating).toBe(4.5);

    const secondRate = rateBooking(
      firstRate.state,
      { learnerId: 'mem-leo', bookingId: 'SS-1010', rating: 1 },
      now
    );
    expect(secondRate.ok).toBe(false);
    if (secondRate.ok) return;
    expect(secondRate.error).toMatch(/already rated/i);
  });

  it('Scenario 13: rejects creating an offer with no time slot or invalid fields', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);

    const noSlots = createOffer(
      state,
      {
        mentorId: 'mem-aarav',
        title: 'Rust Ownership Workshop',
        description: 'Borrow checker deep dive',
        category: 'Programming',
        level: 'Intermediate',
        durationMinutes: 60,
        creditCost: 3,
        slotStartTimes: [],
      },
      now
    );
    expect(noSlots.ok).toBe(false);

    const validOffer = createOffer(
      state,
      {
        mentorId: 'mem-aarav',
        title: 'Rust Ownership Workshop',
        description: 'Borrow checker deep dive',
        category: 'Programming',
        level: 'Intermediate',
        durationMinutes: 60,
        creditCost: 3,
        slotStartTimes: [now + 4 * HOUR],
      },
      now
    );
    expect(validOffer.ok).toBe(true);
  });

  it('supports creating new members with 10 credits, bookmarks, session room notes/chat, and fulfilling skill requests', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);

    // Create new member
    const memberRes = createMember(state, {
      name: 'Riya Sharma',
      major: 'AI & Robotics',
    });
    expect(memberRes.ok).toBe(true);
    if (!memberRes.ok) return;
    expect(getMemberBalance(memberRes.state, memberRes.member.id)).toBe(10);

    // Bookmarks
    const bookmarked = toggleBookmark(memberRes.state, {
      memberId: memberRes.member.id,
      offerId: 'OFF-1',
    });
    expect(bookmarked.bookmarks[memberRes.member.id]).toContain('OFF-1');

    // Session room chat & notes (participant vs non-participant)
    const chatRes = sendSessionMessage(
      bookmarked,
      { bookingId: 'SS-1001', senderId: 'mem-maya', text: 'Ready for guitar!' },
      now
    );
    expect(chatRes.ok).toBe(true);
    if (!chatRes.ok) return;
    expect(
      chatRes.state.notifications.some(
        (n) => n.recipientId === 'mem-daniel' && n.title.includes('SS-1001')
      )
    ).toBe(true);

    const notesRes = updateSessionNotes(chatRes.state, {
      bookingId: 'SS-1001',
      memberId: 'mem-daniel',
      notes: 'Chord chart attached',
    });
    expect(notesRes.ok).toBe(true);
    if (!notesRes.ok) return;
    expect(notesRes.state.sessionNotes['SS-1001']).toBe('Chord chart attached');

    // Skill requests: post and fulfill (blocking self-fulfillment)
    const reqRes = createSkillRequest(
      notesRes.state,
      {
        requesterId: memberRes.member.id,
        title: 'GraphQL API Design',
        details: 'Schemas and resolvers walkthrough',
        category: 'Programming',
        level: 'Intermediate',
        durationMinutes: 60,
        maxCredits: 3,
      },
      now
    );
    expect(reqRes.ok).toBe(true);
    if (!reqRes.ok) return;

    const selfFulfill = fulfillSkillRequest(
      reqRes.state,
      {
        requestId: reqRes.request.id,
        mentorId: memberRes.member.id,
        slotStartTimes: [now + 5 * HOUR],
      },
      now
    );
    expect(selfFulfill.ok).toBe(false);

    const validFulfill = fulfillSkillRequest(
      reqRes.state,
      {
        requestId: reqRes.request.id,
        mentorId: 'mem-aarav',
        slotStartTimes: [now + 5 * HOUR],
      },
      now
    );
    expect(validFulfill.ok).toBe(true);
    if (!validFulfill.ok) return;
    const updatedReq = validFulfill.state.skillRequests.find(
      (r) => r.id === reqRes.request.id
    );
    expect(updatedReq?.status).toBe('Fulfilled');
  });

  it('supports waitlist alerts on slot reopening, escrow tracking, clash detection, skill tracks, badges, and invariants', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    const state = createSeedState(now);

    // Aarav is waitlisted on OFF-4 (booked by Daniel SS-1004 & Leo SS-1009)
    expect(state.waitlists['OFF-4']).toContain('mem-aarav');
    const toggleOff = toggleWaitlist(state, { memberId: 'mem-elena', offerId: 'OFF-4' });
    expect(toggleOff.ok).toBe(true);
    if (!toggleOff.ok) return;
    expect(toggleOff.joined).toBe(true);

    // Cancel SS-1004 (Daniel) -> should notify Aarav & Elena on waitlist!
    const cancelled = cancelBooking(
      toggleOff.state,
      { memberId: 'mem-daniel', bookingId: 'SS-1004' },
      now
    );
    expect(cancelled.ok).toBe(true);
    if (!cancelled.ok) return;
    expect(
      cancelled.state.notifications.some(
        (n) =>
          n.recipientId === 'mem-aarav' &&
          n.title.includes('Waitlist Alert')
      )
    ).toBe(true);

    // Mentor Escrow Credits for Sofia (SS-1002 = 3 cr, SS-1007 = 3 cr, SS-1009 = 1 cr -> 7 cr)
    expect(getMentorEscrowCredits(cancelled.state, 'mem-sofia')).toBe(7);

    // Proactive overlap detection for Maya (SS-1002 starts now + 5h)
    const overlap = findOverlappingBooking(
      cancelled.state,
      'mem-maya',
      now + 5 * HOUR,
      now + 6 * HOUR
    );
    expect(overlap?.id).toBe('SS-1002');

    // Skill tracks & achievements & invariants
    const tracks = getSkillTracksProgress(cancelled.state, 'mem-leo');
    expect(tracks.length).toBeGreaterThanOrEqual(4);
    const badges = getMemberAchievements(cancelled.state, 'mem-sofia');
    expect(badges.some((b) => b.id === 'ach-five-star' && b.unlocked)).toBe(true);

    const invariants = runSystemInvariants(cancelled.state);
    expect(invariants.every((inv) => inv.passed)).toBe(true);
  });
});
