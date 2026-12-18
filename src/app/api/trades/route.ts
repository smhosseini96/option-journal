import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MarketType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const tradeSchema = z.object({
  positionId: z.coerce.number().int().positive(),
  leg: z.string().min(1).max(30),
  month: z.string().min(1).max(30),
  entryDate: z.string().min(1).max(20),
  strategy: z.string().min(1).max(120),
  status: z.enum(["باز", "بسته"]),
  underlying: z.string().min(1).max(60),
  market: z.enum(["tse", "ime"]).default("tse"),
  optionSymbol: z.string().max(80).default(""),
  contractType: z.enum(["دارایی پایه", "اختیار خرید (Call)", "اختیار فروش (Put)"]),
  side: z.enum(["خرید (Long)", "فروش (Short)"]),
  strikePrice: z.coerce.number().min(0).default(0),
  quantity: z.coerce.number().min(0).default(0),
  contractSize: z.coerce.number().min(1).default(1000),
  entryUnderlyingPrice: z.coerce.number().min(0).default(0),
  entryOptionPrice: z.coerce.number().min(0).default(0),
  marginBlocked: z.coerce.number().min(0).default(0),
  exitDate: z.string().max(20).default(""),
  exitUnderlyingPrice: z.coerce.number().min(0).default(0),
  exitOptionPrice: z.coerce.number().min(0).default(0),
  notes: z.string().max(500).default(""),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const trades = await prisma.trade.findMany({
    where: { userId: session.userId },
    orderBy: [{ positionId: "asc" }, { createdAt: "asc" }],
  });
  return NextResponse.json({ trades });
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = tradeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "اطلاعات معامله نامعتبر است." }, { status: 400 });
  }

  const d = parsed.data;
  const trade = await prisma.trade.create({
    data: {
      userId: session.userId,
      positionId: d.positionId,
      leg: d.leg,
      month: d.month,
      entryDate: d.entryDate,
      strategy: d.strategy,
      status: d.status,
      underlying: d.underlying,
      market: d.market === "ime" ? MarketType.ime : MarketType.tse,
      optionSymbol: d.optionSymbol,
      contractType: d.contractType,
      side: d.side,
      strikePrice: d.strikePrice,
      quantity: d.quantity,
      contractSize: d.contractSize,
      entryUnderlyingPrice: d.entryUnderlyingPrice,
      entryOptionPrice: d.entryOptionPrice,
      marginBlocked: d.marginBlocked,
      exitDate: d.exitDate,
      exitUnderlyingPrice: d.exitUnderlyingPrice,
      exitOptionPrice: d.exitOptionPrice,
      notes: d.notes,
    },
  });

  return NextResponse.json({ trade }, { status: 201 });
}
