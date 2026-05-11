/* ============================================================
   BookHive — Branch Management
   ============================================================ */

function renderBranchesPage() {
  if (!hasPermission('branch.view')) { return renderAccessDenied(); }
  const user = getCurrentUser();
  const visible = getVisibleBranchesForCurrentUser();

  // What kind of add button?
  let addBtn = '';
  if (user.role === ROLES.SUPER_ADMIN) {
    addBtn = `<button class="btn btn-primary" id="branchAddBtn">➕ Add Main Branch</button>`;
  } else if (user.role === ROLES.BRANCH_ADMIN) {
    addBtn = `<button class="btn btn-primary" id="branchAddBtn">➕ Add Sub-Branch</button>`;
  }

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div>
        <h2>Branch Management</h2>
        <p>Manage main branches, sub-branches, and assigned admins.</p>
      </div>
      ${addBtn}
    </div>

    <div class="table-wrap">
      <div class="table-toolbar">
        <div class="search-box" style="max-width:280px;">
          <span class="search-icon">🔍</span>
          <input id="pageSearch" placeholder="Search branches..." />
        </div>
        <select id="branchTypeFilter">
          <option value="">All Types</option>
          <option value="main">Main</option>
          <option value="sub">Sub</option>
        </select>
        <select id="branchStatusFilter">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>
      <div id="branchesTable"></div>
    </div>
  `;

  if (document.getElementById('branchAddBtn')) {
    document.getElementById('branchAddBtn').addEventListener('click', () => {
      const type = (user.role === ROLES.SUPER_ADMIN) ? 'main' : 'sub';
      openBranchForm(null, type);
    });
  }

  function refresh() {
    const search = (document.getElementById('pageSearch').value || '').trim().toLowerCase();
    const typeF = document.getElementById('branchTypeFilter').value;
    const statusF = document.getElementById('branchStatusFilter').value;

    const rows = visible.filter(b => {
      if (typeF && b.type !== typeF) return false;
      if (statusF && b.status !== statusF) return false;
      if (search) {
        const txt = `${b.id} ${b.name} ${b.address} ${b.adminName} ${b.email}`.toLowerCase();
        if (!txt.includes(search)) return false;
      }
      return true;
    }).map(b => {
      const parent = b.parentBranchId ? getBranchById(b.parentBranchId) : null;
      const actions = [];
      // Edit / delete depend on role
      if (canEditBranch(b)) {
        actions.push(`<button class="btn btn-outline btn-xs" data-edit="${b.id}">✏️ Edit</button>`);
        actions.push(`<button class="btn btn-${b.status==='active'?'warning':'success'} btn-xs" data-toggle="${b.id}">${b.status==='active'?'Deactivate':'Activate'}</button>`);
      }
      if (canDeleteBranch(b)) {
        actions.push(`<button class="btn btn-danger btn-xs" data-delete="${b.id}">🗑 Delete</button>`);
      }
      return {
        id: `<code>${escapeHtml(b.id)}</code>`,
        name: `<strong>${escapeHtml(b.name)}</strong>`,
        type: `<span class="badge badge-${b.type==='main'?'primary':'info'}">${b.type==='main'?'Main':'Sub'}</span>`,
        parent: parent ? escapeHtml(parent.name) : '<span class="muted">—</span>',
        address: escapeHtml(b.address || '—'),
        phone: escapeHtml(b.phone || '—'),
        email: escapeHtml(b.email || '—'),
        adminName: escapeHtml(b.adminName || '—'),
        staffCount: getStaffCount(b.id),
        booksCount: getBookCount(b.id),
        status: statusBadge(b.status),
        actions: `<div class="table-actions">${actions.join('') || '<span class="muted small">No actions</span>'}</div>`
      };
    });

    document.getElementById('branchesTable').innerHTML = renderTable({
      columns: [
        { key: 'id', label: 'ID' },
        { key: 'name', label: 'Name' },
        { key: 'type', label: 'Type' },
        { key: 'parent', label: 'Parent Branch' },
        { key: 'address', label: 'Address' },
        { key: 'phone', label: 'Phone' },
        { key: 'email', label: 'Email' },
        { key: 'adminName', label: 'Admin' },
        { key: 'staffCount', label: 'Staff' },
        { key: 'booksCount', label: 'Books' },
        { key: 'status', label: 'Status' },
        { key: 'actions', label: 'Actions' }
      ],
      rows
    });

    document.querySelectorAll('[data-edit]').forEach(btn =>
      btn.addEventListener('click', () => openBranchForm(btn.dataset.edit)));
    document.querySelectorAll('[data-delete]').forEach(btn =>
      btn.addEventListener('click', () => deleteBranch(btn.dataset.delete)));
    document.querySelectorAll('[data-toggle]').forEach(btn =>
      btn.addEventListener('click', () => toggleBranchStatus(btn.dataset.toggle)));
  }

  document.getElementById('pageSearch').addEventListener('input', refresh);
  document.getElementById('branchTypeFilter').addEventListener('change', refresh);
  document.getElementById('branchStatusFilter').addEventListener('change', refresh);

  refresh();
}

/* ---------- Role-based gates ---------- */
function canEditBranch(branch) {
  const u = getCurrentUser();
  if (!u) return false;
  if (u.role === ROLES.SUPER_ADMIN) return true;
  if (u.role === ROLES.BRANCH_ADMIN) {
    return branch.parentBranchId === u.branchId || branch.id === u.branchId;
  }
  if (u.role === ROLES.SUB_BRANCH_ADMIN) {
    return branch.id === u.branchId;
  }
  return false;
}
function canDeleteBranch(branch) {
  const u = getCurrentUser();
  if (!u) return false;
  if (u.role === ROLES.SUPER_ADMIN) return true;
  if (u.role === ROLES.BRANCH_ADMIN) {
    return branch.type === 'sub' && branch.parentBranchId === u.branchId;
  }
  return false;
}

/* ---------- Form ---------- */
function openBranchForm(branchId, defaultType) {
  const editing = branchId ? getBranchById(branchId) : null;
  const user = getCurrentUser();
  const type = editing ? editing.type : (defaultType || 'main');

  // Role guards
  if (!editing) {
    if (type === 'main' && user.role !== ROLES.SUPER_ADMIN) {
      return showToast('Permission denied', 'Only Super Admin can create main branches.', 'error');
    }
    if (type === 'sub' && user.role === ROLES.SUB_BRANCH_ADMIN) {
      return showToast('Permission denied', 'Sub-branch admins cannot create sub-branches.', 'error');
    }
  }

  // Parent options
  let parentOptions = [];
  if (type === 'sub') {
    if (user.role === ROLES.SUPER_ADMIN) {
      parentOptions = DB.branches.filter(b => b.type === 'main');
    } else if (user.role === ROLES.BRANCH_ADMIN) {
      parentOptions = DB.branches.filter(b => b.id === user.branchId);
    }
  }

  const fields = [
    { name: 'name', label: 'Branch Name', value: editing?.name, required: true, placeholder: 'e.g. Erbil Main Branch' },
    { name: 'phone', label: 'Phone', value: editing?.phone, required: true, placeholder: '+964-...' },
    { name: 'email', label: 'Email', type: 'email', value: editing?.email, required: true, placeholder: 'branch@example.com' },
    { name: 'address', label: 'Address', value: editing?.address, placeholder: 'Street, City', fullRow: true },
    { name: 'type', label: 'Branch Type', type: 'select', value: type, required: true,
      options: [{ value: 'main', label: 'Main Branch' }, { value: 'sub', label: 'Sub Branch' }] },
    { name: 'parentBranchId', label: 'Parent Branch', type: 'select',
      value: editing?.parentBranchId || (parentOptions[0]?.id || ''),
      options: [{ value: '', label: '— None —' }, ...parentOptions.map(p => ({ value: p.id, label: p.name }))] },
    { name: 'adminName', label: 'Admin Name', value: editing?.adminName, placeholder: 'Lara Hassan' },
    { name: 'adminEmail', label: 'Admin Email', type: 'email', value: editing?.adminEmail, placeholder: 'admin@example.com' },
    { name: 'adminPassword', label: 'Admin Password', type: 'password', value: '', placeholder: editing ? '(unchanged)' : '••••••' },
    { name: 'status', label: 'Status', type: 'select', value: editing?.status || 'active',
      options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] }
  ];

  openModal({
    title: editing ? `Edit Branch — ${editing.name}` : (type === 'main' ? 'Add Main Branch' : 'Add Sub-Branch'),
    body: buildForm(fields),
    onSubmit: () => submitBranchForm(editing?.id)
  });
}

function submitBranchForm(editingId) {
  const data = collectForm();
  if (!data.name?.trim()) return showToast('Validation', 'Branch name is required.', 'error');
  if (!data.phone?.trim()) return showToast('Validation', 'Phone is required.', 'error');
  if (!data.email || !validateEmail(data.email)) return showToast('Validation', 'Valid email is required.', 'error');
  if (data.type === 'sub' && !data.parentBranchId) return showToast('Validation', 'Sub-branch requires a parent.', 'error');
  if (data.type === 'main' && data.parentBranchId) data.parentBranchId = null;

  if (editingId) {
    const branch = getBranchById(editingId);
    Object.assign(branch, {
      name: data.name.trim(),
      type: data.type,
      parentBranchId: data.type === 'sub' ? data.parentBranchId : null,
      address: data.address?.trim() || '',
      phone: data.phone.trim(),
      email: data.email.trim(),
      adminName: data.adminName?.trim() || branch.adminName,
      adminEmail: data.adminEmail?.trim() || branch.adminEmail,
      status: data.status
    });
    addActivityLog('branch_updated', `Updated branch "${branch.name}"`);
    showToast('Updated', `Branch "${branch.name}" was updated.`, 'success');
  } else {
    const id = nextId('B', DB.branches);
    DB.branches.push({
      id,
      name: data.name.trim(),
      type: data.type,
      parentBranchId: data.type === 'sub' ? data.parentBranchId : null,
      address: data.address?.trim() || '',
      phone: data.phone.trim(),
      email: data.email.trim(),
      adminName: data.adminName?.trim() || 'TBD',
      adminEmail: data.adminEmail?.trim() || '',
      status: data.status || 'active',
      createdAt: today()
    });
    addActivityLog('branch_created', `Created ${data.type === 'main' ? 'main branch' : 'sub-branch'} "${data.name}"`);
    showToast('Branch created', `Branch "${data.name}" was added.`, 'success');

    // Optionally create admin user
    if (data.adminEmail && validateEmail(data.adminEmail) && data.adminPassword) {
      const role = data.type === 'main' ? ROLES.BRANCH_ADMIN : ROLES.SUB_BRANCH_ADMIN;
      const newUser = {
        id: nextId('U', DB.users),
        name: data.adminName || 'New Admin',
        email: data.adminEmail,
        password: data.adminPassword,
        role,
        branchId: id,
        permissions: role === ROLES.BRANCH_ADMIN ? [...ALL_PERMISSIONS]
                    : ALL_PERMISSIONS.filter(p => p !== 'sub_branch.create'),
        phone: data.phone || '',
        status: 'active',
        createdAt: today()
      };
      DB.users.push(newUser);
      addActivityLog('staff_added', `Created ${ROLE_LABELS[role]} account: ${newUser.email}`);
    }
  }
  saveDB();
  closeModal();
  renderBranchesPage();
}

/* ---------- Delete ---------- */
function deleteBranch(branchId) {
  const branch = getBranchById(branchId);
  if (!branch) return;
  const hasChildren = DB.branches.some(b => b.parentBranchId === branchId);
  if (hasChildren) {
    return showToast('Cannot delete', 'This branch has sub-branches. Delete them first.', 'error');
  }
  confirmModal({
    title: `Delete branch "${branch.name}"?`,
    message: 'All associated data references will remain. This will also delete the branch admin if linked. This cannot be undone.',
    onOk: () => {
      DB.branches = DB.branches.filter(b => b.id !== branchId);
      // Remove staff assigned only to this branch (demo behaviour)
      DB.users.forEach(u => { if (u.branchId === branchId) u.branchId = null; });
      addActivityLog('branch_updated', `Deleted branch "${branch.name}"`);
      saveDB();
      showToast('Branch deleted', `Branch "${branch.name}" was removed.`, 'success');
      renderBranchesPage();
    }
  });
}

function toggleBranchStatus(branchId) {
  const branch = getBranchById(branchId);
  if (!branch) return;
  branch.status = branch.status === 'active' ? 'inactive' : 'active';
  addActivityLog('branch_updated', `${branch.status === 'active' ? 'Activated' : 'Deactivated'} branch "${branch.name}"`);
  saveDB();
  showToast('Updated', `Branch is now ${branch.status}.`, 'success');
  renderBranchesPage();
}

window.renderBranchesPage = renderBranchesPage;
