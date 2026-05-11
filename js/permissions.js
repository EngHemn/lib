/* ============================================================
   BookHive — Permissions & Role-Based Visibility
   ============================================================ */

/* Page key → required permission */
const PAGE_PERMISSIONS = {
  dashboard:   null, // always allowed when logged in
  branches:    'branch.view',
  staff:       'staff.view',
  permissions: 'staff.assign_permission',
  books:       'book.view',
  authors:     'author.view',
  translators: 'translator.view',
  categories:  'category.view',
  members:     'member.view',
  bookings:    'booking.view',
  sales:       'sale.view',
  stock:       'stock.view',
  events:      'event.view',
  reports:     'report.view',
  settings:    'settings.view',
  logs:        'logs.view'
};

function hasPermission(perm) {
  if (!perm) return true;
  const user = getCurrentUser();
  if (!user) return false;
  if (user.role === ROLES.SUPER_ADMIN) return true;
  // Branch Admin has all permissions, Sub-Branch admin all except sub_branch.create.
  if (user.role === ROLES.BRANCH_ADMIN) return true;
  if (user.role === ROLES.SUB_BRANCH_ADMIN) {
    if (perm === 'sub_branch.create') return false;
    return true;
  }
  // Staff uses assigned permissions only
  return Array.isArray(user.permissions) && user.permissions.includes(perm);
}

function canAccessPage(pageKey) {
  const user = getCurrentUser();
  if (!user) return false;
  const perm = PAGE_PERMISSIONS[pageKey];
  if (!perm) return true;
  return hasPermission(perm);
}

function isManager() {
  const user = getCurrentUser();
  return user && (user.role === ROLES.SUPER_ADMIN || user.role === ROLES.BRANCH_ADMIN || user.role === ROLES.SUB_BRANCH_ADMIN);
}

/* ---------- Data visibility helpers ---------- */
function getVisibleBranchesForCurrentUser() {
  const user = getCurrentUser();
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return DB.branches.slice();
  if (user.role === ROLES.BRANCH_ADMIN) {
    const main = user.branchId;
    return DB.branches.filter(b => b.id === main || b.parentBranchId === main);
  }
  if (user.role === ROLES.SUB_BRANCH_ADMIN) {
    return DB.branches.filter(b => b.id === user.branchId);
  }
  // staff
  return DB.branches.filter(b => b.id === user.branchId);
}

function getVisibleBranchIds() {
  return getVisibleBranchesForCurrentUser().map(b => b.id);
}

function getVisibleUsersForCurrentUser() {
  const user = getCurrentUser();
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return DB.users.slice();
  const ids = getVisibleBranchIds();
  if (user.role === ROLES.BRANCH_ADMIN) {
    return DB.users.filter(u => ids.includes(u.branchId) || u.id === user.id);
  }
  if (user.role === ROLES.SUB_BRANCH_ADMIN) {
    return DB.users.filter(u => u.branchId === user.branchId);
  }
  return DB.users.filter(u => u.id === user.id);
}

function getEditableUsersForCurrentUser() {
  const user = getCurrentUser();
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) {
    return DB.users.filter(u => u.id !== user.id); // can edit anyone except self for demo
  }
  if (user.role === ROLES.BRANCH_ADMIN) {
    const ids = getVisibleBranchIds();
    return DB.users.filter(u =>
      ids.includes(u.branchId) &&
      u.id !== user.id &&
      u.role !== ROLES.SUPER_ADMIN &&
      u.role !== ROLES.BRANCH_ADMIN
    );
  }
  if (user.role === ROLES.SUB_BRANCH_ADMIN) {
    return DB.users.filter(u =>
      u.branchId === user.branchId &&
      u.role === ROLES.STAFF
    );
  }
  return [];
}

function getVisibleBooksForCurrentUser() {
  const user = getCurrentUser();
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return DB.books.slice();
  const ids = getVisibleBranchIds();
  return DB.books.filter(b => ids.includes(b.branchId));
}

function getVisibleStockForCurrentUser() {
  const user = getCurrentUser();
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return DB.stock.slice();
  const ids = getVisibleBranchIds();
  return DB.stock.filter(s => ids.includes(s.branchId));
}

function getVisibleSalesForCurrentUser() {
  const user = getCurrentUser();
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return DB.sales.slice();
  const ids = getVisibleBranchIds();
  return DB.sales.filter(s => ids.includes(s.branchId));
}

function getVisibleEventsForCurrentUser() {
  const user = getCurrentUser();
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return DB.events.slice();
  const ids = getVisibleBranchIds();
  return DB.events.filter(e => ids.includes(e.branchId));
}

function getVisibleBookingsForCurrentUser() {
  const user = getCurrentUser();
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return DB.bookings.slice();
  const ids = getVisibleBranchIds();
  return DB.bookings.filter(b => ids.includes(b.branchId));
}

function getVisibleMembersForCurrentUser() {
  return DB.members.slice();
}

function getVisibleLogsForCurrentUser() {
  const user = getCurrentUser();
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return DB.activityLogs.slice();
  const ids = getVisibleBranchIds();
  return DB.activityLogs.filter(l =>
    (l.branchId && ids.includes(l.branchId)) || l.userId === user.id
  );
}

function getVisibleStockMovements() {
  const user = getCurrentUser();
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return DB.stockMovements.slice();
  const ids = getVisibleBranchIds();
  return DB.stockMovements.filter(m =>
    (m.fromBranchId && ids.includes(m.fromBranchId)) ||
    (m.toBranchId && ids.includes(m.toBranchId))
  );
}

/* Guarded action runner */
function protectAction(permission, callback) {
  if (!hasPermission(permission)) {
    if (typeof showToast === 'function') {
      showToast('Permission denied', 'You do not have permission to perform this action.', 'error');
    }
    return false;
  }
  return callback();
}

window.PAGE_PERMISSIONS = PAGE_PERMISSIONS;
window.hasPermission = hasPermission;
window.canAccessPage = canAccessPage;
window.isManager = isManager;
window.getVisibleBranchesForCurrentUser = getVisibleBranchesForCurrentUser;
window.getVisibleBranchIds = getVisibleBranchIds;
window.getVisibleUsersForCurrentUser = getVisibleUsersForCurrentUser;
window.getEditableUsersForCurrentUser = getEditableUsersForCurrentUser;
window.getVisibleBooksForCurrentUser = getVisibleBooksForCurrentUser;
window.getVisibleStockForCurrentUser = getVisibleStockForCurrentUser;
window.getVisibleSalesForCurrentUser = getVisibleSalesForCurrentUser;
window.getVisibleEventsForCurrentUser = getVisibleEventsForCurrentUser;
window.getVisibleBookingsForCurrentUser = getVisibleBookingsForCurrentUser;
window.getVisibleMembersForCurrentUser = getVisibleMembersForCurrentUser;
window.getVisibleLogsForCurrentUser = getVisibleLogsForCurrentUser;
window.getVisibleStockMovements = getVisibleStockMovements;
window.protectAction = protectAction;
