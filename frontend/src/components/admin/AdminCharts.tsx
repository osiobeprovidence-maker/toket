import { useState } from 'react';

export interface ChartSeries {
  key: string;
  label: string;
  color: string;
}

interface TimeSeriesChartProps {
  title: string;
  subtitle?: string;
  data: Record<string, string | number>[];
  xKey: string;
  series: ChartSeries[];
  valueFormatter?: (value: number) => string;
  height?: number;
}

function shortDateLabel(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return dateStr;
  const [, month, day] = dateStr.split('-');
  return `${Number(month)}/${Number(day)}`;
}

export function TimeSeriesChart({
  title,
  subtitle,
  data,
  xKey,
  series,
  valueFormatter = (v) => String(v),
  height = 200,
}: TimeSeriesChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const width = 560;
  const padLeft = 48;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  let maxVal = 1;
  for (const row of data) {
    for (const s of series) {
      const val = Number(row[s.key] ?? 0);
      if (val > maxVal) maxVal = val;
    }
  }
  const yMax = Math.ceil(maxVal * 1.15) || 1;

  const xAt = (idx: number): number => {
    if (data.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (data.length - 1)) * plotW;
  };
  const yAt = (val: number): number => padTop + plotH - (val / yMax) * plotH;

  const gridTicks = [0, Math.round(yMax / 2), yMax];
  const activeRow = hoverIndex !== null ? data[hoverIndex] : null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {series.map((s) => (
            <div key={s.key} className="inline-flex items-center gap-1.5 text-[#475569]">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
              />
              <span>{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 min-h-[20px] text-xs text-[#475569] tabular-nums">
        {activeRow ? (
          <span>
            <strong className="font-semibold text-[#0F172A]">{String(activeRow[xKey])}</strong>
            {' — '}
            {series
              .map((s) => `${s.label}: ${valueFormatter(Number(activeRow[s.key] ?? 0))}`)
              .join(' · ')}
          </span>
        ) : (
          <span className="text-[#94A3B8]">Hover points to inspect daily metrics</span>
        )}
      </div>

      <div className="mt-2 w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none"
          role="img"
          aria-label={title}
        >
          {gridTicks.map((tick) => {
            const y = yAt(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="#64748B"
                  className="tabular-nums"
                >
                  {valueFormatter(tick)}
                </text>
              </g>
            );
          })}

          {series.map((s) => {
            const points = data.map((row, idx) => `${xAt(idx)},${yAt(Number(row[s.key] ?? 0))}`);
            if (points.length === 0) return null;
            return (
              <polyline
                key={s.key}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                points={points.join(' ')}
              />
            );
          })}

          {hoverIndex !== null && (
            <line
              x1={xAt(hoverIndex)}
              y1={padTop}
              x2={xAt(hoverIndex)}
              y2={padTop + plotH}
              stroke="#94A3B8"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
          )}

          {data.map((row, idx) => {
            const step = Math.max(1, Math.floor(data.length / 6));
            const showLabel = idx === 0 || idx === data.length - 1 || idx % step === 0;
            return (
              <g key={`${String(row[xKey])}-${idx}`}>
                {showLabel && (
                  <text
                    x={xAt(idx)}
                    y={height - 6}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#64748B"
                    className="tabular-nums"
                  >
                    {shortDateLabel(String(row[xKey]))}
                  </text>
                )}
                {series.map((s) => (
                  <circle
                    key={s.key}
                    cx={xAt(idx)}
                    cy={yAt(Number(row[s.key] ?? 0))}
                    r={hoverIndex === idx ? 4 : 2}
                    fill={s.color}
                  />
                ))}
                <rect
                  x={xAt(idx) - plotW / Math.max(data.length * 2, 2)}
                  y={padTop}
                  width={plotW / Math.max(data.length, 1)}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIndex(idx)}
                  onMouseLeave={() => setHoverIndex(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

interface HorizontalBreakdownItem {
  label: string;
  value: number;
  secondaryLabel: string;
  color: string;
}

export function HorizontalBreakdownCard({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle?: string;
  items: HorizontalBreakdownItem[];
}) {
  const maxVal = Math.max(1, ...items.map((i) => i.value));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <h3 className="font-display text-sm font-semibold text-[#0F172A]">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p>}
      </div>

      <div className="mt-5 space-y-4">
        {items.length === 0 ? (
          <p className="text-xs text-[#64748B]">No data recorded yet.</p>
        ) : (
          items.map((item) => {
            const pct = Math.max(2, Math.round((item.value / maxVal) * 100));
            return (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#0F172A]">{item.label}</span>
                  <span className="text-[#475569] tabular-nums">{item.secondaryLabel}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
