import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";
import { INITIAL_MANAGERS, TICKERS } from "@/lib/managers";
import type { Position } from "@/lib/managers";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

export async function POST(req: NextRequest) {
  const { managerId, cash, positions, prices } = await req.json();

  const manager = INITIAL_MANAGERS.find((m) => m.id === managerId);
  if (!manager) return NextResponse.json({ error: "Manager not found" }, { status: 400 });

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey === "your_groq_api_key_here") {
    // Rule-based fallback when no Groq key
    return NextResponse.json(getRuleBasedDecision(managerId, cash, positions, prices));
  }

  const portfolioSummary = positions.length === 0
    ? "No positions — all cash."
    : positions.map((p: Position) => `${p.shares} shares of ${p.ticker} @ avg $${p.avgCost.toFixed(2)}`).join(", ");

  const pricesSummary = TICKERS.map((t) => `${t}: $${prices[t]?.toFixed(2)}`).join(", ");

  const userPrompt = `
Current prices: ${pricesSummary}
Your cash: $${cash.toFixed(2)}
Your positions: ${portfolioSummary}

Make ONE trade decision. You can buy (if you have enough cash), sell (if you hold shares), or hold.
If buying, don't spend more than 40% of your cash in one trade.
If selling, sell all shares of that position.

Respond ONLY with this exact JSON structure (no markdown, no extra text):
{
  "action": "buy" | "sell" | "hold",
  "ticker": "TICKER_SYMBOL",
  "shares": number,
  "reasoning": "your in-character explanation (max 120 chars)"
}

For "hold", still pick a ticker and set shares to 0.
`.trim();

  try {
    const completion = await groq.chat.completions.create({
      model: "llama3-70b-8192",
      messages: [
        { role: "system", content: manager.systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.9,
      max_tokens: 200,
    });

    const raw = completion.choices[0]?.message?.content || "";
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found");
    const trade = JSON.parse(jsonMatch[0]);
    return NextResponse.json(trade);
  } catch {
    return NextResponse.json(getRuleBasedDecision(managerId, cash, positions, prices));
  }
}

function getRuleBasedDecision(
  managerId: string,
  cash: number,
  positions: Position[],
  prices: Record<string, number>
) {
  const holdResponse = {
    action: "hold",
    ticker: TICKERS[0],
    shares: 0,
    reasoning: "Watching the market carefully...",
  };

  if (managerId === "chad") {
    // Chad: random momentum buy or hold
    if (cash > 5000 && Math.random() > 0.3) {
      const ticker = TICKERS[Math.floor(Math.random() * TICKERS.length)];
      const price = prices[ticker] || 100;
      const shares = Math.floor((cash * 0.3) / price);
      if (shares < 1) return holdResponse;
      return { action: "buy", ticker, shares, reasoning: "TO THE MOON!! 🚀🦍 diamond hands fam" };
    }
    if (positions.length > 0 && Math.random() > 0.7) {
      const pos = positions[Math.floor(Math.random() * positions.length)];
      return { action: "sell", ticker: pos.ticker, shares: pos.shares, reasoning: "Taking tendies!! 🍗" };
    }
  } else if (managerId === "warren") {
    // Warren: buy quality, rarely sell
    const qualityPicks = ["AAPL", "MSFT", "GOOGL", "AMZN"];
    const owned = positions.map((p: Position) => p.ticker);
    const available = qualityPicks.filter((t) => !owned.includes(t));
    if (available.length > 0 && cash > 10000) {
      const ticker = available[0];
      const price = prices[ticker] || 100;
      const shares = Math.floor((cash * 0.25) / price);
      if (shares < 1) return holdResponse;
      return { action: "buy", ticker, shares, reasoning: "Wonderful company at a fair price. Long-term compounding." };
    }
  } else if (managerId === "doom") {
    // Doom: mostly hold cash, panic sell sometimes
    if (positions.length > 0 && Math.random() > 0.5) {
      const pos = positions[0];
      return { action: "sell", ticker: pos.ticker, shares: pos.shares, reasoning: "The collapse is imminent. SELL EVERYTHING." };
    }
    if (cash > 20000 && Math.random() > 0.7) {
      const ticker = "AAPL";
      const price = prices[ticker] || 100;
      const shares = Math.floor((cash * 0.1) / price);
      if (shares < 1) return holdResponse;
      return { action: "buy", ticker, shares, reasoning: "Reluctantly deploying 10%... I'll regret this." };
    }
  }

  return holdResponse;
}
