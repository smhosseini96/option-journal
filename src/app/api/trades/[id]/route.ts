import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MarketType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const patchTradeSchema = z.object({
  positionId: z.coerce.number().int().positive().optional(),
  leg: z.string().min(1).max(30).optional(),
  month: z.string().min(1).max(30).optional(),
  entryDate: z.string().min(1).max(20).optional(),
  strategy: z.string().min(1).max(120).optional(),
  status: z.enum(["باز", "بسته"]).optional(),
  underlying: z.string().min(1).max(60).optional(),
  market: z.enum(["tse", "ime"]).optional(),
  optionSymbol: z.string().max(80).optional(),
  contractType: z.enum(["دارایی پایه", "اختیار خرید (Call)", "اختیار فروش (Put)"]).optional(),
  side: z.enum(["خرید (Long)", "فروش (Short)"]).optional(),
  strikePrice: z.coerce.number().min(0).optional(),
  quantity: z.coerce.number().min(0).optional(),
  contractSize: z.coerce.number().min(1).optional(),
  entryUnderlyingPrice: z.coerce.number().min(0).optional(),
  entryOptionPrice: z.coerce.number().min(0).optional(),
  marginBlocked: z.coerce.number().min(0).optional(),
  exitDate: z.string().max(20).optional(),
  exitUnderlyingPrice: z.coerce.number().min(0).optional(),
  exitOptionPrice: z.coerce.number().min(0).optional(),
  notes: z.string().max(500).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const existing = await prisma.trade.findFirst({
    where: { id, userId: session.userId },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = patchTradeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const d = parsed.data;
  const updated = await prisma.trade.update({
    where: { id },
    data: {
      ...d,
      market: d.market ? (d.market === "ime" ? MarketType.ime : MarketType.tse) : undefined,
    },
  });

  return NextResponse.json({ trade: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const existing = await prisma.trade.findFirst({
    where: { id, userId: session.userId },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.trade.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
