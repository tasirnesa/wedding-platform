export interface DonutSegment {
  label: string;
  value: number;
  color: string;
  detail?: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  centerValue: string | number;
  centerLabel: string;
}

/**
 * SVG donut chart with an interactive-ready legend, shared by the Customer RSVP Tracker
 * and the Admin Project Status Overview.
 */
export function DonutChart({ segments, centerValue, centerLabel }: DonutChartProps) {
  const total = segments.reduce((sum, item) => sum + item.value, 0) || 1;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  const arcs = segments.reduce<
    { label: string; color: string; dashArray: string; dashOffset: number }[]
  >((acc, seg) => {
    const prevLength = acc.reduce((sum, item) => sum + Number(item.dashArray.split(' ')[0]), 0);
    const length = (seg.value / total) * circumference;
    acc.push({
      label: seg.label,
      color: seg.color,
      dashArray: `${length} ${circumference - length}`,
      dashOffset: -prevLength,
    });
    return acc;
  }, []);

  return (
    <div className="dash-donut">
      <div className="dash-donut__ring">
        <svg viewBox="0 0 120 120" width="132" height="132" aria-hidden="true">
          <circle cx="60" cy="60" r={radius} fill="none" stroke="#eeeaf7" strokeWidth="16" />
          <g transform="rotate(-90 60 60)">
            {arcs.map((arc) => (
              <circle
                key={arc.label}
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={arc.color}
                strokeWidth="16"
                strokeDasharray={arc.dashArray}
                strokeDashoffset={arc.dashOffset}
              />
            ))}
          </g>
        </svg>
        <div className="dash-donut__center">
          <strong className="dash-donut__value">{centerValue}</strong>
          <span className="dash-donut__label">{centerLabel}</span>
        </div>
      </div>

      <ul className="dash-donut__legend">
        {segments.map((seg) => (
          <li key={seg.label} className="dash-donut__legend-item">
            <span className="dash-donut__dot" style={{ backgroundColor: seg.color }} />
            <span className="dash-donut__name">{seg.label}</span>
            <span className="dash-donut__num">{seg.detail ?? seg.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface LineSeries {
  name: string;
  color: string;
  values: number[];
}

interface TrendLineChartProps {
  labels: string[];
  yTicks: string[];
  maxValue: number;
  series: LineSeries[];
}

/** Multi-series SVG line chart for revenue performance trends. */
export function TrendLineChart({ labels, yTicks, maxValue, series }: TrendLineChartProps) {
  const width = 440;
  const height = 185;
  const padLeft = 42;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const pointX = (index: number) =>
    padLeft + (labels.length <= 1 ? 0 : (index / (labels.length - 1)) * plotW);
  const pointY = (val: number) => padTop + plotH - (val / (maxValue || 1)) * plotH;

  return (
    <div className="dash-chart-wrap">
      <div className="dash-chart-legend">
        {series.map((s) => (
          <span key={s.name} className="dash-chart-legend__item">
            <span className="dash-donut__dot" style={{ backgroundColor: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="dash-line-svg"
        role="img"
        aria-label="Revenue trend chart"
      >
        {yTicks.map((tick, idx) => {
          const y = padTop + (idx / Math.max(1, yTicks.length - 1)) * plotH;
          return (
            <g key={tick}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#eee9f7" />
              <text x={padLeft - 8} y={y + 3} textAnchor="end" fontSize="10" fill="#7c7393">
                {tick}
              </text>
            </g>
          );
        })}

        {labels.map((label, idx) => (
          <text
            key={label}
            x={pointX(idx)}
            y={height - 6}
            textAnchor="middle"
            fontSize="10"
            fill="#7c7393"
          >
            {label}
          </text>
        ))}

        {series.map((s) => {
          const points = s.values.map((v, i) => `${pointX(i)},${pointY(v)}`).join(' ');
          return (
            <g key={s.name}>
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
              />
              {s.values.map((v, i) => (
                <circle
                  key={`${s.name}-${labels[i]}`}
                  cx={pointX(i)}
                  cy={pointY(v)}
                  r="3.2"
                  fill="#ffffff"
                  stroke={s.color}
                  strokeWidth="2"
                />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export interface PackageBar {
  label: string;
  amountLabel: string;
  value: number;
}

/** Vertical package performance bar chart. */
export function PackageBarChart({ bars }: { bars: PackageBar[] }) {
  const max = Math.max(...bars.map((b) => b.value), 1);
  return (
    <div className="dash-bars">
      {bars.map((bar) => {
        const pct = Math.max(12, Math.round((bar.value / max) * 100));
        return (
          <div key={bar.label} className="dash-bars__col">
            <span className="dash-bars__amount">{bar.amountLabel}</span>
            <div className="dash-bars__track">
              <div className="dash-bars__fill" style={{ height: `${pct}%` }} />
            </div>
            <span className="dash-bars__label">{bar.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Deterministic SVG QR matrix representing the invitation share link. */
export function QrMatrixGraphic({ value, size = 96 }: { value: string; size?: number }) {
  const grid = 21;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinder = (r: number, c: number, top: number, left: number) =>
    r >= top && r < top + 7 && c >= left && c < left + 7;

  const finderFilled = (r: number, c: number, top: number, left: number) => {
    const dr = r - top;
    const dc = c - left;
    if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
    if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
    return false;
  };

  const cells: { r: number; c: number }[] = [];
  for (let r = 0; r < grid; r += 1) {
    for (let c = 0; c < grid; c += 1) {
      if (isFinder(r, c, 0, 0)) {
        if (finderFilled(r, c, 0, 0)) cells.push({ r, c });
        continue;
      }
      if (isFinder(r, c, 0, grid - 7)) {
        if (finderFilled(r, c, 0, grid - 7)) cells.push({ r, c });
        continue;
      }
      if (isFinder(r, c, grid - 7, 0)) {
        if (finderFilled(r, c, grid - 7, 0)) cells.push({ r, c });
        continue;
      }
      if (r === 6 || c === 6) {
        if ((r + c) % 2 === 0) cells.push({ r, c });
        continue;
      }
      const bit = ((hash ^ (r * 31 + c * 17)) >>> ((r + c) % 16)) & 1;
      if (bit === 1) cells.push({ r, c });
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${grid} ${grid}`}
      role="img"
      aria-label={`QR code for ${value}`}
      className="dash-qr"
    >
      <rect width={grid} height={grid} fill="#ffffff" rx="1" />
      {cells.map((cell) => (
        <rect
          key={`${cell.r}-${cell.c}`}
          x={cell.c}
          y={cell.r}
          width="0.92"
          height="0.92"
          fill="#1f1535"
        />
      ))}
    </svg>
  );
}
