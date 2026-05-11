/* ============================================================
   BookHive — Authors Page
   ============================================================ */

function renderAuthorsPage() {
  if (!hasPermission('author.view')) return renderAccessDenied();

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div><h2>Authors</h2><p>Manage authors and their biographies.</p></div>
      ${hasPermission('author.create') ? `<button class="btn btn-primary" id="authorAdd">➕ Add Author</button>` : ''}
    </div>
    <div class="table-wrap">
      <div class="table-toolbar">
        <div class="search-box" style="max-width:280px;">
          <span class="search-icon">🔍</span>
          <input id="pageSearch" placeholder="Search authors..." />
        </div>
        <select id="authorStatus">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>
      <div id="authorsTable"></div>
    </div>
  `;
  if (document.getElementById('authorAdd'))
    document.getElementById('authorAdd').addEventListener('click', () => openAuthorForm(null));

  function refresh() {
    const search = document.getElementById('pageSearch').value.trim().toLowerCase();
    const status = document.getElementById('authorStatus').value;
    const rows = DB.authors.filter(a => {
      if (status && a.status !== status) return false;
      if (search && !`${a.name} ${a.nationality||''}`.toLowerCase().includes(search)) return false;
      return true;
    }).map(a => {
      const booksCount = DB.books.filter(b => b.authorId === a.id).length;
      const actions = [];
      actions.push(`<button class="btn btn-info btn-xs" data-view="${a.id}">👁 View</button>`);
      if (hasPermission('author.update')) actions.push(`<button class="btn btn-outline btn-xs" data-edit="${a.id}">✏️ Edit</button>`);
      if (hasPermission('author.delete')) actions.push(`<button class="btn btn-danger btn-xs" data-delete="${a.id}">🗑 Delete</button>`);
      return {
        id: `<code>${escapeHtml(a.id)}</code>`,
        name: `<strong>${escapeHtml(a.name)}</strong>`,
        nationality: escapeHtml(a.nationality || '—'),
        dob: escapeHtml(a.dateOfBirth || '—'),
        books: `<span class="badge badge-primary">${booksCount}</span>`,
        status: statusBadge(a.status),
        actions: `<div class="table-actions">${actions.join('')}</div>`
      };
    });
    document.getElementById('authorsTable').innerHTML = renderTable({
      columns: [
        { key: 'id', label: 'ID' }, { key: 'name', label: 'Name' },
        { key: 'nationality', label: 'Nationality' }, { key: 'dob', label: 'Date of Birth' },
        { key: 'books', label: 'Books Count' }, { key: 'status', label: 'Status' },
        { key: 'actions', label: 'Actions' }
      ],
      rows
    });
    document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => viewAuthor(b.dataset.view)));
    document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openAuthorForm(b.dataset.edit)));
    document.querySelectorAll('[data-delete]').forEach(b => b.addEventListener('click', () => deleteAuthor(b.dataset.delete)));
  }
  document.getElementById('pageSearch').addEventListener('input', refresh);
  document.getElementById('authorStatus').addEventListener('change', refresh);
  refresh();
}

function openAuthorForm(id) {
  const editing = id ? getAuthorById(id) : null;
  const fields = [
    { name: 'name', label: 'Author Name', value: editing?.name, required: true },
    { name: 'nationality', label: 'Nationality', value: editing?.nationality },
    { name: 'dateOfBirth', label: 'Date of Birth', type: 'date', value: editing?.dateOfBirth },
    { name: 'status', label: 'Status', type: 'select', value: editing?.status || 'active',
      options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] },
    { name: 'biography', label: 'Biography', type: 'textarea', value: editing?.biography, fullRow: true }
  ];
  openModal({
    title: editing ? `Edit Author — ${editing.name}` : 'Add Author',
    body: buildForm(fields),
    onSubmit: () => {
      const data = collectForm();
      if (!data.name?.trim()) return showToast('Validation', 'Name is required.', 'error');
      if (editing) Object.assign(editing, { name: data.name.trim(), nationality: data.nationality?.trim(), dateOfBirth: data.dateOfBirth, biography: data.biography?.trim(), status: data.status });
      else DB.authors.push({ id: nextId('A', DB.authors), name: data.name.trim(),
        nationality: data.nationality?.trim() || '', dateOfBirth: data.dateOfBirth || '',
        biography: data.biography?.trim() || '', status: data.status || 'active' });
      saveDB();
      showToast(editing ? 'Updated' : 'Added', `Author "${data.name}" saved.`, 'success');
      closeModal(); renderAuthorsPage();
    }
  });
}

function viewAuthor(id) {
  const a = getAuthorById(id);
  if (!a) return;
  const books = DB.books.filter(b => b.authorId === id);
  openModal({
    title: `Author — ${a.name}`,
    body: `
      <dl class="detail-grid">
        <dt>Name</dt><dd>${escapeHtml(a.name)}</dd>
        <dt>Nationality</dt><dd>${escapeHtml(a.nationality||'—')}</dd>
        <dt>Date of Birth</dt><dd>${escapeHtml(a.dateOfBirth||'—')}</dd>
        <dt>Status</dt><dd>${statusBadge(a.status)}</dd>
      </dl>
      <div class="mt-16"><strong>Biography:</strong><p class="muted">${escapeHtml(a.biography||'No biography.')}</p></div>
      <div class="card mt-16" style="background:var(--surface-alt);">
        <div class="card-title">Books (${books.length})</div>
        ${books.length ? books.map(b=>`<div>📘 ${escapeHtml(b.title)} — ${escapeHtml(b.isbn)}</div>`).join('') : '<p class="muted">No books.</p>'}
      </div>
    `,
    footer: '<button class="btn btn-outline" data-close-modal>Close</button>'
  });
  document.querySelectorAll('[data-close-modal]').forEach(el => el.addEventListener('click', closeModal));
}

function deleteAuthor(id) {
  const a = getAuthorById(id);
  if (!a) return;
  if (DB.books.some(b => b.authorId === id))
    return showToast('Cannot delete', 'This author has linked books.', 'error');
  confirmModal({
    title: `Delete author "${a.name}"?`,
    message: 'This cannot be undone.',
    onOk: () => {
      DB.authors = DB.authors.filter(x => x.id !== id);
      saveDB();
      showToast('Deleted', `Author "${a.name}" removed.`, 'success');
      renderAuthorsPage();
    }
  });
}

window.renderAuthorsPage = renderAuthorsPage;
