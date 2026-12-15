const GOAL = 8;
const P = (light, dark) => ({ light, dark });
const GROUND = P("#0D47A1", "#061F45"), INK = "#FFFFFF", SOFT = "#FFFFFFE0", DROP = P("#7CC4FA", "#64B5F6"), FAINT = { color: INK, opacity: 0.25 };

const dayKey = (ms, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ms));
const hourOf = (ms, tz) => Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(new Date(ms)));
const today = ctx => ctx.state.log[dayKey(ctx.now, ctx.timeZone)] ?? 0;
const due = ctx => Math.max(0, Math.min(GOAL, Math.floor(((hourOf(ctx.now, ctx.timeZone) - 8) / 14) * GOAL) + 1));
function verdict(ctx, n) {
  if (n >= GOAL) return "Done for today";
  if (n === 0) return "First glass";
  return n >= due(ctx) ? "On track" : due(ctx) - n + " behind";
}
function nextBy(ctx, n) {
  if (n >= GOAL) return "See you tomorrow";
  const d = new Date(ctx.now); d.setHours(8 + Math.ceil(((n + 1) * 14) / GOAL), 0, 0, 0);
  if (d.getTime() <= ctx.now) return "Have one now";
  return "Next by " + new Intl.DateTimeFormat(ctx.locale, ctx.units.hours === 12 ? { hour: "numeric", hour12: true } : { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
}
const daily = ctx => (ctx.units.system === "metric" ? "2 L a day" : GOAL * 8 + " oz a day");

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } };
};
const { t, second, hero, root } = system({ ground: GROUND, ink: INK, gray: SOFT, accent: INK });
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };

const value = (label, n, font = 34) => hero(label, n + " of " + GOAL, font, { minScale: 0.8, ...LEFT });
// The motif: 8 drops, one for each glass. Drunk = solid light blue, still to go = white at 25%.
const drops = (n, font, o = {}) => HStack({ spacing: 0, ...LEFT, ...o }, Array.from({ length: GOAL }, (_, i) =>
  Icon("drop", { font, style: "fill", color: i < n ? DROP : FAINT, accentable: i < n, maxWidth: "infinity", label: "Glass " + (i + 1) + (i < n ? ", done" : ", to go") })));
const add = (word, h = 40) => Button({ action: "add" }, HStack({ spacing: 6, maxWidth: word ? undefined : "infinity", height: h, padding: { horizontal: word ? 16 : 0 }, background: INK, clip: "capsule" },
  Icon("plus", { ...(word ? {} : { label: "Add a glass" }), font: 17, weight: "semibold", color: GROUND }), word ? t("Glass", 15, "semibold", { color: GROUND, padding: { trailing: 4 }, fixedSize: true }) : null));
const undo = (n, h = 40) => Button({ action: "undo", hidden: n === 0 }, Icon("arrow-bend-up-left", { label: "Undo", font: 17, weight: "semibold", color: INK, width: h, height: h, border: { color: { color: INK, opacity: 0.4 }, width: 1 }, clip: "circle" }));
const buttons = (n, word, h = 40) => HStack({ spacing: 8, margin: word ? { trailing: -4 } : { horizontal: -4, bottom: -4 } }, word ? [undo(n, h), add(true, h)] : [add(false, h), undo(n, h)]);

// The week: a bar for each day, as full as the day was. A day with nothing is a dot.
function week(ctx, n, h) {
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], dow = new Date(ctx.now).getDay();
  return HStack({ spacing: 0 }, days.map((day, i) => {
    const got = i === dow ? n : i < dow ? (ctx.state.log[dayKey(ctx.now - (dow - i) * 86400000, ctx.timeZone)] ?? 0) : 0;
    return [i ? Spacer({ minLength: 0 }) : null, VStack({ spacing: 6, width: 30 },
      ZStack({ align: "bottom", width: 18, height: h }, Capsule({ fill: got > 0 || i === dow ? DROP : FAINT, width: 18, height: Math.max(18, h * Math.min(got, GOAL) / GOAL), accentable: got > 0 })),
      t(day[0], 13, i === dow ? "semibold" : "regular", { label: day + ", " + got + " of " + GOAL, color: i === dow ? INK : SOFT }))];
  }));
}

