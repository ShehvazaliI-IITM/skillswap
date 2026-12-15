import { useMemo, useState } from 'react';
import {
  Bookmark,
  Clock,
  Filter,
  Scale,
  Search,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  SKILL_LEVELS,
  getMemberById,
  getOfferStats,
  getRecommendedOffers,
} from '../engine/skillswapEngine';
import type { AppState, Category, SkillLevel, SkillOffer } from '../types';

type SortOption =
  | 'rating-desc'
  | 'cost-asc'
  | 'cost-desc'
  | 'slots-desc';

interface MarketplaceViewProps {
  state: AppState;
  now: number;
  onSelectOfferToBook: (offer: SkillOffer) => void;
  onInspectOffer: (offer: SkillOffer) => void;
  onToggleBookmark: (offerId: string) => void;
  onToggleWaitlist: (offerId: string) => void;
  onAttemptSelfBooking: (offer: SkillOffer) => void;
}

export function MarketplaceView({
  state,
  now,
  onSelectOfferToBook,
  onInspectOffer,
  onToggleBookmark,
  onToggleWaitlist,
  onAttemptSelfBooking,
}: MarketplaceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | Category>('All');
  const [levelFilter, setLevelFilter] = useState<'All' | SkillLevel>('All');
  const [sortBy, setSortBy] = useState<SortOption>('rating-desc');
  const [savedOnly, setSavedOnly] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const toggleCompare = (offerId: string) => {
    setCompareIds((prev) =>
      prev.includes(offerId)
        ? prev.filter((id) => id !== offerId)
        : prev.length >= 3
        ? [...prev.slice(1), offerId]
        : [...prev, offerId]
    );
  };

  const comparedOffers = state.offers.filter((o) => compareIds.includes(o.id));

  const bookmarkedIds = useMemo(
    () => new Set(state.bookmarks[state.activeMemberId] ?? []),
    [state.bookmarks, state.activeMemberId]
  );

  const recommendations = useMemo(
    () => getRecommendedOffers(state, state.activeMemberId, now, 3),
    [state, now]
  );

  const filteredOffers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return state.offers
      .map((offer) => {
        const mentor = getMemberById(state, offer.mentorId);
        const stats = getOfferStats(state, offer.id, now);
        return { offer, mentor, stats };
      })
      .filter(({ offer, mentor }) => {
        if (savedOnly && !bookmarkedIds.has(offer.id)) {
          return false;
        }
        if (categoryFilter !== 'All' && offer.category !== categoryFilter) {
          return false;
        }
        if (levelFilter !== 'All' && offer.level !== levelFilter) {
          return false;
        }
        if (q) {
          const titleMatch = offer.title.toLowerCase().includes(q);
          const mentorMatch = (mentor?.name ?? '').toLowerCase().includes(q);
          if (!titleMatch && !mentorMatch) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'cost-asc') {
          return (
            a.offer.creditCost - b.offer.creditCost ||
            (b.stats.averageRating ?? 0) - (a.stats.averageRating ?? 0)
          );
        }
        if (sortBy === 'cost-desc') {
          return (
            b.offer.creditCost - a.offer.creditCost ||
            (b.stats.averageRating ?? 0) - (a.stats.averageRating ?? 0)
          );
        }
        if (sortBy === 'slots-desc') {
          return (
            b.stats.openSlotsCount - a.stats.openSlotsCount ||
            (b.stats.averageRating ?? 0) - (a.stats.averageRating ?? 0)
          );
        }
        return (
          (b.stats.averageRating ?? -1) - (a.stats.averageRating ?? -1) ||
          b.stats.ratingCount - a.stats.ratingCount ||
          a.offer.creditCost - b.offer.creditCost
        );
      });
  }, [
    state,
    now,
    searchQuery,
    categoryFilter,
    levelFilter,
    sortBy,
    savedOnly,
    bookmarkedIds,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'All' ||
    levelFilter !== 'All' ||
    savedOnly;

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('All');
    setLevelFilter('All');
    setSavedOnly(false);
  };

  return (
    <section aria-label="Skill Marketplace">
      {recommendations.length > 0 && (
        <div className="rec-section">
          <div className="section-header" style={{ marginBottom: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="var(--primary)" />
              <h2 className="section-title" style={{ fontSize: '1rem' }}>
                Recommended for You
              </h2>
            </div>
            <span className="badge badge-neutral">
              Based on categories you&apos;ve booked
            </span>
          </div>
          <div className="rec-grid">
            {recommendations.map((offer) => {
              const mentor = getMemberById(state, offer.mentorId);
              const stats = getOfferStats(state, offer.id, now);
              return (
                <div key={offer.id} className="rec-card">
                  <div>
                    <div className="badges-row">
                      <span className="badge badge-primary">{offer.category}</span>
                      <span className="badge badge-neutral">{offer.level}</span>
                    </div>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: '0.94rem',
                        marginTop: 6,
                      }}
                    >
                      {offer.title}
                    </div>
                    <div
                      style={{
                        fontSize: '0.8rem',
                        color: 'var(--text-muted)',
                        marginTop: 2,
                      }}
                    >
                      by {mentor?.name} · {offer.durationMinutes}m ·{' '}
                      {stats.openSlotsCount} open
                    </div>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span className="credit-tag">
                      {offer.creditCost}{' '}
                      <span className="credit-unit">
                        credit{offer.creditCost === 1 ? '' : 's'}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onSelectOfferToBook(offer)}
                    >
                      View Slots
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="section-header">
          <div>
            <h2 className="section-title">Skill Marketplace</h2>
            <p className="section-subtitle">
              Showing {filteredOffers.length} of {state.offers.length} peer-led
              skill offers
            </p>
          </div>

          <button
            type="button"
            className={`btn btn-sm ${savedOnly ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSavedOnly((prev) => !prev)}
          >
            <Bookmark
              size={14}
              fill={savedOnly ? 'currentColor' : 'none'}
            />
            Saved ({bookmarkedIds.size})
          </button>
        </div>

        <div className="cat-pills" role="group" aria-label="Quick category filter">
          <button
            type="button"
            className={`cat-pill ${categoryFilter === 'All' ? 'active' : ''}`}
            onClick={() => setCategoryFilter('All')}
          >
            All ({state.offers.length})
          </button>
          {CATEGORIES.map((cat) => {
            const count = state.offers.filter((o) => o.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                className={`cat-pill ${categoryFilter === cat ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        <div className="filters-bar">
          <div className="field">
            <label htmlFor="market-search">Search skill or mentor</label>
            <div className="search-input-wrap">
              <Search size={16} />
              <input
                id="market-search"
                type="text"
                className="input"
                placeholder="e.g. React, Guitar, Sofia..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="market-category">Category</label>
            <select
              id="market-category"
              className="select"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'All' | Category)
              }
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="market-level">Level</label>
            <select
              id="market-level"
              className="select"
              value={levelFilter}
              onChange={(e) =>
                setLevelFilter(e.target.value as 'All' | SkillLevel)
              }
            >
              <option value="All">All Levels</option>
              {SKILL_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="market-sort">Sort by</label>
            <select
              id="market-sort"
              className="select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
            >
              <option value="rating-desc">Highest Rated</option>
              <option value="cost-asc">Credit Cost: Low to High</option>
              <option value="cost-desc">Credit Cost: High to Low</option>
              <option value="slots-desc">Most Open Slots</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={resetFilters}
              title="Clear filters"
            >
              <X size={15} />
              Clear
            </button>
          )}
        </div>

        {filteredOffers.length === 0 ? (
          <div className="empty-state">
            <Filter size={28} style={{ marginBottom: 8 }} />
            <h3>No matching skill offers</h3>
            <p>
              Try adjusting your search term, category, level, or saved filter.
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={resetFilters}
              style={{ marginTop: 10 }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="offers-grid">
            {filteredOffers.map(({ offer, mentor, stats }) => {
              const isOwnOffer = offer.mentorId === state.activeMemberId;
              const isFullyBooked = stats.isFullyBooked;
              const isSaved = bookmarkedIds.has(offer.id);

              return (
                <article
                  key={offer.id}
                  className={`card offer-card ${
                    isFullyBooked ? 'fully-booked' : ''
                  }`}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 8,
                      }}
                    >
                      <div className="badges-row">
                        <span className="badge badge-neutral mono">
                          {offer.id}
                        </span>
                        <span className="badge badge-primary">
                          {offer.category}
                        </span>
                        <span className="badge badge-neutral">
                          {offer.level}
                        </span>
                        <span className="badge badge-neutral">
                          <Clock size={12} /> {offer.durationMinutes}m
                        </span>
                        {isOwnOffer && (
                          <span className="badge badge-warning">
                            Your Offer
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                        <button
                          type="button"
                          className={`icon-btn`}
                          style={{
                            width: 30,
                            height: 30,
                            borderColor: compareIds.includes(offer.id)
                              ? 'var(--primary)'
                              : undefined,
                            background: compareIds.includes(offer.id)
                              ? 'var(--primary-soft)'
                              : undefined,
                          }}
                          onClick={() => toggleCompare(offer.id)}
                          aria-label="Compare offer"
                          title="Add to Compare (max 3)"
                        >
                          <Scale
                            size={13}
                            color={
                              compareIds.includes(offer.id)
                                ? 'var(--primary-text)'
                                : 'currentColor'
                            }
                          />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 30, height: 30 }}
                          onClick={() => onToggleBookmark(offer.id)}
                          aria-label={isSaved ? 'Remove saved offer' : 'Save offer'}
                          title={isSaved ? 'Saved' : 'Save offer'}
                        >
                          <Bookmark
                            size={14}
                            fill={isSaved ? 'var(--gold)' : 'none'}
                            color={isSaved ? 'var(--gold)' : 'currentColor'}
                          />
                        </button>
                      </div>
                    </div>

                    <h3 className="offer-title">
                      <button
                        type="button"
                        onClick={() => onInspectOffer(offer)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          textAlign: 'left',
                          cursor: 'pointer',
                          fontWeight: 700,
                        }}
                      >
                        {offer.title}
                      </button>
                    </h3>
                    <p className="offer-desc">{offer.description}</p>
                  </div>

                  <div>
                    <div className="offer-meta-row">
                      <button
                        type="button"
                        className="mentor-chip"
                        onClick={() => onInspectOffer(offer)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                        }}
                      >
                        <span
                          className="member-avatar"
                          style={{
                            backgroundColor: mentor?.avatarColor ?? '#475569',
                            width: 24,
                            height: 24,
                            fontSize: '0.68rem',
                          }}
                        >
                          {mentor?.avatarInitials ?? 'M'}
                        </span>
                        <span>{mentor?.name ?? 'Unknown Mentor'}</span>
                      </button>

                      {stats.averageRating !== null ? (
                        <span className="rating-chip tabular">
                          <Star size={14} fill="currentColor" />
                          {stats.averageRating.toFixed(1)}{' '}
                          <span className="rating-muted">
                            ({stats.ratingCount})
                          </span>
                        </span>
                      ) : (
                        <span className="rating-muted">No ratings yet</span>
                      )}
                    </div>

                    <div className="offer-footer" style={{ marginTop: 12 }}>
                      <div>
                        <div className="credit-tag tabular">
                          {offer.creditCost}{' '}
                          <span className="credit-unit">
                            credit{offer.creditCost === 1 ? '' : 's'}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: '0.76rem',
                            marginTop: 4,
                            color: isFullyBooked
                              ? 'var(--danger-text)'
                              : 'var(--success-text)',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <span className="slot-dots" aria-hidden="true">
                            {offer.slots.slice(0, 5).map((s) => {
                              const open =
                                s.bookedByBookingId === null && s.startTime > now;
                              return (
                                <span
                                  key={s.id}
                                  className={`slot-dot ${open ? 'open' : 'taken'}`}
                                />
                              );
                            })}
                          </span>
                          <Users size={12} />
                          {isFullyBooked
                            ? 'Fully Booked (0 open)'
                            : `${stats.openSlotsCount} open slot${
                                stats.openSlotsCount === 1 ? '' : 's'
                              }`}
                        </div>
                      </div>

                      {isFullyBooked ? (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled
                          >
                            Fully Booked
                          </button>
                          {!isOwnOffer && (
                            <button
                              type="button"
                              className={`btn btn-sm ${
                                (state.waitlists[offer.id] ?? []).includes(
                                  state.activeMemberId
                                )
                                  ? 'btn-primary'
                                  : 'btn-secondary'
                              }`}
                              onClick={() => onToggleWaitlist(offer.id)}
                            >
                              {(state.waitlists[offer.id] ?? []).includes(
                                state.activeMemberId
                              )
                                ? 'On Waitlist ✓'
                                : `Join Waitlist (${
                                    (state.waitlists[offer.id] ?? []).length
                                  })`}
                            </button>
                          )}
                        </div>
                      ) : isOwnOffer ? (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => onAttemptSelfBooking(offer)}
                        >
                          Your Offer
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => onSelectOfferToBook(offer)}
                        >
                          Book Session
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {comparedOffers.length > 0 && (
        <div className="compare-tray" role="region" aria-label="Offer Comparison Tray">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Scale size={16} color="var(--primary-text)" />
            <strong style={{ fontSize: '0.86rem' }}>
              Comparing {comparedOffers.length}/3:
            </strong>
            {comparedOffers.map((o) => (
              <span key={o.id} className="badge badge-primary">
                {o.id} · {o.title.slice(0, 18)}
                {o.title.length > 18 ? '…' : ''}
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setCompareIds([])}
            >
              Clear
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={comparedOffers.length < 2}
              onClick={() => setShowCompareModal(true)}
            >
              Compare Side-by-Side
            </button>
          </div>
        </div>
      )}

      {showCompareModal && comparedOffers.length >= 2 && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Compare Skill Offers"
          onClick={() => setShowCompareModal(false)}
        >
          <div
            className="modal"
            style={{ maxWidth: 740 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 className="section-title">Side-by-Side Offer Comparison</h2>
                <p className="section-subtitle">
                  Compare credit cost, duration, rating, and open slots
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowCompareModal(false)}
                aria-label="Close comparison"
              >
                <X size={18} />
              </button>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Attribute</th>
                    {comparedOffers.map((o) => (
                      <th key={o.id}>{o.id}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <strong>Skill</strong>
                    </td>
                    {comparedOffers.map((o) => (
                      <td key={o.id} style={{ fontWeight: 700 }}>
                        {o.title}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td>
                      <strong>Mentor</strong>
                    </td>
                    {comparedOffers.map((o) => (
                      <td key={o.id}>{getMemberById(state, o.mentorId)?.name}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>
                      <strong>Category / Level</strong>
                    </td>
                    {comparedOffers.map((o) => (
                      <td key={o.id}>
                        {o.category} · {o.level}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td>
                      <strong>Credit Cost</strong>
                    </td>
                    {comparedOffers.map((o) => (
                      <td key={o.id} className="mono" style={{ fontWeight: 700 }}>
                        {o.creditCost} CR
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td>
                      <strong>Duration</strong>
                    </td>
                    {comparedOffers.map((o) => (
                      <td key={o.id}>{o.durationMinutes} min</td>
                    ))}
                  </tr>
                  <tr>
                    <td>
                      <strong>Rating</strong>
                    </td>
                    {comparedOffers.map((o) => {
                      const st = getOfferStats(state, o.id, now);
                      return (
                        <td key={o.id}>
                          {st.averageRating !== null
                            ? `${st.averageRating.toFixed(1)}★ (${st.ratingCount})`
                            : 'No ratings'}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td>
                      <strong>Open Slots</strong>
                    </td>
                    {comparedOffers.map((o) => {
                      const st = getOfferStats(state, o.id, now);
                      return (
                        <td key={o.id}>
                          {st.isFullyBooked ? 'Fully Booked' : `${st.openSlotsCount} open`}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
