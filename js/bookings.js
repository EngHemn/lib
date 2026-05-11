/* ============================================================
   BookHive — Bookings / Borrowing Page
   ============================================================ */

function renderBookingsPage() {
  if (!hasPermission('booking.view')) return renderAccessDenied();
  const visible = getVisibleBookingsForCurrentUser();
  const branches = getVisibleBranchesForCurrentUser();

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div><h2>Bookings</h2><p>Track reservations, borrows, returns and overdue books.</p></div>
      ${hasPermission('booking.create') ? `<button class="btn btn-primary" id="bookingAdd">➕ Create Booking</button>` : ''}
    </div>
    <div class="grid grid-5">
      ${statValue('Reserved', visible.filter(b=>b.status==='reserved').length, '📌', 'warning')}
      ${statValue('Borrowed', visible.filter(b=>b.status==='borrowed').length, '📕', 'info')}
      ${statValue('Returned', visible.filter(b=>b.status==='returned').length, '✅', 'success')}
      ${statValue('Overdue', visible.filter(b=>b.status==='overdue').length, '⏰', 'danger')}
      ${statValue('Cancelled', visible.filter(b=>b.status==='cancelled').length, '🚫', 'muted')}
    </div>

    <div class="table-wrap mt-24">
      <div class="table-toolbar">
        <div class="search-box" style="max-width:280px;">
          <span class="search-icon">🔍</span>
          <input id="pageSearch" placeholder="Search bookings..." />
        </div>
        <select id="bookingStatus">
          <option value="">All Status</option>
          <option value="reserved">Reserved</option>
          <option value="borrowed">Borrowed</option>
          <option value="returned">Returned</option>
          <option value="overdue">Overdue</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select id="bookingBranch">
          <option value="">All Branches</option>
          ${branches.map(b=>`<option value="${b.id}">${escapeHtml(b.name)}</option>`).join('')}
        </select>
      </div>
      <div id="bookingsTable"></div>
    </div>
  `;
  if (document.getElementById('bookingAdd'))
    document.getElementById('bookingAdd').addEventListener('click', () => openBookingForm(null));

  function refresh() {
    const search = document.getElementById('pageSearch').value.trim().toLowerCase();
    const status = document.getElementById('bookingStatus').value;
    const branch = document.getElementById('bookingBranch').value;
    const rows = visible.filter(b => {
      if (status && b.status !== status) return false;
      if (branch && b.branchId !== branch) return false;
      if (search) {
        const book = getBookById(b.bookId), member = getMemberById(b.memberId);
        const txt = `${b.id} ${book?.title||''} ${member?.fullName||''}`.toLowerCase();
        if (!txt.includes(search)) return false;
      }
      return true;
    }).map(b => {
      const book = getBookById(b.bookId);
      const member = getMemberById(b.memberId);
      const branchObj = getBranchById(b.branchId);
      const actions = [];
      if (['borrowed','overdue'].includes(b.status) && hasPermission('booking.return'))
        actions.push(`<button class="btn btn-success btn-xs" data-return="${b.id}">↩️ Return</button>`);
      if (['borrowed','reserved'].includes(b.status) && hasPermission('booking.extend'))
        actions.push(`<button class="btn btn-info btn-xs" data-extend="${b.id}">📅 Extend</button>`);
      if (['reserved','borrowed'].includes(b.status) && hasPermission('booking.cancel'))
        actions.push(`<button class="btn btn-warning btn-xs" data-cancel="${b.id}">🚫 Cancel</button>`);
      if (hasPermission('booking.update'))
        actions.push(`<button class="btn btn-outline btn-xs" data-edit="${b.id}">✏️ Edit</button>`);
      if (hasPermission('booking.delete'))
        actions.push(`<button class="btn btn-danger btn-xs" data-delete="${b.id}">🗑</button>`);
      return {
        id: `<code>${escapeHtml(b.id)}</code>`,
        book: escapeHtml(book?.title || '—'),
        member: escapeHtml(member?.fullName || '—'),
        branch: escapeHtml(branchObj?.name || '—'),
        bookingDate: fmtDate(b.bookingDate),
        dueDate: fmtDate(b.dueDate),
        returnDate: fmtDate(b.returnDate),
        status: statusBadge(b.status),
        actions: `<div class="table-actions">${actions.join('')}</div>`
      };
    });
    document.getElementById('bookingsTable').innerHTML = renderTable({
      columns: [
        { key: 'id', label: 'Booking ID' }, { key: 'book', label: 'Book' },
        { key: 'member', label: 'Member' }, { key: 'branch', label: 'Branch' },
        { key: 'bookingDate', label: 'Booking Date' }, { key: 'dueDate', label: 'Due Date' },
        { key: 'returnDate', label: 'Return Date' }, { key: 'status', label: 'Status' },
        { key: 'actions', label: 'Actions' }
      ],
      rows
    });
    document.querySelectorAll('[data-return]').forEach(b => b.addEventListener('click', () => returnBooking(b.dataset.return)));
    document.querySelectorAll('[data-extend]').forEach(b => b.addEventListener('click', () => extendBooking(b.dataset.extend)));
    document.querySelectorAll('[data-cancel]').forEach(b => b.addEventListener('click', () => cancelBooking(b.dataset.cancel)));
    document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openBookingForm(b.dataset.edit)));
    document.querySelectorAll('[data-delete]').forEach(b => b.addEventListener('click', () => deleteBooking(b.dataset.delete)));
  }
  ['pageSearch','bookingStatus','bookingBranch'].forEach(id => document.getElementById(id).addEventListener('input', refresh));
  refresh();
}

function openBookingForm(id) {
  const editing = id ? DB.bookings.find(b => b.id === id) : null;
  const branches = getVisibleBranchesForCurrentUser();
  const books = getVisibleBooksForCurrentUser();
  const dueDays = SETTINGS.defaultDueDays || 14;

  const fields = [
    { name: 'bookId', label: 'Book', type: 'select', value: editing?.bookId, required: true,
      options: books.map(b => ({ value: b.id, label: `${b.title}` })) },
    { name: 'memberId', label: 'Member', type: 'select', value: editing?.memberId, required: true,
      options: DB.members.filter(m => m.status === 'active').map(m => ({ value: m.id, label: `${m.fullName} (${m.membershipNumber})` })) },
    { name: 'branchId', label: 'Branch', type: 'select', value: editing?.branchId || branches[0]?.id, required: true,
      options: branches.map(b => ({ value: b.id, label: b.name })) },
    { name: 'bookingDate', label: 'Booking Date', type: 'date', value: editing?.bookingDate || today(), required: true },
    { name: 'dueDate', label: 'Due Date', type: 'date', value: editing?.dueDate || addDays(today(), dueDays), required: true },
    { name: 'status', label: 'Status', type: 'select', value: editing?.status || 'borrowed',
      options: [
        { value: 'reserved', label: 'Reserved' }, { value: 'borrowed', label: 'Borrowed' },
        { value: 'returned', label: 'Returned' }, { value: 'overdue', label: 'Overdue' },
        { value: 'cancelled', label: 'Cancelled' }
      ] },
    { name: 'notes', label: 'Notes', type: 'textarea', value: editing?.notes, fullRow: true }
  ];
  openModal({
    title: editing ? `Edit Booking — ${editing.id}` : 'Create Booking',
    body: buildForm(fields),
    onSubmit: () => submitBookingForm(editing?.id)
  });
}

function submitBookingForm(editingId) {
  const data = collectForm();
  if (!data.bookId || !data.memberId || !data.branchId)
    return showToast('Validation', 'All required fields must be filled.', 'error');

  const stock = getStockFor(data.bookId, data.branchId);
  if (editingId) {
    const b = DB.bookings.find(x => x.id === editingId);
    const oldStatus = b.status;
    Object.assign(b, { bookId: data.bookId, memberId: data.memberId, branchId: data.branchId,
      bookingDate: data.bookingDate, dueDate: data.dueDate, status: data.status, notes: data.notes });
    // adjust stock based on transitions
    if (oldStatus !== 'returned' && data.status === 'returned') {
      b.returnDate = today();
      if (stock) { stock.borrowed = Math.max(0, stock.borrowed - 1); stock.available++; }
      addStockMovement(b.bookId, null, b.branchId, 'return', 1, `Returned booking ${b.id}`);
    }
    addActivityLog('booking_created', `Updated booking ${b.id}`);
    showToast('Updated', `Booking ${b.id} was updated.`, 'success');
  } else {
    if (!stock || stock.available <= 0)
      return showToast('Stock', 'No stock available for this book at the selected branch.', 'error');

    const id = nextId('BO', DB.bookings);
    DB.bookings.push({ id, bookId: data.bookId, memberId: data.memberId, branchId: data.branchId,
      bookingDate: data.bookingDate, dueDate: data.dueDate, returnDate: null,
      status: data.status || 'borrowed', notes: data.notes || '' });
    if ((data.status || 'borrowed') === 'borrowed') {
      stock.available--; stock.borrowed++;
      addStockMovement(data.bookId, data.branchId, null, 'booking', 1, `New booking ${id}`);
    } else if (data.status === 'reserved') {
      stock.available--; stock.reserved++;
    }
    addActivityLog('booking_created', `Created booking ${id}`);
    showToast('Created', `Booking ${id} created.`, 'success');
  }
  saveDB();
  closeModal();
  renderBookingsPage();
}

function returnBooking(id) {
  const b = DB.bookings.find(x => x.id === id);
  if (!b) return;
  confirmModal({
    title: 'Mark as returned?', message: `Booking ${b.id} will be marked as returned and stock restored.`,
    danger: false, okText: 'Mark Returned',
    onOk: () => {
      const stock = getStockFor(b.bookId, b.branchId);
      if (stock) {
        if (b.status === 'borrowed' || b.status === 'overdue') stock.borrowed = Math.max(0, stock.borrowed - 1);
        if (b.status === 'reserved') stock.reserved = Math.max(0, stock.reserved - 1);
        stock.available++;
      }
      b.status = 'returned';
      b.returnDate = today();
      addStockMovement(b.bookId, null, b.branchId, 'return', 1, `Returned booking ${b.id}`);
      addActivityLog('booking_created', `Marked booking ${b.id} as returned`);
      saveDB();
      showToast('Returned', `Booking ${b.id} returned successfully.`, 'success');
      renderBookingsPage();
    }
  });
}

function extendBooking(id) {
  const b = DB.bookings.find(x => x.id === id);
  if (!b) return;
  openModal({
    title: `Extend Booking ${b.id}`,
    body: buildForm([
      { name: 'dueDate', label: 'New Due Date', type: 'date', value: addDays(b.dueDate, 7), required: true }
    ], 'full'),
    onSubmit: () => {
      const data = collectForm();
      if (!data.dueDate) return showToast('Validation', 'Due date required.', 'error');
      b.dueDate = data.dueDate;
      if (b.status === 'overdue') b.status = 'borrowed';
      addActivityLog('booking_created', `Extended booking ${b.id} to ${data.dueDate}`);
      saveDB();
      showToast('Extended', `Due date updated to ${data.dueDate}.`, 'success');
      closeModal();
      renderBookingsPage();
    }
  });
}

function cancelBooking(id) {
  const b = DB.bookings.find(x => x.id === id);
  if (!b) return;
  confirmModal({
    title: 'Cancel booking?', message: `Booking ${b.id} will be cancelled and stock restored.`,
    onOk: () => {
      const stock = getStockFor(b.bookId, b.branchId);
      if (stock) {
        if (b.status === 'borrowed') { stock.borrowed = Math.max(0, stock.borrowed - 1); stock.available++; }
        if (b.status === 'reserved') { stock.reserved = Math.max(0, stock.reserved - 1); stock.available++; }
      }
      b.status = 'cancelled';
      addActivityLog('booking_created', `Cancelled booking ${b.id}`);
      saveDB();
      showToast('Cancelled', `Booking ${b.id} cancelled.`, 'success');
      renderBookingsPage();
    }
  });
}

function deleteBooking(id) {
  const b = DB.bookings.find(x => x.id === id);
  if (!b) return;
  confirmModal({
    title: 'Delete booking record?', message: 'This permanently removes the booking record.',
    onOk: () => {
      DB.bookings = DB.bookings.filter(x => x.id !== id);
      saveDB();
      showToast('Deleted', `Booking ${id} deleted.`, 'success');
      renderBookingsPage();
    }
  });
}

window.renderBookingsPage = renderBookingsPage;
