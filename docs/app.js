"use strict";

// Everything is saved in this browser under one key:
//   budgets:  { "2026-12-21": 1500 }  the budget from that Monday on, until a later one replaces it
//   expenses: [{ id, date: "2026-12-23", amount: 50, note: "food" }]
const STORAGE_KEY = "weekly-budget-v1";
const $ = (id) => document.getElementById(id);

// ---------- dates (always the phone's own date, weeks start on Monday) ----------

function toKey(date) {
  const two = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
function fromKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}
function addDays(key, count) {
  const date = fromKey(key);
  date.setDate(date.getDate() + count);
  return toKey(date);
}
function mondayOf(key) {
  return addDays(key, -((fromKey(key).getDay() + 6) % 7));
}
const today = () => toKey(new Date());
const formatDate = (key, options) => fromKey(key).toLocaleDateString("en-GB", options);
const weekRange = (monday) =>
  `${formatDate(monday, { day: "numeric", month: "short" })} – ${formatDate(addDays(monday, 6), { day: "numeric", month: "short" })}`;

// ---------- money ----------

function baht(amount) {
  const digits = Number.isInteger(amount) ? 0 : 2;
  return "฿" + amount.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
const total = (list) => list.reduce((sum, e) => sum + Math.round(e.amount * 100), 0) / 100;

// "1,250.50" -> 1250.5, or null if it is not an amount above 0
function parseAmount(text) {
  const clean = text.replace(/[\s,฿]/g, "");
  if (!/^(\d+\.?\d*|\.\d+)$/.test(clean)) return null;
  const amount = Math.round(Number(clean) * 100) / 100;
  return amount > 0 && amount <= 1e9 ? amount : null;
}

// ---------- saved data ----------

const isDate = (key) => typeof key === "string" && /^\d{4}-\d{2}-\d{2}$/.test(key) && toKey(fromKey(key)) === key;
const isAmount = (n) => typeof n === "number" && n > 0 && n <= 1e9;

// returns clean data, or null if this is not data from this app
function readData(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!raw || typeof raw.budgets !== "object" || !raw.budgets || !Array.isArray(raw.expenses)) return null;
  const budgets = Object.entries(raw.budgets);
  if (!budgets.every(([key, n]) => isDate(key) && isAmount(n))) return null;
  if (!raw.expenses.every((e) => e && isDate(e.date) && isAmount(e.amount))) return null;
  return {
    budgets: Object.fromEntries(budgets.map(([key, n]) => [mondayOf(key), n])),
    expenses: raw.expenses.map((e) => ({ id: newId(), date: e.date, amount: e.amount, note: String(e.note || "").slice(0, 60) })),
  };
}
let lastId = 0;
function newId() { return ++lastId; }

function load() {
  const text = localStorage.getItem(STORAGE_KEY);
  if (text === null) return { budgets: {}, expenses: [] };
  const saved = readData(text);
  if (saved) return saved;
  // keep a copy of anything unreadable instead of writing over it
  localStorage.setItem(`${STORAGE_KEY}-unreadable`, text);
  return { budgets: {}, expenses: [] };
}

// saves the new data, and only shows it if saving worked
function change(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    showToast("Could not save. This device's storage may be full or blocked.");
    return false;
  }
  data = next;
  render();
  return true;
}

function budgetFor(monday) {
  const start = Object.keys(data.budgets).filter((key) => key <= monday).sort().pop();
  return start ? data.budgets[start] : null;
}
const expensesIn = (monday) =>
  data.expenses.filter((e) => e.date >= monday && e.date <= addDays(monday, 6));

let data = load();
let shownToday = today();
let week = mondayOf(shownToday);
let selectedDay = shownToday;

// ---------- drawing the page ----------

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function fillBar(node, spent, budget) {
  node.style.width = budget ? `${Math.min(100, (spent / budget) * 100)}%` : "0";
  node.classList.toggle("over", budget !== null && spent > budget);
}

