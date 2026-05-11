/* ============================================================
   BookHive — Shopping / Sales (POS) Page
   ============================================================ */

let SALES_CART = []; // { bookId, branchId, qty, unitPrice }
let SALES_FILTERS = { search: '', category: '', branch: '' };
let SALES_DISCOUNT = 0;
let SALES_PAYMENT = 'cash';
let SALES_CUSTOMER = 'Walk-in Customer';

function renderSalesPage() {
  if (!hasPermission('sale.view')) return renderAccessDenied();
  const branches = getVisibleBranchesForCurrentUser();
  if (!SALES_FILTERS.branch && branches[0]) SALES_FILTERS.branch = branches[0].id;

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div><h2>Shopping / Sales (POS)</h2><p>Sell books to customers and manage sales history.</p></div>
    </div>

    <div class="pos-layout">
      <!-- Products -->
      <div class="pos-products">
        <div class="row">
          <div class="search-box" style="flex:1;">
            <span class="search-icon">🔍</span>
            <input id="pageSearch" placeholder="Search books..." value="${escapeHtml(SALES_FILTERS.search)}" />
          </div>
          <select id="posCategory">
            <option value="">All Categories</option>
            ${DB.categories.map(c => `<option value="${c.id}" ${SALES_FILTERS.category===c.id?'selected':''}>${escapeHtml(c.name)}</option>`).join('')}
          </select>
          <select id="posBranch">
            ${branches.map(b => `<option value="${b.id}" ${SALES_FILTERS.branch===b.id?'selected':''}>${escapeHtml(b.name)}</option>`).join('')}
          </select>
        </div>
        <div id="posGrid" class="product-grid"></div>
      </div>

      <!-- Cart -->
      <div class="pos-cart">
        <div class="card-title">🛒 Current Sale</div>
        <div class="form-group">
          <label>Customer Name</label>
          <input id="posCustomer" value="${escapeHtml(SALES_CUSTOMER)}" />
        </div>
        <div id="posCart" class="cart-list"></div>
        <div class="cart-summary">
          <div class="row"><span>Items</span><strong id="cartItems">0</strong></div>
          <div class="row"><span>Subtotal</span><strong id="cartSubtotal">$0.00</strong></div>
          <div class="row" style="gap:6px;">
            <span>Discount ($)</span>
            <input id="posDiscount" type="number" min="0" step="0.01" value="${SALES_DISCOUNT}" style="width:80px;padding:4px 6px;border:1px solid var(--border);border-radius:6px;background:var(--surface);color:var(--text);">
          </div>
          <div class="row">
            <span>Payment</span>
            <select id="posPayment" style="padding:4px 6px;border:1px solid var(--border);border-radius:6px;background:var(--surface);color:var(--text);">
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="fastpay">FastPay</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div class="row" style="justify-content:space-between;">
            <span class="cart-total">Total</span>
            <span class="cart-total" id="cartTotal">$0.00</span>
          </div>
          <div class="row mt-8" style="gap:8px;">
            <button class="btn btn-outline btn-sm" id="cartClear">🗑 Clear</button>
            <button class="btn btn-success" style="flex:1;" id="cartCheckout">💳 Complete Sale</button>
          </div>
        </div>
      </div>
    </div>

    <div class="card mt-24">
      <div class="card-title">
        <span>Sales History</span>
        <span class="badge badge-primary">${getVisibleSalesForCurrentUser().length} sales</span>
      </div>
      <div id="salesHistory"></div>
    </div>
  `;

  document.getElementById('pageSearch').addEventListener('input', e => { SALES_FILTERS.search = e.target.value; renderPosGrid(); });
  document.getElementById('posCategory').addEventListener('change', e => { SALES_FILTERS.category = e.target.value; renderPosGrid(); });
  document.getElementById('posBranch').addEventListener('change', e => { SALES_FILTERS.branch = e.target.value; renderPosGrid(); });
  document.getElementById('posCustomer').addEventListener('input', e => SALES_CUSTOMER = e.target.value);
  document.getElementById('posDiscount').addEventListener('input', e => { SALES_DISCOUNT = parseFloat(e.target.value) || 0; renderCart(); });
  document.getElementById('posPayment').addEventListener('change', e => SALES_PAYMENT = e.target.value);
  document.getElementById('cartClear').addEventListener('click', clearCart);
  document.getElementById('cartCheckout').addEventListener('click', completeSale);

  renderPosGrid();
  renderCart();
  renderSalesHistory();
}

function renderPosGrid() {
  const search = SALES_FILTERS.search.toLowerCase();
  const cat = SALES_FILTERS.category;
  const branch = SALES_FILTERS.branch;
  let books = getVisibleBooksForCurrentUser();
  if (branch) books = books.filter(b => b.branchId === branch);
  if (cat) books = books.filter(b => b.categoryId === cat);
  if (search) books = books.filter(b => `${b.title} ${b.isbn}`.toLowerCase().includes(search));

  if (!books.length) {
    document.getElementById('posGrid').innerHTML = `<div class="table-empty"><div class="icon">📭</div>No books available.</div>`;
    return;
  }
  document.getElementById('posGrid').innerHTML = books.map(b => {
    const stock = getStockFor(b.id, b.branchId);
    const available = stock?.available || 0;
    return `
      <div class="product-card" data-add="${b.id}" title="${escapeHtml(b.title)}">
        <div class="cover">${b.cover || '📘'}</div>
        <div class="title">${escapeHtml(b.title)}</div>
        <div class="meta">
          <span class="badge badge-${available<5?'warning':'success'}">${available}</span>
          <span class="price">${fmtMoney(b.price)}</span>
        </div>
      </div>
    `;
  }).join('');
  document.querySelectorAll('[data-add]').forEach(card => card.addEventListener('click', () => addToCart(card.dataset.add)));
}

function addToCart(bookId) {
  if (!hasPermission('sale.create')) return showToast('Permission denied', 'You cannot create sales.', 'error');
  const book = getBookById(bookId);
  if (!book) return;
  const stock = getStockFor(bookId, book.branchId);
  if (!stock || stock.available <= 0) return showToast('Stock', 'No stock available.', 'error');

  const existing = SALES_CART.find(i => i.bookId === bookId);
  if (existing) {
    if (existing.qty + 1 > stock.available)
      return showToast('Stock', 'Cannot exceed available stock.', 'warning');
    existing.qty++;
  } else {
    SALES_CART.push({ bookId, branchId: book.branchId, qty: 1, unitPrice: book.price });
  }
  renderCart();
}

function changeQty(bookId, delta) {
  const item = SALES_CART.find(i => i.bookId === bookId);
  if (!item) return;
  const book = getBookById(bookId);
  const stock = getStockFor(bookId, book.branchId);
  const newQty = item.qty + delta;
  if (newQty <= 0) {
    SALES_CART = SALES_CART.filter(i => i.bookId !== bookId);
  } else if (newQty > (stock?.available || 0)) {
    return showToast('Stock', 'Cannot exceed available stock.', 'warning');
  } else {
    item.qty = newQty;
  }
  renderCart();
}

function removeFromCart(bookId) {
  SALES_CART = SALES_CART.filter(i => i.bookId !== bookId);
  renderCart();
}

function renderCart() {
  const cartEl = document.getElementById('posCart');
  if (!cartEl) return;
  if (!SALES_CART.length) {
    cartEl.innerHTML = `<div class="muted small" style="text-align:center;padding:24px 0;">Cart is empty. Click a book to add.</div>`;
  } else {
    cartEl.innerHTML = SALES_CART.map(i => {
      const b = getBookById(i.bookId);
      return `
        <div class="cart-item">
          <div class="book-cover">${b?.cover || '📘'}</div>
          <div class="info">
            <div class="title">${escapeHtml(b?.title || '—')}</div>
            <div class="unit">${fmtMoney(i.unitPrice)} × ${i.qty} = <strong>${fmtMoney(i.unitPrice * i.qty)}</strong></div>
          </div>
          <div class="qty-controls">
            <button data-qty="-1" data-book="${i.bookId}">−</button>
            <input type="text" value="${i.qty}" readonly>
            <button data-qty="1" data-book="${i.bookId}">+</button>
            <button data-remove="${i.bookId}" title="Remove" style="color:var(--danger);">×</button>
          </div>
        </div>
      `;
    }).join('');
    document.querySelectorAll('[data-qty]').forEach(b =>
      b.addEventListener('click', () => changeQty(b.dataset.book, parseInt(b.dataset.qty)))
    );
    document.querySelectorAll('[data-remove]').forEach(b =>
      b.addEventListener('click', () => removeFromCart(b.dataset.remove))
    );
  }
  const subtotal = SALES_CART.reduce((acc, i) => acc + i.qty * i.unitPrice, 0);
  const items = SALES_CART.reduce((acc, i) => acc + i.qty, 0);
  const discount = Math.min(SALES_DISCOUNT, subtotal);
  const total = subtotal - discount;
  document.getElementById('cartItems').textContent = items;
  document.getElementById('cartSubtotal').textContent = fmtMoney(subtotal);
  document.getElementById('cartTotal').textContent = fmtMoney(total);
}

function clearCart() {
  SALES_CART = []; SALES_DISCOUNT = 0; renderCart();
  const d = document.getElementById('posDiscount'); if (d) d.value = '0';
}

function completeSale() {
  if (!hasPermission('sale.create')) return showToast('Permission denied', 'You cannot create sales.', 'error');
  if (!SALES_CART.length) return showToast('Cart', 'Cannot complete sale with empty cart.', 'error');

  const subtotal = SALES_CART.reduce((acc, i) => acc + i.qty * i.unitPrice, 0);
  const discount = Math.min(SALES_DISCOUNT, subtotal);
  const total = subtotal - discount;
  const user = getCurrentUser();

  // Verify stock again
  for (const i of SALES_CART) {
    const stock = getStockFor(i.bookId, i.branchId);
    if (!stock || stock.available < i.qty) {
      return showToast('Stock', `Insufficient stock for "${getBookById(i.bookId)?.title || ''}".`, 'error');
    }
  }

  const branchId = SALES_CART[0].branchId; // sales are per-branch
  const id = nextId('SL', DB.sales);
  const sale = {
    id, branchId, staffId: user.id, customerName: SALES_CUSTOMER || 'Walk-in Customer',
    items: SALES_CART.map(i => ({ bookId: i.bookId, quantity: i.qty, unitPrice: i.unitPrice, totalPrice: i.qty * i.unitPrice })),
    totalAmount: subtotal, discount, paymentMethod: SALES_PAYMENT,
    status: 'completed', source: 'branch', createdAt: now()
  };
  DB.sales.unshift(sale);
  // Deduct stock + movements
  SALES_CART.forEach(i => {
    const stock = getStockFor(i.bookId, i.branchId);
    stock.available -= i.qty;
    stock.sold += i.qty;
    addStockMovement(i.bookId, i.branchId, null, 'sale', i.qty, `Sale ${id}`);
  });
  addActivityLog('book_sold', `Sale ${id} — ${SALES_CART.length} item(s), ${fmtMoney(total)}`);
  saveDB();
  showToast('Sale completed', `Sale ${id} — total ${fmtMoney(total)}.`, 'success');
  showInvoicePreview(id);
  clearCart();
  renderSalesHistory();
  renderPosGrid();
}

function showInvoicePreview(saleId) {
  const sale = DB.sales.find(s => s.id === saleId);
  if (!sale) return;
  const branch = getBranchById(sale.branchId);
  const staff = getUserById(sale.staffId);
  const total = sale.totalAmount - (sale.discount || 0);

  openModal({
    title: `Invoice — ${sale.id}`,
    size: 'lg',
    body: `
      <div class="invoice">
        <div class="invoice-header">
          <div>
            <h2>📚 BookHive</h2>
            <div class="invoice-meta">
              ${escapeHtml(branch?.name || '')}<br>
              ${escapeHtml(branch?.address || '')}<br>
              ${escapeHtml(branch?.phone || '')}
            </div>
          </div>
          <div class="invoice-meta" style="text-align:right;">
            <strong>Invoice ${escapeHtml(sale.id)}</strong><br>
            Date: ${escapeHtml(sale.createdAt)}<br>
            Customer: ${escapeHtml(sale.customerName)}<br>
            Staff: ${escapeHtml(staff?.name || '—')}
          </div>
        </div>
        <div class="invoice-body">
          <table>
            <thead><tr><th>Book</th><th>Qty</th><th>Unit Price</th><th style="text-align:right;">Total</th></tr></thead>
            <tbody>
              ${sale.items.map(i => `
                <tr>
                  <td>${escapeHtml(getBookById(i.bookId)?.title || '—')}</td>
                  <td>${i.quantity}</td>
                  <td>${fmtMoney(i.unitPrice)}</td>
                  <td style="text-align:right;">${fmtMoney(i.totalPrice)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="invoice-totals">
            <div>Subtotal: ${fmtMoney(sale.totalAmount)}</div>
            <div>Discount: ${fmtMoney(sale.discount || 0)}</div>
            <div>Payment Method: <strong>${escapeHtml(sale.paymentMethod)}</strong></div>
            <div class="total">Total: ${fmtMoney(total)}</div>
          </div>
        </div>
      </div>
    `,
    footer: `
      <button class="btn btn-outline" data-close-modal>Close</button>
      <button class="btn btn-primary" id="printInvoiceBtn">🖨 Print Invoice</button>
    `
  });
  document.querySelectorAll('[data-close-modal]').forEach(el => el.addEventListener('click', closeModal));
  document.getElementById('printInvoiceBtn').addEventListener('click', () => window.print());
}

