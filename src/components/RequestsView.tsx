import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lightbulb,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../config';
import {
  CATEGORIES,
  SESSION_DURATIONS,
  SKILL_LEVELS,
  getMemberById,
} from '../engine/skillswapEngine';
import type {
  AppState,
  Category,
  SessionDuration,
  SkillLevel,
  SkillRequest,
} from '../types';
import {
  formatRelativeTime,
  formatTimeRange,
  toLocalDateTimeInputValue,
} from '../utils/formatters';

interface RequestsViewProps {
  state: AppState;
  now: number;
  onCreateRequest: (input: {
    title: string;
    details: string;
    category: Category;
    level: SkillLevel;
    durationMinutes: SessionDuration;
    maxCredits: number;
  }) => boolean;
  onFulfillRequest: (requestId: string, slotStartTimes: number[]) => boolean;
  onGoToMarketplace: () => void;
}

export function RequestsView({
  state,
  now,
  onCreateRequest,
  onFulfillRequest,
  onGoToMarketplace,
}: RequestsViewProps) {
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [category, setCategory] = useState<Category>('Programming');
  const [level, setLevel] = useState<SkillLevel>('Beginner');
  const [durationMinutes, setDurationMinutes] = useState<SessionDuration>(60);
  const [maxCredits, setMaxCredits] = useState('3');
  const [formError, setFormError] = useState<string | null>(null);

  const [fulfillingReq, setFulfillingReq] = useState<SkillRequest | null>(null);
  const [slotInput, setSlotInput] = useState(() =>
    toLocalDateTimeInputValue(now + 4 * 60 * 60 * 1000)
  );
  const [slotStarts, setSlotStarts] = useState<number[]>([]);
  const [fulfillError, setFulfillError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = Number(maxCredits);
    if (!Number.isInteger(parsed)) {
      setFormError('Credit budget must be a whole number from 1 to 5.');
      return;
    }
    const ok = onCreateRequest({
      title,
      details,
      category,
      level,
      durationMinutes,
      maxCredits: parsed,
    });
    if (ok) {
      setTitle('');
      setDetails('');
      setMaxCredits('3');
    }
  };

  const addFulfillSlot = (ts: number) => {
    setFulfillError(null);
    if (!Number.isFinite(ts) || ts <= Date.now()) {
      setFulfillError('Please choose a valid future date & time.');
      return;
    }
    if (!slotStarts.includes(ts)) {
      setSlotStarts((prev) => [...prev, ts].sort((a, b) => a - b));
    }
  };

  const handleConfirmFulfill = () => {
    if (!fulfillingReq) return;
    setFulfillError(null);
    const ok = onFulfillRequest(fulfillingReq.id, slotStarts);
    if (ok) {
      setFulfillingReq(null);
      setSlotStarts([]);
    } else {
      setFulfillError('Could not publish offer. Check your slots and try again.');
    }
  };

  return (
    <section aria-label="Skill Request Board" className="page-transition">
      <div className="mentor-grid">
        {/* Left: Post a Request */}
        <div className="card">
          <div className="section-header">
            <div>
              <h2 className="section-title">Post a Learning Request</h2>
              <p className="section-subtitle">
                Can&apos;t find a skill in Marketplace? Ask peers to teach it!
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
              <label htmlFor="req-title">Skill You Want to Learn</label>
              <input
                id="req-title"
                type="text"
                className="input"
                placeholder="e.g. Dynamic Programming Patterns"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="field" style={{ marginBottom: 12 }}>
              <label htmlFor="req-details">Details / Goals</label>
              <textarea
                id="req-details"
                rows={3}
                className="textarea"
                placeholder="Describe what topics or problems you want help with..."
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              />
            </div>

            <div className="form-grid-2" style={{ marginBottom: 12 }}>
              <div className="field">
                <label htmlFor="req-cat">Category</label>
                <select
                  id="req-cat"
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
                <label htmlFor="req-lvl">Level</label>
                <select
                  id="req-lvl"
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

            <div className="form-grid-2" style={{ marginBottom: 16 }}>
              <div className="field">
                <label htmlFor="req-dur">Preferred Duration</label>
                <select
                  id="req-dur"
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
                <label htmlFor="req-budget">Credit Budget (1–5)</label>
                <input
                  id="req-budget"
                  type="number"
                  min={APP_CONFIG.minCreditCost}
                  max={APP_CONFIG.maxCreditCost}
                  className="input"
                  value={maxCredits}
                  onChange={(e) => setMaxCredits(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
            >
              <Lightbulb size={16} />
              Post Skill Request
            </button>
          </form>
        </div>

        {/* Right: Community Requests */}
        <div className="card">
          <div className="section-header">
            <div>
              <h2 className="section-title">
                Community Requests ({state.skillRequests.length})
              </h2>
              <p className="section-subtitle">
                Fulfill an open request to publish it directly as a Marketplace
                offer
              </p>
            </div>
          </div>

          <div className="sessions-list">
            {state.skillRequests.map((req) => {
              const requester = getMemberById(state, req.requesterId);
              const isOwn = req.requesterId === state.activeMemberId;
              const mentor = req.fulfilledByMentorId
                ? getMemberById(state, req.fulfilledByMentorId)
                : null;

              return (
                <article
                  key={req.id}
                  style={{
                    padding: 16,
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: '1 1 280px' }}>
                      <div className="badges-row" style={{ marginBottom: 8 }}>
                        <span className="badge badge-neutral tabular">
                          {req.id}
                        </span>
                        <span className="badge badge-primary">
                          {req.category}
                        </span>
                        <span className="badge badge-neutral">{req.level}</span>
                        <span
                          className={`badge ${
                            req.status === 'Open'
                              ? 'badge-warning'
                              : 'badge-success'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>

                      <h3 style={{ fontSize: '1.02rem', marginBottom: 4 }}>
                        {req.title}
                      </h3>
                      <p
                        style={{
                          margin: '0 0 8px',
                          fontSize: '0.85rem',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {req.details}
                      </p>
                      <div
                        style={{
                          fontSize: '0.78rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        Requested by <strong>{requester?.name}</strong> ·{' '}
                        <Clock size={12} style={{ verticalAlign: -2 }} />{' '}
                        {req.durationMinutes}m · Budget:{' '}
                        <strong>{req.maxCredits} cr</strong> ·{' '}
                        {formatRelativeTime(req.createdAt, now)}
                      </div>
                    </div>

                    <div>
                      {req.status === 'Open' ? (
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            isOwn ? 'btn-secondary' : 'btn-primary'
                          }`}
                          onClick={() => {
                            if (isOwn) {
                              onFulfillRequest(req.id, []);
                              return;
                            }
                            setFulfillingReq(req);
                            setSlotStarts([]);
                            setFulfillError(null);
                          }}
                        >
                          {isOwn ? 'Your Request' : 'Fulfill Request'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={onGoToMarketplace}
                        >
                          <CheckCircle2 size={14} color="var(--success)" />
                          By {mentor?.name}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>

      {fulfillingReq && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fulfill-modal-title"
        >
          <div className="modal">
            <div className="modal-header">
              <div>
                <h2 id="fulfill-modal-title" className="section-title">
                  Fulfill: {fulfillingReq.title}
                </h2>
                <p className="section-subtitle">
                  Add at least 1 time slot to publish this as a{' '}
                  {fulfillingReq.maxCredits}-credit Marketplace offer
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setFulfillingReq(null)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {fulfillError && (
              <div className="alert alert-error" role="alert">
                <div className="alert-body">{fulfillError}</div>
              </div>
            )}

            <div className="field" style={{ marginBottom: 10 }}>
              <label htmlFor="fulfill-slot">Add Open Time Slots</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="fulfill-slot"
                  type="datetime-local"
                  className="input"
                  value={slotInput}
                  onChange={(e) => setSlotInput(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => addFulfillSlot(new Date(slotInput).getTime())}
                >
                  <Plus size={16} /> Add
                </button>
              </div>
              <div className="preset-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    addFulfillSlot(Date.now() + 4 * 60 * 60 * 1000)
                  }
                >
                  +4 hrs
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    addFulfillSlot(Date.now() + 24 * 60 * 60 * 1000)
                  }
                >
                  +1 day
                </button>
              </div>
            </div>

            {slotStarts.length > 0 && (
              <div className="slot-pills" style={{ marginBottom: 14 }}>
                {slotStarts.map((ts) => (
                  <div key={ts} className="slot-pill-item">
                    <span>
                      {formatTimeRange(
                        ts,
                        ts + fulfillingReq.durationMinutes * 60_000
                      )}
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 28, height: 28 }}
                      onClick={() =>
                        setSlotStarts((p) => p.filter((x) => x !== ts))
                      }
                      aria-label="Remove slot"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setFulfillingReq(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirmFulfill}
              >
                Publish Offer &amp; Fulfill
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
