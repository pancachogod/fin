// ===== DATA & CONSTANTS =====
const CATEGORIES = [
  { id: 'food', name: 'Comida', icon: 'fa-burger', emoji: '🍔', color: '#ff6b6b' },
  { id: 'clothing', name: 'Ropa', icon: 'fa-shirt', emoji: '👕', color: '#a29bfe' },
  { id: 'transport', name: 'Transporte', icon: 'fa-car', emoji: '🚗', color: '#fdcb6e' },
  { id: 'entertainment', name: 'Ocio', icon: 'fa-gamepad', emoji: '🎮', color: '#fd79a8' },
  { id: 'health', name: 'Salud', icon: 'fa-heart-pulse', emoji: '💊', color: '#00b894' },
  { id: 'home', name: 'Hogar', icon: 'fa-house', emoji: '🏠', color: '#00cec9' },
  { id: 'education', name: 'Educación', icon: 'fa-book', emoji: '📚', color: '#74b9ff' },
  { id: 'other', name: 'Otros', icon: 'fa-box', emoji: '📦', color: '#636e72' }
];

const CURRENCY_SYMBOLS = { MXN: '$', USD: '$', EUR: '€', COP: '$', ARS: '$', CLP: '$', PEN: 'S/' };

// ===== STATE =====
const DEFAULT_STATE = {
  salary: 0,
  currency: 'MXN',
  expenses: [],
  currentFilter: 'all',
  currentDateFilter: 'all',
  selectedCategory: null,
  editingExpenseId: null,
  theme: 'dark',
  budgets: {},
  goals: [],
  recurringExpenses: [],
  extraIncome: 0,
  lastRecurringRun: ''
};
let state = { ...DEFAULT_STATE };

function loadState() {
  const saved = localStorage.getItem('finanzapp_state');
  if (saved) { state = { ...DEFAULT_STATE, ...JSON.parse(saved) }; }
  state.budgets = state.budgets || {};
  state.goals = state.goals || [];
  state.recurringExpenses = state.recurringExpenses || [];
  state.expenses = state.expenses || [];
  applyTheme();
  processRecurringExpenses();
}
function saveState() { localStorage.setItem('finanzapp_state', JSON.stringify(state)); }
function getCurrencySymbol() { return CURRENCY_SYMBOLS[state.currency] || '$'; }
function formatMoney(amount) {
  const sym = getCurrencySymbol();
  return sym + Number(amount).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function parseMoneyInput(value) {
  const normalized = String(value).replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '');
  return parseFloat(normalized) || 0;
}
function formatMoneyInput(value) {
  if (typeof value === 'number') return value.toLocaleString('es-CO', { maximumFractionDigits: 2 });
  const raw = String(value).replace(/[^\d,]/g, '');
  if (!raw) return '';
  const hasDecimal = raw.includes(',');
  const [integerPart, ...decimalParts] = raw.split(',');
  const integer = integerPart.replace(/^0+(?=\d)/, '') || '0';
  const decimals = decimalParts.join('').slice(0, 2);
  const formattedInteger = Number(integer).toLocaleString('es-CO', { maximumFractionDigits: 0 });
  return hasDecimal ? formattedInteger + ',' + decimals : formattedInteger;
}
function formatMoneyField(input) { input.value = formatMoneyInput(input.value); }
function getTotalExpenses() { return state.expenses.reduce((sum, e) => sum + e.amount, 0); }
function getIncome() { return state.salary + (state.extraIncome || 0); }
function getBalance() { return getIncome() - getTotalExpenses(); }
function getCategoryTotal(catId) { return state.expenses.filter(e => e.category === catId).reduce((s, e) => s + e.amount, 0); }
function getMonthKey(date = new Date()) { return date.toISOString().slice(0, 7); }
function isSameMonth(timestamp) { return getMonthKey(new Date(timestamp)) === getMonthKey(); }
function getMonthExpenses() { return state.expenses.filter(e => isSameMonth(e.timestamp)); }
function getWeekExpenses() {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  return state.expenses.filter(e => e.timestamp >= start.getTime());
}
function applyTheme() { document.body.classList.toggle('light-theme', state.theme === 'light'); }

