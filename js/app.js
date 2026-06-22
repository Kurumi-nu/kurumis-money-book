// Kurumi's money book - メインロジック（フレームワーク不使用）

let state = loadData();

const today = new Date();
let homeMonth = { year: today.getFullYear(), month: today.getMonth() };
let calMonth = { year: today.getFullYear(), month: today.getMonth() };
let selectedCalDate = null;
let addSelectedType = "expense";
let addSelectedCategoryId = null;
let listCategoryFilter = "all";

// ---------- ユーティリティ ----------

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function ymd(year, month, day) {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

function todayStr() {
  return ymd(today.getFullYear(), today.getMonth(), today.getDate());
}

function formatYen(n) {
  return "¥" + Math.round(n).toLocaleString();
}

function formatMonthLabel(y, m) {
  return `${y}年${m + 1}月`;
}

function formatCompact(n) {
  if (n >= 10000) {
    return (n / 10000).toFixed(1).replace(/\.0$/, "") + "万";
  }
  return Math.round(n).toLocaleString();
}

function weekdayLabel(dateStr) {
  const labels = ["日", "月", "火", "水", "木", "金", "土"];
  const d = new Date(dateStr + "T00:00:00");
  return labels[d.getDay()];
}

function getCategoryById(id) {
  return state.categories.find((c) => c.id === id) || { id, name: "不明", color: "#DDD8D2" };
}

function monthTransactions(year, month) {
  const prefix = `${year}-${pad2(month + 1)}`;
  return state.transactions.filter((t) => t.date.startsWith(prefix));
}

function monthExpenseTotal(year, month) {
  return monthTransactions(year, month)
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0);
}

// ---------- ナビゲーション ----------

function showView(viewName) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
  document.getElementById(`view-${viewName}`).classList.add("active");
  document.querySelector(`.nav-btn[data-view="${viewName}"]`).classList.add("active");

  if (viewName === "home") renderHome();
  if (viewName === "add") renderAdd();
  if (viewName === "calendar") renderCalendar();
  if (viewName === "list") renderList();
  if (viewName === "settings") renderSettings();

  window.scrollTo({ top: 0, behavior: "auto" });
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => showView(btn.dataset.view));
});

// ---------- ホーム ----------

function renderHome() {
  document.getElementById("home-month-label").textContent = formatMonthLabel(homeMonth.year, homeMonth.month);

  const txs = monthTransactions(homeMonth.year, homeMonth.month);

  const income = txs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expense = txs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  document.getElementById("home-income").textContent = formatYen(income);
  document.getElementById("home-expense").textContent = formatYen(expense);
  document.getElementById("home-balance").textContent = formatYen(income - expense);

  const byCategory = {};
  txs.filter((t) => t.type === "expense").forEach((t) => {
    byCategory[t.categoryId] = (byCategory[t.categoryId] || 0) + t.amount;
  });
  const rows = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const max = rows.length ? rows[0][1] : 0;

  const chartEl = document.getElementById("home-bar-chart");
  const emptyEl = document.getElementById("home-bar-empty");
  chartEl.innerHTML = "";
  if (!rows.length) {
    emptyEl.hidden = false;
  } else {
    emptyEl.hidden = true;
    rows.forEach(([catId, amount]) => {
      const cat = getCategoryById(catId);
      const row = document.createElement("div");
      row.className = "bar-row";
      const pct = max ? Math.max(4, Math.round((amount / max) * 100)) : 0;
      row.innerHTML = `
        <span class="bar-row-label">${cat.name}</span>
        <span class="bar-track"><span class="bar-fill" style="width:${pct}%;background:${cat.color}"></span></span>
        <span class="bar-row-amount">${formatYen(amount)}</span>
      `;
      chartEl.appendChild(row);
    });
  }

  renderMonthCompareChart();
}

