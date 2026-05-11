/* ============================================================
   BookHive — Authentication
   ============================================================ */

const SESSION_KEY = 'bookhive_session_v1';

function getCurrentUser() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    const user = getUserById(session.userId);
    return user || null;
  } catch (e) {
    return null;
  }
}

function setSession(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id, loginAt: Date.now() }));
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

function login(email, password) {
  email = String(email || '').trim().toLowerCase();
  password = String(password || '');
  const user = DB.users.find(u =>
    u.email.toLowerCase() === email && u.password === password
  );
  if (!user) return { ok: false, error: 'Invalid email or password.' };
  if (user.status !== 'active') return { ok: false, error: 'Your account is deactivated.' };
  setSession(user);
  // Log
  if (typeof addActivityLog === 'function') {
    addActivityLog('login', `${ROLE_LABELS[user.role]} ${user.name} logged in`, user);
  }
  return { ok: true, user };
}

function logout() {
  const user = getCurrentUser();
  if (user && typeof addActivityLog === 'function') {
    addActivityLog('logout', `${ROLE_LABELS[user.role]} ${user.name} logged out`, user);
  }
  clearSession();
}

/* ---------- Wiring on login screen ---------- */
function bindLoginScreen() {
  const form = document.getElementById('loginForm');
  const errorBox = document.getElementById('loginError');
  const emailInput = document.getElementById('loginEmail');
  const passwordInput = document.getElementById('loginPassword');

  // Auto-fill demo
  document.querySelectorAll('.demo-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      emailInput.value = btn.dataset.email;
      passwordInput.value = btn.dataset.password;
      errorBox.textContent = '';
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    errorBox.textContent = '';
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || !password) {
      errorBox.textContent = 'Please enter both email and password.';
      return;
    }
    const result = login(email, password);
    if (!result.ok) {
      errorBox.textContent = result.error;
      return;
    }
    if (typeof showApp === 'function') showApp();
  });
}

window.getCurrentUser = getCurrentUser;
window.login = login;
window.logout = logout;
window.bindLoginScreen = bindLoginScreen;
