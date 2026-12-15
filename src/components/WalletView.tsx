import {
  CheckCircle2,
  Coins,
  Download,
  Printer,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { APP_CONFIG } from '../config';
import {
  getMemberBalance,
  getMemberById,
  getMemberLedgerWithBalance,
  getMentorEscrowCredits,
} from '../engine/skillswapEngine';
import type { AppState } from '../types';
import { formatDateTime } from '../utils/formatters';
import { WalletTrajectoryChart } from './AnalyticsCharts';

interface WalletViewProps {
  state: AppState;
}

export function WalletView({ state }: WalletViewProps) {
  const member = getMemberById(state, state.activeMemberId);
  const balance = getMemberBalance(state, state.activeMemberId);
  const escrowCredits = getMentorEscrowCredits(state, state.activeMemberId);
  const ledgerRows = getMemberLedgerWithBalance(state, state.activeMemberId);

  const startingCredits = member?.startingCredits ?? 10;
  const totalSpent = ledgerRows
    .filter((r) => r.type === 'booking')
    .reduce((sum, r) => sum + Math.abs(r.amount), 0);
  const totalRefunded = ledgerRows
    .filter((r) => r.type === 'refund')
    .reduce((sum, r) => sum + r.amount, 0);
  const totalEarned = ledgerRows
    .filter((r) => r.type === 'earning')
    .reduce((sum, r) => sum + r.amount, 0);
  const ledgerNet = ledgerRows.reduce((sum, r) => sum + r.amount, 0);
  const isReconciled = startingCredits + ledgerNet === balance;

  const handleExportCsv = () => {
    const headers = [
      'Entry ID',
      'Date',
      'Type',
      'Booking ID',
      'Skill',
      'Description',
      'Amount',
      'Running Balance',
    ];
    const escape = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;

    const lines = [
      headers.map(escape).join(','),
      ...ledgerRows.map((row) =>
        [
          row.id,
          new Date(row.timestamp).toISOString(),
          row.type,
          row.bookingId,
          row.skillTitle,
          row.description,
          row.amount,
          row.runningBalance,
        ]
          .map(escape)
          .join(',')
      ),
    ];

    const blob = new Blob([lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skillswap-ledger-${member?.id ?? 'member'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="Credit Wallet" className="page-transition">
      <div className="wallet-top-grid">
        <div className="credit-card-visual">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              position: 'relative',
              zIndex: 1,
            }}
          >
            <span
              style={{
                fontSize: '0.76rem',
                fontWeight: 700,
                letterSpacing: '0.12em',
                opacity: 0.9,
              }}
            >
              SKILLSWAP TIME-CREDIT CARD
            </span>
            <Coins size={20} />
          </div>

          <div style={{ position: 'relative', zIndex: 1, margin: '14px 0' }}>
            <div style={{ fontSize: '0.78rem', opacity: 0.85 }}>
              Available Balance
            </div>
            <div
              className="tabular"
              style={{
                fontSize: '2.4rem',
                fontWeight: 800,
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                lineHeight: 1.1,
              }}
            >
              {balance}{' '}
              <span style={{ fontSize: '1rem', fontWeight: 600 }}>credits</span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              position: 'relative',
              zIndex: 1,
              fontSize: '0.82rem',
            }}
          >
            <div>
              <div style={{ opacity: 0.78, fontSize: '0.72rem' }}>MEMBER</div>
              <div style={{ fontWeight: 700 }}>{member?.name}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ opacity: 0.78, fontSize: '0.72rem' }}>ROLL NO</div>
              <div className="tabular" style={{ fontWeight: 700 }}>
                {APP_CONFIG.rollNumber}
              </div>
            </div>
          </div>
        </div>

        <div className="wallet-stats">
          <div className="stat-card">
            <div className="stat-label">Starting Grant</div>
            <div className="stat-value tabular">{startingCredits} cr</div>
          </div>

          <div className="stat-card">
            <div className="stat-label">Earned Teaching</div>
            <div
              className="stat-value tabular"
              style={{ color: 'var(--success)' }}
            >
              +{totalEarned} cr
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">Pending Escrow</div>
            <div
              className="stat-value tabular"
              style={{ color: 'var(--warning)' }}
            >
              {escrowCredits} cr
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">Spent / Refunded</div>
            <div className="stat-value tabular">
              <span style={{ color: 'var(--danger)' }}>-{totalSpent}</span>{' '}
              <span style={{ fontSize: '0.92rem', color: 'var(--primary-text)' }}>
                (+{totalRefunded})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Credit Balance Trajectory SVG Chart */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="section-header" style={{ marginBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={17} color="var(--primary)" />
            <h2 className="section-title" style={{ fontSize: '1.04rem' }}>
              Credit Balance Trajectory
            </h2>
          </div>
          <span className="badge badge-neutral">
            {ledgerRows.length} ledger event{ledgerRows.length === 1 ? '' : 's'}
          </span>
        </div>
        <WalletTrajectoryChart
          startingCredits={startingCredits}
          ledgerNewestFirst={ledgerRows}
        />
      </div>

      <div className="reconcile-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ShieldCheck size={18} color="var(--success)" />
          <span>
            <strong>Ledger Audit Equation:</strong> Starting ({startingCredits}) +
            Net Ledger ({ledgerNet >= 0 ? `+${ledgerNet}` : ledgerNet}) ={' '}
            <strong>{balance} credits</strong>
          </span>
        </div>
        <span className="badge badge-success">
          <CheckCircle2 size={13} />
          {isReconciled ? 'Reconciled ✓' : 'Mismatch'}
        </span>
      </div>

      <div className="card">
        <div className="section-header">
          <div>
            <h2 className="section-title">Transaction Ledger</h2>
            <p className="section-subtitle">
              Complete credit audit log for {member?.name} ({ledgerRows.length}{' '}
              entr{ledgerRows.length === 1 ? 'y' : 'ies'})
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={15} />
              Print Statement
            </button>
            {ledgerRows.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleExportCsv}
              >
                <Download size={15} />
                Export CSV
              </button>
            )}
          </div>
        </div>

        {ledgerRows.length === 0 ? (
          <div className="empty-state">
            <Wallet size={28} style={{ marginBottom: 8 }} />
            <h3>No transactions yet</h3>
            <p>
              {member?.name} started with {startingCredits} credits. Book a
              session or teach a skill to record ledger entries.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Session</th>
                  <th>Details</th>
                  <th>Amount</th>
                  <th>Balance</th>
                </tr>
              </thead>
              <tbody>
                {ledgerRows.map((row) => (
                  <tr key={row.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatDateTime(row.timestamp)}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          row.type === 'earning'
                            ? 'badge-success'
                            : row.type === 'refund'
                            ? 'badge-warning'
                            : 'badge-primary'
                        }`}
                      >
                        {row.type === 'earning'
                          ? 'Earning'
                          : row.type === 'refund'
                          ? 'Refund'
                          : 'Booking'}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{row.skillTitle}</div>
                      <div
                        style={{
                          fontSize: '0.76rem',
                          color: 'var(--text-muted)',
                        }}
                        className="tabular"
                      >
                        {row.bookingId}
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>
                      {row.description}
                    </td>
                    <td
                      className={`tabular ${
                        row.amount > 0
                          ? 'amount-pos'
                          : row.amount < 0
                          ? 'amount-neg'
                          : 'amount-zero'
                      }`}
                    >
                      {row.amount > 0 ? `+${row.amount}` : row.amount}
                    </td>
                    <td className="tabular" style={{ fontWeight: 700 }}>
                      {row.runningBalance}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