function makeExpense(amount, description, category, timestamp = Date.now(), recurringId = null) {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
    amount,
    description,
    category,
    timestamp,
    recurringId
  };
}

function processRecurringExpenses() {
  const month = getMonthKey();
  if (state.lastRecurringRun === month) return;
  state.recurringExpenses.forEach(item => {
    const exists = state.expenses.some(e => e.recurringId === item.id && getMonthKey(new Date(e.timestamp)) === month);
    if (!exists) state.expenses.push(makeExpense(item.amount, item.description || 'Gasto recurrente', item.category, Date.now(), item.id));
  });
  state.lastRecurringRun = month;
  saveState();
}

function refreshAll() {
  updateBalance();
  renderCategories();
  renderTransactions();
  renderBudgetAlerts();
  renderGoals();
  renderRecurring();
  renderDashboardSummary();
}

function renderBudgetAlerts() {
  const wrap = $('budget-alerts');
  if (!wrap) return;
  const alerts = CATEGORIES.map(cat => {
    const budget = state.budgets[cat.id] || 0;
    const spent = getCategoryTotal(cat.id);
    const pct = budget > 0 ? (spent / budget) * 100 : 0;
    if (pct < 80) return '';
    const type = pct >= 100 ? 'danger' : 'warning';
    return `<div class="budget-alert ${type}"><i class="fas fa-triangle-exclamation"></i><span>${cat.name}: ${Math.round(pct)}% del presupuesto usado</span></div>`;
  }).filter(Boolean);
  wrap.innerHTML = alerts.join('');
}

function renderDashboardSummary() {
  if (!$('weekly-total')) return;
  const week = getWeekExpenses().reduce((sum, e) => sum + e.amount, 0);
  const month = getMonthExpenses().reduce((sum, e) => sum + e.amount, 0);
  $('weekly-total').textContent = formatMoney(week);
  $('monthly-total').textContent = formatMoney(month);
  $('extra-income-total').textContent = formatMoney(state.extraIncome || 0);
}

function renderBudgetManager() {
  const wrap = $('budget-manager');
  if (!wrap) return;
  wrap.innerHTML = CATEGORIES.map(cat => `<div class="budget-row">
    <span><i class="fas ${cat.icon}" style="color:${cat.color}"></i>${cat.name}</span>
    <div class="input-wrapper compact"><span class="input-prefix">${getCurrencySymbol()}</span><input class="budget-input" data-cat="${cat.id}" value="${formatMoneyInput(state.budgets[cat.id] || '')}" inputmode="decimal"></div>
  </div>`).join('');
  document.querySelectorAll('.budget-input').forEach(input => input.addEventListener('input', () => formatMoneyField(input)));
}

function saveBudgets() {
  document.querySelectorAll('.budget-input').forEach(input => {
    const val = parseMoneyInput(input.value);
    if (val > 0) state.budgets[input.dataset.cat] = val;
    else delete state.budgets[input.dataset.cat];
  });
  saveState();
  refreshAll();
  showToast('Presupuestos guardados');
}

function renderGoals() {
  const list = $('goals-list');
  if (!list) return;
  if (state.goals.length === 0) {
    list.innerHTML = '<div class="mini-empty">Sin metas de ahorro</div>';
    return;
  }
  list.innerHTML = state.goals.map(goal => {
    const pct = goal.target > 0 ? Math.min(100, (goal.saved / goal.target) * 100) : 0;
    return `<div class="goal-item">
      <div class="breakdown-top"><span class="breakdown-name">${goal.name}</span><span class="breakdown-amount">${formatMoney(goal.saved)} / ${formatMoney(goal.target)}</span></div>
      <div class="breakdown-bar"><div class="breakdown-bar-fill" style="width:${pct}%;background:var(--success)"></div></div>
      <div class="row-actions"><button class="link-btn" onclick="addGoalMoney('${goal.id}')">Abonar</button><button class="link-btn danger" onclick="deleteGoal('${goal.id}')">Eliminar</button></div>
    </div>`;
  }).join('');
}

