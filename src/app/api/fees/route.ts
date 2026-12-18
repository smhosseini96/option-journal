import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { DEFAULT_FEES } from "@/data/defaultTrades";

const feeSchema = z.object({
  stockBuy: z.coerce.number().min(0).max(0.2),
  stockSell: z.coerce.number().min(0).max(0.2),
  imeBuy: z.coerce.number().min(0).max(0.2),
  imeSell: z.coerce.number().min(0).max(0.2),
  optionBuy: z.coerce.number().min(0).max(0.2),
  optionSell: z.coerce.number().min(0).max(0.2),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const fees = await prisma.feeSettings.findUnique({
    where: { userId: session.userId },
  });
  return NextResponse.json({ fees: fees ?? DEFAULT_FEES });
}

export async function PUT(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = feeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "نرخ کارمزد نامعتبر است." }, { status: 400 });
  }

  const fees = await prisma.feeSettings.upsert({
    where: { userId: session.userId },
    update: parsed.data,
    create: { userId: session.userId, ...parsed.data },
  });

  return NextResponse.json({ fees });
}
