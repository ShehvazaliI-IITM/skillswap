import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  Clock,
  Code2,
  ListChecks,
  MessageSquare,
  NotebookPen,
  Plus,
  Send,
  Star,
} from 'lucide-react';
import {
  getMemberById,
  previewCancellationRefund,
} from '../engine/skillswapEngine';
import type { AppState } from '../types';
import { formatDateTime, formatTimeRange } from '../utils/formatters';

interface SessionRoomViewProps {
  state: AppState;
  bookingId: string;
  onBack: () => void;
  onSendMessage: (bookingId: string, text: string) => boolean;
  onSaveNotes: (bookingId: string, notes: string) => void;
  onSaveScratchpad: (bookingId: string, code: string) => void;
  onAddChecklistItem: (bookingId: string, label: string) => boolean;
  onToggleChecklistItem: (bookingId: string, itemId: string) => void;
  onCancelBooking: (bookingId: string) => void;
  onCompleteBooking: (bookingId: string) => void;
  onRateBooking: (bookingId: string, rating: number, reviewNote?: string) => boolean;
}

function formatLiveCountdown(diffMs: number): string {
  const abs = Math.abs(diffMs);
  const totalSec = Math.floor(abs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${hours}h ${pad(mins)}m ${pad(secs)}s`;
}

export function SessionRoomView({
  state,
  bookingId,
  onBack,
  onSendMessage,
  onSaveNotes,
  onSaveScratchpad,
  onAddChecklistItem,
  onToggleChecklistItem,
  onCancelBooking,
  onCompleteBooking,
  onRateBooking,
}: SessionRoomViewProps) {
  const [liveNow, setLiveNow] = useState<number>(() => Date.now());
  const booking = state.bookings.find((b) => b.id === bookingId);

  const [workspaceTab, setWorkspaceTab] = useState<'notes' | 'code' | 'checklist'>(
    'notes'
  );
  const [draftMsg, setDraftMsg] = useState('');
  const [draftNotes, setDraftNotes] = useState(
    () => state.sessionNotes[bookingId] ?? ''
  );
  const [draftCode, setDraftCode] = useState(
    () => state.sessionScratchpads[bookingId] ?? ''
  );
  const [newTaskLabel, setNewTaskLabel] = useState('');
  const [draftRating, setDraftRating] = useState(0);
  const [draftReview, setDraftReview] = useState('');

  useEffect(() => {
    setDraftNotes(state.sessionNotes[bookingId] ?? '');
    setDraftCode(state.sessionScratchpads[bookingId] ?? '');
  }, [bookingId, state.sessionNotes, state.sessionScratchpads]);

  useEffect(() => {
    const t = window.setInterval(() => setLiveNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  if (!booking) {
    return (
      <div className="card page-transition empty-state">
        <h3>Session Room Not Found</h3>
        <p>Could not find booking {bookingId}.</p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onBack}
          style={{ marginTop: 10 }}
        >
          Back to My Sessions
        </button>
      </div>
    );
  }

  const mentor = getMemberById(state, booking.mentorId);
  const learner = getMemberById(state, booking.learnerId);
  const isMentor = state.activeMemberId === booking.mentorId;
  const isLearner = state.activeMemberId === booking.learnerId;
  const isParticipant = isMentor || isLearner;

  const messages = state.sessionMessages
    .filter((m) => m.bookingId === booking.id)
    .sort((a, b) => a.timestamp - b.timestamp);

  const checklist = state.sessionChecklists[booking.id] ?? [];
  const msToStart = booking.startTime - liveNow;
  const hasStarted = liveNow >= booking.startTime;
  const totalDurationMs = Math.max(1, booking.endTime - booking.startTime);
  const elapsedPct = hasStarted
    ? Math.min(100, Math.round(((liveNow - booking.startTime) / totalDurationMs) * 100))
    : 0;
  const refundInfo = previewCancellationRefund(booking, liveNow);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onSendMessage(booking.id, draftMsg);
    if (ok) setDraftMsg('');
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onAddChecklistItem(booking.id, newTaskLabel);
    if (ok) setNewTaskLabel('');
  };

  return (
    <section aria-label="Peer Session Room" className="page-transition">
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="section-header" style={{ marginBottom: 10 }}>
          <div>
            <div className="badges-row" style={{ marginBottom: 8 }}>
              <span className="badge badge-neutral tabular">{booking.id}</span>
              <span className="badge badge-primary">{booking.category}</span>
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
              <span className="badge badge-warning tabular">
                {booking.creditCost} credits
              </span>
            </div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>
              {booking.skillTitle}
            </h2>
            <p className="section-subtitle">
              Mentor: <strong>{mentor?.name}</strong> · Learner:{' '}
              <strong>{learner?.name}</strong> ·{' '}
              {formatTimeRange(booking.startTime, booking.endTime)}
            </p>
          </div>

          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={15} />
            Back
          </button>
        </div>

        {/* Live Timer & Quick Actions Strip */}
        <div
          style={{
            padding: '14px 16px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--surface-alt)',
            border: '1px solid var(--border)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Clock
                size={20}
                color={hasStarted ? 'var(--success)' : 'var(--primary)'}
              />
              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {booking.status === 'Completed'
                    ? 'SESSION COMPLETED'
                    : booking.status === 'Cancelled'
                    ? 'SESSION CANCELLED'
                    : hasStarted
                    ? 'LIVE / IN PROGRESS'
                    : 'COUNTDOWN TO START'}
                </div>
                <div className="tabular" style={{ fontWeight: 800, fontSize: '1.1rem' }}>
                  {booking.status === 'Booked'
                    ? hasStarted
                      ? `Started ${formatLiveCountdown(msToStart)} ago (${elapsedPct}%)`
                      : `Starts in ${formatLiveCountdown(msToStart)}`
                    : booking.status}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {booking.status === 'Booked' && isMentor && (
                <button
                  type="button"
                  className={`btn btn-sm ${
                    hasStarted ? 'btn-success' : 'btn-secondary'
                  }`}
                  onClick={() => onCompleteBooking(booking.id)}
                >
                  <CheckCircle2 size={15} />
                  Mark Session Completed
                </button>
              )}

              {booking.status === 'Booked' && isLearner && (
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={() => onCancelBooking(booking.id)}
                >
                  Cancel ({refundInfo.isFullRefund ? '100%' : '50%'} refund:{' '}
                  {refundInfo.refundAmount} cr)
                </button>
              )}
            </div>
          </div>

          {booking.status === 'Booked' && hasStarted && (
            <div
              style={{
                marginTop: 10,
                height: 6,
                borderRadius: 999,
                background: 'var(--surface)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${elapsedPct}%`,
                  height: '100%',
                  background:
                    'linear-gradient(90deg, var(--primary), var(--secondary-accent))',
                  transition: 'width 0.5s ease',
                }}
              />
            </div>
          )}
        </div>

        {booking.status === 'Completed' && isLearner && (
          <div className="rating-box" style={{ marginTop: 14 }}>
            {typeof booking.rating === 'number' ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <strong>Your Rating:</strong>
                <span className="rating-chip tabular">
                  <Star size={15} fill="currentColor" /> {booking.rating}/5
                </span>
                {booking.reviewNote && (
                  <span style={{ color: 'var(--text-secondary)' }}>
                    — &ldquo;{booking.reviewNote}&rdquo;
                  </span>
                )}
              </div>
            ) : (
              <div>
                <div style={{ fontWeight: 700, marginBottom: 8 }}>
                  Rate this completed session (1–5 stars)
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <div className="stars-row">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`star-btn ${s <= draftRating ? 'filled' : ''}`}
                        onClick={() => setDraftRating(s)}
                        aria-label={`Rate ${s} stars`}
                      >
                        <Star
                          size={20}
                          fill={s <= draftRating ? 'currentColor' : 'none'}
                        />
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    className="input"
                    style={{ flex: '1 1 200px' }}
                    placeholder="Share quick feedback..."
                    value={draftReview}
                    onChange={(e) => setDraftReview(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onRateBooking(booking.id, draftRating, draftReview)}
                  >
                    Submit Rating
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Collaborative Workspace + Chat */}
      <div className="mentor-grid">
        <div className="card">
          <div className="section-header" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${
                  workspaceTab === 'notes' ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => setWorkspaceTab('notes')}
              >
                <NotebookPen size={14} />
                Agenda &amp; Notes
              </button>
              <button
                type="button"
                className={`btn btn-sm ${
                  workspaceTab === 'code' ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => setWorkspaceTab('code')}
              >
                <Code2 size={14} />
                Scratchpad
              </button>
              <button
                type="button"
                className={`btn btn-sm ${
                  workspaceTab === 'checklist' ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => setWorkspaceTab('checklist')}
              >
                <ListChecks size={14} />
                Checklist ({checklist.filter((c) => c.done).length}/
                {checklist.length})
              </button>
            </div>
          </div>

          {workspaceTab === 'notes' && (
            <div>
              <textarea
                rows={9}
                className="textarea"
                placeholder="Write session goals, links, or takeaway notes..."
                value={draftNotes}
                disabled={!isParticipant}
                onChange={(e) => setDraftNotes(e.target.value)}
              />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 10,
                }}
              >
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {isParticipant
                    ? 'Shared between mentor & learner'
                    : 'Switch to mentor or learner to edit'}
                </span>
                {isParticipant && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onSaveNotes(booking.id, draftNotes)}
                  >
                    Save Notes
                  </button>
                )}
              </div>
            </div>
          )}

          {workspaceTab === 'code' && (
            <div>
              <textarea
                rows={9}
                className="code-editor"
                placeholder="// Paste code snippets, math formulas, tabs, or exercises..."
                value={draftCode}
                disabled={!isParticipant}
                onChange={(e) => setDraftCode(e.target.value)}
              />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 10,
                }}
              >
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Monospace snippet &amp; exercise pad
                </span>
                {isParticipant && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onSaveScratchpad(booking.id, draftCode)}
                  >
                    Sync Scratchpad
                  </button>
                )}
              </div>
            </div>
          )}

          {workspaceTab === 'checklist' && (
            <div>
              <div className="slot-pills" style={{ marginTop: 0, marginBottom: 12 }}>
                {checklist.length === 0 ? (
                  <div
                    style={{
                      padding: 18,
                      textAlign: 'center',
                      color: 'var(--text-muted)',
                      fontSize: '0.84rem',
                      background: 'var(--surface-alt)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    No checklist items yet. Add prep steps below.
                  </div>
                ) : (
                  checklist.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="slot-pill-item"
                      disabled={!isParticipant}
                      onClick={() => onToggleChecklistItem(booking.id, item.id)}
                      style={{
                        cursor: isParticipant ? 'pointer' : 'default',
                        textAlign: 'left',
                        width: '100%',
                        justifyContent: 'flex-start',
                      }}
                    >
                      <CheckSquare
                        size={16}
                        color={item.done ? 'var(--success)' : 'var(--text-muted)'}
                      />
                      <span
                        style={{
                          textDecoration: item.done ? 'line-through' : 'none',
                          color: item.done ? 'var(--text-muted)' : 'var(--text)',
                        }}
                      >
                        {item.label}
                      </span>
                    </button>
                  ))
                )}
              </div>

              {isParticipant && (
                <form onSubmit={handleAddTask} style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="input"
                    placeholder="Add a prep or milestone task..."
                    value={newTaskLabel}
                    onChange={(e) => setNewTaskLabel(e.target.value)}
                  />
                  <button type="submit" className="btn btn-secondary btn-sm">
                    <Plus size={15} /> Add
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Peer Chat Thread */}
        <div className="card">
          <div className="section-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessageSquare size={18} color="var(--secondary-accent)" />
              <h3 className="section-title" style={{ fontSize: '1.04rem' }}>
                Session Chat ({messages.length})
              </h3>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              maxHeight: 280,
              overflowY: 'auto',
              padding: 12,
              borderRadius: 'var(--radius-md)',
              background: 'var(--surface-alt)',
              border: '1px solid var(--border)',
              marginBottom: 12,
            }}
          >
            {messages.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  padding: '24px 8px',
                  fontSize: '0.86rem',
                }}
              >
                No messages yet. Say hello or share prep material!
              </div>
            ) : (
              messages.map((msg) => {
                const sender = getMemberById(state, msg.senderId);
                const isMine = msg.senderId === state.activeMemberId;
                return (
                  <div
                    key={msg.id}
                    style={{
                      alignSelf: isMine ? 'flex-end' : 'flex-start',
                      maxWidth: '82%',
                      padding: '9px 12px',
                      borderRadius: 12,
                      background: isMine ? 'var(--primary-soft)' : 'var(--surface)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        marginBottom: 2,
                      }}
                    >
                      {sender?.name} · {formatDateTime(msg.timestamp)}
                    </div>
                    <div style={{ fontSize: '0.88rem' }}>{msg.text}</div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSend} style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="input"
              placeholder={
                isParticipant
                  ? 'Write a message to your peer...'
                  : 'Switch to mentor or learner to chat'
              }
              disabled={!isParticipant}
              value={draftMsg}
              onChange={(e) => setDraftMsg(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!isParticipant}
            >
              <Send size={15} />
              Send
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
