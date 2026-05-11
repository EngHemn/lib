
function renderTranslatorsPage() {
  if (!hasPermission('translator.view')) return renderAccessDenied();

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div><h2>Translators</h2><p>Manage translators across multiple languages.</p></div>
      ${hasPermission('translator.create') ? `<button class="btn btn-primary" id="translatorAdd">➕ Add Translator</button>` : ''}
    </div>
    <div class="table-wrap">
      <div class="table-toolbar">
        <div class="search-box" style="max-width:280px;">
          <span class="search-icon">🔍</span>
          <input id="pageSearch" placeholder="Search translators..." />
        </div>
        <select id="translatorStatus">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>
      <div id="translatorsTable"></div>
    </div>
  `;
  if (document.getElementById('translatorAdd'))
    document.getElementById('translatorAdd').addEventListener('click', () => openTranslatorForm(null));

  function refresh() {
    const search = document.getElementById('pageSearch').value.trim().toLowerCase();
    const status = document.getElementById('translatorStatus').value;
    const rows = DB.translators.filter(t => {
      if (status && t.status !== status) return false;
      if (search && !`${t.name} ${t.nationality||''} ${t.language||''}`.toLowerCase().includes(search)) return false;
      return true;
    }).map(t => {
      const count = DB.books.filter(b => b.translatorId === t.id).length;
      const actions = [];
      actions.push(`<button class="btn btn-info btn-xs" data-view="${t.id}">👁 View</button>`);
      if (hasPermission('translator.update')) actions.push(`<button class="btn btn-outline btn-xs" data-edit="${t.id}">✏️ Edit</button>`);
      if (hasPermission('translator.delete')) actions.push(`<button class="btn btn-danger btn-xs" data-delete="${t.id}">🗑 Delete</button>`);
      return {
        id: `<code>${escapeHtml(t.id)}</code>`,
        name: `<strong>${escapeHtml(t.name)}</strong>`,
        language: escapeHtml(t.language || '—'),
        nationality: escapeHtml(t.nationality || '—'),
        books: `<span class="badge badge-primary">${count}</span>`,
        status: statusBadge(t.status),
        actions: `<div class="table-actions">${actions.join('')}</div>`
      };
    });
    document.getElementById('translatorsTable').innerHTML = renderTable({
      columns: [
        { key: 'id', label: 'ID' }, { key: 'name', label: 'Name' },
        { key: 'language', label: 'Language' }, { key: 'nationality', label: 'Nationality' },
        { key: 'books', label: 'Translated Books' }, { key: 'status', label: 'Status' },
        { key: 'actions', label: 'Actions' }
      ],
      rows
    });
    document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => viewTranslator(b.dataset.view)));
    document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openTranslatorForm(b.dataset.edit)));
    document.querySelectorAll('[data-delete]').forEach(b => b.addEventListener('click', () => deleteTranslator(b.dataset.delete)));
  }
  document.getElementById('pageSearch').addEventListener('input', refresh);
  document.getElementById('translatorStatus').addEventListener('change', refresh);
  refresh();
}

function openTranslatorForm(id) {
  const editing = id ? getTranslatorById(id) : null;
  const fields = [
    { name: 'name', label: 'Translator Name', value: editing?.name, required: true },
    { name: 'language', label: 'Language Pair', value: editing?.language, placeholder: 'Kurdish ⇄ English' },
    { name: 'nationality', label: 'Nationality', value: editing?.nationality },
    { name: 'status', label: 'Status', type: 'select', value: editing?.status || 'active',
      options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] },
    { name: 'biography', label: 'Biography', type: 'textarea', value: editing?.biography, fullRow: true }
  ];
  openModal({
    title: editing ? `Edit Translator — ${editing.name}` : 'Add Translator',
    body: buildForm(fields),
    onSubmit: () => {
      const data = collectForm();
      if (!data.name?.trim()) return showToast('Validation', 'Name is required.', 'error');
      if (editing) Object.assign(editing, { name: data.name.trim(), language: data.language?.trim(), nationality: data.nationality?.trim(), biography: data.biography?.trim(), status: data.status });
      else DB.translators.push({ id: nextId('T', DB.translators), name: data.name.trim(),
        language: data.language?.trim() || '', nationality: data.nationality?.trim() || '',
        biography: data.biography?.trim() || '', status: data.status || 'active' });
      saveDB();
      showToast(editing ? 'Updated' : 'Added', `Translator "${data.name}" saved.`, 'success');
      closeModal(); renderTranslatorsPage();
    }
  });
}

function viewTranslator(id) {
  const t = getTranslatorById(id);
  if (!t) return;
  const books = DB.books.filter(b => b.translatorId === id);
  openModal({
    title: `Translator — ${t.name}`,
    body: `
      <dl class="detail-grid">
        <dt>Name</dt><dd>${escapeHtml(t.name)}</dd>
        <dt>Language</dt><dd>${escapeHtml(t.language||'—')}</dd>
        <dt>Nationality</dt><dd>${escapeHtml(t.nationality||'—')}</dd>
        <dt>Status</dt><dd>${statusBadge(t.status)}</dd>
      </dl>
      <div class="mt-16"><strong>Biography:</strong><p class="muted">${escapeHtml(t.biography||'No biography.')}</p></div>
      <div class="card mt-16" style="background:var(--surface-alt);">
        <div class="card-title">Translated Books (${books.length})</div>
        ${books.length ? books.map(b=>`<div>📘 ${escapeHtml(b.title)}</div>`).join('') : '<p class="muted">No books.</p>'}
      </div>
    `,
    footer: '<button class="btn btn-outline" data-close-modal>Close</button>'
  });
  document.querySelectorAll('[data-close-modal]').forEach(el => el.addEventListener('click', closeModal));
}

function deleteTranslator(id) {
  const t = getTranslatorById(id);
  if (!t) return;
  confirmModal({
    title: `Delete translator "${t.name}"?`,
    message: 'Books linked to this translator will keep referencing it. Continue?',
    onOk: () => {
      DB.translators = DB.translators.filter(x => x.id !== id);
      DB.books.forEach(b => { if (b.translatorId === id) b.translatorId = null; });
      saveDB();
      showToast('Deleted', `Translator "${t.name}" removed.`, 'success');
      renderTranslatorsPage();
    }
  });
}

window.renderTranslatorsPage = renderTranslatorsPage;
