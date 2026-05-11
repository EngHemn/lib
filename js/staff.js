/* ============================================================
   BookHive — Staff Management & Permissions Page
   ============================================================ */

function renderStaffPage() {
  if (!hasPermission('staff.view')) { return renderAccessDenied(); }
  const user = getCurrentUser();
  const visibleUsers = getVisibleUsersForCurrentUser();
  const visibleBranches = getVisibleBranchesForCurrentUser();

  const canCreate = hasPermission('staff.create');

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div>
        <h2>Staff Management</h2>
        <p>Manage users, roles and branch assignments.</p>
      </div>
      ${canCreate ? `<button class="btn btn-primary" id="staffAddBtn">➕ Add Staff</button>` : ''}
    </div>

    <div class="table-wrap">
      <div class="table-toolbar">
        <div class="search-box" style="max-width:260px;">
          <span class="search-icon">🔍</span>
          <input id="pageSearch" placeholder="Search by name or email..." />
        </div>
        <select id="staffRoleFilter">
          <option value="">All Roles</option>
          ${Object.entries(ROLE_LABELS).map(([k,v]) => `<option value="${k}">${v}</option>`).join('')}
        </select>
        <select id="staffBranchFilter">
          <option value="">All Branches</option>
          ${visibleBranches.map(b => `<option value="${b.id}">${escapeHtml(b.name)}</option>`).join('')}
        </select>
        <select id="staffStatusFilter">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>
      <div id="staffTable"></div>
    </div>
  `;

  if (document.getElementById('staffAddBtn')) {
    document.getElementById('staffAddBtn').addEventListener('click', () => openStaffForm(null));
  }

  function refresh() {
    const search = (document.getElementById('pageSearch').value || '').trim().toLowerCase();
    const roleF = document.getElementById('staffRoleFilter').value;
    const branchF = document.getElementById('staffBranchFilter').value;
    const statusF = document.getElementById('staffStatusFilter').value;

    const rows = visibleUsers.filter(u => {
      if (roleF && u.role !== roleF) return false;
      if (branchF && u.branchId !== branchF) return false;
      if (statusF && u.status !== statusF) return false;
      if (search && !`${u.name} ${u.email}`.toLowerCase().includes(search)) return false;
      return true;
    }).map(u => {
      const branch = u.branchId ? getBranchById(u.branchId) : null;
      const editable = canEditStaff(u);
      const actions = [];
      if (editable) {
        actions.push(`<button class="btn btn-outline btn-xs" data-edit="${u.id}">✏️ Edit</button>`);
        if (u.role === ROLES.STAFF && hasPermission('staff.assign_permission'))
          actions.push(`<button class="btn btn-info btn-xs" data-perm="${u.id}">🔑 Permissions</button>`);
        actions.push(`<button class="btn btn-${u.status==='active'?'warning':'success'} btn-xs" data-toggle="${u.id}">${u.status==='active'?'Deactivate':'Activate'}</button>`);
      }
      if (canDeleteStaff(u)) {
        actions.push(`<button class="btn btn-danger btn-xs" data-delete="${u.id}">🗑 Delete</button>`);
      }
      const permCount = u.role === ROLES.STAFF
        ? (u.permissions?.length || 0)
        : ALL_PERMISSIONS.length;
      return {
        id: `<code>${escapeHtml(u.id)}</code>`,
        name: `<div style="display:flex;gap:8px;align-items:center;">
                 <span class="avatar-sm">${escapeHtml(u.name.split(' ').map(p=>p[0]).slice(0,2).join('').toUpperCase())}</span>
                 <strong>${escapeHtml(u.name)}</strong>
               </div>`,
        email: escapeHtml(u.email),
        phone: escapeHtml(u.phone || '—'),
        role: `<span class="role-badge role-${u.role}">${ROLE_LABELS[u.role]}</span>`,
        branch: branch ? escapeHtml(branch.name) : '<span class="muted">All Branches</span>',
        perms: `<span class="badge badge-primary">${permCount}</span>`,
        status: statusBadge(u.status),
        actions: `<div class="table-actions">${actions.join('') || '<span class="muted small">No actions</span>'}</div>`
      };
    });

    document.getElementById('staffTable').innerHTML = renderTable({
      columns: [
        { key: 'id', label: 'Staff ID' },
        { key: 'name', label: 'Name' },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Phone' },
        { key: 'role', label: 'Role' },
        { key: 'branch', label: 'Branch' },
        { key: 'perms', label: 'Permissions' },
        { key: 'status', label: 'Status' },
        { key: 'actions', label: 'Actions' }
      ],
      rows
    });

    document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openStaffForm(b.dataset.edit)));
    document.querySelectorAll('[data-delete]').forEach(b => b.addEventListener('click', () => deleteStaff(b.dataset.delete)));
    document.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => toggleStaffStatus(b.dataset.toggle)));
    document.querySelectorAll('[data-perm]').forEach(b => b.addEventListener('click', () => {
      // Jump to permissions page focused on this user
      location.hash = `#permissions`;
      setTimeout(() => focusPermStaff(b.dataset.perm), 50);
    }));
  }

  document.getElementById('pageSearch').addEventListener('input', refresh);
  document.getElementById('staffRoleFilter').addEventListener('change', refresh);
  document.getElementById('staffBranchFilter').addEventListener('change', refresh);
  document.getElementById('staffStatusFilter').addEventListener('change', refresh);

  refresh();
}

