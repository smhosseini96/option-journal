import { FeeSettingsDTO, TradeDTO } from "@/data/defaultTrades";

export interface CalculatedTrade extends TradeDTO {
  totalSharesEq: number;
  underlyingCapital: number;
  optionCashflow: number; // + for Long (paid), - for Short (received)
  netCapitalEngaged: number; // Excludes Short option premium received
  feeTotal: number;
  netPnl: number;
  pnlPercent: number;
}

export function calculateTrade(trade: TradeDTO, fees: FeeSettingsDTO): CalculatedTrade {
  const totalSharesEq =
    trade.quantity > 0 && trade.contractSize > 0
      ? trade.quantity * trade.contractSize
      : 0;

  const underlyingCapital =
    trade.contractType === "دارایی پایه"
      ? trade.quantity * trade.entryUnderlyingPrice
      : 0;

  const optionGross = totalSharesEq * trade.entryOptionPrice;
  const isShort = trade.side.includes("Short");
  const optionCashflow =
    trade.contractType === "دارایی پایه"
      ? 0
      : isShort
      ? -optionGross
      : optionGross;

  const netCapitalEngaged =
    underlyingCapital +
    trade.marginBlocked +
    (optionCashflow > 0 ? optionCashflow : 0);

  let entryFee = 0;
  let exitFee = 0;

  if (trade.contractType === "دارایی پایه") {
    const buyRate = trade.market === "ime" ? fees.imeBuy : fees.stockBuy;
    const sellRate = trade.market === "ime" ? fees.imeSell : fees.stockSell;
    entryFee = (isShort ? trade.quantity * trade.exitUnderlyingPrice : underlyingCapital) * buyRate;
    if (trade.status === "بسته") {
      const exitVal = trade.quantity * trade.exitUnderlyingPrice;
      exitFee = exitVal * sellRate;
    }
  } else {
    entryFee = optionGross * (isShort ? fees.optionSell : fees.optionBuy);
    if (trade.status === "بسته") {
      const exitVal = totalSharesEq * trade.exitOptionPrice;
      exitFee = exitVal * (isShort ? fees.optionBuy : fees.optionSell);
    }
  }

  const feeTotal = entryFee + exitFee;

  let grossPnl = 0;
  if (trade.status === "بسته") {
    if (trade.contractType === "دارایی پایه") {
      grossPnl = isShort
        ? (trade.entryUnderlyingPrice - trade.exitUnderlyingPrice) * trade.quantity
        : (trade.exitUnderlyingPrice - trade.entryUnderlyingPrice) * trade.quantity;
    } else {
      grossPnl = isShort
        ? (trade.entryOptionPrice - trade.exitOptionPrice) * totalSharesEq
        : (trade.exitOptionPrice - trade.entryOptionPrice) * totalSharesEq;
    }
  }

  const netPnl = trade.status === "بسته" ? grossPnl - feeTotal : 0;
  const pnlPercent =
    trade.status === "بسته" && netCapitalEngaged > 0
      ? netPnl / netCapitalEngaged
      : 0;

  return {
    ...trade,
    totalSharesEq,
    underlyingCapital,
    optionCashflow,
    netCapitalEngaged,
    feeTotal,
    netPnl,
    pnlPercent,
  };
}
