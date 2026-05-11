/* ============================================================
   BookHive — Members Page
   ============================================================ */

function renderMembersPage() {
  if (!hasPermission('member.view')) return renderAccessDenied();

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div><h2>Members</h2><p>Library members and their borrowing activity.</p></div>
      ${hasPermission('member.create') ? `<button class="btn btn-primary" id="memberAdd">➕ Add Member</button>` : ''}
    </div>
    <div class="table-wrap">
      <div class="table-toolbar">
        <div class="search-box" style="max-width:280px;">
          <span class="search-icon">🔍</span>
          <input id="pageSearch" placeholder="Search by name/email/phone..." />
        </div>
        <select id="memberStatus">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>
      <div id="membersTable"></div>
    </div>
  `;
  if (document.getElementById('memberAdd'))
    document.getElementById('memberAdd').addEventListener('click', () => openMemberForm(null));

  function refresh() {
    const search = document.getElementById('pageSearch').value.trim().toLowerCase();
    const status = document.getElementById('memberStatus').value;
    const rows = DB.members.filter(m => {
      if (status && m.status !== status) return false;
      if (search && !`${m.fullName} ${m.email} ${m.phone} ${m.membershipNumber}`.toLowerCase().includes(search)) return false;
      return true;
    }).map(m => {
      const activeBookings = DB.bookings.filter(b => b.memberId === m.id && ['borrowed','reserved','overdue'].includes(b.status)).length;
      const actions = [];
      actions.push(`<button class="btn btn-info btn-xs" data-view="${m.id}">👁 View</button>`);
      if (hasPermission('member.update')) actions.push(`<button class="btn btn-outline btn-xs" data-edit="${m.id}">✏️ Edit</button>`);
      if (hasPermission('member.delete')) actions.push(`<button class="btn btn-danger btn-xs" data-delete="${m.id}">🗑 Delete</button>`);
      return {
        id: `<code>${escapeHtml(m.id)}</code>`,
        name: `<strong>${escapeHtml(m.fullName)}</strong>`,
        email: escapeHtml(m.email),
        phone: escapeHtml(m.phone),
        memb: `<span class="badge badge-primary">${escapeHtml(m.membershipNumber)}</span>`,
        reg: escapeHtml(m.registrationDate),
        active: `<span class="badge badge-${activeBookings?'info':'muted'}">${activeBookings}</span>`,
        status: statusBadge(m.status),
        actions: `<div class="table-actions">${actions.join('')}</div>`
      };
    });
    document.getElementById('membersTable').innerHTML = renderTable({
      columns: [
        { key: 'id', label: 'Member ID' }, { key: 'name', label: 'Full Name' },
        { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' },
        { key: 'memb', label: 'Membership #' }, { key: 'reg', label: 'Registration' },
        { key: 'active', label: 'Active Bookings' }, { key: 'status', label: 'Status' },
        { key: 'actions', label: 'Actions' }
      ],
      rows
    });
    document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => viewMember(b.dataset.view)));
    document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openMemberForm(b.dataset.edit)));
    document.querySelectorAll('[data-delete]').forEach(b => b.addEventListener('click', () => deleteMember(b.dataset.delete)));
  }
  document.getElementById('pageSearch').addEventListener('input', refresh);
  document.getElementById('memberStatus').addEventListener('change', refresh);
  refresh();
}

function openMemberForm(id) {
  const editing = id ? getMemberById(id) : null;
  const fields = [
    { name: 'fullName', label: 'Full Name', value: editing?.fullName, required: true },
    { name: 'email', label: 'Email', type: 'email', value: editing?.email, required: true },
    { name: 'phone', label: 'Phone', value: editing?.phone, required: true },
    { name: 'membershipNumber', label: 'Membership Number', value: editing?.membershipNumber, placeholder: 'LIB-YYYY-####' },
    { name: 'registrationDate', label: 'Registration Date', type: 'date', value: editing?.registrationDate || today() },
    { name: 'status', label: 'Status', type: 'select', value: editing?.status || 'active',
      options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] },
    { name: 'address', label: 'Address', type: 'textarea', value: editing?.address, fullRow: true }
  ];
  openModal({
    title: editing ? `Edit Member — ${editing.fullName}` : 'Add Member',
    body: buildForm(fields),
    onSubmit: () => {
      const data = collectForm();
      if (!data.fullName?.trim()) return showToast('Validation', 'Full name is required.', 'error');
      if (!data.email || !validateEmail(data.email)) return showToast('Validation', 'Valid email required.', 'error');
      if (!data.phone?.trim()) return showToast('Validation', 'Phone is required.', 'error');
      const memNum = data.membershipNumber?.trim() || `LIB-${new Date().getFullYear()}-${String(DB.members.length + 1).padStart(4,'0')}`;
      if (editing) Object.assign(editing, { fullName: data.fullName.trim(), email: data.email.trim(),
        phone: data.phone.trim(), membershipNumber: memNum, address: data.address?.trim(),
        registrationDate: data.registrationDate, status: data.status });
      else DB.members.push({ id: nextId('M', DB.members), fullName: data.fullName.trim(),
        email: data.email.trim(), phone: data.phone.trim(), membershipNumber: memNum,
        address: data.address?.trim() || '', registrationDate: data.registrationDate || today(),
        status: data.status || 'active' });
      saveDB();
      showToast(editing ? 'Updated' : 'Added', `Member "${data.fullName}" saved.`, 'success');
      closeModal(); renderMembersPage();
    }
  });
}

function viewMember(id) {
  const m = getMemberById(id);
  if (!m) return;
  const bookings = DB.bookings.filter(b => b.memberId === id);
  const active = bookings.filter(b => ['borrowed','reserved','overdue'].includes(b.status));
  const history = bookings.filter(b => ['returned','cancelled'].includes(b.status));
  const lateReturns = bookings.filter(b => b.status === 'returned' && b.returnDate && b.dueDate && b.returnDate > b.dueDate);

  openModal({
    title: `Member — ${m.fullName}`,
    body: `
      <dl class="detail-grid">
        <dt>Full Name</dt><dd>${escapeHtml(m.fullName)}</dd>
        <dt>Email</dt><dd>${escapeHtml(m.email)}</dd>
        <dt>Phone</dt><dd>${escapeHtml(m.phone)}</dd>
        <dt>Membership #</dt><dd>${escapeHtml(m.membershipNumber)}</dd>
        <dt>Address</dt><dd>${escapeHtml(m.address || '—')}</dd>
        <dt>Registered</dt><dd>${escapeHtml(m.registrationDate)}</dd>
        <dt>Status</dt><dd>${statusBadge(m.status)}</dd>
      </dl>

      <div class="card mt-16" style="background:var(--surface-alt);">
        <div class="card-title">Active Bookings (${active.length})</div>
        ${active.length ? `
          <table class="table"><thead><tr><th>Book</th><th>Booked</th><th>Due</th><th>Status</th></tr></thead>
          <tbody>${active.map(b=>`<tr>
            <td>${escapeHtml(getBookById(b.bookId)?.title||'—')}</td>
            <td>${fmtDate(b.bookingDate)}</td><td>${fmtDate(b.dueDate)}</td>
            <td>${statusBadge(b.status)}</td>
          </tr>`).join('')}</tbody></table>
        ` : '<p class="muted">No active bookings.</p>'}
      </div>

      <div class="card mt-16" style="background:var(--surface-alt);">
        <div class="card-title">Borrowing History (${history.length})</div>
        ${history.length ? `
          <table class="table"><thead><tr><th>Book</th><th>Booked</th><th>Returned</th><th>Status</th></tr></thead>
          <tbody>${history.map(b=>`<tr>
            <td>${escapeHtml(getBookById(b.bookId)?.title||'—')}</td>
            <td>${fmtDate(b.bookingDate)}</td><td>${fmtDate(b.returnDate)}</td>
            <td>${statusBadge(b.status)}</td>
          </tr>`).join('')}</tbody></table>
        ` : '<p class="muted">No history yet.</p>'}
      </div>

      <div class="card mt-16" style="background:var(--surface-alt);">
        <div class="card-title">Late Returns (${lateReturns.length})</div>
        ${lateReturns.length ? lateReturns.map(b=>`
          <div>📕 ${escapeHtml(getBookById(b.bookId)?.title||'—')} — due ${fmtDate(b.dueDate)}, returned ${fmtDate(b.returnDate)}</div>
        `).join('') : '<p class="muted">Always on time! 🎉</p>'}
      </div>
    `,
    size: 'lg',
    footer: '<button class="btn btn-outline" data-close-modal>Close</button>'
  });
  document.querySelectorAll('[data-close-modal]').forEach(el => el.addEventListener('click', closeModal));
}

function deleteMember(id) {
  const m = getMemberById(id);
  if (!m) return;
  const active = DB.bookings.some(b => b.memberId === id && ['borrowed','reserved','overdue'].includes(b.status));
  if (active) return showToast('Cannot delete', 'Member has active bookings.', 'error');
  confirmModal({
    title: `Delete member "${m.fullName}"?`,
    message: 'This cannot be undone.',
    onOk: () => {
      DB.members = DB.members.filter(x => x.id !== id);
      saveDB();
      showToast('Deleted', `Member "${m.fullName}" removed.`, 'success');
      renderMembersPage();
    }
  });
}

window.renderMembersPage = renderMembersPage;
