"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  LogOut,
  Download,
  Settings,
  X,
  CheckCircle2,
  BarChart3,
} from "lucide-react";
import {
  BUILTIN_SYMBOLS,
  DEFAULT_FEES,
  FeeSettingsDTO,
  LEG_OPTIONS,
  MarketKind,
  PERSIAN_MONTHS,
  STRATEGY_GROUPS,
  SymbolItem,
  TradeDTO,
} from "@/data/defaultTrades";
import { calculateTrade } from "@/lib/calculations";
import { JalaliDatePicker } from "./JalaliDatePicker";
import { AuthForm } from "./AuthForm";
import PortfolioCharts from "./PortfolioCharts";

interface UserInfo {
  id: string;
  email: string;
  name: string | null;
  role: string;
}

const EMPTY_FORM: Omit<TradeDTO, "id"> = {
  positionId: 1,
  leg: "پای ۱",
  month: "آذر",
  entryDate: "1405/09/26",
  strategy: "کاورد کال (Covered Call)",
  status: "باز",
  underlying: "فزر",
  market: "ime",
  optionSymbol: "",
  contractType: "اختیار خرید (Call)",
  side: "فروش (Short)",
  strikePrice: 0,
  quantity: 1,
  contractSize: 1000,
  entryUnderlyingPrice: 0,
  entryOptionPrice: 0,
  marginBlocked: 0,
  exitDate: "",
  exitUnderlyingPrice: 0,
  exitOptionPrice: 0,
  notes: "",
};

function formatRial(n: number): string {
  return new Intl.NumberFormat("fa-IR").format(Math.round(n));
}

