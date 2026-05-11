/* ============================================================
   BookHive — Stock Management
   ============================================================ */

function addStockMovement(bookId, fromBranchId, toBranchId, movementType, quantity, note, eventId) {
  const user = getCurrentUser();
  DB.stockMovements.unshift({
    id: nextId('SM', DB.stockMovements),
    bookId, fromBranchId: fromBranchId || null, toBranchId: toBranchId || null,
    eventId: eventId || null,
    movementType, quantity: Number(quantity) || 0,
    note: note || '', createdBy: user?.id || null, createdAt: now()
  });
  saveDB();
}

function renderStockPage() {
  if (!hasPermission('stock.view')) return renderAccessDenied();
  const stockList = getVisibleStockForCurrentUser();
  const branches = getVisibleBranchesForCurrentUser();

  const totals = stockList.reduce((acc, s) => {
    acc.available += s.available; acc.reserved += s.reserved; acc.borrowed += s.borrowed;
    acc.sold += s.sold; acc.event += s.event; acc.damaged += s.damaged; acc.lost += s.lost;
    return acc;
  }, { available:0, reserved:0, borrowed:0, sold:0, event:0, damaged:0, lost:0 });
  const lowStock = stockList.filter(s => s.available < 5);

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div><h2>Stock Management</h2><p>Track availability and movement across branches.</p></div>
      <div class="row" style="gap:8px;">
        ${hasPermission('stock.transfer') ? `<button class="btn btn-info" id="stockTransferBtn">🔁 Transfer Stock</button>` : ''}
        ${hasPermission('stock.add') ? `<button class="btn btn-primary" id="stockAddBtn">➕ Add Stock</button>` : ''}
      </div>
    </div>

    <div class="grid grid-5">
      ${statValue('Available', totals.available, '📦', 'success')}
      ${statValue('Reserved', totals.reserved, '📌', 'warning')}
      ${statValue('Borrowed', totals.borrowed, '📕', 'info')}
      ${statValue('Sold', totals.sold, '💰', 'primary')}
      ${statValue('Event Stock', totals.event, '🎪', 'warning')}
    </div>
    <div class="grid grid-3 mt-16">
      ${statValue('Damaged', totals.damaged, '⚠️', 'danger')}
      ${statValue('Lost', totals.lost, '❌', 'danger')}
      ${statValue('Low Stock Items', lowStock.length, '🔻', lowStock.length?'danger':'success')}
    </div>

    <div class="table-wrap mt-24">
      <div class="table-toolbar">
        <div class="search-box" style="max-width:280px;">
          <span class="search-icon">🔍</span>
          <input id="pageSearch" placeholder="Search stock..." />
        </div>
        <select id="stockBranchFilter">
          <option value="">All Branches</option>
          ${branches.map(b=>`<option value="${b.id}">${escapeHtml(b.name)}</option>`).join('')}
        </select>
        <select id="stockLowFilter">
          <option value="">All Items</option>
          <option value="low">Low Stock Only</option>
        </select>
      </div>
      <div id="stockTable"></div>
    </div>

    ${hasPermission('stock.view_movement') ? `
    <div class="card mt-24">
      <div class="card-title">
        <span>Stock Movement History</span>
        <span class="badge badge-primary">${getVisibleStockMovements().length} movements</span>
      </div>
      <div id="stockMovements"></div>
    </div>
    ` : ''}
  `;

  if (document.getElementById('stockAddBtn'))
    document.getElementById('stockAddBtn').addEventListener('click', () => openStockForm(null));
  if (document.getElementById('stockTransferBtn'))
    document.getElementById('stockTransferBtn').addEventListener('click', () => openTransferForm());

  function refresh() {
    const search = document.getElementById('pageSearch').value.trim().toLowerCase();
    const branch = document.getElementById('stockBranchFilter').value;
    const low = document.getElementById('stockLowFilter').value;

    const rows = stockList.filter(s => {
      if (branch && s.branchId !== branch) return false;
      if (low === 'low' && s.available >= 5) return false;
      if (search) {
        const book = getBookById(s.bookId);
        const branchObj = getBranchById(s.branchId);
        const txt = `${book?.title||''} ${branchObj?.name||''}`.toLowerCase();
        if (!txt.includes(search)) return false;
      }
      return true;
    }).map(s => {
      const book = getBookById(s.bookId);
      const branchObj = getBranchById(s.branchId);
      const isLow = s.available < 5;
      const actions = [];
      if (hasPermission('stock.update')) actions.push(`<button class="btn btn-outline btn-xs" data-edit="${s.id}">✏️ Update</button>`);
      if (hasPermission('stock.adjust')) actions.push(`<button class="btn btn-warning btn-xs" data-adjust="${s.id}">🛠 Adjust</button>`);
      return {
        book: `<strong>${escapeHtml(book?.title || '—')}</strong>`,
        branch: escapeHtml(branchObj?.name || '—'),
        available: `<span class="badge badge-${isLow?'warning':'success'}">${s.available}</span>`,
        reserved: s.reserved,
        borrowed: s.borrowed,
        sold: s.sold,
        event: s.event,
        damaged: s.damaged,
        lost: s.lost,
        status: isLow ? `<span class="badge badge-warning">Low</span>` : `<span class="badge badge-success">Good</span>`,
        actions: `<div class="table-actions">${actions.join('') || '<span class="muted small">—</span>'}</div>`
      };
    });
    document.getElementById('stockTable').innerHTML = renderTable({
      columns: [
        { key: 'book', label: 'Book' }, { key: 'branch', label: 'Branch' },
        { key: 'available', label: 'Available' }, { key: 'reserved', label: 'Reserved' },
        { key: 'borrowed', label: 'Borrowed' }, { key: 'sold', label: 'Sold' },
        { key: 'event', label: 'Event' }, { key: 'damaged', label: 'Damaged' },
        { key: 'lost', label: 'Lost' }, { key: 'status', label: 'Status' },
        { key: 'actions', label: 'Actions' }
      ],
      rows
    });
    document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openStockEdit(b.dataset.edit)));
    document.querySelectorAll('[data-adjust]').forEach(b => b.addEventListener('click', () => openStockEdit(b.dataset.adjust, true)));
  }
  ['pageSearch','stockBranchFilter','stockLowFilter'].forEach(id => document.getElementById(id).addEventListener('input', refresh));
  refresh();

  // Movements
  const movWrap = document.getElementById('stockMovements');
  if (movWrap) {
    const movs = getVisibleStockMovements().slice(0, 20);
    movWrap.innerHTML = movs.length ? `
      <div class="table-scroll">
        <table class="table"><thead><tr>
          <th>ID</th><th>Type</th><th>Book</th><th>From → To</th><th>Qty</th><th>Note</th><th>By</th><th>Date</th>
        </tr></thead><tbody>
          ${movs.map(m => `<tr>
            <td><code>${escapeHtml(m.id)}</code></td>
            <td><span class="badge badge-primary">${escapeHtml(m.movementType)}</span></td>
            <td>${escapeHtml(getBookById(m.bookId)?.title || '—')}</td>
            <td>${escapeHtml(getBranchById(m.fromBranchId)?.name || '—')} → ${escapeHtml(getBranchById(m.toBranchId)?.name || (m.eventId ? 'Event ' + m.eventId : '—'))}</td>
            <td><strong>${m.quantity}</strong></td>
            <td>${escapeHtml(m.note || '—')}</td>
            <td>${escapeHtml(getUserById(m.createdBy)?.name || '—')}</td>
            <td>${escapeHtml(m.createdAt)}</td>
          </tr>`).join('')}
        </tbody></table>
      </div>
    ` : '<p class="muted">No stock movements recorded.</p>';
  }
}

function openStockForm(_) {
  const branches = getVisibleBranchesForCurrentUser();
  const books = getVisibleBooksForCurrentUser();
  const fields = [
    { name: 'bookId', label: 'Book', type: 'select', required: true,
      options: books.map(b => ({ value: b.id, label: b.title })) },
    { name: 'branchId', label: 'Branch', type: 'select', required: true,
      options: branches.map(b => ({ value: b.id, label: b.name })) },
    { name: 'quantity', label: 'Quantity', type: 'number', value: 1, min: 1, required: true },
    { name: 'note', label: 'Note', value: 'Stock added', fullRow: true }
  ];
  openModal({
    title: 'Add Stock',
    body: buildForm(fields),
    onSubmit: () => {
      const data = collectForm();
      const qty = parseInt(data.quantity);
      if (!qty || qty <= 0) return showToast('Validation', 'Quantity must be positive.', 'error');
      let stock = getStockFor(data.bookId, data.branchId);
      if (!stock) {
        stock = { id: nextId('ST', DB.stock), bookId: data.bookId, branchId: data.branchId,
          available: 0, reserved: 0, borrowed: 0, sold: 0, event: 0, damaged: 0, lost: 0 };
        DB.stock.push(stock);
      }
      stock.available += qty;
      addStockMovement(data.bookId, null, data.branchId, 'stock_in', qty, data.note);
      addActivityLog('stock_transferred', `Added ${qty} stock for "${getBookById(data.bookId)?.title}"`);
      saveDB();
      showToast('Added', `+${qty} added to stock.`, 'success');
      closeModal(); renderStockPage();
    }
  });
}

function openStockEdit(stockId, asAdjustment) {
  const s = getStockById(stockId);
  if (!s) return;
  const book = getBookById(s.bookId);
  const branch = getBranchById(s.branchId);
  const fields = [
    { name: 'available', label: 'Available', type: 'number', value: s.available, min: 0, required: true },
    { name: 'reserved', label: 'Reserved', type: 'number', value: s.reserved, min: 0 },
    { name: 'borrowed', label: 'Borrowed', type: 'number', value: s.borrowed, min: 0 },
    { name: 'sold', label: 'Sold', type: 'number', value: s.sold, min: 0 },
    { name: 'event', label: 'Event', type: 'number', value: s.event, min: 0 },
    { name: 'damaged', label: 'Damaged', type: 'number', value: s.damaged, min: 0 },
    { name: 'lost', label: 'Lost', type: 'number', value: s.lost, min: 0 }
  ];
  openModal({
    title: `${asAdjustment ? 'Adjust' : 'Update'} Stock — ${book?.title || '—'} @ ${branch?.name || '—'}`,
    body: buildForm(fields), size: 'lg',
    onSubmit: () => {
      const data = collectForm();
      ['available','reserved','borrowed','sold','event','damaged','lost'].forEach(k => {
        const v = parseInt(data[k]); s[k] = isNaN(v) || v < 0 ? 0 : v;
      });
      addActivityLog('stock_transferred', `${asAdjustment?'Adjusted':'Updated'} stock for "${book?.title}"`);
      saveDB();
      showToast('Saved', `Stock for "${book?.title}" updated.`, 'success');
      closeModal(); renderStockPage();
    }
  });
}

function openTransferForm() {
  const branches = getVisibleBranchesForCurrentUser();
  if (branches.length < 2) return showToast('Transfer', 'You need at least two branches to transfer stock.', 'warning');
  const books = getVisibleBooksForCurrentUser();
  const fields = [
    { name: 'bookId', label: 'Book', type: 'select', required: true,
      options: books.map(b => ({ value: b.id, label: b.title })) },
    { name: 'fromBranchId', label: 'From Branch', type: 'select', required: true,
      options: branches.map(b => ({ value: b.id, label: b.name })) },
    { name: 'toBranchId', label: 'To Branch', type: 'select', required: true,
      options: branches.map(b => ({ value: b.id, label: b.name })) },
    { name: 'quantity', label: 'Quantity', type: 'number', value: 1, min: 1, required: true },
    { name: 'note', label: 'Notes', type: 'textarea', value: 'Stock transferred between branches.', fullRow: true }
  ];
  openModal({
    title: 'Transfer Stock', body: buildForm(fields),
    onSubmit: () => {
      const data = collectForm();
      const qty = parseInt(data.quantity);
      if (!data.bookId || !data.fromBranchId || !data.toBranchId)
        return showToast('Validation', 'All fields required.', 'error');
      if (data.fromBranchId === data.toBranchId)
        return showToast('Validation', 'Source and destination cannot be the same.', 'error');
      if (!qty || qty <= 0)
        return showToast('Validation', 'Quantity must be positive.', 'error');
      const src = getStockFor(data.bookId, data.fromBranchId);
      if (!src || src.available < qty)
        return showToast('Stock', `Source branch has only ${src?.available || 0} available.`, 'error');

      let dest = getStockFor(data.bookId, data.toBranchId);
      if (!dest) {
        dest = { id: nextId('ST', DB.stock), bookId: data.bookId, branchId: data.toBranchId,
          available: 0, reserved: 0, borrowed: 0, sold: 0, event: 0, damaged: 0, lost: 0 };
        DB.stock.push(dest);
      }
      src.available -= qty;
      dest.available += qty;
      addStockMovement(data.bookId, data.fromBranchId, data.toBranchId, 'branch_transfer', qty, data.note);
      const bookTitle = getBookById(data.bookId)?.title || '';
      addActivityLog('stock_transferred',
        `Transferred ${qty}× "${bookTitle}" from ${getBranchById(data.fromBranchId)?.name} to ${getBranchById(data.toBranchId)?.name}`);
      saveDB();
      showToast('Transferred', `${qty} copies transferred.`, 'success');
      closeModal(); renderStockPage();
    }
  });
}

window.addStockMovement = addStockMovement;
window.renderStockPage = renderStockPage;
