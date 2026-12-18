import { PrismaClient, Role, MarketType } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEFAULT_TRADES } from "../src/data/defaultTrades";

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL || "admin@istore-options.local").toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || "ChangeMe123!";
  const name = process.env.ADMIN_NAME || "مدیر ژورنال";

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: { name },
    create: {
      email,
      name,
      passwordHash,
      role: Role.ADMIN,
      feeSettings: {
        create: {
          stockBuy: 0.003712,
          stockSell: 0.0088,
          imeBuy: 0.00125,
          imeSell: 0.00125,
          optionBuy: 0.0012,
          optionSell: 0.0012,
        },
      },
    },
  });

  const existingCount = await prisma.trade.count({ where: { userId: user.id } });
  if (existingCount === 0) {
    await prisma.trade.createMany({
      data: DEFAULT_TRADES.map((t) => ({
        userId: user.id,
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
    });
  }

  console.log("Seed completed for user:", email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