function renderMonthCompareChart() {
  const months = [];
  for (let i = 5; i >= 0; i--) {
    let y = homeMonth.year;
    let m = homeMonth.month - i;
    while (m < 0) { m += 12; y--; }
    months.push({ year: y, month: m, total: monthExpenseTotal(y, m) });
  }

  const max = Math.max(1, ...months.map((m) => m.total));
  const chartEl = document.getElementById("home-month-chart");
  chartEl.innerHTML = "";
  months.forEach((m) => {
    const pct = Math.max(2, Math.round((m.total / max) * 100));
    const isCurrent = m.year === homeMonth.year && m.month === homeMonth.month;
    const col = document.createElement("div");
    col.className = "month-chart-col" + (isCurrent ? " current" : "");
    col.innerHTML = `
      <span class="month-chart-amount">${m.total ? formatCompact(m.total) : ""}</span>
      <span class="month-chart-bar-track"><span class="month-chart-bar" style="height:${pct}%"></span></span>
      <span class="month-chart-label">${m.month + 1}月</span>
    `;
    chartEl.appendChild(col);
  });
}

document.getElementById("home-prev-month").addEventListener("click", () => {
  homeMonth.month--;
  if (homeMonth.month < 0) { homeMonth.month = 11; homeMonth.year--; }
  renderHome();
});
document.getElementById("home-next-month").addEventListener("click", () => {
  homeMonth.month++;
  if (homeMonth.month > 11) { homeMonth.month = 0; homeMonth.year++; }
  renderHome();
});

// ---------- 入力 ----------

function makeChip(label, selected, onClick, color) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "chip" + (color ? " cat-chip" : "") + (selected ? " selected" : "");
  btn.textContent = label;
  if (color) {
    btn.style.setProperty("--chip-color", color + "33");
    btn.style.setProperty("--chip-border", color);
  }
  btn.addEventListener("click", onClick);
  return btn;
}

function renderAdd() {
  document.querySelectorAll(".type-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.type === addSelectedType);
  });

  const dateInput = document.getElementById("input-date");
  if (!dateInput.value) dateInput.value = todayStr();

  if (!addSelectedCategoryId) addSelectedCategoryId = state.categories[0].id;

  const catRow = document.getElementById("input-category-row");
  catRow.innerHTML = "";
  state.categories.forEach((c) => {
    const chip = makeChip(c.name, c.id === addSelectedCategoryId, () => {
      addSelectedCategoryId = c.id;
      renderAdd();
    }, c.color);
    catRow.appendChild(chip);
  });

  renderRecentList();
}

document.querySelectorAll(".type-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    addSelectedType = btn.dataset.type;
    renderAdd();
  });
});

function renderRecentList() {
  const list = document.getElementById("recent-list");
  const emptyEl = document.getElementById("recent-empty");
  const recent = [...state.transactions]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt))
    .slice(0, 10);
  list.innerHTML = "";
  if (!recent.length) {
    emptyEl.hidden = false;
    return;
  }
  emptyEl.hidden = true;
  recent.forEach((t) => list.appendChild(txListItem(t, () => { renderAdd(); })));
}

function escapeHtml(s) {
  const div = document.createElement("div");
  div.textContent = s;
  return div.innerHTML;
}

function txListItem(t, onDelete) {
  const cat = getCategoryById(t.categoryId);
  const li = document.createElement("li");
  li.className = "tx-item";
  const memoHtml = t.memo ? `<span class="tx-memo">${escapeHtml(t.memo)}</span>` : "";
  li.innerHTML = `
    <span class="tx-category-dot" style="background:${cat.color}"></span>
    <span class="tx-info">
      <span class="tx-category-name">${cat.name}</span>
      <span class="tx-meta">
        <span>${t.date.slice(5).replace("-", "/")}</span>
      </span>
      ${memoHtml}
    </span>
    <span class="tx-amount ${t.type}">${t.type === "expense" ? "-" : "+"}${formatYen(t.amount)}</span>
    <button type="button" class="tx-delete-btn" aria-label="削除">✕</button>
  `;
  li.querySelector(".tx-delete-btn").addEventListener("click", () => {
    state.transactions = state.transactions.filter((x) => x.id !== t.id);
    saveData(state);
    onDelete();
  });
  return li;
}

document.getElementById("add-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const amountInput = document.getElementById("input-amount");
  const memoInput = document.getElementById("input-memo");
  const amount = Number(amountInput.value);
  const date = document.getElementById("input-date").value;
  if (!amount || amount <= 0 || !date) return;

  state.transactions.push({
    id: uid(),
    date,
    type: addSelectedType,
    amount,
    categoryId: addSelectedCategoryId,
    memo: memoInput.value.trim(),
    createdAt: Date.now()
  });
  saveData(state);
  amountInput.value = "";
  memoInput.value = "";
  renderRecentList();
  amountInput.focus();
});

