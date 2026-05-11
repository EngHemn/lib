/* ============================================================
   BookHive — Reports & Analytics Page
   ============================================================ */

let REPORTS_FILTERS = { branch: '', from: '', to: '' };
const REPORT_TABS = [
  { key: 'sales', label: '🛒 Sales' },
  { key: 'stock', label: '📦 Stock' },
  { key: 'branch', label: '🏬 Branch Performance' },
  { key: 'event', label: '🎪 Events' },
  { key: 'booking', label: '📅 Bookings' },
  { key: 'member', label: '🧑‍🤝‍🧑 Members' }
];

let CURRENT_REPORT_TAB = 'sales';

function renderReportsPage() {
  if (!hasPermission('report.view')) return renderAccessDenied();
  const branches = getVisibleBranchesForCurrentUser();

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div><h2>Reports & Analytics</h2><p>Insights across sales, stock, branches, events and members.</p></div>
      <button class="btn btn-outline" id="reportExport">📤 Export</button>
    </div>

    <div class="card">
      <div class="row" style="gap:10px;">
        <div class="form-group" style="flex:1;min-width:200px;">
          <label>Branch</label>
          <select id="reportBranch">
            <option value="">All Visible Branches</option>
            ${branches.map(b => `<option value="${b.id}">${escapeHtml(b.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>From Date</label>
          <input id="reportFrom" type="date">
        </div>
        <div class="form-group">
          <label>To Date</label>
          <input id="reportTo" type="date">
        </div>
        <div class="form-group" style="align-self:flex-end;">
          <button class="btn btn-primary" id="reportApply">Apply Filters</button>
        </div>
      </div>
    </div>

    <div class="card mt-16">
      <div class="row" style="gap:8px;flex-wrap:wrap;">
        ${REPORT_TABS.map(t => `
          <button class="btn ${t.key===CURRENT_REPORT_TAB?'btn-primary':'btn-outline'} btn-sm" data-tab="${t.key}">${t.label}</button>
        `).join('')}
      </div>
      <div id="reportBody" class="mt-16"></div>
    </div>
  `;

  document.getElementById('reportExport').addEventListener('click', () =>
    showToast('Export', 'Report would be exported to file.', 'info'));
  document.getElementById('reportApply').addEventListener('click', () => {
    REPORTS_FILTERS.branch = document.getElementById('reportBranch').value;
    REPORTS_FILTERS.from = document.getElementById('reportFrom').value;
    REPORTS_FILTERS.to = document.getElementById('reportTo').value;
    renderCurrentReport();
  });
  document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => {
    CURRENT_REPORT_TAB = b.dataset.tab;
    renderReportsPage();
  }));

  renderCurrentReport();
}

function inRange(dateStr) {
  if (!dateStr) return true;
  const d = dateStr.slice(0, 10);
  if (REPORTS_FILTERS.from && d < REPORTS_FILTERS.from) return false;
  if (REPORTS_FILTERS.to && d > REPORTS_FILTERS.to) return false;
  return true;
}
function inBranch(branchId) {
  if (!REPORTS_FILTERS.branch) return true;
  return branchId === REPORTS_FILTERS.branch;
}

function renderCurrentReport() {
  const wrap = document.getElementById('reportBody');
  if (!wrap) return;
  if (CURRENT_REPORT_TAB === 'sales')   wrap.innerHTML = salesReport();
  else if (CURRENT_REPORT_TAB === 'stock')  wrap.innerHTML = stockReport();
  else if (CURRENT_REPORT_TAB === 'branch') wrap.innerHTML = branchReport();
  else if (CURRENT_REPORT_TAB === 'event')  wrap.innerHTML = eventReport();
  else if (CURRENT_REPORT_TAB === 'booking')wrap.innerHTML = bookingReport();
  else if (CURRENT_REPORT_TAB === 'member') wrap.innerHTML = memberReport();
}

