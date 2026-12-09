
const $ = id => document.getElementById(id);
const KEY = "duitku.transactions.v1";
const WALLETS_KEY = "duitku.wallets.v1";
const DEFAULT_WALLETS = [{ id: "wallet-cash", name: "Tunai", type: "cash", openingBalance: 0 }];
const CATEGORIES = {
  expense: [
    ["Makanan & Minuman", "🍜"], ["Transportasi", "🚗"], ["Belanja", "🛍️"],
    ["Tagihan", "🧾"], ["Kesehatan", "💊"], ["Hiburan", "🎬"],
    ["Pendidikan", "📚"], ["Rumah Tangga", "🏠"], ["Lainnya", "📦"]
  ],
  income: [
    ["Gaji", "💼"], ["Bonus", "🎉"], ["Bisnis", "🏪"],
    ["Investasi", "📈"], ["Hadiah", "🎁"], ["Freelance", "💻"], ["Lainnya", "📦"]
  ]
};
let type = "expense";
let transactions = load();
let wallets = loadWallets();

function loadWallets() {
  try {
    const saved = JSON.parse(localStorage.getItem(WALLETS_KEY) || "null");
    if (Array.isArray(saved) && saved.length) {
      return saved.filter(w => w && typeof w.id === "string" && typeof w.name === "string")
        .map(w => ({ id: w.id, name: w.name, type: w.type || "other", openingBalance: Math.max(0, Number(w.openingBalance) || 0) }));
    }
  } catch {}
  return DEFAULT_WALLETS.map(w => ({ ...w }));
}
function persistWallets() {
  localStorage.setItem(WALLETS_KEY, JSON.stringify(wallets));
}
function load() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(value) ? value.filter(t => t && Number.isFinite(Number(t.amount))).map(t => ({ ...t, walletId: t.walletId || "wallet-cash" })) : [];
  } catch { return []; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(transactions)); }
  catch { info("<h3>Penyimpanan penuh</h3><p>Ruang penyimpanan perangkat tidak cukup. Coba hapus beberapa data browser, lalu ulangi.</p>"); }
}
function rupiah(n) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
function categoryIcon(category) {
  for (const list of Object.values(CATEGORIES)) {
    const found = list.find(item => item[0] === category);
    if (found) return found[1];
  }
  return "📦";
}
function updateCategories() {
  const select = $("category");
  select.innerHTML = CATEGORIES[type].map(([name, emoji]) =>
    `<option value="${escapeHtml(name)}">${emoji}  ${escapeHtml(name)}</option>`
  ).join("");
}
function walletBalance(walletId) {
  const wallet = wallets.find(w => w.id === walletId);
  const opening = wallet ? Number(wallet.openingBalance) || 0 : 0;
  return transactions.reduce((sum, t) => {
    const amount = Number(t.amount) || 0;
    if (t.type === "transfer") {
      if (t.fromWalletId === walletId) return sum - amount;
      if (t.toWalletId === walletId) return sum + amount;
      return sum;
    }
    return t.walletId === walletId ? sum + (t.type === "income" ? amount : -amount) : sum;
  }, opening);
}
function walletMeta(type) {
  return ({ cash: ["💵", "Uang tunai"], bank: ["🏦", "Rekening bank"], ewallet: ["📱", "E-Wallet"], other: ["👛", "Lainnya"] })[type] || ["👛", "Lainnya"];
}
function renderWallets() {
  const host = $("walletCards");
  host.innerHTML = wallets.length ? wallets.map(wallet => {
    const [icon, label] = walletMeta(wallet.type);
    return `<article class="wallet-card">
      <div class="wallet-card-top"><span class="wallet-card-icon">${icon}</span><div style="min-width:0"><div class="wallet-card-name">${escapeHtml(wallet.name)}</div><div class="wallet-card-type">${label}</div></div></div>
      <div class="wallet-card-balance">${rupiah(walletBalance(wallet.id))}</div>
    </article>`;
  }).join("") : '<div class="wallet-empty">Belum ada dompet. Tambahkan dompet pertamamu.</div>';
  const selector = $("walletSelect");
  if (selector) {
    const selected = selector.value;
    selector.innerHTML = wallets.map(wallet => `<option value="${escapeHtml(wallet.id)}">${escapeHtml(wallet.name)}</option>`).join("");
    if (wallets.some(w => w.id === selected)) selector.value = selected;
  }
  const list = $("walletManageList");
  if (list) {
    list.innerHTML = `<p class="wallet-manage-title">DOMPET AKTIF (${wallets.length})</p>` + wallets.map(wallet => {
      const [icon, label] = walletMeta(wallet.type);
      const hasTransactions = transactions.some(t => t.walletId === wallet.id || t.fromWalletId === wallet.id || t.toWalletId === wallet.id);
      return `<div class="wallet-manage-row"><span>${icon}</span><div class="wallet-manage-info"><b>${escapeHtml(wallet.name)}</b><small>${label} · ${rupiah(walletBalance(wallet.id))}</small></div>${wallets.length > 1 && !hasTransactions ? `<button class="wallet-delete" data-delete-wallet="${escapeHtml(wallet.id)}" type="button">Hapus</button>` : ""}</div>`;
    }).join("") + '<p class="wallet-note">Dompet yang sudah memiliki transaksi tidak bisa dihapus agar riwayat dan saldo tetap aman.</p>';
  }
}
function render() {
  const income = transactions.filter(t => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
  const expense = transactions.filter(t => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);
  const totalBalance = wallets.reduce((sum, wallet) => sum + walletBalance(wallet.id), 0);
  $("balance").textContent = rupiah(totalBalance);
  renderWallets();
  $("income").textContent = rupiah(income);
  $("expense").textContent = rupiah(expense);
  renderBudget();

  const host = $("transactions");
  if (!transactions.length) {
    host.innerHTML = '<div class="empty"><div class="empty-icon">＋</div><b>Belum ada transaksi</b><span>Mulai catat uang masuk dan keluar agar keuanganmu lebih teratur.</span></div>';
    return;
  }
  host.innerHTML = transactions.slice(0, 8).map(t => {
    const date = new Date(t.date);
    const dateText = Number.isNaN(date.getTime()) ? "Tanggal tidak tersedia" :
      date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
    const isTransfer = t.type === "transfer";
    const title = isTransfer ? `Transfer · ${escapeHtml(wallets.find(w => w.id === t.fromWalletId)?.name || "Dompet")} → ${escapeHtml(wallets.find(w => w.id === t.toWalletId)?.name || "Dompet")}` : escapeHtml(t.category);
    return `<article class="tx">
      <div class="tx-icon">${isTransfer ? "⇄" : categoryIcon(t.category)}</div>
      <div class="tx-main"><b>${title}${t.note ? " · " + escapeHtml(t.note) : ""}</b><small>${dateText}</small></div>
      <div class="tx-amount ${isTransfer ? "transfer" : t.type === "income" ? "income" : "expense"}">${isTransfer ? "⇄ " : t.type === "income" ? "+" : "−"}${rupiah(Number(t.amount))}</div>
    </article>`;
  }).join("");
}
function info(html) {
  $("infoText").innerHTML = html;
  $("infoDialog").showModal();
}
$("addBtn").onclick = () => {
  $("transactionForm").reset();
  type = "expense";
  document.querySelectorAll(".type-btn").forEach(x => x.classList.toggle("selected", x.dataset.type === type));
  updateCategories();
  $("transactionDialog").showModal();
};
$("closeDialog").onclick = () => $("transactionDialog").close();
$("closeInfo").onclick = () => $("infoDialog").close();

document.querySelectorAll(".type-btn").forEach(button => {
  button.onclick = () => {
    type = button.dataset.type;
    document.querySelectorAll(".type-btn").forEach(item => item.classList.toggle("selected", item === button));
    updateCategories();
  };
});

$("transactionForm").onsubmit = event => {
  event.preventDefault();
  const amount = Number($("amount").value);
  if (!Number.isFinite(amount) || amount <= 0) return;
  transactions.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    type, amount, category: $("category").value,
    walletId: $("walletSelect").value || wallets[0]?.id,
    note: $("note").value.trim(), date: new Date().toISOString()
  });
  save();
  render();
  $("transactionDialog").close();
};

