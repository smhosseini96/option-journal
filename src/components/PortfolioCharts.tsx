'use client';

import React, { useMemo } from 'react';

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

interface PortfolioChartsProps {
  trades: CalculatedTrade[];
  monthlySummary: MonthlySummaryItem[];
}

const formatCompact = (val: number) => {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(0)}K`;
  return `${sign}${Math.round(abs)}`;
};

export default function PortfolioCharts({ trades, monthlySummary }: PortfolioChartsProps) {
  const strategyStats = useMemo(() => {
    const map = new Map<string, { strategy: string; pnl: number; count: number }>();
    for (const t of trades) {
      const key = t.strategy || 'سایر';
      const cur = map.get(key) ?? { strategy: key, pnl: 0, count: 0 };
      cur.pnl += t.netPnl || 0;
      cur.count += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => Math.abs(b.pnl) - Math.abs(a.pnl));
  }, [trades]);

  const totals = useMemo(() => {
    let capital = 0;
    let premium = 0;
    let totalPnl = 0;
    for (const t of trades) {
      capital += t.netCapitalEngaged || 0;
      premium += t.premiumReceived || 0;
      totalPnl += t.netPnl || 0;
    }
    return { capital, premium, totalPnl };
  }, [trades]);

  const maxMonthlyAbs = useMemo(() => {
    const vals = monthlySummary.map((m) => Math.abs(m.totalPnl || 0));
    return Math.max(...vals, 1);
  }, [monthlySummary]);

  const maxStrategyAbs = useMemo(() => {
    const vals = strategyStats.map((s) => Math.abs(s.pnl || 0));
    return Math.max(...vals, 1);
  }, [strategyStats]);

  const maxCapitalBar = Math.max(totals.capital, totals.premium, 1);

  return (
    <div className="space-y-6" dir="rtl">
      {/* ردیف کارت‌های خلاصه نموداری */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="text-xs text-slate-400">سود/زیان خالص کل</div>
          <div className={`mt-1 text-xl font-bold ${totals.totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatCompact(totals.totalPnl)} ریال
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="text-xs text-slate-400">سرمایه خالص درگیر</div>
          <div className="mt-1 text-xl font-bold text-sky-400">
            {formatCompact(totals.capital)} ریال
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="text-xs text-slate-400">پرمیوم دریافتی فروش (Short)</div>
          <div className="mt-1 text-xl font-bold text-amber-400">
            {formatCompact(totals.premium)} ریال
          </div>
        </div>
      </div>

      {/* نمودار ۱: برآیند ماهانه */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-100">برآیند ماهانه سود و زیان</h3>
          <span className="text-xs text-slate-400">محقق‌شده + تحقق‌نیافته</span>
        </div>

        {monthlySummary.length === 0 ? (
          <div className="text-sm text-slate-400 py-8 text-center">داده‌ای برای نمایش وجود ندارد.</div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4 items-end h-56 pt-6">
            {monthlySummary.map((m) => {
              const pct = Math.min(100, Math.round((Math.abs(m.totalPnl) / maxMonthlyAbs) * 100));
              const isPos = m.totalPnl >= 0;
              return (
                <div key={m.month} className="flex flex-col items-center h-full justify-end gap-2">
                  <span className={`text-[11px] font-medium ${isPos ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {formatCompact(m.totalPnl)}
                  </span>
                  <div className="w-full max-w-[54px] h-36 flex items-end bg-slate-800/60 rounded-xl overflow-hidden p-1">
                    <div
                      className={`w-full rounded-lg transition-all ${isPos ? 'bg-emerald-500' : 'bg-rose-500'}`}
                      style={{ height: `${Math.max(pct, 6)}%` }}
                    />
                  </div>
                  <span className="text-xs text-slate-300">{m.month}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* نمودار ۲ و ۳ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* عملکرد به تفکیک استراتژی */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-4">عملکرد به تفکیک استراتژی</h3>
          <div className="space-y-3">
            {strategyStats.map((s) => {
              const pct = Math.min(100, Math.round((Math.abs(s.pnl) / maxStrategyAbs) * 100));
              const isPos = s.pnl >= 0;
              return (
                <div key={s.strategy} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-200 font-medium">
                      {s.strategy} <span className="text-slate-400">({s.count} پا)</span>
                    </span>
                    <span className={isPos ? 'text-emerald-400' : 'text-rose-400'}>
                      {formatCompact(s.pnl)} ریال
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isPos ? 'bg-emerald-500' : 'bg-rose-500'}`}
                      style={{ width: `${Math.max(pct, 5)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* مقایسه سرمایه درگیر و پرمیوم دریافتی */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-4">سرمایه خالص درگیر در برابر پرمیوم فروش</h3>
          <div className="space-y-5 pt-2">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">سرمایه خالص درگیر</span>
                <span className="text-sky-400 font-semibold">{formatCompact(totals.capital)} ریال</span>
              </div>
              <div className="w-full h-4 bg-slate-800 rounded-lg overflow-hidden">
                <div
                  className="h-full bg-sky-500 rounded-lg"
                  style={{ width: `${Math.max(Math.round((totals.capital / maxCapitalBar) * 100), 6)}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">پرمیوم دریافتی فروش (Short)</span>
                <span className="text-amber-400 font-semibold">{formatCompact(totals.premium)} ریال</span>
              </div>
              <div className="w-full h-4 bg-slate-800 rounded-lg overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-lg"
                  style={{ width: `${Math.max(Math.round((totals.premium / maxCapitalBar) * 100), 6)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
