"use client";

import type { Manager, Position, TradeLog } from "@/lib/managers";
import { INITIAL_MANAGERS, STARTING_CASH, TICKERS } from "@/lib/managers";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

const TRADE_INTERVAL_MS = 15000;

function calcTotalValue(manager: Manager, prices: Record<string, number>) {
  const posValue = manager.positions.reduce(
    (sum, pos) => sum + pos.shares * (prices[pos.ticker] || pos.avgCost),
    0,
  );
  return manager.cash + posValue;
}

export default function Home() {
  const [managers, setManagers] = useState<Manager[]>(
    INITIAL_MANAGERS.map((m) => ({ ...m, totalValue: STARTING_CASH })),
  );
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [priceHistory, setPriceHistory] = useState<
    { time: string; chad: number; warren: number; doom: number }[]
  >([]);
  const [isRunning, setIsRunning] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "leaderboard" | "positions" | "log"
  >("leaderboard");
  const [priceSource, setPriceSource] = useState<string>("—");
  const [tick, setTick] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const tradeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const managersRef = useRef(managers);
  managersRef.current = managers;

  const fetchPrices = useCallback(async () => {
    const res = await fetch("/api/prices");
    const data = await res.json();
    if (data.prices) {
      setPrices(data.prices);
      setPriceSource(data.source === "mock" ? "Simulated" : "Finnhub Live");
    }
  }, []);

  const executeTrade = useCallback(
    async (manager: Manager, currentPrices: Record<string, number>) => {
      try {
        const res = await fetch("/api/trade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            managerId: manager.id,
            cash: manager.cash,
            positions: manager.positions,
            prices: currentPrices,
          }),
        });
        const trade = await res.json();
        if (!trade.action) return;

        setManagers((prev) =>
          prev.map((m) => {
            if (m.id !== manager.id) return m;
            let newCash = m.cash;
            let newPositions = [...m.positions];
            const price = currentPrices[trade.ticker] || 100;

            if (trade.action === "buy" && trade.shares > 0) {
              const cost = trade.shares * price;
              if (cost > newCash) return m;
              newCash -= cost;
              const existing = newPositions.find(
                (p) => p.ticker === trade.ticker,
              );
              if (existing) {
                existing.avgCost =
                  (existing.avgCost * existing.shares + cost) /
                  (existing.shares + trade.shares);
                existing.shares += trade.shares;
              } else {
                newPositions.push({
                  ticker: trade.ticker,
                  shares: trade.shares,
                  avgCost: price,
                });
              }
            } else if (trade.action === "sell" && trade.shares > 0) {
              const pos = newPositions.find((p) => p.ticker === trade.ticker);
              if (!pos) return m;
              newCash += pos.shares * price;
              newPositions = newPositions.filter(
                (p) => p.ticker !== trade.ticker,
              );
            }

            const log: TradeLog = {
              id: Math.random().toString(36).slice(2),
              timestamp: Date.now(),
              managerId: m.id,
              action: trade.action,
              ticker: trade.ticker,
              shares: trade.shares,
              price,
              reasoning: trade.reasoning,
            };

            const updated = {
              ...m,
              cash: newCash,
              positions: newPositions,
              tradeLogs: [log, ...m.tradeLogs].slice(0, 50),
            };
            updated.totalValue = calcTotalValue(updated, currentPrices);
            return updated;
          }),
        );
      } catch (e) {
        console.error("Trade error:", e);
      }
    },
    [],
  );

  useEffect(() => {
    fetchPrices();
    if (isRunning) {
      intervalRef.current = setInterval(fetchPrices, 10000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, fetchPrices]);

  useEffect(() => {
    if (isRunning) {
      tradeTimerRef.current = setInterval(() => {
        setTick((t) => t + 1);
      }, TRADE_INTERVAL_MS);
    }
    return () => {
      if (tradeTimerRef.current) clearInterval(tradeTimerRef.current);
    };
  }, [isRunning]);

  useEffect(() => {
    if (tick === 0 || !isRunning) return;
    const currentManagers = managersRef.current;
    fetch("/api/prices")
      .then((r) => r.json())
      .then((d) => {
        const p = d.prices || {};
        setPrices(p);
        currentManagers.forEach((m) => executeTrade(m, p));
      });
  }, [tick, isRunning, executeTrade]);

  useEffect(() => {
    if (!Object.keys(prices).length) return;
    setManagers((prev) => {
      const updated = prev.map((m) => ({
        ...m,
        totalValue: calcTotalValue(m, prices),
      }));
      const now = new Date().toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setPriceHistory((h) => [
        ...h.slice(-40),
        {
          time: now,
          chad:
            updated.find((m) => m.id === "chad")?.totalValue || STARTING_CASH,
          warren:
            updated.find((m) => m.id === "warren")?.totalValue || STARTING_CASH,
          doom:
            updated.find((m) => m.id === "doom")?.totalValue || STARTING_CASH,
        },
      ]);
      return updated;
    });
  }, [prices]);

  const sorted = [...managers].sort((a, b) => b.totalValue - a.totalValue);

  const allLogs = managers
    .flatMap((m) => m.tradeLogs)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 30);

  return (
    <main className="min-h-screen bg-[#0a0a0f] text-white font-mono overflow-x-hidden pb-12">
      <div className="border-b border-[#1a1a2e] px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            <span className="text-[#00ff88]">AI</span> HEDGE FUND{" "}
            <span className="text-[#00ff88]">SIM</span>
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            3 AI managers · 10 stocks · no real money
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-gray-500">Data Source</div>
            <div
              className={`text-sm font-bold ${priceSource === "Finnhub Live" ? "text-[#00ff88]" : "text-yellow-400"}`}
            >
              {priceSource}
            </div>
          </div>
          <button
            onClick={() => setIsRunning((r) => !r)}
            className={`px-6 py-2 rounded font-bold text-sm transition-all ${
              isRunning
                ? "bg-red-500/20 border border-red-500 text-red-400 hover:bg-red-500/30"
                : "bg-[#00ff88]/20 border border-[#00ff88] text-[#00ff88] hover:bg-[#00ff88]/30"
            }`}
          >
            {isRunning ? "⏸ PAUSE" : "▶ START"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-6">
        {sorted.map((m, rank) => {
          const pnl = m.totalValue - STARTING_CASH;
          const pct = ((m.totalValue - STARTING_CASH) / STARTING_CASH) * 100;
          const lastTrade = m.tradeLogs[0];
          return (
            <div
              key={m.id}
              className="relative rounded-xl border bg-[#0d0d1a] p-5 overflow-hidden"
              style={{ borderColor: m.color + "44" }}
            >
              {rank === 0 && (
                <div
                  className="absolute top-3 right-3 text-xs font-bold px-2 py-0.5 rounded"
                  style={{ background: m.color + "33", color: m.color }}
                >
                  #1 LEADING
                </div>
              )}
              <div className="flex items-center gap-3 mb-4">
                <span className="text-3xl">{m.emoji}</span>
                <div>
                  <div className="font-bold text-lg" style={{ color: m.color }}>
                    {m.name}
                  </div>
                  <div className="text-xs text-gray-500">{m.tagline}</div>
                </div>
              </div>
              <div className="text-3xl font-bold mb-1">
                $
                {m.totalValue.toLocaleString("en-US", {
                  maximumFractionDigits: 0,
                })}
              </div>
              <div
                className={`text-sm font-bold mb-4 ${pnl >= 0 ? "text-[#00ff88]" : "text-red-400"}`}
              >
                {pnl >= 0 ? "+" : ""}$
                {pnl.toLocaleString("en-US", { maximumFractionDigits: 0 })} (
                {pct >= 0 ? "+" : ""}
                {pct.toFixed(2)}%)
              </div>
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>
                  Cash: $
                  {m.cash.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                </span>
                <span>{m.positions.length} positions</span>
              </div>
              {lastTrade && (
                <div
                  className="mt-3 p-2 rounded text-xs"
                  style={{
                    background: m.color + "11",
                    borderLeft: `2px solid ${m.color}`,
                  }}
                >
                  <span
                    className={`font-bold mr-1 ${lastTrade.action === "buy" ? "text-[#00ff88]" : lastTrade.action === "sell" ? "text-red-400" : "text-gray-400"}`}
                  >
                    {lastTrade.action.toUpperCase()}
                  </span>
                  {lastTrade.action !== "hold" && (
                    <span className="text-gray-300">
                      {lastTrade.shares} {lastTrade.ticker} @ $
                      {lastTrade.price.toFixed(2)} —{" "}
                    </span>
                  )}
                  <span className="text-gray-400 italic">
                    "{lastTrade.reasoning}"
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mx-6 mb-6 rounded-xl border border-[#1a1a2e] bg-[#0d0d1a] p-5">
        <div className="text-sm font-bold text-gray-400 mb-4 uppercase tracking-widest">
          Portfolio Value Over Time
        </div>
        {priceHistory.length < 2 ? (
          <div className="h-48 flex items-center justify-center text-gray-600 text-sm">
            {isRunning
              ? "Gathering data..."
              : "Press START to begin simulation"}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={priceHistory}>
              <XAxis
                dataKey="time"
                tick={{ fontSize: 10, fill: "#555" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#555" }}
                tickLine={false}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                contentStyle={{
                  background: "#0d0d1a",
                  border: "1px solid #1a1a2e",
                  borderRadius: 8,
                  fontSize: 12,
                }}
                formatter={(v: unknown) =>
                  `$${Number(v).toLocaleString("en-US", { maximumFractionDigits: 0 })}`
                }
              />
              <Line
                type="monotone"
                dataKey="chad"
                stroke="#00ff88"
                dot={false}
                strokeWidth={2}
              />
              <Line
                type="monotone"
                dataKey="warren"
                stroke="#f0c040"
                dot={false}
                strokeWidth={2}
              />
              <Line
                type="monotone"
                dataKey="doom"
                stroke="#ff4444"
                dot={false}
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
        <div className="flex gap-6 mt-3 text-xs text-gray-500">
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-[#00ff88] inline-block" /> Chad Gainz
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-[#f0c040] inline-block" /> Warren B.
            Jr.
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-[#ff4444] inline-block" /> Dr. Doom
          </span>
        </div>
      </div>

      <div className="mx-6 mb-6">
        <div className="flex gap-2 mb-4">
          {(["leaderboard", "positions", "log"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded text-sm font-bold uppercase tracking-wider transition-all ${
                activeTab === tab
                  ? "bg-[#00ff88]/20 text-[#00ff88] border border-[#00ff88]/40"
                  : "text-gray-500 border border-transparent hover:text-gray-300"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {activeTab === "leaderboard" && (
          <div className="rounded-xl border border-[#1a1a2e] bg-[#0d0d1a] overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1a1a2e] text-gray-500 text-xs uppercase tracking-wider">
                  <th className="text-left p-4">Rank</th>
                  <th className="text-left p-4">Manager</th>
                  <th className="text-right p-4">Total Value</th>
                  <th className="text-right p-4">P&L</th>
                  <th className="text-right p-4">Return</th>
                  <th className="text-right p-4">Trades</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((m, i) => {
                  const pnl = m.totalValue - STARTING_CASH;
                  const pct = (pnl / STARTING_CASH) * 100;
                  return (
                    <tr
                      key={m.id}
                      className="border-b border-[#1a1a2e]/50 hover:bg-white/5"
                    >
                      <td className="p-4 font-bold text-gray-400">#{i + 1}</td>
                      <td className="p-4">
                        <span className="mr-2">{m.emoji}</span>
                        <span style={{ color: m.color }} className="font-bold">
                          {m.name}
                        </span>
                      </td>
                      <td className="p-4 text-right font-bold">
                        $
                        {m.totalValue.toLocaleString("en-US", {
                          maximumFractionDigits: 0,
                        })}
                      </td>
                      <td
                        className={`p-4 text-right font-bold ${pnl >= 0 ? "text-[#00ff88]" : "text-red-400"}`}
                      >
                        {pnl >= 0 ? "+" : ""}$
                        {pnl.toLocaleString("en-US", {
                          maximumFractionDigits: 0,
                        })}
                      </td>
                      <td
                        className={`p-4 text-right font-bold ${pct >= 0 ? "text-[#00ff88]" : "text-red-400"}`}
                      >
                        {pct >= 0 ? "+" : ""}
                        {pct.toFixed(2)}%
                      </td>
                      <td className="p-4 text-right text-gray-400">
                        {m.tradeLogs.length}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "positions" && (
          <div className="grid gap-4">
            {managers.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-[#1a1a2e] bg-[#0d0d1a] p-4"
              >
                <div className="flex items-center gap-2 mb-3">
                  <span>{m.emoji}</span>
                  <span className="font-bold" style={{ color: m.color }}>
                    {m.name}
                  </span>
                  <span className="text-gray-500 text-xs ml-auto">
                    Cash: $
                    {m.cash.toLocaleString("en-US", {
                      maximumFractionDigits: 0,
                    })}
                  </span>
                </div>
                {m.positions.length === 0 ? (
                  <div className="text-gray-600 text-sm">No open positions</div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {m.positions.map((pos: Position) => {
                      const cur = prices[pos.ticker] || pos.avgCost;
                      const gain = ((cur - pos.avgCost) / pos.avgCost) * 100;
                      return (
                        <div
                          key={pos.ticker}
                          className="px-3 py-2 rounded border border-[#1a1a2e] text-xs"
                        >
                          <div className="font-bold text-white">
                            {pos.ticker}
                          </div>
                          <div className="text-gray-400">
                            {pos.shares} shares
                          </div>
                          <div
                            className={
                              gain >= 0 ? "text-[#00ff88]" : "text-red-400"
                            }
                          >
                            {gain >= 0 ? "+" : ""}
                            {gain.toFixed(1)}%
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {activeTab === "log" && (
          <div className="rounded-xl border border-[#1a1a2e] bg-[#0d0d1a] overflow-hidden">
            {allLogs.length === 0 ? (
              <div className="p-8 text-center text-gray-600">
                No trades yet — press START
              </div>
            ) : (
              <div className="divide-y divide-[#1a1a2e]/50">
                {allLogs.map((log) => {
                  const m = managers.find((x) => x.id === log.managerId);
                  return (
                    <div
                      key={log.id}
                      className="p-4 flex items-start gap-4 hover:bg-white/5"
                    >
                      <span className="text-lg mt-0.5">{m?.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="font-bold text-sm"
                            style={{ color: m?.color }}
                          >
                            {m?.name}
                          </span>
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded ${
                              log.action === "buy"
                                ? "bg-[#00ff88]/20 text-[#00ff88]"
                                : log.action === "sell"
                                  ? "bg-red-500/20 text-red-400"
                                  : "bg-gray-500/20 text-gray-400"
                            }`}
                          >
                            {log.action.toUpperCase()}
                          </span>
                          {log.action !== "hold" && (
                            <span className="text-sm text-gray-300">
                              {log.shares} {log.ticker} @ $
                              {log.price.toFixed(2)}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 mt-1 italic">
                          "{log.reasoning}"
                        </div>
                      </div>
                      <div className="text-xs text-gray-600 shrink-0">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 border-t border-[#1a1a2e] bg-[#0a0a0f]/95 backdrop-blur px-4 py-2 flex gap-6 overflow-x-auto text-xs">
        {TICKERS.map((t) => (
          <span key={t} className="shrink-0 text-gray-400">
            <span className="text-white font-bold">{t}</span>{" "}
            <span className="text-[#00ff88]">
              ${prices[t]?.toFixed(2) || "—"}
            </span>
          </span>
        ))}
      </div>
    </main>
  );
}