function addGoal() {
  const name = $('goal-name').value.trim();
  const target = parseMoneyInput($('goal-target').value);
  if (!name || target <= 0) return showToast('Completa la meta');
  state.goals.push({ id: Date.now().toString(36), name, target, saved: 0 });
  $('goal-name').value = '';
  $('goal-target').value = '';
  saveState();
  renderGoals();
  showToast('Meta creada');
}

function addGoalMoney(id) {
  const amount = parseMoneyInput(prompt('¿Cuánto quieres abonar?') || '0');
  const goal = state.goals.find(g => g.id === id);
  if (!goal || amount <= 0) return;
  goal.saved = Math.min(goal.target, goal.saved + amount);
  saveState();
  renderGoals();
}

function deleteGoal(id) {
  state.goals = state.goals.filter(g => g.id !== id);
  saveState();
  renderGoals();
}

function renderRecurring() {
  const list = $('recurring-list');
  if (!list) return;
  if (state.recurringExpenses.length === 0) {
    list.innerHTML = '<div class="mini-empty">Sin gastos recurrentes</div>';
    return;
  }
  list.innerHTML = state.recurringExpenses.map(item => {
    const cat = CATEGORIES.find(c => c.id === item.category) || CATEGORIES[7];
    return `<div class="simple-item"><span>${cat.emoji} ${item.description || cat.name}</span><strong>${formatMoney(item.amount)}</strong><button class="link-btn danger" onclick="deleteRecurring('${item.id}')">Eliminar</button></div>`;
  }).join('');
}

function addRecurring() {
  const amount = parseMoneyInput($('recurring-amount').value);
  const description = $('recurring-description').value.trim();
  const category = $('recurring-category').value;
  if (amount <= 0 || !category) return showToast('Completa el recurrente');
  const item = { id: Date.now().toString(36), amount, description, category };
  state.recurringExpenses.push(item);
  state.expenses.push(makeExpense(amount, description || 'Gasto recurrente', category, Date.now(), item.id));
  $('recurring-amount').value = '';
  $('recurring-description').value = '';
  saveState();
  refreshAll();
  renderRecurring();
  showToast('Gasto recurrente creado');
}

function deleteRecurring(id) {
  state.recurringExpenses = state.recurringExpenses.filter(item => item.id !== id);
  saveState();
  renderRecurring();
}

function exportCsv() {
  const rows = [['Fecha', 'Categoria', 'Descripcion', 'Monto']];
  state.expenses.forEach(exp => {
    const cat = CATEGORIES.find(c => c.id === exp.category) || CATEGORIES[7];
    rows.push([new Date(exp.timestamp).toLocaleString('es-ES'), cat.name, exp.description || cat.name, exp.amount]);
  });
  const csv = rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'finanzapp-gastos.csv';
  a.click();
  URL.revokeObjectURL(url);
}

// ===== DOM REFS =====
const $ = id => document.getElementById(id);

// ===== SPLASH =====
function initSplash() {
  setTimeout(() => {
    $('splash-screen').classList.add('fade-out');
    $('app').classList.remove('hidden');
    setTimeout(() => { $('splash-screen').style.display = 'none'; }, 500);
    loadState();
    if (state.salary > 0) { showDashboard(); } else { showSetup(); }
  }, 2200);
}

// ===== SETUP =====
function showSetup() {
  $('setup-screen').classList.remove('hidden');
  $('dashboard-screen').classList.add('hidden');
  $('stats-screen').classList.add('hidden');
  $('history-screen').classList.add('hidden');
}

function initSetup() {
  const input = $('salary-input');
  const btn = $('start-btn');
  const currSelect = $('currency-select');
  input.addEventListener('input', () => { formatMoneyField(input); btn.disabled = parseMoneyInput(input.value) <= 0; });
  btn.addEventListener('click', () => {
    const val = parseMoneyInput(input.value);
    if (val > 0) {
      state.salary = val;
      state.currency = currSelect.value;
      saveState();
      updateCurrencyLabels();
      showDashboard();
    }
  });
}