/* ---------- Role gates ---------- */
function canEditStaff(staff) {
  const u = getCurrentUser();
  if (!u || u.id === staff.id) return false;
  if (u.role === ROLES.SUPER_ADMIN) return true;
  if (u.role === ROLES.BRANCH_ADMIN) {
    const ids = getVisibleBranchIds();
    return ids.includes(staff.branchId) && staff.role !== ROLES.SUPER_ADMIN && staff.role !== ROLES.BRANCH_ADMIN;
  }
  if (u.role === ROLES.SUB_BRANCH_ADMIN) {
    return staff.branchId === u.branchId && staff.role === ROLES.STAFF;
  }
  return false;
}
function canDeleteStaff(staff) {
  if (!hasPermission('staff.delete')) return false;
  return canEditStaff(staff);
}

/* ---------- Form ---------- */
function openStaffForm(staffId) {
  const editing = staffId ? getUserById(staffId) : null;
  const user = getCurrentUser();

  // Allowed roles
  let roleOptions = [];
  if (user.role === ROLES.SUPER_ADMIN) {
    roleOptions = [
      { value: 'branch_admin', label: 'Branch Admin' },
      { value: 'sub_branch_admin', label: 'Sub-Branch Admin' },
      { value: 'staff', label: 'Staff' }
    ];
  } else if (user.role === ROLES.BRANCH_ADMIN) {
    roleOptions = [
      { value: 'sub_branch_admin', label: 'Sub-Branch Admin' },
      { value: 'staff', label: 'Staff' }
    ];
  } else if (user.role === ROLES.SUB_BRANCH_ADMIN) {
    roleOptions = [{ value: 'staff', label: 'Staff' }];
  }

  // Branch options
  let branchOptions = getVisibleBranchesForCurrentUser();
  // Sub-Branch Admin sees only their sub-branch
  if (user.role === ROLES.SUB_BRANCH_ADMIN) branchOptions = branchOptions.filter(b => b.id === user.branchId);

  const fields = [
    { name: 'name', label: 'Full Name', value: editing?.name, required: true },
    { name: 'email', label: 'Email', type: 'email', value: editing?.email, required: true },
    { name: 'phone', label: 'Phone', value: editing?.phone, required: true },
    { name: 'password', label: editing ? 'Password (leave blank to keep)' : 'Password',
      type: 'password', value: '', required: !editing },
    { name: 'role', label: 'Role', type: 'select', required: true, value: editing?.role || (roleOptions[0]?.value),
      options: roleOptions },
    { name: 'branchId', label: 'Branch', type: 'select', required: true, value: editing?.branchId || (branchOptions[0]?.id || ''),
      options: branchOptions.map(b => ({ value: b.id, label: b.name })) },
    { name: 'status', label: 'Status', type: 'select', value: editing?.status || 'active',
      options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] }
  ];

  let body = `
    <div>${buildForm(fields)}</div>
  `;

  // Permission checkboxes only for staff role (or if editing a staff user)
  body += `<div id="permWrap" class="mt-16"></div>`;

  openModal({
    title: editing ? `Edit Staff — ${editing.name}` : 'Add Staff',
    body, size: 'lg',
    onSubmit: () => submitStaffForm(editing?.id)
  });

  function syncPermBox() {
    const role = document.querySelector('[name=role]').value;
    if (role !== 'staff') {
      document.getElementById('permWrap').innerHTML = `
        <div class="card" style="background:var(--surface-alt);">
          <div class="card-title">Permissions</div>
          <p class="muted small">This role automatically receives all permissions${role==='sub_branch_admin'?' (except creating new sub-branches)':''}.</p>
        </div>`;
      return;
    }
    const current = editing?.permissions || ['book.view','sale.view','stock.view'];
    document.getElementById('permWrap').innerHTML = `
      <div class="card" style="background:var(--surface-alt);">
        <div class="card-title">Assign Permissions <span class="muted small">(only for Staff role)</span></div>
        <div class="perm-grid">
          ${Object.entries(PERMISSION_GROUPS).map(([group, perms]) => `
            <div class="perm-group" style="padding:12px;">
              <div class="perm-group-header">
                <div class="perm-group-title">${escapeHtml(group)}</div>
              </div>
              <div class="perm-list">
                ${perms.map(p => `
                  <label class="perm-item">
                    <input type="checkbox" data-perm="${p}" ${current.includes(p) ? 'checked' : ''}>
                    <span>${escapeHtml(p)}</span>
                  </label>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }
  syncPermBox();
  document.querySelector('[name=role]').addEventListener('change', syncPermBox);
}

function submitStaffForm(editingId) {
  const data = collectForm();
  if (!data.name?.trim()) return showToast('Validation', 'Name is required.', 'error');
  if (!data.email || !validateEmail(data.email)) return showToast('Validation', 'Valid email is required.', 'error');
  if (!data.phone?.trim()) return showToast('Validation', 'Phone is required.', 'error');
  if (!editingId && !data.password) return showToast('Validation', 'Password is required.', 'error');

  // duplicate email check
  const dup = DB.users.find(u => u.email.toLowerCase() === data.email.toLowerCase() && u.id !== editingId);
  if (dup) return showToast('Validation', 'Email already exists.', 'error');

  const permChecks = document.querySelectorAll('[data-perm]');
  let perms = [];
  if (data.role === 'staff') {
    perms = Array.from(permChecks).filter(c => c.checked).map(c => c.dataset.perm);
  } else if (data.role === 'branch_admin') {
    perms = [...ALL_PERMISSIONS];
  } else if (data.role === 'sub_branch_admin') {
    perms = ALL_PERMISSIONS.filter(p => p !== 'sub_branch.create');
  }

  if (editingId) {
    const u = getUserById(editingId);
    Object.assign(u, {
      name: data.name.trim(),
      email: data.email.trim(),
      phone: data.phone.trim(),
      role: data.role,
      branchId: data.branchId,
      status: data.status,
      permissions: perms
    });
    if (data.password) u.password = data.password;
    addActivityLog('staff_added', `Updated staff "${u.name}"`);
    showToast('Updated', 'Staff updated successfully.', 'success');
  } else {
    const id = nextId('U', DB.users);
    DB.users.push({
      id, name: data.name.trim(), email: data.email.trim(), password: data.password,
      role: data.role, branchId: data.branchId, permissions: perms,
      phone: data.phone.trim(), status: data.status || 'active', createdAt: today()
    });
    addActivityLog('staff_added', `Added new staff "${data.name}"`);
    showToast('Created', `Staff "${data.name}" was added.`, 'success');
  }
  saveDB();
  closeModal();
  renderStaffPage();
}

function deleteStaff(id) {
  const u = getUserById(id);
  if (!u) return;
  confirmModal({
    title: `Delete staff "${u.name}"?`,
    message: 'This will remove the user from the system. This cannot be undone.',
    onOk: () => {
      DB.users = DB.users.filter(x => x.id !== id);
      addActivityLog('staff_added', `Deleted staff "${u.name}"`);
      saveDB();
      showToast('Deleted', `Staff "${u.name}" was removed.`, 'success');
      renderStaffPage();
    }
  });
}

function toggleStaffStatus(id) {
  const u = getUserById(id);
  if (!u) return;
  u.status = u.status === 'active' ? 'inactive' : 'active';
  saveDB();
  addActivityLog('staff_added', `${u.status === 'active' ? 'Activated' : 'Deactivated'} staff "${u.name}"`);
  showToast('Updated', `Staff is now ${u.status}.`, 'success');
  renderStaffPage();
}

/* ============================================================
   PERMISSIONS PAGE
   ============================================================ */
let _selectedPermStaffId = null;

function renderPermissionsPage() {
  if (!hasPermission('staff.assign_permission')) return renderAccessDenied();
  const editable = getEditableUsersForCurrentUser();

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div>
        <h2>Dynamic Permissions</h2>
        <p>Select a staff member to configure their permissions.</p>
      </div>
    </div>

    <div class="grid" style="grid-template-columns: 320px 1fr; gap: 16px;">
      <div class="card">
        <div class="card-title">Staff Members</div>
        <div class="search-box mb-8">
          <span class="search-icon">🔍</span>
          <input id="permStaffSearch" placeholder="Search..." />
        </div>
        <div id="permStaffList" style="display:flex;flex-direction:column;gap:6px;max-height:520px;overflow:auto;">
        </div>
      </div>
      <div id="permEditorWrap"></div>
    </div>
  `;

  const list = document.getElementById('permStaffList');
  function renderList(filter = '') {
    const q = filter.toLowerCase();
    list.innerHTML = editable.length === 0
      ? '<div class="muted small">No editable staff in your scope.</div>'
      : editable
          .filter(s => `${s.name} ${s.email}`.toLowerCase().includes(q))
          .map(s => `
            <button class="demo-btn" data-staff="${s.id}" style="cursor:pointer;width:100%;">
              <strong>${escapeHtml(s.name)}</strong>
              <span>${escapeHtml(ROLE_LABELS[s.role])} · ${escapeHtml(getBranchById(s.branchId)?.name||'—')}</span>
            </button>
          `).join('');
    list.querySelectorAll('[data-staff]').forEach(b => {
      b.addEventListener('click', () => focusPermStaff(b.dataset.staff));
    });
  }
  document.getElementById('permStaffSearch').addEventListener('input', e => renderList(e.target.value));
  renderList();
  if (_selectedPermStaffId) focusPermStaff(_selectedPermStaffId);
  else if (editable[0]) focusPermStaff(editable[0].id);
  else document.getElementById('permEditorWrap').innerHTML = '<div class="card"><p class="muted">No staff available to edit.</p></div>';
}

function focusPermStaff(staffId) {
  _selectedPermStaffId = staffId;
  const user = getUserById(staffId);
  if (!user) return;
  const editable = getEditableUsersForCurrentUser();
  if (!editable.some(u => u.id === staffId)) {
    document.getElementById('permEditorWrap').innerHTML =
      '<div class="card"><p class="muted">You cannot edit this user.</p></div>';
    return;
  }

  const isPredefined = user.role !== ROLES.STAFF;
  const current = new Set(user.permissions || []);
  const branch = user.branchId ? getBranchById(user.branchId) : null;
  const totalPerms = ALL_PERMISSIONS.length;

  document.getElementById('permEditorWrap').innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div style="display:flex;gap:12px;align-items:center;">
          <div class="user-avatar" style="width:48px;height:48px;font-size:18px;">
            ${escapeHtml(user.name.split(' ').map(p=>p[0]).slice(0,2).join('').toUpperCase())}
          </div>
          <div>
            <div style="color:var(--heading);font-weight:700;font-size:16px;">${escapeHtml(user.name)}</div>
            <div class="muted small">${escapeHtml(user.email)} · ${escapeHtml(ROLE_LABELS[user.role])} · ${escapeHtml(branch?.name || '—')}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <span class="badge badge-primary">Selected: <span id="permSelectedCount">${current.size}</span> / ${totalPerms}</span>
          <button class="btn btn-outline btn-sm" id="permReset">Reset</button>
          ${isPredefined ? '' : `<button class="btn btn-primary btn-sm" id="permSave">💾 Save Permissions</button>`}
        </div>
      </div>

      ${isPredefined ? `
        <div class="card mt-16" style="background:var(--surface-alt);border-style:dashed;">
          <p class="muted">This role's permissions are managed by role rules and cannot be edited individually.</p>
        </div>
      ` : `
        <div class="perm-grid mt-16">
          ${Object.entries(PERMISSION_GROUPS).map(([group, perms]) => `
            <div class="perm-group">
              <div class="perm-group-header">
                <div class="perm-group-title">${escapeHtml(group)}
                  <span class="muted small" data-count="${group}">(${perms.filter(p=>current.has(p)).length}/${perms.length})</span>
                </div>
                <div style="display:flex;gap:4px;">
                  <button class="btn btn-ghost btn-xs" data-group-all="${group}">All</button>
                  <button class="btn btn-ghost btn-xs" data-group-none="${group}">None</button>
                </div>
              </div>
              <div class="perm-list">
                ${perms.map(p => `
                  <label class="perm-item">
                    <input type="checkbox" class="perm-cb" data-group="${group}" value="${p}" ${current.has(p)?'checked':''}>
                    <span>${escapeHtml(p)}</span>
                  </label>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `;

  if (isPredefined) return;

  function updateCounts() {
    let total = 0;
    Object.entries(PERMISSION_GROUPS).forEach(([group, perms]) => {
      const sel = perms.filter(p => document.querySelector(`.perm-cb[value="${p}"]`)?.checked).length;
      const el = document.querySelector(`[data-count="${group}"]`);
      if (el) el.textContent = `(${sel}/${perms.length})`;
      total += sel;
    });
    document.getElementById('permSelectedCount').textContent = total;
  }

  document.querySelectorAll('.perm-cb').forEach(cb => cb.addEventListener('change', updateCounts));
  document.querySelectorAll('[data-group-all]').forEach(b => b.addEventListener('click', () => {
    const group = b.dataset.groupAll;
    PERMISSION_GROUPS[group].forEach(p => { const cb = document.querySelector(`.perm-cb[value="${p}"]`); if (cb) cb.checked = true; });
    updateCounts();
  }));
  document.querySelectorAll('[data-group-none]').forEach(b => b.addEventListener('click', () => {
    const group = b.dataset.groupNone;
    PERMISSION_GROUPS[group].forEach(p => { const cb = document.querySelector(`.perm-cb[value="${p}"]`); if (cb) cb.checked = false; });
    updateCounts();
  }));

  document.getElementById('permReset').addEventListener('click', () => focusPermStaff(staffId));
  document.getElementById('permSave').addEventListener('click', () => {
    const checked = Array.from(document.querySelectorAll('.perm-cb:checked')).map(c => c.value);
    user.permissions = checked;
    saveDB();
    addActivityLog('permission_updated', `Updated permissions for ${user.name} (${checked.length} permissions)`);
    showToast('Saved', `Permissions updated for ${user.name}.`, 'success');
  });
}

window.renderStaffPage = renderStaffPage;
window.renderPermissionsPage = renderPermissionsPage;
window.focusPermStaff = focusPermStaff;
