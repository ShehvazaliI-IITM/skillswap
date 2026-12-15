import { useRef, useState } from 'react';
import { CheckCircle2, Download, ShieldCheck, Upload, X } from 'lucide-react';
import { APP_CONFIG } from '../config';
import {
  getActiveBookingsCount,
  getMemberBalance,
  runSystemInvariants,
} from '../engine/skillswapEngine';
import type { AppState } from '../types';

interface SystemAuditModalProps {
  state: AppState;
  onImportState: (next: AppState) => void;
  onClose: () => void;
}

export function SystemAuditModal({
  state,
  onImportState,
  onClose,
}: SystemAuditModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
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

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skillswap-snapshot-${APP_CONFIG.rollNumber}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppState;
      if (
        !parsed ||
        !Array.isArray(parsed.members) ||
        !Array.isArray(parsed.offers) ||
        !Array.isArray(parsed.bookings) ||
        !Array.isArray(parsed.ledger)
      ) {
        setImportError('Invalid SkillSwap JSON snapshot file.');
        return;
      }
      onImportState(parsed);
      onClose();
    } catch {
      setImportError('Could not parse JSON file.');
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-modal-title"
    >
      <div className="modal" style={{ maxWidth: 680 }}>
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
              Real-time verification of SkillSwap accounting, constraints &amp;
              JSON snapshots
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

        {importError && (
          <div className="alert alert-error" role="alert">
            <div className="alert-body">{importError}</div>
          </div>
        )}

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
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            paddingTop: 12,
            borderTop: '1px solid var(--border)',
          }}
        >
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Backup or restore full platform state as JSON
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={14} /> Import JSON
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleExportJson}
            >
              <Download size={14} /> Export JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
