export const settings = [
  ["Review cycle (days)", "0", 1.0, 365.0],
  ["Buffer (days)", "0", 0.0, 365.0],
];
export const columns = [
  ["Units on hand", "0", 0.0, 10000000.0],
  ["Units sold per day", "2", 0.0, 100000.0],
  ["Delivery days", "0", 0.0, 365.0],
  ["Confirmed inbound units (optional)", "0", 0.0, 10000000.0],
  ["Inbound arrival days (optional)", "0", 0.0, 365.0],
];
export const example = [
  [7, 2],
  [
    [40, 5, 3, "", ""],
    [150, 8, 4, "", ""],
    [5, 2, 5, "", ""],
  ],
  ["Coffee", "Tea", "Cocoa"],
];
const decimal = (n) =>
  (n / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const money = decimal;

// Parse fixed precision fields from text to avoid floating point input rounding.
function parse(value, [label, precision, min, max]) {
  if (typeof value !== "string" && typeof value !== "number")
    throw Error(label + " is required.");
  const text = String(value).trim();
  if (precision === "time") {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(text))
      throw Error("Enter an appointment time.");
    return Number(text.slice(0, 2)) * 60 + Number(text.slice(3));
  }
  const [whole, fraction = ""] = text.split(".");
  if (
    text.length > 30 ||
    !/^\d+(?:\.\d+)?$/.test(text) ||
    fraction.length > Number(precision) ||
    Number(text) < min ||
    Number(text) > max
  )
    throw Error(
      label +
        " must be " +
        min +
        " to " +
        max +
        " with up to " +
        precision +
        " decimal places.",
    );
  return Number(whole + fraction.padEnd(Number(precision), "0"));
}
export function calculate(inputs, entries) {
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > 50)
    throw Error("Include 1 to 50 rows.");
  if (!Array.isArray(inputs) || inputs.length !== settings.length)
    throw Error("Check the plan settings.");
  const [goal, second] = settings.map((field, i) => parse(inputs[i], field));
  const rows = Array.from(entries, (row, i) => {
    if (!Array.isArray(row) || ![3, columns.length].includes(row.length))
      throw Error("Check fields in row " + (i + 1));
    try {
      const base = columns.slice(0, 3).map((field, j) => parse(row[j], field));
      if (row.length === 3) return [...base, 0, 0];
      const blank = v => typeof v === "string" && !v.trim();
      const inbound = blank(row[3]) ? 0 : parse(row[3], columns[3]);
      if (inbound > 0 && blank(row[4])) throw Error("Enter arrival days for the confirmed inbound units.");
      if (inbound === 0 && !blank(row[4])) throw Error("Enter inbound units or leave arrival days blank.");
      const arrival = blank(row[4]) ? 0 : parse(row[4], columns[4]);
      return [...base, inbound, arrival];
    } catch (e) {
      throw Error("Row " + (i + 1) + ": " + e.message);
    }
  });
  let count = 0,
    risk = 0;
  const lines = rows.map(([stock, rate, lead, inbound, arrival]) => {
    const horizon = goal + second + lead;
    const target = Math.ceil((rate * horizon) / 100);
    const current = stock * 100;
    const scheduled = inbound * 100;
    const inboundByLead = inbound && arrival <= lead;
    const inboundByHorizon = inbound && arrival <= horizon;
    // A receipt at a day boundary cannot erase an earlier deficit.
    // Worst pre-delivery balance is either immediately before inbound or
    // immediately before the prospective order's arrival.
    const beforeLead = rate * lead - current - (inboundByLead ? scheduled : 0);
    const beforeInbound = inboundByLead ? rate * arrival - current : 0;
    const shortage = Math.max(0, beforeLead, beforeInbound);
    const urgent = shortage > 0;
    // New order must cover the end of the horizon and any earlier deficit
    // immediately before a later receipt. Expected unmet demand is modeled
    // as backlogged; an actual early stockout requires a separate action.
    const horizonDeficit = rate * horizon - current - (inboundByHorizon ? scheduled : 0);
    const interimDeficit = inbound && arrival > lead && arrival <= horizon
      ? rate * arrival - current : 0;
    const order = Math.ceil(Math.max(0, horizonDeficit, interimDeficit) / 100);
    if (urgent) risk++;
    if (order) count++;
    let note = "Target " + target + " units";
    if (inbound) note += " · Inbound " + inbound + " units at day " + arrival +
      (inboundByHorizon ? "" : " (outside planning horizon)");
    if (urgent) {
      const early = inboundByLead && current >= rate * arrival
        ? (current + scheduled) / rate : current / rate;
      const timing = early.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
      note += " · Stock cover about " + timing + " days" +
        " · Possible shortage before delivery " + Math.ceil(shortage / 100) + " units";
    }
    return [
      urgent ? "Short before delivery" : order ? "Reorder" : "Covered",
      note,
      "Order " + order,
    ];
  });
  return [
    String(count),
    "Items needing an order",
    lines,
    risk + " at risk before the next delivery",
  ];
}
