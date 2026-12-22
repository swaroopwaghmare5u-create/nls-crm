/* NLS CRM — Simple Everyday English Views, Tasks & Deadlines, Module 9 Workflows */
const Views = {
  decisionTrees: {
    connectivity: {
      title: 'No Internet / Connection',
      kbRef: 'KB-105 v1.1',
      steps: [
        'Write down what the customer sees (no internet, slow page, or timeout).',
        'Check who is affected: just one computer or the whole shop/office?',
        'Open System Status first to see if there is already a known problem.',
        'Try only approved simple checks: cable/Wi-Fi, reload one page, reconnect VPN once.',
        'Check if it works again and note the exact time.',
        'If still broken or many users are stuck, pass to L2 with error details.',
      ],
    },
    login: {
      title: 'Cannot Sign In',
      kbRef: 'KB-101 v2.1',
      steps: [
        'Check who is calling and confirm the right account before sharing any details.',
        'Ask what is happening: wrong password, locked account, or code (MFA) problem?',
        'Check System Status to confirm login is working.',
        'Never ask for or save the customer’s password. Send the normal reset link instead.',
        'If locked for safety or they ask to skip MFA, pass to Security (KB-106 v3.0).',
        'Confirm they can sign in and write a short factual note.',
      ],
    },
    order: {
      title: 'Order Status Mismatch',
      kbRef: 'KB-105 v1.1',
      steps: [
        'Ask for the order number and confirm the right company/person record.',
        'Read earlier notes first so the customer does not have to repeat themselves.',
        'Check System Status for any delay in Order Sync.',
        'Compare the website time with the dispatch/bill time.',
        'Write down the exact difference clearly (do not write card numbers).',
        'If the gap is over 2 hours, pass to L2 with the full hand-off form.',
      ],
    },
  },

  guide(title, text) {
    if (!App.state.settings?.simpleHints) return '';
    return `<div class="guide-note"><strong>${App.esc(title)}:</strong> ${App.esc(text)}</div>`;
  },

  optionsHtml(items, selected = '', includeBlank = false, blankLabel = '— Choose —') {
    let html = includeBlank ? `<option value="">${App.esc(blankLabel)}</option>` : '';
    for (const item of items || []) {
      const val = typeof item === 'object' ? item.value : item;
      const lbl = typeof item === 'object' ? item.label : item;
      html += `<option value="${App.esc(val)}" ${String(val) === String(selected) ? 'selected' : ''}>${App.esc(lbl)}</option>`;
    }
    return html;
  },

  monthBuckets(count = 6) {
    const out = []; const now = new Date();
    for (let i = 0; i < count; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      out.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) });
    }
    return out;
  },

  pastMonths(count = 3) {
    const out = []; const now = new Date();
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) });
    }
    return out;
  },

  // =========================
  // 1. HOME SUMMARY (DASHBOARD)
  // =========================
  dashboard() {
    const s = App.state;
    const today = App.today();
    const orgs = s.organizations || [];
    const contacts = s.contacts || [];
    const leads = s.leads || [];
    const opps = s.opportunities || [];
    const interactions = s.interactions || [];
    const tickets = s.tickets || [];
    const kb = s.knowledgeBase || [];
    const svcs = s.serviceStatus || [];
    const feed = (s.activityFeed || []).slice(0, 7);

    const activeLeads = leads.filter((l) => l.status !== 'Converted');
    const dueLeads = activeLeads.filter((l) => l.nextFollowUp && l.nextFollowUp <= today && l.status !== 'Not Interested');
    const openOpps = opps.filter((o) => o.status === 'Open');
    const wonOpps = opps.filter((o) => o.status === 'Closed');
    const lostOpps = opps.filter((o) => ['Lost', 'Abandoned'].includes(o.status));
    const decided = wonOpps.length + lostOpps.length;
    const winRate = decided ? ((wonOpps.length / decided) * 100).toFixed(1) : '0.0';

    const possibleMoney = openOpps.reduce((a, o) => a + Number(o.value || 0), 0);
    const expectedMoney = openOpps.reduce((a, o) => a + (Number(o.value || 0) * Number(o.probability || 0)) / 100, 0);
    const wonMoney = wonOpps.reduce((a, o) => a + Number(o.value || 0), 0);
    const lostMoney = lostOpps.reduce((a, o) => a + Number(o.value || 0), 0);

    const openTickets = tickets.filter((t) => !['Resolved', 'Closed'].includes(t.status));
    const passedTickets = openTickets.filter((t) => t.tier !== 'L1');
    const urgentTickets = openTickets.filter((t) => ['Urgent', 'High'].includes(t.priority));
    const fixedCount = tickets.filter((t) => ['Resolved', 'Closed'].includes(t.status)).length;
    const fixedRate = tickets.length ? Math.round((fixedCount / tickets.length) * 100) : 0;
    const oldGuides = kb.filter((k) => k.status === 'Outdated' || k.status === 'Under Review').length;
    const downSvcs = svcs.filter((x) => x.status !== 'Operational');

    const upcomingDeadlines = App.getUnifiedDeadlines().filter((x) => !x.done).slice(0, 5);
    const dueAlerts = App.getAlertDeadlines().length;

    const stages = s.settings.stages || ['Lead', 'Qualified', 'Demo', 'Proposal', 'Closed'];
    const maxStage = Math.max(1, ...stages.map((st) => opps.filter((o) => o.stage === st).length));

    const tktCats = (s.settings.ticketCategories || []).map((c) => ({ name: c, count: tickets.filter((t) => t.category === c).length })).filter((r) => r.count > 0).sort((a, b) => b.count - a.count);
    const maxCat = Math.max(1, ...tktCats.map((r) => r.count));

    const last3 = this.pastMonths(3);
    const iTypes = s.settings.interactionTypes || ['Call', 'Email', 'In Person', 'WhatsApp / SMS', 'LinkedIn', 'Direct Mail'];

    const next6 = this.monthBuckets(6);
    const forecast = next6.map((b) => {
      const mOpps = openOpps.filter((o) => String(o.expectedClose || '').startsWith(b.key));
      return { ...b, pot: mOpps.reduce((a, o) => a + Number(o.value || 0), 0), prob: mOpps.reduce((a, o) => a + (Number(o.value || 0) * Number(o.probability || 0)) / 100, 0) };
    });
    const maxForecast = Math.max(1, ...forecast.map((f) => f.pot));

    return `
      <div class="page-head">
        <div>
          <h1>Home Summary</h1>
          <p class="page-subtitle">See everything happening with your customers, deals, deadlines, and help tickets on one page.</p>
        </div>
        <div class="page-actions">
          <button class="btn secondary" onclick="Actions.printSummary()">Print Summary</button>
          ${App.canWrite() ? `<button class="btn secondary" onclick="Actions.openTaskForm()">New Task</button>` : ''}
          ${App.canWrite() ? `<button class="btn primary" onclick="Actions.openTicketForm()">New Ticket</button>` : ''}
        </div>
      </div>

      <div class="summary-strip" data-tip="Quick Summary|A plain-English snapshot of everything in your CRM right now.|Read this first every morning to plan your day.">
        <p>
          <strong>Today:</strong>
          ${activeLeads.length} active leads (${dueLeads.length} call due),
          ${orgs.length} companies, ${contacts.length} people,
          and ${openOpps.length} open deals worth <strong>${App.formatINR(possibleMoney)}</strong> total
          (<strong>${App.formatINR(expectedMoney)}</strong> expected).
          Won so far: <strong>${App.formatINR(wonMoney)}</strong> (${winRate}% win rate).
          Helpdesk: ${openTickets.length} open tickets (${passedTickets.length} passed to L2, ${fixedRate}% fixed).
        </p>
        <span class="badge ${downSvcs.length ? 'b-amber' : 'b-green'}">${downSvcs.length ? `${downSvcs.length} System Issue` : 'All Systems Working'}</span>
      </div>

      ${(dueAlerts || urgentTickets.length || oldGuides) ? `
        <div class="alert-row" data-tip="Needs Attention|Shows work ending soon, urgent tickets, or old help guides.|Click the buttons on the right to handle them fast.">
          <div>
            <strong>Needs attention:</strong>
            ${dueAlerts ? ` ${dueAlerts} deadline(s) due or overdue` : ''}
            ${urgentTickets.length ? ` · ${urgentTickets.length} urgent/high ticket(s)` : ''}
            ${oldGuides ? ` · ${oldGuides} guide(s) need review` : ''}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${dueAlerts ? `<button class="btn sm secondary" onclick="App.openRemindersModal()">View Reminders</button>` : ''}
            ${urgentTickets.length ? `<button class="btn sm secondary" onclick="App.navigate('tickets')">Open Tickets</button>` : ''}
            ${oldGuides ? `<button class="btn sm secondary" onclick="App.navigate('kb')">Check Guides</button>` : ''}
          </div>
        </div>
      ` : ''}

      <div class="kpi-grid-4">
        <div class="metric-card" onclick="App.navigate('deadlines')"><div class="metric-label">Due &amp; Overdue</div><div class="metric-value" style="color:${dueAlerts ? 'var(--red)' : 'var(--ink)'}">${dueAlerts}</div><div class="metric-foot">Deadlines ending soon</div></div>
        <div class="metric-card" onclick="App.navigate('leads')"><div class="metric-label">Open Leads</div><div class="metric-value">${activeLeads.length}</div><div class="metric-foot">${dueLeads.length} call due today</div></div>
        <div class="metric-card" onclick="App.navigate('organizations')"><div class="metric-label">Companies</div><div class="metric-value">${orgs.length}</div><div class="metric-foot">${contacts.length} people saved</div></div>
        <div class="metric-card" onclick="App.navigate('tickets')"><div class="metric-label">Open Tickets</div><div class="metric-value">${openTickets.length}</div><div class="metric-foot">${passedTickets.length} at L2 · ${fixedRate}% fixed</div></div>
      </div>

      <div class="kpi-grid-4">
        <div class="metric-card" onclick="App.navigate('opportunities')"><div class="metric-label">Total Possible Money</div><div class="metric-value">${App.formatINR(possibleMoney)}</div><div class="metric-foot">${openOpps.length} open deals</div></div>
        <div class="metric-card" onclick="App.navigate('opportunities')"><div class="metric-label">Expected Money</div><div class="metric-value">${App.formatINR(expectedMoney)}</div><div class="metric-foot">Amount × chance %</div></div>
        <div class="metric-card" onclick="App.navigate('opportunities')"><div class="metric-label">Money Won</div><div class="metric-value" style="color:var(--green)">${App.formatINR(wonMoney)}</div><div class="metric-foot">${wonOpps.length} deal(s) won</div></div>
        <div class="metric-card" onclick="App.navigate('opportunities')"><div class="metric-label">Deals Lost</div><div class="metric-value" style="color:${lostMoney ? 'var(--red)' : 'var(--ink)'}">${App.formatINR(lostMoney)}</div><div class="metric-foot">${lostOpps.length} deal(s) lost</div></div>
      </div>

      <div class="grid-2">
        <div class="card" data-tip="Upcoming Deadlines|Combines work tasks, lead callbacks, and deal close dates.|Mark tasks done or postpone them so nothing is missed.">
          <div class="card-head">
            <div><h2>Upcoming Deadlines</h2><p class="card-sub">Tasks, lead calls, and deal close dates.</p></div>
            <button class="btn sm secondary" onclick="App.navigate('deadlines')">See All</button>
          </div>
          ${upcomingDeadlines.length ? upcomingDeadlines.map((d) => `
            <div class="status-row">
              <div>
                <div style="font-weight:600;font-size:13px">${App.esc(d.title)}</div>
                <div class="cell-sub">${App.esc(d.kind)} · ${App.esc(d.dueDate)} ${App.esc(d.dueTime)} · ${App.esc(d.owner)}</div>
              </div>
              <span class="due-chip ${d.state === 'overdue' ? 'due-overdue' : (d.state === 'soon' || d.state === 'today') ? 'due-soon' : 'due-ok'}">${App.esc(d.label)}</span>
            </div>
          `).join('') : '<div class="empty-state">No upcoming deadlines.</div>'}
        </div>

        <div class="card" data-tip="Recent Updates|Shows the latest changes saved across the whole CRM.|Stay updated on what teammates just finished.">
          <div class="card-head"><div><h2>Recent Updates</h2><p class="card-sub">Newest actions first.</p></div></div>
          <div class="feed-list">
            ${feed.map((f) => `<div class="feed-item" onclick="App.navigate('${App.esc(f.page || 'dashboard')}')"><div class="feed-text">${App.esc(f.text)}</div><div class="feed-meta">${App.esc(f.time)} · ${App.esc(f.source || 'System')}</div></div>`).join('') || '<div class="cell-sub">No recent updates.</div>'}
          </div>
        </div>
      </div>

      <div class="grid-3">
        <div class="card" data-tip="Deal Steps|Shows how many deals are in each step from Lead to Won.|Spot where deals are waiting so you can follow up.">
          <div class="card-head"><div><h2>Deals by Step</h2></div><button class="btn sm ghost" onclick="App.navigate('pipeline')">Deal Board</button></div>
          <div class="bar-list">
            ${stages.map((st) => {
              const cnt = opps.filter((o) => o.stage === st).length;
              return `<div class="bar-row"><div class="bar-label">${App.esc(st)}</div><div class="bar-track"><div class="bar-fill" style="width:${(cnt / maxStage) * 100}%"></div></div><div class="bar-val">${cnt}</div></div>`;
            }).join('')}
          </div>
        </div>

        <div class="card" data-tip="Common Issues|Shows which types of customer problems come in most often.|Helps you improve help guides and fix repeat issues.">
          <div class="card-head"><div><h2>Issues by Type</h2></div><button class="btn sm ghost" onclick="App.navigate('tickets')">Open</button></div>
          <div class="bar-list">
            ${tktCats.slice(0, 5).map((r) => `<div class="bar-row"><div class="bar-label">${App.esc(r.name)}</div><div class="bar-track"><div class="bar-fill amber" style="width:${(r.count / maxCat) * 100}%"></div></div><div class="bar-val">${r.count}</div></div>`).join('') || '<div class="cell-sub">No tickets yet.</div>'}
          </div>
        </div>

        <div class="card" data-tip="Next 6 Months Money|Compares total possible money vs expected money by month.|Helps plan future sales targets.">
          <div class="card-head"><div><h2>Next 6 Months</h2></div></div>
          <div class="legend"><span><i style="background:var(--accent)"></i>Possible</span><span><i style="background:var(--green)"></i>Expected</span></div>
          ${forecast.slice(0, 4).map((f) => `
            <div class="forecast-row">
              <span>${App.esc(f.label)}</span>
              <div class="forecast-bars">
                <div class="bar-track"><div class="bar-fill" style="width:${(f.pot / maxForecast) * 100}%"></div></div>
                <div class="bar-track"><div class="bar-fill green" style="width:${(f.prob / maxForecast) * 100}%"></div></div>
              </div>
              <span style="text-align:right">${App.formatINR(f.pot)}</span>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head"><div><h2>Calls &amp; Messages (Last 3 Months)</h2></div><button class="btn sm ghost" onclick="App.navigate('interactions')">Open</button></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Type</th>${last3.map((m) => `<th>${App.esc(m.label)}</th>`).join('')}</tr></thead>
              <tbody>
                ${iTypes.map((type) => `<tr><td>${App.esc(type)}</td>${last3.map((m) => { const c = interactions.filter((i) => i.type === type && String(i.date || '').startsWith(m.key)).length; return `<td>${c || '<span style="color:var(--muted-dim)">0</span>'}</td>`; }).join('')}</tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><div><h2>Recent Support Tickets</h2></div><button class="btn sm ghost" onclick="App.navigate('tickets')">View all</button></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Problem</th><th>Priority</th><th>Status</th></tr></thead>
              <tbody>
                ${tickets.slice(0, 5).map((t) => `
                  <tr>
                    <td><strong class="clickable" onclick="Actions.openTicketDetail(${t.id})">TKT-${t.id}</strong></td>
                    <td>${App.esc(t.subject)}<div class="cell-sub">${App.esc(App.getOrgName(t.orgId))}</div></td>
                    <td><span class="badge ${App.badgeClass(t.priority)}">${App.esc(t.priority)}</span></td>
                    <td><span class="badge ${App.badgeClass(t.status)}">${App.esc(t.status)}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  // =========================
  // 2. TASKS & DEADLINES (NEW!)
  // =========================
  deadlines() {
    const f = App.filters.deadlines;
    const all = App.getUnifiedDeadlines();
    const list = all.filter((d) => {
      const q = f.q.toLowerCase();
      const matchQ = !q || [d.title, d.sub, d.owner, d.kind].some((v) => String(v || '').toLowerCase().includes(q));
      if (!matchQ) return false;
      if (f.filter === 'alerts') return !d.done && ['overdue', 'soon', 'today'].includes(d.state);
      if (f.filter === 'done') return d.done;
      if (f.filter === 'tasks') return d.kind === 'Task';
      return !d.done;
    });
    const overdueCount = all.filter((x) => !x.done && x.state === 'overdue').length;
    const todayCount = all.filter((x) => !x.done && (x.state === 'today' || x.state === 'soon')).length;

    return `
      <div class="page-head">
        <div>
          <h1>Tasks &amp; Deadlines</h1>
          <p class="page-subtitle">All work due dates, lead callbacks, and deal close dates with automatic reminders.</p>
        </div>
        <div class="page-actions">
          <button class="btn secondary" onclick="App.enableBrowserAlerts()">Enable Alerts</button>
          ${App.canWrite() ? `<button class="btn primary" onclick="Actions.openTaskForm()">New Task</button>` : ''}
        </div>
      </div>

      ${this.guide('Reminders', 'Items ending within 2 hours or overdue show an alert automatically and appear in the top Reminders button.')}

      <div class="kpi-grid-4">
        <div class="metric-card" onclick="App.filters.deadlines.filter='alerts'; App.renderCurrentPage()"><div class="metric-label">Overdue</div><div class="metric-value" style="color:${overdueCount ? 'var(--red)' : 'var(--ink)'}">${overdueCount}</div><div class="metric-foot">Needs action now</div></div>
        <div class="metric-card" onclick="App.filters.deadlines.filter='alerts'; App.renderCurrentPage()"><div class="metric-label">Due Today / Soon</div><div class="metric-value" style="color:${todayCount ? 'var(--amber)' : 'var(--ink)'}">${todayCount}</div><div class="metric-foot">Finishing today</div></div>
        <div class="metric-card" onclick="App.filters.deadlines.filter='active'; App.renderCurrentPage()"><div class="metric-label">Total Open</div><div class="metric-value">${all.filter((x) => !x.done).length}</div><div class="metric-foot">All pending items</div></div>
        <div class="metric-card" onclick="App.filters.deadlines.filter='done'; App.renderCurrentPage()"><div class="metric-label">Completed</div><div class="metric-value" style="color:var(--green)">${all.filter((x) => x.done).length}</div><div class="metric-foot">Finished tasks</div></div>
      </div>

      <div class="card">
        <div class="toolbar">
          <input class="input search-input" data-search-entity="deadlines" placeholder="Search tasks or deadlines…" value="${App.esc(f.q)}" oninput="App.applySearch('deadlines', this.value, this)" />
          <select class="select" onchange="App.filters.deadlines.filter=this.value; App.renderCurrentPage()">
            ${this.optionsHtml([
              { value: 'active', label: 'All Open' },
              { value: 'alerts', label: 'Due Today & Overdue' },
              { value: 'tasks', label: 'My Tasks Only' },
              { value: 'done', label: 'Completed' },
            ], f.filter)}
          </select>
          <button class="btn secondary" onclick="App.filters.deadlines={q:'',filter:'active'}; App.renderCurrentPage()">Reset</button>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Status</th><th>Work Item</th><th>Type</th><th>Due Date &amp; Time</th><th>Owner</th><th>Priority</th><th>Actions</th></tr></thead>
            <tbody>
              ${list.length ? list.map((d) => `
                <tr>
                  <td><span class="due-chip ${d.done ? 'due-ok' : d.state === 'overdue' ? 'due-overdue' : (d.state === 'soon' || d.state === 'today') ? 'due-soon' : 'due-ok'}">${App.esc(d.label)}</span></td>
                  <td><div class="cell-title">${App.esc(d.title)}</div><div class="cell-sub">${App.esc(d.sub)}</div></td>
                  <td><span class="badge b-gray">${App.esc(d.kind)}</span></td>
                  <td style="white-space:nowrap">${App.esc(d.dueDate)} · ${App.esc(d.dueTime)}</td>
                  <td>${App.esc(d.owner)}</td>
                  <td><span class="badge ${App.badgeClass(d.priority)}">${App.esc(d.priority)}</span></td>
                  <td><div class="row-actions">
                    ${d.kind === 'Task' && !d.done && App.canWrite() ? `<button class="btn sm success" onclick="Actions.completeTask(${d.id})">Mark Done</button>` : ''}
                    ${d.kind === 'Task' && !d.done && App.canWrite() ? `<button class="btn sm secondary" onclick="Actions.snoozeTask(${d.id})">Snooze</button>` : ''}
                    ${d.kind === 'Task' && App.canWrite() ? `<button class="btn sm secondary" onclick="Actions.openTaskForm(${d.id})">Edit</button>` : ''}
                    ${d.kind === 'Task' && App.canDelete() ? `<button class="btn sm danger" onclick="Actions.deleteItem('tasks', ${d.id})">Delete</button>` : ''}
                    ${d.kind === 'Lead Call' ? `<button class="btn sm secondary" onclick="App.navigate('leads'); Actions.openLeadForm(${d.id})">Open</button>` : ''}
                    ${d.kind === 'Deal Close' ? `<button class="btn sm secondary" onclick="App.navigate('opportunities'); Actions.openOppForm(${d.id})">Open</button>` : ''}
                  </div></td>
                </tr>
              `).join('') : `<tr><td colspan="7" class="empty-state">No deadlines found here.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // =========================
  // 3. LEADS
  // =========================
  leads() {
    const f = App.filters.leads;
    const list = (App.state.leads || []).filter((l) => {
      const q = f.q.toLowerCase();
      return (!q || [l.name, l.company, l.phone, l.email, l.source, l.city, l.assignedTo].some((v) => String(v || '').toLowerCase().includes(q))) && (!f.status || l.status === f.status);
    });
    const today = App.today();
    return `
      <div class="page-head">
        <div><h1>Leads</h1><p class="page-subtitle">New people who asked about your product or service. Call them back and turn ready leads into deals.</p></div>
        <div class="page-actions">
          <button class="btn secondary" onclick="App.exportCSV('leads')">Export CSV</button>
          ${App.canWrite() ? `<button class="btn primary" onclick="Actions.openLeadForm()">New Lead</button>` : ''}
        </div>
      </div>
      <div class="card">
        <div class="toolbar">
          <input class="input search-input" data-search-entity="leads" placeholder="Search leads…" value="${App.esc(f.q)}" oninput="App.applySearch('leads', this.value, this)" />
          <select class="select" onchange="App.filters.leads.status=this.value; App.renderCurrentPage()">${this.optionsHtml(App.state.settings.leadStatuses, f.status, true, 'All Statuses')}</select>
          <button class="btn secondary" onclick="App.filters.leads={q:'',status:''}; App.renderCurrentPage()">Reset</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Person / Company</th><th>Came From</th><th>Status</th><th>Owner</th><th>Value</th><th>Call Date</th><th>Actions</th></tr></thead>
            <tbody>
              ${list.length ? list.map((l) => {
                const due = l.nextFollowUp && !['Converted', 'Not Interested'].includes(l.status) && l.nextFollowUp <= today;
                return `<tr>
                  <td><div class="cell-title">${App.esc(l.name)}</div><div class="cell-sub">${App.esc(l.company || 'Individual')} · ${App.esc(l.phone || '—')}</div></td>
                  <td><span class="badge b-gray">${App.esc(l.source || '—')}</span></td>
                  <td><span class="badge ${App.badgeClass(l.status)}">${App.esc(l.status)}</span></td>
                  <td>${App.esc(l.assignedTo || '—')}</td>
                  <td>${App.formatINR(l.estimatedValue)}</td>
                  <td>${l.nextFollowUp ? `<span class="badge ${due ? 'b-red' : 'b-blue'}">${App.esc(l.nextFollowUp)}</span>` : '—'}</td>
                  <td><div class="row-actions">
                    ${l.status !== 'Converted' && App.canWrite() ? `<button class="btn sm success" onclick="Actions.convertLead(${l.id})">Convert</button>` : (l.status === 'Converted' ? `<span class="badge b-green">Deal #${l.convertedOppId || ''}</span>` : '')}
                    ${App.canWrite() ? `<button class="btn sm secondary" onclick="Actions.openLeadForm(${l.id})">Edit</button>` : ''}
                    ${App.canDelete() ? `<button class="btn sm danger" onclick="Actions.deleteItem('leads', ${l.id})">Delete</button>` : ''}
                  </div></td>
                </tr>`;
              }).join('') : `<tr><td colspan="7" class="empty-state">No leads found.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // =========================
  // 5. COMPANIES (ORGANISATIONS)
  // =========================
  organizations() {
    const f = App.filters.organizations;
    const list = (App.state.organizations || []).filter((o) => {
      const q = f.q.toLowerCase();
      return (!q || [o.name, o.city, o.state, o.owner, o.phone, o.type].some((v) => String(v || '').toLowerCase().includes(q))) && (!f.type || o.type === f.type);
    });
    return `
      <div class="page-head">
        <div><h1>Companies</h1><p class="page-subtitle">Save company, school, shop, or office accounts (Organisations · Section 9.1).</p></div>
        <div class="page-actions">
          <button class="btn secondary" onclick="App.exportCSV('organizations')">Export CSV</button>
          ${App.canWrite() ? `<button class="btn primary" onclick="Actions.openOrgForm()">New Company</button>` : ''}
        </div>
      </div>
      ${this.guide('Keep Records Clean (9.1)', 'Always check you opened the right company before editing or calling. Only open records needed for your work.')}
      <div class="card">
        <div class="toolbar">
          <input class="input search-input" data-search-entity="organizations" placeholder="Search companies…" value="${App.esc(f.q)}" oninput="App.applySearch('organizations', this.value, this)" />
          <select class="select" onchange="App.filters.organizations.type=this.value; App.renderCurrentPage()">${this.optionsHtml(App.state.settings.orgTypes, f.type, true, 'All Types')}</select>
          <button class="btn secondary" onclick="App.filters.organizations={q:'',type:''}; App.renderCurrentPage()">Reset</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Priority</th><th>Company Name</th><th>Type</th><th>Owner</th><th>Phone</th><th>City</th><th>Linked</th><th>Actions</th></tr></thead>
            <tbody>
              ${list.length ? list.map((o) => {
                const cN = App.state.contacts.filter((c) => Number(c.orgId) === Number(o.id)).length;
                const dN = App.state.opportunities.filter((d) => Number(d.orgId) === Number(o.id)).length;
                const tN = App.state.tickets.filter((t) => Number(t.orgId) === Number(o.id)).length;
                return `<tr>
                  <td><span class="badge ${App.badgeClass(o.priority)}">${App.esc(o.priority)}</span></td>
                  <td><div class="clickable" onclick="Actions.openOrg360(${o.id})">${App.esc(o.name)}</div></td>
                  <td><span class="badge ${App.badgeClass(o.type)}">${App.esc(o.type)}</span></td>
                  <td>${App.esc(o.owner)}</td>
                  <td>${App.esc(o.phone || '—')}</td>
                  <td>${App.esc([o.city, o.state].filter(Boolean).join(', ') || '—')}</td>
                  <td class="cell-sub">${cN} ${cN === 1 ? 'person' : 'people'} · ${dN} ${dN === 1 ? 'deal' : 'deals'} · ${tN} ${tN === 1 ? 'ticket' : 'tickets'}</td>
                  <td><div class="row-actions">
                    <button class="btn sm secondary" onclick="Actions.openOrg360(${o.id})">View</button>
                    ${App.canWrite() ? `<button class="btn sm secondary" onclick="Actions.openOrgForm(${o.id})">Edit</button>` : ''}
                    ${App.canDelete() ? `<button class="btn sm danger" onclick="Actions.deleteItem('organizations', ${o.id})">Delete</button>` : ''}
                  </div></td>
                </tr>`;
              }).join('') : `<tr><td colspan="8" class="empty-state">No companies found.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // =========================
  // 6. PEOPLE (CONTACTS)
  // =========================
  contacts() {
    const f = App.filters.contacts;
    const list = (App.state.contacts || []).filter((c) => {
      const q = f.q.toLowerCase();
      return (!q || [c.fullName, c.email, c.phone, c.position, c.owner, App.getOrgName(c.orgId)].some((v) => String(v || '').toLowerCase().includes(q))) && (!f.type || c.type === f.type);
    });
    return `
      <div class="page-head">
        <div><h1>People</h1><p class="page-subtitle">Individual contacts who work at each company (Contacts).</p></div>
        <div class="page-actions">
          <button class="btn secondary" onclick="App.exportCSV('contacts')">Export CSV</button>
          ${App.canWrite() ? `<button class="btn primary" onclick="Actions.openContactForm()">New Person</button>` : ''}
        </div>
      </div>
      <div class="card">
        <div class="toolbar">
          <input class="input search-input" data-search-entity="contacts" placeholder="Search people…" value="${App.esc(f.q)}" oninput="App.applySearch('contacts', this.value, this)" />
          <select class="select" onchange="App.filters.contacts.type=this.value; App.renderCurrentPage()">${this.optionsHtml(App.state.settings.orgTypes, f.type, true, 'All Types')}</select>
          <button class="btn secondary" onclick="App.filters.contacts={q:'',type:''}; App.renderCurrentPage()">Reset</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Priority</th><th>Name</th><th>Company</th><th>Role</th><th>Email / Phone</th><th>Owner</th><th>Actions</th></tr></thead>
            <tbody>
              ${list.length ? list.map((c) => `<tr>
                <td><span class="badge ${App.badgeClass(c.priority)}">${App.esc(c.priority)}</span></td>
                <td><div class="cell-title">${App.esc(c.fullName)}</div></td>
                <td>${c.orgId ? `<span class="clickable" onclick="Actions.openOrg360(${c.orgId})">${App.esc(App.getOrgName(c.orgId))}</span>` : '—'}</td>
                <td>${App.esc(c.position || '—')}</td>
                <td><div>${App.esc(c.email || '—')}</div><div class="cell-sub">${App.esc(c.phone || '')}</div></td>
                <td>${App.esc(c.owner)}</td>
                <td><div class="row-actions">
                  ${App.canWrite() ? `<button class="btn sm secondary" onclick="Actions.openInteractionForm(null, ${c.id}, ${c.orgId || 'null'})">Add Note</button>` : ''}
                  ${App.canWrite() ? `<button class="btn sm secondary" onclick="Actions.openContactForm(${c.id})">Edit</button>` : ''}
                  ${App.canDelete() ? `<button class="btn sm danger" onclick="Actions.deleteItem('contacts', ${c.id})">Delete</button>` : ''}
                </div></td>
              </tr>`).join('') : `<tr><td colspan="7" class="empty-state">No people found.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // =========================
  // 7. DEALS (OPPORTUNITIES)
  // =========================
  opportunities() {
    const f = App.filters.opportunities;
    const list = (App.state.opportunities || []).filter((o) => {
      const q = f.q.toLowerCase();
      return (!q || [o.name, App.getOrgName(o.orgId), o.stage, o.status, o.source].some((v) => String(v || '').toLowerCase().includes(q))) && (!f.status || o.status === f.status);
    });
    return `
      <div class="page-head">
        <div><h1>Deals</h1><p class="page-subtitle">Track possible sales, amounts, chance %, and close dates (Opportunities).</p></div>
        <div class="page-actions">
          <button class="btn secondary" onclick="App.exportCSV('opportunities')">Export CSV</button>
          <button class="btn secondary" onclick="App.navigate('pipeline')">Deal Board</button>
          ${App.canWrite() ? `<button class="btn primary" onclick="Actions.openOppForm()">New Deal</button>` : ''}
        </div>
      </div>
      <div class="card">
        <div class="toolbar">
          <input class="input search-input" data-search-entity="opportunities" placeholder="Search deals…" value="${App.esc(f.q)}" oninput="App.applySearch('opportunities', this.value, this)" />
          <select class="select" onchange="App.filters.opportunities.status=this.value; App.renderCurrentPage()">${this.optionsHtml(App.state.settings.oppStatuses, f.status, true, 'All Statuses')}</select>
          <button class="btn secondary" onclick="App.filters.opportunities={q:'',status:''}; App.renderCurrentPage()">Reset</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Deal Name</th><th>Company</th><th>Status</th><th>Step</th><th>Amount</th><th>Chance</th><th>Expected</th><th>Close Date</th><th>Actions</th></tr></thead>
            <tbody>
              ${list.length ? list.map((o) => `<tr>
                <td><div class="clickable" onclick="Actions.openOppForm(${o.id})">${App.esc(o.name)}</div></td>
                <td>${App.esc(App.getOrgName(o.orgId))}</td>
                <td><span class="badge ${App.badgeClass(o.status)}">${App.esc(o.status)}</span></td>
                <td><span class="badge ${App.badgeClass(o.stage)}">${App.esc(o.stage)}</span></td>
                <td>${App.formatINR(o.value)}</td>
                <td>${App.esc(o.probability)}%</td>
                <td><strong>${App.formatINR((Number(o.value || 0) * Number(o.probability || 0)) / 100)}</strong></td>
                <td>${App.esc(o.expectedClose || '—')}</td>
                <td><div class="row-actions">
                  ${App.canWrite() ? `<button class="btn sm secondary" onclick="Actions.openOppForm(${o.id})">Edit</button>` : ''}
                  ${App.canDelete() ? `<button class="btn sm danger" onclick="Actions.deleteItem('opportunities', ${o.id})">Delete</button>` : ''}
                </div></td>
              </tr>`).join('') : `<tr><td colspan="9" class="empty-state">No deals found.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // =========================
  // 8. CALLS & NOTES (INTERACTIONS)
  // =========================
  interactions() {
    const f = App.filters.interactions;
    const all = [...(App.state.interactions || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const list = all.filter((i) => {
      const q = f.q.toLowerCase();
      return (!q || [i.notes, i.type, i.owner, App.getContactName(i.contactId), App.getOppName(i.oppId), App.getOrgName(i.orgId)].some((v) => String(v || '').toLowerCase().includes(q))) && (!f.type || i.type === f.type);
    });
    return `
      <div class="page-head">
        <div><h1>Calls &amp; Notes</h1><p class="page-subtitle">Record every phone call, email, message, and meeting (Interactions).</p></div>
        <div class="page-actions">
          <button class="btn secondary" onclick="App.exportCSV('interactions')">Export CSV</button>
          ${App.canWrite() ? `<button class="btn primary" onclick="Actions.openInteractionForm()">Add Note</button>` : ''}
        </div>
      </div>
      ${this.guide('Write Clear Notes (9.1)', 'Read old notes before calling back. Write simple facts — do not write opinions or passwords.')}
      <div class="card">
        <div class="toolbar">
          <input class="input search-input" data-search-entity="interactions" placeholder="Search calls or notes…" value="${App.esc(f.q)}" oninput="App.applySearch('interactions', this.value, this)" />
          <select class="select" onchange="App.filters.interactions.type=this.value; App.renderCurrentPage()">${this.optionsHtml(App.state.settings.interactionTypes, f.type, true, 'All Channels')}</select>
          <button class="btn secondary" onclick="App.filters.interactions={q:'',type:''}; App.renderCurrentPage()">Reset</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>How</th><th>Person / Company</th><th>Owner</th><th>What Happened</th><th>Actions</th></tr></thead>
            <tbody>
              ${list.length ? list.map((i) => `<tr>
                <td style="white-space:nowrap">${App.esc(i.date)}</td>
                <td><span class="badge b-gray">${App.esc(i.type)}</span></td>
                <td><div class="cell-title">${App.esc(App.getContactName(i.contactId))}</div><div class="cell-sub">${App.esc(App.getOrgName(i.orgId))}</div></td>
                <td>${App.esc(i.owner)}</td>
                <td style="max-width:320px">${App.esc(i.notes || '—')}</td>
                <td><div class="row-actions">
                  ${App.canWrite() ? `<button class="btn sm secondary" onclick="Actions.openInteractionForm(${i.id})">Edit</button>` : ''}
                  ${App.canDelete() ? `<button class="btn sm danger" onclick="Actions.deleteItem('interactions', ${i.id})">Delete</button>` : ''}
                </div></td>
              </tr>`).join('') : `<tr><td colspan="6" class="empty-state">No notes yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // =========================
  // 9. DEAL BOARD (SALES PIPELINE)
  // =========================
  pipeline() {
    const stages = App.state.settings.stages || ['Lead', 'Qualified', 'Demo', 'Proposal', 'Closed'];
    const openOpps = (App.state.opportunities || []).filter((o) => ['Open', 'Closed'].includes(o.status));
    return `
      <div class="page-head">
        <div><h1>Deal Board</h1><p class="page-subtitle">Drag cards forward as customers move closer to buying (Sales Pipeline).</p></div>
        <div class="page-actions">
          <button class="btn secondary" onclick="App.navigate('opportunities')">List View</button>
          ${App.canWrite() ? `<button class="btn primary" onclick="Actions.openOppForm()">New Deal</button>` : ''}
        </div>
      </div>
      <div class="kanban-board">
        ${stages.map((st, sIdx) => {
          const cards = openOpps.filter((o) => o.stage === st);
          const tot = cards.reduce((s, o) => s + Number(o.value || 0), 0);
          return `<div class="kanban-col" ondragover="event.preventDefault(); this.classList.add('drag-over')" ondragleave="this.classList.remove('drag-over')" ondrop="Actions.dropDeal(event, '${App.esc(st)}')">
            <div class="kanban-col-head"><div class="kanban-col-title"><span>${App.esc(st)}</span><span class="badge b-gray">${cards.length}</span></div><div class="kanban-col-meta">${App.formatINR(tot)}</div></div>
            ${cards.length ? cards.map((o) => `<div class="deal-card" draggable="${App.canWrite()}" ondragstart="event.dataTransfer.setData('text/plain', '${o.id}')" data-tip="${App.esc(o.name)}|Drag to the next step or use arrows.|Click the title to edit amount or date.">
              <div class="deal-name clickable" onclick="Actions.openOppForm(${o.id})">${App.esc(o.name)}</div>
              <div class="deal-org">${App.esc(App.getOrgName(o.orgId))}</div>
              <div class="deal-val">${App.formatINR(o.value)}</div>
              <div class="deal-meta">${o.probability}% · ${App.esc(o.expectedClose || '—')}</div>
              ${App.canWrite() ? `<div class="deal-move-bar"><button class="btn sm secondary" ${sIdx === 0 ? 'disabled' : ''} onclick="Actions.moveDealStage(${o.id}, -1)">←</button><span class="badge ${App.badgeClass(o.status)}">${App.esc(o.status)}</span><button class="btn sm secondary" ${sIdx === stages.length - 1 ? 'disabled' : ''} onclick="Actions.moveDealStage(${o.id}, 1)">→</button></div>` : ''}
            </div>`).join('') : '<div class="kanban-empty">No deals</div>'}
          </div>`;
        }).join('')}
      </div>
    `;
  },

  // =========================
  // 10. TICKETS
  // =========================
  tickets() {
    const f = App.filters.tickets;
    const all = [...(App.state.tickets || [])].sort((a, b) => Number(b.id) - Number(a.id));
    const list = all.filter((t) => {
      const q = f.q.toLowerCase();
      return (!q || [`tkt-${t.id}`, t.subject, t.category, t.subcategory, t.description, App.getOrgName(t.orgId), App.getContactName(t.contactId), t.assignedTo, t.kbRef].some((v) => String(v || '').toLowerCase().includes(q)))
        && (!f.status || t.status === f.status) && (!f.priority || t.priority === f.priority) && (!f.category || t.category === f.category);
    });
    return `
      <div class="page-head">
        <div><h1>Tickets</h1><p class="page-subtitle">Track customer problems with clear Type, Sub-type, Priority, and Help Guide (Section 9.2).</p></div>
        <div class="page-actions">
          <button class="btn secondary" onclick="App.exportCSV('tickets')">Export CSV</button>
          <button class="btn secondary" onclick="App.navigate('helpdesk')">L1 Helpdesk</button>
          ${App.canWrite() ? `<button class="btn primary" onclick="Actions.openTicketForm()">New Ticket</button>` : ''}
        </div>
      </div>
      <div class="card">
        <div class="toolbar">
          <input class="input search-input" data-search-entity="tickets" placeholder="Search TKT-1001, problem, type…" value="${App.esc(f.q)}" oninput="App.applySearch('tickets', this.value, this)" />
          <select class="select" onchange="App.filters.tickets.status=this.value; App.renderCurrentPage()">${this.optionsHtml(App.state.settings.ticketStatuses, f.status, true, 'All Statuses')}</select>
          <select class="select" onchange="App.filters.tickets.priority=this.value; App.renderCurrentPage()">${this.optionsHtml(App.state.settings.ticketPriorities, f.priority, true, 'All Priorities')}</select>
          <select class="select" onchange="App.filters.tickets.category=this.value; App.renderCurrentPage()">${this.optionsHtml(App.state.settings.ticketCategories, f.category, true, 'All Types')}</select>
          <button class="btn secondary" onclick="App.filters.tickets={q:'',status:'',priority:'',category:''}; App.renderCurrentPage()">Reset</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>ID</th><th>Problem</th><th>Type / Sub-type</th><th>Company</th><th>Priority</th><th>Status</th><th>Guide</th><th>Actions</th></tr></thead>
            <tbody>
              ${list.length ? list.map((t) => `<tr>
                <td style="white-space:nowrap"><strong class="clickable" onclick="Actions.openTicketDetail(${t.id})">TKT-${t.id}</strong><div class="cell-sub">${App.esc(t.createdDate)}</div></td>
                <td><div class="cell-title">${App.esc(t.subject)}</div><div class="cell-sub">${t.verifiedAccount ? 'Checked ID' : 'Check ID'} · ${App.esc(t.assignedTo)}</div></td>
                <td class="cell-sub">${App.esc(t.category)}${t.subcategory ? ` / ${App.esc(t.subcategory)}` : ''}</td>
                <td>${App.esc(App.getOrgName(t.orgId))}</td>
                <td><span class="badge ${App.badgeClass(t.priority)}">${App.esc(t.priority)}</span></td>
                <td><span class="badge ${App.badgeClass(t.status)}">${App.esc(t.status)}</span></td>
                <td class="cell-sub">${App.esc(t.kbRef || '—')}</td>
                <td><div class="row-actions">
                  <button class="btn sm secondary" onclick="Actions.openTicketDetail(${t.id})">Open</button>
                  ${App.canDelete() ? `<button class="btn sm danger" onclick="Actions.deleteItem('tickets', ${t.id})">Delete</button>` : ''}
                </div></td>
              </tr>`).join('') : `<tr><td colspan="8" class="empty-state">No tickets match.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // =========================
  // 11. L1 HELPDESK
  // =========================
  helpdesk() {
    const tickets = App.state.tickets || [];
    const l1Queue = tickets.filter((t) => t.tier === 'L1' && !['Resolved', 'Closed'].includes(t.status));
    const l2Queue = tickets.filter((t) => t.tier !== 'L1' && !['Resolved', 'Closed'].includes(t.status));
    const activeTreeKey = App.activeTree || 'connectivity';
    const tree = this.decisionTrees[activeTreeKey] || this.decisionTrees.connectivity;
    return `
      <div class="page-head">
        <div><h1>L1 Helpdesk</h1><p class="page-subtitle">Simple step-by-step checks before passing a problem to L2 (Sections 9.3 &amp; 9.4).</p></div>
        <div class="page-actions">
          <button class="btn secondary" onclick="App.navigate('status')">System Status</button>
          <button class="btn secondary" onclick="App.navigate('kb')">Help Guides</button>
          ${App.canWrite() ? `<button class="btn primary" onclick="Actions.openTicketForm()">New Ticket</button>` : ''}
        </div>
      </div>
      <div class="guide-note warn"><strong>Important Rule:</strong> Never ask for a customer’s password or OTP, and never skip security checks.</div>
      <div class="card" style="margin-bottom:14px">
        <h2>7 Safe Steps (Section 9.3)</h2>
        <div class="step-chain">
          <div class="step-box"><strong>1. Listen</strong>Note the problem clearly.</div>
          <div class="step-box"><strong>2. Count</strong>How many users affected?</div>
          <div class="step-box"><strong>3. Check Status</strong>Is the system down?</div>
          <div class="step-box"><strong>4. Simple Fix</strong>Use approved guide steps.</div>
          <div class="step-box"><strong>5. Test</strong>Confirm it works now.</div>
          <div class="step-box"><strong>6. Write Note</strong>Save short factual notes.</div>
          <div class="step-box"><strong>7. Pass Up</strong>Send full note to L2 if stuck.</div>
        </div>
      </div>
      <div class="grid-2">
        <div class="card">
          <h2>3 Step-by-Step Checklists (Practical 36)</h2>
          <p class="card-sub" style="margin-bottom:10px">Guide: <strong>${App.esc(tree.kbRef)}</strong></p>
          <div class="tree-tabs">
            ${Object.entries(this.decisionTrees).map(([k, v]) => `<button class="btn sm ${activeTreeKey === k ? 'primary' : 'secondary'}" onclick="App.activeTree='${k}'; App.markTask('usedDecisionTree'); App.renderCurrentPage()">${App.esc(v.title)}</button>`).join('')}
          </div>
          ${tree.steps.map((s, i) => `<label class="tree-step-row"><input type="checkbox" onchange="App.markTask('usedDecisionTree')" /><span><strong>${i + 1}.</strong> ${App.esc(s)}</span></label>`).join('')}
        </div>
        <div class="card">
          <h2>Waiting at L1 (${l1Queue.length})</h2>
          <p class="card-sub" style="margin-bottom:10px">Passed to L2 / Security: ${l2Queue.length}</p>
          ${l1Queue.length ? l1Queue.map((t) => `<div class="sub-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><strong>TKT-${t.id}</strong> <span class="badge ${App.badgeClass(t.priority)}">${App.esc(t.priority)}</span><div style="font-weight:600;margin-top:2px">${App.esc(t.subject)}</div><div class="cell-sub">${App.esc(t.kbRef || 'No guide yet')}</div></div><button class="btn sm secondary" onclick="Actions.openTicketDetail(${t.id})">Handle</button></div>`).join('') : '<div class="empty-state">All L1 tickets are clear.</div>'}
        </div>
      </div>
    `;
  },

  // =========================
  // 12. HELP GUIDES (KNOWLEDGE BASE)
  // =========================
  kb() {
    const f = App.filters.kb;
    const list = (App.state.knowledgeBase || []).filter((k) => {
      const q = f.q.toLowerCase();
      return (!q || [k.id, k.title, k.category, k.steps, k.owner].some((v) => String(v || '').toLowerCase().includes(q))) && (!f.status || k.status === f.status);
    });
    return `
      <div class="page-head">
        <div><h1>Help Guides</h1><p class="page-subtitle">Approved step-by-step instructions with version numbers (Knowledge Base · Section 9.5).</p></div>
        ${App.canManageKB() ? `<button class="btn primary" onclick="Actions.openKBForm()">New Guide</button>` : ''}
      </div>
      <div class="card">
        <div class="toolbar">
          <input class="input search-input" data-search-entity="kb" placeholder="Search KB-101 or title…" value="${App.esc(f.q)}" oninput="App.applySearch('kb', this.value, this)" />
          <select class="select" onchange="App.filters.kb.status=this.value; App.renderCurrentPage()">${this.optionsHtml(['Approved', 'Under Review', 'Outdated'], f.status, true, 'All Statuses')}</select>
          <button class="btn secondary" onclick="App.filters.kb={q:'',status:''}; App.renderCurrentPage()">Reset</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>ID</th><th>Title</th><th>Type</th><th>Version</th><th>Status</th><th>Owner</th><th>Actions</th></tr></thead>
            <tbody>
              ${list.length ? list.map((k) => `<tr>
                <td><strong class="clickable" onclick="Actions.openKBDetail('${App.esc(k.id)}')">${App.esc(k.id)}</strong></td>
                <td><div class="cell-title">${App.esc(k.title)}</div><div class="cell-sub">${App.esc(k.applicability)}</div></td>
                <td>${App.esc(k.category)}</td>
                <td><code>${App.esc(k.version)}</code></td>
                <td><span class="badge ${App.badgeClass(k.status)}">${App.esc(k.status)}</span></td>
                <td>${App.esc(k.owner)}</td>
                <td><div class="row-actions"><button class="btn sm secondary" onclick="Actions.openKBDetail('${App.esc(k.id)}')">Open</button><button class="btn sm secondary" onclick="Actions.flagKB('${App.esc(k.id)}')">Flag Outdated</button></div></td>
              </tr>`).join('') : `<tr><td colspan="7" class="empty-state">No guides found.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // =========================
  // 13. SYSTEM STATUS (SERVICE STATUS)
  // =========================
  status() {
    const svcs = App.state.serviceStatus || [];
    const down = svcs.filter((s) => s.status !== 'Operational').length;
    return `
      <div class="page-head">
        <div><h1>System Status</h1><p class="page-subtitle">Check if the main systems are working before fixing one computer (Section 9.3).</p></div>
        <span class="badge ${down ? 'b-amber' : 'b-green'}">${down ? `${down} Issue(s)` : 'All Working'}</span>
      </div>
      <div class="card">
        ${svcs.map((s) => `
          <div class="status-row">
            <div><div style="font-weight:600"><span class="s-dot ${s.status === 'Operational' ? 'ok' : s.status === 'Degraded' ? 'warn' : 'bad'}"></span>${App.esc(s.name)}</div><div class="cell-sub">${App.esc(s.note)} · ${App.esc(s.updatedAt)}</div></div>
            <div style="display:flex;gap:8px;align-items:center">
              <span class="badge ${App.badgeClass(s.status)}">${App.esc(App.friendlyStatus(s.status))}</span>
              ${App.canManageKB() ? `<select class="select sm" onchange="Actions.updateServiceStatus('${App.esc(s.id)}', this.value)">${this.optionsHtml([{ value: 'Operational', label: 'Working' }, { value: 'Degraded', label: 'Slow / Issue' }, { value: 'Outage', label: 'Down' }], s.status)}</select>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  },

  // =========================
  // 14. MULTI-SET QUIZZES (60+ QUESTIONS, 10 PER SET)
  // =========================
  quizzes() {
    const qz = App.quiz;
    const allSets = qz.getAllSets();
    const diff = qz.difficultyFilter || 'All';
    const filtered = diff === 'All' ? allSets : allSets.filter((s) => s.difficulty === diff);
    const totalQs = allSets.reduce((a, s) => a + (s.questions?.length || 0), 0);
    const completed = allSets.filter((s) => qz.getProgress(s.id).best !== null && qz.getProgress(s.id).best !== undefined).length;
    const bestPct = allSets.reduce((m, s) => {
      const b = qz.getProgress(s.id).best;
      return b !== null && b !== undefined ? Math.max(m, Math.round((b / s.questions.length) * 100)) : m;
    }, 0);

    const diffBadge = (d) => d === 'Easy' ? 'b-green' : d === 'Medium' ? 'b-amber' : 'b-red';

    // Active 10-question set view
    if (qz.activeSetId) {
      const set = qz.getSet(qz.activeSetId);
      if (set) {
        const prog = qz.getProgress(set.id);
        const answeredCount = Object.keys(prog.answers || {}).length;
        const pct = Math.round((answeredCount / set.questions.length) * 100);
        const graded = prog.score !== null && prog.score !== undefined;

        return `
          <div class="page-head">
            <div>
              <h1>${App.esc(set.title)}</h1>
              <p class="page-subtitle">
                <span class="badge ${diffBadge(set.difficulty)}" style="margin-right:6px">${App.esc(set.difficulty)}</span>
                ${App.esc(set.topic)}
              </p>
            </div>
            <div class="page-actions">
              <button class="btn secondary" onclick="App.quiz.backToSets()">← All Sets</button>
              <button class="btn secondary" onclick="App.quiz.resetSet('${App.esc(set.id)}')">Reset Set</button>
            </div>
          </div>

          <div class="card" style="margin-bottom:14px">
            <div class="quiz-progress-head">
              <span>${graded ? `<strong>Result: ${prog.score} / ${set.questions.length} (${Math.round((prog.score / set.questions.length) * 100)}%)</strong>` : `Answered: <strong>${answeredCount} / ${set.questions.length}</strong>`}</span>
              ${prog.best !== null && prog.best !== undefined ? `<span>Best: <strong>${prog.best} / ${set.questions.length}</strong></span>` : ''}
            </div>
            <div class="progress-track" style="margin-bottom:0"><div class="progress-fill" style="width:${pct}%"></div></div>
          </div>

          <div class="card">
            ${set.questions.map((q, qi) => {
              const picked = prog.answers[qi];
              const isRight = graded && Number(picked) === Number(q.a);
              return `
                <div class="quiz-q">
                  <div class="quiz-q-title">${qi + 1}. ${App.esc(q.q)}</div>
                  <div class="quiz-opts">
                    ${q.opts.map((opt, oi) => {
                      let cls = 'quiz-opt';
                      if (Number(picked) === oi) {
                        cls += graded ? (oi === q.a ? ' correct' : ' wrong') : ' selected';
                      } else if (graded && oi === q.a) {
                        cls += ' correct';
                      }
                      return `<button type="button" class="${cls}" onclick="App.quiz.selectOption('${App.esc(set.id)}', ${qi}, ${oi})">${App.esc(opt)}</button>`;
                    }).join('')}
                  </div>
                  ${graded && q.explain ? `<div class="quiz-explain"><strong>${isRight ? 'Correct:' : 'Why:'}</strong> ${App.esc(q.explain)}</div>` : ''}
                </div>
              `;
            }).join('')}
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
              <button class="btn primary" onclick="App.quiz.checkSet('${App.esc(set.id)}')">Check Answers</button>
              <button class="btn secondary" onclick="App.quiz.resetSet('${App.esc(set.id)}')">Reset Set</button>
              <button class="btn ghost" onclick="App.quiz.backToSets()">← Back to All Sets</button>
            </div>
          </div>
        `;
      }
    }

    // All 10-question sets overview
    return `
      <div class="page-head">
        <div>
          <h1>Quizzes</h1>
          <p class="page-subtitle">Short 10-question sets organized by difficulty so learning stays simple and stress-free.</p>
        </div>
        <div class="page-actions">
          <button class="btn secondary" onclick="App.quiz.startRandomMix()">Random 10-Question Mix</button>
          <button class="btn primary" ${qz.generating ? 'disabled' : ''} onclick="App.quiz.openGenerateModal()">${qz.generating ? 'Creating Quiz…' : 'Generate New Quiz'}</button>
        </div>
      </div>

      ${qz.generating ? `<div class="guide-note"><strong>Working:</strong> Creating 10 fresh questions for your selected difficulty. Please wait a few seconds…</div>` : ''}

      <div class="kpi-grid-4">
        <div class="metric-card"><div class="metric-label">Total Sets</div><div class="metric-value">${allSets.length}</div><div class="metric-foot">10 questions each</div></div>
        <div class="metric-card"><div class="metric-label">Total Questions</div><div class="metric-value">${totalQs}</div><div class="metric-foot">Easy · Medium · Hard</div></div>
        <div class="metric-card"><div class="metric-label">Sets Completed</div><div class="metric-value">${completed} / ${allSets.length}</div><div class="metric-foot">Saved automatically</div></div>
        <div class="metric-card"><div class="metric-label">Best Score</div><div class="metric-value" style="color:${bestPct >= 70 ? 'var(--green)' : 'var(--ink)'}">${completed ? bestPct + '%' : '—'}</div><div class="metric-foot">Highest set score</div></div>
      </div>

      <div class="toolbar">
        <div class="diff-pills">
          ${['All', 'Easy', 'Medium', 'Hard'].map((lvl) => `
            <button type="button" class="btn sm ${diff === lvl ? 'primary' : 'secondary'}" onclick="App.quiz.setDifficulty('${lvl}')">${lvl}${lvl === 'All' ? ` (${allSets.length})` : ` (${allSets.filter((s) => s.difficulty === lvl).length})`}</button>
          `).join('')}
        </div>
      </div>

      <div class="quiz-set-grid">
        ${filtered.length ? filtered.map((s) => {
          const p = qz.getProgress(s.id);
          const done = p.best !== null && p.best !== undefined;
          const answered = Object.keys(p.answers || {}).length;
          return `
            <div class="quiz-set-card">
              <div class="quiz-set-top">
                <span class="badge ${diffBadge(s.difficulty)}">${App.esc(s.difficulty)}</span>
                <span class="badge ${done ? 'b-green' : 'b-gray'}">${done ? `Best: ${p.best}/${s.questions.length}` : (answered ? `${answered}/${s.questions.length} done` : 'Not started')}</span>
              </div>
              <h3 class="quiz-set-title">${App.esc(s.title)}</h3>
              <p class="quiz-set-topic">${App.esc(s.topic)}</p>
              <div class="quiz-set-foot">
                <span class="cell-sub">${s.questions.length} questions</span>
                <div class="row-actions">
                  ${s.custom ? `<button class="btn sm ghost" onclick="App.quiz.deleteCustomSet('${App.esc(s.id)}')">Remove</button>` : ''}
                  <button class="btn sm primary" onclick="App.quiz.openSet('${App.esc(s.id)}')">${done ? 'Retake' : (answered ? 'Continue' : 'Start Set')}</button>
                </div>
              </div>
            </div>
          `;
        }).join('') : '<div class="empty-state">No quiz sets match this difficulty.</div>'}
      </div>
    `;
  },

  // =========================
  // 15. STUDENT RESULTS (ADMIN ONLY)
  // =========================
  results() {
    if (App.currentUser?.accountType !== 'Admin') {
      return `
        <div class="page-head">
          <div><h1>Student Results</h1><p class="page-subtitle">Restricted area.</p></div>
        </div>
        <div class="card">
          <div class="empty-state"><strong>Admin access only.</strong><div class="cell-sub" style="margin-top:6px">Sign in with an Admin account to view student quiz solves and download reports.</div></div>
        </div>
      `;
    }

    const f = App.filters.results || { q: '', difficulty: '' };
    const { all, summary, avgPct, bestPct } = Actions.getResultsSummaryData();
    const q = (f.q || '').toLowerCase();
    const filtered = all.filter((r) => {
      const matchQ = !q || [r.userName, r.userEmail, r.setTitle, r.difficulty, r.submittedAt].some((v) => String(v || '').toLowerCase().includes(q));
      const matchD = !f.difficulty || r.difficulty === f.difficulty;
      return matchQ && matchD;
    });
    const diffBadge = (d) => d === 'Easy' ? 'b-green' : d === 'Medium' ? 'b-amber' : 'b-red';

    return `
      <div class="page-head">
        <div>
          <h1>Student Results</h1>
          <p class="page-subtitle">
            See every student’s quiz solves, scores, and how many times each person submitted a quiz.
            ${App.cloud?.isConfigured()
              ? `<span class="badge b-green" style="margin-left:6px">${App.cloud.syncing ? 'Syncing Drive…' : 'Google Drive Connected'}</span>`
              : `<span class="badge b-amber" style="margin-left:6px">Local Browser Only</span>`}
          </p>
        </div>
        <div class="page-actions">
          ${App.cloud?.isConfigured()
            ? `<button class="btn secondary" ${App.cloud.syncing ? 'disabled' : ''} onclick="App.cloud.syncResults(false)">${App.cloud.syncing ? 'Syncing…' : 'Sync from Drive'}</button>`
            : `<button class="btn secondary" onclick="App.navigate('settings')">Connect Drive</button>`}
          <button class="btn secondary" onclick="Actions.exportResultsCSV()">Download Excel (.csv)</button>
          <button class="btn primary" onclick="Actions.printResultsPDF()">Download PDF / Print</button>
        </div>
      </div>

      <div class="kpi-grid-4">
        <div class="metric-card"><div class="metric-label">Individuals</div><div class="metric-value">${summary.length}</div><div class="metric-foot">Unique quiz takers</div></div>
        <div class="metric-card"><div class="metric-label">Total Submissions</div><div class="metric-value">${all.length}</div><div class="metric-foot">All quiz attempts</div></div>
        <div class="metric-card"><div class="metric-label">Average Score</div><div class="metric-value">${all.length ? avgPct + '%' : '—'}</div><div class="metric-foot">Across all attempts</div></div>
        <div class="metric-card"><div class="metric-label">Highest Score</div><div class="metric-value" style="color:${all.length && bestPct >= 70 ? 'var(--green)' : 'var(--ink)'}">${all.length ? bestPct + '%' : '—'}</div><div class="metric-foot">Best single attempt</div></div>
      </div>

      <div class="card" style="margin-bottom:14px">
        <div class="card-head">
          <div>
            <h2>Attempts by Student</h2>
            <p class="card-sub">Total number of times each individual submitted a quiz, plus average and best score.</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Student</th><th>Role</th><th>Attempts</th><th>Sets Taken</th><th>Avg Score</th><th>Best Score</th><th>Last Submitted</th></tr>
            </thead>
            <tbody>
              ${summary.length ? summary.map((u) => `
                <tr>
                  <td><div class="cell-title">${App.esc(u.name)}</div><div class="cell-sub">${App.esc(u.email)}</div></td>
                  <td><span class="badge b-gray">${App.esc(u.accountType)}</span></td>
                  <td><strong>${u.attempts}</strong></td>
                  <td>${u.setsTaken}</td>
                  <td>${u.avgPct}%</td>
                  <td><span class="badge ${u.bestPct >= 70 ? 'b-green' : u.bestPct >= 40 ? 'b-amber' : 'b-red'}">${u.bestPct}%</span></td>
                  <td style="white-space:nowrap">${App.esc(u.lastSubmitted)}</td>
                </tr>
              `).join('') : `<tr><td colspan="7" class="empty-state">No quiz submissions yet. Scores appear here automatically when students click Check Answers.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h2>All Quiz Submissions</h2>
            <p class="card-sub">Every individual attempt with score and timestamp.</p>
          </div>
        </div>
        <div class="toolbar">
          <input class="input search-input" data-search-entity="results" placeholder="Search student or quiz set…" value="${App.esc(f.q)}" oninput="App.applySearch('results', this.value, this)" />
          <select class="select" onchange="App.filters.results.difficulty=this.value; App.renderCurrentPage()">
            ${this.optionsHtml(['Easy', 'Medium', 'Hard'], f.difficulty, true, 'All Difficulties')}
          </select>
          <button class="btn secondary" onclick="App.filters.results={q:'',difficulty:''}; App.renderCurrentPage()">Reset</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Student</th><th>Quiz Set</th><th>Difficulty</th><th>Score</th><th>%</th><th>Submitted At</th></tr>
            </thead>
            <tbody>
              ${filtered.length ? filtered.map((r) => `
                <tr>
                  <td><div class="cell-title">${App.esc(r.userName)}</div><div class="cell-sub">${App.esc(r.userEmail)}</div></td>
                  <td>${App.esc(r.setTitle)}</td>
                  <td><span class="badge ${diffBadge(r.difficulty)}">${App.esc(r.difficulty)}</span></td>
                  <td><strong>${r.score} / ${r.total}</strong></td>
                  <td><span class="badge ${r.pct >= 70 ? 'b-green' : r.pct >= 40 ? 'b-amber' : 'b-red'}">${r.pct}%</span></td>
                  <td style="white-space:nowrap">${App.esc(r.submittedAt)}</td>
                </tr>
              `).join('') : `<tr><td colspan="6" class="empty-state">${all.length ? 'No matching submissions.' : 'No quiz submissions recorded yet.'}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // =========================
  // 16. PRACTICE & GUIDE (MODULE 9)
  // =========================
  learn() {
    const qc = App.state.practice.qualityChecklist || {};
    const qItems = [
      ['linked', 'Right company, person, and ticket are linked.'],
      ['safe', 'Steps are safe and approved (no password asked).'],
      ['evidence', 'Hand-off note has time, exact error, and impact.'],
      ['privacy', 'Private/sensitive details are left out.'],
      ['owner', 'Status and next person in charge are clear.'],
    ];
    const tasks = App.state.practice.tasks || {};
    const taskList = [
      ['createdLead', 'Add 1 new lead', 'leads'],
      ['convertedLead', 'Turn a lead into a deal', 'leads'],
      ['loggedInteraction', 'Add 1 call or meeting note', 'interactions'],
      ['movedPipeline', 'Move a deal on the Deal Board', 'pipeline'],
      ['usedDecisionTree', 'Finish 1 checklist in L1 Helpdesk', 'helpdesk'],
      ['wroteEscalation', 'Send 1 full hand-off note', 'tickets'],
      ['checkedKB', 'Open 1 approved Help Guide', 'kb'],
    ];
    const totalQs = App.quiz.getAllSets().reduce((a, s) => a + s.questions.length, 0);
    return `
      <div class="page-head">
        <div><h1>Practice &amp; Guide</h1><p class="page-subtitle">Module 9 class activities, checklists, case study, and review questions (16 hours).</p></div>
        <button class="btn primary" onclick="App.navigate('quizzes')">Open ${totalQs} Quiz Questions →</button>
      </div>
      <div class="grid-2">
        <div class="card">
          <h2>Class Practice (35–38)</h2>
          <div class="sub-card" style="margin-top:10px"><strong>35.</strong> Create 5 tickets with the right Type, Sub-type, Priority, and Status.</div>
          <div class="sub-card"><strong>36.</strong> Practice all 3 checklists in L1 Helpdesk.</div>
          <div class="sub-card"><strong>37.</strong> Write 2 full hand-off notes (1 tech problem + 1 security issue).</div>
          <div class="sub-card" style="margin-bottom:0"><strong>38.</strong> Check with a classmate that private details were left out.</div>
        </div>
        <div class="card">
          <h2>Quality Checklist</h2>
          ${qItems.map(([k, lbl]) => `<label class="checklist-item ${qc[k] ? 'done' : ''}" style="cursor:pointer;margin-top:6px"><span>${App.esc(lbl)}</span><input type="checkbox" ${qc[k] ? 'checked' : ''} onchange="Actions.toggleQC('${k}')" /></label>`).join('')}
        </div>
      </div>
      <div class="grid-2">
        <div class="card">
          <h2>Case Study: Skipping Login Security</h2>
          <p style="font-size:13px;color:var(--ink-2)">A customer asks to turn off MFA (extra login check) because it feels slow. <strong>What to do:</strong> Say no politely, explain it keeps their account safe, log it under <code>Security Incident &gt; MFA Bypass Request</code>, and follow <code>KB-106 v3.0</code>.</p>
        </div>
        <div class="card">
          <h2>Your Progress (${taskList.filter(([k]) => tasks[k]).length} / ${taskList.length})</h2>
          ${taskList.map(([k, lbl, pg]) => `<div class="checklist-item ${tasks[k] ? 'done' : ''}"><span>${tasks[k] ? '✓ ' : '· '}${App.esc(lbl)}</span><button class="btn sm ghost" onclick="App.navigate('${pg}')">Open</button></div>`).join('')}
        </div>
      </div>
      <div class="card">
        <h2 style="margin-bottom:10px">Review Questions</h2>
        <details class="review-q"><summary>1. What should be inside a good CRM note?</summary><p>That you checked the account, simple facts of what happened, which Help Guide you used, what steps were tried, and who will follow up next.</p></details>
        <details class="review-q"><summary>2. What are the 7 safe L1 troubleshooting steps?</summary><p>Listen to problem → check how many users affected → check System Status → try approved simple steps → test if fixed → write clear note → pass up to L2 if stuck or about security.</p></details>
        <details class="review-q"><summary>3. What makes a good hand-off (escalation) note?</summary><p>Case ID, impact, time, exact error, device/app, checks done, Help Guide used, why it is urgent, proof that private data is removed, and what action you need next.</p></details>
      </div>
    `;
  },

  // =========================
  // 15. SETTINGS
  // =========================
  settings() {
    const cfg = App.storageConfig || {};
    const s = App.state.settings || {};
    const listSections = [
      { key: 'priorities', title: 'Priorities' },
      { key: 'orgTypes', title: 'Company Types' },
      { key: 'sources', title: 'Where Leads Came From' },
      { key: 'interactionTypes', title: 'Call / Message Types' },
      { key: 'ticketCategories', title: 'Issue Types' },
      { key: 'lossReasons', title: 'Why Deals Were Lost' },
    ];
    const entities = ['organizations', 'contacts', 'leads', 'opportunities', 'interactions', 'tickets'];
    return `
      <div class="page-head">
        <div><h1>Settings</h1><p class="page-subtitle">Backups, team members, Excel files, and dropdown options.</p></div>
        ${App.canDelete() ? `<button class="btn danger" onclick="App.resetDemoData()">Clear All Data</button>` : ''}
      </div>
      ${App.currentUser?.accountType === 'Admin' ? `
        <div class="card" style="margin-bottom:14px">
          <div class="card-head">
            <div>
              <h2>Google Drive Database</h2>
              <p class="card-sub">Connect your own Google Drive Sheet so all students’ accounts and quiz results sync across every phone and PC.</p>
            </div>
            <span class="badge ${App.cloud?.isConfigured() ? 'b-green' : 'b-amber'}">${App.cloud?.isConfigured() ? 'Connected' : 'Not Connected'}</span>
          </div>
          <div class="form-field" style="margin-top:10px">
            <label for="gas-url-input">Google Apps Script Web App URL (ends with /exec)</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <input class="input" id="gas-url-input" style="flex:1;min-width:240px" placeholder="https://script.google.com/macros/s/.../exec" value="${App.esc(App.cloud?.getUrl() || '')}" />
              <button class="btn primary" onclick="App.cloud.saveUrl()">Save &amp; Connect</button>
              <button class="btn secondary" onclick="App.cloud.testConnection()">Test</button>
              <button class="btn secondary" onclick="App.cloud.syncResults(false)">Sync Now</button>
              <button class="btn secondary" onclick="App.cloud.copyScript()">Copy Script</button>
            </div>
            ${App.cloud?.lastSyncMsg ? `<div class="cell-sub" style="margin-top:6px">${App.esc(App.cloud.lastSyncMsg)}${App.cloud.lastSheetUrl ? ` · <a href="${App.esc(App.cloud.lastSheetUrl)}" target="_blank" rel="noopener">Open Google Sheet</a>` : ''}</div>` : `<div class="cell-sub" style="margin-top:6px">Click <strong>Copy Script</strong>, deploy it as a Web App at <a href="https://script.google.com" target="_blank" rel="noopener">script.google.com</a> (Execute as: Me, Access: Anyone), then paste the URL above.</div>`}
          </div>
        </div>
      ` : ''}
      <div class="grid-2">
        <div class="card">
          <h2>Backups &amp; Alerts</h2>
          <p class="card-sub">Save a full copy of your data anytime or turn on deadline popup alerts.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0">
            <button class="btn primary" onclick="App.exportFullBackupJSON()">Download Backup (.json)</button>
            <button class="btn secondary" onclick="App.triggerImportBackupJSON()">Restore Backup</button>
            <button class="btn secondary" onclick="App.enableBrowserAlerts()">Enable Alerts</button>
          </div>
          ${App.storageMode === 'local-server' ? `<div class="form-field"><label>Auto-Copy Folder (Google Drive for Desktop)</label><div style="display:flex;gap:8px"><input class="input" id="sync-folder-input" style="flex:1" placeholder="Example: G:\\My Drive\\NLS CRM" value="${App.esc(cfg.syncFolder || '')}" /><button class="btn secondary" onclick="App.saveSyncFolder()">Save</button></div></div>` : ''}
        </div>
        <div class="card">
          <div class="card-head"><div><h2>Team Members</h2></div>${App.canDelete() ? `<button class="btn sm primary" onclick="Actions.openUserForm()">Add Member</button>` : ''}</div>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>
            ${(App.state.users || []).map((u) => `<tr><td><strong>${App.esc(u.name)}</strong><div class="cell-sub">${App.esc(u.email)}</div></td><td><span class="badge b-gray">${App.esc(u.role)}</span></td><td><span class="badge ${u.active !== false ? 'b-green' : 'b-gray'}">${u.active !== false ? 'Active' : 'Off'}</span></td><td>${App.canDelete() ? `<button class="btn sm secondary" onclick="Actions.toggleUser(${u.id})">${u.active !== false ? 'Turn Off' : 'Turn On'}</button>` : '—'}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
      </div>
      <div class="card" style="margin-bottom:14px">
        <h2>Excel (CSV) Import &amp; Download</h2>
        <div class="grid-3" style="margin-top:12px;margin-bottom:0">
          ${entities.map((ent) => `<div class="sub-card" style="margin:0"><strong style="text-transform:capitalize">${ent} (${(App.state[ent] || []).length})</strong><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn sm secondary" onclick="App.downloadCSVTemplate('${ent}')">Template</button><button class="btn sm secondary" onclick="App.triggerImportCSV('${ent}')">Import</button><button class="btn sm secondary" onclick="App.exportCSV('${ent}')">Download</button></div></div>`).join('')}
        </div>
      </div>
      <div class="card">
        <h2>Dropdown Lists</h2>
        <div class="grid-2" style="margin-top:12px;margin-bottom:0">
          ${listSections.map((sec) => `<div class="sub-card" style="margin:0"><strong>${App.esc(sec.title)}</strong><div class="chip-list">${(s[sec.key] || []).map((val, idx) => `<span class="chip">${App.esc(val)}${App.canDelete() ? ` <button onclick="Actions.removeSettingItem('${sec.key}', ${idx})">×</button>` : ''}</span>`).join('')}</div>${App.canDelete() ? `<div style="display:flex;gap:6px"><input class="input" id="add-set-${sec.key}" style="flex:1;padding:5px 9px" placeholder="Add new…" /><button class="btn sm secondary" onclick="Actions.addSettingItem('${sec.key}')">Add</button></div>` : ''}</div>`).join('')}
        </div>
      </div>
    `;
  },
};

/* =========================
   FORMS, ACTIONS & TASKS
   ========================= */
const Actions = {
  // --- ROCK-SOLID PRINT SUMMARY (Works in every browser & iframe!) ---
  buildSummaryReportHTML() {
    const s = App.state;
    const openOpps = s.opportunities.filter((o) => o.status === 'Open');
    const wonOpps = s.opportunities.filter((o) => o.status === 'Closed');
    const possible = openOpps.reduce((a, o) => a + Number(o.value || 0), 0);
    const expected = openOpps.reduce((a, o) => a + (Number(o.value || 0) * Number(o.probability || 0)) / 100, 0);
    const wonMoney = wonOpps.reduce((a, o) => a + Number(o.value || 0), 0);
    const openTickets = s.tickets.filter((t) => !['Resolved', 'Closed'].includes(t.status));
    const dueItems = App.getAlertDeadlines();
    const esc = (v) => App.esc(v);

    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>NLS CRM Summary Report — ${esc(App.today())}</title>
<style>
  body { font-family: "Segoe UI", Arial, sans-serif; color: #111827; margin: 28px; line-height: 1.5; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  .sub { color: #6b7280; font-size: 12.5px; margin-bottom: 18px; }
  h2 { font-size: 14px; margin: 20px 0 8px; border-bottom: 1px solid #d1d5db; padding-bottom: 4px; text-transform: uppercase; letter-spacing: 0.04em; color: #374151; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
  .box { border: 1px solid #d1d5db; border-radius: 6px; padding: 10px 12px; }
  .box .lbl { font-size: 11px; color: #6b7280; }
  .box .val { font-size: 18px; font-weight: 700; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #e5e7eb; padding: 6px 8px; text-align: left; }
  th { background: #f3f4f6; font-weight: 600; }
  .empty { color: #6b7280; font-style: italic; font-size: 12px; }
  @media print { body { margin: 12mm; } }
</style></head><body>
  <h1>NLS CRM — Summary Report</h1>
  <div class="sub">Generated on ${esc(App.nowStamp())} · Role: ${esc(App.currentRole)}</div>
  <div class="grid">
    <div class="box"><div class="lbl">Open Leads</div><div class="val">${s.leads.filter((l) => l.status !== 'Converted').length}</div></div>
    <div class="box"><div class="lbl">Companies / People</div><div class="val">${s.organizations.length} / ${s.contacts.length}</div></div>
    <div class="box"><div class="lbl">Open Deals</div><div class="val">${openOpps.length}</div></div>
    <div class="box"><div class="lbl">Open Tickets</div><div class="val">${openTickets.length}</div></div>
    <div class="box"><div class="lbl">Total Possible Money</div><div class="val">${esc(App.formatINR(possible))}</div></div>
    <div class="box"><div class="lbl">Expected Money</div><div class="val">${esc(App.formatINR(expected))}</div></div>
    <div class="box"><div class="lbl">Money Won</div><div class="val">${esc(App.formatINR(wonMoney))}</div></div>
    <div class="box"><div class="lbl">Deadlines Due/Overdue</div><div class="val">${dueItems.length}</div></div>
  </div>
  <h2>Upcoming &amp; Overdue Deadlines</h2>
  ${dueItems.length ? `<table><thead><tr><th>Item</th><th>Type</th><th>Due</th><th>Owner</th><th>Status</th></tr></thead><tbody>${dueItems.map((d) => `<tr><td>${esc(d.title)}</td><td>${esc(d.kind)}</td><td>${esc(d.dueDate)} ${esc(d.dueTime)}</td><td>${esc(d.owner)}</td><td>${esc(d.label)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No due or overdue items.</div>'}
  <h2>Open Deals</h2>
  ${openOpps.length ? `<table><thead><tr><th>Deal</th><th>Company</th><th>Step</th><th>Amount</th><th>Chance</th><th>Close Date</th></tr></thead><tbody>${openOpps.map((o) => `<tr><td>${esc(o.name)}</td><td>${esc(App.getOrgName(o.orgId))}</td><td>${esc(o.stage)}</td><td>${esc(App.formatINR(o.value))}</td><td>${esc(o.probability)}%</td><td>${esc(o.expectedClose || '—')}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No open deals.</div>'}
  <h2>Open Support Tickets</h2>
  ${openTickets.length ? `<table><thead><tr><th>ID</th><th>Problem</th><th>Type / Sub-type</th><th>Priority</th><th>Status</th><th>Owner</th></tr></thead><tbody>${openTickets.map((t) => `<tr><td>TKT-${esc(t.id)}</td><td>${esc(t.subject)}</td><td>${esc(t.category)}${t.subcategory ? ' / ' + esc(t.subcategory) : ''}</td><td>${esc(t.priority)}</td><td>${esc(t.status)}</td><td>${esc(t.assignedTo)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No open tickets.</div>'}
  <h2>System Status</h2>
  <table><thead><tr><th>System</th><th>Status</th><th>Note</th></tr></thead><tbody>${s.serviceStatus.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(App.friendlyStatus(x.status))}</td><td>${esc(x.note)}</td></tr>`).join('')}</tbody></table>
</body></html>`;
  },

  printSummary() {
    const html = this.buildSummaryReportHTML();
    App.openModal('Summary Report (Print / Save PDF)', `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
        <button class="btn primary" onclick="Actions.executePrint()">Print Now</button>
        <button class="btn secondary" onclick="Actions.downloadSummaryReport()">Download Report (.html)</button>
      </div>
      <iframe id="print-preview-frame" style="width:100%;height:56vh;border:1px solid var(--border);border-radius:8px;background:#fff"></iframe>
    `, { kicker: 'Print Summary', wide: true });
    setTimeout(() => {
      const frame = document.getElementById('print-preview-frame');
      if (frame) frame.srcdoc = html;
    }, 30);
  },

  executePrint() {
    const frame = document.getElementById('print-preview-frame');
    if (frame && frame.contentWindow) {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
        return;
      } catch (_) {}
    }
    try {
      const w = window.open('', '_blank', 'width=900,height=700');
      if (w) {
        w.document.open();
        w.document.write(this.buildSummaryReportHTML());
        w.document.close();
        setTimeout(() => { w.focus(); w.print(); }, 250);
        return;
      }
    } catch (_) {}
    App.toast('Click "Download Report (.html)" to open & print in any browser tab.', 'warn');
  },

  downloadSummaryReport() {
    App.downloadText(`nls-crm-summary-${App.today()}.html`, this.buildSummaryReportHTML(), 'text/html;charset=utf-8');
    App.toast('Summary report downloaded — open it and press Ctrl+P to print or save as PDF.', 'ok');
  },

  // --- ADMIN STUDENT QUIZ RESULTS & EXPORTS (EXCEL CSV + PDF / PRINT) ---
  getResultsSummaryData() {
    const all = Array.isArray(App.state.quizSubmissions) ? App.state.quizSubmissions : [];
    const byEmail = new Map();
    let totalPct = 0;
    let bestPct = 0;

    for (const r of all) {
      const pct = Number(r.pct ?? (r.total ? Math.round((Number(r.score || 0) / Number(r.total)) * 100) : 0));
      totalPct += pct;
      if (pct > bestPct) bestPct = pct;

      const key = String(r.userEmail || r.userName || 'unknown').toLowerCase();
      if (!byEmail.has(key)) {
        byEmail.set(key, {
          name: r.userName || 'Student',
          email: r.userEmail || '—',
          accountType: r.accountType || 'Student',
          attempts: 0,
          setIds: new Set(),
          pctSum: 0,
          bestPct: 0,
          lastSubmitted: r.submittedAt || '—',
        });
      }
      const rec = byEmail.get(key);
      rec.attempts += 1;
      rec.setIds.add(r.setId || r.setTitle);
      rec.pctSum += pct;
      if (pct > rec.bestPct) rec.bestPct = pct;
      if (String(r.submittedAt || '') > String(rec.lastSubmitted || '')) rec.lastSubmitted = r.submittedAt;
    }

    const summary = Array.from(byEmail.values()).map((u) => ({
      name: u.name,
      email: u.email,
      accountType: u.accountType,
      attempts: u.attempts,
      setsTaken: u.setIds.size,
      avgPct: Math.round(u.pctSum / u.attempts),
      bestPct: u.bestPct,
      lastSubmitted: u.lastSubmitted,
    })).sort((a, b) => b.attempts - a.attempts || b.bestPct - a.bestPct);

    const attemptsByKey = new Map(summary.map((u) => [String(u.email !== '—' ? u.email : u.name).toLowerCase(), u.attempts]));
    return {
      all,
      summary,
      attemptsByKey,
      avgPct: all.length ? Math.round(totalPct / all.length) : 0,
      bestPct,
    };
  },

  exportResultsCSV() {
    if (App.currentUser?.accountType !== 'Admin') return App.toast('Admin access only', 'warn');
    const { all, attemptsByKey } = this.getResultsSummaryData();
    if (!all.length) return App.toast('No student results to download yet', 'warn');
    const headers = ['Student Name', 'Email', 'Account Type', 'Total Attempts By Student', 'Quiz Set', 'Difficulty', 'Score', 'Total', 'Percentage', 'Submitted At'];
    const lines = [
      headers.join(','),
      ...all.map((r) => {
        const key = String(r.userEmail && r.userEmail !== '—' ? r.userEmail : r.userName || 'unknown').toLowerCase();
        const totalAttempts = attemptsByKey.get(key) || 1;
        return [
          r.userName,
          r.userEmail,
          r.accountType,
          totalAttempts,
          r.setTitle,
          r.difficulty,
          r.score,
          r.total,
          `${r.pct}%`,
          r.submittedAt,
        ].map((v) => App.csvEscape(v)).join(',');
      }),
    ];
    App.downloadText(`nls-crm-student-results-${App.today()}.csv`, '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    App.toast('Student results downloaded for Excel (.csv)', 'ok');
  },

  buildResultsReportHTML() {
    const { all, summary, avgPct, bestPct } = this.getResultsSummaryData();
    const esc = (v) => App.esc(v);
    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>NLS CRM Student Quiz Results — ${esc(App.today())}</title>
<style>
  body { font-family: "Segoe UI", Arial, sans-serif; color: #111827; margin: 28px; line-height: 1.5; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  .sub { color: #6b7280; font-size: 12.5px; margin-bottom: 18px; }
  h2 { font-size: 14px; margin: 20px 0 8px; border-bottom: 1px solid #d1d5db; padding-bottom: 4px; text-transform: uppercase; letter-spacing: 0.04em; color: #374151; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
  .box { border: 1px solid #d1d5db; border-radius: 6px; padding: 10px 12px; }
  .box .lbl { font-size: 11px; color: #6b7280; }
  .box .val { font-size: 18px; font-weight: 700; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #e5e7eb; padding: 6px 8px; text-align: left; }
  th { background: #f3f4f6; font-weight: 600; }
  .empty { color: #6b7280; font-style: italic; font-size: 12px; }
  @media print { body { margin: 12mm; } }
</style></head><body>
  <h1>NLS CRM — Student Quiz Results</h1>
  <div class="sub">Generated on ${esc(App.nowStamp())} · Exported by ${esc(App.currentUser?.name || 'Admin')}</div>
  <div class="grid">
    <div class="box"><div class="lbl">Individuals</div><div class="val">${summary.length}</div></div>
    <div class="box"><div class="lbl">Total Submissions</div><div class="val">${all.length}</div></div>
    <div class="box"><div class="lbl">Average Score</div><div class="val">${all.length ? avgPct + '%' : '—'}</div></div>
    <div class="box"><div class="lbl">Highest Score</div><div class="val">${all.length ? bestPct + '%' : '—'}</div></div>
  </div>
  <h2>Attempts by Student</h2>
  ${summary.length ? `<table><thead><tr><th>Student</th><th>Email</th><th>Role</th><th>Attempts</th><th>Sets Taken</th><th>Avg Score</th><th>Best Score</th><th>Last Submitted</th></tr></thead><tbody>${summary.map((u) => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.accountType)}</td><td>${u.attempts}</td><td>${u.setsTaken}</td><td>${u.avgPct}%</td><td>${u.bestPct}%</td><td>${esc(u.lastSubmitted)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No quiz submissions yet.</div>'}
  <h2>All Quiz Submissions</h2>
  ${all.length ? `<table><thead><tr><th>Student</th><th>Email</th><th>Quiz Set</th><th>Difficulty</th><th>Score</th><th>%</th><th>Submitted At</th></tr></thead><tbody>${all.map((r) => `<tr><td>${esc(r.userName)}</td><td>${esc(r.userEmail)}</td><td>${esc(r.setTitle)}</td><td>${esc(r.difficulty)}</td><td>${r.score} / ${r.total}</td><td>${r.pct}%</td><td>${esc(r.submittedAt)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No quiz submissions recorded yet.</div>'}
</body></html>`;
  },

  printResultsPDF() {
    if (App.currentUser?.accountType !== 'Admin') return App.toast('Admin access only', 'warn');
    const html = this.buildResultsReportHTML();
    App.openModal('Student Quiz Results (PDF / Print)', `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
        <button class="btn primary" onclick="Actions.executeResultsPrint()">Print / Save PDF</button>
        <button class="btn secondary" onclick="Actions.downloadResultsReport()">Download Report (.html)</button>
      </div>
      <iframe id="results-preview-frame" style="width:100%;height:56vh;border:1px solid var(--border);border-radius:8px;background:#fff"></iframe>
    `, { kicker: 'Student Results', wide: true });
    setTimeout(() => {
      const frame = document.getElementById('results-preview-frame');
      if (frame) frame.srcdoc = html;
    }, 30);
  },

  executeResultsPrint() {
    const frame = document.getElementById('results-preview-frame');
    if (frame && frame.contentWindow) {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
        return;
      } catch (_) {}
    }
    try {
      const w = window.open('', '_blank', 'width=900,height=700');
      if (w) {
        w.document.open();
        w.document.write(this.buildResultsReportHTML());
        w.document.close();
        setTimeout(() => { w.focus(); w.print(); }, 250);
        return;
      }
    } catch (_) {}
    App.toast('Click "Download Report (.html)" to open & save as PDF in any browser tab.', 'warn');
  },

  downloadResultsReport() {
    App.downloadText(`nls-crm-student-results-${App.today()}.html`, this.buildResultsReportHTML(), 'text/html;charset=utf-8');
    App.toast('Results report downloaded — open it and press Ctrl+P to save as PDF.', 'ok');
  },

  // --- TASKS & DEADLINES ---
  openTaskForm(id = null) {
    const existing = id ? (App.state.tasks || []).find((t) => Number(t.id) === Number(id)) : null;
    const t = existing || { title: '', dueDate: App.today(), dueTime: '17:00', priority: 'Medium', owner: App.getActiveOwners()[0], status: 'Pending', relatedType: '', relatedName: '', notes: '' };
    App.openModal(existing ? 'Edit Task' : 'New Task / Deadline', `
      <form onsubmit="Actions.saveTask(event, ${existing ? existing.id : 'null'})">
        <div class="form-grid">
          <div class="form-field full"><label>What needs to be done? *</label><input class="input" name="title" required value="${App.esc(t.title)}" placeholder="e.g. Call customer before evening" /></div>
          <div class="form-field"><label>Due Date *</label><input class="input" type="date" name="dueDate" required value="${App.esc(t.dueDate)}" /></div>
          <div class="form-field"><label>Due Time *</label><input class="input" type="time" name="dueTime" required value="${App.esc(t.dueTime)}" /></div>
          <div class="form-field"><label>Priority</label><select class="select" name="priority">${Views.optionsHtml(['Low', 'Medium', 'High', 'Urgent'], t.priority)}</select></div>
          <div class="form-field"><label>Who will do it?</label><select class="select" name="owner">${Views.optionsHtml(App.getActiveOwners(), t.owner)}</select></div>
          <div class="form-field"><label>Linked To (Optional)</label><select class="select" name="relatedType">${Views.optionsHtml(['Company', 'Lead', 'Deal', 'Ticket', 'Guide'], t.relatedType, true, '— None —')}</select></div>
          <div class="form-field"><label>Name / ID (Optional)</label><input class="input" name="relatedName" value="${App.esc(t.relatedName)}" placeholder="e.g. TKT-1001" /></div>
          <div class="form-field full"><label>Notes</label><textarea class="textarea" name="notes">${App.esc(t.notes)}</textarea></div>
        </div>
        <div class="form-footer"><button type="button" class="btn secondary" onclick="App.closeModal()">Cancel</button>${App.canWrite() ? `<button type="submit" class="btn primary">Save</button>` : ''}</div>
      </form>
    `, { kicker: 'Tasks & Deadlines' });
  },

  saveTask(e, id) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target).entries());
    if (id) {
      const idx = App.state.tasks.findIndex((x) => Number(x.id) === Number(id));
      if (idx >= 0) App.state.tasks[idx] = { ...App.state.tasks[idx], ...d };
      App.notifiedDeadlineIds.delete(`task-${id}`);
      App.logActivity(`Updated deadline: ${d.title}`, 'deadlines');
    } else {
      App.state.tasks.push({ id: App.nextId(App.state.tasks), ...d, status: 'Pending' });
      App.logActivity(`Added deadline: ${d.title} (${d.dueDate} ${d.dueTime})`, 'deadlines');
    }
    App.saveData(); App.closeModal(); App.renderCurrentPage();
  },

  completeTask(id) {
    const t = App.state.tasks.find((x) => Number(x.id) === Number(id)); if (!t) return;
    t.status = 'Done';
    App.logActivity(`Finished task: ${t.title}`, 'deadlines');
    App.saveData(true); App.toast('Marked done', 'ok'); App.renderCurrentPage();
  },

  snoozeTask(id) {
    const t = App.state.tasks.find((x) => Number(x.id) === Number(id)); if (!t) return;
    t.dueDate = App.addDays(App.today(), 1);
    App.notifiedDeadlineIds.delete(`task-${id}`);
    App.logActivity(`Moved reminder to tomorrow: ${t.title}`, 'deadlines');
    App.saveData(true); App.toast('Reminder moved to tomorrow', 'ok'); App.renderCurrentPage();
  },

  subcatOptions(cat, selected = '') { return Views.optionsHtml(App.state.settings?.ticketSubcategories?.[cat] || [], selected, true, '— Choose Sub-type —'); },
  refreshSubcats(cat) { const el = document.getElementById('tkt-subcat'); if (el) el.innerHTML = this.subcatOptions(cat, ''); },
  toggleQC(k) { App.state.practice.qualityChecklist[k] = !App.state.practice.qualityChecklist[k]; App.saveData(true); App.renderCurrentPage(); },
  updateServiceStatus(id, status) {
    const s = App.state.serviceStatus.find((x) => x.id === id); if (!s) return;
    s.status = status; s.updatedAt = App.nowStamp(); s.note = status === 'Operational' ? 'Working normally.' : `Marked ${App.friendlyStatus(status)}.`;
    App.logActivity(`System status: ${s.name} -> ${App.friendlyStatus(status)}`, 'status'); App.saveData(); App.renderCurrentPage();
  },

  deleteItem(entity, id) {
    if (!App.canDelete()) return App.toast('Only Admin can delete', 'warn');
    const list = App.state[entity] || [];
    const target = list.find((x) => Number(x.id) === Number(id)); if (!target) return;
    if (!confirm('Delete this item?')) return;
    if (entity === 'organizations') { App.state.contacts.forEach((c) => { if (Number(c.orgId) === Number(id)) c.orgId = null; }); App.state.opportunities.forEach((o) => { if (Number(o.orgId) === Number(id)) o.orgId = null; }); App.state.tickets.forEach((t) => { if (Number(t.orgId) === Number(id)) t.orgId = null; }); }
    if (entity === 'contacts') { App.state.opportunities.forEach((o) => { if (Number(o.contactId) === Number(id)) o.contactId = null; }); App.state.interactions.forEach((i) => { if (Number(i.contactId) === Number(id)) i.contactId = null; }); App.state.tickets.forEach((t) => { if (Number(t.contactId) === Number(id)) t.contactId = null; }); }
    App.state[entity] = list.filter((x) => Number(x.id) !== Number(id));
    App.logActivity(`Deleted item from ${entity}`, entity); App.saveData(); App.renderCurrentPage();
  },

  openLeadForm(id = null) {
    const existing = id ? App.state.leads.find((l) => Number(l.id) === Number(id)) : null;
    const l = existing || { name: '', company: '', phone: '', email: '', source: 'Walk-in', status: 'New', assignedTo: App.getActiveOwners()[0], estimatedValue: 0, nextFollowUp: App.today(), city: '', notes: '' };
    App.openModal(existing ? 'Edit Lead' : 'New Lead', `<form onsubmit="Actions.saveLead(event, ${existing ? existing.id : 'null'})"><div class="form-grid">
      <div class="form-field"><label>Name *</label><input class="input" name="name" required value="${App.esc(l.name)}" /></div>
      <div class="form-field"><label>Company</label><input class="input" name="company" value="${App.esc(l.company)}" /></div>
      <div class="form-field"><label>Phone</label><input class="input" name="phone" value="${App.esc(l.phone)}" /></div>
      <div class="form-field"><label>Email</label><input class="input" type="email" name="email" value="${App.esc(l.email)}" /></div>
      <div class="form-field"><label>Came From</label><select class="select" name="source">${Views.optionsHtml(App.state.settings.sources, l.source)}</select></div>
      <div class="form-field"><label>Status</label><select class="select" name="status">${Views.optionsHtml(App.state.settings.leadStatuses, l.status)}</select></div>
      <div class="form-field"><label>Owner</label><select class="select" name="assignedTo">${Views.optionsHtml(App.getActiveOwners(), l.assignedTo)}</select></div>
      <div class="form-field"><label>Possible Value (₹)</label><input class="input" type="number" min="0" name="estimatedValue" value="${App.esc(l.estimatedValue)}" /></div>
      <div class="form-field"><label>Next Call Date</label><input class="input" type="date" name="nextFollowUp" value="${App.esc(l.nextFollowUp)}" /></div>
      <div class="form-field"><label>City</label><input class="input" name="city" value="${App.esc(l.city)}" /></div>
      <div class="form-field full"><label>Notes</label><textarea class="textarea" name="notes">${App.esc(l.notes)}</textarea></div>
    </div><div class="form-footer"><button type="button" class="btn secondary" onclick="App.closeModal()">Cancel</button>${App.canWrite() ? `<button type="submit" class="btn primary">Save</button>` : ''}</div></form>`, { kicker: 'Leads' });
  },
  saveLead(e, id) {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target).entries()); d.estimatedValue = Number(d.estimatedValue) || 0;
    if (id) { const idx = App.state.leads.findIndex((x) => Number(x.id) === Number(id)); if (idx >= 0) App.state.leads[idx] = { ...App.state.leads[idx], ...d }; App.logActivity(`Updated lead: ${d.name}`, 'leads'); }
    else { App.state.leads.push({ id: App.nextId(App.state.leads), ...d, convertedOppId: null }); App.markTask('createdLead'); App.logActivity(`Added lead: ${d.name}`, 'leads'); }
    App.saveData(); App.closeModal(); App.renderCurrentPage();
  },
  convertLead(leadId) {
    const l = App.state.leads.find((x) => Number(x.id) === Number(leadId)); if (!l || l.status === 'Converted') return;
    if (!confirm(`Turn "${l.name}" into a Company, Person, and Deal?`)) return;
    const orgName = l.company || `${l.name} Account`;
    let org = App.state.organizations.find((o) => o.name.toLowerCase() === orgName.toLowerCase());
    if (!org) { org = { id: App.nextId(App.state.organizations), priority: 'B', name: orgName, type: 'Prospect', owner: l.assignedTo, website: '', linkedin: '', phone: l.phone, address: '', city: l.city, state: 'Maharashtra', zip: '', notes: l.notes }; App.state.organizations.push(org); }
    const con = { id: App.nextId(App.state.contacts), priority: 'B', fullName: l.name, type: 'Prospect', owner: l.assignedTo, orgId: org.id, position: 'Main Contact', email: l.email, phone: l.phone, linkedin: '', address: '', city: l.city, state: 'Maharashtra', zip: '', notes: l.notes };
    App.state.contacts.push(con);
    const opp = { id: App.nextId(App.state.opportunities), name: `${orgName} — Deal`, orgId: org.id, contactId: con.id, status: 'Open', stage: 'Qualified', value: Number(l.estimatedValue) || 10000, probability: 30, expectedClose: l.nextFollowUp || App.today(), source: l.source, lossReason: '', notes: l.notes };
    App.state.opportunities.push(opp); l.status = 'Converted'; l.convertedOppId = opp.id;
    App.markTask('convertedLead'); App.logActivity(`Turned lead ${l.name} into Deal #${opp.id}`, 'pipeline');
    App.saveData(true); App.toast(`Created Deal #${opp.id}`, 'ok'); App.renderCurrentPage();
  },

  openOrgForm(id = null) {
    const existing = id ? App.getOrg(id) : null;
    const o = existing || { priority: 'B', name: '', type: 'Prospect', owner: App.getActiveOwners()[0], phone: '', city: '', state: 'Maharashtra', notes: '' };
    App.openModal(existing ? 'Edit Company' : 'New Company', `<form onsubmit="Actions.saveOrg(event, ${existing ? existing.id : 'null'})"><div class="form-grid">
      <div class="form-field"><label>Priority</label><select class="select" name="priority">${Views.optionsHtml(App.state.settings.priorities, o.priority)}</select></div>
      <div class="form-field"><label>Type</label><select class="select" name="type">${Views.optionsHtml(App.state.settings.orgTypes, o.type)}</select></div>
      <div class="form-field full"><label>Company Name *</label><input class="input" name="name" required value="${App.esc(o.name)}" /></div>
      <div class="form-field"><label>Owner</label><select class="select" name="owner">${Views.optionsHtml(App.getActiveOwners(), o.owner)}</select></div>
      <div class="form-field"><label>Phone</label><input class="input" name="phone" value="${App.esc(o.phone)}" /></div>
      <div class="form-field"><label>City</label><input class="input" name="city" value="${App.esc(o.city)}" /></div>
      <div class="form-field"><label>State</label><select class="select" name="state">${Views.optionsHtml(App.state.settings.states, o.state)}</select></div>
      <div class="form-field full"><label>Notes</label><textarea class="textarea" name="notes">${App.esc(o.notes)}</textarea></div>
    </div><div class="form-footer"><button type="button" class="btn secondary" onclick="App.closeModal()">Cancel</button>${App.canWrite() ? `<button type="submit" class="btn primary">Save</button>` : ''}</div></form>`, { kicker: 'Companies' });
  },
  saveOrg(e, id) {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target).entries());
    if (id) { const idx = App.state.organizations.findIndex((x) => Number(x.id) === Number(id)); if (idx >= 0) App.state.organizations[idx] = { ...App.state.organizations[idx], ...d }; }
    else { App.state.organizations.push({ id: App.nextId(App.state.organizations), ...d }); App.logActivity(`Added company: ${d.name}`, 'organizations'); }
    App.saveData(); App.closeModal(); App.renderCurrentPage();
  },
  openOrg360(orgId) {
    const o = App.getOrg(orgId); if (!o) return;
    const cons = App.state.contacts.filter((c) => Number(c.orgId) === Number(orgId));
    const opps = App.state.opportunities.filter((d) => Number(d.orgId) === Number(orgId));
    const ints = App.state.interactions.filter((i) => Number(i.orgId) === Number(orgId));
    const tkts = App.state.tickets.filter((t) => Number(t.orgId) === Number(orgId));
    App.openModal(o.name, `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><span class="badge ${App.badgeClass(o.priority)}">${App.esc(o.priority)}</span><span class="badge ${App.badgeClass(o.type)}">${App.esc(o.type)}</span><span class="badge b-gray">${App.esc(o.owner)}</span><span class="badge b-gray">${App.esc([o.city, o.state].filter(Boolean).join(', ') || '—')}</span></div>
      ${o.notes ? `<div class="sub-card">${App.esc(o.notes)}</div>` : ''}
      <div class="grid-2">
        <div class="sub-card"><strong>People (${cons.length})</strong>${cons.map((c) => `<div style="margin-top:5px;font-size:12.5px">${App.esc(c.fullName)} · ${App.esc(c.position || '')}</div>`).join('') || '<div class="cell-sub" style="margin-top:4px">None</div>'}</div>
        <div class="sub-card"><strong>Deals (${opps.length})</strong>${opps.map((d) => `<div style="margin-top:5px;font-size:12.5px">${App.esc(d.name)} · ${App.formatINR(d.value)}</div>`).join('') || '<div class="cell-sub" style="margin-top:4px">None</div>'}</div>
        <div class="sub-card"><strong>Calls &amp; Notes (${ints.length})</strong>${ints.map((i) => `<div style="margin-top:5px;font-size:12.5px">${App.esc(i.date)}: ${App.esc(i.notes)}</div>`).join('') || '<div class="cell-sub" style="margin-top:4px">None</div>'}</div>
        <div class="sub-card"><strong>Tickets (${tkts.length})</strong>${tkts.map((t) => `<div style="margin-top:5px;font-size:12.5px"><strong class="clickable" onclick="Actions.openTicketDetail(${t.id})">TKT-${t.id}</strong> ${App.esc(t.subject)}</div>`).join('') || '<div class="cell-sub" style="margin-top:4px">None</div>'}</div>
      </div>
    `, { kicker: 'Full Company View', wide: true });
  },

  openContactForm(id = null, defaultOrgId = null) {
    const existing = id ? App.getContact(id) : null;
    const c = existing || { priority: 'B', fullName: '', type: 'Prospect', owner: App.getActiveOwners()[0], orgId: defaultOrgId || '', position: '', email: '', phone: '', city: '', notes: '' };
    const orgOpts = App.state.organizations.map((o) => ({ value: o.id, label: o.name }));
    App.openModal(existing ? 'Edit Person' : 'New Person', `<form onsubmit="Actions.saveContact(event, ${existing ? existing.id : 'null'})"><div class="form-grid">
      <div class="form-field"><label>Priority</label><select class="select" name="priority">${Views.optionsHtml(App.state.settings.priorities, c.priority)}</select></div>
      <div class="form-field"><label>Type</label><select class="select" name="type">${Views.optionsHtml(App.state.settings.orgTypes, c.type)}</select></div>
      <div class="form-field full"><label>Full Name *</label><input class="input" name="fullName" required value="${App.esc(c.fullName)}" /></div>
      <div class="form-field"><label>Company</label><select class="select" name="orgId">${Views.optionsHtml(orgOpts, c.orgId, true, '— None —')}</select></div>
      <div class="form-field"><label>Job Role</label><input class="input" name="position" value="${App.esc(c.position)}" /></div>
      <div class="form-field"><label>Email</label><input class="input" type="email" name="email" value="${App.esc(c.email)}" /></div>
      <div class="form-field"><label>Phone</label><input class="input" name="phone" value="${App.esc(c.phone)}" /></div>
      <div class="form-field"><label>Owner</label><select class="select" name="owner">${Views.optionsHtml(App.getActiveOwners(), c.owner)}</select></div>
      <div class="form-field"><label>City</label><input class="input" name="city" value="${App.esc(c.city)}" /></div>
      <div class="form-field full"><label>Notes</label><textarea class="textarea" name="notes">${App.esc(c.notes)}</textarea></div>
    </div><div class="form-footer"><button type="button" class="btn secondary" onclick="App.closeModal()">Cancel</button>${App.canWrite() ? `<button type="submit" class="btn primary">Save</button>` : ''}</div></form>`, { kicker: 'People' });
  },
  saveContact(e, id) {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target).entries()); d.orgId = d.orgId ? Number(d.orgId) : null;
    if (id) { const idx = App.state.contacts.findIndex((x) => Number(x.id) === Number(id)); if (idx >= 0) App.state.contacts[idx] = { ...App.state.contacts[idx], ...d }; }
    else { App.state.contacts.push({ id: App.nextId(App.state.contacts), ...d }); App.logActivity(`Added person: ${d.fullName}`, 'contacts'); }
    App.saveData(); App.closeModal(); App.renderCurrentPage();
  },

  openOppForm(id = null, defaultOrgId = null) {
    const existing = id ? App.getOpp(id) : null;
    const o = existing || { name: '', orgId: defaultOrgId || (App.state.organizations[0]?.id || ''), contactId: '', status: 'Open', stage: 'Lead', value: 20000, probability: 25, expectedClose: App.today(), source: 'Website', lossReason: '', notes: '' };
    const orgOpts = App.state.organizations.map((x) => ({ value: x.id, label: x.name }));
    const conOpts = App.state.contacts.map((x) => ({ value: x.id, label: `${x.fullName} (${App.getOrgName(x.orgId)})` }));
    App.openModal(existing ? 'Edit Deal' : 'New Deal', `<form onsubmit="Actions.saveOpp(event, ${existing ? existing.id : 'null'})"><div class="form-grid">
      <div class="form-field full"><label>Deal Name *</label><input class="input" name="name" required value="${App.esc(o.name)}" /></div>
      <div class="form-field"><label>Company *</label><select class="select" name="orgId" required>${Views.optionsHtml(orgOpts, o.orgId)}</select></div>
      <div class="form-field"><label>Main Person</label><select class="select" name="contactId">${Views.optionsHtml(conOpts, o.contactId, true, '— Optional —')}</select></div>
      <div class="form-field"><label>Status</label><select class="select" name="status" id="opp-status" onchange="Actions.updateOppCalc()">${Views.optionsHtml(App.state.settings.oppStatuses, o.status)}</select></div>
      <div class="form-field"><label>Step</label><select class="select" name="stage">${Views.optionsHtml(App.state.settings.stages, o.stage)}</select></div>
      <div class="form-field"><label>Amount (₹)</label><input class="input" type="number" min="0" name="value" id="opp-val" value="${App.esc(o.value)}" oninput="Actions.updateOppCalc()" /></div>
      <div class="form-field"><label>Chance (%)</label><input class="input" type="number" min="0" max="100" name="probability" id="opp-prob" value="${App.esc(o.probability)}" oninput="Actions.updateOppCalc()" /></div>
      <div class="form-field full"><div class="calc-box"><span>Expected Money (Amount × Chance %)</span><strong id="opp-calc-out">${App.formatINR((Number(o.value || 0) * Number(o.probability || 0)) / 100)}</strong></div></div>
      <div class="form-field"><label>Close Date</label><input class="input" type="date" name="expectedClose" value="${App.esc(o.expectedClose)}" /></div>
      <div class="form-field"><label>Came From</label><select class="select" name="source">${Views.optionsHtml(App.state.settings.sources, o.source, true, '— Choose —')}</select></div>
      <div class="form-field"><label>Why Lost (if lost)</label><select class="select" name="lossReason">${Views.optionsHtml(App.state.settings.lossReasons, o.lossReason, true, '— None —')}</select></div>
      <div class="form-field full"><label>Notes</label><textarea class="textarea" name="notes">${App.esc(o.notes)}</textarea></div>
    </div><div class="form-footer"><button type="button" class="btn secondary" onclick="App.closeModal()">Cancel</button>${App.canWrite() ? `<button type="submit" class="btn primary">Save</button>` : ''}</div></form>`, { kicker: 'Deals' });
  },
  updateOppCalc() {
    const val = Number(document.getElementById('opp-val')?.value || 0); const st = document.getElementById('opp-status')?.value;
    let prob = Number(document.getElementById('opp-prob')?.value || 0);
    if (st === 'Closed') { prob = 100; document.getElementById('opp-prob').value = 100; }
    const out = document.getElementById('opp-calc-out'); if (out) out.textContent = App.formatINR((val * prob) / 100);
  },
  saveOpp(e, id) {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target).entries());
    d.orgId = Number(d.orgId); d.contactId = d.contactId ? Number(d.contactId) : null; d.value = Number(d.value) || 0;
    d.probability = d.status === 'Closed' ? 100 : Math.min(100, Math.max(0, Number(d.probability) || 0));
    if (d.status === 'Closed') d.stage = 'Closed';
    if (id) { const idx = App.state.opportunities.findIndex((x) => Number(x.id) === Number(id)); if (idx >= 0) App.state.opportunities[idx] = { ...App.state.opportunities[idx], ...d }; }
    else { App.state.opportunities.push({ id: App.nextId(App.state.opportunities), ...d }); App.logActivity(`Added deal: ${d.name}`, 'opportunities'); }
    App.saveData(); App.closeModal(); App.renderCurrentPage();
  },
  dropDeal(e, stage) { e.preventDefault(); e.currentTarget.classList.remove('drag-over'); this.setDealStage(Number(e.dataTransfer.getData('text/plain')), stage); },
  moveDealStage(id, delta) { const st = App.state.settings.stages; const o = App.getOpp(id); if (o) this.setDealStage(id, st[Math.max(0, Math.min(st.length - 1, st.indexOf(o.stage) + delta))]); },
  setDealStage(id, stage) {
    const o = App.getOpp(id); if (!o || o.stage === stage) return;
    o.stage = stage; const p = { Lead: 20, Qualified: 40, Demo: 60, Proposal: 80, Closed: 100 };
    if (stage === 'Closed') { o.status = 'Closed'; o.probability = 100; } else { if (o.status === 'Closed') o.status = 'Open'; o.probability = p[stage] ?? o.probability; }
    App.markTask('movedPipeline'); App.logActivity(`Moved "${o.name}" to ${stage}`, 'pipeline'); App.saveData(true); App.renderCurrentPage();
  },

  openInteractionForm(id = null, defaultContactId = null, defaultOrgId = null) {
    const existing = id ? App.state.interactions.find((i) => Number(i.id) === Number(id)) : null;
    const i = existing || { date: App.today(), type: 'Call', owner: App.getActiveOwners()[0], contactId: defaultContactId || '', oppId: '', notes: '' };
    const conOpts = App.state.contacts.map((c) => ({ value: c.id, label: `${c.fullName} (${App.getOrgName(c.orgId)})` }));
    const oppOpts = App.state.opportunities.map((o) => ({ value: o.id, label: o.name }));
    App.openModal(existing ? 'Edit Note' : 'Add Call or Note', `<form onsubmit="Actions.saveInteraction(event, ${existing ? existing.id : 'null'})"><div class="form-grid">
      <div class="form-field"><label>Date</label><input class="input" type="date" name="date" required value="${App.esc(i.date)}" /></div>
      <div class="form-field"><label>How</label><select class="select" name="type">${Views.optionsHtml(App.state.settings.interactionTypes, i.type)}</select></div>
      <div class="form-field"><label>Person *</label><select class="select" name="contactId" required>${Views.optionsHtml(conOpts, i.contactId, true, '— Choose —')}</select></div>
      <div class="form-field"><label>Owner</label><select class="select" name="owner">${Views.optionsHtml(App.getActiveOwners(), i.owner)}</select></div>
      <div class="form-field full"><label>Deal (Optional)</label><select class="select" name="oppId">${Views.optionsHtml(oppOpts, i.oppId, true, '— None —')}</select></div>
      <div class="form-field full"><label>Short Facts *</label><textarea class="textarea" name="notes" required>${App.esc(i.notes)}</textarea></div>
    </div><div class="form-footer"><button type="button" class="btn secondary" onclick="App.closeModal()">Cancel</button>${App.canWrite() ? `<button type="submit" class="btn primary">Save</button>` : ''}</div></form>`, { kicker: 'Calls & Notes' });
  },
  saveInteraction(e, id) {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target).entries());
    d.contactId = Number(d.contactId); d.oppId = d.oppId ? Number(d.oppId) : null; d.orgId = App.getContact(d.contactId)?.orgId || null;
    if (id) { const idx = App.state.interactions.findIndex((x) => Number(x.id) === Number(id)); if (idx >= 0) App.state.interactions[idx] = { ...App.state.interactions[idx], ...d }; }
    else { App.state.interactions.push({ id: App.nextId(App.state.interactions), priority: 'A', ...d }); App.markTask('loggedInteraction'); App.logActivity(`Added ${d.type} note for ${App.getContactName(d.contactId)}`, 'interactions'); }
    App.saveData(); App.closeModal(); App.renderCurrentPage();
  },

  openTicketForm(id = null, defaultOrgId = null, defaultContactId = null) {
    const existing = id ? App.state.tickets.find((t) => Number(t.id) === Number(id)) : null;
    const t = existing || { subject: '', orgId: defaultOrgId || (App.state.organizations[0]?.id || ''), contactId: defaultContactId || '', category: 'Login / Access', subcategory: '', priority: 'Medium', assignedTo: App.getActiveOwners()[0], kbRef: '', verifiedAccount: false, description: '' };
    const orgOpts = App.state.organizations.map((o) => ({ value: o.id, label: o.name }));
    const conOpts = App.state.contacts.map((c) => ({ value: c.id, label: `${c.fullName} (${App.getOrgName(c.orgId)})` }));
    const kbOpts = App.state.knowledgeBase.map((k) => ({ value: `${k.id} ${k.version}`, label: `${k.id} ${k.version} — ${k.title}` }));
    App.openModal(existing ? `Edit TKT-${existing.id}` : 'New Ticket', `<form onsubmit="Actions.saveTicket(event, ${existing ? existing.id : 'null'})"><div class="form-grid">
      <div class="form-field full"><label>Problem Title *</label><input class="input" name="subject" required value="${App.esc(t.subject)}" /></div>
      <div class="form-field"><label>Company</label><select class="select" name="orgId">${Views.optionsHtml(orgOpts, t.orgId, true, '— Optional —')}</select></div>
      <div class="form-field"><label>Person</label><select class="select" name="contactId">${Views.optionsHtml(conOpts, t.contactId, true, '— Optional —')}</select></div>
      <div class="form-field"><label>Issue Type *</label><select class="select" name="category" onchange="Actions.refreshSubcats(this.value)">${Views.optionsHtml(App.state.settings.ticketCategories, t.category)}</select></div>
      <div class="form-field"><label>Sub-type *</label><select class="select" name="subcategory" id="tkt-subcat">${this.subcatOptions(t.category, t.subcategory)}</select></div>
      <div class="form-field"><label>Priority</label><select class="select" name="priority">${Views.optionsHtml(App.state.settings.ticketPriorities, t.priority)}</select></div>
      <div class="form-field"><label>Owner</label><select class="select" name="assignedTo">${Views.optionsHtml(App.getActiveOwners(), t.assignedTo)}</select></div>
      <div class="form-field full"><label>Help Guide Used</label><select class="select" name="kbRef">${Views.optionsHtml(kbOpts, t.kbRef, true, '— None —')}</select></div>
      <div class="form-field full"><label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" name="verifiedAccount" ${t.verifiedAccount ? 'checked' : ''} /> I checked this is the right customer account</label></div>
      <div class="form-field full"><label>What went wrong? *</label><textarea class="textarea" name="description" required placeholder="Do not write passwords, OTPs, or card numbers.">${App.esc(t.description)}</textarea></div>
    </div><div class="form-footer"><button type="button" class="btn secondary" onclick="App.closeModal()">Cancel</button>${App.canWrite() ? `<button type="submit" class="btn primary">Save</button>` : ''}</div></form>`, { kicker: 'Tickets' });
  },
  saveTicket(e, id) {
    e.preventDefault(); const fd = new FormData(e.target); const d = Object.fromEntries(fd.entries());
    d.verifiedAccount = fd.has('verifiedAccount'); d.orgId = d.orgId ? Number(d.orgId) : null; d.contactId = d.contactId ? Number(d.contactId) : null; d.slaHours = App.slaForPriority(d.priority);
    if (id) { const idx = App.state.tickets.findIndex((t) => Number(t.id) === Number(id)); if (idx >= 0) App.state.tickets[idx] = { ...App.state.tickets[idx], ...d }; }
    else { const nid = App.nextId(App.state.tickets, 1001); App.state.tickets.push({ id: nid, ...d, status: 'Open', tier: 'L1', createdDate: App.today(), resolution: '', escalationReason: '', escalation: null, history: [{ date: App.nowStamp(), author: App.currentRole, note: 'Ticket added.' }] }); App.logActivity(`Added ticket TKT-${nid}: ${d.subject}`, 'tickets'); }
    App.saveData(); App.closeModal(); App.renderCurrentPage();
  },
  openTicketDetail(id) {
    const t = App.state.tickets.find((x) => Number(x.id) === Number(id)); if (!t) return;
    const kbOpts = App.state.knowledgeBase.map((k) => ({ value: `${k.id} ${k.version}`, label: `${k.id} ${k.version} — ${k.title}` }));
    const esc = t.escalation;
    App.openModal(`TKT-${t.id} — ${t.subject}`, `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px"><span class="badge ${App.badgeClass(t.status)}">${App.esc(t.status)}</span><span class="badge ${App.badgeClass(t.priority)}">${App.esc(t.priority)}</span><span class="badge b-gray">${App.esc(t.category)}${t.subcategory ? ` / ${App.esc(t.subcategory)}` : ''}</span>${t.verifiedAccount ? '<span class="badge b-green">ID Checked</span>' : '<span class="badge b-amber">Check ID</span>'}</div>
      <div class="sub-card"><strong>${App.esc(App.getOrgName(t.orgId))}</strong> · ${App.esc(App.getContactName(t.contactId))}<p style="margin:6px 0 0">${App.esc(t.description)}</p></div>
      ${esc ? `<div class="sub-card" style="background:var(--amber-soft);border-color:var(--amber-border)"><strong>Hand-off Note (9.4)</strong><div class="grid-2" style="margin:8px 0 0;font-size:12px"><div><strong>Impact:</strong> ${App.esc(esc.impact)}</div><div><strong>Time:</strong> ${App.esc(esc.timeObserved)}</div><div><strong>Error:</strong> ${App.esc(esc.exactError)}</div><div><strong>Device:</strong> ${App.esc(esc.deviceContext)}</div><div><strong>Checks Done:</strong> ${App.esc(esc.stepsTried)}</div><div><strong>Guide:</strong> ${App.esc(esc.kbRef || '—')}</div><div style="grid-column:1/-1"><strong>Next Step Needed:</strong> ${App.esc(esc.requestedAction)}</div></div></div>` : ''}
      <div class="form-grid" style="margin-top:12px">
        <div class="form-field"><label>Status</label><select class="select" id="td-status">${Views.optionsHtml(App.state.settings.ticketStatuses, t.status)}</select></div>
        <div class="form-field"><label>Owner</label><select class="select" id="td-agent">${Views.optionsHtml(App.getActiveOwners(), t.assignedTo)}</select></div>
        <div class="form-field full"><label>Help Guide Used</label><select class="select" id="td-kb">${Views.optionsHtml(kbOpts, t.kbRef, true, '— None —')}</select></div>
        <div class="form-field full"><label>How It Was Fixed</label><textarea class="textarea" id="td-res">${App.esc(t.resolution || '')}</textarea></div>
        <div class="form-field full"><label>Add Short Update Note</label><input class="input" id="td-note" placeholder="What did you check?" /></div>
      </div>
      ${App.canWrite() ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn primary" onclick="Actions.updateTicket(${t.id})">Save Update</button><button class="btn success" onclick="Actions.resolveTicket(${t.id})">Mark Resolved</button><button class="btn secondary" onclick="Actions.openEscalationModal(${t.id})">Escalate</button><button class="btn ghost" onclick="Actions.openTicketForm(${t.id})">Edit</button></div>` : ''}
      <div style="margin-top:16px"><strong style="font-size:12.5px">History</strong><div class="timeline">${(t.history || []).map((h) => `<div class="timeline-item"><div class="timeline-meta">${App.esc(h.date)} · ${App.esc(h.author)}</div><div>${App.esc(h.note)}</div></div>`).join('')}</div></div>
    `, { kicker: `Ticket TKT-${t.id}`, wide: true });
  },
  updateTicket(id) {
    const t = App.state.tickets.find((x) => Number(x.id) === Number(id)); if (!t) return;
    t.status = document.getElementById('td-status').value; t.assignedTo = document.getElementById('td-agent').value;
    t.kbRef = document.getElementById('td-kb').value; t.resolution = document.getElementById('td-res').value.trim();
    const note = document.getElementById('td-note').value.trim(); if (note) { t.history = t.history || []; t.history.push({ date: App.nowStamp(), author: App.currentRole, note }); }
    App.markTask('handledTicket'); App.logActivity(`Updated TKT-${t.id}`, 'tickets'); App.saveData(); this.openTicketDetail(id); App.renderCurrentPage();
  },
  resolveTicket(id) {
    const t = App.state.tickets.find((x) => Number(x.id) === Number(id)); if (!t) return;
    const res = document.getElementById('td-res').value.trim(); const kb = document.getElementById('td-kb').value;
    if (!res) return App.toast('Please write how it was fixed first', 'warn');
    t.resolution = res; t.kbRef = kb; t.status = 'Resolved'; t.history = t.history || []; t.history.push({ date: App.nowStamp(), author: App.currentRole, note: `Fixed: ${res}` });
    App.markTask('handledTicket'); App.logActivity(`Fixed TKT-${t.id}`, 'tickets'); App.saveData(true); App.toast(`TKT-${t.id} marked fixed`, 'ok'); App.closeModal(); App.renderCurrentPage();
  },
  openEscalationModal(id) {
    const t = App.state.tickets.find((x) => Number(x.id) === Number(id)); if (!t) return;
    const kbOpts = App.state.knowledgeBase.map((k) => ({ value: `${k.id} ${k.version}`, label: `${k.id} ${k.version} — ${k.title}` }));
    App.openModal(`Pass TKT-${t.id} to L2 / Security`, `<form onsubmit="Actions.submitEscalation(event, ${t.id})"><div class="form-grid">
      <div class="form-field"><label>Who is affected? *</label><input class="input" name="impact" required /></div>
      <div class="form-field"><label>When did it happen? *</label><input class="input" name="timeObserved" required value="${App.esc(App.nowStamp())}" /></div>
      <div class="form-field"><label>Exact error shown *</label><input class="input" name="exactError" required /></div>
      <div class="form-field"><label>Device / Browser *</label><input class="input" name="deviceContext" required /></div>
      <div class="form-field full"><label>What did you already try? *</label><textarea class="textarea" name="stepsTried" required></textarea></div>
      <div class="form-field"><label>Help Guide Used</label><select class="select" name="kbRef">${Views.optionsHtml(kbOpts, t.kbRef, true, '— Choose —')}</select></div>
      <div class="form-field"><label>Send To</label><select class="select" name="tier">${Views.optionsHtml(['L2', 'Security'], t.category === 'Security Incident' ? 'Security' : 'L2')}</select></div>
      <div class="form-field full"><label>Why is this urgent? *</label><input class="input" name="urgencyRationale" required /></div>
      <div class="form-field full"><label>What do you need them to do? *</label><input class="input" name="requestedAction" required /></div>
      <div class="form-field full"><label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" name="sensitiveDataExcluded" required /> I removed passwords, OTPs, and private numbers.</label></div>
    </div><div class="form-footer"><button type="button" class="btn secondary" onclick="Actions.openTicketDetail(${t.id})">Back</button><button type="submit" class="btn primary">Send Hand-off</button></div></form>`, { kicker: 'Hand-off Form (9.4)', wide: true });
  },
  submitEscalation(e, id) {
    e.preventDefault(); const t = App.state.tickets.find((x) => Number(x.id) === Number(id)); if (!t) return;
    const d = Object.fromEntries(new FormData(e.target).entries());
    if (String(d.stepsTried || '').trim().length < 12) return App.toast('Please list the checks you already tried', 'warn');
    t.tier = d.tier; t.status = d.tier === 'Security' ? 'Escalated to Security' : 'Escalated to L2'; t.assignedTo = App.getActiveOwners()[0];
    t.kbRef = d.kbRef || t.kbRef; t.escalation = { caseId: `TKT-${t.id}`, ...d, sensitiveDataExcluded: true }; t.escalationReason = d.requestedAction;
    t.history = t.history || []; t.history.push({ date: App.nowStamp(), author: App.currentRole, note: `Passed to ${d.tier} with full hand-off note.` });
    App.markTask('wroteEscalation'); App.markTask('handledTicket'); App.logActivity(`Passed TKT-${t.id} to ${d.tier}`, 'helpdesk');
    App.saveData(true); App.toast(`Passed TKT-${t.id} to ${d.tier}`, 'ok'); App.closeModal(); App.renderCurrentPage();
  },

  openKBDetail(id) {
    const k = App.state.knowledgeBase.find((x) => x.id === id); if (!k) return;
    App.markTask('checkedKB');
    App.openModal(`${k.id} (${k.version}) — ${k.title}`, `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><span class="badge ${App.badgeClass(k.status)}">${App.esc(k.status)}</span><span class="badge b-gray">${App.esc(k.category)}</span><span class="badge b-gray">${App.esc(k.owner)}</span></div>
      <div class="sub-card"><strong>Who uses this:</strong> ${App.esc(k.applicability)}</div>
      ${k.flaggedNote ? `<div class="sub-card" style="background:var(--amber-soft);border-color:var(--amber-border)"><strong>Flagged Note:</strong> ${App.esc(k.flaggedNote)}</div>` : ''}
      <pre style="white-space:pre-wrap;font-family:inherit;background:var(--surface-subtle);color:var(--ink);border:1px solid var(--border);border-radius:8px;padding:14px;font-size:13px;line-height:1.6">${App.esc(k.steps)}</pre>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn secondary" onclick="Actions.flagKB('${App.esc(k.id)}')">Flag Outdated</button>${App.canManageKB() ? `<button class="btn primary" onclick="Actions.openKBForm('${App.esc(k.id)}')">Edit</button>` : ''}${App.canManageKB() && k.status !== 'Approved' ? `<button class="btn success" onclick="Actions.approveKB('${App.esc(k.id)}')">Approve</button>` : ''}</div>
    `, { kicker: 'Help Guide', wide: true });
  },
  flagKB(id) { const k = App.state.knowledgeBase.find((x) => x.id === id); if (!k) return; const r = prompt(`What looks outdated in ${k.id}?`); if (!r) return; k.status = 'Outdated'; k.flaggedNote = r; App.saveData(true); App.toast('Flagged for review', 'ok'); App.closeModal(); App.renderCurrentPage(); },
  approveKB(id) { const k = App.state.knowledgeBase.find((x) => x.id === id); if (!k) return; k.status = 'Approved'; k.flaggedNote = ''; k.effectiveDate = App.today(); App.saveData(true); App.closeModal(); App.renderCurrentPage(); },
  openKBForm(id = null) {
    const existing = id ? App.state.knowledgeBase.find((x) => x.id === id) : null;
    const k = existing || { title: '', category: 'Login / Access', version: 'v1.0', applicability: 'L1 Support', status: 'Under Review', steps: '' };
    App.openModal(existing ? `Edit ${existing.id}` : 'New Guide', `<form onsubmit="Actions.saveKB(event, ${existing ? `'${App.esc(existing.id)}'` : 'null'})"><div class="form-grid">
      <div class="form-field full"><label>Title *</label><input class="input" name="title" required value="${App.esc(k.title)}" /></div>
      <div class="form-field"><label>Type</label><select class="select" name="category">${Views.optionsHtml(App.state.settings.ticketCategories, k.category)}</select></div>
      <div class="form-field"><label>Version *</label><input class="input" name="version" required value="${App.esc(k.version)}" /></div>
      <div class="form-field"><label>Who uses it</label><input class="input" name="applicability" value="${App.esc(k.applicability)}" /></div>
      <div class="form-field"><label>Status</label><select class="select" name="status">${Views.optionsHtml(['Approved', 'Under Review', 'Outdated'], k.status)}</select></div>
      <div class="form-field full"><label>Steps *</label><textarea class="textarea" name="steps" style="min-height:130px" required>${App.esc(k.steps)}</textarea></div>
    </div><div class="form-footer"><button type="button" class="btn secondary" onclick="App.closeModal()">Cancel</button><button type="submit" class="btn primary">Save</button></div></form>`, { kicker: 'Help Guides' });
  },
  saveKB(e, id) { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target).entries()); if (id) { const idx = App.state.knowledgeBase.findIndex((x) => x.id === id); if (idx >= 0) App.state.knowledgeBase[idx] = { ...App.state.knowledgeBase[idx], ...d, effectiveDate: App.today() }; } else { App.state.knowledgeBase.push({ id: `KB-${101 + App.state.knowledgeBase.length}`, ...d, owner: App.getActiveOwners()[0], effectiveDate: App.today(), flaggedNote: '' }); } App.saveData(); App.closeModal(); App.renderCurrentPage(); },

  selectQuiz(qi, oi) { App.state.practice.quizAnswers[qi] = oi; App.state.practice.quizScore = null; App.saveData(true); App.renderCurrentPage(); },
  gradeQuiz() { const a = App.state.practice.quizAnswers || {}; let s = 0; Views.quizBank.forEach((q, i) => { if (a[i] === q.a) s++; }); App.state.practice.quizScore = s; App.saveData(true); App.toast(`Score: ${s} / ${Views.quizBank.length}`, s >= 7 ? 'ok' : 'warn'); App.renderCurrentPage(); },
  resetQuiz() { App.state.practice.quizAnswers = {}; App.state.practice.quizScore = null; App.saveData(true); App.renderCurrentPage(); },
  openUserForm() { App.openModal('Add Member', `<form onsubmit="Actions.saveUser(event)"><div class="form-grid"><div class="form-field"><label>Name *</label><input class="input" name="name" required /></div><div class="form-field"><label>Role</label><select class="select" name="role">${Views.optionsHtml(['Admin', 'L1 Agent', 'L2 Specialist', 'Sales', 'Viewer'], 'L1 Agent')}</select></div><div class="form-field full"><label>Email *</label><input class="input" type="email" name="email" required /></div></div><div class="form-footer"><button type="button" class="btn secondary" onclick="App.closeModal()">Cancel</button><button type="submit" class="btn primary">Save</button></div></form>`, { kicker: 'Team' }); },
  saveUser(e) { e.preventDefault(); App.state.users.push({ id: App.nextId(App.state.users), ...Object.fromEntries(new FormData(e.target).entries()), active: true }); App.saveData(); App.closeModal(); App.renderCurrentPage(); },
  toggleUser(id) { const u = App.state.users.find((x) => Number(x.id) === Number(id)); if (u) { u.active = u.active === false; App.saveData(); App.renderCurrentPage(); } },
  addSettingItem(key) { const v = document.getElementById(`add-set-${key}`)?.value.trim(); if (v && !App.state.settings[key].includes(v)) { App.state.settings[key].push(v); App.saveData(); App.renderCurrentPage(); } },
  removeSettingItem(key, idx) { if (App.state.settings[key].length <= 1) return App.toast('Keep at least 1 option', 'warn'); App.state.settings[key].splice(idx, 1); App.saveData(); App.renderCurrentPage(); },
};

window.Views = Views;
window.Actions = Actions;
