/* ============================================================
   BookHive — App Shell, Routing, Modals, Toasts
   ============================================================ */

const SIDEBAR_MENU = [
  { key: 'dashboard',   label: 'Dashboard',          icon: '📊', section: 'Main' },
  { key: 'branches',    label: 'Branch Management',  icon: '🏬', section: 'Management' },
  { key: 'staff',       label: 'Staff Management',   icon: '👥', section: 'Management' },
  { key: 'permissions', label: 'Permissions',        icon: '🔑', section: 'Management' },
  { key: 'books',       label: 'Books',              icon: '📚', section: 'Library' },
  { key: 'authors',     label: 'Authors',            icon: '✍️', section: 'Library' },
  { key: 'translators', label: 'Translators',        icon: '🌐', section: 'Library' },
  { key: 'categories',  label: 'Categories',         icon: '🏷️', section: 'Library' },
  { key: 'members',     label: 'Members',            icon: '🧑‍🤝‍🧑', section: 'Library' },
  { key: 'bookings',    label: 'Bookings',           icon: '📅', section: 'Library' },
  { key: 'sales',       label: 'Shopping / Sales',   icon: '🛒', section: 'Commerce' },
  { key: 'stock',       label: 'Stock Management',   icon: '📦', section: 'Commerce' },
  { key: 'events',      label: 'Event Management',   icon: '🎪', section: 'Commerce' },
  { key: 'reports',     label: 'Reports',            icon: '📈', section: 'System' },
  { key: 'settings',    label: 'Settings',           icon: '⚙️', section: 'System' },
  { key: 'logs',        label: 'Activity Logs',      icon: '📝', section: 'System' }
];

const PAGE_RENDERERS = {
  dashboard:   () => renderDashboard(),
  branches:    () => renderBranchesPage(),
  staff:       () => renderStaffPage(),
  permissions: () => renderPermissionsPage(),
  books:       () => renderBooksPage(),
  authors:     () => renderAuthorsPage(),
  translators: () => renderTranslatorsPage(),
  categories:  () => renderCategoriesPage(),
  members:     () => renderMembersPage(),
  bookings:    () => renderBookingsPage(),
  sales:       () => renderSalesPage(),
  stock:       () => renderStockPage(),
  events:      () => renderEventsPage(),
  reports:     () => renderReportsPage(),
  settings:    () => renderSettingsPage(),
  logs:        () => renderLogsPage()
};

let currentPage = 'dashboard';

