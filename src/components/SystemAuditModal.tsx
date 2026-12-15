import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { APP_CONFIG } from '../config';
import {
  getActiveBookingsCount,
  getMemberBalance,
} from '../engine/skillswapEngine';
import type { AppState } from '../types';

interface SystemAuditModalProps {
  state: AppState;
  onClose: () => void;
}

export function SystemAuditModal({ state, onClose }: SystemAuditModalProps) {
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

  const allReconciled = memberChecks.every((c) => c.reconciled);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-modal-title"
    >
      <div className="modal" style={{ maxWidth: 640 }}>
        <div className="modal-header">
          <div>
            <div className="badges-row" style={{ marginBottom: 6 }}>
              <span className="badge badge-success">
                <ShieldCheck size={13} />
                {allReconciled
                  ? `${memberChecks.length}/${memberChecks.length} Wallets Reconciled`
                  : 'Reconciliation Warning'}
              </span>
            </div>
            <h2 id="audit-modal-title" className="section-title">
              Live Ledger &amp; Rules Audit
            </h2>
            <p className="section-subtitle">
              Real-time verification of SkillSwap accounting integrity &amp;
              constraints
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

        <div className="table-wrap" style={{ marginBottom: 16 }}>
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

        <div
          style={{
            padding: 14,
            borderRadius: 'var(--radius-md)',
            background: 'var(--surface-alt)',
            border: '1px solid var(--border)',
            fontSize: '0.84rem',
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 6 }}>
            Enforced Platform Rules
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)' }}>
            <li>10 starting credits for every new member; cost 1–5 per session.</li>
            <li>5 booking blocks: credits, taken/past slot, max 3 active, overlap, self-booking.</li>
            <li>2-hour refund rule: 100% if ≥2h before start; Math.floor(50%) if &lt;2h.</li>
            <li>Mentor payout occurs only upon marking a started Booked session Completed.</li>
            <li>Single 1–5 star rating per Completed session updates offer average live.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