function extractJalaliYear(dateStr?: string): string {
  const match = dateStr?.trim().match(/^(\d{4})\//);
  return match ? match[1] : "نامشخص";
}

function countPositionsByStatus<T extends { positionId: number; status: string }>(rows: T[]) {
  const legsByPosition = new Map<number, string[]>();
  for (const row of rows) {
    const list = legsByPosition.get(row.positionId) ?? [];
    list.push(row.status);
    legsByPosition.set(row.positionId, list);
  }

  let openCount = 0;
  let closedCount = 0;

  for (const statuses of legsByPosition.values()) {
    if (statuses.some((s) => s === "باز")) {
      openCount += 1;
    } else if (statuses.length > 0 && statuses.every((s) => s === "بسته")) {
      closedCount += 1;
    }
  }

  return {
    totalPositions: legsByPosition.size,
    openCount,
    closedCount,
  };
}

export function DashboardClient() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [trades, setTrades] = useState<TradeDTO[]>([]);
  const [customSymbols, setCustomSymbols] = useState<SymbolItem[]>([]);
  const [fees, setFees] = useState<FeeSettingsDTO>(DEFAULT_FEES);

  const [activeTab, setActiveTab] = useState<"journal" | "monthly" | "charts" | "settings">("journal");
  const [yearFilter, setYearFilter] = useState<string>("همه");
  const [monthFilter, setMonthFilter] = useState<string>("همه");
  const [statusFilter, setStatusFilter] = useState<string>("همه");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<TradeDTO, "id">>(EMPTY_FORM);

  const [newSymbol, setNewSymbol] = useState("");
  const [newSymbolMarket, setNewSymbolMarket] = useState<MarketKind>("ime");
  const [toast, setToast] = useState<string>("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const loadWorkspace = async () => {
    const meRes = await fetch("/api/auth/me");
    if (!meRes.ok) {
      setUser(null);
      setAuthChecked(true);
      return;
    }
    const meData = await meRes.json();
    setUser(meData.user);
    setAuthChecked(true);

    const [tRes, sRes, fRes] = await Promise.all([
      fetch("/api/trades"),
      fetch("/api/symbols"),
      fetch("/api/fees"),
    ]);
    if (tRes.ok) {
      const tData = await tRes.json();
      setTrades(tData.trades || []);
    }
    if (sRes.ok) {
      const sData = await sRes.json();
      setCustomSymbols(sData.symbols || []);
    }
    if (fRes.ok) {
      const fData = await fRes.json();
      if (fData.fees) setFees(fData.fees);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, []);

  const allSymbols = useMemo(() => {
    const map = new Map<string, SymbolItem>();
    for (const s of BUILTIN_SYMBOLS) map.set(s.symbol, s);
    for (const s of customSymbols) map.set(s.symbol, s);
    return Array.from(map.values());
  }, [customSymbols]);

  const calculatedTrades = useMemo(
    () => trades.map((t) => calculateTrade(t, fees)),
    [trades, fees]
  );

  const availableYears = useMemo(() => {
    const set = new Set(trades.map((t) => extractJalaliYear(t.entryDate)));
    return Array.from(set).sort().reverse();
  }, [trades]);

  // داده‌های هماهنگ‌شده برای کامپوننت نمودارها
  const chartTrades = useMemo(
    () =>
      calculatedTrades.map((t) => ({
        id: t.id,
        month: t.month,
        strategy: t.strategy,
        status: t.status,
        side: t.side,
        netPnl: t.netPnl,
        netCapitalEngaged: t.netCapitalEngaged,
        premiumReceived: t.optionCashflow < 0 ? Math.abs(t.optionCashflow) : 0,
      })),
    [calculatedTrades]
  );

  const filteredTrades = useMemo(() => {
    return calculatedTrades.filter((t) => {
      if (yearFilter !== "همه" && extractJalaliYear(t.entryDate) !== yearFilter) return false;
      if (monthFilter !== "همه" && t.month !== monthFilter) return false;
      if (statusFilter !== "همه" && t.status !== statusFilter) return false;
      return true;
    });
  }, [calculatedTrades, yearFilter, monthFilter, statusFilter]);

  const kpi = useMemo(() => {
    // برای اینکه وضعیت واقعی هر موقعیت چندپایی دقیق باشد، پاهای همان positionId را از کل معاملات محاسبه‌شده می‌خوانیم
    const positionStatusMap = new Map<number, string[]>();
    for (const t of calculatedTrades) {
      const list = positionStatusMap.get(t.positionId) ?? [];
      list.push(t.status);
      positionStatusMap.set(t.positionId, list);
    }

    const filteredPositionIds = new Set(filteredTrades.map((t) => t.positionId));
    let openCount = 0;
    let closedCount = 0;

    for (const posId of filteredPositionIds) {
      const statuses = positionStatusMap.get(posId) ?? [];
      if (statuses.some((s) => s === "باز")) {
        openCount += 1;
      } else if (statuses.length > 0 && statuses.every((s) => s === "بسته")) {
        closedCount += 1;
      }
    }

    let capitalEngaged = 0;
    let shortPremiumReceived = 0;
    let totalFees = 0;
    let netPnl = 0;

    for (const t of filteredTrades) {
      capitalEngaged += t.netCapitalEngaged;
      if (t.optionCashflow < 0) shortPremiumReceived += Math.abs(t.optionCashflow);
      totalFees += t.feeTotal;
      netPnl += t.netPnl;
    }

    return {
      totalPositions: filteredPositionIds.size,
      openCount,
      closedCount,
      capitalEngaged,
      shortPremiumReceived,
      totalFees,
      netPnl,
    };
  }, [calculatedTrades, filteredTrades]);

  const monthlySummary = useMemo(() => {
    const baseTrades =
      yearFilter === "همه"
        ? calculatedTrades
        : calculatedTrades.filter((t) => extractJalaliYear(t.entryDate) === yearFilter);

    return PERSIAN_MONTHS.map((month) => {
      const rows = baseTrades.filter((t) => t.month === month);
      const { openCount, closedCount } = countPositionsByStatus(rows);
      const capital = rows.reduce((s, r) => s + r.netCapitalEngaged, 0);
      const premiumReceived = rows.reduce(
        (s, r) => s + (r.optionCashflow < 0 ? Math.abs(r.optionCashflow) : 0),
        0
      );
      const feesSum = rows.reduce((s, r) => s + r.feeTotal, 0);
      const pnl = rows.reduce((s, r) => s + r.netPnl, 0);
      const realizedPnl = rows
        .filter((r) => r.status === "بسته")
        .reduce((s, r) => s + r.netPnl, 0);
      const unrealizedPnl = rows
        .filter((r) => r.status === "باز")
        .reduce((s, r) => s + r.netPnl, 0);

      return {
        month,
        legsCount: rows.length,
        openCount,
        closedCount,
        capital,
        capitalEngaged: capital,
        premiumReceived,
        feesSum,
        pnl,
        realizedPnl,
        unrealizedPnl,
        totalPnl: pnl,
        roi: capital > 0 ? (pnl / capital) * 100 : 0,
      };
    });
  }, [calculatedTrades, yearFilter]);

  const yearlySummary = useMemo(() => {
    const years = Array.from(
      new Set(calculatedTrades.map((t) => extractJalaliYear(t.entryDate)))
    ).sort();

    return years.map((year) => {
      const rows = calculatedTrades.filter((t) => extractJalaliYear(t.entryDate) === year);
      const { openCount, closedCount } = countPositionsByStatus(rows);
      const capital = rows.reduce((s, r) => s + r.netCapitalEngaged, 0);
      const premiumReceived = rows.reduce(
        (s, r) => s + (r.optionCashflow < 0 ? Math.abs(r.optionCashflow) : 0),
        0
      );
      const feesSum = rows.reduce((s, r) => s + r.feeTotal, 0);
      const pnl = rows.reduce((s, r) => s + r.netPnl, 0);

      return {
        year,
        legsCount: rows.length,
        openCount,
        closedCount,
        capital,
        premiumReceived,
        feesSum,
        pnl,
        roi: capital > 0 ? (pnl / capital) * 100 : 0,
      };
    });
  }, [calculatedTrades]);

  const openNewModal = () => {
    const maxPos = trades.reduce((m, t) => Math.max(m, t.positionId), 0);
    setEditingId(null);
    setForm({ ...EMPTY_FORM, positionId: maxPos + 1 });
    setModalOpen(true);
  };

  const openEditModal = (t: TradeDTO) => {
    setEditingId(t.id);
    const { id: _id, ...rest } = t;
    setForm(rest);
    setModalOpen(true);
  };

  const handleSaveTrade = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      contractSize: form.contractType === "دارایی پایه" ? 1 : form.contractSize || 1000,
    };

    if (editingId) {
      const res = await fetch(`/api/trades/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        setTrades((prev) => prev.map((item) => (item.id === editingId ? data.trade : item)));
        setModalOpen(false);
        showToast("معامله با موفقیت ویرایش شد.");
      }
    } else {
      const res = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        setTrades((prev) => [...prev, data.trade]);
        setModalOpen(false);
        showToast("معامله جدید ثبت شد.");
      }
    }
  };

  const handleDeleteTrade = async (id: string) => {
    if (!confirm("آیا از حذف این ردیف معامله مطمئن هستید؟")) return;
    const res = await fetch(`/api/trades/${id}`, { method: "DELETE" });
    if (res.ok) {
      setTrades((prev) => prev.filter((t) => t.id !== id));
      showToast("معامله حذف شد.");
    }
  };

  const handleAddSymbol = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSymbol.trim()) return;
    const res = await fetch("/api/symbols", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol: newSymbol.trim(), market: newSymbolMarket }),
    });
    if (res.ok) {
      const data = await res.json();
      setCustomSymbols((prev) => [data.symbol, ...prev.filter((s) => s.symbol !== data.symbol.symbol)]);
      setNewSymbol("");
      showToast("نماد دلخواه ذخیره شد.");
    }
  };

  const handleSaveFees = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/fees", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fees),
    });
    if (res.ok) {
      showToast("نرخ کارمزدها ذخیره و روی سود/زیان اعمال شد.");
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "شماره موقعیت",
      "پا",
      "سال",
      "ماه",
      "تاریخ ورود",
      "استراتژی",
      "وضعیت",
      "بازار",
      "نماد پایه",
      "نماد آپشن",
      "نوع",
      "جهت",
      "حجم",
      "ضریب",
      "سرمایه خالص درگیر",
      "پرمیوم دریافتی",
      "کارمزد",
      "سود/زیان خالص",
    ];
    const lines = [
      headers.join(","),
      ...calculatedTrades.map((t) =>
        [
          t.positionId,
          t.leg,
          extractJalaliYear(t.entryDate),
          t.month,
          t.entryDate,
          `"${t.strategy}"`,
          t.status,
          t.market,
          t.underlying,
          `"${t.optionSymbol}"`,
          `"${t.contractType}"`,
          `"${t.side}"`,
          t.quantity,
          t.contractSize,
          Math.round(t.netCapitalEngaged),
          Math.round(t.optionCashflow < 0 ? Math.abs(t.optionCashflow) : 0),
          Math.round(t.feeTotal),
          Math.round(t.netPnl),
        ].join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "iran-options-journal.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setTrades([]);
  };

  if (!authChecked) {
    return <div className="min-h-screen flex items-center justify-center text-slate-600">در حال بررسی نشست...</div>;
  }

  if (!user) {
    return <AuthForm onSuccess={loadWorkspace} />;
  }

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {toast && (
        <div className="fixed bottom-5 left-5 z-50 flex items-center gap-2 bg-slate-900 text-white text-sm px-4 py-3 rounded-xl shadow-lg">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900">ژورنال آپشن بورس ایران و بورس کالا</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            کاربر: {user.name || user.email} • پشتیبانی از ۱ تا ۱۰ پا • کسر کارمزد ۱۴۰۵
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openNewModal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            ثبت معامله
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm hover:bg-slate-50"
          >
            <Download className="w-4 h-4" />
            خروجی CSV
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 text-red-700 text-sm hover:bg-red-50"
          >
            <LogOut className="w-4 h-4" />
            خروج
          </button>
        </div>
      </header>

      {/* KPIs */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500">موقعیت‌های باز / بسته</div>
          <div className="text-xl font-bold mt-1">
            {kpi.openCount} باز / {kpi.closedCount} بسته
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500">سرمایه خالص درگیر (ریال)</div>
          <div className="text-xl font-bold mt-1">{formatRial(kpi.capitalEngaged)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500">پرمیوم دریافتی فروش (Short)</div>
          <div className="text-xl font-bold mt-1 text-emerald-700">
            {formatRial(kpi.shortPremiumReceived)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500">کارمزد کل (ریال)</div>
          <div className="text-xl font-bold mt-1 text-slate-700">{formatRial(kpi.totalFees)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500">برآیند سود / زیان خالص</div>
          <div className={`text-xl font-bold mt-1 ${kpi.netPnl >= 0 ? "text-emerald-700" : "text-red-700"}`}>
            {formatRial(kpi.netPnl)}
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("journal")}
          className={`px-4 py-2 rounded-xl text-sm font-medium ${
            activeTab === "journal" ? "bg-blue-600 text-white" : "bg-white text-slate-700 border border-slate-200"
          }`}
        >
          ژورنال معاملات
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("monthly")}
          className={`px-4 py-2 rounded-xl text-sm font-medium ${
            activeTab === "monthly" ? "bg-blue-600 text-white" : "bg-white text-slate-700 border border-slate-200"
          }`}
        >
          برآیند ماهانه و سالیانه
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("charts")}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium ${
            activeTab === "charts" ? "bg-blue-600 text-white" : "bg-white text-slate-700 border border-slate-200"
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          نمودارها و تحلیل
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium ${
            activeTab === "settings" ? "bg-blue-600 text-white" : "bg-white text-slate-700 border border-slate-200"
          }`}
        >
          <Settings className="w-4 h-4" />
          تنظیمات کارمزد و نمادها
        </button>
      </div>

      {activeTab === "journal" && (
        <section className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
          <div className="flex flex-wrap gap-3">
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm"
            >
              <option value="همه">همه سال‌ها</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm"
            >
              <option value="همه">همه ماه‌ها</option>
              {PERSIAN_MONTHS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm"
            >
              <option value="همه">همه وضعیت‌ها</option>
              <option value="باز">باز</option>
              <option value="بسته">بسته</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="p-2.5">موقعیت / پا</th>
                  <th className="p-2.5">تاریخ ورود</th>
                  <th className="p-2.5">استراتژی</th>
                  <th className="p-2.5">نماد پایه / آپشن</th>
                  <th className="p-2.5">جهت و حجم</th>
                  <th className="p-2.5">وضعیت</th>
                  <th className="p-2.5">سرمایه خالص</th>
                  <th className="p-2.5">پرمیوم</th>
                  <th className="p-2.5">کارمزد</th>
                  <th className="p-2.5">سود/زیان خالص</th>
                  <th className="p-2.5">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {filteredTrades.map((t) => {
                  const isOption = t.contractType !== "دارایی پایه";
                  const isShort = t.side.includes("Short");
                  const premiumAmount = isOption ? Math.abs(t.optionCashflow) : 0;

                  return (
                    <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-2.5 font-semibold">#{t.positionId} • {t.leg}</td>
                      <td className="p-2.5 whitespace-nowrap">{t.entryDate}</td>
                      <td className="p-2.5">{t.strategy}</td>
                      <td className="p-2.5">
                        <span className="font-medium">{t.underlying}</span>
                        <span className="text-[11px] mx-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {t.market === "ime" ? "بورس کالا" : "بورس"}
                        </span>
                        <div className="text-xs text-slate-500">{t.optionSymbol}</div>
                      </td>
                      <td className="p-2.5 whitespace-nowrap">
                        {isShort ? "فروش" : "خرید"} × {formatRial(t.quantity)}
                      </td>
                      <td className="p-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            t.status === "بسته" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="p-2.5 whitespace-nowrap">{formatRial(t.netCapitalEngaged)}</td>
                      <td className="p-2.5 whitespace-nowrap">
                        {isOption ? (
                          <div className="leading-tight">
                            <span
                              className={`font-semibold ${
                                isShort ? "text-emerald-700" : "text-red-700"
                              }`}
                            >
                              {formatRial(premiumAmount)}
                            </span>
                            <div className="text-[10px] text-slate-400">
                              {isShort ? "دریافتی" : "پرداختی"}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="p-2.5 whitespace-nowrap text-amber-700">{formatRial(t.feeTotal)}</td>
                      <td
                        className={`p-2.5 whitespace-nowrap font-bold ${
                          t.netPnl > 0 ? "text-emerald-700" : t.netPnl < 0 ? "text-red-700" : "text-slate-500"
                        }`}
                      >
                        {formatRial(t.netPnl)}
                      </td>
                      <td className="p-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(t)}
                            className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600"
                            title="ویرایش"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTrade(t.id)}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-red-600"
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === "monthly" && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-4 overflow-x-auto space-y-3">
            <h2 className="font-bold text-slate-900 text-sm">تفکیک سالیانه</h2>
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="p-2.5">سال</th>
                  <th className="p-2.5">تعداد پاها</th>
                  <th className="p-2.5">باز (یکتا)</th>
                  <th className="p-2.5">بسته (یکتا)</th>
                  <th className="p-2.5">سرمایه خالص درگیر</th>
                  <th className="p-2.5">پرمیوم دریافتی</th>
                  <th className="p-2.5">کارمزد کل</th>
                  <th className="p-2.5">برآیند خالص</th>
                  <th className="p-2.5">بازدهی (%)</th>
                </tr>
              </thead>
              <tbody>
                {yearlySummary.map((y) => (
                  <tr key={y.year} className="border-b border-slate-100">
                    <td className="p-2.5 font-semibold">{y.year}</td>
                    <td className="p-2.5">{y.legsCount}</td>
                    <td className="p-2.5">{y.openCount}</td>
                    <td className="p-2.5">{y.closedCount}</td>
                    <td className="p-2.5">{formatRial(y.capital)}</td>
                    <td className="p-2.5 font-medium text-emerald-700">{formatRial(y.premiumReceived)}</td>
                    <td className="p-2.5 text-slate-600">{formatRial(y.feesSum)}</td>
                    <td className={`p-2.5 font-bold ${y.pnl >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                      {formatRial(y.pnl)}
                    </td>
                    <td className="p-2.5">{y.roi.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-4 overflow-x-auto space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-slate-900 text-sm">
                تفکیک ماهانه {yearFilter !== "همه" ? `(سال ${yearFilter})` : "(همه سال‌ها)"}
              </h2>
              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-1 text-xs"
              >
                <option value="همه">همه سال‌ها</option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="p-2.5">ماه</th>
                  <th className="p-2.5">تعداد پاها</th>
                  <th className="p-2.5">باز (یکتا)</th>
                  <th className="p-2.5">بسته (یکتا)</th>
                  <th className="p-2.5">سرمایه خالص درگیر</th>
                  <th className="p-2.5">پرمیوم دریافتی</th>
                  <th className="p-2.5">کارمزد کل</th>
                  <th className="p-2.5">برآیند خالص</th>
                  <th className="p-2.5">بازدهی (%)</th>
                </tr>
              </thead>
              <tbody>
                {monthlySummary.map((m) => (
                  <tr key={m.month} className="border-b border-slate-100">
                    <td className="p-2.5 font-semibold">{m.month}</td>
                    <td className="p-2.5">{m.legsCount}</td>
                    <td className="p-2.5">{m.openCount}</td>
                    <td className="p-2.5">{m.closedCount}</td>
                    <td className="p-2.5">{formatRial(m.capital)}</td>
                    <td className="p-2.5 font-medium text-emerald-700">{formatRial(m.premiumReceived)}</td>
                    <td className="p-2.5 text-slate-600">{formatRial(m.feesSum)}</td>
                    <td className={`p-2.5 font-bold ${m.pnl >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                      {formatRial(m.pnl)}
                    </td>
                    <td className="p-2.5">{m.roi.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {activeTab === "charts" && (
        <PortfolioCharts
          trades={chartTrades}
          monthlySummary={monthlySummary}
          yearlySummary={yearlySummary}
        />
      )}

      {activeTab === "settings" && (
        <section className="grid md:grid-cols-2 gap-6">
          <form onSubmit={handleSaveFees} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="font-bold text-slate-900">تنظیمات کارمزد معاملات (نرخ اعشاری)</h2>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <label className="space-y-1">
                <span className="text-xs text-slate-600">خرید سهام (پیش‌فرض 0.003712)</span>
                <input
                  type="number"
                  step="0.000001"
                  value={fees.stockBuy}
                  onChange={(e) => setFees({ ...fees, stockBuy: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-slate-600">فروش سهام (پیش‌فرض 0.0088)</span>
                <input
                  type="number"
                  step="0.000001"
                  value={fees.stockSell}
                  onChange={(e) => setFees({ ...fees, stockSell: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-slate-600">خرید بورس کالا (پیش‌فرض 0.00125)</span>
                <input
                  type="number"
                  step="0.000001"
                  value={fees.imeBuy}
                  onChange={(e) => setFees({ ...fees, imeBuy: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-slate-600">فروش بورس کالا (پیش‌فرض 0.00125)</span>
                <input
                  type="number"
                  step="0.000001"
                  value={fees.imeSell}
                  onChange={(e) => setFees({ ...fees, imeSell: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-slate-600">خرید آپشن (پیش‌فرض 0.0012)</span>
                <input
                  type="number"
                  step="0.000001"
                  value={fees.optionBuy}
                  onChange={(e) => setFees({ ...fees, optionBuy: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-slate-600">فروش آپشن (پیش‌فرض 0.0012)</span>
                <input
                  type="number"
                  step="0.000001"
                  value={fees.optionSell}
                  onChange={(e) => setFees({ ...fees, optionSell: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium">
              ذخیره کارمزدها
            </button>
          </form>

          <form onSubmit={handleAddSymbol} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="font-bold text-slate-900">افزودن نماد پایه دلخواه</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSymbol}
                onChange={(e) => setNewSymbol(e.target.value)}
                placeholder="نام نماد (مثلاً اهرم یا شتاب)"
                className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
              <select
                value={newSymbolMarket}
                onChange={(e) => setNewSymbolMarket(e.target.value as MarketKind)}
                className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
              >
                <option value="ime">بورس کالا</option>
                <option value="tse">سهام / بورس</option>
              </select>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-medium">
                افزودن
              </button>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              {customSymbols.map((s) => (
                <span key={s.symbol} className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                  {s.symbol} ({s.market === "ime" ? "بورس کالا" : "سهام"})
                </span>
              ))}
            </div>
          </form>
        </section>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveTrade}
            className="bg-white rounded-2xl w-full max-w-2xl p-6 space-y-4 shadow-2xl my-8"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900">
                {editingId ? "ویرایش معامله" : "ثبت معامله جدید"}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 hover:bg-slate-100 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <label className="space-y-1">
                <span className="text-xs text-slate-600">شماره موقعیت</span>
                <input
                  type="number"
                  required
                  value={form.positionId}
                  onChange={(e) => setForm({ ...form, positionId: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs text-slate-600">شماره پا (تا ۱۰ پا)</span>
                <select
                  value={form.leg}
                  onChange={(e) => setForm({ ...form, leg: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                >
                  {LEG_OPTIONS.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs text-slate-600">وضعیت</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as "باز" | "بسته" })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                >
                  <option value="باز">باز</option>
                  <option value="بسته">بسته</option>
                </select>
              </label>

              <JalaliDatePicker
                label="تاریخ ورود (شمسی)"
                value={form.entryDate}
                onChange={(formatted, monthName) =>
                  setForm({ ...form, entryDate: formatted, month: monthName || form.month })
                }
              />

              <label className="space-y-1">
                <span className="text-xs text-slate-600">ماه معامله</span>
                <select
                  value={form.month}
                  onChange={(e) => setForm({ ...form, month: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                >
                  {PERSIAN_MONTHS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs text-slate-600">نماد پایه</span>
                <select
                  value={form.underlying}
                  onChange={(e) => {
                    const sym = allSymbols.find((s) => s.symbol === e.target.value);
                    setForm({
                      ...form,
                      underlying: e.target.value,
                      market: sym?.market || form.market,
                    });
                  }}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                >
                  {allSymbols.map((s) => (
                    <option key={s.symbol} value={s.symbol}>
                      {s.symbol} ({s.market === "ime" ? "بورس کالا" : "سهام"})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 col-span-2 sm:col-span-3">
                <span className="text-xs text-slate-600">استراتژی</span>
                <select
                  value={form.strategy}
                  onChange={(e) => setForm({ ...form, strategy: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                >
                  {STRATEGY_GROUPS.map((g) => (
                    <optgroup key={g.group} label={g.group}>
                      {g.items.map((item) => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs text-slate-600">نماد آپشن / توضیح</span>
                <input
                  type="text"
                  value={form.optionSymbol}
                  onChange={(e) => setForm({ ...form, optionSymbol: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs text-slate-600">نوع قرارداد</span>
                <select
                  value={form.contractType}
                  onChange={(e) => {
                    const ct = e.target.value as TradeDTO["contractType"];
                    setForm({
                      ...form,
                      contractType: ct,
                      contractSize: ct === "دارایی پایه" ? 1 : 1000,
                    });
                  }}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                >
                  <option value="دارایی پایه">دارایی پایه</option>
                  <option value="اختیار خرید (Call)">اختیار خرید (Call)</option>
                  <option value="اختیار فروش (Put)">اختیار فروش (Put)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs text-slate-600">جهت معامله</span>
                <select
                  value={form.side}
                  onChange={(e) => setForm({ ...form, side: e.target.value as TradeDTO["side"] })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                >
                  <option value="خرید (Long)">خرید (Long)</option>
                  <option value="فروش (Short)">فروش (Short)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs text-slate-600">حجم / تعداد</span>
                <input
                  type="number"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs text-slate-600">قیمت ورود پایه</span>
                <input
                  type="number"
                  value={form.entryUnderlyingPrice}
                  onChange={(e) => setForm({ ...form, entryUnderlyingPrice: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs text-slate-600">قیمت ورود آپشن</span>
                <input
                  type="number"
                  value={form.entryOptionPrice}
                  onChange={(e) => setForm({ ...form, entryOptionPrice: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs text-slate-600">وجه تضمین بلوکه‌شده</span>
                <input
                  type="number"
                  value={form.marginBlocked}
                  onChange={(e) => setForm({ ...form, marginBlocked: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>

              <JalaliDatePicker
                label="تاریخ خروج (شمسی)"
                value={form.exitDate}
                onChange={(formatted) => setForm({ ...form, exitDate: formatted })}
              />

              <label className="space-y-1">
                <span className="text-xs text-slate-600">قیمت خروج پایه</span>
                <input
                  type="number"
                  value={form.exitUnderlyingPrice}
                  onChange={(e) => setForm({ ...form, exitUnderlyingPrice: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs text-slate-600">قیمت خروج آپشن</span>
                <input
                  type="number"
                  value={form.exitOptionPrice}
                  onChange={(e) => setForm({ ...form, exitOptionPrice: Number(e.target.value) })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium"
              >
                ذخیره
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