// ===== DASHBOARD =====
function showDashboard() {
  $('setup-screen').classList.add('hidden');
  $('dashboard-screen').classList.remove('hidden');
  $('stats-screen').classList.add('hidden');
  $('history-screen').classList.add('hidden');
  setActiveNav('home');
  updateGreeting();
  updateCurrencyLabels();
  renderBudgetManager();
  $('extra-income-input').value = state.extraIncome ? formatMoneyInput(state.extraIncome) : '';
  updateBalance();
  renderCategories();
  renderTransactions();
  renderBudgetAlerts();
  renderDashboardSummary();
  renderGoals();
  renderRecurring();
}

function updateGreeting() {
  const h = new Date().getHours();
  let g = 'Buenos días ☀️';
  if (h >= 12 && h < 19) g = 'Buenas tardes 🌤️';
  else if (h >= 19 || h < 6) g = 'Buenas noches 🌙';
  $('greeting-text').textContent = g;
  const opts = { weekday: 'long', day: 'numeric', month: 'long' };
  const d = new Date().toLocaleDateString('es-ES', opts);
  $('greeting-date').textContent = d.charAt(0).toUpperCase() + d.slice(1);
}

function updateBalance() {
  const total = getTotalExpenses();
  const balance = getBalance();
  const income = getIncome();
  const pct = income > 0 ? Math.max(0, (balance / income) * 100) : 0;
  $('balance-amount').textContent = formatMoney(Math.max(0, balance));
  $('balance-bar-fill').style.width = pct + '%';
  // Color the bar based on remaining
  const fill = $('balance-bar-fill');
  if (pct < 20) fill.style.background = 'linear-gradient(90deg, #ff6b6b, #e17055)';
  else if (pct < 50) fill.style.background = 'linear-gradient(90deg, #fdcb6e, #e17055)';
  else fill.style.background = 'var(--gradient)';
  $('spent-label').textContent = 'Gastado: ' + formatMoney(total);
  $('total-label').textContent = 'Ingresos: ' + formatMoney(income);
  $('stat-income').textContent = formatMoney(income);
  $('stat-expense').textContent = formatMoney(total);
  // Animate balance amount
  $('balance-amount').style.animation = 'none';
  void $('balance-amount').offsetWidth;
  $('balance-amount').style.animation = 'fadeUp .4s ease';
}

function renderCategories() {
  const grid = $('categories-grid');
  grid.innerHTML = CATEGORIES.map(cat => {
    const total = getCategoryTotal(cat.id);
    const budget = state.budgets[cat.id] || 0;
    const pct = budget > 0 ? Math.min(100, (total / budget) * 100) : 0;
    return `<div class="category-card" data-cat="${cat.id}" onclick="openExpenseWithCategory('${cat.id}')">
      <div class="category-icon" style="background:${cat.color}20;color:${cat.color}">
        <i class="fas ${cat.icon}"></i>
      </div>
      <span class="category-name">${cat.name}</span>
      <span class="category-amount">${formatMoney(total)}</span>
      ${budget > 0 ? `<span class="category-budget">${Math.round(pct)}% de ${formatMoney(budget)}</span>` : ''}
    </div>`;
  }).join('');
}