function renderSalesHistory() {
  const sales = getVisibleSalesForCurrentUser().slice().sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
  const rows = sales.map(s => {
    const branch = getBranchById(s.branchId);
    const staff = getUserById(s.staffId);
    const total = s.totalAmount - (s.discount || 0);
    const actions = [];
    actions.push(`<button class="btn btn-info btn-xs" data-invoice="${s.id}">🧾 Invoice</button>`);
    if (s.status === 'completed' && hasPermission('sale.refund'))
      actions.push(`<button class="btn btn-warning btn-xs" data-refund="${s.id}">↩️ Refund</button>`);
    return {
      id: `<code>${escapeHtml(s.id)}</code>`,
      branch: escapeHtml(branch?.name || '—'),
      staff: escapeHtml(staff?.name || '—'),
      items: s.items.reduce((a,i)=>a+i.quantity,0),
      total: `<strong>${fmtMoney(total)}</strong>`,
      discount: fmtMoney(s.discount || 0),
      payment: `<span class="badge badge-primary">${escapeHtml(s.paymentMethod)}</span>`,
      status: statusBadge(s.status),
      date: escapeHtml(s.createdAt),
      actions: `<div class="table-actions">${actions.join('')}</div>`
    };
  });
  document.getElementById('salesHistory').innerHTML = renderTable({
    columns: [
      { key: 'id', label: 'Sale ID' }, { key: 'branch', label: 'Branch' },
      { key: 'staff', label: 'Staff' }, { key: 'items', label: 'Items' },
      { key: 'total', label: 'Total' }, { key: 'discount', label: 'Discount' },
      { key: 'payment', label: 'Payment' }, { key: 'status', label: 'Status' },
      { key: 'date', label: 'Date' }, { key: 'actions', label: 'Actions' }
    ],
    rows
  });
  document.querySelectorAll('[data-invoice]').forEach(b => b.addEventListener('click', () => showInvoicePreview(b.dataset.invoice)));
  document.querySelectorAll('[data-refund]').forEach(b => b.addEventListener('click', () => refundSale(b.dataset.refund)));
}

function refundSale(saleId) {
  const sale = DB.sales.find(s => s.id === saleId);
  if (!sale) return;
  if (sale.status !== 'completed') return showToast('Refund', 'Only completed sales can be refunded.', 'warning');
  confirmModal({
    title: 'Refund sale?',
    message: `Sale ${sale.id} will be refunded and stock restored.`,
    onOk: () => {
      sale.items.forEach(i => {
        const stock = getStockFor(i.bookId, sale.branchId);
        if (stock) { stock.available += i.quantity; stock.sold = Math.max(0, stock.sold - i.quantity); }
        addStockMovement(i.bookId, null, sale.branchId, 'refund', i.quantity, `Refund of sale ${sale.id}`);
      });
      sale.status = 'refunded';
      addActivityLog('sale_refunded', `Refunded sale ${sale.id}`);
      saveDB();
      showToast('Refunded', `Sale ${sale.id} refunded.`, 'success');
      renderSalesHistory();
    }
  });
}

window.renderSalesPage = renderSalesPage;
