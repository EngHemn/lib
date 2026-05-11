/* ============================================================
   BookHive — Settings Page
   ============================================================ */

function renderSettingsPage() {
  if (!hasPermission('settings.view')) return renderAccessDenied();
  const canUpdate = hasPermission('settings.update');

  document.getElementById('pageContent').innerHTML = `
    <div class="page-header">
      <div><h2>Settings</h2><p>Customize your library system and preferences.</p></div>
      <button class="btn btn-outline" id="resetDemoBtn">♻️ Reset Demo Data</button>
    </div>

    <div class="grid" style="grid-template-columns: repeat(auto-fit,minmax(380px,1fr)); gap:16px;">

      <!-- General -->
      <div class="card">
        <div class="card-title">⚙️ General</div>
        <div class="form">
          <div class="form-group">
            <label>Library Name</label>
            <input id="setLibraryName" value="${escapeHtml(SETTINGS.libraryName)}">
          </div>
          <div class="form-group">
            <label>System Logo (emoji)</label>
            <input id="setLogo" value="${escapeHtml(SETTINGS.logo)}">
          </div>
          <div class="form-group">
            <label>Main Branch Name</label>
            <input id="setMainBranch" value="${escapeHtml(SETTINGS.mainBranchName)}">
          </div>
          <div class="form-group">
            <label>Contact Email</label>
            <input id="setEmail" type="email" value="${escapeHtml(SETTINGS.contactEmail)}">
          </div>
          <div class="form-group">
            <label>Contact Phone</label>
            <input id="setPhone" value="${escapeHtml(SETTINGS.contactPhone)}">
          </div>
        </div>
      </div>

      <!-- Appearance -->
      <div class="card">
        <div class="card-title">🎨 Appearance</div>
        <div class="form">
          <div class="form-group">
            <label>Theme Mode</label>
            <select id="setTheme">
              <option value="light" ${SETTINGS.theme==='light'?'selected':''}>Light</option>
              <option value="dark" ${SETTINGS.theme==='dark'?'selected':''}>Dark</option>
            </select>
          </div>
          <div class="form-group">
            <label>Primary Color</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${['#6366f1','#8b5cf6','#10b981','#ef4444','#f59e0b','#06b6d4','#3b82f6']
                .map(c => `<button type="button" class="color-btn" data-color="${c}"
                  style="width:36px;height:36px;border-radius:10px;background:${c};border:3px solid ${SETTINGS.primaryColor===c?'#fff':'transparent'};box-shadow:0 0 0 2px ${SETTINGS.primaryColor===c?c:'transparent'};"></button>`).join('')}
            </div>
          </div>
        </div>
      </div>

      <!-- Booking -->
      <div class="card">
        <div class="card-title">📅 Booking</div>
        <div class="form">
          <div class="form-group">
            <label>Default Due Date Duration (days)</label>
            <input id="setDueDays" type="number" min="1" value="${SETTINGS.defaultDueDays}">
          </div>
          <div class="form-group">
            <label>Maximum Booking Limit per Member</label>
            <input id="setMaxBooking" type="number" min="1" value="${SETTINGS.maxBookingLimit}">
          </div>
          <div class="form-group">
            <label>Late Return Warning (days before)</label>
            <input id="setLateWarn" type="number" min="0" value="${SETTINGS.lateWarningDays}">
          </div>
        </div>
      </div>

      <!-- Notifications -->
      <div class="card">
        <div class="card-title">🔔 Notifications</div>
        <div class="form">
          <label class="checkbox-row"><input type="checkbox" id="ntfEmail" ${SETTINGS.notifications.email?'checked':''}> Enable email notifications</label>
          <label class="checkbox-row"><input type="checkbox" id="ntfSystem" ${SETTINGS.notifications.system?'checked':''}> Enable system notifications</label>
          <label class="checkbox-row"><input type="checkbox" id="ntfLowStock" ${SETTINGS.notifications.lowStock?'checked':''}> Low stock alerts</label>
          <label class="checkbox-row"><input type="checkbox" id="ntfOverdue" ${SETTINGS.notifications.overdue?'checked':''}> Overdue booking alerts</label>
        </div>
      </div>

      <!-- Language -->
      <div class="card">
        <div class="card-title">🌐 Language</div>
        <div class="form">
          <div class="form-group">
            <label>Display Language</label>
            <select id="setLang">
              <option value="en" ${SETTINGS.language==='en'?'selected':''}>English</option>
              <option value="ku" ${SETTINGS.language==='ku'?'selected':''}>Kurdish</option>
              <option value="ar" ${SETTINGS.language==='ar'?'selected':''}>Arabic</option>
            </select>
            <small class="help">UI labels remain in English for this demo; setting is saved for future use.</small>
          </div>
        </div>
      </div>
    </div>

    <div class="form-actions mt-24" style="justify-content:flex-end;">
      <button class="btn btn-outline" id="setCancel">Cancel</button>
      <button class="btn btn-primary" id="setSave" ${canUpdate?'':'disabled'}>💾 Save Settings</button>
    </div>
  `;

  document.querySelectorAll('.color-btn').forEach(b => b.addEventListener('click', () => {
    SETTINGS.primaryColor = b.dataset.color;
    document.documentElement.style.setProperty('--primary', SETTINGS.primaryColor);
    renderSettingsPage();
  }));
  document.getElementById('resetDemoBtn').addEventListener('click', () => {
    confirmModal({
      title: 'Reset all demo data?',
      message: 'This clears all local data and reloads with fresh sample data.',
      onOk: () => resetDB()
    });
  });
  document.getElementById('setCancel').addEventListener('click', () => location.hash = '#dashboard');
  document.getElementById('setSave').addEventListener('click', saveSettingsAction);
}

function saveSettingsAction() {
  SETTINGS.libraryName = document.getElementById('setLibraryName').value.trim() || 'BookHive';
  SETTINGS.logo = document.getElementById('setLogo').value.trim() || '📚';
  SETTINGS.mainBranchName = document.getElementById('setMainBranch').value.trim();
  SETTINGS.contactEmail = document.getElementById('setEmail').value.trim();
  SETTINGS.contactPhone = document.getElementById('setPhone').value.trim();
  SETTINGS.theme = document.getElementById('setTheme').value;
  SETTINGS.defaultDueDays = parseInt(document.getElementById('setDueDays').value) || 14;
  SETTINGS.maxBookingLimit = parseInt(document.getElementById('setMaxBooking').value) || 3;
  SETTINGS.lateWarningDays = parseInt(document.getElementById('setLateWarn').value) || 3;
  SETTINGS.notifications = {
    email: document.getElementById('ntfEmail').checked,
    system: document.getElementById('ntfSystem').checked,
    lowStock: document.getElementById('ntfLowStock').checked,
    overdue: document.getElementById('ntfOverdue').checked
  };
  SETTINGS.language = document.getElementById('setLang').value;

  // Apply theme
  if (SETTINGS.theme === 'dark') document.body.classList.add('dark');
  else document.body.classList.remove('dark');

  saveSettings();
  addActivityLog('settings_updated', 'Updated system settings');
  showToast('Saved', 'Settings updated successfully.', 'success');
}

window.renderSettingsPage = renderSettingsPage;
