import { CATEGORIES } from '../engine/skillswapEngine';
import type { AppState } from '../types';
import type { ReconciledLedgerRow } from '../engine/skillswapEngine';

export function CategoryDistributionChart({ state }: { state: AppState }) {
  const rows = CATEGORIES.map((cat) => {
    const offersCount = state.offers.filter((o) => o.category === cat).length;
    const bookingsCount = state.bookings.filter((b) => b.category === cat).length;
    return { cat, offersCount, bookingsCount };
  });

  const maxOffers = Math.max(1, ...rows.map((r) => r.offersCount));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {rows.map((row) => {
        const pct = Math.round((row.offersCount / maxOffers) * 100);
        return (
          <div key={row.cat}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.8rem',
                marginBottom: 4,
              }}
            >
              <span style={{ fontWeight: 600 }}>{row.cat}</span>
              <span className="tabular" style={{ color: 'var(--text-muted)' }}>
                {row.offersCount} offers · {row.bookingsCount} bookings
              </span>
            </div>
            <div
              style={{
                height: 8,
                borderRadius: 999,
                background: 'var(--surface-alt)',
                overflow: 'hidden',
                border: '1px solid var(--border)',
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  borderRadius: 999,
                  background:
                    'linear-gradient(90deg, var(--primary), var(--secondary-accent))',
                  transition: 'width 0.5s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function WalletTrajectoryChart({
  startingCredits,
  ledgerNewestFirst,
}: {
  startingCredits: number;
  ledgerNewestFirst: ReconciledLedgerRow[];
}) {
  const chronological = [...ledgerNewestFirst].reverse();
  const points = [
    { label: 'Start', value: startingCredits },
    ...chronological.map((entry) => ({
      label: entry.bookingId,
      value: entry.runningBalance,
    })),
  ];

  const width = 540;
  const height = 140;
  const padX = 24;
  const padY = 18;
  const values = points.map((p) => p.value);
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(12, ...values);
  const range = Math.max(1, maxVal - minVal);

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((p.value - minVal) / range) * (height - padY * 2);
    return { ...p, x, y };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `M ${coords[0].x},${height - padY} L ${coords
          .map((c) => `${c.x},${c.y}`)
          .join(' L ')} L ${coords[coords.length - 1].x},${height - padY} Z`
      : '';

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 148, display: 'block' }}
        role="img"
        aria-label="Credit balance trajectory chart"
      >
        <defs>
          <linearGradient id="walletAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="var(--border)"
          strokeDasharray="4 4"
        />

        {areaPath && <path d={areaPath} fill="url(#walletAreaGrad)" />}

        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
        )}

        {coords.map((c, i) => (
          <g key={`${c.label}-${i}`}>
            <circle
              cx={c.x}
              cy={c.y}
              r="4.2"
              fill="var(--surface)"
              stroke="var(--primary)"
              strokeWidth="2.2"
            />
            <text
              x={c.x}
              y={c.y - 9}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="var(--text-secondary)"
            >
              {c.value}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
