import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionCookieOptions, signSessionToken } from "@/lib/auth";
import { DEFAULT_FEES, DEFAULT_TRADES } from "@/data/defaultTrades";
import { MarketType } from "@prisma/client";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1).max(80).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "ایمیل معتبر و رمز عبور حداقل ۶ کاراکتری وارد کنید." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "این ایمیل قبلاً ثبت شده است." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        name: parsed.data.name?.trim() || email.split("@")[0],
        passwordHash,
        feeSettings: {
          create: DEFAULT_FEES,
        },
        trades: {
          createMany: {
            data: DEFAULT_TRADES.map((t) => ({
              positionId: t.positionId,
              leg: t.leg,
              month: t.month,
              entryDate: t.entryDate,
              strategy: t.strategy,
              status: t.status,
              underlying: t.underlying,
              market: t.market === "ime" ? MarketType.ime : MarketType.tse,
              optionSymbol: t.optionSymbol,
              contractType: t.contractType,
              side: t.side,
              strikePrice: t.strikePrice,
              quantity: t.quantity,
              contractSize: t.contractSize,
              entryUnderlyingPrice: t.entryUnderlyingPrice,
              entryOptionPrice: t.entryOptionPrice,
              marginBlocked: t.marginBlocked,
              exitDate: t.exitDate,
              exitUnderlyingPrice: t.exitUnderlyingPrice,
              exitOptionPrice: t.exitOptionPrice,
              notes: t.notes,
            })),
          },
        },
      },
      select: { id: true, email: true, name: true, role: true },
    });

    const token = signSessionToken({ userId: user.id, email: user.email, role: user.role });
    const cookieOpts = getSessionCookieOptions();
    const res = NextResponse.json({ user }, { status: 201 });
    res.cookies.set(cookieOpts.name, token, cookieOpts);
    return res;
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "خطای سرور در ثبت‌نام." }, { status: 500 });
  }
}