/* ====================== INIT ====================== */
document.addEventListener('DOMContentLoaded', () => {
  applyStoredTheme();
  document.getElementById('footerYear').textContent = new Date().getFullYear();
  bindLoginScreen();

  document.getElementById('themeToggle').addEventListener('click', toggleTheme);
  document.getElementById('logoutBtn').addEventListener('click', () => {
    confirmModal({
      title: 'Logout',
      message: 'Are you sure you want to log out?',
      okText: 'Logout',
      onOk: () => {
        logout();
        location.reload();
      }
    });
  });
  document.getElementById('sidebarToggle').addEventListener('click', () => {
    document.getElementById('appScreen').classList.toggle('sidebar-open');
  });
  document.getElementById('sidebarCloseBtn').addEventListener('click', () => {
    document.getElementById('appScreen').classList.remove('sidebar-open');
  });

  document.getElementById('globalSearch').addEventListener('input', (e) => {
    const val = e.target.value.trim();
    // Forward to any active page search if present
    const pageSearch = document.getElementById('pageSearch');
    if (pageSearch) {
      pageSearch.value = val;
      pageSearch.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  // Modal close handlers
  document.querySelectorAll('[data-close-modal]').forEach(el => {
    el.addEventListener('click', closeModal);
  });
  document.querySelectorAll('[data-close-confirm]').forEach(el => {
    el.addEventListener('click', closeConfirm);
  });
  document.getElementById('confirmCancel').addEventListener('click', closeConfirm);

  // Hash routing
  window.addEventListener('hashchange', () => {
    const key = (location.hash || '#dashboard').replace('#', '');
    navigate(key);
  });

  if (getCurrentUser()) {
    showApp();
  } else {
    showLogin();
  }
});

/* ====================== THEME ====================== */
function applyStoredTheme() {
  const theme = SETTINGS.theme || 'light';
  if (theme === 'dark') document.body.classList.add('dark');
  else document.body.classList.remove('dark');
}
function toggleTheme() {
  const isDark = document.body.classList.toggle('dark');
  SETTINGS.theme = isDark ? 'dark' : 'light';
  saveSettings();
  showToast('Theme', `Switched to ${SETTINGS.theme} mode.`, 'info');
}

/* ====================== APP/LOGIN VIEWS ====================== */
function showLogin() {
  document.getElementById('loginScreen').classList.remove('hidden');
  document.getElementById('appScreen').classList.add('hidden');
}
function showApp() {
  const user = getCurrentUser();
  if (!user) { showLogin(); return; }
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('appScreen').classList.remove('hidden');
  renderSidebar();
  renderTopbar(user);
  const initial = (location.hash || '#dashboard').replace('#', '');
  navigate(initial);
}

/* ====================== SIDEBAR ====================== */
function renderSidebar() {
  const nav = document.getElementById('sidebarNav');
  const user = getCurrentUser();
  if (!user) return;

  const visible = SIDEBAR_MENU.filter(item => canAccessPage(item.key));
  // group by section
  const sections = {};
  visible.forEach(item => {
    (sections[item.section] = sections[item.section] || []).push(item);
  });

  let html = '';
  Object.keys(sections).forEach(section => {
    html += `<div class="nav-section">${escapeHtml(section)}</div>`;
    sections[section].forEach(item => {
      html += `
        <a class="nav-item" href="#${item.key}" data-page="${item.key}">
          <span class="nav-icon">${item.icon}</span>
          <span>${escapeHtml(item.label)}</span>
        </a>`;
    });
  });
  nav.innerHTML = html;

  nav.querySelectorAll('.nav-item').forEach(el => {
    el.addEventListener('click', () => {
      document.getElementById('appScreen').classList.remove('sidebar-open');
    });
  });

  // Sidebar user card
  const branchName = user.branchId ? (getBranchById(user.branchId)?.name || '—') : 'All Branches';
  const initials = user.name.split(' ').map(p => p[0]).slice(0,2).join('').toUpperCase();
  document.getElementById('sidebarUserCard').innerHTML = `
    <div class="user-avatar">${escapeHtml(initials)}</div>
    <div class="user-info">
      <div class="name">${escapeHtml(user.name)}</div>
      <div class="role">${escapeHtml(ROLE_LABELS[user.role])} · ${escapeHtml(branchName)}</div>
    </div>
  `;
}

function setActiveSidebar(pageKey) {
  document.querySelectorAll('#sidebarNav .nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === pageKey);
  });
}

/* ====================== TOPBAR ====================== */
function renderTopbar(user) {
  document.getElementById('topbarUserName').textContent = user.name;
  document.getElementById('topbarUserRole').textContent = ROLE_LABELS[user.role];
  document.getElementById('topbarUserRole').className = `role-badge role-badge-mini role-${user.role}`;
  const branch = user.branchId ? getBranchById(user.branchId) : null;
  document.getElementById('topbarUserBranch').textContent = branch ? branch.name : 'All Branches';
}

/* ====================== ROUTING ====================== */
function navigate(pageKey) {
  const renderer = PAGE_RENDERERS[pageKey];
  const target = renderer ? pageKey : 'dashboard';
  if (target !== pageKey) {
    location.hash = '#' + target;
    return;
  }
  currentPage = target;

  // Title
  const item = SIDEBAR_MENU.find(i => i.key === target);
  document.getElementById('pageTitle').textContent = item ? item.label : 'Dashboard';
  setActiveSidebar(target);

  // Permission check
  if (!canAccessPage(target)) {
    renderAccessDenied();
    return;
  }

  // Run renderer
  try {
    PAGE_RENDERERS[target]();
  } catch (e) {
    console.error('Page render error', e);
    document.getElementById('pageContent').innerHTML =
      `<div class="card"><p class="muted">Failed to render page: ${escapeHtml(e.message)}</p></div>`;
  }

  // Clear global search box when navigating
  document.getElementById('globalSearch').value = '';
}

function renderAccessDenied() {
  document.getElementById('pageContent').innerHTML = `
    <div class="access-denied">
      <div class="icon">🚫</div>
      <h2>Access Denied</h2>
      <p>You do not have permission to access this page. Please contact your administrator.</p>
      <button class="btn btn-primary" onclick="location.hash='#dashboard'">Back to Dashboard</button>
    </div>
  `;
}

/* ====================== MODAL ====================== */
let _modalSubmit = null;
function openModal({ title = 'Modal', body = '', size = 'md', footer = null, onSubmit = null }) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = body;
  const modalEl = document.querySelector('#modalRoot .modal');
  modalEl.classList.remove('modal-sm', 'modal-lg', 'modal-xl');
  if (size === 'sm') modalEl.classList.add('modal-sm');
  if (size === 'lg') modalEl.classList.add('modal-lg');
  if (size === 'xl') modalEl.classList.add('modal-xl');
  const footerEl = document.getElementById('modalFooter');
  if (footer === null) {
    footerEl.innerHTML = `
      <button class="btn btn-outline" data-close-modal>Cancel</button>
      <button class="btn btn-primary" id="modalSubmitBtn">Save</button>
    `;
    footerEl.querySelectorAll('[data-close-modal]').forEach(el =>
      el.addEventListener('click', closeModal)
    );
    document.getElementById('modalSubmitBtn').addEventListener('click', () => {
      if (typeof _modalSubmit === 'function') _modalSubmit();
    });
  } else {
    footerEl.innerHTML = footer;
  }
  _modalSubmit = onSubmit;
  document.getElementById('modalRoot').classList.remove('hidden');
}
function closeModal() {
  document.getElementById('modalRoot').classList.add('hidden');
  _modalSubmit = null;
}

let _confirmOk = null;
function confirmModal({ title = 'Are you sure?', message = 'This action cannot be undone.', okText = 'Confirm', danger = true, onOk }) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmBody').innerHTML = `<p>${escapeHtml(message)}</p>`;
  const okBtn = document.getElementById('confirmOk');
  okBtn.textContent = okText;
  okBtn.className = 'btn ' + (danger ? 'btn-danger' : 'btn-primary');
  _confirmOk = onOk;
  document.getElementById('confirmRoot').classList.remove('hidden');
}
function closeConfirm() {
  document.getElementById('confirmRoot').classList.add('hidden');
  _confirmOk = null;
}
document.addEventListener('click', (e) => {
  if (e.target && e.target.id === 'confirmOk') {
    const cb = _confirmOk;
    closeConfirm();
    if (typeof cb === 'function') cb();
  }
});

