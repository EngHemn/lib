/* ============================================================
   BookHive — Event Management
   ============================================================ */

function renderEventsPage() {
  if (!hasPermission('event.view')) return renderAccessDenied();
  const visible = getVisibleEventsForCurrentUser();
  const branches = getVisibleBranchesForCurrentUser();

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div><h2>Event Management</h2><p>Book fairs, exhibitions and university events.</p></div>
      ${hasPermission('event.create') ? `<button class="btn btn-primary" id="eventAdd">➕ Create Event</button>` : ''}
    </div>

    <div class="grid grid-4">
      ${statValue('Upcoming', visible.filter(e=>e.status==='upcoming').length, '📅', 'info')}
      ${statValue('Active', visible.filter(e=>e.status==='active').length, '🎪', 'warning')}
      ${statValue('Completed', visible.filter(e=>e.status==='completed').length, '✅', 'success')}
      ${statValue('Cancelled', visible.filter(e=>e.status==='cancelled').length, '🚫', 'muted')}
    </div>

    <div class="table-wrap mt-24">
      <div class="table-toolbar">
        <div class="search-box" style="max-width:280px;">
          <span class="search-icon">🔍</span>
          <input id="pageSearch" placeholder="Search events..." />
        </div>
        <select id="eventStatus">
          <option value="">All Status</option>
          <option value="upcoming">Upcoming</option>
          <option value="active">Active</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select id="eventBranch">
          <option value="">All Branches</option>
          ${branches.map(b=>`<option value="${b.id}">${escapeHtml(b.name)}</option>`).join('')}
        </select>
      </div>
      <div id="eventsTable"></div>
    </div>
  `;
  if (document.getElementById('eventAdd'))
    document.getElementById('eventAdd').addEventListener('click', () => openEventForm(null));

  function refresh() {
    const search = document.getElementById('pageSearch').value.trim().toLowerCase();
    const status = document.getElementById('eventStatus').value;
    const branch = document.getElementById('eventBranch').value;

    const rows = visible.filter(ev => {
      if (status && ev.status !== status) return false;
      if (branch && ev.branchId !== branch) return false;
      if (search && !`${ev.name} ${ev.location}`.toLowerCase().includes(search)) return false;
      return true;
    }).map(ev => {
      const branchObj = getBranchById(ev.branchId);
      const totalStock = ev.books.reduce((a,b)=>a + (b.quantityTaken - b.quantityReturned - b.quantityLost), 0);
      const sold = ev.books.reduce((a,b)=>a+b.quantitySold, 0);
      const profit = ev.books.reduce((a,b) => {
        const book = getBookById(b.bookId);
        return a + (book?.price || 0) * b.quantitySold;
      }, 0);
      const staffNames = (ev.assignedStaffIds || []).map(id => getUserById(id)?.name).filter(Boolean).join(', ') || '—';
      const actions = [];
      actions.push(`<button class="btn btn-info btn-xs" data-view="${ev.id}">👁 Details</button>`);
      if (hasPermission('event.transfer_books') && ev.status !== 'cancelled')
        actions.push(`<button class="btn btn-primary btn-xs" data-transfer="${ev.id}">📤 Transfer Books</button>`);
      if (hasPermission('event.sell_books') && (ev.status === 'active' || ev.status === 'upcoming'))
        actions.push(`<button class="btn btn-success btn-xs" data-sell="${ev.id}">💰 Sell</button>`);
      if (hasPermission('event.return_books') && ev.status !== 'cancelled')
        actions.push(`<button class="btn btn-warning btn-xs" data-return="${ev.id}">↩️ Return</button>`);
      if (hasPermission('event.update'))
        actions.push(`<button class="btn btn-outline btn-xs" data-edit="${ev.id}">✏️ Edit</button>`);
      if (hasPermission('event.delete'))
        actions.push(`<button class="btn btn-danger btn-xs" data-delete="${ev.id}">🗑</button>`);
      return {
        id: `<code>${escapeHtml(ev.id)}</code>`,
        name: `<strong>${escapeHtml(ev.name)}</strong>`,
        location: escapeHtml(ev.location),
        branch: escapeHtml(branchObj?.name || '—'),
        start: fmtDate(ev.startDate),
        end: fmtDate(ev.endDate),
        staff: escapeHtml(staffNames),
        stock: totalStock,
        sold,
        profit: `<strong>${fmtMoney(profit)}</strong>`,
        status: statusBadge(ev.status),
        actions: `<div class="table-actions">${actions.join('')}</div>`
      };
    });
    document.getElementById('eventsTable').innerHTML = renderTable({
      columns: [
        { key: 'id', label: 'Event ID' }, { key: 'name', label: 'Name' },
        { key: 'location', label: 'Location' }, { key: 'branch', label: 'Branch' },
        { key: 'start', label: 'Start' }, { key: 'end', label: 'End' },
        { key: 'staff', label: 'Staff' }, { key: 'stock', label: 'Event Stock' },
        { key: 'sold', label: 'Sold' }, { key: 'profit', label: 'Profit' },
        { key: 'status', label: 'Status' }, { key: 'actions', label: 'Actions' }
      ],
      rows
    });
    document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => viewEvent(b.dataset.view)));
    document.querySelectorAll('[data-transfer]').forEach(b => b.addEventListener('click', () => transferBooksToEvent(b.dataset.transfer)));
    document.querySelectorAll('[data-sell]').forEach(b => b.addEventListener('click', () => sellBookInEvent(b.dataset.sell)));
    document.querySelectorAll('[data-return]').forEach(b => b.addEventListener('click', () => returnEventBooks(b.dataset.return)));
    document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openEventForm(b.dataset.edit)));
    document.querySelectorAll('[data-delete]').forEach(b => b.addEventListener('click', () => deleteEvent(b.dataset.delete)));
  }
  ['pageSearch','eventStatus','eventBranch'].forEach(id => document.getElementById(id).addEventListener('input', refresh));
  refresh();
}

function openEventForm(id) {
  const editing = id ? DB.events.find(e => e.id === id) : null;
  const branches = getVisibleBranchesForCurrentUser();
  const visibleUsers = getVisibleUsersForCurrentUser().filter(u => u.role === 'staff' || u.role === 'sub_branch_admin');

  // Build staff selector with checkboxes
  const assigned = new Set(editing?.assignedStaffIds || []);
  const fields = [
    { name: 'name', label: 'Event Name', value: editing?.name, required: true },
    { name: 'location', label: 'Location', value: editing?.location, required: true },
    { name: 'branchId', label: 'Branch', type: 'select', value: editing?.branchId || branches[0]?.id, required: true,
      options: branches.map(b => ({ value: b.id, label: b.name })) },
    { name: 'startDate', label: 'Start Date', type: 'date', value: editing?.startDate || today(), required: true },
    { name: 'endDate', label: 'End Date', type: 'date', value: editing?.endDate || addDays(today(), 7), required: true },
    { name: 'status', label: 'Status', type: 'select', value: editing?.status || 'upcoming',
      options: [
        { value: 'upcoming', label: 'Upcoming' }, { value: 'active', label: 'Active' },
        { value: 'completed', label: 'Completed' }, { value: 'cancelled', label: 'Cancelled' }
      ] }
  ];

  let body = buildForm(fields);
  body += `
    <div class="card mt-16" style="background:var(--surface-alt);">
      <div class="card-title">Assigned Staff</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:6px;">
        ${visibleUsers.map(u => `
          <label class="perm-item">
            <input type="checkbox" class="evt-staff" value="${u.id}" ${assigned.has(u.id)?'checked':''}>
            <span>${escapeHtml(u.name)} <small class="muted">(${ROLE_LABELS[u.role]})</small></span>
          </label>
        `).join('') || '<span class="muted small">No staff available.</span>'}
      </div>
    </div>
  `;

  openModal({
    title: editing ? `Edit Event — ${editing.name}` : 'Create Event',
    body, size: 'lg',
    onSubmit: () => {
      const data = collectForm();
      if (!data.name?.trim() || !data.location?.trim() || !data.branchId)
        return showToast('Validation', 'Name, location and branch required.', 'error');
      const staffIds = Array.from(document.querySelectorAll('.evt-staff:checked')).map(c => c.value);

      if (editing) {
        Object.assign(editing, {
          name: data.name.trim(), location: data.location.trim(), branchId: data.branchId,
          startDate: data.startDate, endDate: data.endDate, status: data.status,
          assignedStaffIds: staffIds
        });
        addActivityLog('event_created', `Updated event "${editing.name}"`);
        showToast('Updated', `Event "${editing.name}" updated.`, 'success');
      } else {
        const newId = nextId('EV', DB.events);
        DB.events.push({
          id: newId, name: data.name.trim(), location: data.location.trim(),
          branchId: data.branchId, startDate: data.startDate, endDate: data.endDate,
          assignedStaffIds: staffIds, status: data.status || 'upcoming',
          createdBy: getCurrentUser()?.id, createdAt: today(), books: []
        });
        addActivityLog('event_created', `Created event "${data.name}"`);
        showToast('Created', `Event "${data.name}" created.`, 'success');
      }
      saveDB();
      closeModal();
      renderEventsPage();
    }
  });
}

function viewEvent(id) {
  const ev = DB.events.find(e => e.id === id);
  if (!ev) return;
  const branch = getBranchById(ev.branchId);
  const profit = ev.books.reduce((a,b) => a + (getBookById(b.bookId)?.price || 0) * b.quantitySold, 0);
  const staffNames = (ev.assignedStaffIds || []).map(id => getUserById(id)?.name).filter(Boolean).join(', ') || '—';

  openModal({
    title: `Event — ${ev.name}`,
    size: 'lg',
    body: `
      <dl class="detail-grid">
        <dt>Name</dt><dd>${escapeHtml(ev.name)}</dd>
        <dt>Location</dt><dd>${escapeHtml(ev.location)}</dd>
        <dt>Branch</dt><dd>${escapeHtml(branch?.name || '—')}</dd>
        <dt>Dates</dt><dd>${fmtDate(ev.startDate)} → ${fmtDate(ev.endDate)}</dd>
        <dt>Assigned Staff</dt><dd>${escapeHtml(staffNames)}</dd>
        <dt>Status</dt><dd>${statusBadge(ev.status)}</dd>
        <dt>Profit</dt><dd><strong>${fmtMoney(profit)}</strong></dd>
      </dl>

      <div class="card mt-16" style="background:var(--surface-alt);">
        <div class="card-title">Books at Event</div>
        ${ev.books.length ? `
          <table class="table">
            <thead><tr>
              <th>Book</th><th>Taken</th><th>Sold</th><th>Returned</th><th>Lost</th><th>Remaining</th>
            </tr></thead>
            <tbody>${ev.books.map(b => `
              <tr>
                <td>${escapeHtml(getBookById(b.bookId)?.title || '—')}</td>
                <td>${b.quantityTaken}</td>
                <td>${b.quantitySold}</td>
                <td>${b.quantityReturned}</td>
                <td>${b.quantityLost}</td>
                <td><strong>${b.quantityTaken - b.quantitySold - b.quantityReturned - b.quantityLost}</strong></td>
              </tr>
            `).join('')}</tbody>
          </table>
        ` : '<p class="muted">No books transferred yet.</p>'}
      </div>
    `,
    footer: '<button class="btn btn-outline" data-close-modal>Close</button>'
  });
  document.querySelectorAll('[data-close-modal]').forEach(el => el.addEventListener('click', closeModal));
}

function transferBooksToEvent(id) {
  const ev = DB.events.find(e => e.id === id);
  if (!ev) return;
  const books = getVisibleBooksForCurrentUser().filter(b => b.branchId === ev.branchId);
  if (!books.length) return showToast('Transfer', 'No books available in source branch.', 'warning');

  openModal({
    title: `Transfer Books to "${ev.name}"`,
    body: buildForm([
      { name: 'bookId', label: 'Book', type: 'select', required: true,
        options: books.map(b => ({ value: b.id, label: `${b.title} (avail ${getStockFor(b.id, ev.branchId)?.available || 0})` })) },
      { name: 'quantity', label: 'Quantity', type: 'number', value: 1, min: 1, required: true }
    ]),
    onSubmit: () => {
      const data = collectForm();
      const qty = parseInt(data.quantity);
      if (!qty || qty <= 0) return showToast('Validation', 'Quantity must be positive.', 'error');
      const stock = getStockFor(data.bookId, ev.branchId);
      if (!stock || stock.available < qty)
        return showToast('Stock', `Branch only has ${stock?.available || 0} copies.`, 'error');

      stock.available -= qty;
      stock.event += qty;
      let entry = ev.books.find(b => b.bookId === data.bookId);
      if (entry) entry.quantityTaken += qty;
      else ev.books.push({ bookId: data.bookId, quantityTaken: qty, quantitySold: 0, quantityReturned: 0, quantityLost: 0 });

      addStockMovement(data.bookId, ev.branchId, null, 'event_transfer', qty, `Transferred to event "${ev.name}"`, ev.id);
      addActivityLog('stock_transferred', `Sent ${qty}× "${getBookById(data.bookId)?.title}" to event "${ev.name}"`);
      saveDB();
      showToast('Transferred', `${qty} books sent to event.`, 'success');
      closeModal(); renderEventsPage();
    }
  });
}

function sellBookInEvent(id) {
  const ev = DB.events.find(e => e.id === id);
  if (!ev) return;
  if (!ev.books.length) return showToast('Event', 'No books available to sell at this event.', 'warning');
  const availableBooks = ev.books.filter(b =>
    (b.quantityTaken - b.quantitySold - b.quantityReturned - b.quantityLost) > 0
  );
  if (!availableBooks.length) return showToast('Event', 'All books at this event have been processed.', 'warning');

  openModal({
    title: `Sell Books at "${ev.name}"`,
    body: buildForm([
      { name: 'bookId', label: 'Book', type: 'select', required: true,
        options: availableBooks.map(b => {
          const remaining = b.quantityTaken - b.quantitySold - b.quantityReturned - b.quantityLost;
          return { value: b.bookId, label: `${getBookById(b.bookId)?.title} (${remaining} left)` };
        }) },
      { name: 'quantity', label: 'Quantity', type: 'number', value: 1, min: 1, required: true },
      { name: 'customerName', label: 'Customer', value: 'Event Customer' },
      { name: 'paymentMethod', label: 'Payment', type: 'select', value: 'cash',
        options: [{value:'cash',label:'Cash'},{value:'card',label:'Card'},{value:'fastpay',label:'FastPay'},{value:'other',label:'Other'}] }
    ]),
    onSubmit: () => {
      const data = collectForm();
      const qty = parseInt(data.quantity);
      const entry = ev.books.find(b => b.bookId === data.bookId);
      const remaining = entry ? entry.quantityTaken - entry.quantitySold - entry.quantityReturned - entry.quantityLost : 0;
      if (!qty || qty <= 0) return showToast('Validation', 'Quantity must be positive.', 'error');
      if (qty > remaining) return showToast('Stock', `Only ${remaining} remaining at event.`, 'error');

      const book = getBookById(data.bookId);
      entry.quantitySold += qty;
      // Adjust branch stock event count down (those books are now sold)
      const stock = getStockFor(data.bookId, ev.branchId);
      if (stock) { stock.event = Math.max(0, stock.event - qty); stock.sold += qty; }

      // Create sale record
      const sale = {
        id: nextId('SL', DB.sales), branchId: ev.branchId, staffId: getCurrentUser()?.id,
        customerName: data.customerName || 'Event Customer',
        items: [{ bookId: data.bookId, quantity: qty, unitPrice: book.price, totalPrice: book.price * qty }],
        totalAmount: book.price * qty, discount: 0, paymentMethod: data.paymentMethod,
        status: 'completed', source: 'event', createdAt: now()
      };
      DB.sales.unshift(sale);
      addStockMovement(data.bookId, null, null, 'sale', qty, `Event sale ${sale.id} at "${ev.name}"`, ev.id);
      addActivityLog('book_sold', `Sold ${qty}× "${book.title}" at event "${ev.name}"`);
      saveDB();
      showToast('Sold', `${qty} copies sold at event.`, 'success');
      closeModal(); renderEventsPage();
    }
  });
}

function returnEventBooks(id) {
  const ev = DB.events.find(e => e.id === id);
  if (!ev) return;
  const remainingEntries = ev.books.filter(b =>
    (b.quantityTaken - b.quantitySold - b.quantityReturned - b.quantityLost) > 0
  );
  if (!remainingEntries.length) return showToast('Event', 'No books to return.', 'info');

  let body = `
    <p>Specify the number to return to branch stock for each book.</p>
    ${remainingEntries.map(b => {
      const remaining = b.quantityTaken - b.quantitySold - b.quantityReturned - b.quantityLost;
      return `
        <div class="row mt-8" style="justify-content:space-between;">
          <div>
            <strong>${escapeHtml(getBookById(b.bookId)?.title || '—')}</strong>
            <div class="muted small">Remaining at event: ${remaining}</div>
          </div>
          <div class="row">
            <input type="number" data-return-book="${b.bookId}" value="${remaining}" min="0" max="${remaining}"
                   style="width:80px;padding:4px 8px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);">
            <input type="number" data-lost-book="${b.bookId}" value="0" min="0" max="${remaining}"
                   placeholder="Lost"
                   style="width:80px;padding:4px 8px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);">
          </div>
        </div>
      `;
    }).join('')}
    <p class="muted small mt-8">Left field = returned to branch · Right field = lost</p>
  `;
  openModal({
    title: `Return Books from "${ev.name}"`,
    body, size: 'lg',
    onSubmit: () => {
      let totalReturned = 0, totalLost = 0;
      remainingEntries.forEach(b => {
        const remaining = b.quantityTaken - b.quantitySold - b.quantityReturned - b.quantityLost;
        const returnedInput = document.querySelector(`[data-return-book="${b.bookId}"]`);
        const lostInput = document.querySelector(`[data-lost-book="${b.bookId}"]`);
        let ret = parseInt(returnedInput.value) || 0;
        let lost = parseInt(lostInput.value) || 0;
        if (ret + lost > remaining) {
          showToast('Validation', `Returned + lost cannot exceed remaining (${remaining}).`, 'error');
          throw new Error('Validation');
        }
        if (ret > 0) {
          const stock = getStockFor(b.bookId, ev.branchId);
          if (stock) { stock.available += ret; stock.event = Math.max(0, stock.event - ret); }
          b.quantityReturned += ret;
          addStockMovement(b.bookId, null, ev.branchId, 'event_return', ret, `Returned from event ${ev.name}`, ev.id);
          totalReturned += ret;
        }
        if (lost > 0) {
          const stock = getStockFor(b.bookId, ev.branchId);
          if (stock) { stock.event = Math.max(0, stock.event - lost); stock.lost += lost; }
          b.quantityLost += lost;
          addStockMovement(b.bookId, null, ev.branchId, 'lost', lost, `Lost during event ${ev.name}`, ev.id);
          totalLost += lost;
        }
      });
      // Mark event as completed if everything resolved
      const stillRemaining = ev.books.some(b =>
        (b.quantityTaken - b.quantitySold - b.quantityReturned - b.quantityLost) > 0
      );
      if (!stillRemaining) ev.status = 'completed';
      addActivityLog('event_books_returned', `Returned ${totalReturned} (lost ${totalLost}) books from event "${ev.name}"`);
      saveDB();
      showToast('Returned', `${totalReturned} returned, ${totalLost} marked lost.`, 'success');
      closeModal(); renderEventsPage();
    }
  });
}

function deleteEvent(id) {
  const ev = DB.events.find(e => e.id === id);
  if (!ev) return;
  confirmModal({
    title: `Delete event "${ev.name}"?`,
    message: 'Event data will be removed permanently. Books at event will not be auto-returned.',
    onOk: () => {
      DB.events = DB.events.filter(e => e.id !== id);
      addActivityLog('event_created', `Deleted event "${ev.name}"`);
      saveDB();
      showToast('Deleted', `Event "${ev.name}" removed.`, 'success');
      renderEventsPage();
    }
  });
}

window.renderEventsPage = renderEventsPage;