function render() {
  const thisWeek = mondayOf(shownToday);
  const budget = budgetFor(week);
  const expenses = expensesIn(week);
  const spent = total(expenses);

  $("week-name").textContent = week === thisWeek ? "This week" : week === addDays(thisWeek, -7) ? "Last week" : "Earlier week";
  $("week-dates").textContent = weekRange(week);
  $("next").disabled = week >= thisWeek;

  const left = budget === null ? null : Math.round((budget - spent) * 100) / 100;
  $("remaining").textContent = left === null ? "No budget yet" : `${baht(Math.abs(left))} ${left < 0 ? "over" : "left"}`;
  $("remaining").classList.toggle("over", left !== null && left < 0);
  $("summary").textContent = left === null ? `Spent ${baht(spent)}` : `Spent ${baht(spent)} of ${baht(budget)}`;
  $("edit-budget").textContent = left === null ? "Set budget" : "Change budget";
  fillBar($("bar-fill"), spent, budget);

  renderDays(expenses);
  renderList(expenses);
  renderPast(thisWeek);
}

function renderDays(expenses) {
  const keys = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const totals = keys.map((key) => total(expenses.filter((e) => e.date === key)));
  const most = Math.max(...totals, 1);
  $("days").replaceChildren(...keys.map((key, i) => {
    const button = element("button", "day");
    button.type = "button";
    button.disabled = key > shownToday;
    button.setAttribute("aria-pressed", String(key === selectedDay));
    button.setAttribute("aria-label", `${formatDate(key, { weekday: "long", day: "numeric", month: "long" })}, spent ${baht(totals[i])}`);
    const bar = element("span", "day-bar");
    bar.style.height = totals[i] ? `${Math.max(4, (totals[i] / most) * 48)}px` : "0";
    button.append(bar, element("span", "day-number", String(fromKey(key).getDate())), element("span", "", formatDate(key, { weekday: "short" })));
    button.addEventListener("click", () => {
      selectedDay = key;
      render();
      $("days").children[i].focus();
    });
    return button;
  }));
  const name = selectedDay === shownToday ? "today" : `on ${formatDate(selectedDay, { weekday: "long", day: "numeric", month: "short" })}`;
  $("amount-label").textContent = `What did you spend ${name}?`;
}

function renderList(expenses) {
  $("list-title").textContent = week === mondayOf(shownToday) ? "Spent this week" : "Spent that week";
  if (!expenses.length) {
    $("list").replaceChildren(element("p", "empty", "Nothing yet. Add your first expense above."));
    return;
  }
  const nodes = [];
  for (const day of [...new Set(expenses.map((e) => e.date))].sort().reverse()) {
    const items = expenses.filter((e) => e.date === day);
    const group = element("div", "group");
    group.append(element("span", "", day === shownToday ? "Today" : formatDate(day, { weekday: "long", day: "numeric", month: "short" })), element("span", "", baht(total(items))));
    nodes.push(group);
    for (const expense of items.reverse()) {
      const row = element("div", "item");
      const remove = element("button", "remove", "×");
      remove.type = "button";
      remove.setAttribute("aria-label", `Remove ${expense.note || "expense"}, ${baht(expense.amount)}`);
      remove.addEventListener("click", () => removeExpense(expense));
      row.append(element("span", "item-note", expense.note || "Expense"), element("span", "item-amount", baht(expense.amount)), remove);
      nodes.push(row);
    }
  }
  $("list").replaceChildren(...nodes);
}

function renderPast(thisWeek) {
  const weeks = [...new Set(data.expenses.map((e) => mondayOf(e.date)))].filter((key) => key < thisWeek).sort().reverse();
  $("past-section").hidden = !weeks.length;
  $("past").replaceChildren(...weeks.map((monday) => {
    const spent = total(expensesIn(monday));
    const budget = budgetFor(monday);
    const button = element("button", "past-week");
    button.type = "button";
    const left = budget === null ? null : Math.round((budget - spent) * 100) / 100;
    const detail = element("span", "detail", left === null ? "No budget" : `${baht(Math.abs(left))} ${left < 0 ? "over" : "left"}`);
    detail.classList.toggle("over", left !== null && left < 0);
    const bar = element("span", "bar");
    const fill = element("div");
    fillBar(fill, spent, budget);
    bar.append(fill);
    button.append(element("span", "", weekRange(monday)), element("strong", "", baht(spent)), detail, bar);
    button.addEventListener("click", () => { showWeek(monday); window.scrollTo(0, 0); });
    return button;
  }));
}

function showWeek(monday) {
  week = monday;
  selectedDay = monday === mondayOf(shownToday) ? shownToday : addDays(monday, 6);
  $("form-error").textContent = "";
  render();
}

// ---------- adding and removing ----------

$("previous").addEventListener("click", () => showWeek(addDays(week, -7)));
$("next").addEventListener("click", () => showWeek(addDays(week, 7)));

