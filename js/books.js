/* ============================================================
   BookHive — Books Management
   ============================================================ */

function renderBooksPage() {
  if (!hasPermission('book.view')) return renderAccessDenied();
  const visibleBooks = getVisibleBooksForCurrentUser();
  const visibleBranches = getVisibleBranchesForCurrentUser();

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div>
        <h2>Books</h2>
        <p>Manage your book catalogue across all branches.</p>
      </div>
      ${hasPermission('book.create') ? `<button class="btn btn-primary" id="bookAddBtn">➕ Add Book</button>` : ''}
    </div>

    <div class="table-wrap">
      <div class="table-toolbar">
        <div class="search-box" style="max-width:260px;">
          <span class="search-icon">🔍</span>
          <input id="pageSearch" placeholder="Search title/ISBN..." />
        </div>
        <select id="bookCategoryFilter">
          <option value="">All Categories</option>
          ${DB.categories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('')}
        </select>
        <select id="bookAuthorFilter">
          <option value="">All Authors</option>
          ${DB.authors.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('')}
        </select>
        <select id="bookTranslatorFilter">
          <option value="">All Translators</option>
          ${DB.translators.map(t => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join('')}
        </select>
        <select id="bookBranchFilter">
          <option value="">All Branches</option>
          ${visibleBranches.map(b => `<option value="${b.id}">${escapeHtml(b.name)}</option>`).join('')}
        </select>
        <select id="bookStatusFilter">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>
      <div id="booksTable"></div>
    </div>
  `;

  if (document.getElementById('bookAddBtn'))
    document.getElementById('bookAddBtn').addEventListener('click', () => openBookForm(null));

  function refresh() {
    const search = document.getElementById('pageSearch').value.trim().toLowerCase();
    const cat = document.getElementById('bookCategoryFilter').value;
    const auth = document.getElementById('bookAuthorFilter').value;
    const trans = document.getElementById('bookTranslatorFilter').value;
    const branch = document.getElementById('bookBranchFilter').value;
    const status = document.getElementById('bookStatusFilter').value;

    const rows = visibleBooks.filter(b => {
      if (cat && b.categoryId !== cat) return false;
      if (auth && b.authorId !== auth) return false;
      if (trans && b.translatorId !== trans) return false;
      if (branch && b.branchId !== branch) return false;
      if (status && b.status !== status) return false;
      if (search) {
        const txt = `${b.title} ${b.isbn} ${getAuthorById(b.authorId)?.name||''}`.toLowerCase();
        if (!txt.includes(search)) return false;
      }
      return true;
    }).map(b => {
      const stock = getStockFor(b.id, b.branchId);
      const available = stock?.available || 0;
      const actions = [];
      actions.push(`<button class="btn btn-info btn-xs" data-view="${b.id}">👁 View</button>`);
      if (hasPermission('book.update')) actions.push(`<button class="btn btn-outline btn-xs" data-edit="${b.id}">✏️ Edit</button>`);
      if (hasPermission('book.delete')) actions.push(`<button class="btn btn-danger btn-xs" data-delete="${b.id}">🗑 Delete</button>`);
      return {
        id: `<code>${escapeHtml(b.id)}</code>`,
        cover: `<div class="book-cover">${b.cover || '📘'}</div>`,
        title: `<strong>${escapeHtml(b.title)}</strong><div class="muted small">${escapeHtml(b.language || '—')}</div>`,
        isbn: escapeHtml(b.isbn),
        author: escapeHtml(getAuthorById(b.authorId)?.name || '—'),
        translator: escapeHtml(getTranslatorById(b.translatorId)?.name || '—'),
        category: escapeHtml(getCategoryById(b.categoryId)?.name || '—'),
        branch: escapeHtml(getBranchById(b.branchId)?.name || '—'),
        price: `<strong>${fmtMoney(b.price)}</strong>`,
        copies: `<span class="badge badge-${available<5?'warning':'success'}">${available}</span>`,
        status: statusBadge(b.status),
        actions: `<div class="table-actions">${actions.join('')}</div>`
      };
    });

    document.getElementById('booksTable').innerHTML = renderTable({
      columns: [
        { key: 'id', label: 'ID' },
        { key: 'cover', label: 'Cover' },
        { key: 'title', label: 'Title' },
        { key: 'isbn', label: 'ISBN' },
        { key: 'author', label: 'Author' },
        { key: 'translator', label: 'Translator' },
        { key: 'category', label: 'Category' },
        { key: 'branch', label: 'Branch' },
        { key: 'price', label: 'Price' },
        { key: 'copies', label: 'Available' },
        { key: 'status', label: 'Status' },
        { key: 'actions', label: 'Actions' }
      ],
      rows
    });

    document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => viewBookDetails(b.dataset.view)));
    document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openBookForm(b.dataset.edit)));
    document.querySelectorAll('[data-delete]').forEach(b => b.addEventListener('click', () => deleteBook(b.dataset.delete)));
  }

  ['pageSearch','bookCategoryFilter','bookAuthorFilter','bookTranslatorFilter','bookBranchFilter','bookStatusFilter']
    .forEach(id => document.getElementById(id).addEventListener('input', refresh));

  refresh();
}

function openBookForm(bookId) {
  const editing = bookId ? getBookById(bookId) : null;
  const branches = getVisibleBranchesForCurrentUser();
  const fields = [
    { name: 'title', label: 'Title', value: editing?.title, required: true },
    { name: 'isbn', label: 'ISBN', value: editing?.isbn, required: true, placeholder: '978-...' },
    { name: 'authorId', label: 'Author', type: 'select', value: editing?.authorId, required: true,
      options: DB.authors.map(a => ({ value: a.id, label: a.name })) },
    { name: 'translatorId', label: 'Translator', type: 'select', value: editing?.translatorId || '',
      options: [{ value: '', label: '— None —' }, ...DB.translators.map(t => ({ value: t.id, label: t.name }))] },
    { name: 'categoryId', label: 'Category', type: 'select', value: editing?.categoryId, required: true,
      options: DB.categories.map(c => ({ value: c.id, label: c.name })) },
    { name: 'branchId', label: 'Branch', type: 'select', value: editing?.branchId || branches[0]?.id, required: true,
      options: branches.map(b => ({ value: b.id, label: b.name })) },
    { name: 'price', label: 'Price ($)', type: 'number', value: editing?.price, required: true, min: 0, step: 0.01 },
    { name: 'pages', label: 'Pages', type: 'number', value: editing?.pages || 0, min: 0 },
    { name: 'language', label: 'Language', value: editing?.language, placeholder: 'English / Kurdish' },
    { name: 'publicationDate', label: 'Publication Date', type: 'date', value: editing?.publicationDate },
    { name: 'shelfLocation', label: 'Shelf Location', value: editing?.shelfLocation, placeholder: 'A-12' },
    { name: 'cover', label: 'Cover Emoji', value: editing?.cover || '📘' },
    { name: 'description', label: 'Description', type: 'textarea', value: editing?.description, fullRow: true },
    { name: 'status', label: 'Status', type: 'select', value: editing?.status || 'active',
      options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] },
    !editing ? { name: 'initialStock', label: 'Initial Stock', type: 'number', value: 10, min: 0, help: 'Auto-creates a stock record.' } : null
  ].filter(Boolean);

  openModal({
    title: editing ? `Edit Book — ${editing.title}` : 'Add New Book',
    body: buildForm(fields), size: 'lg',
    onSubmit: () => submitBookForm(editing?.id)
  });
}

function submitBookForm(editingId) {
  const data = collectForm();
  if (!data.title?.trim()) return showToast('Validation', 'Title is required.', 'error');
  if (!data.isbn?.trim()) return showToast('Validation', 'ISBN is required.', 'error');
  if (!data.authorId) return showToast('Validation', 'Author is required.', 'error');
  if (!data.categoryId) return showToast('Validation', 'Category is required.', 'error');
  if (!data.branchId) return showToast('Validation', 'Branch is required.', 'error');
  const price = parseFloat(data.price);
  if (isNaN(price) || price < 0) return showToast('Validation', 'Price must be a positive number.', 'error');

  if (editingId) {
    const book = getBookById(editingId);
    Object.assign(book, {
      title: data.title.trim(), isbn: data.isbn.trim(), authorId: data.authorId,
      translatorId: data.translatorId || null, categoryId: data.categoryId,
      branchId: data.branchId, price, pages: parseInt(data.pages) || 0,
      language: data.language?.trim() || 'English', publicationDate: data.publicationDate || '',
      shelfLocation: data.shelfLocation?.trim() || '', cover: data.cover?.trim() || '📘',
      description: data.description?.trim() || '', status: data.status
    });
    addActivityLog('book_created', `Updated book "${book.title}"`);
    showToast('Updated', `Book "${book.title}" was updated.`, 'success');
  } else {
    const id = nextId('BK', DB.books);
    DB.books.push({
      id, title: data.title.trim(), isbn: data.isbn.trim(),
      authorId: data.authorId, translatorId: data.translatorId || null,
      categoryId: data.categoryId, branchId: data.branchId,
      price, pages: parseInt(data.pages) || 0,
      language: data.language?.trim() || 'English',
      publicationDate: data.publicationDate || today(),
      shelfLocation: data.shelfLocation?.trim() || '',
      cover: data.cover?.trim() || '📘',
      description: data.description?.trim() || '',
      status: data.status || 'active'
    });
    // Initial stock
    const qty = parseInt(data.initialStock) || 0;
    DB.stock.push({
      id: nextId('ST', DB.stock), bookId: id, branchId: data.branchId,
      available: qty, reserved: 0, borrowed: 0, sold: 0, event: 0, damaged: 0, lost: 0
    });
    if (qty > 0) {
      DB.stockMovements.unshift({
        id: nextId('SM', DB.stockMovements), bookId: id, fromBranchId: null,
        toBranchId: data.branchId, eventId: null, movementType: 'stock_in',
        quantity: qty, note: 'Initial stock for new book', createdBy: getCurrentUser()?.id, createdAt: now()
      });
    }
    addActivityLog('book_created', `Added new book "${data.title}" with ${qty} initial copies`);
    showToast('Created', `Book "${data.title}" was added.`, 'success');
  }
  saveDB();
  closeModal();
  renderBooksPage();
}

function deleteBook(id) {
  const book = getBookById(id);
  if (!book) return;
  const activeBookings = DB.bookings.filter(b => b.bookId === id && ['borrowed','reserved','overdue'].includes(b.status));
  if (activeBookings.length) {
    return showToast('Cannot delete', `Book has ${activeBookings.length} active booking(s).`, 'error');
  }
  confirmModal({
    title: `Delete book "${book.title}"?`,
    message: 'This will also remove stock records. Cannot be undone.',
    onOk: () => {
      DB.books = DB.books.filter(b => b.id !== id);
      DB.stock = DB.stock.filter(s => s.bookId !== id);
      addActivityLog('book_created', `Deleted book "${book.title}"`);
      saveDB();
      showToast('Deleted', `Book "${book.title}" removed.`, 'success');
      renderBooksPage();
    }
  });
}

function viewBookDetails(id) {
  const b = getBookById(id);
  if (!b) return;
  const author = getAuthorById(b.authorId);
  const translator = getTranslatorById(b.translatorId);
  const category = getCategoryById(b.categoryId);
  const branch = getBranchById(b.branchId);
  const stock = getStockFor(b.id, b.branchId);
  const bookings = DB.bookings.filter(bo => bo.bookId === b.id);
  const active = bookings.filter(bo => ['borrowed', 'reserved', 'overdue'].includes(bo.status));

  openModal({
    title: `Book Details — ${b.title}`,
    body: `
      <div style="display:grid;grid-template-columns:120px 1fr;gap:16px;">
        <div class="book-cover" style="width:120px;height:160px;font-size:48px;">${b.cover||'📘'}</div>
        <div>
          <h3 style="color:var(--heading);">${escapeHtml(b.title)}</h3>
          <p class="muted">${escapeHtml(b.description || 'No description.')}</p>
          <dl class="detail-grid mt-16">
            <dt>ISBN</dt><dd>${escapeHtml(b.isbn)}</dd>
            <dt>Author</dt><dd>${escapeHtml(author?.name || '—')}</dd>
            <dt>Translator</dt><dd>${escapeHtml(translator?.name || '—')}</dd>
            <dt>Category</dt><dd>${escapeHtml(category?.name || '—')}</dd>
            <dt>Branch</dt><dd>${escapeHtml(branch?.name || '—')}</dd>
            <dt>Language</dt><dd>${escapeHtml(b.language || '—')}</dd>
            <dt>Pages</dt><dd>${b.pages || '—'}</dd>
            <dt>Published</dt><dd>${escapeHtml(b.publicationDate || '—')}</dd>
            <dt>Shelf</dt><dd>${escapeHtml(b.shelfLocation || '—')}</dd>
            <dt>Price</dt><dd><strong>${fmtMoney(b.price)}</strong></dd>
            <dt>Available</dt><dd><span class="badge badge-${(stock?.available||0)<5?'warning':'success'}">${stock?.available||0}</span></dd>
            <dt>Active bookings</dt><dd>${active.length}</dd>
          </dl>
        </div>
      </div>
      <div class="card mt-16" style="background:var(--surface-alt);">
        <div class="card-title">Booking History</div>
        ${bookings.length ? `
          <div class="table-scroll">
            <table class="table">
              <thead><tr><th>ID</th><th>Member</th><th>Date</th><th>Due</th><th>Returned</th><th>Status</th></tr></thead>
              <tbody>
                ${bookings.map(bo => `<tr>
                  <td>${escapeHtml(bo.id)}</td>
                  <td>${escapeHtml(getMemberById(bo.memberId)?.fullName || '—')}</td>
                  <td>${fmtDate(bo.bookingDate)}</td>
                  <td>${fmtDate(bo.dueDate)}</td>
                  <td>${fmtDate(bo.returnDate)}</td>
                  <td>${statusBadge(bo.status)}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        ` : '<p class="muted">No bookings yet.</p>'}
      </div>
    `,
    size: 'lg',
    footer: '<button class="btn btn-outline" data-close-modal>Close</button>'
  });
  document.querySelectorAll('[data-close-modal]').forEach(el => el.addEventListener('click', closeModal));
}

window.renderBooksPage = renderBooksPage;
