"use client";

import React, { useMemo } from "react";

interface CalculatedTrade {
  id: string;
  month: string;
  strategy: string;
  status: string;
  side: string;
  netPnl: number;
  netCapitalEngaged: number;
  premiumReceived: number;
}

interface MonthlySummaryItem {
  month: string;
  realizedPnl: number;
  unrealizedPnl: number;
  totalPnl: number;
  capitalEngaged: number;
}

interface YearlySummaryItem {
  year: string;
  legsCount: number;
  capital: number;
  premiumReceived: number;
  pnl: number;
}

interface PortfolioChartsProps {
  trades: CalculatedTrade[];
  monthlySummary: MonthlySummaryItem[];
  yearlySummary?: YearlySummaryItem[];
}

const MONTH_ORDER = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

function formatCompact(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(0)}K`;
  return `${sign}${Math.round(abs)}`;
}

export default function PortfolioCharts({
  trades,
  monthlySummary,
  yearlySummary = [],
}: PortfolioChartsProps) {
  const orderedMonths = useMemo(() => {
    const map = new Map<string, MonthlySummaryItem>();
    for (const m of monthlySummary) {
      map.set(m.month, m);
    }
    const base = MONTH_ORDER.map(
      (month) =>
        map.get(month) ?? {
          month,
          realizedPnl: 0,
          unrealizedPnl: 0,
          totalPnl: 0,
          capitalEngaged: 0,
        }
    );
    const extras = monthlySummary.filter((m) => !MONTH_ORDER.includes(m.month));
    return [...base, ...extras];
  }, [monthlySummary]);

  const totals = useMemo(() => {
    let totalPnl = 0;
    let capital = 0;
    let premium = 0;
    for (const t of trades) {
      totalPnl += t.netPnl || 0;
      capital += t.netCapitalEngaged || 0;
      premium += t.premiumReceived || 0;
    }
    return { totalPnl, capital, premium };
  }, [trades]);

  const strategyStats = useMemo(() => {
    const map = new Map<string, { strategy: string; pnl: number; count: number }>();
    for (const t of trades) {
      const key = t.strategy || "سایر";
      const cur = map.get(key) ?? { strategy: key, pnl: 0, count: 0 };
      cur.pnl += t.netPnl || 0;
      cur.count += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => Math.abs(b.pnl) - Math.abs(a.pnl));
  }, [trades]);

  const maxMonthlyAbs = useMemo(() => {
    const vals = orderedMonths.map((m) => Math.abs(m.totalPnl || 0));
    return Math.max(...vals, 1);
  }, [orderedMonths]);

  const maxStrategyAbs = useMemo(() => {
    const vals = strategyStats.map((s) => Math.abs(s.pnl || 0));
    return Math.max(...vals, 1);
  }, [strategyStats]);

  const maxCapitalVal = Math.max(totals.capital, totals.premium, 1);

  // مختصات SVG برای نمودار ستونی ۱۲ ماهه (بدون امکان هم‌پوشانی یا شکستن سطر)
  const svgW = 1200;
  const svgH = 270;
  const padX = 24;
  const topLabelY = 26;
  const chartTop = 44;
  const chartHeight = 175;
  const baselineY = chartTop + chartHeight;
  const slotW = (svgW - padX * 2) / Math.max(orderedMonths.length, 1);
  const barW = Math.min(54, slotW * 0.62);

  return (
    <div
      dir="rtl"
      className="w-full rounded-3xl border border-slate-800/90 bg-[#050b18] p-5 text-slate-100 shadow-2xl space-y-5"
    >
      {/* ۳ کارت خلاصه بالا */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-[#091224] px-5 py-4 flex items-center justify-between">
          <span className="text-xs text-slate-400">سود/زیان خالص کل</span>
          <span
            className={`text-xl font-extrabold tabular-nums ${
              totals.totalPnl >= 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {formatCompact(totals.totalPnl)} ریال
          </span>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#091224] px-5 py-4 flex items-center justify-between">
          <span className="text-xs text-slate-400">سرمایه خالص درگیر</span>
          <span className="text-xl font-extrabold tabular-nums text-sky-400">
            {formatCompact(totals.capital)} ریال
          </span>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#091224] px-5 py-4 flex items-center justify-between">
          <span className="text-xs text-slate-400">پرمیوم دریافتی فروش (Short)</span>
          <span className="text-xl font-extrabold tabular-nums text-amber-400">
            {formatCompact(totals.premium)} ریال
          </span>
        </div>
      </div>

      {/* نمودار اصلی: برآیند ماهانه سود و زیان (SVG واحد ۱۲ ماهه) */}
      <div className="rounded-2xl border border-slate-800 bg-[#091224] p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-100">برآیند ماهانه سود و زیان</h3>
          <span className="text-xs text-slate-400">محقق‌شده + تحقق‌نیافته</span>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full min-w-[760px] h-auto block select-none"
            role="img"
            aria-label="نمودار برآیند ماهانه سود و زیان"
          >
            {[0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = baselineY - chartHeight * ratio;
              return (
                <line
                  key={ratio}
                  x1={padX}
                  x2={svgW - padX}
                  y1={y}
                  y2={y}
                  stroke="#1e293b"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
              );
            })}

            <line
              x1={padX}
              x2={svgW - padX}
              y1={baselineY}
              y2={baselineY}
              stroke="#334155"
              strokeWidth="1.5"
            />

            {orderedMonths.map((m, idx) => {
              const cx = padX + idx * slotW + slotW / 2;
              const x = cx - barW / 2;
              const absVal = Math.abs(m.totalPnl || 0);
              const hasVal = absVal > 0;
              const barH = hasVal ? Math.max(10, (absVal / maxMonthlyAbs) * (chartHeight - 12)) : 0;
              const y = baselineY - barH;
              const isPos = (m.totalPnl || 0) >= 0;

              return (
                <g key={m.month}>
                  <rect
                    x={x}
                    y={chartTop}
                    width={barW}
                    height={chartHeight}
                    rx={10}
                    fill="#0f1b33"
                    stroke="#1e293b"
                    strokeWidth="1"
                  />

                  {hasVal ? (
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={8}
                      fill={isPos ? "#10b981" : "#f43f5e"}
                    />
                  ) : (
                    <line
                      x1={x + 10}
                      x2={x + barW - 10}
                      y1={baselineY - 3}
                      y2={baselineY - 3}
                      stroke="#475569"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  )}

                  <text
                    x={cx}
                    y={topLabelY}
                    textAnchor="middle"
                    fill={hasVal ? (isPos ? "#34d399" : "#fb7185") : "#64748b"}
                    fontSize="13"
                    fontWeight="700"
                  >
                    {formatCompact(m.totalPnl)}
                  </text>

                  <text
                    x={cx}
                    y={svgH - 12}
                    textAnchor="middle"
                    fill="#cbd5e1"
                    fontSize="14"
                    fontWeight="600"
                  >
                    {m.month}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* ردیف پایین: مقایسه سرمایه درگیر و استراتژی‌ها */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-800 bg-[#091224] p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-100">
              سرمایه خالص درگیر در برابر پرمیوم فروش
            </h3>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">سرمایه خالص درگیر</span>
              <span className="font-bold text-sky-400 tabular-nums">
                {formatCompact(totals.capital)} ریال
              </span>
            </div>
            <div className="h-3.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
              <div
                className="h-full rounded-full bg-sky-500 transition-all"
                style={{
                  width: `${totals.capital > 0 ? Math.max(6, (totals.capital / maxCapitalVal) * 100) : 0}%`,
                }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">پرمیوم دریافتی فروش (Short)</span>
              <span className="font-bold text-amber-400 tabular-nums">
                {formatCompact(totals.premium)} ریال
              </span>
            </div>
            <div className="h-3.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-400 transition-all"
                style={{
                  width: `${totals.premium > 0 ? Math.max(6, (totals.premium / maxCapitalVal) * 100) : 0}%`,
                }}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#091224] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-100">عملکرد به تفکیک استراتژی</h3>
          </div>

          {strategyStats.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center">
              معامله‌ای برای نمایش وجود ندارد.
            </div>
          ) : (
            <div className="space-y-4">
              {strategyStats.map((s) => {
                const isPos = s.pnl >= 0;
                const pct = Math.max(6, (Math.abs(s.pnl) / maxStrategyAbs) * 100);
                return (
                  <div key={s.strategy} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200 font-medium">
                        {s.strategy}{" "}
                        <span className="text-slate-400">({s.count} پا)</span>
                      </span>
                      <span
                        className={`font-bold tabular-nums ${
                          isPos ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {formatCompact(s.pnl)} ریال
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isPos ? "bg-emerald-500" : "bg-rose-500"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* تفکیک سالیانه */}
      {yearlySummary.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-[#091224] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-100">برآیند سالیانه</h3>
            <span className="text-xs text-slate-400">بر اساس سال تاریخ ورود</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {yearlySummary.map((y) => (
              <div
                key={y.year}
                className="rounded-xl border border-slate-800 bg-[#0f1b33] px-4 py-3 space-y-1"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-100">سال {y.year}</span>
                  <span className="text-slate-400">{y.legsCount} پا</span>
                </div>
                <div
                  className={`text-base font-extrabold tabular-nums ${
                    y.pnl >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {formatCompact(y.pnl)} ریال
                </div>
                <div className="text-[11px] text-amber-400/90 tabular-nums">
                  پرمیوم: {formatCompact(y.premiumReceived)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
