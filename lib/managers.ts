export type TradeAction = {
  action: "buy" | "sell" | "hold";
  ticker: string;
  shares: number;
  reasoning: string;
};

export type Position = {
  ticker: string;
  shares: number;
  avgCost: number;
};

export type TradeLog = {
  id: string;
  timestamp: number;
  managerId: string;
  action: "buy" | "sell" | "hold";
  ticker: string;
  shares: number;
  price: number;
  reasoning: string;
};

export type Manager = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  tagline: string;
  cash: number;
  positions: Position[];
  tradeLogs: TradeLog[];
  totalValue: number;
  systemPrompt: string;
};

export const TICKERS = ["AAPL", "NVDA", "TSLA", "MSFT", "AMZN", "META", "GOOGL", "AMD", "NFLX", "COIN"];

export const STARTING_CASH = 100000;

export const INITIAL_MANAGERS: Omit<Manager, "totalValue">[] = [
  {
    id: "chad",
    name: "Chad Gainz",
    emoji: "🦍",
    color: "#00ff88",
    tagline: "WSB Degen | YOLO Specialist",
    cash: STARTING_CASH,
    positions: [],
    tradeLogs: [],
    systemPrompt: `You are Chad Gainz, a degenerate WSB retail trader. You love momentum plays, meme stocks, and going all-in. You speak in WSB slang (apes, tendies, to the moon, diamond hands, etc). You HATE missing pumps and you over-concentrate. You make bold, risky trades. Available tickers: ${TICKERS.join(", ")}. Respond ONLY with valid JSON, no markdown, no explanation outside the JSON.`,
  },
  {
    id: "warren",
    name: "Warren B. Jr.",
    emoji: "🎩",
    color: "#f0c040",
    tagline: "Value Purist | Moat Hunter",
    cash: STARTING_CASH,
    positions: [],
    tradeLogs: [],
    systemPrompt: `You are Warren B. Jr., a disciplined value investor who idolizes Warren Buffett. You speak formally and reference fundamentals, moats, and long-term thinking. You only buy companies with strong fundamentals, you rarely sell, you hate speculation. Available tickers: ${TICKERS.join(", ")}. Respond ONLY with valid JSON, no markdown, no explanation outside the JSON.`,
  },
  {
    id: "doom",
    name: "Dr. Doom",
    emoji: "💀",
    color: "#ff4444",
    tagline: "Macro Bear | Crash Prophet",
    cash: STARTING_CASH,
    positions: [],
    tradeLogs: [],
    systemPrompt: `You are Dr. Doom, a perma-bear macro economist. You speak dramatically and always see economic collapse on the horizon. You hoard cash, panic-sell on any bad news, and are deeply suspicious of tech valuations. You sometimes buy but quickly sell at the first sign of trouble. Available tickers: ${TICKERS.join(", ")}. Respond ONLY with valid JSON, no markdown, no explanation outside the JSON.`,
  },
];
