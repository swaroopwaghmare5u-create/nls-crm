/* NLS CRM — Smooth Hover Help Popup Engine (shows what every button & section does) */
const HelpTips = {
  timer: null,
  activeEl: null,

  // Fallback dictionary by button/label text or data-page so EVERY feature has simple help
  byPage: {
    dashboard: ['Home Summary', 'Shows a full picture of your whole CRM on one page.', 'Check what is due today, how much money is expected, and open issues.'],
    deadlines: ['Tasks & Deadlines', 'Shows all work deadlines, follow-up dates, and reminders in one list.', 'Never miss a customer call, demo, or ticket due time.'],
    leads: ['New Inquiries (Leads)', 'Stores people who just showed interest in your product or service.', 'Track who to call back and turn ready people into deals.'],
    organizations: ['Companies', 'Keeps company, school, shop, or office details in one place.', 'Link all people, deals, and support issues under one company name.'],
    contacts: ['People (Contacts)', 'Saves real people with their job role, phone number, and email.', 'Know exactly who to call or email at any company.'],
    opportunities: ['Deals', 'Tracks possible sales with money amount and chance of winning (%).', 'Estimate how much business you may close soon.'],
    interactions: ['Calls & Notes', 'Saves a dated note of every call, email, message, or meeting.', 'Anyone on the team can read what happened last time.'],
    pipeline: ['Deal Board', 'Visual board showing deals moving from start to finish.', 'Drag deals left or right as customers get closer to buying.'],
    tickets: ['Support Issues (Tickets)', 'Logs customer problems with a tracking number like TKT-1001.', 'Track who is fixing the issue and write how it was solved.'],
    helpdesk: ['L1 Helpdesk', 'Step-by-step guide to check and fix basic customer problems first.', 'Use the 3 checklists and hand over hard issues cleanly to L2.'],
    kb: ['Help Guides (SOP)', 'Stores approved step-by-step instructions with version numbers.', 'Follow verified steps instead of guessing when helping customers.'],
    status: ['System Status', 'Shows if main systems are working, slow, or down.', 'Check this first before blaming one customer’s computer.'],
    quizzes: ['Practice Quizzes', '60+ questions split into short 10-question sets by difficulty (Easy, Medium, Hard).', 'Pick a difficulty, test yourself, and read quick explanations.'],
    results: ['Student Results (Admin)', 'Shows every student’s quiz scores, attempts count, and timestamps.', 'Download full results as Excel (.csv) or PDF report anytime.'],
    learn: ['Practice & Guide', 'Has Module 9 class tasks, checklists, case study, and review questions.', 'Use it to practice skills step by step.'],
    settings: ['Settings', 'Manage team members, Excel CSV files, backups, and dropdown lists.', 'Download a backup copy or change options used across forms.'],
  },

  byText: {
    'new ticket': ['New Issue Ticket', 'Opens a form to record a customer problem and give it a ticket number.', 'Use it whenever a customer calls or emails with an issue.'],
    'new lead': ['Add New Inquiry', 'Opens a form to save a new person who asked about your product.', 'Use it right after a walk-in, phone call, or website inquiry.'],
    'new task': ['Add Work Deadline', 'Creates a task with a due date, due time, and automatic reminder.', 'Use it for follow-ups, sending quotes, or finishing reports on time.'],
    'new company': ['Add Company', 'Creates a new company, school, or shop record.', 'Use it when starting work with a new business account.'],
    'new person': ['Add Person', 'Adds an individual person and links them to their company.', 'Use it to save owners, managers, or staff phone numbers.'],
    'new deal': ['Add Deal', 'Records a possible sale with value (₹) and chance (%).', 'Use it when a customer shows real interest in buying.'],
    'add note': ['Log Call or Note', 'Saves a short note about a phone call, email, or meeting.', 'Use it so nobody forgets what the customer asked for.'],
    'print summary': ['Print Summary', 'Opens a clean printable summary report of your CRM.', 'Print it directly or download a report file to save as PDF.'],
    'print now': ['Print Report', 'Sends this clean summary directly to your printer or Save as PDF.', 'Use it to print or save a neat PDF report.'],
    'download excel (.csv)': ['Download Excel File', 'Exports all student quiz attempts, scores, and counts to Excel (.csv).', 'Open directly in Microsoft Excel or Google Sheets.'],
    'download pdf / print': ['Download PDF / Print', 'Opens a clean printable report of all student quiz results.', 'Click Print / Save PDF to save it as a PDF file.'],
    'print / save pdf': ['Print / Save PDF', 'Opens your browser print window so you can save this report as a PDF.', 'Choose "Save as PDF" as the destination printer.'],
    'sync from drive': ['Sync from Google Drive', 'Pulls the latest student quiz results from your Google Sheet in Drive.', 'Use anytime to see new attempts submitted from other devices.'],
    'connect drive': ['Connect Google Drive', 'Opens Settings to link your Google Drive Sheet as the shared database.', 'Connect once so student scores sync from every phone and PC.'],
    'save & connect': ['Save & Connect', 'Saves your Google Apps Script Web App URL and tests the connection.', 'Run this after pasting your deployed /exec URL.'],
    'sync now': ['Sync Now', 'Uploads any pending local attempts and pulls all results from Google Drive.', 'Use anytime to force a fresh sync.'],
    'copy script': ['Copy Apps Script', 'Copies the ready-to-paste Google Drive backend code (Code.gs).', 'Paste it at script.google.com and deploy as a Web App.'],
    'download report (.html)': ['Download Report', 'Saves a standalone clean HTML report file to your computer.', 'Open it anytime in any browser or Word to print or share.'],
    'export csv': ['Download Excel File', 'Exports this table as a CSV file you can open in Microsoft Excel.', 'Use it to share lists, make charts, or keep offline copies.'],
    'convert': ['Turn Into Deal', 'Automatically creates a Company, Person, and Deal from this inquiry.', 'Use it when a lead says they are ready to discuss buying.'],
    'edit': ['Edit Details', 'Opens this record so you can update any information.', 'Use it to fix phone numbers, dates, status, or notes.'],
    'delete': ['Delete Record', 'Removes this item permanently (Admin only).', 'Use it carefully for duplicate or wrong test entries.'],
    'view': ['View Everything', 'Opens a single window showing people, deals, notes, and tickets for this company.', 'Use it before calling a customer to read the full history first.'],
    'open': ['Open Record', 'Opens full details, history timeline, and action buttons.', 'Use it to update progress, reply, or close a ticket.'],
    'handle': ['Handle Ticket', 'Opens the ticket so you can fix it or pass it to L2.', 'Use it for L1 queue follow-up and documenting your solution.'],
    'save update': ['Save Changes', 'Saves status, owner, guide reference, and notes immediately.', 'Use it after checking an issue while it is still open.'],
    'mark resolved': ['Mark Fixed', 'Marks the ticket as solved once you write how it was fixed.', 'Use it after confirming the customer’s issue is gone.'],
    'mark done': ['Mark Completed', 'Marks this deadline/task finished and stops its reminders.', 'Use it as soon as you finish the work.'],
    'snooze': ['Remind Later', 'Pushes this reminder to tomorrow so it stops alerting right now.', 'Use it if the customer asked you to call back later.'],
    'escalate': ['Pass to L2 / Security', 'Opens a hand-off form with all required error details and checks done.', 'Use it when L1 cannot fix the issue or it involves security.'],
    'flag outdated': ['Report Outdated Guide', 'Marks a help guide as old so the owner can review and update it.', 'Use it if written steps no longer match the current system.'],
    'check answers': ['Check Quiz Score', 'Grades your selected answers and shows short explanations.', 'Use it to learn why each answer is right.'],
    'random 10-question mix': ['New Random Quiz', 'Builds a fresh 10-question set matching your chosen difficulty.', 'Great for fast revision before an exam.'],
    'generate new quiz': ['Create Fresh Quiz Set', 'Makes a brand-new 10-question set for your chosen difficulty and topic.', 'Practice unlimited new questions anytime.'],
    'reset': ['Clear Filters', 'Clears search text and dropdown filters to show all rows again.', 'Use it when you want to see the complete list.'],
    'save': ['Save Record', 'Stores your changes immediately.', 'Always click Save before closing a form.'],
    'cancel': ['Cancel & Close', 'Closes this window without saving any changes.', 'Use it if you opened a form by mistake.'],
    'search records…': ['Search Everything', 'Quickly search any lead, company, person, deal, ticket, or guide.', 'Shortcut: press Ctrl+K from anywhere in the website.'],
    'review leads': ['Check Due Leads', 'Jumps to Leads so you can follow up with people due today.', 'Use it first thing each morning so no customer waits.'],
    'open tickets': ['Check Urgent Tickets', 'Jumps to Support Tickets to handle High or Urgent issues.', 'Use it to stay on top of priority customer problems.'],
    'enable alerts': ['Turn On Popup Alerts', 'Lets your browser notify you when a deadline is ending soon.', 'Allow notifications once to get desktop deadline reminders.'],
    'deal board': ['Open Deal Board', 'Shows all deals as cards across stages from Lead to Won.', 'Use it to move deals forward as progress happens.'],
    'new guide': ['Add Help Guide', 'Creates a new step-by-step SOP article for the team.', 'Use it when a new repeatable fix is approved.'],
    'download backup (.json)': ['Save Full Backup', 'Downloads all CRM data into one safe backup file.', 'Save it to Google Drive or a pen drive every week.'],
    'restore backup': ['Load Backup File', 'Uploads a saved JSON backup file to restore your records.', 'Use it to move data to another computer or recover changes.'],
    'add member': ['Add Team Member', 'Adds a new user name and role for assignments.', 'Use it when a new student or staff member joins.'],
  },

  init() {
    document.addEventListener('mouseover', (e) => {
      if (!App.state?.settings?.simpleHints) return;
      const target = e.target.closest('[data-tip], [data-page], button, a, .metric-card, .deal-card, .sub-card, .role-select');
      if (!target || target.id === 'hover-tip') return;
      if (target === this.activeEl) return;
      this.clear();
      this.activeEl = target;
      this.timer = setTimeout(() => this.showFor(target), 190);
    }, true);

    document.addEventListener('mouseout', (e) => {
      const target = e.target.closest('[data-tip], [data-page], button, a, .metric-card, .deal-card, .sub-card, .role-select');
      if (target && target === this.activeEl && !target.contains(e.relatedTarget)) {
        this.clear();
      }
    }, true);

    document.addEventListener('mousedown', () => this.clear(), true);
    window.addEventListener('scroll', () => this.clear(), true);
  },

  resolve(el) {
    // 1. Explicit data-tip="Title|Does|UseFor"
    const raw = el.getAttribute('data-tip');
    if (raw) {
      const parts = raw.split('|');
      return { title: parts[0], does: parts[1] || '', use: parts[2] || '' };
    }
    // 2. Sidebar nav page
    const page = el.getAttribute('data-page');
    if (page && this.byPage[page]) {
      const [title, does, use] = this.byPage[page];
      return { title, does, use };
    }
    // 3. Role switcher
    if (el.id === 'role-switcher') {
      return { title: 'Your Role', does: 'Switches permissions between Admin, Agent, Sales, or View Only.', use: 'Try View Only to see how read-only access protects data.' };
    }
    // 4. Metric card
    if (el.classList.contains('metric-card')) {
      const lbl = el.querySelector('.metric-label')?.textContent?.trim() || 'Summary Card';
      const foot = el.querySelector('.metric-foot')?.textContent?.trim() || '';
      return { title: lbl, does: `Live total for ${lbl.toLowerCase()}. ${foot ? foot + '.' : ''}`, use: 'Click this card to open the full list of records.' };
    }
    // 5. Button text lookup
    if (el.tagName === 'BUTTON') {
      const clean = (el.textContent || '').replace(/[×≡←→+]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (clean === 'guides: on' || clean === 'guides: off') {
        return { title: 'Hover Guides Switch', does: 'Turns these small help popups and page notes ON or OFF.', use: 'Keep ON while learning; turn OFF anytime you want.' };
      }
      if (this.byText[clean]) {
        const [title, does, use] = this.byText[clean];
        return { title, does, use };
      }
      if (el.getAttribute('title')) {
        return { title: el.textContent.trim().slice(0, 28) || 'Option', does: el.getAttribute('title'), use: '' };
      }
    }
    return null;
  },

  showFor(el) {
    if (!document.body.contains(el)) return;
    const info = this.resolve(el);
    if (!info) return;
    const pop = document.getElementById('hover-tip');
    if (!pop) return;

    pop.innerHTML = `
      <div class="ht-title">${App.esc(info.title)}</div>
      <div class="ht-body">${App.esc(info.does)}</div>
      ${info.use ? `<div class="ht-use"><strong>Use it for:</strong> ${App.esc(info.use)}</div>` : ''}
    `;
    pop.classList.remove('hidden');

    const r = el.getBoundingClientRect();
    const pw = pop.offsetWidth || 250;
    const ph = pop.offsetHeight || 88;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = r.left + r.width / 2 - pw / 2;
    let top = r.bottom + 8;

    if (r.left < 220 && el.classList.contains('nav-item')) {
      left = r.right + 10;
      top = r.top;
    }
    if (left + pw > vw - 12) left = vw - pw - 12;
    if (left < 12) left = 12;
    if (top + ph > vh - 12) top = Math.max(12, r.top - ph - 8);

    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  },

  clear() {
    clearTimeout(this.timer);
    this.activeEl = null;
    document.getElementById('hover-tip')?.classList.add('hidden');
  },
};

window.addEventListener('DOMContentLoaded', () => HelpTips.init());
