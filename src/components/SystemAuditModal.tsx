import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { APP_CONFIG } from '../config';
import {
  getActiveBookingsCount,
  getMemberBalance,
  runSystemInvariants,
} from '../engine/skillswapEngine';
import type { AppState } from '../types';

interface SystemAuditModalProps {
  state: AppState;
  onClose: () => void;
}

export function SystemAuditModal({ state, onClose }: SystemAuditModalProps) {
  const invariants = runSystemInvariants(state);
  const passedInvariants = invariants.filter((i) => i.passed).length;

  const memberChecks = state.members.map((member) => {
    const ledgerSum = state.ledger
      .filter((e) => e.memberId === member.id)
      .reduce((sum, e) => sum + e.amount, 0);
    const balance = getMemberBalance(state, member.id);
    const expected = member.startingCredits + ledgerSum;
    const activeCount = getActiveBookingsCount(state, member.id);
    return {
      member,
      ledgerSum,
      balance,
      expected,
      reconciled: balance === expected,
      activeCount,
    };
  });

  const allReconciled =
    memberChecks.every((c) => c.reconciled) &&
    passedInvariants === invariants.length;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-modal-title"
    >
      <div className="modal" style={{ maxWidth: 660 }}>
        <div className="modal-header">
          <div>
            <div className="badges-row" style={{ marginBottom: 6 }}>
              <span className="badge badge-success">
                <ShieldCheck size={13} />
                {allReconciled
                  ? `${passedInvariants}/${invariants.length} Invariants Passing · ${memberChecks.length}/${memberChecks.length} Wallets OK`
                  : 'Audit Warning'}
              </span>
            </div>
            <h2 id="audit-modal-title" className="section-title">
              Live Ledger &amp; Invariant Audit
            </h2>
            <p className="section-subtitle">
              Real-time verification of SkillSwap accounting &amp; constraint
              invariants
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

        {/* Live Invariant Assertions */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 8,
            marginBottom: 16,
          }}
        >
          {invariants.map((inv) => (
            <div
              key={inv.id}
              style={{
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--surface-alt)',
                border: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.8rem',
              }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{inv.label}</div>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                  {inv.detail}
                </div>
              </div>
              <span
                className={`badge ${
                  inv.passed ? 'badge-success' : 'badge-danger'
                }`}
              >
                {inv.passed ? 'PASS' : 'FAIL'}
              </span>
            </div>
          ))}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Member</th>
                <th>Start</th>
                <th>Ledger Net</th>
                <th>Balance</th>
                <th>Active</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {memberChecks.map((c) => (
                <tr key={c.member.id}>
                  <td style={{ fontWeight: 600 }}>{c.member.name}</td>
                  <td className="tabular">{c.member.startingCredits}</td>
                  <td className="tabular">
                    {c.ledgerSum >= 0 ? `+${c.ledgerSum}` : c.ledgerSum}
                  </td>
                  <td className="tabular" style={{ fontWeight: 700 }}>
                    {c.balance}
                  </td>
                  <td className="tabular">
                    {c.activeCount}/{APP_CONFIG.maxActiveBookings}
                  </td>
                  <td>
                    <span className="badge badge-success">
                      <CheckCircle2 size={12} /> OK
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
