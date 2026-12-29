export const settings = [
  ["Review cycle (days)", "0", 1.0, 365.0],
  ["Buffer (days)", "0", 0.0, 365.0],
];
export const columns = [
  ["Units on hand", "0", 0.0, 10000000.0],
  ["Units sold per day", "2", 0.0, 100000.0],
  ["Delivery days", "0", 0.0, 365.0],
];
export const example = [
  [7, 2],
  [
    [40, 5, 3],
    [150, 8, 4],
    [5, 2, 5],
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
    if (!Array.isArray(row) || row.length !== columns.length)
      throw Error("Check fields in row " + (i + 1));
    try {
      return columns.map((field, j) => parse(row[j], field));
    } catch (e) {
      throw Error("Row " + (i + 1) + ": " + e.message);
    }
  });
  let count = 0,
    risk = 0;
  const lines = rows.map(([stock, rate, lead]) => {
    const target = Math.ceil((rate * (goal + second + lead)) / 100);
    const order = Math.max(0, target - stock);
    const urgent = stock * 100 < rate * lead;
    if (urgent) risk++;
    if (order) count++;
    return [
      urgent ? "Short before delivery" : order ? "Reorder" : "Covered",
      "Target " + target + " units",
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
