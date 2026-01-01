"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CalendarDays,
  CheckCircle2,
  NotebookPen,
  Timer,
  Sparkles,
  Flame,
  Plus,
  X,
  ListTodo,
  LayoutDashboard,
  Compass,
  Target,
  ChevronRight,
  TrendingUp,
  Image as ImageIcon,
  BadgeCheck,
  BadgeX,
  MinusCircle,
  Trash2,
  Maximize2,
} from "lucide-react";
import { deleteTradeImage, getTradeImage, saveTradeImage } from "../lib/tradingImages";

type Tab = "dashboard" | "journeys" | "trading" | "tasks" | "calendar" | "journal";

type Todo = { id: string; text: string; done: boolean; createdAt: string };

type JournalMode = "Daily" | "Emotional" | "Thinking" | "Decisions" | "Gratitude";
type JournalEntry = { id: string; date: string; mode: JournalMode; text: string; updatedAt: string };

type Milestone = { id: string; text: string; done: boolean; createdAt: string };
type Journey = {
  id: string;
  name: string;
  purpose: string;
  progress: number; // 0..100
  createdAt: string;
  milestones: Milestone[];
};

type TradeOutcome = "WIN" | "LOSS" | "BE";
type Trade = {
  id: string;
  date: string; // YYYY-MM-DD (Cairo)
  time: string; // HH:MM (Cairo)
  symbol: string;
  side: "LONG" | "SHORT";
  setup: string;
  session: "Asia" | "London" | "NY" | "Other";
  riskR: number; // risk in R (e.g., 1)
  resultR: number; // +2, -1, 0
  outcome: TradeOutcome;
  notes: string;
  imageIds: string[]; // blobs in IndexedDB
  createdAt: string;
};

type TradingDayJournal = {
  date: string; // YYYY-MM-DD
  plan: string;
  execution: string;
  mistakes: string;
  lessons: string;
  score: number; // 1..10
  updatedAt: string;
};

const TZ = "Africa/Cairo";

function uid() {
  return Math.random().toString(36).slice(2, 10) + "-" + Date.now().toString(36);
}
function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}
function loadLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
function saveLS(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}
function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function cairoISODate(d: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}
function cairoTimeHHMM(d: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}
function formatInCairo(d: Date) {
  const datePart = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);

  const timePart = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(d);

  return `${datePart} • ${timePart}`;
}
function daysUntilNextYearCairo(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const y = Number(parts.find((p) => p.type === "year")?.value);
  const m = Number(parts.find((p) => p.type === "month")?.value);
  const d = Number(parts.find((p) => p.type === "day")?.value);

  const cairoTodayLocal = new Date(y, m - 1, d);
  const nextYearStart = new Date(2027, 0, 1);

  const diffMs = startOfDay(nextYearStart).getTime() - startOfDay(cairoTodayLocal).getTime();
  return Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24)));
}
function daysLeftIn2026ExcludingToday(now: Date) {
  const untilNextYear = daysUntilNextYearCairo(now);
  return Math.max(0, untilNextYear - 1);
}
function percentOfYearElapsed(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const y = Number(parts.find((p) => p.type === "year")?.value);
  const m = Number(parts.find((p) => p.type === "month")?.value);
  const d = Number(parts.find((p) => p.type === "day")?.value);

  const start = new Date(2026, 0, 1);
  const current = new Date(y, m - 1, d);

  const dayIndex = Math.max(
    0,
    Math.round((startOfDay(current).getTime() - startOfDay(start).getTime()) / (1000 * 60 * 60 * 24))
  );
  const total = 365;
  const elapsed = Math.min(total, dayIndex + 1);
  return Math.round((elapsed / total) * 100);
}

const pageAnim = {
  initial: { opacity: 0, y: 12, filter: "blur(6px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  exit: { opacity: 0, y: 10, filter: "blur(6px)" },
};

function Pill({
  active,
  children,
  onClick,
}: {
  active?: boolean;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={[
        "rounded-full border px-3 py-1.5 text-xs transition",
        "backdrop-blur-xl",
        active
          ? "border-white/25 bg-white/[0.10] text-white"
          : "border-white/10 bg-white/[0.04] text-white/70 hover:text-white hover:bg-white/[0.07]",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function GlassCard({
  title,
  icon,
  right,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      layout
      className={[
        "rounded-3xl border border-white/10",
        "bg-white/[0.04] backdrop-blur-2xl",
        "shadow-[0_20px_60px_rgba(0,0,0,0.45)]",
      ].join(" ")}
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 250, damping: 22 }}
    >
      <div className="flex items-center justify-between gap-3 px-5 pt-5">
        <div className="flex items-center gap-2">
          <span className="text-white/80">{icon}</span>
          <h3 className="text-white/90 font-semibold tracking-tight">{title}</h3>
        </div>
        {right}
      </div>
      <div className="p-5 pt-4">{children}</div>
    </motion.div>
  );
}

function ProgressRing({ value }: { value: number }) {
  const v = clamp(value, 0, 100);
  const r = 34;
  const c = 2 * Math.PI * r;
  const dash = c * (1 - v / 100);

  return (
    <div className="relative h-[92px] w-[92px]">
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <circle cx="50" cy="50" r={r} stroke="rgba(255,255,255,0.10)" strokeWidth="10" fill="none" />
        <motion.circle
          cx="50"
          cy="50"
          r={r}
          stroke="rgba(255,255,255,0.75)"
          strokeWidth="10"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: dash }}
          transition={{ duration: 0.9, ease: "easeInOut" }}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <div className="text-lg font-semibold text-white">{v}%</div>
          <div className="text-[11px] text-white/50 -mt-0.5">elapsed</div>
        </div>
      </div>
    </div>
  );
}

function MiniBar({ value }: { value: number }) {
  const v = clamp(value, 0, 100);
  return (
    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
      <motion.div
        className="h-full bg-white/70"
        initial={{ width: 0 }}
        animate={{ width: `${v}%` }}
        transition={{ duration: 0.8, ease: "easeInOut" }}
      />
    </div>
  );
}

function TrendingDot() {
  return (
    <span className="relative inline-flex h-5 w-5 items-center justify-center">
      <span className="absolute inline-flex h-5 w-5 animate-ping rounded-full bg-white/20" />
      <span className="inline-flex h-2.5 w-2.5 rounded-full bg-white/70" />
    </span>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="text-xs text-white/50">{label}</div>
      <div className="mt-1 text-xl font-semibold text-white/90">{String(value)}</div>
    </div>
  );
}

function OutcomeBadge({ outcome, compact }: { outcome: TradeOutcome; compact?: boolean }) {
  const base = "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs";
  if (outcome === "WIN") {
    return (
      <span className={`${base} border-white/20 bg-white/[0.08] text-white`}>
        <BadgeCheck className="h-4 w-4" /> {compact ? "WIN" : "Win"}
      </span>
    );
  }
  if (outcome === "LOSS") {
    return (
      <span className={`${base} border-white/20 bg-white/[0.06] text-white/80`}>
        <BadgeX className="h-4 w-4" /> {compact ? "LOSS" : "Loss"}
      </span>
    );
  }
  return (
    <span className={`${base} border-white/15 bg-white/[0.04] text-white/70`}>
      <MinusCircle className="h-4 w-4" /> {compact ? "BE" : "Break-even"}
    </span>
  );
}

function SidePill({ side }: { side: "LONG" | "SHORT" }) {
  return (
    <span className="rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs text-white/75">{side}</span>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="text-xs text-white/50 mb-2">{label}</div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-24 w-full resize-none rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-sm text-white/90 placeholder:text-white/35 outline-none"
      />
    </div>
  );
}

function IconButton({
  onClick,
  children,
  title,
}: {
  onClick?: () => void;
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className="rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-white/75 hover:text-white hover:bg-white/[0.09] transition"
    >
      {children}
    </button>
  );
}

function getMonthName(year: number, month: number) {
  const d = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(d);
}

/** Build month grid */
function buildMonthGrid(isoDate: string) {
  const [yy, mm] = isoDate.split("-").map(Number);
  const first = new Date(yy, mm - 1, 1);
  const startWeekday = first.getDay(); // 0 Sun
  const daysInMonth = new Date(yy, mm, 0).getDate();

  const cells: { label: string; date?: string }[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push({ label: "" });
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${yy}-${String(mm).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ label: String(d), date: key });
  }
  while (cells.length % 7 !== 0) cells.push({ label: "" });

  return { yy, mm, cells, title: getMonthName(yy, mm) };
}