$("allBtn").onclick = () => {
  if (!transactions.length) {
    info("<h3>Riwayat transaksi</h3><p>Belum ada transaksi yang tersimpan. Transaksi yang kamu catat akan muncul di sini.</p>");
    return;
  }
  const rows = transactions.slice(0, 50).map(t => {
    const date = new Date(t.date);
    const dateText = Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
    const transfer = t.type === "transfer";
    const label = transfer ? `Transfer ${escapeHtml(wallets.find(w => w.id === t.fromWalletId)?.name || "")} → ${escapeHtml(wallets.find(w => w.id === t.toWalletId)?.name || "")}` : escapeHtml(t.category);
    return `<div class="info-row"><div><b>${label}</b><br><span>${dateText}${t.note ? " · " + escapeHtml(t.note) : ""}</span></div><b class="${transfer ? "" : t.type === "income" ? "" : "danger-text"}">${transfer ? "⇄ " : t.type === "income" ? "+" : "−"}${rupiah(Number(t.amount))}</b></div>`;
  }).join("");
  info(`<h3>Riwayat transaksi</h3><p>${transactions.length} transaksi tersimpan di perangkat ini.</p><div class="info-list">${rows}</div>`);
};

function openWalletDialog() {
  renderWallets();
  $("walletForm").reset();
  $("walletDialog").showModal();
}
$("manageWalletsBtn").onclick = openWalletDialog;
$("closeWallet").onclick = () => $("walletDialog").close();
$("walletForm").onsubmit = event => {
  event.preventDefault();
  const name = $("walletName").value.trim();
  const openingBalance = Number($("walletOpening").value || 0);
  if (!name || !Number.isFinite(openingBalance) || openingBalance < 0) return;
  if (wallets.some(w => w.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    alert("Nama dompet tersebut sudah digunakan.");
    return;
  }
  wallets.push({
    id: crypto.randomUUID ? crypto.randomUUID() : `wallet-${Date.now()}`,
    name, type: $("walletType").value, openingBalance
  });
  persistWallets();
  render();
  $("walletForm").reset();
  renderWallets();
};
$("walletManageList").onclick = event => {
  const button = event.target.closest("[data-delete-wallet]");
  if (!button) return;
  const id = button.dataset.deleteWallet;
  if (wallets.length <= 1 || transactions.some(t => t.walletId === id || t.fromWalletId === id || t.toWalletId === id)) return;
  const wallet = wallets.find(w => w.id === id);
  if (!wallet || !confirm(`Hapus dompet ${wallet.name}?`)) return;
  wallets = wallets.filter(w => w.id !== id);
  persistWallets();
  render();
  renderWallets();
};

const BUDGET_KEY = "duitku.monthlyBudget.v1";
let monthlyBudget = loadBudget();

function loadBudget() {
  try {
    const value = Number(localStorage.getItem(BUDGET_KEY) || 0);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch { return 0; }
}
function monthKey(dateValue) {
  const date = new Date(dateValue);
  return Number.isNaN(date.getTime()) ? "" : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
function currentMonthExpenses() {
  const current = monthKey(new Date());
  return transactions.filter(t => t.type === "expense" && monthKey(t.date) === current)
    .reduce((sum, t) => sum + Number(t.amount), 0);
}
function renderBudget() {
  const spent = currentMonthExpenses();
  $("budgetSpent").textContent = rupiah(spent);
  $("budgetLimit").textContent = monthlyBudget ? `dari ${rupiah(monthlyBudget)}` : "Belum diatur";
  const percent = monthlyBudget ? Math.round(spent / monthlyBudget * 100) : 0;
  $("budgetProgress").style.width = `${Math.min(percent, 100)}%`;
  $("budgetProgress").classList.toggle("over", monthlyBudget > 0 && spent > monthlyBudget);
  $("budgetPercent").textContent = monthlyBudget ? `${percent}%` : "—";
  $("budgetCaption").textContent = !monthlyBudget ? "Tetapkan batas pengeluaran bulananmu." :
    spent > monthlyBudget ? `Melebihi anggaran sebesar ${rupiah(spent - monthlyBudget)}.` :
    `Sisa anggaran ${rupiah(monthlyBudget - spent)}.`;
}
function openBudgetDialog() {
  $("budgetAmount").value = monthlyBudget || "";
  $("budgetDialog").showModal();
}
$("budgetBtn").onclick = openBudgetDialog;
$("closeBudget").onclick = () => $("budgetDialog").close();
$("budgetForm").onsubmit = event => {
  event.preventDefault();
  const amount = Number($("budgetAmount").value);
  if (!Number.isFinite(amount) || amount <= 0) return;
  monthlyBudget = amount;
  localStorage.setItem(BUDGET_KEY, String(monthlyBudget));
  renderBudget();
  $("budgetDialog").close();
};
$("clearBudget").onclick = () => {
  monthlyBudget = 0;
  localStorage.removeItem(BUDGET_KEY);
  renderBudget();
  $("budgetDialog").close();
};

$("reportBtn").onclick = () => {
  const now = new Date();
  const current = monthKey(now);
  const monthTransactions = transactions.filter(t => monthKey(t.date) === current);
  const income = monthTransactions.filter(t => t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
  const expense = monthTransactions.filter(t => t.type === "expense").reduce((s, t) => s + Number(t.amount), 0);
  const byCategory = {};
  monthTransactions.filter(t => t.type === "expense").forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + Number(t.amount);
  });
  const max = Math.max(1, ...Object.values(byCategory));
  const bars = Object.entries(byCategory).sort((a, b) => b[1] - a[1]).map(([category, amount]) =>
    `<div><div class="report-bar-head"><span>${escapeHtml(category)}</span><span>${rupiah(amount)}</span></div><div class="report-track"><div class="report-fill" style="width:${Math.max(2, amount / max * 100)}%"></div></div></div>`
  ).join("");
  const budgetInfo = monthlyBudget
    ? `<div class="info-row"><span>Anggaran bulanan</span><b>${rupiah(monthlyBudget)}</b></div><div class="info-row"><span>Terpakai</span><b class="${expense > monthlyBudget ? "danger-text" : ""}">${Math.round(expense / monthlyBudget * 100)}%</b></div>`
    : `<p>Anggaran bulanan belum diatur. Kamu bisa mengaturnya dari halaman beranda.</p>`;
  const monthName = now.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const trend = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1), key = monthKey(d);
    const total = transactions.filter(t => t.type === "expense" && monthKey(t.date) === key).reduce((sum, t) => sum + Number(t.amount), 0);
    return { label: d.toLocaleDateString("id-ID", { month: "short" }), total };
  });
  const trendMax = Math.max(1, ...trend.map(x => x.total));
  const trendBars = trend.map(x => `<div><div class="report-bar-head"><span>${x.label}</span><span>${rupiah(x.total)}</span></div><div class="report-track"><div class="report-fill" style="width:${Math.max(1, x.total / trendMax * 100)}%"></div></div></div>`).join("");
  info(`<h3>Laporan ${monthName}</h3><p>Ringkasan transaksi pada bulan ini.</p>
    <div class="info-list">
      <div class="info-row"><span>Pemasukan</span><b style="color:var(--green)">${rupiah(income)}</b></div>
      <div class="info-row"><span>Pengeluaran</span><b class="danger-text">${rupiah(expense)}</b></div>
      <div class="info-row"><span>Selisih</span><b>${rupiah(income - expense)}</b></div>
      ${budgetInfo}
    </div>
    <h3 style="font-size:14px;margin-top:22px">Pengeluaran per kategori</h3>
    ${bars ? `<div class="report-bars">${bars}</div>` : "<p>Belum ada pengeluaran pada bulan ini.</p>"}
    <h3 style="font-size:14px;margin-top:22px">Tren 6 bulan terakhir</h3><div class="report-bars">${trendBars}</div>`);
};

