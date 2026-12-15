export type Category =
  | 'Programming'
  | 'Languages'
  | 'Music'
  | 'Design'
  | 'Academics'
  | 'Career';

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type SessionDuration = 30 | 60;

export type BookingStatus = 'Booked' | 'Completed' | 'Cancelled';

export type LedgerEntryType = 'booking' | 'refund' | 'earning';

export interface Member {
  id: string;
  name: string;
  major: string;
  bio: string;
  avatarInitials: string;
  avatarColor: string;
  startingCredits: number;
}

export interface TimeSlot {
  id: string;
  offerId: string;
  startTime: number;
  endTime: number;
  bookedByBookingId: string | null;
}

export interface SkillOffer {
  id: string;
  mentorId: string;
  title: string;
  description: string;
  category: Category;
  level: SkillLevel;
  durationMinutes: SessionDuration;
  creditCost: number;
  slots: TimeSlot[];
  createdAt: number;
}

export interface Booking {
  id: string;
  offerId: string;
  slotId: string;
  mentorId: string;
  learnerId: string;
  skillTitle: string;
  category: Category;
  startTime: number;
  endTime: number;
  durationMinutes: SessionDuration;
  creditCost: number;
  status: BookingStatus;
  createdAt: number;
  cancelledAt?: number;
  refundAmount?: number;
  completedAt?: number;
  rating?: number;
  reviewNote?: string;
  ratedAt?: number;
}

export interface LedgerEntry {
  id: string;
  memberId: string;
  type: LedgerEntryType;
  amount: number;
  timestamp: number;
  bookingId: string;
  offerId: string;
  skillTitle: string;
  description: string;
}

export interface AppState {
  members: Member[];
  offers: SkillOffer[];
  bookings: Booking[];
  ledger: LedgerEntry[];
  nextBookingSeq: number;
  nextOfferSeq: number;
  nextLedgerSeq: number;
  activeMemberId: string;
}

export type ActionResult<T = object> =
  | ({ ok: true; state: AppState; message: string } & T)
  | { ok: false; error: string };
