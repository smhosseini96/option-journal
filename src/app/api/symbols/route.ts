import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MarketType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const symbolSchema = z.object({
  symbol: z.string().min(1).max(40),
  market: z.enum(["tse", "ime"]),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const symbols = await prisma.customSymbol.findMany({
    where: { userId: session.userId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ symbols });
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = symbolSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "نماد و نوع بازار الزامی است." }, { status: 400 });
  }

  const symbol = parsed.data.symbol.trim();
  const market = parsed.data.market === "ime" ? MarketType.ime : MarketType.tse;

  const created = await prisma.customSymbol.upsert({
    where: { userId_symbol: { userId: session.userId, symbol } },
    update: { market },
    create: { userId: session.userId, symbol, market },
  });

  return NextResponse.json({ symbol: created }, { status: 201 });
}