function renderTransactions(limit = 5) {
  const list = $('transactions-list');
  const empty = $('empty-transactions');
  if (state.expenses.length === 0) {
    list.innerHTML = '';
    list.appendChild(empty);
    empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';
  const sorted = [...state.expenses].sort((a, b) => b.timestamp - a.timestamp);
  const items = sorted.slice(0, limit);
  list.innerHTML = items.map(exp => {
    const cat = CATEGORIES.find(c => c.id === exp.category) || CATEGORIES[7];
    const date = new Date(exp.timestamp);
    const dateStr = date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    const timeStr = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    return `<div class="transaction-item" data-id="${exp.id}" onclick="openEditExpense('${exp.id}')">
      <div class="transaction-icon" style="background:${cat.color}20;color:${cat.color}">
        <i class="fas ${cat.icon}"></i>
      </div>
      <div class="transaction-info">
        <div class="transaction-name">${exp.description || cat.name}</div>
        <div class="transaction-category">${cat.name}</div>
      </div>
      <div class="transaction-right">
        <div class="transaction-amount">-${formatMoney(exp.amount)}</div>
        <div class="transaction-date">${dateStr} · ${timeStr}</div>
      </div>
      <button class="transaction-delete" onclick="event.stopPropagation();deleteExpense('${exp.id}')" aria-label="Eliminar">
        <i class="fas fa-trash"></i>
      </button>
    </div>`;
  }).join('');
}

// ===== EXPENSE MODAL =====
function openExpenseModal() {
  $('expense-modal').classList.remove('hidden');
  $('expense-modal-title').textContent = 'Nuevo Gasto';
  $('save-expense-text').textContent = 'Guardar Gasto';
  $('expense-amount').value = '';
  $('expense-description').value = '';
  state.selectedCategory = null;
  state.editingExpenseId = null;
  updateCategorySelector();
  validateExpenseForm();
  setTimeout(() => $('expense-amount').focus(), 300);
}

function openEditExpense(id) {
  const expense = state.expenses.find(e => e.id === id);
  if (!expense) return;
  $('expense-modal').classList.remove('hidden');
  $('expense-modal-title').textContent = 'Editar Gasto';
  $('save-expense-text').textContent = 'Actualizar Gasto';
  $('expense-amount').value = formatMoneyInput(expense.amount);
  $('expense-description').value = expense.description || '';
  state.selectedCategory = expense.category;
  state.editingExpenseId = id;
  updateCategorySelector();
  validateExpenseForm();
}

function openExpenseWithCategory(catId) {
  openExpenseModal();
  state.selectedCategory = catId;
  updateCategorySelector();
  validateExpenseForm();
}

function closeExpenseModal() { $('expense-modal').classList.add('hidden'); }

function updateCategorySelector() {
  const sel = $('category-selector');
  sel.innerHTML = CATEGORIES.map(cat => {
    const isSelected = state.selectedCategory === cat.id;
    return `<div class="cat-option ${isSelected ? 'selected' : ''}" onclick="selectCategory('${cat.id}')">
      <div class="cat-option-icon" style="background:${cat.color}20;color:${cat.color}">
        <i class="fas ${cat.icon}"></i>
      </div>
      <span class="cat-option-name">${cat.name}</span>
    </div>`;
  }).join('');
}

function selectCategory(catId) {
  state.selectedCategory = catId;
  updateCategorySelector();
  validateExpenseForm();
}

function validateExpenseForm() {
  const amount = parseMoneyInput($('expense-amount').value);
  const valid = amount > 0 && state.selectedCategory;
  $('save-expense-btn').disabled = !valid;
}

function saveExpense() {
  const amount = parseMoneyInput($('expense-amount').value);
  const desc = $('expense-description').value.trim();
  if (!amount || amount <= 0 || !state.selectedCategory) return;
  if (state.editingExpenseId) {
    const expense = state.expenses.find(e => e.id === state.editingExpenseId);
    if (expense) { expense.amount = amount; expense.description = desc; expense.category = state.selectedCategory; }
  } else {
    state.expenses.push(makeExpense(amount, desc, state.selectedCategory));
  }
  saveState();
  closeExpenseModal();
  refreshAll();
  renderHistory();
  showToast(state.editingExpenseId ? 'Gasto actualizado' : 'Gasto registrado correctamente');
}

function deleteExpense(id) {
  showConfirm('¿Eliminar gasto?', 'Este movimiento será eliminado permanentemente.', () => {
    state.expenses = state.expenses.filter(e => e.id !== id);
    saveState();
    refreshAll();
    renderHistory();
    showToast('Gasto eliminado');
  });
}

// ===== STATS =====
function showStats() {
  $('dashboard-screen').classList.add('hidden');
  $('stats-screen').classList.remove('hidden');
  $('history-screen').classList.add('hidden');
  drawDonut();
  renderStatsLegend();
  renderBreakdown();
  renderStatsSummary();
  renderMonthlyChart();
}

function drawDonut() {
  const canvas = $('donut-chart');
  const ctx = canvas.getContext('2d');
  const wrapper = canvas.parentElement;
  const size = Math.round(wrapper.getBoundingClientRect().width || 220);
  const dpr = window.devicePixelRatio || 1;
  canvas.width = size * dpr; canvas.height = size * dpr;
  canvas.style.width = size + 'px'; canvas.style.height = size + 'px';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.scale(dpr, dpr);
  const cx = size / 2, cy = size / 2, r = size * 0.38, lineW = Math.max(20, size * 0.1);
  ctx.clearRect(0, 0, size, size);
  const total = getTotalExpenses();
  $('donut-total').textContent = formatMoney(total);
  if (total === 0) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = lineW;
    ctx.stroke(); return;
  }
  let startAngle = -Math.PI / 2;
  const cats = CATEGORIES.filter(c => getCategoryTotal(c.id) > 0);
  cats.forEach(cat => {
    const val = getCategoryTotal(cat.id);
    const sweep = (val / total) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, startAngle, startAngle + sweep);
    ctx.strokeStyle = cat.color; ctx.lineWidth = lineW; ctx.lineCap = 'round';
    ctx.stroke();
    startAngle += sweep + 0.04;
  });
}