// ---------- カレンダー ----------

function renderCalendar() {
  document.getElementById("cal-month-label").textContent = formatMonthLabel(calMonth.year, calMonth.month);

  const txs = monthTransactions(calMonth.year, calMonth.month);
  const byDate = {};
  txs.forEach((t) => {
    if (!byDate[t.date]) byDate[t.date] = { expense: 0, income: 0 };
    byDate[t.date][t.type] += t.amount;
  });

  const firstDow = new Date(calMonth.year, calMonth.month, 1).getDay();
  const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();

  const grid = document.getElementById("calendar-grid");
  grid.innerHTML = "";

  for (let i = 0; i < firstDow; i++) {
    const empty = document.createElement("div");
    empty.className = "calendar-day empty";
    grid.appendChild(empty);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = ymd(calMonth.year, calMonth.month, day);
    const info = byDate[dateStr];
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "calendar-day";
    if (dateStr === todayStr()) cell.classList.add("today");
    if (dateStr === selectedCalDate) cell.classList.add("selected");

    let amountHtml = "";
    if (info) {
      if (info.expense > 0) {
        amountHtml = `<span class="day-amount">-${formatCompact(info.expense)}</span>`;
      } else if (info.income > 0) {
        cell.classList.add("has-income");
        amountHtml = `<span class="day-amount">+${formatCompact(info.income)}</span>`;
      }
    }
    cell.innerHTML = `<span class="day-num">${day}</span>${amountHtml}`;
    cell.addEventListener("click", () => {
      selectedCalDate = dateStr;
      renderCalendar();
    });
    grid.appendChild(cell);
  }

  renderCalendarDayDetail();
}

function renderCalendarDayDetail() {
  const title = document.getElementById("calendar-day-title");
  const list = document.getElementById("calendar-day-list");
  const emptyEl = document.getElementById("calendar-day-empty");
  list.innerHTML = "";

  if (!selectedCalDate) {
    title.textContent = "日付を選んでください";
    emptyEl.hidden = true;
    return;
  }

  const [y, m, d] = selectedCalDate.split("-").map(Number);
  title.textContent = `${m}月${d}日（${weekdayLabel(selectedCalDate)}）`;

  const dayTxs = state.transactions
    .filter((t) => t.date === selectedCalDate)
    .sort((a, b) => b.createdAt - a.createdAt);

  if (!dayTxs.length) {
    emptyEl.hidden = false;
    return;
  }
  emptyEl.hidden = true;
  dayTxs.forEach((t) => list.appendChild(txListItem(t, () => renderCalendar())));
}

document.getElementById("cal-prev-month").addEventListener("click", () => {
  calMonth.month--;
  if (calMonth.month < 0) { calMonth.month = 11; calMonth.year--; }
  selectedCalDate = null;
  renderCalendar();
});
document.getElementById("cal-next-month").addEventListener("click", () => {
  calMonth.month++;
  if (calMonth.month > 11) { calMonth.month = 0; calMonth.year++; }
  selectedCalDate = null;
  renderCalendar();
});

// ---------- 一覧 ----------

function renderList() {
  const catSel = document.getElementById("list-filter-category");

  catSel.innerHTML = `<option value="all">すべて</option>` +
    state.categories.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
  catSel.value = listCategoryFilter;

  let txs = [...state.transactions];
  if (listCategoryFilter !== "all") txs = txs.filter((t) => t.categoryId === listCategoryFilter);
  txs.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));

  const list = document.getElementById("list-all");
  const emptyEl = document.getElementById("list-empty");
  list.innerHTML = "";
  if (!txs.length) {
    emptyEl.hidden = false;
    return;
  }
  emptyEl.hidden = true;
  txs.forEach((t) => list.appendChild(txListItem(t, () => renderList())));
}

document.getElementById("list-filter-category").addEventListener("change", (e) => {
  listCategoryFilter = e.target.value;
  renderList();
});

// ---------- 設定 ----------

function renderSettings() {}

document.getElementById("reset-data-btn").addEventListener("click", () => {
  if (confirm("すべてのデータを削除します。よろしいですか？この操作は取り消せません。")) {
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  }
});

// ---------- 初期化 ----------

showView("home");

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  });
}
