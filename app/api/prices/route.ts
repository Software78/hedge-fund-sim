import { NextResponse } from "next/server";
import { TICKERS } from "@/lib/managers";

export async function GET() {
  const apiKey = process.env.NEXT_PUBLIC_FINNHUB_API_KEY;

  if (!apiKey || apiKey === "your_finnhub_api_key_here") {
    // Return realistic mock prices if no API key
    const mockPrices: Record<string, number> = {
      AAPL: 189.5 + (Math.random() - 0.5) * 4,
      NVDA: 875.2 + (Math.random() - 0.5) * 20,
      TSLA: 245.8 + (Math.random() - 0.5) * 10,
      MSFT: 415.3 + (Math.random() - 0.5) * 8,
      AMZN: 182.4 + (Math.random() - 0.5) * 6,
      META: 505.6 + (Math.random() - 0.5) * 12,
      GOOGL: 165.2 + (Math.random() - 0.5) * 5,
      AMD: 168.9 + (Math.random() - 0.5) * 8,
      NFLX: 628.4 + (Math.random() - 0.5) * 15,
      COIN: 225.7 + (Math.random() - 0.5) * 18,
    };
    return NextResponse.json({ prices: mockPrices, source: "mock" });
  }

  try {
    const prices: Record<string, number> = {};
    await Promise.all(
      TICKERS.map(async (ticker) => {
        const res = await fetch(
          `https://finnhub.io/api/v1/quote?symbol=${ticker}&token=${apiKey}`
        );
        const data = await res.json();
        prices[ticker] = data.c || data.pc || 0; // current or prev close
      })
    );
    return NextResponse.json({ prices, source: "finnhub" });
  } catch {
    return NextResponse.json({ error: "Failed to fetch prices" }, { status: 500 });
  }
}