function renderStatsLegend() {
  const leg = $('stats-legend');
  const cats = CATEGORIES.filter(c => getCategoryTotal(c.id) > 0);
  leg.innerHTML = cats.map(c => `<div class="legend-item">
    <div class="legend-dot" style="background:${c.color}"></div><span>${c.name}</span><strong>${formatMoney(getCategoryTotal(c.id))}</strong>
  </div>`).join('');
}

function renderBreakdown() {
  const bd = $('stats-breakdown');
  const total = getTotalExpenses();
  const cats = CATEGORIES.map(c => ({ ...c, total: getCategoryTotal(c.id) }))
    .filter(c => c.total > 0).sort((a, b) => b.total - a.total);
  bd.innerHTML = cats.map(c => {
    const pct = total > 0 ? (c.total / total) * 100 : 0;
    return `<div class="breakdown-item">
      <div class="breakdown-icon" style="background:${c.color}20;color:${c.color}">
        <i class="fas ${c.icon}"></i>
      </div>
      <div class="breakdown-info">
        <div class="breakdown-top">
          <span class="breakdown-name">${c.name}</span>
          <span class="breakdown-amount">${Math.round(pct)}% · ${formatMoney(c.total)}</span>
        </div>
        <div class="breakdown-bar">
          <div class="breakdown-bar-fill" style="width:${pct}%;background:${c.color}"></div>
        </div>
      </div>
    </div>`;
  }).join('');
}

function renderStatsSummary() {
  if (!$('stats-week')) return;
  const monthExpenses = getMonthExpenses();
  const week = getWeekExpenses().reduce((sum, e) => sum + e.amount, 0);
  const month = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const top = CATEGORIES.map(c => ({ ...c, total: getCategoryTotal(c.id) })).sort((a, b) => b.total - a.total)[0];
  $('stats-week').textContent = formatMoney(week);
  $('stats-month').textContent = formatMoney(month);
  $('stats-top-category').textContent = top && top.total > 0 ? `${top.name} (${formatMoney(top.total)})` : 'Sin datos';
}

function renderMonthlyChart() {
  const wrap = $('monthly-chart');
  if (!wrap) return;
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = getMonthKey(date);
    const total = state.expenses.filter(e => getMonthKey(new Date(e.timestamp)) === key).reduce((sum, e) => sum + e.amount, 0);
    months.push({ label: date.toLocaleDateString('es-ES', { month: 'short' }), total });
  }
  const max = Math.max(...months.map(m => m.total), 1);
  wrap.innerHTML = months.map(m => `<div class="month-bar-item"><div class="month-bar" style="height:${Math.max(8, (m.total / max) * 90)}px"></div><span>${m.label}</span><small>${formatMoney(m.total)}</small></div>`).join('');
}

// ===== HISTORY =====
function showHistory() {
  $('dashboard-screen').classList.add('hidden');
  $('stats-screen').classList.add('hidden');
  $('history-screen').classList.remove('hidden');
  state.currentFilter = 'all';
  updateFilterChips();
  renderHistory();
}

