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
let state = { salary: 0, currency: 'MXN', expenses: [], currentFilter: 'all', selectedCategory: null };

function loadState() {
  const saved = localStorage.getItem('finanzapp_state');
  if (saved) { state = JSON.parse(saved); }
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
function getBalance() { return state.salary - getTotalExpenses(); }
function getCategoryTotal(catId) { return state.expenses.filter(e => e.category === catId).reduce((s, e) => s + e.amount, 0); }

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
  updateBalance();
  renderCategories();
  renderTransactions();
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
  const pct = state.salary > 0 ? Math.max(0, (balance / state.salary) * 100) : 0;
  $('balance-amount').textContent = formatMoney(Math.max(0, balance));
  $('balance-bar-fill').style.width = pct + '%';
  // Color the bar based on remaining
  const fill = $('balance-bar-fill');
  if (pct < 20) fill.style.background = 'linear-gradient(90deg, #ff6b6b, #e17055)';
  else if (pct < 50) fill.style.background = 'linear-gradient(90deg, #fdcb6e, #e17055)';
  else fill.style.background = 'var(--gradient)';
  $('spent-label').textContent = 'Gastado: ' + formatMoney(total);
  $('total-label').textContent = 'Sueldo: ' + formatMoney(state.salary);
  $('stat-income').textContent = formatMoney(state.salary);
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
    return `<div class="category-card" data-cat="${cat.id}" onclick="openExpenseWithCategory('${cat.id}')">
      <div class="category-icon" style="background:${cat.color}20;color:${cat.color}">
        <i class="fas ${cat.icon}"></i>
      </div>
      <span class="category-name">${cat.name}</span>
      <span class="category-amount">${formatMoney(total)}</span>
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
    return `<div class="transaction-item" data-id="${exp.id}">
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
  $('expense-amount').value = '';
  $('expense-description').value = '';
  state.selectedCategory = null;
  updateCategorySelector();
  validateExpenseForm();
  setTimeout(() => $('expense-amount').focus(), 300);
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
  const expense = {
    id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
    amount, description: desc, category: state.selectedCategory, timestamp: Date.now()
  };
  state.expenses.push(expense);
  saveState();
  closeExpenseModal();
  updateBalance();
  renderCategories();
  renderTransactions();
  showToast('Gasto registrado correctamente');
}

function deleteExpense(id) {
  showConfirm('¿Eliminar gasto?', 'Este movimiento será eliminado permanentemente.', () => {
    state.expenses = state.expenses.filter(e => e.id !== id);
    saveState();
    updateBalance();
    renderCategories();
    renderTransactions();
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
          <span class="breakdown-amount">${formatMoney(c.total)}</span>
        </div>
        <div class="breakdown-bar">
          <div class="breakdown-bar-fill" style="width:${pct}%;background:${c.color}"></div>
        </div>
      </div>
    </div>`;
  }).join('');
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
    return `<div class="transaction-item" data-id="${exp.id}">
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
      saveState(); closeSettings(); updateBalance(); renderCategories();
      showToast('Sueldo actualizado');
    }
  });
  $('clear-expenses-btn').addEventListener('click', () => {
    showConfirm('¿Borrar todos los gastos?', 'Se eliminarán todos tus movimientos registrados.', () => {
      state.expenses = []; saveState(); closeSettings(); updateBalance(); renderCategories(); renderTransactions();
      showToast('Gastos eliminados');
    });
  });
  $('reset-all-btn').addEventListener('click', () => {
    showConfirm('¿Reiniciar todo?', 'Se borrará toda tu información, incluyendo sueldo y gastos.', () => {
      localStorage.removeItem('finanzapp_state');
      state = { salary: 0, currency: 'MXN', expenses: [], currentFilter: 'all', selectedCategory: null };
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
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => { initSetup(); initEvents(); initSplash(); });
