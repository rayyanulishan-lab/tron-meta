import { useCallback, useEffect, useMemo, useState } from "react";
import { Crown, Loader2, Trophy, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { countryCode2, countryFlag } from "@/lib/countries";

interface Row {
  rank: number;
  display_name: string;
  uid: string;
  country?: string | null;
  profit: number;
  wins: number;
  total: number;
  win_rate: number;
  is_me: boolean;
}

interface Entry {
  key: string;
  name: string;
  flag: string;
  country: string;
  profit: number;
  winRate: number;
  wins: number;
  total: number;
  isMe: boolean;
}

const COUNTRIES: { flag: string; code: string }[] = [
  { flag: "🇺🇸", code: "USA" }, { flag: "🇬🇧", code: "GBR" }, { flag: "🇦🇪", code: "UAE" },
  { flag: "🇩🇪", code: "DEU" }, { flag: "🇯🇵", code: "JPN" }, { flag: "🇧🇷", code: "BRA" },
  { flag: "🇸🇬", code: "SGP" }, { flag: "🇧🇩", code: "BGD" }, { flag: "🇮🇳", code: "IND" },
  { flag: "🇫🇷", code: "FRA" }, { flag: "🇨🇦", code: "CAN" }, { flag: "🇦🇺", code: "AUS" },
  { flag: "🇿🇦", code: "ZAF" }, { flag: "🇳🇬", code: "NGA" }, { flag: "🇰🇷", code: "KOR" },
  { flag: "🇹🇷", code: "TUR" }, { flag: "🇮🇩", code: "IDN" }, { flag: "🇲🇾", code: "MYS" },
  { flag: "🇵🇭", code: "PHL" }, { flag: "🇲🇽", code: "MEX" }, { flag: "🇪🇸", code: "ESP" },
  { flag: "🇮🇹", code: "ITA" }, { flag: "🇳🇱", code: "NLD" }, { flag: "🇵🇱", code: "POL" },
  { flag: "🇸🇦", code: "SAU" }, { flag: "🇪🇬", code: "EGY" }, { flag: "🇻🇳", code: "VNM" },
  { flag: "🇹🇭", code: "THA" }, { flag: "🇵🇰", code: "PAK" }, { flag: "🇦🇷", code: "ARG" },
  { flag: "🇨🇭", code: "CHE" }, { flag: "🇸🇪", code: "SWE" }, { flag: "🇳🇴", code: "NOR" },
  { flag: "🇵🇹", code: "PRT" }, { flag: "🇺🇦", code: "UKR" }, { flag: "🇰🇿", code: "KAZ" },
];

const FIRST = [
  "Alex", "Chen", "Mateo", "Sultan", "Liam", "Noah", "Yusuf", "Elena", "Sofia", "Hiro",
  "Omar", "Lucas", "Mia", "Arjun", "Nikolai", "Diego", "Aiko", "Farah", "Tariq", "Emma",
  "Ravi", "Kenji", "Marco", "Amir", "Zara", "Leo", "Ivan", "Daniela", "Samir", "Jonas",
  "Petra", "Karim", "Thiago", "Ana", "Viktor", "Nadia", "Kwame", "Rina", "Pablo", "Ayaan",
];
const LAST = "ABCDEFGHIJKLMNOPRSTVWZ";

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildGlobal(daySeed: number): Entry[] {
  const rnd = makeRng(daySeed * 2654435761);
  // 1, 2 or 3 traders above 10k
  const bigCount = rnd() < 0.45 ? 1 : rnd() < 0.75 ? 2 : 3;
  const out: Entry[] = [];
  let prev = 0;
  for (let i = 0; i < 100; i++) {
    const c = COUNTRIES[Math.floor(rnd() * COUNTRIES.length)];
    const first = FIRST[Math.floor(rnd() * FIRST.length)];
    const initial = LAST[Math.floor(rnd() * LAST.length)];
    let profit: number;
    if (i < bigCount) {
      profit = 10000 + rnd() * 5200 * (1 - i / (bigCount + 1));
      if (i > 0) profit = Math.min(profit, prev - 120 - rnd() * 400);
      profit = Math.max(profit, 10010 + rnd() * 300);
      if (i > 0 && profit >= prev) profit = prev - 150 - rnd() * 300;
    } else if (i === bigCount) {
      profit = 9850 - rnd() * 600;
    } else {
      const step = 40 + rnd() * 190 + (100 - i) * 0.6;
      profit = prev - step;
    }
    profit = Math.max(profit, 55 + (100 - i) * 2);
    prev = profit;
    const total = 18 + Math.floor(rnd() * 70);
    const winRate = 62 + rnd() * 30;
    out.push({
      key: `g-${i}`,
      name: `${first}_${initial}***`,
      flag: c.flag,
      country: c.code,
      profit: Math.round(profit * 100) / 100,
      winRate: Math.round(winRate * 10) / 10,
      wins: Math.round((total * winRate) / 100),
      total,
      isMe: false,
    });
  }
  return out;
}

const ISO3_TO_2: Record<string, string> = {
  USA: "us", GBR: "gb", UAE: "ae", DEU: "de", JPN: "jp", BRA: "br", SGP: "sg", BGD: "bd",
  IND: "in", FRA: "fr", CAN: "ca", AUS: "au", ZAF: "za", NGA: "ng", KOR: "kr", TUR: "tr",
  IDN: "id", MYS: "my", PHL: "ph", MEX: "mx", ESP: "es", ITA: "it", NLD: "nl", POL: "pl",
  SAU: "sa", EGY: "eg", VNM: "vn", THA: "th", PAK: "pk", ARG: "ar", CHE: "ch", SWE: "se",
  NOR: "no", PRT: "pt", UKR: "ua", KAZ: "kz",
};
const iso2 = (c: string) => (c.length === 2 ? c.toLowerCase() : ISO3_TO_2[c] ?? "");

const fmt = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const BinaryLeaderboard = ({ onClose }: { onClose: () => void }) => {
  const [real, setReal] = useState<Row[]>([]);
  const [myPnl, setMyPnl] = useState<{ profit: number; wins: number; total: number } | null>(null);
  const [loading, setLoading] = useState(true);

  const daySeed = useMemo(() => Math.floor(Date.now() / 86400000), []);
  const globals = useMemo(() => buildGlobal(daySeed), [daySeed]);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await (supabase as any).rpc("binary_leaderboard_v2", { p_period: "today" });
    setReal(((data ?? []) as Row[]).filter((r) => Number(r.profit) > 0));

    const { data: auth } = await supabase.auth.getUser();
    if (auth?.user) {
      const start = new Date();
      start.setUTCHours(0, 0, 0, 0);
      const { data: trades } = await supabase
        .from("binary_trades")
        .select("amount,payout_amount,status")
        .eq("user_id", auth.user.id)
        .eq("is_demo", false)
        .neq("status", "pending")
        .gte("settled_at", start.toISOString());
      const list = trades ?? [];
      setMyPnl({
        profit: list.reduce((s, t: any) => s + (Number(t.payout_amount) - Number(t.amount)), 0),
        wins: list.filter((t: any) => t.status === "win").length,
        total: list.length,
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const merged = useMemo(() => {
    const realEntries: Entry[] = real.map((r) => ({
      key: `r-${r.uid}-${r.rank}`,
      name: r.display_name,
      flag: countryFlag(r.country),
      country: countryCode2(r.country),
      profit: Number(r.profit),
      winRate: Number(r.win_rate),
      wins: Number(r.wins),
      total: Number(r.total),
      isMe: r.is_me,
    }));
    return [...realEntries, ...globals].sort((a, b) => b.profit - a.profit).slice(0, 100);
  }, [real, globals]);

  return (
    <>
      <div className="fixed inset-0 z-[60] bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <div className="sheet-drop fixed inset-x-0 top-0 z-[70] mx-auto flex max-h-[88dvh] max-w-lg flex-col rounded-b-2xl border border-border bg-card shadow-2xl pt-[env(safe-area-inset-top)]">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Trophy className="h-4 w-4 text-primary" /> Today&apos;s top traders
          </div>
          <button onClick={onClose} aria-label="Close" className="text-muted-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        {myPnl && (
          <div className="mx-3 mb-2 rounded-xl border border-primary/40 bg-primary/10 p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Your today</div>
                <div className="text-[11px] text-muted-foreground">
                  {myPnl.wins}/{myPnl.total} won · resets daily
                </div>
              </div>
              <div
                className={`text-lg font-bold tabular-nums ${
                  myPnl.profit >= 0 ? "text-tradeBuy" : "text-tradeSell"
                }`}
              >
                {myPnl.profit >= 0 ? "+" : "-"}${fmt(Math.abs(myPnl.profit))}
              </div>
            </div>
          </div>
        )}

        <div
          className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3"
          style={{ paddingBottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
        >
          {loading && (
            <div className="flex justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          )}

          {!loading && merged.map((e, i) => {
            const rank = i + 1;
            return (
              <div
                key={e.key}
                className={`flex items-center gap-3 rounded-lg border p-3 ${
                  e.isMe ? "border-primary/50 bg-primary/10" : "border-border/50 bg-background/50"
                }`}
              >
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    rank === 1
                      ? "bg-amber-400/20 text-amber-300"
                      : rank === 2
                        ? "bg-slate-300/15 text-slate-200"
                        : rank === 3
                          ? "bg-orange-500/15 text-orange-300"
                          : "bg-muted text-muted-foreground"
                  }`}
                >
                  {rank <= 3 ? <Crown className="h-3.5 w-3.5" /> : rank}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 truncate text-sm font-medium">
                    {iso2(e.country) ? (
                      <img
                        src={`https://flagcdn.com/w40/${iso2(e.country)}.png`}
                        alt={e.country}
                        loading="lazy"
                        className="h-3.5 w-5 shrink-0 rounded-[2px] object-cover"
                      />
                    ) : (
                      <span className="text-base leading-none">🌐</span>
                    )}
                    <span className="truncate">{e.name}</span>
                    {e.isMe && <span className="text-[10px] font-semibold text-primary">YOU</span>}
                  </div>
                  <div className="text-[11px] tabular-nums text-muted-foreground">
                    {e.wins}/{e.total} won · {e.winRate.toFixed(0)}% win rate
                  </div>
                </div>
                <div className="text-right text-sm font-semibold tabular-nums text-tradeBuy">
                  +${fmt(e.profit)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
};

export default BinaryLeaderboard;