function renderHistory() {
  const list = $('history-list');
  let exps = [...state.expenses].sort((a, b) => b.timestamp - a.timestamp);
  if (state.currentFilter !== 'all') exps = exps.filter(e => e.category === state.currentFilter);
  if (state.currentDateFilter !== 'all') {
    const now = new Date();
    const today = new Date(now); today.setHours(0, 0, 0, 0);
    if (state.currentDateFilter === 'today') exps = exps.filter(e => e.timestamp >= today.getTime());
    if (state.currentDateFilter === 'week') exps = exps.filter(e => getWeekExpenses().some(w => w.id === e.id));
    if (state.currentDateFilter === 'month') exps = exps.filter(e => isSameMonth(e.timestamp));
  }
  if (exps.length === 0) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon"><i class="fas fa-inbox"></i></div>
      <p>Sin movimientos</p><span>No hay gastos en esta categoría</span></div>`;
    return;
  }
  list.innerHTML = exps.map(exp => {
    const cat = CATEGORIES.find(c => c.id === exp.category) || CATEGORIES[7];
    const date = new Date(exp.timestamp);
    const dateStr = date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
    const timeStr = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    return `<div class="transaction-item" data-id="${exp.id}" onclick="openEditExpense('${exp.id}')">
      <div class="transaction-icon" style="background:${cat.color}20;color:${cat.color}">
        <i class="fas ${cat.icon}"></i>
      </div>
      <div class="transaction-info">
        <div class="transaction-name">${exp.description || cat.name}</div>
        <div class="transaction-category">${cat.name}</div>
      </div>
      <div class="transaction-right">
        <div class="transaction-amount">-${formatMoney(exp.amount)}</div>
        <div class="transaction-date">${dateStr} · ${timeStr}</div>
      </div>
      <button class="transaction-delete" onclick="event.stopPropagation();deleteExpense('${exp.id}')" aria-label="Eliminar" style="opacity:1">
        <i class="fas fa-trash"></i>
      </button>
    </div>`;
  }).join('');
}

function updateFilterChips() {
  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.classList.toggle('active', chip.dataset.filter === state.currentFilter);
  });
  document.querySelectorAll('.date-chip').forEach(chip => {
    if (chip.dataset.date) chip.classList.toggle('active', chip.dataset.date === state.currentDateFilter);
  });
}

function addQuickAmount(amount) {
  const input = $('expense-amount');
  const current = parseMoneyInput(input.value);
  input.value = formatMoneyInput(current + amount);
  validateExpenseForm();
}

function updateCurrencyLabels() {
  document.querySelectorAll('.amount-currency, .input-prefix').forEach(el => { el.textContent = getCurrencySymbol(); });
}

function initDynamicSelects() {
  const recurring = $('recurring-category');
  if (recurring) recurring.innerHTML = CATEGORIES.map(cat => `<option value="${cat.id}">${cat.emoji} ${cat.name}</option>`).join('');
}

// ===== SETTINGS =====
function openSettings() { $('settings-modal').classList.remove('hidden'); }
function closeSettings() { $('settings-modal').classList.add('hidden'); $('edit-salary-form').style.display = 'none'; }

// ===== CONFIRM DIALOG =====
let confirmCallback = null;
function showConfirm(title, msg, cb) {
  $('confirm-title').textContent = title;
  $('confirm-message').textContent = msg;
  confirmCallback = cb;
  $('confirm-dialog').classList.remove('hidden');
}
function closeConfirm() { $('confirm-dialog').classList.add('hidden'); confirmCallback = null; }

// ===== TOAST =====
function showToast(msg) {
  const t = $('toast');
  $('toast-message').textContent = msg;
  t.classList.remove('hidden', 'fade-out');
  setTimeout(() => { t.classList.add('fade-out'); setTimeout(() => t.classList.add('hidden'), 300); }, 2500);
}

// ===== NAV =====
function setActiveNav(tab) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.tab === tab));
}

// ===== EVENT LISTENERS =====
function initEvents() {
  // FAB
  $('fab-btn').addEventListener('click', openExpenseModal);
  // Modal close
  $('close-modal-btn').addEventListener('click', closeExpenseModal);
  $('modal-overlay').addEventListener('click', closeExpenseModal);
  // Expense form
  $('expense-amount').addEventListener('input', () => { formatMoneyField($('expense-amount')); validateExpenseForm(); });
  $('save-expense-btn').addEventListener('click', saveExpense);
  document.querySelectorAll('.quick-amount').forEach(btn => btn.addEventListener('click', () => addQuickAmount(Number(btn.dataset.amount))));
  // Nav
  $('nav-home').addEventListener('click', () => { showDashboard(); });
  $('nav-stats').addEventListener('click', () => { showStats(); setActiveNav('stats'); });
  $('nav-history').addEventListener('click', () => { showHistory(); setActiveNav('history'); });
  window.addEventListener('resize', () => {
    if (!$('stats-screen').classList.contains('hidden')) drawDonut();
  });
  $('see-all-btn').addEventListener('click', () => { showHistory(); setActiveNav('history'); });
  // Stats back
  $('stats-back-btn').addEventListener('click', showDashboard);
  $('history-back-btn').addEventListener('click', showDashboard);
  // Settings
  $('settings-btn').addEventListener('click', openSettings);
  $('close-settings-btn').addEventListener('click', closeSettings);
  $('settings-overlay').addEventListener('click', closeSettings);
  $('new-salary-input').addEventListener('input', () => { formatMoneyField($('new-salary-input')); });
  $('edit-salary-btn').addEventListener('click', () => {
    const form = $('edit-salary-form');
    form.style.display = form.style.display === 'none' ? 'flex' : 'none';
    $('new-salary-input').value = formatMoneyInput(state.salary);
  });
  $('save-salary-btn').addEventListener('click', () => {
    const val = parseMoneyInput($('new-salary-input').value);
    if (val > 0) {
      state.salary = val;
      saveState(); closeSettings(); refreshAll();
      showToast('Sueldo actualizado');
    }
  });
  $('theme-toggle-btn').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveState(); applyTheme(); showToast('Tema actualizado');
  });
  $('extra-income-input').addEventListener('input', () => formatMoneyField($('extra-income-input')));
  $('save-extra-income-btn').addEventListener('click', () => {
    state.extraIncome = parseMoneyInput($('extra-income-input').value);
    saveState(); refreshAll(); showToast('Ingreso extra guardado');
  });
  $('save-budgets-btn').addEventListener('click', saveBudgets);
  $('goal-target').addEventListener('input', () => formatMoneyField($('goal-target')));
  $('add-goal-btn').addEventListener('click', addGoal);
  $('recurring-amount').addEventListener('input', () => formatMoneyField($('recurring-amount')));
  $('add-recurring-btn').addEventListener('click', addRecurring);
  $('export-csv-btn').addEventListener('click', exportCsv);
  $('clear-expenses-btn').addEventListener('click', () => {
    showConfirm('¿Borrar todos los gastos?', 'Se eliminarán todos tus movimientos registrados.', () => {
      state.expenses = []; saveState(); closeSettings(); refreshAll(); renderHistory();
      showToast('Gastos eliminados');
    });
  });
  $('reset-all-btn').addEventListener('click', () => {
    showConfirm('¿Reiniciar todo?', 'Se borrará toda tu información, incluyendo sueldo y gastos.', () => {
      localStorage.removeItem('finanzapp_state');
      state = { ...DEFAULT_STATE };
      applyTheme();
      closeSettings(); showSetup();
      showToast('App reiniciada');
    });
  });
  // Confirm dialog
  $('confirm-cancel').addEventListener('click', closeConfirm);
  $('confirm-overlay').addEventListener('click', closeConfirm);
  $('confirm-accept').addEventListener('click', () => { if (confirmCallback) confirmCallback(); closeConfirm(); });
  // Filter chips
  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => { state.currentFilter = chip.dataset.filter; updateFilterChips(); renderHistory(); });
  });
  document.querySelectorAll('.date-chip').forEach(chip => {
    if (chip.dataset.date) chip.addEventListener('click', () => { state.currentDateFilter = chip.dataset.date; updateFilterChips(); renderHistory(); });
  });
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => { initDynamicSelects(); initSetup(); initEvents(); initSplash(); });