/* ====================== TOASTS ====================== */
function showToast(title, message = '', type = 'info', duration = 3200) {
  const container = document.getElementById('toastContainer');
  const icons = { success: '✅', error: '⛔', warning: '⚠️', info: 'ℹ️' };
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `
    <div class="toast-icon">${icons[type] || 'ℹ️'}</div>
    <div class="toast-content">
      <div class="toast-title">${escapeHtml(title)}</div>
      ${message ? `<div class="toast-message">${escapeHtml(message)}</div>` : ''}
    </div>
  `;
  container.appendChild(el);
  setTimeout(() => {
    el.classList.add('fade-out');
    setTimeout(() => el.remove(), 200);
  }, duration);
}

/* ====================== UI HELPERS ====================== */
function renderTable({ columns, rows, emptyText = 'No records to display.' }) {
  if (!rows.length) {
    return `<div class="table-empty"><div class="icon">📭</div>${escapeHtml(emptyText)}</div>`;
  }
  const head = '<tr>' + columns.map(c => `<th>${escapeHtml(c.label)}</th>`).join('') + '</tr>';
  const body = rows.map(r => '<tr>' + columns.map(c => `<td>${r[c.key] != null ? r[c.key] : ''}</td>`).join('') + '</tr>').join('');
  return `<div class="table-scroll"><table class="table"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}

function statusBadge(status) {
  const map = {
    active: 'success', inactive: 'muted', completed: 'success', upcoming: 'info',
    cancelled: 'muted', refunded: 'warning', borrowed: 'info', reserved: 'warning',
    overdue: 'danger', returned: 'success', low: 'warning', good: 'success'
  };
  const type = map[String(status).toLowerCase()] || 'muted';
  return `<span class="badge badge-${type}">${escapeHtml(status)}</span>`;
}

function statValue(label, value, icon, color = 'primary', meta = '') {
  return `
    <div class="stat-card">
      <div class="stat-icon ${color}">${icon}</div>
      <div>
        <div class="stat-label">${escapeHtml(label)}</div>
        <div class="stat-value">${value}</div>
        ${meta ? `<div class="stat-meta">${meta}</div>` : ''}
      </div>
    </div>
  `;
}

function buildFormField(field) {
  const value = field.value == null ? '' : field.value;
  const required = field.required ? 'required' : '';
  const help = field.help ? `<small class="help">${escapeHtml(field.help)}</small>` : '';
  if (field.type === 'textarea') {
    return `
      <div class="form-group">
        <label>${escapeHtml(field.label)}${field.required ? ' *' : ''}</label>
        <textarea name="${field.name}" ${required} placeholder="${escapeHtml(field.placeholder||'')}">${escapeHtml(value)}</textarea>
        ${help}
      </div>`;
  }
  if (field.type === 'select') {
    const options = (field.options || []).map(o =>
      `<option value="${escapeHtml(o.value)}" ${String(o.value)===String(value)?'selected':''}>${escapeHtml(o.label)}</option>`
    ).join('');
    return `
      <div class="form-group">
        <label>${escapeHtml(field.label)}${field.required ? ' *' : ''}</label>
        <select name="${field.name}" ${required}>${options}</select>
        ${help}
      </div>`;
  }
  return `
    <div class="form-group">
      <label>${escapeHtml(field.label)}${field.required ? ' *' : ''}</label>
      <input type="${field.type || 'text'}" name="${field.name}" value="${escapeHtml(value)}"
             placeholder="${escapeHtml(field.placeholder||'')}" ${required}
             ${field.min!=null?`min="${field.min}"`:''} ${field.max!=null?`max="${field.max}"`:''}
             ${field.step!=null?`step="${field.step}"`:''}>
      ${help}
    </div>`;
}

function buildForm(fields, layout) {
  // layout = '2col' arranges in 2 columns, 'full' single column.
  const html = fields.map(f => f.fullRow ? `<div style="grid-column: 1/-1">${buildFormField(f)}</div>` : buildFormField(f)).join('');
  if (layout === 'full') return `<div class="form">${html}</div>`;
  return `<div class="form" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">${html}</div>`;
}

function collectForm(modalBodySelector = '#modalBody') {
  const root = document.querySelector(modalBodySelector);
  const data = {};
  root.querySelectorAll('input[name], select[name], textarea[name]').forEach(el => {
    if (el.type === 'checkbox') data[el.name] = el.checked;
    else data[el.name] = el.value;
  });
  return data;
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

window.openModal = openModal;
window.closeModal = closeModal;
window.confirmModal = confirmModal;
window.closeConfirm = closeConfirm;
window.showToast = showToast;
window.renderTable = renderTable;
window.statusBadge = statusBadge;
window.statValue = statValue;
window.buildForm = buildForm;
window.buildFormField = buildFormField;
window.collectForm = collectForm;
window.validateEmail = validateEmail;
window.navigate = navigate;
window.showApp = showApp;
window.SIDEBAR_MENU = SIDEBAR_MENU;
