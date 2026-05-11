/* ============================================================
   BookHive — Categories Page
   ============================================================ */

function renderCategoriesPage() {
  if (!hasPermission('category.view')) return renderAccessDenied();

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div><h2>Categories</h2><p>Organize books into clear categories.</p></div>
      ${hasPermission('category.create') ? `<button class="btn btn-primary" id="categoryAdd">➕ Add Category</button>` : ''}
    </div>

    <div class="grid grid-3" id="categoryGrid"></div>

    <div class="table-wrap mt-24">
      <div class="table-toolbar">
        <div class="search-box" style="max-width:280px;">
          <span class="search-icon">🔍</span>
          <input id="pageSearch" placeholder="Search categories..." />
        </div>
        <select id="categoryStatus">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>
      <div id="categoriesTable"></div>
    </div>
  `;

  if (document.getElementById('categoryAdd'))
    document.getElementById('categoryAdd').addEventListener('click', () => openCategoryForm(null));

  function refreshCards() {
    document.getElementById('categoryGrid').innerHTML = DB.categories.map(c => {
      const count = DB.books.filter(b => b.categoryId === c.id).length;
      return `
        <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <div style="font-size:15px;font-weight:700;color:var(--heading);">${escapeHtml(c.name)}</div>
            <div class="muted small" style="margin-top:4px;">${escapeHtml(c.description || '')}</div>
          </div>
          <div style="text-align:right;">
            <div class="stat-value" style="font-size:22px;color:var(--primary);">${count}</div>
            <div class="muted small">books</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function refresh() {
    const search = document.getElementById('pageSearch').value.trim().toLowerCase();
    const status = document.getElementById('categoryStatus').value;
    const rows = DB.categories.filter(c => {
      if (status && c.status !== status) return false;
      if (search && !`${c.name} ${c.description||''}`.toLowerCase().includes(search)) return false;
      return true;
    }).map(c => {
      const count = DB.books.filter(b => b.categoryId === c.id).length;
      const actions = [];
      if (hasPermission('category.update')) actions.push(`<button class="btn btn-outline btn-xs" data-edit="${c.id}">✏️ Edit</button>`);
      if (hasPermission('category.delete')) actions.push(`<button class="btn btn-danger btn-xs" data-delete="${c.id}">🗑 Delete</button>`);
      return {
        id: `<code>${escapeHtml(c.id)}</code>`,
        name: `<strong>${escapeHtml(c.name)}</strong>`,
        description: escapeHtml(c.description || '—'),
        books: `<span class="badge badge-primary">${count}</span>`,
        status: statusBadge(c.status),
        actions: `<div class="table-actions">${actions.join('')}</div>`
      };
    });
    document.getElementById('categoriesTable').innerHTML = renderTable({
      columns: [
        { key: 'id', label: 'ID' }, { key: 'name', label: 'Name' },
        { key: 'description', label: 'Description' }, { key: 'books', label: 'Total Books' },
        { key: 'status', label: 'Status' }, { key: 'actions', label: 'Actions' }
      ],
      rows
    });
    document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openCategoryForm(b.dataset.edit)));
    document.querySelectorAll('[data-delete]').forEach(b => b.addEventListener('click', () => deleteCategory(b.dataset.delete)));
  }
  document.getElementById('pageSearch').addEventListener('input', refresh);
  document.getElementById('categoryStatus').addEventListener('change', refresh);
  refreshCards(); refresh();
}

function openCategoryForm(id) {
  const editing = id ? getCategoryById(id) : null;
  const fields = [
    { name: 'name', label: 'Category Name', value: editing?.name, required: true },
    { name: 'status', label: 'Status', type: 'select', value: editing?.status || 'active',
      options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] },
    { name: 'description', label: 'Description', type: 'textarea', value: editing?.description, fullRow: true }
  ];
  openModal({
    title: editing ? `Edit Category — ${editing.name}` : 'Add Category',
    body: buildForm(fields),
    onSubmit: () => {
      const data = collectForm();
      if (!data.name?.trim()) return showToast('Validation', 'Name is required.', 'error');
      if (editing) Object.assign(editing, { name: data.name.trim(), description: data.description?.trim(), status: data.status });
      else DB.categories.push({ id: nextId('C', DB.categories), name: data.name.trim(),
        description: data.description?.trim() || '', status: data.status || 'active' });
      saveDB();
      showToast(editing ? 'Updated' : 'Added', `Category "${data.name}" saved.`, 'success');
      closeModal(); renderCategoriesPage();
    }
  });
}

function deleteCategory(id) {
  const c = getCategoryById(id);
  if (!c) return;
  if (DB.books.some(b => b.categoryId === id))
    return showToast('Cannot delete', 'This category has linked books.', 'error');
  confirmModal({
    title: `Delete category "${c.name}"?`,
    message: 'This cannot be undone.',
    onOk: () => {
      DB.categories = DB.categories.filter(x => x.id !== id);
      saveDB();
      showToast('Deleted', `Category "${c.name}" removed.`, 'success');
      renderCategoriesPage();
    }
  });
}

window.renderCategoriesPage = renderCategoriesPage;