export default function Page() {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [now, setNow] = useState<Date>(() => new Date());

  // global selected date (calendar + journal + trading day)
  const [selectedDate, setSelectedDate] = useState<string>("");

  // tasks
  const [todos, setTodos] = useState<Todo[]>([]);
  const [todoText, setTodoText] = useState("");

  // journal
  const [journalMode, setJournalMode] = useState<JournalMode>("Daily");
  const [journalText, setJournalText] = useState("");
  const [entries, setEntries] = useState<JournalEntry[]>([]);

  // journeys
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [activeJourneyId, setActiveJourneyId] = useState<string>("");
  const activeJourney = useMemo(
    () => journeys.find((j) => j.id === activeJourneyId) || null,
    [journeys, activeJourneyId]
  );
  const [newJourneyName, setNewJourneyName] = useState("");
  const [newJourneyPurpose, setNewJourneyPurpose] = useState("");
  const [milestoneText, setMilestoneText] = useState("");

  // trading
  const [trades, setTrades] = useState<Trade[]>([]);
  const [dayJournals, setDayJournals] = useState<TradingDayJournal[]>([]);

  const [symbol, setSymbol] = useState("XAUUSD");
  const [side, setSide] = useState<"LONG" | "SHORT">("LONG");
  const [setup, setSetup] = useState("Breakout");
  const [session, setSession] = useState<Trade["session"]>("London");
  const [riskR, setRiskR] = useState(1);
  const [resultR, setResultR] = useState(0);
  const [outcome, setOutcome] = useState<TradeOutcome>("BE");
  const [tradeNotes, setTradeNotes] = useState("");
  const [tradeImageIds, setTradeImageIds] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // day journal editor (for selectedDate)
  const [dayPlan, setDayPlan] = useState("");
  const [dayExecution, setDayExecution] = useState("");
  const [dayMistakes, setDayMistakes] = useState("");
  const [dayLessons, setDayLessons] = useState("");
  const [dayScore, setDayScore] = useState(7);

  // image previews (object URLs)
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});

  // image viewer modal
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerImageId, setViewerImageId] = useState<string | null>(null);
  const [viewerFullscreen, setViewerFullscreen] = useState(false);

  // live time tick
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // init load
  useEffect(() => {
    const today = cairoISODate(new Date());
    setSelectedDate(today);

    setTodos(loadLS<Todo[]>("year26.todos", []));
    setEntries(loadLS<JournalEntry[]>("year26.journal", []));
    const loadedJourneys = loadLS<Journey[]>("year26.journeys", []);
    setJourneys(loadedJourneys);
    if (loadedJourneys[0]?.id) setActiveJourneyId(loadedJourneys[0].id);

    const loadedTrades = loadLS<Trade[]>("year26.trades", []);
    setTrades(loadedTrades);

    setDayJournals(loadLS<TradingDayJournal[]>("year26.tradingDayJournal", []));

    // journal editor defaults
    setJournalMode("Daily");
    // load journal for today + daily
    const todayDaily = loadLS<JournalEntry[]>("year26.journal", []).find((e) => e.date === today && e.mode === "Daily");
    setJournalText(todayDaily?.text ?? "");

    // load trading day journal for today
    const day = loadLS<TradingDayJournal[]>("year26.tradingDayJournal", []).find((x) => x.date === today);
    setDayPlan(day?.plan ?? "");
    setDayExecution(day?.execution ?? "");
    setDayMistakes(day?.mistakes ?? "");
    setDayLessons(day?.lessons ?? "");
    setDayScore(day?.score ?? 7);
  }, []);

  // persist
  useEffect(() => saveLS("year26.todos", todos), [todos]);
  useEffect(() => saveLS("year26.journal", entries), [entries]);
  useEffect(() => saveLS("year26.journeys", journeys), [journeys]);
  useEffect(() => saveLS("year26.trades", trades), [trades]);
  useEffect(() => saveLS("year26.tradingDayJournal", dayJournals), [dayJournals]);

  // derived
  const cairoStamp = useMemo(() => formatInCairo(now), [now]);
  const daysUntil2027 = useMemo(() => daysUntilNextYearCairo(now), [now]);
  const daysLeftExToday = useMemo(() => daysLeftIn2026ExcludingToday(now), [now]);
  const yearPct = useMemo(() => percentOfYearElapsed(now), [now]);

  const openTodos = useMemo(() => todos.filter((t) => !t.done), [todos]);
  const doneCount = useMemo(() => todos.filter((t) => t.done).length, [todos]);
  const todayTop3 = useMemo(() => openTodos.slice(0, 3), [openTodos]);

  const entriesForSelectedDate = useMemo(
    () => entries.filter((e) => e.date === selectedDate),
    [entries, selectedDate]
  );

  const topJourneys = useMemo(
    () => journeys.slice().sort((a, b) => b.progress - a.progress).slice(0, 3),
    [journeys]
  );

  const tradesForDay = useMemo(
    () => trades.filter((t) => t.date === selectedDate).sort((a, b) => (a.time < b.time ? 1 : -1)),
    [trades, selectedDate]
  );

  const tradingStats = useMemo(() => {
    const total = trades.length;
    const wins = trades.filter((t) => t.outcome === "WIN").length;
    const losses = trades.filter((t) => t.outcome === "LOSS").length;
    const be = trades.filter((t) => t.outcome === "BE").length;
    const winRate = total ? Math.round((wins / total) * 100) : 0;
    const avgR = total ? Number((trades.reduce((s, t) => s + t.resultR, 0) / total).toFixed(2)) : 0;
    const sumR = Number(trades.reduce((s, t) => s + t.resultR, 0).toFixed(2));
    return { total, wins, losses, be, winRate, avgR, sumR };
  }, [trades]);

  const monthGrid = useMemo(() => buildMonthGrid(selectedDate || cairoISODate(new Date())), [selectedDate]);

  // indicators per date (calendar dots)
  const tradesByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of trades) map.set(t.date, (map.get(t.date) ?? 0) + 1);
    return map;
  }, [trades]);

  const journalByDate = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) set.add(e.date);
    return set;
  }, [entries]);

  const tasksByDate = useMemo(() => {
    // we don’t store due dates for tasks; show only if tasks exist (global)
    // you can extend later. Here keep simple.
    return openTodos.length;
  }, [openTodos.length]);

  // -------- Actions: Tasks --------
  function addTodo() {
    const text = todoText.trim();
    if (!text) return;
    const item: Todo = { id: uid(), text, done: false, createdAt: new Date().toISOString() };
    setTodos((p) => [item, ...p]);
    setTodoText("");
  }
  function toggleTodo(id: string) {
    setTodos((p) => p.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }
  function removeTodo(id: string) {
    setTodos((p) => p.filter((t) => t.id !== id));
  }

  // -------- Actions: Journal --------
  function loadEntryToEditor(mode: JournalMode, date: string) {
    setJournalMode(mode);
    const found = entries.find((e) => e.date === date && e.mode === mode);
    setJournalText(found?.text ?? "");
  }

  function saveJournal() {
    const text = journalText.trim();
    if (!text || !selectedDate) return;
    const existingIdx = entries.findIndex((e) => e.date === selectedDate && e.mode === journalMode);
    const entry: JournalEntry = {
      id: existingIdx >= 0 ? entries[existingIdx].id : uid(),
      date: selectedDate,
      mode: journalMode,
      text,
      updatedAt: new Date().toISOString(),
    };
    setEntries((p) => {
      if (existingIdx >= 0) {
        const copy = [...p];
        copy[existingIdx] = entry;
        return copy;
      }
      return [entry, ...p];
    });
  }

  // -------- Actions: Journeys --------
  function addJourney() {
    const name = newJourneyName.trim();
    const purpose = newJourneyPurpose.trim();
    if (!name) return;
    const j: Journey = { id: uid(), name, purpose, progress: 0, createdAt: new Date().toISOString(), milestones: [] };
    setJourneys((p) => [j, ...p]);
    setActiveJourneyId(j.id);
    setNewJourneyName("");
    setNewJourneyPurpose("");
  }
  function updateJourneyProgress(id: string, progress: number) {
    setJourneys((p) => p.map((j) => (j.id === id ? { ...j, progress } : j)));
  }
  function renameJourney(id: string, name: string) {
    setJourneys((p) => p.map((j) => (j.id === id ? { ...j, name } : j)));
  }
  function updatePurpose(id: string, purpose: string) {
    setJourneys((p) => p.map((j) => (j.id === id ? { ...j, purpose } : j)));
  }
  function deleteJourney(id: string) {
    setJourneys((p) => p.filter((j) => j.id !== id));
    if (activeJourneyId === id) {
      const remaining = journeys.filter((j) => j.id !== id);
      setActiveJourneyId(remaining[0]?.id ?? "");
    }
  }
  function addMilestone() {
    const text = milestoneText.trim();
    if (!text || !activeJourney) return;
    const m: Milestone = { id: uid(), text, done: false, createdAt: new Date().toISOString() };
    setJourneys((p) =>
      p.map((j) => (j.id === activeJourney.id ? { ...j, milestones: [m, ...j.milestones] } : j))
    );
    setMilestoneText("");
  }
  function toggleMilestone(mid: string) {
    if (!activeJourney) return;
    setJourneys((p) =>
      p.map((j) => {
        if (j.id !== activeJourney.id) return j;
        return { ...j, milestones: j.milestones.map((m) => (m.id === mid ? { ...m, done: !m.done } : m)) };
      })
    );
  }
  function removeMilestone(mid: string) {
    if (!activeJourney) return;
    setJourneys((p) =>
      p.map((j) => (j.id === activeJourney.id ? { ...j, milestones: j.milestones.filter((m) => m.id !== mid) } : j))
    );
  }

  // -------- Trading helpers --------
  function syncOutcomeFromResult(r: number): TradeOutcome {
    if (r > 0) return "WIN";
    if (r < 0) return "LOSS";
    return "BE";
  }

  function loadDayJournal(date: string) {
    const found = dayJournals.find((j) => j.date === date);
    setDayPlan(found?.plan ?? "");
    setDayExecution(found?.execution ?? "");
    setDayMistakes(found?.mistakes ?? "");
    setDayLessons(found?.lessons ?? "");
    setDayScore(found?.score ?? 7);
  }

  function saveDayJournal() {
    if (!selectedDate) return;
    const entry: TradingDayJournal = {
      date: selectedDate,
      plan: dayPlan.trim(),
      execution: dayExecution.trim(),
      mistakes: dayMistakes.trim(),
      lessons: dayLessons.trim(),
      score: clamp(Number(dayScore) || 7, 1, 10),
      updatedAt: new Date().toISOString(),
    };
    setDayJournals((prev) => {
      const idx = prev.findIndex((x) => x.date === selectedDate);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = entry;
        return copy;
      }
      return [entry, ...prev];
    });
  }

  async function onPickTradeImages(files: FileList | null) {
    if (!files || files.length === 0) return;

    const newIds: string[] = [];
    for (const f of Array.from(files)) {
      const id = uid();
      await saveTradeImage(id, f);
      newIds.push(id);

      const blob = await getTradeImage(id);
      if (blob) {
        const url = URL.createObjectURL(blob);
        setPreviewUrls((p) => ({ ...p, [id]: url }));
      }
    }
    setTradeImageIds((p) => [...p, ...newIds]);
  }

  async function removePickedImage(id: string) {
    const url = previewUrls[id];
    if (url) URL.revokeObjectURL(url);
    setPreviewUrls((p) => {
      const copy = { ...p };
      delete copy[id];
      return copy;
    });
    setTradeImageIds((p) => p.filter((x) => x !== id));
    await deleteTradeImage(id);
  }

  function addTrade() {
    const sym = symbol.trim().toUpperCase();
    if (!selectedDate || !sym) return;

    const rr = Number(resultR);
    const trade: Trade = {
      id: uid(),
      date: selectedDate,
      time: cairoTimeHHMM(new Date()),
      symbol: sym,
      side,
      setup: setup.trim() || "—",
      session,
      riskR: Number(riskR) || 1,
      resultR: rr,
      outcome: syncOutcomeFromResult(rr),
      notes: tradeNotes.trim(),
      imageIds: tradeImageIds,
      createdAt: new Date().toISOString(),
    };

    setTrades((p) => [trade, ...p]);

    // reset
    setResultR(0);
    setOutcome("BE");
    setTradeNotes("");
    setTradeImageIds([]);
  }

  async function deleteTrade(tid: string) {
    const t = trades.find((x) => x.id === tid);
    if (t?.imageIds?.length) {
      for (const imgId of t.imageIds) {
        const url = previewUrls[imgId];
        if (url) URL.revokeObjectURL(url);
        await deleteTradeImage(imgId);
      }
    }
    setTrades((p) => p.filter((x) => x.id !== tid));
  }

  async function ensureThumb(id: string) {
    if (previewUrls[id]) return;
    const blob = await getTradeImage(id);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setPreviewUrls((p) => ({ ...p, [id]: url }));
  }

  async function openViewer(imgId: string) {
    await ensureThumb(imgId);
    setViewerImageId(imgId);
    setViewerOpen(true);
    setViewerFullscreen(false);
  }

  // ESC close viewer
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setViewerOpen(false);
        setViewerFullscreen(false);
      }
    }
    if (viewerOpen) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewerOpen]);

  // change date (global)
  function setDate(d: string) {
    setSelectedDate(d);
    // load journal editor (keep same mode)
    const found = entries.find((e) => e.date === d && e.mode === journalMode);
    setJournalText(found?.text ?? "");
    // load trading day journal editor
    loadDayJournal(d);
  }

  const nav = [
    { id: "dashboard" as const, label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "journeys" as const, label: "Journeys", icon: <Compass className="h-4 w-4" /> },
    { id: "trading" as const, label: "Trading", icon: <TrendingUp className="h-4 w-4" /> },
    { id: "tasks" as const, label: "Tasks", icon: <ListTodo className="h-4 w-4" /> },
    { id: "calendar" as const, label: "Calendar", icon: <CalendarDays className="h-4 w-4" /> },
    { id: "journal" as const, label: "Journal", icon: <NotebookPen className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#05070C] text-white">
      {/* Animated background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <motion.div
          className="absolute -top-56 -left-56 h-[720px] w-[720px] rounded-full bg-white/10 blur-[90px]"
          animate={{ x: [0, 80, 0], y: [0, 60, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -bottom-56 -right-56 h-[720px] w-[720px] rounded-full bg-white/10 blur-[90px]"
          animate={{ x: [0, -70, 0], y: [0, -50, 0], scale: [1, 1.06, 1] }}
          transition={{ duration: 24, repeat: Infinity, ease: "easeInOut" }}
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.08),transparent_50%),radial-gradient(circle_at_80%_70%,rgba(255,255,255,0.06),transparent_55%)]" />
        <div className="absolute inset-0 opacity-[0.08] [background-image:linear-gradient(rgba(255,255,255,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.12)_1px,transparent_1px)] [background-size:72px_72px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 py-8 md:px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[280px_1fr]">
          {/* Sidebar */}
          <aside className="hidden md:block">
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4 }}
              className="sticky top-6 rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur-2xl p-4 shadow-[0_20px_60px_rgba(0,0,0,0.45)]"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-white/45">Life OS</div>
                  <div className="text-lg font-semibold tracking-tight">Year 26</div>
                </div>
                <Sparkles className="h-5 w-5 text-white/70" />
              </div>

              <div className="mt-4 space-y-2">
                {nav.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => setTab(n.id)}
                    className={[
                      "w-full rounded-2xl border px-3 py-2.5 text-left transition",
                      "flex items-center gap-2",
                      tab === n.id
                        ? "border-white/20 bg-white/[0.10] text-white"
                        : "border-white/10 bg-white/[0.03] text-white/70 hover:text-white hover:bg-white/[0.06]",
                    ].join(" ")}
                  >
                    <span className="text-white/80">{n.icon}</span>
                    <span className="text-sm font-medium">{n.label}</span>
                  </button>
                ))}
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <div className="flex items-center gap-2 text-white/70">
                  <Timer className="h-4 w-4" />
                  <span className="text-xs">{cairoStamp} (Cairo)</span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="text-xs text-white/55">
                    <div>
                      Days until 2027: <span className="text-white/85 font-medium">{daysUntil2027}</span>
                    </div>
                    <div>
                      Days left (excl. today): <span className="text-white/85 font-medium">{daysLeftExToday}</span>
                    </div>
                    <div className="mt-2">
                      Selected date: <span className="text-white/85 font-medium">{selectedDate}</span>
                    </div>
                  </div>
                  <ProgressRing value={yearPct} />
                </div>
              </div>
            </motion.div>
          </aside>

          {/* Main */}
          <main>
            {/* Mobile header */}
            <div className="md:hidden mb-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="text-xs text-white/45">Life OS</div>
                  <div className="text-2xl font-semibold tracking-tight">Year 26</div>
                </div>
                <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 backdrop-blur-2xl">
                  <Timer className="h-4 w-4 text-white/70" />
                  <div className="text-xs text-white/70">{cairoStamp}</div>
                </div>
              </div>
            </div>

            {/* Hero */}
            <motion.section
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur-2xl p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]"
            >
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-white/70">
                    <Flame className="h-4 w-4" />
                    Intent • Action • Reflection
                  </div>

                  <h1 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight">
                    Year 26 — your system for clarity.
                  </h1>
                  <p className="mt-2 text-white/55">
                    Calendar + Journal + Trading branch with screenshot viewer.
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {nav.map((n) => (
                      <Pill key={n.id} active={tab === n.id} onClick={() => setTab(n.id)}>
                        {n.label}
                      </Pill>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-4 justify-between lg:justify-end">
                  <div className="rounded-3xl border border-white/10 bg-white/[0.03] px-5 py-4">
                    <div className="text-xs text-white/50">Trades</div>
                    <div className="mt-1 text-2xl font-semibold">{tradingStats.total}</div>
                    <div className="mt-2 text-xs text-white/55">Win rate: {tradingStats.winRate}%</div>
                  </div>

                  <div className="rounded-3xl border border-white/10 bg-white/[0.03] px-5 py-4">
                    <div className="text-xs text-white/50">Net R</div>
                    <div className="mt-1 text-2xl font-semibold">{tradingStats.sumR}</div>
                    <div className="mt-2 text-xs text-white/55">Avg R: {tradingStats.avgR}</div>
                  </div>

                  <div className="hidden sm:block">
                    <ProgressRing value={yearPct} />
                  </div>
                </div>
              </div>
            </motion.section>

            {/* Date bar */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-white/65">
                Working on date: <span className="text-white/90 font-medium">{selectedDate}</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setDate(e.target.value)}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white/85 outline-none"
                />
                <button
                  onClick={() => setDate(cairoISODate(new Date()))}
                  className="rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-sm text-white/75 hover:text-white hover:bg-white/[0.09] transition"
                >
                  Today
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="mt-6">
              <AnimatePresence mode="wait">
                {/* DASHBOARD */}
                {tab === "dashboard" && (
                  <motion.div key="dash" {...pageAnim} transition={{ duration: 0.35 }}>
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                      <GlassCard
                        title="Today Focus"
                        icon={<TrendingDot />}
                        right={<span className="text-xs text-white/45">Top 3 open</span>}
                      >
                        {todayTop3.length === 0 ? (
                          <div className="text-sm text-white/60">No open tasks.</div>
                        ) : (
                          <ul className="space-y-2">
                            {todayTop3.map((t) => (
                              <li key={t.id} className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                  <span className="h-2 w-2 rounded-full bg-white/50" />
                                  <span className="text-sm text-white/85">{t.text}</span>
                                </div>
                                <button
                                  onClick={() => toggleTodo(t.id)}
                                  className="text-xs text-white/45 hover:text-white/75 transition"
                                >
                                  Mark done
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </GlassCard>

                      <GlassCard
                        title="Trading Snapshot"
                        icon={<TrendingUp className="h-5 w-5" />}
                        right={
                          <button
                            onClick={() => setTab("trading")}
                            className="text-xs text-white/55 hover:text-white transition"
                          >
                            Open →
                          </button>
                        }
                      >
                        <div className="grid grid-cols-2 gap-3">
                          <Stat label="Total trades" value={tradingStats.total} />
                          <Stat label="Win rate" value={`${tradingStats.winRate}%`} />
                          <Stat label="Net R" value={tradingStats.sumR} />
                          <Stat label="Avg R" value={tradingStats.avgR} />
                        </div>
                        <div className="mt-4 text-xs text-white/50">Click any screenshot to open the viewer.</div>
                      </GlassCard>

                      <GlassCard
                        title="Top Journeys"
                        icon={<Compass className="h-5 w-5" />}
                        right={
                          <button onClick={() => setTab("journeys")} className="text-xs text-white/55 hover:text-white transition">
                            Open →
                          </button>
                        }
                      >
                        {topJourneys.length === 0 ? (
                          <div className="text-sm text-white/60">Create your first journey in Journeys.</div>
                        ) : (
                          <div className="space-y-3">
                            {topJourneys.map((j) => (
                              <button
                                key={j.id}
                                onClick={() => {
                                  setActiveJourneyId(j.id);
                                  setTab("journeys");
                                }}
                                className="w-full text-left rounded-2xl border border-white/10 bg-white/[0.03] p-3 hover:bg-white/[0.06] transition"
                              >
                                <div className="flex items-center justify-between">
                                  <div className="text-sm text-white/85 font-medium">{j.name}</div>
                                  <div className="text-xs text-white/55">{j.progress}%</div>
                                </div>
                                <div className="mt-2">
                                  <MiniBar value={j.progress} />
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </GlassCard>

                      <GlassCard title="Quick Add Task" icon={<Plus className="h-5 w-5" />}>
                        <div className="flex gap-2">
                          <input
                            value={todoText}
                            onChange={(e) => setTodoText(e.target.value)}
                            onKeyDown={(e) => (e.key === "Enter" ? addTodo() : null)}
                            placeholder="Add a task that matters…"
                            className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 placeholder:text-white/35 outline-none focus:border-white/25"
                          />
                          <button
                            onClick={addTodo}
                            className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-white/80 hover:bg-white/[0.10] transition"
                          >
                            Add
                          </button>
                        </div>
                      </GlassCard>
                    </div>
                  </motion.div>
                )}

                {/* JOURNEYS */}
                {tab === "journeys" && (
                  <motion.div key="journeys" {...pageAnim} transition={{ duration: 0.35 }}>
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[0.9fr_1.1fr]">
                      <GlassCard
                        title="Journeys"
                        icon={<Compass className="h-5 w-5" />}
                        right={<span className="text-xs text-white/45">{journeys.length} total</span>}
                      >
                        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                          <div className="text-xs text-white/50 mb-2">Create a journey</div>
                          <div className="space-y-2">
                            <input
                              value={newJourneyName}
                              onChange={(e) => setNewJourneyName(e.target.value)}
                              placeholder="Journey name"
                              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 placeholder:text-white/35 outline-none focus:border-white/25"
                            />
                            <input
                              value={newJourneyPurpose}
                              onChange={(e) => setNewJourneyPurpose(e.target.value)}
                              placeholder="Purpose"
                              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 placeholder:text-white/35 outline-none focus:border-white/25"
                            />
                            <button
                              onClick={addJourney}
                              className="w-full rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-white/80 hover:bg-white/[0.10] transition"
                            >
                              Create Journey
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 space-y-2 max-h-[420px] overflow-auto pr-1">
                          {journeys.length === 0 ? (
                            <div className="text-sm text-white/60">No journeys yet.</div>
                          ) : (
                            journeys
                              .slice()
                              .sort((a, b) => b.progress - a.progress)
                              .map((j) => (
                                <button
                                  key={j.id}
                                  onClick={() => setActiveJourneyId(j.id)}
                                  className={[
                                    "w-full text-left rounded-2xl border p-4 transition",
                                    "bg-white/[0.03] hover:bg-white/[0.06]",
                                    activeJourneyId === j.id ? "border-white/25" : "border-white/10",
                                  ].join(" ")}
                                >
                                  <div className="flex items-center justify-between gap-3">
                                    <div>
                                      <div className="text-sm text-white/90 font-medium">{j.name}</div>
                                      <div className="text-xs text-white/50 line-clamp-1">{j.purpose || "—"}</div>
                                    </div>
                                    <div className="text-xs text-white/60 flex items-center gap-1">
                                      {j.progress}% <ChevronRight className="h-4 w-4" />
                                    </div>
                                  </div>
                                  <div className="mt-3">
                                    <MiniBar value={j.progress} />
                                  </div>
                                </button>
                              ))
                          )}
                        </div>
                      </GlassCard>

                      <GlassCard
                        title={activeJourney ? activeJourney.name : "Journey Details"}
                        icon={<Target className="h-5 w-5" />}
                        right={
                          activeJourney ? (
                            <button
                              onClick={() => deleteJourney(activeJourney.id)}
                              className="text-xs text-white/55 hover:text-white transition flex items-center gap-1"
                              title="Delete journey"
                            >
                              <Trash2 className="h-4 w-4" /> Delete
                            </button>
                          ) : null
                        }
                      >
                        {!activeJourney ? (
                          <div className="text-sm text-white/60">Select a journey from the left.</div>
                        ) : (
                          <div className="space-y-5">
                            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                              <div className="text-xs text-white/50 mb-2">Name</div>
                              <input
                                value={activeJourney.name}
                                onChange={(e) => renameJourney(activeJourney.id, e.target.value)}
                                className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 outline-none focus:border-white/25"
                              />
                              <div className="text-xs text-white/50 mt-3 mb-2">Purpose</div>
                              <input
                                value={activeJourney.purpose}
                                onChange={(e) => updatePurpose(activeJourney.id, e.target.value)}
                                placeholder="Why this matters…"
                                className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 placeholder:text-white/35 outline-none focus:border-white/25"
                              />
                            </div>

                            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                              <div className="flex items-center justify-between">
                                <div className="text-sm text-white/85 font-medium">Progress</div>
                                <div className="text-xs text-white/60">{activeJourney.progress}%</div>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={activeJourney.progress}
                                onChange={(e) => updateJourneyProgress(activeJourney.id, Number(e.target.value))}
                                className="mt-3 w-full"
                              />
                              <div className="mt-3">
                                <MiniBar value={activeJourney.progress} />
                              </div>
                            </div>

                            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                              <div className="flex items-center justify-between">
                                <div className="text-sm text-white/85 font-medium">Milestones</div>
                                <div className="text-xs text-white/55">
                                  {activeJourney.milestones.filter((m) => m.done).length}/{activeJourney.milestones.length} done
                                </div>
                              </div>

                              <div className="mt-3 flex gap-2">
                                <input
                                  value={milestoneText}
                                  onChange={(e) => setMilestoneText(e.target.value)}
                                  onKeyDown={(e) => (e.key === "Enter" ? addMilestone() : null)}
                                  placeholder="Add a milestone…"
                                  className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 placeholder:text-white/35 outline-none focus:border-white/25"
                                />
                                <button
                                  onClick={addMilestone}
                                  className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-white/80 hover:bg-white/[0.10] transition"
                                >
                                  Add
                                </button>
                              </div>

                              <div className="mt-3 space-y-2 max-h-[280px] overflow-auto pr-1">
                                {activeJourney.milestones.length === 0 ? (
                                  <div className="text-sm text-white/60">No milestones yet.</div>
                                ) : (
                                  activeJourney.milestones.map((m) => (
                                    <motion.div
                                      key={m.id}
                                      layout
                                      className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3"
                                    >
                                      <button onClick={() => toggleMilestone(m.id)} className="flex items-center gap-3 text-left w-full">
                                        <span
                                          className={[
                                            "h-4 w-4 rounded-md border border-white/20",
                                            m.done ? "bg-white/30" : "bg-transparent",
                                          ].join(" ")}
                                        />
                                        <span className={m.done ? "text-sm text-white/45 line-through" : "text-sm text-white/85"}>{m.text}</span>
                                      </button>
                                      <button onClick={() => removeMilestone(m.id)} className="text-xs text-white/45 hover:text-white/75 transition" title="Remove">
                                        <X className="h-4 w-4" />
                                      </button>
                                    </motion.div>
                                  ))
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </GlassCard>
                    </div>
                  </motion.div>
                )}

                {/* TRADING */}
                {tab === "trading" && (
                  <motion.div key="trading" {...pageAnim} transition={{ duration: 0.35 }}>
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1fr]">
                      {/* Log a Trade */}
                      <GlassCard title="Log a Trade" icon={<TrendingUp className="h-5 w-5" />} right={<span className="text-xs text-white/45">Local-first</span>}>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div>
                            <div className="text-xs text-white/50 mb-1">Date</div>
                            <input
                              type="date"
                              value={selectedDate}
                              onChange={(e) => setDate(e.target.value)}
                              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 outline-none"
                            />
                          </div>

                          <div>
                            <div className="text-xs text-white/50 mb-1">Symbol</div>
                            <input
                              value={symbol}
                              onChange={(e) => setSymbol(e.target.value)}
                              placeholder="XAUUSD"
                              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 placeholder:text-white/35 outline-none"
                            />
                          </div>

                          <div>
                            <div className="text-xs text-white/50 mb-1">Side</div>
                            <div className="flex gap-2">
                              <button
                                onClick={() => setSide("LONG")}
                                className={[
                                  "flex-1 rounded-2xl border px-4 py-3 text-sm transition",
                                  side === "LONG" ? "border-white/25 bg-white/[0.10]" : "border-white/10 bg-white/[0.04] hover:bg-white/[0.07] text-white/75",
                                ].join(" ")}
                              >
                                LONG
                              </button>
                              <button
                                onClick={() => setSide("SHORT")}
                                className={[
                                  "flex-1 rounded-2xl border px-4 py-3 text-sm transition",
                                  side === "SHORT" ? "border-white/25 bg-white/[0.10]" : "border-white/10 bg-white/[0.04] hover:bg-white/[0.07] text-white/75",
                                ].join(" ")}
                              >
                                SHORT
                              </button>
                            </div>
                          </div>

                          <div>
                            <div className="text-xs text-white/50 mb-1">Setup</div>
                            <input
                              value={setup}
                              onChange={(e) => setSetup(e.target.value)}
                              placeholder="Breakout / Retest / Sweep..."
                              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 placeholder:text-white/35 outline-none"
                            />
                          </div>

                          <div>
                            <div className="text-xs text-white/50 mb-1">Session</div>
                            <select
                              value={session}
                              onChange={(e) => setSession(e.target.value as any)}
                              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 outline-none"
                            >
                              <option value="Asia">Asia</option>
                              <option value="London">London</option>
                              <option value="NY">NY</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>

                          <div>
                            <div className="text-xs text-white/50 mb-1">Risk (R)</div>
                            <input
                              type="number"
                              step="0.25"
                              value={riskR}
                              onChange={(e) => setRiskR(Number(e.target.value))}
                              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 outline-none"
                            />
                          </div>

                          <div>
                            <div className="text-xs text-white/50 mb-1">Result (R)</div>
                            <input
                              type="number"
                              step="0.25"
                              value={resultR}
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                setResultR(v);
                                setOutcome(syncOutcomeFromResult(v));
                              }}
                              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 outline-none"
                            />
                          </div>
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                          <OutcomeBadge outcome={outcome} />
                          <div className="text-xs text-white/50">Outcome auto from Result (R).</div>
                        </div>

                        <div className="mt-4">
                          <div className="text-xs text-white/50 mb-1">Notes (what happened / lesson)</div>
                          <textarea
                            value={tradeNotes}
                            onChange={(e) => setTradeNotes(e.target.value)}
                            className="h-28 w-full resize-none rounded-3xl border border-white/10 bg-white/[0.04] p-4 text-sm text-white/90 placeholder:text-white/35 outline-none"
                            placeholder="Setup quality, execution, mistake, improvement..."
                          />
                        </div>

                        <div className="mt-4">
                          <div className="flex items-center justify-between">
                            <div className="text-xs text-white/50">Screenshots</div>
                            <button
                              onClick={() => fileRef.current?.click()}
                              className="text-xs text-white/60 hover:text-white transition flex items-center gap-1"
                            >
                              <ImageIcon className="h-4 w-4" /> Add images
                            </button>
                          </div>

                          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onPickTradeImages(e.target.files)} />

                          {tradeImageIds.length === 0 ? (
                            <div className="mt-2 text-sm text-white/60">No images added.</div>
                          ) : (
                            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                              {tradeImageIds.map((id) => (
                                <div key={id} className="relative rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden">
                                  <button
                                    onClick={() => openViewer(id)}
                                    className="block w-full"
                                    title="Open viewer"
                                  >
                                    <div className="aspect-video">
                                      {previewUrls[id] ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={previewUrls[id]} alt="trade screenshot" className="h-full w-full object-cover" />
                                      ) : (
                                        <div className="h-full w-full grid place-items-center text-white/40 text-sm">Loading…</div>
                                      )}
                                    </div>
                                  </button>

                                  <button
                                    onClick={() => removePickedImage(id)}
                                    className="absolute top-2 right-2 rounded-full border border-white/15 bg-black/40 backdrop-blur px-2 py-1 text-xs hover:bg-black/55 transition"
                                  >
                                    Remove
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <button
                          onClick={addTrade}
                          className="mt-5 w-full rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-white/85 hover:bg-white/[0.10] transition"
                        >
                          Save Trade
                        </button>
                      </GlassCard>

                      {/* Right column: Trades + Day Journal */}
                      <div className="space-y-6">
                        <GlassCard
                          title={`Trades • ${selectedDate}`}
                          icon={<Sparkles className="h-5 w-5" />}
                          right={
                            <div className="text-xs text-white/55">
                              Win rate: <span className="text-white/80 font-medium">{tradingStats.winRate}%</span>
                            </div>
                          }
                        >
                          <div className="grid grid-cols-2 gap-3">
                            <Stat label="Total" value={tradingStats.total} />
                            <Stat label="Net R" value={tradingStats.sumR} />
                            <Stat label="Wins" value={tradingStats.wins} />
                            <Stat label="Losses" value={tradingStats.losses} />
                          </div>

                          <div className="mt-4 space-y-3 max-h-[520px] overflow-auto pr-1">
                            {tradesForDay.length === 0 ? (
                              <div className="text-sm text-white/60">No trades for this date.</div>
                            ) : (
                              tradesForDay.map((t) => (
                                <motion.div key={t.id} layout className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                                  <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                      <div className="text-sm font-semibold text-white/90">{t.symbol}</div>
                                      <span className="text-xs text-white/50">{t.time}</span>
                                      <span className="text-xs text-white/50">• {t.session}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <SidePill side={t.side} />
                                      <OutcomeBadge outcome={t.outcome} compact />
                                    </div>
                                  </div>

                                  <div className="mt-2 text-xs text-white/55">
                                    Setup: <span className="text-white/75">{t.setup}</span>
                                  </div>

                                  <div className="mt-2 flex items-center justify-between">
                                    <div className="text-sm text-white/80">
                                      Result: <span className="text-white">{t.resultR}R</span>
                                    </div>
                                    <button onClick={() => deleteTrade(t.id)} className="text-xs text-white/45 hover:text-white/75 transition">
                                      Delete
                                    </button>
                                  </div>

                                  {t.notes ? <div className="mt-3 text-sm text-white/70 whitespace-pre-wrap">{t.notes}</div> : null}

                                  {t.imageIds?.length ? (
                                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                                      {t.imageIds.slice(0, 9).map((imgId) => {
                                        if (!previewUrls[imgId]) ensureThumb(imgId);
                                        return (
                                          <button
                                            key={imgId}
                                            onClick={() => openViewer(imgId)}
                                            className="rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden hover:bg-white/[0.05] transition"
                                            title="Open viewer"
                                          >
                                            <div className="aspect-video">
                                              {previewUrls[imgId] ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img src={previewUrls[imgId]} alt="trade" className="h-full w-full object-cover" />
                                              ) : (
                                                <div className="h-full w-full grid place-items-center text-white/40 text-sm">…</div>
                                              )}
                                            </div>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  ) : null}
                                </motion.div>
                              ))
                            )}
                          </div>
                        </GlassCard>

                        <GlassCard
                          title={`Day Journal • ${selectedDate}`}
                          icon={<NotebookPen className="h-5 w-5" />}
                          right={<span className="text-xs text-white/45">Score {dayScore}/10</span>}
                        >
                          <div className="grid grid-cols-1 gap-3">
                            <Field label="Plan (before trading)" value={dayPlan} onChange={setDayPlan} placeholder="Bias, key levels, session plan, max trades..." />
                            <Field label="Execution" value={dayExecution} onChange={setDayExecution} placeholder="Did you follow rules? entry quality? patience?" />
                            <Field label="Mistakes" value={dayMistakes} onChange={setDayMistakes} placeholder="Overtrade, revenge, late entry, moving SL..." />
                            <Field label="Lessons" value={dayLessons} onChange={setDayLessons} placeholder="1–3 lessons to carry forward." />

                            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                              <div className="flex items-center justify-between">
                                <div className="text-xs text-white/50">Daily Score</div>
                                <div className="text-sm text-white/85 font-medium">{dayScore}/10</div>
                              </div>
                              <input type="range" min={1} max={10} value={dayScore} onChange={(e) => setDayScore(Number(e.target.value))} className="mt-3 w-full" />
                            </div>

                            <button
                              onClick={saveDayJournal}
                              className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-white/85 hover:bg-white/[0.10] transition"
                            >
                              Save Day Journal
                            </button>
                          </div>
                        </GlassCard>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TASKS */}
                {tab === "tasks" && (
                  <motion.div key="tasks" {...pageAnim} transition={{ duration: 0.35 }}>
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                      <GlassCard title="Add Task" icon={<CheckCircle2 className="h-5 w-5" />}>
                        <div className="flex gap-2">
                          <input
                            value={todoText}
                            onChange={(e) => setTodoText(e.target.value)}
                            onKeyDown={(e) => (e.key === "Enter" ? addTodo() : null)}
                            placeholder="Write a clear, small action…"
                            className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/90 placeholder:text-white/35 outline-none focus:border-white/25"
                          />
                          <button onClick={addTodo} className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-white/80 hover:bg-white/[0.10] transition">
                            Add
                          </button>
                        </div>
                      </GlassCard>

                      <GlassCard title="Status" icon={<Sparkles className="h-5 w-5" />} right={<ProgressRing value={Math.round((doneCount / Math.max(1, todos.length)) * 100)} />}>
                        <div className="text-sm text-white/70">
                          Total: <span className="text-white/90 font-medium">{todos.length}</span> • Open:{" "}
                          <span className="text-white/90 font-medium">{openTodos.length}</span> • Done:{" "}
                          <span className="text-white/90 font-medium">{doneCount}</span>
                        </div>
                      </GlassCard>

                      <GlassCard title="Open Tasks" icon={<ListTodo className="h-5 w-5" />}>
                        <div className="space-y-2 max-h-[520px] overflow-auto pr-1">
                          {openTodos.length === 0 ? (
                            <div className="text-sm text-white/60">Nothing open.</div>
                          ) : (
                            openTodos.map((t) => (
                              <motion.div key={t.id} layout className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                                <button onClick={() => toggleTodo(t.id)} className="flex items-center gap-3 text-left w-full">
                                  <span className="h-4 w-4 rounded-md border border-white/20 bg-transparent" />
                                  <span className="text-sm text-white/85">{t.text}</span>
                                </button>
                                <button onClick={() => removeTodo(t.id)} className="text-xs text-white/45 hover:text-white/75 transition" title="Remove">
                                  <X className="h-4 w-4" />
                                </button>
                              </motion.div>
                            ))
                          )}
                        </div>
                      </GlassCard>

                      <GlassCard title="Completed" icon={<CheckCircle2 className="h-5 w-5" />}>
                        <div className="space-y-2 max-h-[520px] overflow-auto pr-1">
                          {doneCount === 0 ? (
                            <div className="text-sm text-white/60">No completed tasks yet.</div>
                          ) : (
                            todos
                              .filter((t) => t.done)
                              .map((t) => (
                                <motion.div key={t.id} layout className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3">
                                  <button onClick={() => toggleTodo(t.id)} className="flex items-center gap-3 text-left w-full">
                                    <span className="h-4 w-4 rounded-md border border-white/20 bg-white/30" />
                                    <span className="text-sm text-white/45 line-through">{t.text}</span>
                                  </button>
                                  <button onClick={() => removeTodo(t.id)} className="text-xs text-white/35 hover:text-white/70 transition" title="Remove">
                                    <X className="h-4 w-4" />
                                  </button>
                                </motion.div>
                              ))
                          )}
                        </div>
                      </GlassCard>
                    </div>
                  </motion.div>
                )}

                {/* CALENDAR */}
                {tab === "calendar" && (
                  <motion.div key="cal" {...pageAnim} transition={{ duration: 0.35 }}>
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                      <GlassCard title={`Calendar • ${monthGrid.title}`} icon={<CalendarDays className="h-5 w-5" />} right={<span className="text-xs text-white/45">Click a day</span>}>
                        <div className="grid grid-cols-7 gap-2 text-xs text-white/45 mb-2">
                          {["S", "M", "T", "W", "T", "F", "S"].map((d) => (
                            <div key={d} className="text-center">{d}</div>
                          ))}
                        </div>

                        <div className="grid grid-cols-7 gap-2">
                          {monthGrid.cells.map((c, idx) => {
                            const isSelected = c.date === selectedDate;
                            const tradeCount = c.date ? tradesByDate.get(c.date) ?? 0 : 0;
                            const hasJournal = c.date ? journalByDate.has(c.date) : false;

                            return (
                              <button
                                key={idx}
                                disabled={!c.date}
                                onClick={() => c.date && setDate(c.date)}
                                className={[
                                  "rounded-2xl border px-2 py-2 text-sm transition text-center",
                                  c.date ? "hover:bg-white/[0.06]" : "opacity-40 cursor-default",
                                  isSelected ? "border-white/25 bg-white/[0.10]" : "border-white/10 bg-white/[0.03]",
                                ].join(" ")}
                              >
                                <div className="text-white/85">{c.label}</div>
                                {c.date ? (
                                  <div className="mt-1 flex justify-center gap-1">
                                    {tradeCount > 0 ? <span className="h-1.5 w-4 rounded-full bg-white/60" title={`${tradeCount} trades`} /> : null}
                                    {hasJournal ? <span className="h-1.5 w-1.5 rounded-full bg-white/35" title="Journal entry exists" /> : null}
                                  </div>
                                ) : (
                                  <div className="mt-1 h-2" />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-4 text-xs text-white/45">
                          Indicators: <span className="text-white/70">wide dot</span> = trades, <span className="text-white/70">small dot</span> = journal.
                        </div>
                      </GlassCard>

                      <GlassCard title={`Day Summary • ${selectedDate}`} icon={<Sparkles className="h-5 w-5" />}>
                        <div className="grid grid-cols-2 gap-3">
                          <Stat label="Trades" value={tradesByDate.get(selectedDate) ?? 0} />
                          <Stat label="Journal?" value={journalByDate.has(selectedDate) ? "Yes" : "No"} />
                          <Stat label="Open tasks" value={tasksByDate} />
                          <Stat label="Day score" value={dayJournals.find((x) => x.date === selectedDate)?.score ?? "—"} />
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          <button onClick={() => setTab("trading")} className="rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-sm text-white/75 hover:bg-white/[0.09] transition">
                            Open Trading
                          </button>
                          <button onClick={() => setTab("journal")} className="rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-sm text-white/75 hover:bg-white/[0.09] transition">
                            Open Journal
                          </button>
                        </div>
                      </GlassCard>
                    </div>
                  </motion.div>
                )}

                {/* JOURNAL */}
                {tab === "journal" && (
                  <motion.div key="journal" {...pageAnim} transition={{ duration: 0.35 }}>
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1fr]">
                      <GlassCard
                        title={`Journal • ${selectedDate}`}
                        icon={<NotebookPen className="h-5 w-5" />}
                        right={<span className="text-xs text-white/45">{journalMode}</span>}
                      >
                        <div className="flex flex-wrap gap-2">
                          {(["Daily", "Emotional", "Thinking", "Decisions", "Gratitude"] as JournalMode[]).map((m) => (
                            <Pill
                              key={m}
                              active={journalMode === m}
                              onClick={() => loadEntryToEditor(m, selectedDate)}
                            >
                              {m}
                            </Pill>
                          ))}
                        </div>

                        <div className="mt-4">
                          <textarea
                            value={journalText}
                            onChange={(e) => setJournalText(e.target.value)}
                            placeholder="Write freely…"
                            className="h-64 w-full resize-none rounded-3xl border border-white/10 bg-white/[0.04] p-4 text-sm text-white/90 placeholder:text-white/35 outline-none"
                          />
                        </div>

                        <button
                          onClick={saveJournal}
                          className="mt-4 w-full rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-white/85 hover:bg-white/[0.10] transition"
                        >
                          Save Entry
                        </button>
                      </GlassCard>

                      <GlassCard title={`Saved Entries • ${selectedDate}`} icon={<Sparkles className="h-5 w-5" />}>
                        {entriesForSelectedDate.length === 0 ? (
                          <div className="text-sm text-white/60">No entries for this date.</div>
                        ) : (
                          <div className="space-y-3 max-h-[520px] overflow-auto pr-1">
                            {entriesForSelectedDate
                              .slice()
                              .sort((a, b) => (a.mode > b.mode ? 1 : -1))
                              .map((e) => (
                                <div key={e.id} className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                                  <div className="flex items-center justify-between">
                                    <div className="text-sm font-semibold text-white/90">{e.mode}</div>
                                    <div className="text-xs text-white/45">
                                      {new Date(e.updatedAt).toLocaleString()}
                                    </div>
                                  </div>
                                  <div className="mt-2 text-sm text-white/75 whitespace-pre-wrap">{e.text}</div>
                                  <div className="mt-3">
                                    <button
                                      onClick={() => loadEntryToEditor(e.mode, e.date)}
                                      className="text-xs text-white/55 hover:text-white transition"
                                    >
                                      Edit
                                    </button>
                                  </div>
                                </div>
                              ))}
                          </div>
                        )}
                      </GlassCard>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Mobile bottom nav */}
            <div className="md:hidden fixed bottom-0 left-0 right-0 z-50">
              <div className="mx-auto max-w-7xl px-4 pb-4">
                <div className="rounded-3xl border border-white/10 bg-white/[0.06] backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.55)]">
                  <div className="grid grid-cols-6">
                    {nav.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => setTab(n.id)}
                        className={[
                          "py-3 flex flex-col items-center gap-1 text-[10px] transition",
                          tab === n.id ? "text-white" : "text-white/55 hover:text-white/80",
                        ].join(" ")}
                      >
                        <span className="text-white/80">{n.icon}</span>
                        <span>{n.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-10 text-center text-xs text-white/35 pb-24 md:pb-0">
              Year 26 • Local-first storage • Trading screenshots stored in IndexedDB
            </div>
          </main>
        </div>
      </div>

      {/* IMAGE VIEWER MODAL */}
      <AnimatePresence>
        {viewerOpen && viewerImageId && (
          <motion.div
            className="fixed inset-0 z-[999] bg-black/70 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={() => {
              setViewerOpen(false);
              setViewerFullscreen(false);
            }}
          >
            <motion.div
              className={[
                "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
                "rounded-3xl border border-white/10 bg-white/[0.06] backdrop-blur-2xl shadow-[0_20px_80px_rgba(0,0,0,0.6)]",
                viewerFullscreen ? "w-[96vw] h-[92vh]" : "w-[92vw] max-w-5xl",
              ].join(" ")}
              initial={{ scale: 0.96, opacity: 0, y: 8 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.98, opacity: 0, y: 8 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
                <div className="text-sm text-white/80">Screenshot Viewer</div>
                <div className="flex items-center gap-2">
                  <IconButton
                    title="Toggle fullscreen"
                    onClick={() => setViewerFullscreen((p) => !p)}
                  >
                    <Maximize2 className="h-4 w-4" />
                  </IconButton>
                  <IconButton title="Close (Esc)" onClick={() => { setViewerOpen(false); setViewerFullscreen(false); }}>
                    <X className="h-4 w-4" />
                  </IconButton>
                </div>
              </div>

              <div className={viewerFullscreen ? "p-2 h-[calc(92vh-52px)]" : "p-4"}>
                <div className="w-full h-full rounded-2xl overflow-hidden border border-white/10 bg-black/30 grid place-items-center">
                  {previewUrls[viewerImageId] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewUrls[viewerImageId]}
                      alt="viewer"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <div className="text-white/50 text-sm">Loading…</div>
                  )}
                </div>
              </div>

              <div className="px-4 pb-4 text-xs text-white/45">
                Tip: Press <span className="text-white/70">Esc</span> to close.
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
