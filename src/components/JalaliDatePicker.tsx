"use client";

import React, { useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

const JALALI_MONTHS = [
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

function isLeapJalali(year: number): boolean {
  const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 2518];
  let jp = breaks[0];
  let jump = 0;
  for (let j = 1; j < breaks.length; j++) {
    const jm = breaks[j];
    jump = jm - jp;
    if (year < jm) break;
    jp = jm;
  }
  let n = year - jp;
  if (jump - n < 6) n = n - jump + ((jump + 4) / 33) * 33;
  let leap = (((n + 1) % 33) - 1) % 4;
  if (leap === -1) leap = 4;
  return leap === 0;
}

function jalaliMonthLength(year: number, month: number): number {
  if (month <= 6) return 31;
  if (month <= 11) return 30;
  return isLeapJalali(year) ? 30 : 29;
}

function parseDate(value: string): { y: number; m: number; d: number } {
  const parts = (value || "").split("/").map((n) => parseInt(n, 10));
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    return { y: parts[0], m: Math.min(12, Math.max(1, parts[1])), d: Math.min(31, Math.max(1, parts[2])) };
  }
  return { y: 1405, m: 9, d: 16 };
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

interface Props {
  label: string;
  value: string;
  onChange: (formatted: string, monthName: string) => void;
}

export function JalaliDatePicker({ label, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const parsed = parseDate(value);
  const [viewYear, setViewYear] = useState(parsed.y);
  const [viewMonth, setViewMonth] = useState(parsed.m);

  const daysInMonth = jalaliMonthLength(viewYear, viewMonth);

  const selectDay = (day: number) => {
    const formatted = `${viewYear}/${pad2(viewMonth)}/${pad2(day)}`;
    onChange(formatted, JALALI_MONTHS[viewMonth - 1]);
    setOpen(false);
  };

  return (
    <div className="relative">
      <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            const p = parseDate(value);
            setViewYear(p.y);
            setViewMonth(p.m);
            setOpen((prev) => !prev);
          }}
          className="w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white hover:border-blue-500 transition"
        >
          <span>{value || "انتخاب تاریخ شمسی"}</span>
          <Calendar className="w-4 h-4 text-slate-500" />
        </button>
      </div>

      {open && (
        <div className="absolute z-50 mt-1.5 w-72 rounded-xl border border-slate-200 bg-white shadow-xl p-3">
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 1) {
                  setViewMonth(12);
                  setViewYear((y) => y - 1);
                } else {
                  setViewMonth((m) => m - 1);
                }
              }}
              className="p-1 rounded hover:bg-slate-100"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              <span>{JALALI_MONTHS[viewMonth - 1]}</span>
              <input
                type="number"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value) || 1405)}
                className="w-16 text-center border border-slate-200 rounded px-1 py-0.5 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 12) {
                  setViewMonth(1);
                  setViewYear((y) => y + 1);
                } else {
                  setViewMonth((m) => m + 1);
                }
              }}
              className="p-1 rounded hover:bg-slate-100"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const isSelected = parsed.y === viewYear && parsed.m === viewMonth && parsed.d === day;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => selectDay(day)}
                  className={`py-1.5 text-xs rounded-lg transition ${
                    isSelected
                      ? "bg-slate-900 text-white font-bold"
                      : "hover:bg-blue-50 text-slate-700"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                onChange("", "");
                setOpen(false);
              }}
              className="text-slate-500 hover:text-slate-800"
            >
              پاک کردن
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-blue-600 font-medium"
            >
              بستن
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