$("add-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const amount = parseAmount($("amount").value);
  if (amount === null) {
    $("form-error").textContent = "Type an amount above 0, for example 50 or 120.50";
    $("amount").focus();
    return;
  }
  $("form-error").textContent = "";
  const expense = { id: newId(), date: selectedDay, amount, note: $("note").value.trim() };
  if (change({ ...data, expenses: [...data.expenses, expense] })) {
    $("add-form").reset();
    hideToast();
    document.activeElement.blur();   // closes the phone keyboard so the new total is visible
  }
});

function removeExpense(expense) {
  const position = data.expenses.indexOf(expense);
  if (position < 0) return;
  if (change({ ...data, expenses: data.expenses.filter((e) => e !== expense) })) {
    showToast(`Removed ${baht(expense.amount)}`, () => {
      const expenses = [...data.expenses];
      expenses.splice(position, 0, expense);
      change({ ...data, expenses });
    });
  }
}

let toastTimer;
let undoAction = null;
function showToast(text, undo = null) {
  clearTimeout(toastTimer);
  undoAction = undo;
  $("toast-text").textContent = text;
  $("undo").hidden = !undo;
  $("toast").hidden = false;
  toastTimer = setTimeout(hideToast, 7000);
}
function hideToast() {
  clearTimeout(toastTimer);
  undoAction = null;
  $("toast").hidden = true;
}
$("undo").addEventListener("click", () => {
  const action = undoAction;
  hideToast();
  if (action) action();
});

// ---------- weekly budget ----------

$("edit-budget").addEventListener("click", () => {
  $("budget-help").textContent = `From ${formatDate(week, { weekday: "long", day: "numeric", month: "short" })}, every week until you change it.`;
  $("budget-input").value = budgetFor(week) ?? "";
  $("budget-error").textContent = "";
  $("budget-dialog").showModal();
  $("budget-input").select();
});
$("budget-cancel").addEventListener("click", () => $("budget-dialog").close());
$("budget-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const amount = parseAmount($("budget-input").value);
  if (amount === null) {
    $("budget-error").textContent = "Type an amount above 0, for example 1500";
    return;
  }
  $("budget-dialog").close();
  change({ ...data, budgets: { ...data.budgets, [week]: amount } });
});

// ---------- backup ----------

$("backup").addEventListener("click", async () => {
  const name = `budget-backup-${today()}.json`;
  const text = JSON.stringify({ budgets: data.budgets, expenses: data.expenses }, null, 2);
  if (window.AndroidApp) {   // inside the Android app, which has its own save screen
    window.AndroidApp.saveBackup(name, text);
    return;
  }
  const file = new File([text], name, { type: "application/json" });
  // phones: open the share menu, so the file can go to Files, Drive or a chat
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
});

let waitingBackup = null;
$("restore").addEventListener("click", () => $("restore-file").click());
$("restore-file").addEventListener("change", async () => {
  const file = $("restore-file").files[0];
  $("restore-file").value = "";
  if (!file) return;
  waitingBackup = readData(await file.text());
  if (!waitingBackup) {
    showToast("That file is not a backup from this app.");
    return;
  }
  $("restore-help").textContent = `It has ${waitingBackup.expenses.length} expenses and will replace the ${data.expenses.length} saved on this device.`;
  $("restore-dialog").showModal();
});
$("restore-cancel").addEventListener("click", () => $("restore-dialog").close());
$("restore-confirm").addEventListener("click", () => {
  $("restore-dialog").close();
  const before = data;
  if (change(waitingBackup)) showToast("Backup restored", () => change(before));
});

// ---------- installing, and staying up to date ----------

let installPrompt = null;
addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  $("install").hidden = false;
});
$("install").addEventListener("click", () => {
  installPrompt?.prompt();
  installPrompt = null;
  $("install").hidden = true;
});

// a new day may have started while the app was in the background
function checkDate() {
  if (document.hidden || today() === shownToday) return;
  shownToday = today();
  showWeek(mondayOf(shownToday));
}
document.addEventListener("visibilitychange", checkDate);
setInterval(checkDate, 60000);

// the app may be open in a second tab
addEventListener("storage", (event) => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  data = load();
  hideToast();
  render();
});

navigator.storage?.persist?.().catch(() => {});   // ask the browser not to clear the data by itself
if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

render();
