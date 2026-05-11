/* ============================================================
   BookHive — Activity Logs
   ============================================================ */

function addActivityLog(action, description, user) {
  user = user || getCurrentUser();
  if (!user) return;
  const id = nextId('AL', DB.activityLogs);
  DB.activityLogs.unshift({
    id,
    action,
    description,
    userId: user.id,
    role: user.role,
    branchId: user.branchId || null,
    createdAt: now()
  });
  saveDB();
}

function renderLogsPage() {
  if (!hasPermission('logs.view')) { return renderAccessDenied(); }

  const visible = getVisibleLogsForCurrentUser();
  const sorted = visible.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  const actions = Array.from(new Set(DB.activityLogs.map(l => l.action))).sort();
  const branches = getVisibleBranchesForCurrentUser();
  const usersOptions = getVisibleUsersForCurrentUser();

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div>
        <h2>Activity Logs</h2>
        <p>Track every important action across the system.</p>
      </div>
    </div>

    <div class="table-wrap">
      <div class="table-toolbar">
        <div class="search-box" style="max-width:280px;">
          <span class="search-icon">🔍</span>
          <input id="pageSearch" placeholder="Search description/user..." />
        </div>
        <select id="logActionFilter">
          <option value="">All Actions</option>
          ${actions.map(a => `<option value="${a}">${a}</option>`).join('')}
        </select>
        <select id="logUserFilter">
          <option value="">All Users</option>
          ${usersOptions.map(u => `<option value="${u.id}">${escapeHtml(u.name)}</option>`).join('')}
        </select>
        <select id="logBranchFilter">
          <option value="">All Branches</option>
          ${branches.map(b => `<option value="${b.id}">${escapeHtml(b.name)}</option>`).join('')}
        </select>
        <button class="btn btn-outline btn-sm" id="logClearFilters">Clear Filters</button>
      </div>
      <div id="logsTable"></div>
    </div>
  `;

  function refresh() {
    const search = document.getElementById('pageSearch').value.trim().toLowerCase();
    const action = document.getElementById('logActionFilter').value;
    const userId = document.getElementById('logUserFilter').value;
    const branchId = document.getElementById('logBranchFilter').value;

    let rows = sorted.filter(l => {
      if (action && l.action !== action) return false;
      if (userId && l.userId !== userId) return false;
      if (branchId && l.branchId !== branchId) return false;
      if (search) {
        const user = getUserById(l.userId);
        const text = (l.description + ' ' + (user?.name || '') + ' ' + l.action).toLowerCase();
        if (!text.includes(search)) return false;
      }
      return true;
    });

    const tableRows = rows.map(l => {
      const user = getUserById(l.userId);
      const branch = l.branchId ? getBranchById(l.branchId) : null;
      const [date, time] = (l.createdAt || ' ').split(' ');
      return {
        id: `<code>${escapeHtml(l.id)}</code>`,
        action: `<span class="badge badge-primary">${escapeHtml(l.action)}</span>`,
        description: escapeHtml(l.description),
        user: user ? escapeHtml(user.name) : '<span class="muted">—</span>',
        role: l.role ? `<span class="role-badge role-${l.role} role-badge-mini">${ROLE_LABELS[l.role] || l.role}</span>` : '',
        branch: branch ? escapeHtml(branch.name) : '<span class="muted">—</span>',
        date: escapeHtml(date || '—'),
        time: escapeHtml(time || '—')
      };
    });

    document.getElementById('logsTable').innerHTML = renderTable({
      columns: [
        { key: 'id', label: 'Log ID' },
        { key: 'action', label: 'Action' },
        { key: 'description', label: 'Description' },
        { key: 'user', label: 'User' },
        { key: 'role', label: 'Role' },
        { key: 'branch', label: 'Branch' },
        { key: 'date', label: 'Date' },
        { key: 'time', label: 'Time' }
      ],
      rows: tableRows,
      emptyText: 'No activity logs match the current filters.'
    });
  }

  document.getElementById('pageSearch').addEventListener('input', refresh);
  document.getElementById('logActionFilter').addEventListener('change', refresh);
  document.getElementById('logUserFilter').addEventListener('change', refresh);
  document.getElementById('logBranchFilter').addEventListener('change', refresh);
  document.getElementById('logClearFilters').addEventListener('click', () => {
    document.getElementById('pageSearch').value = '';
    document.getElementById('logActionFilter').value = '';
    document.getElementById('logUserFilter').value = '';
    document.getElementById('logBranchFilter').value = '';
    refresh();
  });

  refresh();
}

window.addActivityLog = addActivityLog;
window.renderLogsPage = renderLogsPage;