/* ----- Sales Report ----- */
function salesReport() {
  const sales = getVisibleSalesForCurrentUser()
    .filter(s => inBranch(s.branchId) && inRange(s.createdAt) && s.status === 'completed');

  const total = sales.length;
  const revenue = sales.reduce((a,s) => a + s.totalAmount - (s.discount || 0), 0);
  const byPayment = {};
  sales.forEach(s => { byPayment[s.paymentMethod] = (byPayment[s.paymentMethod] || 0) + (s.totalAmount - (s.discount || 0)); });
  const byBook = {};
  sales.forEach(s => s.items.forEach(i => byBook[i.bookId] = (byBook[i.bookId] || 0) + i.quantity));
  const top = Object.entries(byBook).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const byBranch = {};
  sales.forEach(s => byBranch[s.branchId] = (byBranch[s.branchId] || 0) + (s.totalAmount - (s.discount || 0)));

  return `
    <div class="grid grid-4">
      ${statValue('Total Sales', total, '🛒', 'primary')}
      ${statValue('Total Revenue', fmtMoney(revenue), '💰', 'success')}
      ${statValue('Avg Sale', total ? fmtMoney(revenue / total) : '$0.00', '📈', 'info')}
      ${statValue('Payment Methods', Object.keys(byPayment).length, '💳', 'warning')}
    </div>
    <div class="grid mt-16" style="grid-template-columns:1fr 1fr;">
      <div class="card"><div class="card-title">Revenue by Payment</div>
        ${horizontalBars(Object.entries(byPayment).map(([k,v]) => ({ label: k, value: v })), v => fmtMoney(v))}
      </div>
      <div class="card"><div class="card-title">Revenue by Branch</div>
        ${horizontalBars(Object.entries(byBranch).map(([k,v]) => ({ label: getBranchById(k)?.name || k, value: v })), v => fmtMoney(v))}
      </div>
    </div>
    <div class="card mt-16">
      <div class="card-title">Best Selling Books</div>
      ${top.length ? `
        <table class="table">
          <thead><tr><th>Book</th><th>Author</th><th>Sold Qty</th></tr></thead>
          <tbody>${top.map(([bookId, qty]) => `
            <tr>
              <td><strong>${escapeHtml(getBookById(bookId)?.title || '—')}</strong></td>
              <td>${escapeHtml(getAuthorById(getBookById(bookId)?.authorId)?.name || '—')}</td>
              <td><span class="badge badge-primary">${qty}</span></td>
            </tr>`).join('')}
          </tbody>
        </table>
      ` : '<p class="muted">No sales in selected range.</p>'}
    </div>
  `;
}

/* ----- Stock Report ----- */
function stockReport() {
  const stockList = getVisibleStockForCurrentUser().filter(s => inBranch(s.branchId));
  const totals = stockList.reduce((a, s) => {
    a.available += s.available; a.damaged += s.damaged; a.lost += s.lost;
    return a;
  }, { available:0, damaged:0, lost:0 });
  const low = stockList.filter(s => s.available < 5);
  const byBranch = {};
  stockList.forEach(s => byBranch[s.branchId] = (byBranch[s.branchId] || 0) + s.available);

  return `
    <div class="grid grid-4">
      ${statValue('Available Stock', totals.available, '📦', 'success')}
      ${statValue('Low Stock Items', low.length, '⚠️', low.length?'warning':'success')}
      ${statValue('Damaged', totals.damaged, '🛠', 'danger')}
      ${statValue('Lost', totals.lost, '❌', 'danger')}
    </div>

    <div class="card mt-16">
      <div class="card-title">Stock by Branch</div>
      ${horizontalBars(Object.entries(byBranch).map(([k,v]) => ({ label: getBranchById(k)?.name || k, value: v })))}
    </div>

    <div class="card mt-16">
      <div class="card-title">Low Stock Books</div>
      ${low.length ? `
        <table class="table">
          <thead><tr><th>Book</th><th>Branch</th><th>Available</th></tr></thead>
          <tbody>${low.map(s => `
            <tr>
              <td>${escapeHtml(getBookById(s.bookId)?.title || '—')}</td>
              <td>${escapeHtml(getBranchById(s.branchId)?.name || '—')}</td>
              <td><span class="badge badge-${s.available===0?'danger':'warning'}">${s.available}</span></td>
            </tr>`).join('')}
          </tbody>
        </table>
      ` : '<p class="muted">All books are well-stocked.</p>'}
    </div>
  `;
}

/* ----- Branch Performance ----- */
function branchReport() {
  const branches = getVisibleBranchesForCurrentUser().filter(b => inBranch(b.id));
  const rows = branches.map(b => {
    const sales = DB.sales.filter(s => s.branchId === b.id && s.status === 'completed' && inRange(s.createdAt));
    const revenue = sales.reduce((a,s) => a + s.totalAmount - (s.discount || 0), 0);
    const bookings = DB.bookings.filter(bo => bo.branchId === b.id).length;
    const events = DB.events.filter(e => e.branchId === b.id).length;
    const staff = DB.users.filter(u => u.branchId === b.id).length;
    return `
      <tr>
        <td><strong>${escapeHtml(b.name)}</strong></td>
        <td><span class="badge badge-${b.type==='main'?'primary':'info'}">${b.type}</span></td>
        <td>${sales.length}</td>
        <td><strong>${fmtMoney(revenue)}</strong></td>
        <td>${bookings}</td>
        <td>${events}</td>
        <td>${staff}</td>
      </tr>
    `;
  }).join('');
  return `
    <div class="card">
      <div class="card-title">Branch Performance</div>
      <table class="table">
        <thead><tr><th>Branch</th><th>Type</th><th>Sales</th><th>Revenue</th><th>Bookings</th><th>Events</th><th>Staff</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="7" class="muted text-center">No data.</td></tr>'}</tbody>
      </table>
    </div>
  `;
}