function exportBackup() {
  const backup = {
    app: "DuitKu", version: 1, exportedAt: new Date().toISOString(),
    transactions, monthlyBudget, wallets, goals, bills
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `duitku-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
$("settingsBtn").onclick = () => {
  info(`<h3>Pengaturan DuitKu</h3>
    <p>Data tersimpan secara lokal di perangkat ini. Gunakan cadangan untuk memindahkan atau menjaga data transaksi.</p>
    <div class="settings-actions">
      <button class="settings-action" id="exportBtn">↓  Backup data<span>Unduh transaksi dan anggaran sebagai file JSON.</span></button>
      <button class="settings-action" id="importBtn">↑  Pulihkan data<span>Impor file backup DuitKu dari perangkat.</span></button>
    </div>
    <p style="margin-top:14px">Penting: menghapus data aplikasi/browser dapat menghapus transaksi yang belum dicadangkan.</p>`);
  $("exportBtn").onclick = exportBackup;
  $("importBtn").onclick = () => $("importFile").click();
};
$("importFile").onchange = async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (parsed.app !== "DuitKu" || !Array.isArray(parsed.transactions)) throw new Error("Format file bukan backup DuitKu.");
    const valid = parsed.transactions.every(t =>
      t && ["income", "expense", "transfer"].includes(t.type) &&
      Number.isFinite(Number(t.amount)) && Number(t.amount) > 0 &&
      (t.type === "transfer" ? typeof t.fromWalletId === "string" && typeof t.toWalletId === "string" && t.fromWalletId !== t.toWalletId : typeof t.category === "string")
    );
    if (!valid) throw new Error("Ada data transaksi yang tidak valid.");
    const restoredWallets = Array.isArray(parsed.wallets) && parsed.wallets.length
      ? parsed.wallets.filter(w => w && typeof w.id === "string" && typeof w.name === "string")
        .map(w => ({ id: w.id, name: w.name, type: w.type || "other", openingBalance: Math.max(0, Number(w.openingBalance) || 0) }))
      : DEFAULT_WALLETS.map(w => ({ ...w }));
    if (!restoredWallets.length) throw new Error("Data dompet pada backup tidak valid.");
    if (!confirm(`Pulihkan ${parsed.transactions.length} transaksi? Data yang sekarang akan diganti.`)) return;
    wallets = restoredWallets;
    const restoredIds = new Set(wallets.map(w => w.id));
    if (parsed.transactions.some(t => t.type === "transfer" && (!restoredIds.has(t.fromWalletId) || !restoredIds.has(t.toWalletId)))) {
      throw new Error("Transfer pada backup merujuk ke dompet yang tidak tersedia.");
    }
    transactions = parsed.transactions.map(t => t.type === "transfer" ? ({ ...t }) : ({
      ...t, walletId: restoredIds.has(t.walletId) ? t.walletId : wallets[0].id
    }));
    monthlyBudget = Number(parsed.monthlyBudget) > 0 ? Number(parsed.monthlyBudget) : 0;
    goals = Array.isArray(parsed.goals) ? parsed.goals : [];
    bills = Array.isArray(parsed.bills) ? parsed.bills : [];
    saveGoals(); saveBills();
    persistWallets();
    save();
    if (monthlyBudget) localStorage.setItem(BUDGET_KEY, String(monthlyBudget));
    else localStorage.removeItem(BUDGET_KEY);
    render();
    renderBudget(); renderGoals(); renderBills();
    $("infoDialog").close();
    alert("Backup DuitKu berhasil dipulihkan.");
  } catch (error) {
    alert(`Gagal memulihkan backup: ${error.message}`);
  } finally {
    event.target.value = "";
  }
};

$("reminderBtn").onclick = async () => {
  try {
    if (!window.Capacitor?.isNativePlatform?.()) {
      info("<h3>Pengingat harian</h3><p>Pengingat notifikasi akan tersedia setelah DuitKu dipasang sebagai aplikasi Android (APK).</p>");
      return;
    }
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const permission = await LocalNotifications.requestPermissions();
    if (permission.display !== "granted") {
      info("<h3>Izin notifikasi belum aktif</h3><p>Aktifkan izin notifikasi DuitKu melalui pengaturan Android.</p>");
      return;
    }
    await LocalNotifications.schedule({
      notifications: [{
        title: "Waktunya cek keuangan 💰",
        body: "Jangan lupa catat pemasukan dan pengeluaran hari ini.",
        id: 101,
        schedule: { on: { hour: 20, minute: 0 }, allowWhileIdle: true }
      }]
    });
    info("<h3>Pengingat diaktifkan</h3><p>DuitKu akan mengingatkanmu setiap hari pukul 20.00.</p>");
  } catch (error) {
    info(`<h3>Pengingat belum tersedia</h3><p>${escapeHtml(error.message || "Silakan coba lagi setelah APK terpasang.")}</p>`);
  }
};


// DuitKu v4-v7: transfer, target tabungan, tagihan rutin, dan tren laporan.
const GOALS_KEY = "duitku.goals.v1";
const BILLS_KEY = "duitku.bills.v1";
let goals = readArray(GOALS_KEY);
let bills = readArray(BILLS_KEY);
function readArray(key) { try { const x = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(x) ? x : []; } catch { return []; } }
function saveGoals() { localStorage.setItem(GOALS_KEY, JSON.stringify(goals)); }
function saveBills() { localStorage.setItem(BILLS_KEY, JSON.stringify(bills)); }
function populateTransferWallets() {
  const options = wallets.map(w => `<option value="${escapeHtml(w.id)}">${escapeHtml(w.name)}</option>`).join("");
  $("transferFrom").innerHTML = options; $("transferTo").innerHTML = options;
  if (wallets.length > 1) $("transferTo").value = wallets[1].id;
}
$("transferBtn").onclick = () => {
  if (wallets.length < 2) { info("<h3>Butuh dua dompet</h3><p>Tambahkan dompet kedua melalui menu Kelola di bagian Dompet saya sebelum melakukan transfer.</p>"); return; }
  populateTransferWallets(); $("transferForm").reset(); populateTransferWallets(); $("transferDialog").showModal();
};
$("closeTransfer").onclick = () => $("transferDialog").close();
$("transferForm").onsubmit = event => {
  event.preventDefault();
  const amount = Number($("transferAmount").value), from = $("transferFrom").value, to = $("transferTo").value;
  if (!Number.isFinite(amount) || amount <= 0 || !from || !to || from === to) { alert("Pilih dua dompet yang berbeda dan nominal yang valid."); return; }
  if (walletBalance(from) < amount) { alert("Saldo dompet asal tidak mencukupi."); return; }
  transactions.unshift({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), type: "transfer", amount, fromWalletId: from, toWalletId: to, note: $("transferNote").value.trim(), date: new Date().toISOString() });
  save(); render(); $("transferDialog").close();
};
function renderGoals() {
  const host = $("goalCards");
  host.innerHTML = goals.length ? goals.map(g => {
    const pct = Math.min(100, Math.round((Number(g.saved) || 0) / Math.max(1, Number(g.target)) * 100));
    return `<article class="goal-card"><div class="goal-top"><b>🎯 ${escapeHtml(g.name)}</b><button type="button" class="mini-delete" data-delete-goal="${escapeHtml(g.id)}" aria-label="Hapus target">×</button></div><div class="goal-amount">${rupiah(g.saved)} <span>/ ${rupiah(g.target)}</span></div><div class="goal-track"><div style="width:${pct}%"></div></div><div class="goal-foot"><span>${pct}% tercapai</span><button type="button" class="goal-add" data-add-goal="${escapeHtml(g.id)}">+ Tambah dana</button></div></article>`;
  }).join("") : '<div class="feature-empty">Belum ada target. Mulai sisihkan uang untuk tujuanmu.</div>';
}
$("addGoalBtn").onclick = () => { $("goalForm").reset(); $("goalDialog").showModal(); };
$("closeGoal").onclick = () => $("goalDialog").close();
$("goalForm").onsubmit = event => {
  event.preventDefault(); const name = $("goalName").value.trim(), target = Number($("goalTarget").value), saved = Number($("goalSaved").value || 0);
  if (!name || target <= 0 || saved < 0 || !Number.isFinite(target + saved)) return;
  goals.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), name, target, saved }); saveGoals(); renderGoals(); $("goalDialog").close();
};
$("goalCards").onclick = event => {
  const del = event.target.closest("[data-delete-goal]"), add = event.target.closest("[data-add-goal]");
  if (del) { goals = goals.filter(g => g.id !== del.dataset.deleteGoal); saveGoals(); renderGoals(); }
  if (add) { const goal = goals.find(g => g.id === add.dataset.addGoal); if (!goal) return; const value = Number(prompt(`Tambah dana untuk ${goal.name} (Rupiah):`, "50000")); if (Number.isFinite(value) && value > 0) { goal.saved = (Number(goal.saved) || 0) + value; saveGoals(); renderGoals(); } }
};
function nextDueDay(day) { const now = new Date(); let due = new Date(now.getFullYear(), now.getMonth(), Math.min(day, new Date(now.getFullYear(), now.getMonth()+1, 0).getDate())); if (due < new Date(now.getFullYear(), now.getMonth(), now.getDate())) due = new Date(now.getFullYear(), now.getMonth()+1, Math.min(day, new Date(now.getFullYear(), now.getMonth()+2, 0).getDate())); return due; }
function renderBills() {
  const host = $("billCards");
  host.innerHTML = bills.length ? bills.map(b => { const due = nextDueDay(Number(b.day)); const date = due.toLocaleDateString("id-ID", { day:"numeric", month:"short" }); return `<article class="bill-card"><div class="bill-icon">🧾</div><div class="bill-info"><b>${escapeHtml(b.name)}</b><small>Jatuh tempo ${date} · tanggal ${b.day} tiap bulan</small></div><strong>${rupiah(b.amount)}</strong><button type="button" class="mini-delete" data-delete-bill="${escapeHtml(b.id)}" aria-label="Hapus tagihan">×</button></article>`; }).join("") : '<div class="feature-empty">Belum ada tagihan. Tambahkan listrik, internet, atau cicilan.</div>';
}
$("addBillBtn").onclick = () => { $("billForm").reset(); $("billDialog").showModal(); };
$("closeBill").onclick = () => $("billDialog").close();
$("billForm").onsubmit = event => { event.preventDefault(); const name = $("billName").value.trim(), amount = Number($("billAmount").value), day = Number($("billDay").value); if (!name || amount <= 0 || day < 1 || day > 31) return; bills.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), name, amount, day }); saveBills(); renderBills(); $("billDialog").close(); };
$("billCards").onclick = event => { const button = event.target.closest("[data-delete-bill]"); if (!button) return; bills = bills.filter(b => b.id !== button.dataset.deleteBill); saveBills(); renderBills(); };


updateCategories();
render();
renderGoals();
renderBills();