// The plan of the day: 8 glasses from 8 AM to 10 PM.
function plan(ctx, n) {
  const marks = Array.from({ length: GOAL }, (_, i) => {
    const at = 8 + 2 * i, label = ctx.units.hours === 12 ? String(((at + 11) % 12) + 1) : String(at);
    return VStack({ spacing: 4, maxWidth: "infinity" }, Capsule({ height: 12, maxWidth: "infinity", fill: i < n ? DROP : FAINT, accentable: i < n }), second(label, 13));
  });
  return VStack({ spacing: 8 }, HStack({ spacing: 8 }, marks.slice(0, 4)), HStack({ spacing: 8 }, marks.slice(4)));
}

widget = {
  layout: 2,
  initialState: { log: {} }, refreshMinutes: 360,
  timeline(ctx) { const d = new Date(ctx.now); return Array.from({ length: 24 }, (_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + i + 1)).filter(at => at.getHours() === 0 || at.getHours() >= 8).map(at => ({ at: at.getTime() + 1000, state: {} })); },
  actions: {
    add(ctx) { ctx.state.log[dayKey(ctx.now, ctx.timeZone)] = Math.min(99, today(ctx) + 1); },
    undo(ctx) { if (today(ctx) > 0) ctx.state.log[dayKey(ctx.now, ctx.timeZone)] = today(ctx) - 1; },
  },
  render(ctx) {
    const n = today(ctx), f = ctx.family, big = f === "extraLarge", gap = Spacer({ minLength: 8 });
    const full = Object.values(ctx.state.log).filter(v => v >= GOAL).length;
    const head = s => t(s, 17, "semibold", { ...LEFT, padding: { bottom: 12 } });
    const top = label => HStack({ align: "top", spacing: 8 }, value(label, n), buttons(n, true));
    const line = second(verdict(ctx, n) + " · " + nextBy(ctx, n), 15, LEFT);
    let body;
    if (f === "small") body = [value("Water", n, 28), Spacer({ minLength: 6 }), drops(n, 13, { height: 16 }), Spacer({ minLength: 6 }), buttons(n, false, 36)];
    else if (f === "medium") body = [top("Water · " + verdict(ctx, n)), gap, drops(n, 28, { height: 34 })];
    else body = [top("Water today"), Spacer({ minLength: 12 }), drops(n, 28, { height: 34 }), Spacer({ minLength: 8 }), line, gap,
      big ? head("Today's plan") : null, big ? plan(ctx, n) : null, big ? gap : null,
      head("This week"), week(ctx, n, big ? 96 : 64), gap,
      HStack({ spacing: 8 }, t(daily(ctx), 15, "semibold", LEFT),
        second(full ? full + (full === 1 ? " full day" : " full days") : Object.keys(ctx.state.log).some(day => day < dayKey(ctx.now, ctx.timeZone)) ? "No full day yet" : "Day 1 of your log"))];
    return VStack({ ...root, design: "rounded", align: "leading", spacing: 0 }, body);
  },
  lockScreen: {
    circular: ctx => Gauge({ value: Math.min(today(ctx), GOAL), max: GOAL, valueLabel: String(today(ctx)), label: "Glasses", style: "circularCapacity" }),
    rectangular: ctx => VStack({ align: "leading", spacing: 3, maxWidth: "infinity", frameAlign: "leading" },
      HStack({ spacing: 4 }, Icon("drop", { font: 14, style: "fill" }), Text("Water", { font: 15, weight: "semibold" })),
      Text(today(ctx) + " of " + GOAL + " glasses", { font: 15, lineLimit: 1 }),
      Progress({ value: Math.min(today(ctx), GOAL), total: GOAL })),
    inline: ctx => Text(today(ctx) + " of " + GOAL + " glasses"),
  },
  control: ctx => ({ title: "Add a glass", value: today(ctx) + " of " + GOAL, icon: "drop", action: "add" }),
};