/* ----- Event Report ----- */
function eventReport() {
  const events = getVisibleEventsForCurrentUser().filter(e => inBranch(e.branchId));
  const rows = events.map(e => {
    const taken = e.books.reduce((a,b)=>a+b.quantityTaken,0);
    const sold = e.books.reduce((a,b)=>a+b.quantitySold,0);
    const returned = e.books.reduce((a,b)=>a+b.quantityReturned,0);
    const profit = e.books.reduce((a,b) => a + (getBookById(b.bookId)?.price || 0) * b.quantitySold, 0);
    return `
      <tr>
        <td><strong>${escapeHtml(e.name)}</strong></td>
        <td>${escapeHtml(e.location)}</td>
        <td>${escapeHtml(getBranchById(e.branchId)?.name || '—')}</td>
        <td>${taken}</td>
        <td>${sold}</td>
        <td>${returned}</td>
        <td><strong>${fmtMoney(profit)}</strong></td>
        <td>${statusBadge(e.status)}</td>
      </tr>
    `;
  }).join('');
  return `
    <div class="card">
      <div class="card-title">Event Performance</div>
      <table class="table">
        <thead><tr><th>Event</th><th>Location</th><th>Branch</th><th>Taken</th><th>Sold</th><th>Returned</th><th>Profit</th><th>Status</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="8" class="muted text-center">No events.</td></tr>'}</tbody>
      </table>
    </div>
  `;
}

/* ----- Booking Report ----- */
function bookingReport() {
  const bookings = getVisibleBookingsForCurrentUser().filter(b => inBranch(b.branchId) && inRange(b.bookingDate));
  const counts = {
    active: bookings.filter(b => ['borrowed', 'reserved'].includes(b.status)).length,
    returned: bookings.filter(b => b.status === 'returned').length,
    overdue: bookings.filter(b => b.status === 'overdue').length,
    cancelled: bookings.filter(b => b.status === 'cancelled').length
  };
  return `
    <div class="grid grid-4">
      ${statValue('Active', counts.active, '📕', 'info')}
      ${statValue('Returned', counts.returned, '✅', 'success')}
      ${statValue('Overdue', counts.overdue, '⏰', 'danger')}
      ${statValue('Cancelled', counts.cancelled, '🚫', 'muted')}
    </div>
    <div class="card mt-16">
      <div class="card-title">Booking Records (${bookings.length})</div>
      ${bookings.length ? `
        <table class="table">
          <thead><tr><th>ID</th><th>Book</th><th>Member</th><th>Branch</th><th>Booked</th><th>Due</th><th>Status</th></tr></thead>
          <tbody>${bookings.map(b => `<tr>
            <td>${escapeHtml(b.id)}</td>
            <td>${escapeHtml(getBookById(b.bookId)?.title || '—')}</td>
            <td>${escapeHtml(getMemberById(b.memberId)?.fullName || '—')}</td>
            <td>${escapeHtml(getBranchById(b.branchId)?.name || '—')}</td>
            <td>${fmtDate(b.bookingDate)}</td>
            <td>${fmtDate(b.dueDate)}</td>
            <td>${statusBadge(b.status)}</td>
          </tr>`).join('')}</tbody>
        </table>
      ` : '<p class="muted">No bookings in range.</p>'}
    </div>
  `;
}

/* ----- Member Report ----- */
function memberReport() {
  const counts = {};
  DB.bookings.forEach(b => counts[b.memberId] = (counts[b.memberId] || 0) + 1);
  const ranked = Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0, 8);
  const active = DB.bookings.filter(b => ['borrowed','reserved','overdue'].includes(b.status));
  const lates = DB.bookings.filter(b => b.status === 'returned' && b.returnDate && b.dueDate && b.returnDate > b.dueDate);

  return `
    <div class="grid grid-3">
      ${statValue('Total Members', DB.members.length, '🧑‍🤝‍🧑', 'primary')}
      ${statValue('Active Bookings', active.length, '📕', 'info')}
      ${statValue('Late Returns', lates.length, '⏰', 'warning')}
    </div>
    <div class="card mt-16">
      <div class="card-title">Most Active Members</div>
      ${ranked.length ? `
        <table class="table">
          <thead><tr><th>Member</th><th>Membership #</th><th>Total Bookings</th><th>Status</th></tr></thead>
          <tbody>${ranked.map(([id, count]) => {
            const m = getMemberById(id);
            return `<tr>
              <td><strong>${escapeHtml(m?.fullName || '—')}</strong></td>
              <td>${escapeHtml(m?.membershipNumber || '—')}</td>
              <td><span class="badge badge-primary">${count}</span></td>
              <td>${statusBadge(m?.status || 'inactive')}</td>
            </tr>`;
          }).join('')}</tbody>
        </table>
      ` : '<p class="muted">No member activity yet.</p>'}
    </div>
  `;
}

/* Bar helper */
function horizontalBars(items, fmt) {
  if (!items.length) return '<p class="muted">No data.</p>';
  const max = Math.max(...items.map(i => i.value), 1);
  return `<div class="hbar-chart">
    ${items.map(i => `
      <div class="hbar-row">
        <div class="label">${escapeHtml(i.label)}</div>
        <div class="track"><div class="fill" style="width:${(i.value / max * 100) || 2}%"></div></div>
        <div class="value">${fmt ? fmt(i.value) : i.value}</div>
      </div>
    `).join('')}
  </div>`;
}

window.renderReportsPage = renderReportsPage;
