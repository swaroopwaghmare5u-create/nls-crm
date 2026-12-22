/* NLS CRM — Core State, Roles, Deadlines/Reminders, Search & Background Helper */
const App = {
  state: null,
  storageMode: 'browser',
  storageConfig: { syncFolder: '' },
  currentRole: 'Admin',
  lastMtimeMs: 0,
  syncTimer: null,
  reminderTimer: null,
  notifiedDeadlineIds: new Set(),
  currentPage: 'dashboard',
  activeTree: 'connectivity',
  filters: {
    leads: { q: '', status: '' },
    organizations: { q: '', type: '' },
    contacts: { q: '', type: '' },
    opportunities: { q: '', status: '' },
    interactions: { q: '', type: '' },
    tickets: { q: '', status: '', priority: '', category: '' },
    kb: { q: '', status: '' },
    deadlines: { q: '', filter: 'active' },
    results: { q: '', difficulty: '' },
  },
  LOCAL_KEY: 'nls_crm_data_v5',
  SESSION_KEY: 'nls_crm_session_v1',
  currentUser: null,

  esc(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  formatINR(num) {
    return '₹' + Number(num || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  },

  today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  addDays(dateStr, days) {
    const d = dateStr ? new Date(dateStr + 'T12:00:00') : new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  nowStamp() {
    const d = new Date();
    return `${this.today()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  },

  nextId(list, start = 1) {
    return (list || []).reduce((m, item) => Math.max(m, Number(item.id) || 0), start - 1) + 1;
  },

  getOrg(id) { return (this.state.organizations || []).find((o) => Number(o.id) === Number(id)); },
  getContact(id) { return (this.state.contacts || []).find((c) => Number(c.id) === Number(id)); },
  getOpp(id) { return (this.state.opportunities || []).find((o) => Number(o.id) === Number(id)); },
  getOrgName(id) { return this.getOrg(id)?.name || '—'; },
  getContactName(id) { return this.getContact(id)?.fullName || '—'; },
  getOppName(id) { return this.getOpp(id)?.name || '—'; },

  getActiveOwners() {
    const list = (this.state.users || []).filter((u) => u.active !== false).map((u) => u.name);
    return list.length ? list : ['Admin'];
  },

  // Simple word helper for system status
  friendlyStatus(st) {
    if (st === 'Operational') return 'Working';
    if (st === 'Degraded') return 'Slow / Issue';
    if (st === 'Outage') return 'Down';
    return st;
  },

  canWrite() { return this.currentRole !== 'Viewer'; },
  canDelete() { return this.currentRole === 'Admin'; },
  canManageKB() { return this.currentRole === 'Admin' || this.currentRole === 'L2 Specialist'; },
  setRole(role) {
    this.currentRole = role;
    localStorage.setItem('nls_crm_role', role);
    this.toast(`Role switched to ${role}`, '');
    this.renderCurrentPage();
  },

  slaForPriority(p) {
    if (p === 'Urgent') return 2;
    if (p === 'High') return 4;
    if (p === 'Medium') return 8;
    return 24;
  },

  badgeClass(value) {
    const v = String(value || '').toLowerCase();
    if (['a+', 'urgent', 'lost', 'not interested', 'abandoned', 'outage', 'security incident', 'escalated to security', 'outdated'].includes(v)) return 'b-red';
    if (['a', 'high', 'escalated to l2', 'waiting on customer', 'on hold', 'proposal', 'contacted', 'degraded', 'under review'].includes(v)) return 'b-amber';
    if (['closed', 'resolved', 'converted', 'customer', 'won', 'low', 'interested', 'operational', 'approved', 'done'].includes(v)) return 'b-green';
    if (['open', 'new', 'lead', 'prospect', 'in progress', 'qualified', 'demo', 'medium', 'pending'].includes(v)) return 'b-blue';
    return 'b-gray';
  },

  // Unified Deadlines Engine (tasks + lead follow-ups + deal close dates)
  getUnifiedDeadlines() {
    const items = [];
    const now = new Date();
    const todayStr = this.today();

    const classify = (dateStr, timeStr) => {
      if (!dateStr) return { state: 'later', label: 'No date', diffHrs: 9999 };
      const target = new Date(`${dateStr}T${timeStr || '18:00'}:00`);
      const diffHrs = (target.getTime() - now.getTime()) / 36e5;
      if (diffHrs < 0) return { state: 'overdue', label: 'Overdue', diffHrs };
      if (diffHrs <= 2) return { state: 'soon', label: 'Ending Soon', diffHrs };
      if (dateStr === todayStr) return { state: 'today', label: 'Due Today', diffHrs };
      return { state: 'upcoming', label: 'Upcoming', diffHrs };
    };

    for (const t of (this.state.tasks || [])) {
      const done = t.status === 'Done';
      const c = done ? { state: 'done', label: 'Done', diffHrs: 99999 } : classify(t.dueDate, t.dueTime);
      items.push({
        key: `task-${t.id}`,
        kind: 'Task',
        id: t.id,
        title: t.title,
        sub: t.relatedName ? `${t.relatedType || 'Linked'}: ${t.relatedName}` : (t.notes || 'Work task'),
        dueDate: t.dueDate,
        dueTime: t.dueTime || '18:00',
        owner: t.owner || '—',
        priority: t.priority || 'Medium',
        done,
        ...c,
      });
    }

    for (const l of (this.state.leads || [])) {
      if (['Converted', 'Not Interested'].includes(l.status) || !l.nextFollowUp) continue;
      const c = classify(l.nextFollowUp, '17:00');
      items.push({
        key: `lead-${l.id}`,
        kind: 'Lead Call',
        id: l.id,
        title: `Follow up: ${l.name}`,
        sub: `${l.company || 'Individual'} · ${l.phone || 'No phone'}`,
        dueDate: l.nextFollowUp,
        dueTime: '17:00',
        owner: l.assignedTo || '—',
        priority: c.state === 'overdue' ? 'High' : 'Medium',
        done: false,
        ...c,
      });
    }

    for (const o of (this.state.opportunities || [])) {
      if (o.status !== 'Open' || !o.expectedClose) continue;
      const c = classify(o.expectedClose, '18:00');
      items.push({
        key: `deal-${o.id}`,
        kind: 'Deal Close',
        id: o.id,
        title: `Close deal: ${o.name}`,
        sub: `${this.getOrgName(o.orgId)} · ${this.formatINR(o.value)}`,
        dueDate: o.expectedClose,
        dueTime: '18:00',
        owner: this.getOrg(o.orgId)?.owner || '—',
        priority: c.state === 'overdue' ? 'High' : 'Medium',
        done: false,
        ...c,
      });
    }

    return items.sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return a.diffHrs - b.diffHrs;
    });
  },

  getAlertDeadlines() {
    return this.getUnifiedDeadlines().filter((x) => !x.done && ['overdue', 'soon', 'today'].includes(x.state));
  },

  checkDeadlineReminders() {
    if (!this.currentUser) return;
    const alerts = this.getAlertDeadlines();
    const badge = document.getElementById('badge-reminders');
    if (badge) {
      badge.textContent = alerts.length;
      badge.classList.toggle('hidden', alerts.length === 0);
    }
    const dBadge = document.getElementById('badge-deadlines');
    if (dBadge) dBadge.textContent = this.getUnifiedDeadlines().filter((x) => !x.done).length;

    // Show at most one calm, non-alarming reminder notice per session (never red error bars)
    if (alerts.length > 0 && !this.notifiedDeadlineIds.has('session-summary')) {
      this.notifiedDeadlineIds.add('session-summary');
      const msg = alerts.length === 1
        ? `Reminder: ${alerts[0].title} (${alerts[0].dueDate})`
        : `Reminder: ${alerts.length} upcoming task(s) — click Reminders to review`;
      this.toast(msg, '');
      if ('Notification' in window && Notification.permission === 'granted') {
        try { new Notification('NLS CRM Reminder', { body: msg }); } catch (_) {}
      }
    }
  },

  enableBrowserAlerts() {
    if (!('Notification' in window)) return this.toast('Your browser does not support desktop alerts', 'warn');
    Notification.requestPermission().then((perm) => {
      if (perm === 'granted') this.toast('Deadline popup alerts turned ON', 'ok');
      else this.toast('Alerts blocked by browser settings', 'warn');
    });
  },

  openRemindersModal() {
    const alerts = this.getAlertDeadlines();
    this.openModal('Work Reminders & Due Soon', `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap">
        <span class="cell-sub">${alerts.length} item(s) overdue, due today, or ending soon.</span>
        <div style="display:flex;gap:6px">
          <button class="btn sm secondary" onclick="App.enableBrowserAlerts()">Enable Alerts</button>
          <button class="btn sm primary" onclick="App.closeModal(); App.navigate('deadlines')">All Deadlines</button>
        </div>
      </div>
      ${alerts.length ? alerts.map((d) => `
        <div class="sub-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div>
            <span class="due-chip ${d.state === 'overdue' ? 'due-overdue' : 'due-soon'}">${App.esc(d.label)}</span>
            <span class="badge b-gray" style="margin-left:4px">${App.esc(d.kind)}</span>
            <div style="font-weight:600;margin-top:3px">${App.esc(d.title)}</div>
            <div class="cell-sub">${App.esc(d.dueDate)} · ${App.esc(d.dueTime)} · ${App.esc(d.owner)}</div>
          </div>
          <div class="row-actions">
            ${d.kind === 'Task' && App.canWrite() ? `<button class="btn sm success" onclick="Actions.completeTask(${d.id}); App.openRemindersModal()">Mark Done</button>` : ''}
            ${d.kind === 'Task' && App.canWrite() ? `<button class="btn sm secondary" onclick="Actions.snoozeTask(${d.id}); App.openRemindersModal()">Snooze</button>` : ''}
            ${d.kind === 'Lead Call' ? `<button class="btn sm secondary" onclick="App.closeModal(); App.navigate('leads'); Actions.openLeadForm(${d.id})">Open</button>` : ''}
            ${d.kind === 'Deal Close' ? `<button class="btn sm secondary" onclick="App.closeModal(); App.navigate('opportunities'); Actions.openOppForm(${d.id})">Open</button>` : ''}
          </div>
        </div>
      `).join('') : '<div class="empty-state">Nothing overdue right now. You are all caught up!</div>'}
    `, { kicker: 'Reminders', wide: true });
  },

  logActivity(text, page = 'dashboard', source = null) {
    if (!this.state.activityFeed) this.state.activityFeed = [];
    this.state.activityFeed.unshift({ id: this.nextId(this.state.activityFeed), time: this.nowStamp(), text, page, source: source || this.currentRole });
    if (this.state.activityFeed.length > 50) this.state.activityFeed = this.state.activityFeed.slice(0, 50);
  },

  applySearch(entity, value, inputEl) {
    this.filters[entity].q = value;
    const pos = inputEl ? inputEl.selectionStart : value.length;
    this.renderCurrentPage();
    const fresh = document.querySelector(`[data-search-entity="${entity}"]`);
    if (fresh) { fresh.focus(); try { fresh.setSelectionRange(pos, pos); } catch (_) {} }
  },

  async init() {
    this.updateClock();
    setInterval(() => this.updateClock(), 30000);

    window.addEventListener('keydown', (e) => {
      if (!this.currentUser) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); this.openGlobalSearch(); }
      else if (e.key === 'Escape') {
        if (!document.getElementById('app-modal').classList.contains('hidden')) this.closeModal();
        this.closeSidebar();
      }
    });

    await this.loadData();
    this.ensureShape();
    this.updateStorageUI();
    this.updateHintToggleUI();
    this.restoreNavGroups();
    this.auth.restoreOrShowGate();
    this.startBackgroundSync();
  },

  toggleNavGroup(groupId) {
    const sec = document.getElementById(`nav-sec-${groupId}`);
    if (!sec) return;
    const collapsed = sec.classList.toggle('collapsed');
    const head = sec.querySelector('.nav-section-head');
    if (head) head.setAttribute('aria-expanded', String(!collapsed));
    try {
      const saved = JSON.parse(localStorage.getItem('nls_crm_nav_collapsed') || '{}');
      saved[groupId] = collapsed;
      localStorage.setItem('nls_crm_nav_collapsed', JSON.stringify(saved));
    } catch (_) {}
  },

  restoreNavGroups() {
    try {
      const saved = JSON.parse(localStorage.getItem('nls_crm_nav_collapsed') || '{}');
      ['sales', 'help', 'more'].forEach((id) => {
        const sec = document.getElementById(`nav-sec-${id}`);
        if (sec && saved[id]) {
          sec.classList.add('collapsed');
          sec.querySelector('.nav-section-head')?.setAttribute('aria-expanded', 'false');
        }
      });
    } catch (_) {}
  },

  updateClock() {
    const el = document.getElementById('topbar-date');
    if (el) el.textContent = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  },

  ensureShape() {
    const fallback = window.NLS_SEED_DATA || { settings: { simpleHints: true } };
    if (!this.state || typeof this.state !== 'object') this.state = JSON.parse(JSON.stringify(fallback));
    if (!this.state.settings) this.state.settings = JSON.parse(JSON.stringify(fallback.settings || { simpleHints: true }));
    if (!this.state.settings.ticketSubcategories) this.state.settings.ticketSubcategories = (fallback.settings?.ticketSubcategories) || {};
    ['organizations', 'contacts', 'leads', 'opportunities', 'interactions', 'tickets', 'tasks', 'knowledgeBase', 'serviceStatus', 'activityFeed', 'users', 'authUsers', 'quizSubmissions'].forEach((k) => {
      if (!Array.isArray(this.state[k])) this.state[k] = [];
    });
    if (!this.state.practice) this.state.practice = { quizScore: null, quizAnswers: {}, qualityChecklist: {}, tasks: {}, quizProgress: {}, customQuizSets: [] };
    if (!this.state.practice.tasks) this.state.practice.tasks = {};
    if (!this.state.practice.qualityChecklist) this.state.practice.qualityChecklist = {};
    if (!this.state.practice.quizProgress) this.state.practice.quizProgress = {};
    if (!Array.isArray(this.state.practice.customQuizSets)) this.state.practice.customQuizSets = [];
  },

  async loadData() {
    if (location.protocol.startsWith('http') && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      try {
        const res = await fetch('/api/data', { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json.ok && json.data) {
            this.state = json.data;
            this.lastMtimeMs = json.mtimeMs || 0;
            this.storageMode = 'local-server';
            this.storageConfig = json.storageConfig || this.storageConfig;
            return;
          }
        }
      } catch (_) {}
    }

    // Static web hosting mode (Netlify / browser)
    this.storageMode = 'browser';
    try {
      const saved = localStorage.getItem(this.LOCAL_KEY);
      if (saved) { this.state = JSON.parse(saved); return; }
    } catch (_) {}
    this.state = window.NLS_SEED_DATA ? JSON.parse(JSON.stringify(window.NLS_SEED_DATA)) : { settings: { simpleHints: true } };
    try { localStorage.setItem(this.LOCAL_KEY, JSON.stringify(this.state)); } catch (_) {}
  },

  startBackgroundSync() {
    if (this.syncTimer) clearInterval(this.syncTimer);
    if (this.storageMode !== 'local-server') return;
    this.syncTimer = setInterval(async () => {
      try {
        const res = await fetch('/api/version', { cache: 'no-store' });
        if (!res.ok) return;
        const ver = await res.json();
        if (ver.ok && ver.mtimeMs && this.lastMtimeMs && ver.mtimeMs > this.lastMtimeMs + 5) {
          const activeTag = document.activeElement?.tagName;
          const modalOpen = !document.getElementById('app-modal').classList.contains('hidden');
          const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag);
          const freshRes = await fetch('/api/data', { cache: 'no-store' });
          if (freshRes.ok) {
            const fresh = await freshRes.json();
            if (fresh.ok && fresh.data) {
              this.state = fresh.data; this.lastMtimeMs = fresh.mtimeMs || ver.mtimeMs;
              this.ensureShape(); this.updateBadges();
              if (!modalOpen && !typing) this.renderCurrentPage();
            }
          }
        }
      } catch (_) {}
    }, 2500);
  },

  async saveData(silent = false) {
    this.state.meta = this.state.meta || {};
    this.state.meta.lastUpdated = new Date().toISOString();
    const st = document.getElementById('save-status');
    try { localStorage.setItem(this.LOCAL_KEY, JSON.stringify(this.state)); } catch (_) {}

    if (this.storageMode === 'local-server') {
      try {
        const res = await fetch('/api/data', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(this.state) });
        const json = await res.json();
        if (json.ok) {
          this.lastMtimeMs = json.mtimeMs || this.lastMtimeMs;
          const t = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
          if (st) st.textContent = json.syncResult?.ok ? `Saved & synced (${t})` : `Saved (${t})`;
          if (!silent) this.toast('Saved', 'ok');
        }
      } catch (_) {}
    } else {
      const t = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      if (st) st.textContent = `Saved in browser (${t})`;
      if (!silent) this.toast('Saved', 'ok');
    }
    this.updateBadges();
    this.checkDeadlineReminders();
  },

  updateStorageUI() {
    const lbl = document.getElementById('storage-label');
    if (!lbl) return;
    if (this.cloud?.isConfigured()) {
      lbl.textContent = 'Google Drive Connected';
      return;
    }
    lbl.textContent = this.storageMode === 'local-server'
      ? (this.storageConfig?.syncFolder ? 'Saved to PC & Drive' : 'Saved on this PC')
      : 'Saved in browser';
  },

  updateBadges() {
    const set = (id, val, dotId = null) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
      if (dotId) {
        const dot = document.getElementById(dotId);
        if (dot) dot.classList.toggle('hidden', Number(val) <= 0);
      }
    };
    set('badge-leads', (this.state.leads || []).filter((l) => l.status !== 'Converted').length, 'dot-leads');
    set('badge-orgs', (this.state.organizations || []).length, 'dot-orgs');
    set('badge-contacts', (this.state.contacts || []).length, 'dot-contacts');
    set('badge-opps', (this.state.opportunities || []).filter((o) => o.status === 'Open').length, 'dot-opps');
    set('badge-interactions', (this.state.interactions || []).length, 'dot-interactions');
    set('badge-tickets', (this.state.tickets || []).filter((t) => !['Resolved', 'Closed'].includes(t.status)).length, 'dot-tickets');
    set('badge-deadlines', this.getUnifiedDeadlines().filter((x) => !x.done).length, 'dot-deadlines');
    const totalQs = (this.quiz?.getAllSets?.() || []).reduce((a, s) => a + (s.questions?.length || 0), 0);
    set('badge-quizzes', totalQs || 60);
    set('badge-results', (this.state.quizSubmissions || []).length, 'dot-results');
    const alerts = this.getAlertDeadlines().length;
    const rb = document.getElementById('badge-reminders');
    if (rb) { rb.textContent = alerts; rb.classList.toggle('hidden', alerts === 0); }

    const dot = document.getElementById('nav-status-dot');
    if (dot) {
      const svcs = this.state.serviceStatus || [];
      dot.className = 'status-dot-mini' + (svcs.some((s) => s.status === 'Outage') ? ' bad' : svcs.some((s) => s.status === 'Degraded') ? ' warn' : '');
    }
  },

  updateHintToggleUI() {
    const on = Boolean(this.state.settings?.simpleHints);
    const st = document.getElementById('hint-state');
    if (st) st.textContent = on ? 'ON' : 'OFF';
    if (!on && typeof HelpTips !== 'undefined') HelpTips.clear();
  },

  toggleSimpleHints() {
    this.state.settings.simpleHints = !this.state.settings.simpleHints;
    this.updateHintToggleUI();
    this.saveData(true);
    this.renderCurrentPage();
  },

  toggleSidebar() {
    const open = document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebar-backdrop').classList.toggle('open', open);
  },

  closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
  },

  markTask(key) { if (!this.state.practice.tasks[key]) { this.state.practice.tasks[key] = true; this.saveData(true); } },

  navigate(page) {
    this.currentPage = page;
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.page === page));
    this.closeSidebar();
    const titles = {
      dashboard: 'Home',
      deadlines: 'Tasks & Deadlines',
      leads: 'Leads',
      organizations: 'Companies',
      contacts: 'People',
      opportunities: 'Deals',
      interactions: 'Calls & Notes',
      pipeline: 'Deal Board',
      tickets: 'Tickets',
      helpdesk: 'L1 Helpdesk',
      kb: 'Help Guides',
      status: 'System Status',
      quizzes: 'Quizzes',
      results: 'Student Results',
      learn: 'Practice & Guide',
      settings: 'Settings',
    };
    document.getElementById('topbar-title').textContent = titles[page] || page;
    this.renderCurrentPage();
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (page === 'results' && this.currentUser?.accountType === 'Admin' && this.cloud?.isConfigured()) {
      this.cloud.syncResults(true);
    }
  },

  renderCurrentPage() {
    const root = document.getElementById('main-content');
    if (!root || typeof Views === 'undefined') return;
    const fn = Views[this.currentPage] || Views.dashboard;
    root.innerHTML = fn.call(Views);
  },

  openModal(title, bodyHtml, { kicker = 'NLS CRM', wide = false } = {}) {
    document.getElementById('modal-kicker').textContent = kicker;
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('app-modal-card').classList.toggle('wide', wide);
    document.getElementById('app-modal').classList.remove('hidden');
  },

  closeModal() { document.getElementById('app-modal').classList.add('hidden'); },

  toast(message, kind = '') {
    const stack = document.getElementById('toast-stack');
    const div = document.createElement('div');
    div.className = `toast ${kind}`;
    div.textContent = message;
    stack.appendChild(div);
    setTimeout(() => { div.style.opacity = '0'; div.style.transition = 'opacity 0.2s'; setTimeout(() => div.remove(), 220); }, 3000);
  },

  openGlobalSearch() {
    this.openModal('Search Everything', `
      <input class="input" id="gs-input" style="width:100%;font-size:14px;padding:10px 12px" placeholder="Search leads, companies, people, deals, tasks, TKT-1001, or KB-101…" oninput="App.renderGlobalSearchResults(this.value)" />
      <div id="gs-results" style="margin-top:10px;max-height:55vh;overflow-y:auto"></div>
    `, { kicker: 'Search · Ctrl+K' });
    setTimeout(() => { document.getElementById('gs-input')?.focus(); this.renderGlobalSearchResults(''); }, 30);
  },

  renderGlobalSearchResults(rawQuery) {
    const box = document.getElementById('gs-results'); if (!box) return;
    const q = String(rawQuery || '').trim().toLowerCase();
    const s = this.state;
    const groups = [
      { title: 'Tasks & Deadlines', items: (s.tasks || []).filter((t) => !q || [t.title, t.owner, t.relatedName].some((v) => String(v || '').toLowerCase().includes(q))).slice(0, 4).map((t) => ({ main: t.title, sub: `${t.dueDate} ${t.dueTime || ''} · ${t.status}`, fn: `App.closeModal(); App.navigate('deadlines'); Actions.openTaskForm(${t.id})` })) },
      { title: 'Help Guides', items: (s.knowledgeBase || []).filter((k) => !q || [k.id, k.title, k.category, k.steps].some((v) => String(v || '').toLowerCase().includes(q))).slice(0, 4).map((k) => ({ main: `${k.id} (${k.version}): ${k.title}`, sub: `${k.category} · ${k.status}`, fn: `App.closeModal(); App.navigate('kb'); Actions.openKBDetail('${App.esc(k.id)}')` })) },
      { title: 'Leads', items: (s.leads || []).filter((l) => !q || [l.name, l.company, l.phone, l.city].some((v) => String(v || '').toLowerCase().includes(q))).slice(0, 4).map((l) => ({ main: l.name, sub: `${l.company || 'Individual'} · ${l.status}`, fn: `App.closeModal(); App.navigate('leads'); Actions.openLeadForm(${l.id})` })) },
      { title: 'Companies', items: (s.organizations || []).filter((o) => !q || [o.name, o.city, o.owner].some((v) => String(v || '').toLowerCase().includes(q))).slice(0, 4).map((o) => ({ main: o.name, sub: `${o.type} · ${o.city || '—'}`, fn: `Actions.openOrg360(${o.id})` })) },
      { title: 'People', items: (s.contacts || []).filter((c) => !q || [c.fullName, c.email, c.phone, c.position].some((v) => String(v || '').toLowerCase().includes(q))).slice(0, 4).map((c) => ({ main: c.fullName, sub: `${c.position || 'Contact'} · ${this.getOrgName(c.orgId)}`, fn: `Actions.openContactForm(${c.id})` })) },
      { title: 'Deals', items: (s.opportunities || []).filter((o) => !q || [o.name, o.stage, o.status].some((v) => String(v || '').toLowerCase().includes(q))).slice(0, 4).map((o) => ({ main: o.name, sub: `${o.stage} · ${this.formatINR(o.value)}`, fn: `Actions.openOppForm(${o.id})` })) },
      { title: 'Tickets', items: (s.tickets || []).filter((t) => !q || [`tkt-${t.id}`, t.subject, t.category, t.subcategory, this.getOrgName(t.orgId)].some((v) => String(v || '').toLowerCase().includes(q))).slice(0, 4).map((t) => ({ main: `TKT-${t.id}: ${t.subject}`, sub: `${this.getOrgName(t.orgId)} · ${t.status}`, fn: `Actions.openTicketDetail(${t.id})` })) },
    ].filter((g) => g.items.length);
    box.innerHTML = groups.length
      ? groups.map((g) => `<div class="gs-group"><div class="gs-group-title">${g.title}</div>${g.items.map((it) => `<div class="gs-item" onclick="${it.fn}"><div><strong>${this.esc(it.main)}</strong><div class="cell-sub">${this.esc(it.sub)}</div></div><span class="cell-sub">Open</span></div>`).join('')}</div>`).join('')
      : `<div class="empty-state">Nothing matched "${this.esc(rawQuery)}".</div>`;
  },

  downloadText(filename, content, mime = 'text/plain;charset=utf-8') {
    const blob = new Blob([content], { type: mime }); const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  },

  csvEscape(v) { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; },

  exportCSV(entity) {
    const rows = this.state[entity] || []; if (!rows.length) return this.toast('Nothing to download yet', 'warn');
    const keys = Object.keys(rows[0]).filter((k) => !['history', 'escalation'].includes(k));
    this.downloadText(`nls-crm-${entity}-${this.today()}.csv`, [keys.join(','), ...rows.map((r) => keys.map((k) => this.csvEscape(r[k])).join(','))].join('\r\n'), 'text/csv;charset=utf-8');
    this.toast(`Downloaded ${entity}.csv`, 'ok');
  },

  downloadCSVTemplate(entity) {
    const t = {
      organizations: 'priority,name,type,owner,phone,city,state,notes',
      contacts: 'priority,fullName,type,owner,orgId,position,email,phone,city,state,notes',
      leads: 'name,company,phone,email,source,status,assignedTo,estimatedValue,nextFollowUp,city,notes',
      opportunities: 'name,orgId,contactId,status,stage,value,probability,expectedClose,source,notes',
      interactions: 'date,priority,type,owner,orgId,contactId,oppId,notes',
      tickets: 'subject,orgId,contactId,category,subcategory,priority,status,tier,assignedTo,kbRef,description,resolution',
    };
    this.downloadText(`template-${entity}.csv`, (t[entity] || 'name,notes') + '\r\n', 'text/csv;charset=utf-8');
  },

  parseCSV(text) {
    const rows = []; let cur = '', row = [], inQ = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') inQ = false; else cur += ch; }
      else { if (ch === '"') inQ = true; else if (ch === ',') { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); if (row.some((c) => c.trim())) rows.push(row); row = []; cur = ''; } else cur += ch; }
    }
    if (cur || row.length) { row.push(cur); if (row.some((c) => c.trim())) rows.push(row); }
    if (rows.length < 2) return [];
    const h = rows[0].map((x) => x.trim());
    return rows.slice(1).map((r) => { const o = {}; h.forEach((k, i) => { o[k] = (r[i] ?? '').trim(); }); return o; });
  },

  triggerImportCSV(entity) {
    if (!this.canWrite()) return this.toast('View Only role cannot import', 'warn');
    const input = document.getElementById('hidden-file-input'); input.accept = '.csv'; input.value = '';
    input.onchange = (e) => {
      const file = e.target.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const items = this.parseCSV(String(reader.result || ''));
        if (!items.length) return this.toast('CSV file is empty', 'warn');
        const list = this.state[entity] || []; let added = 0;
        for (const item of items) {
          const obj = { ...item, id: this.nextId(list, entity === 'tickets' ? 1001 : 1) };
          if (entity === 'opportunities') { obj.value = Number(obj.value) || 0; obj.probability = Number(obj.probability) || 0; obj.orgId = Number(obj.orgId) || null; obj.contactId = Number(obj.contactId) || null; }
          if (entity === 'contacts') obj.orgId = Number(obj.orgId) || null;
          if (entity === 'leads') obj.estimatedValue = Number(obj.estimatedValue) || 0;
          if (entity === 'interactions') { obj.orgId = Number(obj.orgId) || null; obj.contactId = Number(obj.contactId) || null; obj.oppId = Number(obj.oppId) || null; }
          if (entity === 'tickets') { obj.orgId = Number(obj.orgId) || null; obj.contactId = Number(obj.contactId) || null; obj.tier = obj.tier || 'L1'; obj.status = obj.status || 'Open'; obj.priority = obj.priority || 'Medium'; obj.slaHours = this.slaForPriority(obj.priority); obj.createdDate = this.today(); obj.history = [{ date: this.nowStamp(), author: 'Excel Import', note: 'Added from CSV.' }]; }
          list.push(obj); added++;
        }
        this.state[entity] = list; this.logActivity(`Added ${added} item(s) from Excel CSV`, entity);
        this.saveData(true); this.toast(`Added ${added} record(s)`, 'ok'); this.renderCurrentPage();
      };
      reader.readAsText(file);
    };
    input.click();
  },

  exportFullBackupJSON() {
    this.downloadText(`nls-crm-backup-${this.today()}.json`, JSON.stringify(this.state, null, 2), 'application/json');
    this.toast('Backup saved to your downloads', 'ok');
  },

  triggerImportBackupJSON() {
    if (!this.canWrite()) return this.toast('View Only role cannot restore', 'warn');
    const input = document.getElementById('hidden-file-input'); input.accept = '.json'; input.value = '';
    input.onchange = (e) => {
      const file = e.target.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          if (!parsed.organizations || !parsed.contacts) return this.toast('This is not a valid backup file', 'err');
          this.state = parsed; this.ensureShape();
          this.saveData(true); this.updateHintToggleUI(); this.renderCurrentPage();
          this.toast('Backup loaded', 'ok');
        } catch (_) { this.toast('Could not read file', 'err'); }
      };
      reader.readAsText(file);
    };
    input.click();
  },

  async createServerBackup() {
    if (this.storageMode !== 'local-server') return this.exportFullBackupJSON();
    const res = await fetch('/api/backup', { method: 'POST' });
    const json = await res.json();
    if (json.ok) this.toast('Safety copy saved on PC', 'ok'); else this.toast('Backup failed', 'err');
  },

  async saveSyncFolder() {
    const folder = document.getElementById('sync-folder-input')?.value.trim() || '';
    if (this.storageMode !== 'local-server') return this.toast('Folder sync works on your local PC server', 'warn');
    const res = await fetch('/api/storage-config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ syncFolder: folder }) });
    const json = await res.json();
    if (json.ok) { this.storageConfig = json.storageConfig; this.updateStorageUI(); this.toast('Sync folder saved', 'ok'); }
    else this.toast(json.error || 'Error', 'err');
  },

  async resetDemoData() {
    if (!this.canDelete()) return this.toast('Only Admin can clear data', 'warn');
    if (!confirm('Clear all CRM records and start fresh? (Help Guides and dropdown lists stay saved.)')) return;
    if (this.storageMode === 'local-server') {
      const res = await fetch('/api/reset', { method: 'POST' });
      const json = await res.json();
      if (json.ok) { this.state = json.data; this.lastMtimeMs = json.mtimeMs || this.lastMtimeMs; }
    } else if (window.NLS_SEED_DATA) {
      this.state = JSON.parse(JSON.stringify(window.NLS_SEED_DATA));
    }
    this.ensureShape(); this.saveData(true); this.renderCurrentPage();
    this.toast('All records cleared', 'ok');
  },

  // --- LOGIN & CREATE ACCOUNT (Students & Admin) ---
  auth: {
    async hashPassword(password, salt) {
      const input = `${salt}:${password}`;
      if (window.crypto && window.crypto.subtle) {
        const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
      // Simple fallback if Web Crypto is unavailable
      let h = 2166136261;
      for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return 'fb-' + (h >>> 0).toString(16);
    },

    makeSalt() {
      const arr = new Uint8Array(12);
      if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(arr);
      else for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
      return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
    },

    showError(msg) {
      const el = document.getElementById('auth-error');
      if (!el) return;
      if (!msg) { el.classList.add('hidden'); el.textContent = ''; return; }
      el.textContent = msg;
      el.classList.remove('hidden');
    },

    switchTab(tab) {
      this.showError('');
      const isSignIn = tab === 'signin';
      document.getElementById('auth-tab-signin')?.classList.toggle('active', isSignIn);
      document.getElementById('auth-tab-signup')?.classList.toggle('active', !isSignIn);
      document.getElementById('auth-signin-form')?.classList.toggle('hidden', !isSignIn);
      document.getElementById('auth-signup-form')?.classList.toggle('hidden', isSignIn);
    },

    ADMIN_INVITE_CODE: '2026',

    pickSignInRole(role) {
      document.getElementById('signin-role').value = role;
      document.querySelectorAll('[data-signin-role]').forEach((b) => b.classList.toggle('active', b.dataset.signinRole === role));
      const invWrap = document.getElementById('signin-invite-wrap');
      const inv = document.getElementById('signin-invite');
      if (invWrap) invWrap.classList.toggle('hidden', role !== 'Admin');
      if (inv) { inv.required = role === 'Admin'; if (role !== 'Admin') inv.value = ''; }
      this.showError('');
    },

    pickSignUpRole(role) {
      document.getElementById('signup-role').value = role;
      document.querySelectorAll('[data-signup-role]').forEach((b) => b.classList.toggle('active', b.dataset.signupRole === role));
      const invWrap = document.getElementById('signup-invite-wrap');
      const inv = document.getElementById('signup-invite');
      if (invWrap) invWrap.classList.toggle('hidden', role !== 'Admin');
      if (inv) { inv.required = role === 'Admin'; if (role !== 'Admin') inv.value = ''; }
      this.showError('');
    },

    restoreOrShowGate() {
      try {
        const raw = localStorage.getItem(App.SESSION_KEY);
        if (raw) {
          const sess = JSON.parse(raw);
          const match = (App.state.authUsers || []).find((u) => u.email.toLowerCase() === String(sess.email || '').toLowerCase());
          if (match) {
            this.enterApp(match);
            return;
          }
          if (sess.cloudAuth && sess.email && App.cloud?.isConfigured()) {
            this.enterApp(sess);
            return;
          }
        }
      } catch (_) {}
      this.showGate();
    },

    showGate() {
      App.currentUser = null;
      document.getElementById('app-shell')?.classList.add('hidden');
      document.getElementById('auth-screen')?.classList.remove('hidden');
      if (App.reminderTimer) { clearInterval(App.reminderTimer); App.reminderTimer = null; }
      // If no accounts exist yet (fresh Netlify deploy), open Create Account first
      const hasAccounts = (App.state.authUsers || []).length > 0;
      this.switchTab(hasAccounts ? 'signin' : 'signup');
      this.pickSignInRole('Student');
      this.pickSignUpRole('Student');
    },

    enterApp(user) {
      App.currentUser = { id: user.id, name: user.name, email: user.email, accountType: user.accountType, cloudAuth: Boolean(user.cloudAuth) };
      try { localStorage.setItem(App.SESSION_KEY, JSON.stringify(App.currentUser)); } catch (_) {}

      // Set workspace role cleanly based on account type
      if (user.accountType === 'Admin') {
        const savedRole = localStorage.getItem('nls_crm_role');
        App.currentRole = savedRole || 'Admin';
      } else {
        App.currentRole = 'L1 Agent';
      }

      document.getElementById('user-display-name').textContent = user.name;
      document.getElementById('user-display-role').textContent = `${user.accountType} · ${user.email}`;
      const av = document.getElementById('user-avatar-initial');
      if (av) av.textContent = (String(user.name || 'N').trim()[0] || 'N').toUpperCase();
      document.getElementById('admin-role-wrap')?.classList.toggle('hidden', user.accountType !== 'Admin');
      document.getElementById('nav-results')?.classList.toggle('hidden', user.accountType !== 'Admin');
      const roleSel = document.getElementById('role-switcher');
      if (roleSel) roleSel.value = App.currentRole;

      document.getElementById('auth-screen')?.classList.add('hidden');
      document.getElementById('app-shell')?.classList.remove('hidden');

      App.updateBadges();
      App.navigate('dashboard');
      setTimeout(() => App.checkDeadlineReminders(), 1200);
      if (App.reminderTimer) clearInterval(App.reminderTimer);
      App.reminderTimer = setInterval(() => App.checkDeadlineReminders(), 30000);
    },

    async handleSignIn(e) {
      e.preventDefault();
      this.showError('');
      const role = document.getElementById('signin-role').value;
      const email = document.getElementById('signin-email').value.trim().toLowerCase();
      const password = document.getElementById('signin-password').value;
      const inviteCode = (document.getElementById('signin-invite')?.value || '').trim();

      if (role === 'Admin' && inviteCode !== this.ADMIN_INVITE_CODE) {
        return this.showError('Invalid Admin invite code. Please enter the correct invite code.');
      }

      // If Google Drive backend is connected, verify account against Drive Sheet first
      if (App.cloud?.isConfigured()) {
        try {
          const saltRes = await App.cloud.call('getSalt', { email });
          if (saltRes && saltRes.ok && saltRes.salt) {
            const cloudHash = await this.hashPassword(password, saltRes.salt);
            const loginRes = await App.cloud.call('login', { email, accountType: role, passwordHash: cloudHash, inviteCode });
            if (!loginRes.ok) return this.showError(loginRes.error || 'Could not sign in.');
            const cloudUser = { ...loginRes.user, cloudAuth: true };
            document.getElementById('signin-password').value = '';
            if (document.getElementById('signin-invite')) document.getElementById('signin-invite').value = '';
            this.enterApp(cloudUser);
            App.toast(`Welcome, ${cloudUser.name}!`, 'ok');
            if (cloudUser.accountType === 'Admin') App.cloud.syncResults(true);
            else App.cloud.pushPendingSubmissions();
            return;
          }
          if (saltRes && !saltRes.ok && !saltRes.notFound) {
            return this.showError(saltRes.error || 'Could not reach Google Drive database.');
          }
        } catch (err) {
          // Network unreachable — fall through to local account check
        }
      }

      const user = (App.state.authUsers || []).find((u) => u.email.toLowerCase() === email);
      if (!user) return this.showError('No account found with this email. Please create an account first.');
      if (user.accountType !== role) {
        return this.showError(`This email is registered as ${user.accountType}. Switch Account Type to ${user.accountType} above.`);
      }
      const computed = await this.hashPassword(password, user.salt);
      if (computed !== user.passwordHash) return this.showError('Incorrect password. Please try again.');

      document.getElementById('signin-password').value = '';
      if (document.getElementById('signin-invite')) document.getElementById('signin-invite').value = '';
      this.enterApp(user);
      App.toast(`Welcome, ${user.name}!`, 'ok');
    },

    async handleSignUp(e) {
      e.preventDefault();
      this.showError('');
      const accountType = document.getElementById('signup-role').value;
      const name = document.getElementById('signup-name').value.trim();
      const email = document.getElementById('signup-email').value.trim().toLowerCase();
      const password = document.getElementById('signup-password').value;
      const confirmPw = document.getElementById('signup-confirm').value;
      const inviteCode = (document.getElementById('signup-invite')?.value || '').trim();

      if (accountType === 'Admin' && inviteCode !== this.ADMIN_INVITE_CODE) {
        return this.showError('Invalid Admin invite code. Only authorized Admins can register.');
      }

      if (!name) return this.showError('Please enter your full name.');
      if (password.length < 6) return this.showError('Password must be at least 6 characters.');
      if (password !== confirmPw) return this.showError('Passwords do not match.');

      const salt = this.makeSalt();
      const passwordHash = await this.hashPassword(password, salt);
      let cloudAuth = false;

      if (App.cloud?.isConfigured()) {
        try {
          const regRes = await App.cloud.call('register', { name, email, accountType, salt, passwordHash, inviteCode });
          if (!regRes.ok) return this.showError(regRes.error || 'Could not save account to Google Drive.');
          cloudAuth = true;
        } catch (err) {
          return this.showError('Could not connect to Google Drive database right now. Please check your internet and try again.');
        }
      } else if ((App.state.authUsers || []).some((u) => u.email.toLowerCase() === email)) {
        return this.showError('An account with this email already exists. Please sign in.');
      }

      const newUser = {
        id: App.nextId(App.state.authUsers),
        name,
        email,
        accountType,
        salt,
        passwordHash,
        cloudAuth,
        createdAt: App.nowStamp(),
      };
      if (!(App.state.authUsers || []).some((u) => u.email.toLowerCase() === email)) {
        App.state.authUsers.push(newUser);
      }

      // Also add to Team Members dropdown if not already listed
      if (!(App.state.users || []).some((u) => u.email.toLowerCase() === email)) {
        App.state.users.push({
          id: App.nextId(App.state.users),
          name,
          email,
          role: accountType === 'Admin' ? 'Admin' : 'L1 Agent',
          active: true,
        });
      }

      App.logActivity(`New ${accountType} account created: ${name}`, 'settings', name);
      await App.saveData(true);
      e.target.reset();
      this.enterApp(newUser);
      App.toast(cloudAuth ? `Account saved to Google Drive! Welcome, ${name}.` : `Account created! Welcome, ${name}.`, 'ok');
    },

    signOut() {
      try { localStorage.removeItem(App.SESSION_KEY); } catch (_) {}
      const em = document.getElementById('signin-email');
      const pw = document.getElementById('signin-password');
      if (em) em.value = '';
      if (pw) pw.value = '';
      App.closeModal();
      App.closeSidebar();
      if (typeof HelpTips !== 'undefined') HelpTips.clear();
      this.showGate();
      App.toast('Signed out', '');
    },
  },

  // --- MULTI-SET QUIZZES (60+ Questions, 10 per Set, Difficulty Filter + Local Gemini Generator) ---
  quiz: {
    difficultyFilter: 'All',
    activeSetId: null,
    generating: false,

    getAllSets() {
      const base = Array.isArray(window.NLS_QUIZ_SETS) ? window.NLS_QUIZ_SETS : [];
      const custom = Array.isArray(App.state?.practice?.customQuizSets) ? App.state.practice.customQuizSets : [];
      return [...base, ...custom];
    },

    getSet(id) {
      return this.getAllSets().find((s) => s.id === id) || null;
    },

    getProgress(setId) {
      App.state.practice.quizProgress = App.state.practice.quizProgress || {};
      if (!App.state.practice.quizProgress[setId]) {
        App.state.practice.quizProgress[setId] = { answers: {}, score: null, best: null };
      }
      return App.state.practice.quizProgress[setId];
    },

    setDifficulty(level) {
      this.difficultyFilter = level;
      this.activeSetId = null;
      App.renderCurrentPage();
    },

    openSet(id) {
      this.activeSetId = id;
      App.renderCurrentPage();
      window.scrollTo({ top: 0, behavior: 'instant' });
    },

    backToSets() {
      this.activeSetId = null;
      App.renderCurrentPage();
    },

    selectOption(setId, qi, oi) {
      const p = this.getProgress(setId);
      p.answers[qi] = oi;
      p.score = null;
      App.saveData(true);
      App.renderCurrentPage();
    },

    checkSet(setId) {
      const set = this.getSet(setId);
      if (!set) return;
      const p = this.getProgress(setId);
      const answered = Object.keys(p.answers).length;
      if (answered < set.questions.length) {
        if (!confirm(`You answered ${answered} of ${set.questions.length} questions. Check score now anyway?`)) return;
      }
      let score = 0;
      set.questions.forEach((q, i) => {
        if (Number(p.answers[i]) === Number(q.a)) score++;
      });
      p.score = score;
      if (p.best === null || p.best === undefined || score > p.best) p.best = score;

      // Record individual submission for Admin Student Results tracking
      App.state.quizSubmissions = App.state.quizSubmissions || [];
      const subRecord = {
        id: App.nextId(App.state.quizSubmissions),
        clientKey: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userName: App.currentUser?.name || 'Guest',
        userEmail: App.currentUser?.email || '—',
        accountType: App.currentUser?.accountType || 'Student',
        setId: set.id,
        setTitle: set.title,
        difficulty: set.difficulty,
        score,
        total: set.questions.length,
        pct: Math.round((score / set.questions.length) * 100),
        submittedAt: App.nowStamp(),
        cloudSynced: false,
      };
      App.state.quizSubmissions.unshift(subRecord);

      App.logActivity(`Completed quiz "${set.title}" — ${score}/${set.questions.length}`, 'quizzes');
      App.saveData(true);
      if (App.cloud?.isConfigured()) {
        App.cloud.submitQuiz(subRecord);
      }
      App.toast(`Score: ${score} / ${set.questions.length}`, score >= 7 ? 'ok' : 'warn');
      App.renderCurrentPage();
    },

    resetSet(setId) {
      const p = this.getProgress(setId);
      p.answers = {};
      p.score = null;
      App.saveData(true);
      App.renderCurrentPage();
    },

    startRandomMix(diff = null) {
      const chosenDiff = diff || this.difficultyFilter || 'All';
      const pool = [];
      for (const s of this.getAllSets()) {
        if (chosenDiff !== 'All' && s.difficulty !== chosenDiff) continue;
        s.questions.forEach((q) => pool.push({ ...q }));
      }
      const sourcePool = pool.length >= 10 ? pool : this.getAllSets().flatMap((s) => s.questions.map((q) => ({ ...q })));
      // Fisher-Yates shuffle
      for (let i = sourcePool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [sourcePool[i], sourcePool[j]] = [sourcePool[j], sourcePool[i]];
      }
      const picked = sourcePool.slice(0, 10);
      const mixId = `mix-${Date.now()}`;
      const num = (App.state.practice.customQuizSets || []).length + 1;
      const newSet = {
        id: mixId,
        title: `Quick Mix #${num} (${chosenDiff})`,
        difficulty: chosenDiff === 'All' ? 'Medium' : chosenDiff,
        topic: `10 shuffled ${chosenDiff === 'All' ? 'mixed-difficulty' : chosenDiff.toLowerCase()} practice questions`,
        custom: true,
        questions: picked,
      };
      App.state.practice.customQuizSets.unshift(newSet);
      App.saveData(true);
      App.updateBadges();
      this.activeSetId = mixId;
      App.toast('Created a fresh 10-question quiz!', 'ok');
      App.renderCurrentPage();
    },

    deleteCustomSet(setId) {
      if (!confirm('Remove this custom quiz set?')) return;
      App.state.practice.customQuizSets = (App.state.practice.customQuizSets || []).filter((s) => s.id !== setId);
      if (this.activeSetId === setId) this.activeSetId = null;
      App.saveData(true);
      App.updateBadges();
      App.renderCurrentPage();
    },

    openGenerateModal() {
      App.openModal('Generate New 10-Question Quiz', `
        <form onsubmit="App.quiz.handleGenerate(event)">
          <div class="form-grid">
            <div class="form-field">
              <label>Difficulty</label>
              <select class="select" name="difficulty">
                <option value="Easy">Easy</option>
                <option value="Medium" selected>Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
            <div class="form-field">
              <label>Topic</label>
              <select class="select" name="topic">
                <option value="CRM basics, Companies, People & Leads">CRM Basics &amp; Leads</option>
                <option value="Deals, Deal Board & Expected Money">Deals &amp; Pipeline</option>
                <option value="Support Tickets, Issue Types & L1 Helpdesk">Tickets &amp; L1 Helpdesk</option>
                <option value="Help Guides, Version Control & Hand-off Notes">Help Guides &amp; Hand-offs</option>
                <option value="Security, MFA, Privacy & Deadlines">Security, Privacy &amp; Deadlines</option>
                <option value="Full Module 9 mixed review">Full Module 9 Mixed Review</option>
              </select>
            </div>
          </div>
          <p class="cell-sub" style="margin-top:10px">Creates a fresh 10-question set you can practice right away and retake anytime.</p>
          <div class="form-footer">
            <button type="button" class="btn secondary" onclick="App.closeModal()">Cancel</button>
            <button type="submit" class="btn primary">Create 10 Questions</button>
          </div>
        </form>
      `, { kicker: 'Quiz Generator' });
    },

    async handleGenerate(e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const difficulty = fd.get('difficulty') || 'Medium';
      const topic = fd.get('topic') || 'Full Module 9 mixed review';
      App.closeModal();

      if (App.storageMode === 'local-server') {
        this.generating = true;
        App.renderCurrentPage();
        try {
          const res = await fetch('/api/quiz/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ difficulty, topic }),
          });
          const json = await res.json();
          if (!json.ok) throw new Error(json.error || 'Could not generate quiz');
          const id = `gen-${Date.now()}`;
          const newSet = {
            id,
            title: `Fresh Set: ${topic.split(',')[0]}`,
            difficulty,
            topic,
            custom: true,
            questions: json.questions,
          };
          App.state.practice.customQuizSets.unshift(newSet);
          App.saveData(true);
          App.updateBadges();
          this.activeSetId = id;
          App.toast(`Created 10 new ${difficulty} questions!`, 'ok');
        } catch (err) {
          App.toast(err.message + ' — creating a fresh shuffled set instead.', 'warn');
          this.startRandomMix(difficulty);
        } finally {
          this.generating = false;
          App.renderCurrentPage();
        }
      } else {
        this.startRandomMix(difficulty);
      }
    },
  },
  // --- GOOGLE DRIVE BACKEND SYNC (via Google Apps Script Web App) ---
  cloud: {
    URL_KEY: 'nls_crm_gas_url',
    syncing: false,
    lastSheetUrl: '',
    lastSyncMsg: '',

    getUrl() {
      const saved = (localStorage.getItem(this.URL_KEY) || '').trim();
      const builtIn = (window.NLS_CLOUD_CONFIG?.gasUrl || '').trim();
      return saved || builtIn;
    },

    isConfigured() {
      const u = this.getUrl();
      return Boolean(u && /^https:\/\/script\.google\.com\/macros\/s\//.test(u));
    },

    async call(action, payload = {}) {
      const url = this.getUrl();
      if (!url) throw new Error('Google Drive Web App URL is not set.');
      const res = await fetch(url, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, ...payload }),
      });
      const text = await res.text();
      let json;
      try { json = JSON.parse(text); } catch (_) {
        throw new Error('Unexpected response from Google Apps Script. Make sure access is set to "Anyone".');
      }
      return json;
    },

    async saveUrl() {
      const input = document.getElementById('gas-url-input');
      const val = (input?.value || '').trim();
      if (!val) {
        localStorage.removeItem(this.URL_KEY);
        this.lastSheetUrl = '';
        this.lastSyncMsg = '';
        App.updateStorageUI();
        App.toast('Disconnected Google Drive database URL', '');
        App.renderCurrentPage();
        return;
      }
      if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/.test(val)) {
        return App.toast('Please paste a valid Apps Script Web App URL ending in /exec', 'warn');
      }
      localStorage.setItem(this.URL_KEY, val);
      App.updateStorageUI();
      await this.testConnection();
      App.renderCurrentPage();
    },

    async testConnection() {
      if (!this.isConfigured()) return App.toast('Paste your Apps Script Web App URL first', 'warn');
      try {
        const res = await this.call('ping');
        if (res.ok) {
          this.lastSheetUrl = res.sheetUrl || '';
          this.lastSyncMsg = `Connected: ${res.sheetName} (${res.usersCount} users · ${res.submissionsCount} results)`;
          App.toast(this.lastSyncMsg, 'ok');
          return true;
        }
        this.lastSyncMsg = res.error || 'Connection error';
        App.toast(this.lastSyncMsg, 'err');
        return false;
      } catch (err) {
        this.lastSyncMsg = err.message || 'Could not reach Google Drive';
        App.toast(this.lastSyncMsg, 'err');
        return false;
      }
    },

    async submitQuiz(sub) {
      if (!this.isConfigured() || !sub) return false;
      try {
        const res = await this.call('submitQuiz', { submission: sub });
        if (res.ok) {
          sub.cloudSynced = true;
          App.saveData(true);
          return true;
        }
      } catch (_) {}
      return false;
    },

    async pushPendingSubmissions() {
      if (!this.isConfigured()) return 0;
      const pending = (App.state.quizSubmissions || []).filter((r) => !r.cloudSynced);
      let pushed = 0;
      for (const r of pending) {
        if (!r.clientKey) r.clientKey = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const ok = await this.submitQuiz(r);
        if (ok) pushed++;
      }
      return pushed;
    },

    async syncResults(silent = false) {
      if (!this.isConfigured()) {
        if (!silent) App.toast('Google Drive database is not connected yet', 'warn');
        return false;
      }
      if (this.syncing) return false;
      this.syncing = true;
      if (App.currentPage === 'results') App.renderCurrentPage();
      try {
        await this.pushPendingSubmissions();
        const res = await this.call('getResults', { inviteCode: App.auth.ADMIN_INVITE_CODE });
        if (!res.ok) {
          if (!silent) App.toast(res.error || 'Could not load results from Drive', 'err');
          return false;
        }
        if (res.sheetUrl) this.lastSheetUrl = res.sheetUrl;
        const cloudRows = Array.isArray(res.submissions) ? res.submissions : [];
        const cloudKeys = new Set(cloudRows.map((x) => x.clientKey || x.id));
        const localUnsynced = (App.state.quizSubmissions || []).filter((r) => !r.cloudSynced && !cloudKeys.has(r.clientKey || r.id));
        App.state.quizSubmissions = [...localUnsynced, ...cloudRows];
        this.lastSyncMsg = `Synced ${cloudRows.length} result(s) from Google Drive`;
        App.saveData(true);
        if (!silent) App.toast(this.lastSyncMsg, 'ok');
        return true;
      } catch (err) {
        if (!silent) App.toast('Sync failed: ' + (err.message || 'network error'), 'err');
        return false;
      } finally {
        this.syncing = false;
        App.updateBadges();
        if (App.currentPage === 'results' || App.currentPage === 'settings') App.renderCurrentPage();
      }
    },

    async copyScript() {
      try {
        const res = await fetch('./Code.gs', { cache: 'no-store' });
        if (!res.ok) throw new Error('Could not load Code.gs');
        const code = await res.text();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(code);
          App.toast('Apps Script copied! Paste it at script.google.com', 'ok');
          return;
        }
        App.openModal('Copy Google Apps Script', `<p class="cell-sub" style="margin-bottom:8px">Copy this script and paste it into <strong>script.google.com</strong>:</p><textarea class="textarea" style="min-height:280px;font-family:monospace;font-size:12px" readonly onclick="this.select()">${App.esc(code)}</textarea>`, { kicker: 'Google Drive Setup', wide: true });
      } catch (err) {
        App.toast('Could not load Code.gs — copy it from the GitHub repo.', 'warn');
      }
    },
  },
};

window.addEventListener('DOMContentLoaded', () => App.init());
