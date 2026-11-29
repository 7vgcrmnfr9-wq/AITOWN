const $ = selector => document.querySelector(selector);
const content = $('#content');
const editor = $('#editor');
const form = $('#editor-form');
const aud = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' });
const dateFmt = new Intl.DateTimeFormat('en-AU', { day: '2-digit', month: '2-digit', year: 'numeric' });
let state = { customers: [], jobs: [], quotes: [], payments: [], classes: [], homework: [], events: [] };
let activePage = 'town';
let editRecord = null;
let sandboxMode = false;
let sandboxDb = null;
let sandboxDay = 0;
let cityZoom=1;
let materialProposal=[];
let prospects=[];
let prospectQuery='';
let prospectState='All states';
let selectedVillager = null;
const villagers = [
  {name:'Blake',role:'Quote & Sales Closer',village:'Pressure Wash Village',emoji:'🧑🏽‍💼',color:'#ff9f5a',prompt:'Draft a clear, friendly Australian pressure-washing quote or follow-up.'},
  {name:'Maya',role:'Job & Route Dispatcher',village:'Pressure Wash Village',emoji:'👩🏻‍🔧',color:'#55d6c2',prompt:'Schedule jobs and prepare practical pre-wash checklists.'},
  {name:'Sam',role:'Accounts & Payment Collector',village:'Pressure Wash Village',emoji:'🧑🏾‍💻',color:'#f3cb6c',prompt:'Write polite payment reminders, receipts, and review requests.'},
  {name:'Professor Nova',role:'Homework Tutor',village:'Campus Village',emoji:'🧑🏼‍🏫',color:'#a79aff',prompt:'Explain homework step by step, then give a practice question.'},
  {name:'Coach Atlas',role:'Exam & Study Planner',village:'Campus Village',emoji:'🧑🏽‍🎓',color:'#7db9ff',prompt:'Create a realistic study plan and quiz from the student notes.'},
  {name:'Mayor Cleo',role:'Master Schedule & Business Analyst',village:'Town Square Village',emoji:'👩🏾‍💼',color:'#ff82b5',prompt:'Summarize AUD revenue, recent activity, and school/job schedule clashes.'}
];
let persona = JSON.parse(localStorage.getItem('aitown-persona') || 'null') || { name: 'You', emoji: '🧑‍🚀', role: 'Town collaborator' };
let addMeToAgents = localStorage.getItem('aitown-add-me-to-agents') !== 'false';

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const fmtDate = value => value ? formatAU(value) : 'Not scheduled';
const customerName = id => state.customers.find(c => c.id === id)?.name || 'Unknown customer';
const paidFor = jobId => state.payments.filter(p => p.jobId === jobId).reduce((sum, p) => sum + Number(p.amount), 0);
const balanceFor = job => Math.max(0, Number(job.price) - paidFor(job.id));
const titleCase = value => String(value || '').replaceAll('_', ' ');

async function request(url, options = {}) {
  if (sandboxMode && !url.startsWith('/api/materials/')) return sandboxRequest(url, options);
  let response;
  try { response = await fetch(url, { ...options, headers: { 'content-type': 'application/json', ...options.headers } }); }
  catch { return localRequest(url, options); }
  if (!(response.headers.get('content-type') || '').includes('application/json')) return localRequest(url, options);
  const payload = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error || `Request failed (${response.status}).`);
  return payload;
}
async function refresh() {
  try { state = { ...blankDb(), ...await request('/api') }; }
  catch (error) {
    if (sandboxMode) throw error;
    state = localRead();
  }
  if(!prospects.length){try{const response=await fetch('./prospects.tsv');if(response.ok){const rows=(await response.text()).trim().split(/\r?\n/);prospects=rows.map((line,i)=>{const [rawState,area,name,phone,website,focus,source='']=line.split('|');const state=rawState.replace(/^\uFEFF/,'');const tags=[...new Set((focus||'').split(';').map(x=>x.trim()).filter(Boolean))];const services=['Pressure cleaning',...tags.filter(x=>!/^pressure cleaning$/i.test(x))].join(' · ');return {id:`AU-${String(i+1).padStart(3,'0')}`,state,area,name,phone,website,focus:tags.join(', '),services,tags,source:source||({QLD:'https://neatjob.com.au/cleaners-in-queensland/pressure-cleaning',NSW:'https://neatjob.com.au/cleaners-in-new-south-wales/pressure-cleaning',VIC:'https://neatjob.com.au/cleaners-in-victoria/pressure-cleaning',WA:'https://neatjob.com.au/cleaners-in-western-australia/pressure-cleaning'}[state]||'https://www.neatjob.com.au/cleaners/pressure-cleaning')};});}}catch{}}
  render();
}
function pageHeading(title, subtitle, action, label = '+ New') {
  return `<div class="page-heading"><div><div class="eyebrow">AITOWN TOWNSVILLE COMMAND</div><h1>${title}</h1><p>${subtitle}</p></div>${action ? `<button class="button primary" data-action="new" data-type="${action}">${label}</button>` : ''}</div>`;
}
function metric(label, value, note, icon) {
  return `<div class="metric"><span class="metric-icon">${icon}</span><div class="metric-label">${label}</div><div class="metric-value">${value}</div><div class="metric-note">${note}</div></div>`;
}
function empty(message, icon = '＋') {
  return `<div class="empty"><div><div class="empty-mark">${icon}</div>${message}</div></div>`;
}
function pill(status) { return `<span class="pill ${esc(status)}">${esc(titleCase(status))}</span>`; }
function table(headers, rows, blank) {
  return `<div class="table-wrap"><table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td class="table-empty" colspan="${headers.length}">${blank}</td></tr>`}</tbody></table></div>`;
}
function renderDashboard() {
  const today = new Date();
  const weekStart = new Date(today); weekStart.setDate(today.getDate() - ((today.getDay() + 6) % 7)); weekStart.setHours(0, 0, 0, 0);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const revenue = state.payments.reduce((s, p) => s + Number(p.amount), 0);
  const weekly = state.payments.filter(p => new Date(`${p.date}T00:00:00`) >= weekStart).reduce((s, p) => s + Number(p.amount), 0);
  const monthly = state.payments.filter(p => new Date(`${p.date}T00:00:00`) >= monthStart).reduce((s, p) => s + Number(p.amount), 0);
  const outstanding = state.jobs.reduce((s, j) => s + balanceFor(j), 0);
  const upcoming = state.jobs.filter(j => j.status === 'scheduled').sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999')).slice(0, 5);
  const recent = [...state.quotes.map(q => ({ kind: 'Quote', title: q.title, name: customerName(q.customerId), value: q.total, date: q.createdAt })), ...state.jobs.map(j => ({ kind: 'Job', title: j.title, name: customerName(j.customerId), value: j.price, date: j.createdAt }))].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  return `${pageHeading('Good day.', 'A clear view of your pressure washing business.', 'job', '+ Schedule a job')}
    <div class="metrics">${metric('Revenue recorded', aud.format(revenue), 'All recorded payments', '↗')}${metric('This month', aud.format(monthly), 'Payments received this month', '◷')}${metric('Outstanding', aud.format(outstanding), 'Across all jobs', '◌')}${metric('Scheduled jobs', state.jobs.filter(j => j.status === 'scheduled').length, 'Upcoming work', '▦')}</div>
    <div class="dashboard-grid"><div class="panel"><div class="panel-heading"><h3>Upcoming jobs</h3><button class="link-button" data-page="jobs">View all</button></div>${upcoming.length ? `<div class="activity-list">${upcoming.map(j => `<div class="activity-row"><div class="activity-icon">▦</div><div><b>${esc(j.title)}</b><small>${esc(customerName(j.customerId))} · ${fmtDate(j.date)}${j.time ? ` · ${esc(j.time)}` : ''}</small></div><div class="right">${aud.format(j.price)}</div></div>`).join('')}</div>` : empty('No jobs scheduled yet.')}</div>
    <div class="panel"><div class="panel-heading"><h3>Business snapshot</h3><small>Actual recorded data</small></div><div class="activity-list"><div class="activity-row"><div class="activity-icon">＄</div><div><b>Revenue this week</b><small>Payments received since Monday</small></div><div class="right">${aud.format(weekly)}</div></div><div class="activity-row"><div class="activity-icon">♙</div><div><b>Customers</b><small>In your customer list</small></div><div class="right">${state.customers.length}</div></div><div class="activity-row"><div class="activity-icon">▤</div><div><b>Quotes awaiting response</b><small>Draft or sent</small></div><div class="right">${state.quotes.filter(q => ['draft', 'sent'].includes(q.status)).length}</div></div><div class="activity-row"><div class="activity-icon">✓</div><div><b>Completed jobs</b><small>Marked complete</small></div><div class="right">${state.jobs.filter(j => j.status === 'completed').length}</div></div></div></div></div>
    <div class="panel" style="margin-top:15px"><div class="panel-heading"><h3>Recent activity</h3><small>${recent.length} records</small></div>${recent.length ? `<div class="activity-list">${recent.map(i => `<div class="activity-row"><div class="activity-icon">${i.kind === 'Quote' ? '▤' : '▦'}</div><div><b>${esc(i.title)}</b><small>${i.kind} · ${esc(i.name)}</small></div><div class="right">${aud.format(i.value || 0)}</div></div>`).join('')}</div>` : empty('Your activity will appear here as you add customers and work.')}</div>`;
}
function renderCustomers() {
  const rows = state.customers.map(c => `<tr><td><b>${esc(c.name)}</b><small>${esc(c.email || 'No email')}</small></td><td>${esc(c.phone || '—')}</td><td>${esc(c.address || '—')}</td><td>${state.jobs.filter(j => j.customerId === c.id).length}</td><td><div class="actions"><button class="link-button" data-action="edit" data-type="customers" data-id="${c.id}">Edit</button><button class="link-button" data-action="delete" data-type="customers" data-id="${c.id}">Delete</button></div></td></tr>`).join('');
  return `${pageHeading('Customers', 'Keep customer details and service history in one place.', 'customers')}<div class="toolbar"><input class="search" placeholder="Search customers…" data-search="customers"></div>${table(['Customer', 'Phone', 'Address', 'Jobs', ''], rows, 'No customers yet. Add your first customer to get started.')}`;
}
function renderJobs() {
  const rows = [...state.jobs].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999')).map(j => `<tr><td><b>${esc(j.title)}</b><small>${esc(j.address || 'Address not set')}</small></td><td>${esc(customerName(j.customerId))}</td><td>${fmtDate(j.date)}${j.time ? `<small>${esc(j.time)}</small>` : ''}</td><td>${pill(j.status)}</td><td>${aud.format(j.price)}</td><td><div class="actions"><button class="link-button" data-action="edit" data-type="jobs" data-id="${j.id}">Edit</button><button class="link-button" data-action="delete" data-type="jobs" data-id="${j.id}">Delete</button></div></td></tr>`).join('');
  return `${pageHeading('Jobs & schedule', 'Schedule work, track job status, and keep the details close.', 'jobs')}<div class="toolbar"><span class="date-label">${dateFmt.format(new Date())}</span></div>${table(['Job', 'Customer', 'Scheduled', 'Status', 'Price', ''], rows, 'No jobs yet. Create a job or convert an accepted quote.')}`;
}
function renderQuotes() {
  const rows = [...state.quotes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(q => `<tr><td><b>${esc(q.title)}</b><small>GST ${aud.format(q.gst)} · Expires ${fmtDate(q.expiryDate)}</small></td><td>${esc(customerName(q.customerId))}</td><td>${pill(q.status)}</td><td>${aud.format(q.total)}</td><td><div class="actions">${q.status === 'draft' ? `<button class="link-button" data-action="status" data-id="${q.id}" data-status="sent">Mark sent</button>` : ''}${['draft','sent'].includes(q.status) ? `<button class="link-button" data-action="status" data-id="${q.id}" data-status="accepted">Accept</button><button class="link-button" data-action="status" data-id="${q.id}" data-status="rejected">Reject</button>` : ''}${q.status === 'accepted' && !q.convertedJobId ? `<button class="link-button" data-action="convert" data-id="${q.id}">Create job</button>` : ''}${q.convertedJobId ? `<span class="pill completed">Job created</span>` : `<button class="link-button" data-action="edit" data-type="quotes" data-id="${q.id}">Edit</button>`}</div></td></tr>`).join('');
  return `${pageHeading('Quotes', 'Prepare, track, and convert customer quotes into jobs.', 'quotes')}<div class="toolbar"><span class="date-label">${state.quotes.length} quotes · GST shown separately</span></div>${table(['Quote', 'Customer', 'Status', 'Total inc. GST', ''], rows, 'No quotes yet. Create a quote for an existing customer.')}`;
}
function renderPayments() {
  const rows = [...state.payments].sort((a, b) => b.date.localeCompare(a.date)).map(p => { const job = state.jobs.find(j => j.id === p.jobId); return `<tr><td><b>${esc(job?.title || 'Job')}</b><small>${esc(customerName(job?.customerId))}</small></td><td>${fmtDate(p.date)}</td><td>${esc(p.method)}</td><td>${aud.format(p.amount)}</td><td>${esc(p.notes || '—')}</td></tr>`; }).join('');
  const outstanding = state.jobs.filter(j => balanceFor(j) > 0);
  return `${pageHeading('Payments', 'Record deposits and payments against scheduled jobs.', outstanding.length ? 'payments' : null, '+ Record payment')}<div class="metrics">${metric('Payments recorded', aud.format(state.payments.reduce((s, p) => s + p.amount, 0)), `${state.payments.length} transactions`, '＄')}${metric('Outstanding', aud.format(state.jobs.reduce((s, j) => s + balanceFor(j), 0)), 'Across all jobs', '◌')}${metric('Jobs with balance', outstanding.length, 'Ready for payment', '▦')}${metric('Customers', state.customers.length, 'In your records', '♙')}</div><div class="panel-heading" style="margin-top:25px"><h3>Payment history</h3></div>${table(['Job / customer', 'Date', 'Method', 'Amount', 'Notes'], rows, 'No payments have been recorded yet.')}`;
}
function renderProspects(){
  const shortlist=new Set(JSON.parse(localStorage.getItem('aitown-prospect-shortlist')||'[]'));
  const states=['All states','QLD','NSW','VIC','WA'].filter(s=>s==='All states'||prospects.some(p=>p.state===s));
  const visible=prospects.filter(p=>(prospectState==='All states'||p.state===prospectState)&&(prospectFilter!=='shortlist'||shortlist.has(p.id))&&(`${p.name} ${p.area} ${p.state} ${p.services}`.toLowerCase().includes(prospectQuery.toLowerCase())));
  const serviceCounts={};for(const p of prospects)for(const tag of p.tags||[])serviceCounts[tag]=(serviceCounts[tag]||0)+1;
  const tags=Object.entries(serviceCounts).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const cards=visible.map(p=>`<article class="prospect-card"><div class="prospect-card-top"><span class="prospect-state">${esc(p.area||p.state)}, ${esc(p.state)}</span><button class="prospect-save ${shortlist.has(p.id)?'saved':''}" data-prospect-save="${esc(p.id)}" aria-label="${shortlist.has(p.id)?'Remove from':'Save to'} shortlist">${shortlist.has(p.id)?'★':'☆'}</button></div><h3>${esc(p.name)}</h3><p>${esc(p.services||'Pressure cleaning · Exterior property care')}</p><div class="prospect-contact">${p.phone?`<a href="tel:${esc(p.phone.replaceAll(' ',''))}">${esc(p.phone)}</a>`:''}${p.website?`<a href="${esc(p.website.startsWith('http')?p.website:`https://${p.website}`)}" target="_blank" rel="noopener">Website ↗</a>`:''}</div><div class="prospect-actions"><a href="${esc(p.source)}" target="_blank" rel="noopener">Directory source</a><button class="link-button" data-prospect-customer="${esc(p.id)}">Add to customers</button></div></article>`).join('');
  return `${pageHeading('Search · Wash businesses','A sourced Australian prospect directory, with Queensland first. These are research leads, not existing customers.',null)}<div class="prospect-summary"><div><b>${prospects.length}</b><span>business listings reviewed</span></div><div><b>${visible.length}</b><span>matching this search</span></div><div><b>${shortlist.size}</b><span>saved to your shortlist</span></div><div class="prospect-insight"><b>What they offer</b><span>${tags.map(([tag,n])=>`${esc(tag)} (${n})`).join(' · ')||'Pressure cleaning and exterior services'}</span></div></div><p class="prospect-method">Service descriptions are concise directory summaries; the source link opens the original listing. Contact availability varies by listing, so verify current details on the business website before reaching out.</p><div class="prospect-toolbar"><input class="search" id="prospect-query" placeholder="Search businesses, services or area…" value="${esc(prospectQuery)}"><select id="prospect-state">${states.map(s=>`<option ${prospectState===s?'selected':''}>${esc(s)}</option>`).join('')}</select><button class="button secondary" data-prospect-filter="shortlist">${prospectFilter==='shortlist'?'Show all':'Shortlist only'}</button></div><div class="prospect-grid">${cards||empty('No businesses match this search.','⌕')}</div>`;
}
let prospectFilter='all';
function render() {
  const meta = { town: ['Town Island', renderTown], search: ['Search · Wash businesses', renderProspects], calendar: ['Mayor Cleo · Master Calendar', renderCalendar], school: ['Campus & homework', renderSchool], dashboard: ['Overview', renderDashboard], customers: ['Customers', renderCustomers], quotes: ['Quotes', renderQuotes], jobs: ['Jobs & schedule', renderJobs], payments: ['Payments', renderPayments] }[activePage];
  content.classList.toggle('city-content',activePage==='town');
  document.title = `${meta[0]} — AITOWN Townsville Village`;
  document.querySelectorAll('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.page === activePage));
  content.innerHTML = meta[1]();
  if (sandboxMode && activePage !== 'town') content.insertAdjacentHTML('afterbegin', `<div class="sandbox-banner">SANDBOX MODE (14-DAY TEST) <span>Day ${sandboxDay + 1} / 14</span></div>`);
  if (activePage === 'town') requestAnimationFrame(drawTown);
}

const input = (name, label, type = 'text', options = {}) => ({ name, label, type, ...options });
function fieldsFor(type, existing) {
  const customerOptions = state.customers.map(c => [c.id, c.name]);
  const jobOptions = state.jobs.filter(j => balanceFor(j) > 0 && j.status !== 'cancelled').map(j => [j.id, `${customerName(j.customerId)} — ${j.title} (${aud.format(balanceFor(j))} owing)`]);
  if (type === 'customers') return [input('name', 'Customer name', 'text', { required: true, full: true }), input('phone', 'Phone', 'tel'), input('email', 'Email', 'email'), input('address', 'Service address', 'text', { full: true }), input('notes', 'Notes', 'textarea', { full: true })];
  if (type === 'jobs') return [input('customerId', 'Customer', 'select', { required: true, options: customerOptions, full: true }), input('title', 'Job description', 'text', { required: true, full: true }), input('date', 'Date', 'date'), input('time', 'Start time', 'time'), input('price', 'Quoted price (AUD)', 'number', { min: '0', step: '0.01', required: true }), input('status', 'Status', 'select', { options: [['scheduled','Scheduled'],['in_progress','In progress'],['completed','Completed'],['cancelled','Cancelled']] }), input('address', 'Job address', 'text', { full: true }), input('notes', 'Internal notes', 'textarea', { full: true })];
  if (type === 'quotes') return [input('customerId', 'Customer', 'select', { required: true, options: customerOptions, full: true }), input('title', 'Quote description', 'text', { required: true, full: true }), input('lineDescription', 'Service line item', 'text', { required: true, full: true, value: existing?.lineItems?.[0]?.description }), input('quantity', 'Quantity', 'number', { min: '0.01', step: '0.01', value: existing?.lineItems?.[0]?.quantity || 1, required: true }), input('unitPrice', 'Unit price (AUD)', 'number', { min: '0', step: '0.01', value: existing?.lineItems?.[0]?.unitPrice || '', required: true }), input('discount', 'Discount (AUD)', 'number', { min: '0', step: '0.01', value: existing?.discount || 0 }), input('gstRate', 'GST', 'select', { options: [['0.1','10%'],['0','No GST']] }), input('expiryDate', 'Expiry date', 'date')];
  return [input('jobId', 'Job', 'select', { required: true, options: jobOptions, full: true }), input('amount', 'Payment amount (AUD)', 'number', { min: '0.01', step: '0.01', required: true }), input('date', 'Payment date', 'date', { value: new Date().toISOString().slice(0, 10) }), input('method', 'Payment method', 'select', { options: [['Bank Transfer','Bank Transfer'],['Card','Card'],['Cash','Cash'],['PayID','PayID'],['Other','Other']] }), input('notes', 'Notes', 'text', { full: true })];
}
function openEditor(type, existing = null) {
  if ((type === 'jobs' || type === 'quotes') && !state.customers.length) return showToast('Add a customer first.');
  if (type === 'payments' && !state.jobs.some(j => balanceFor(j) > 0 && j.status !== 'cancelled')) return showToast('There are no jobs with a balance due.');
  editRecord = existing ? { ...existing, collection: type } : { collection: type };
  const labels = { customers: 'Customer', jobs: 'Job', quotes: 'Quote', payments: 'Payment' };
  $('#modal-title').textContent = `${existing ? 'Edit' : 'New'} ${labels[type]}`;
  $('#modal-eyebrow').textContent = existing ? 'UPDATE RECORD' : 'NEW RECORD';
  $('#modal-submit').textContent = existing ? 'Save changes' : `Create ${labels[type].toLowerCase()}`;
  $('#form-error').textContent = '';
  const fields = fieldsFor(type, existing);
  $('#form-fields').innerHTML = fields.map(field => {
    const value = field.value ?? existing?.[field.name] ?? '';
    const required = field.required ? 'required' : '';
    let control;
    if (field.type === 'select') control = `<select name="${field.name}" ${required}>${field.options.map(([v, label]) => `<option value="${esc(v)}" ${String(value) === String(v) ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>`;
    else if (field.type === 'textarea') control = `<textarea name="${field.name}" placeholder="Add a note…">${esc(value)}</textarea>`;
    else control = `<input name="${field.name}" type="${field.type}" value="${esc(value)}" ${required} ${field.min ? `min="${field.min}"` : ''} ${field.step ? `step="${field.step}"` : ''} ${field.type === 'number' ? 'inputmode="decimal"' : ''}>`;
    return `<div class="field ${field.full ? 'full' : ''}"><label for="f-${field.name}">${field.label}</label>${control.replace(`name="${field.name}"`, `id="f-${field.name}" name="${field.name}"`)}</div>`;
  }).join('');
  editor.showModal();
}
function showToast(message) {
  const toast = $('#toast'); toast.textContent = message; toast.classList.add('show');
  clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove('show'), 2800);
}

const STORE_KEY='aitown-local-records-v1';
const SANDBOX_KEY='aitown-sandbox-14d-v1';
const blankDb=()=>({customers:[],jobs:[],quotes:[],payments:[],classes:[],homework:[],events:[]});
function localRead(){try{return {...blankDb(),...JSON.parse(localStorage.getItem(STORE_KEY)||'{}')}}catch{return blankDb()}}
function isoDay(offset=0){const d=new Date();d.setDate(d.getDate()+offset);return d.toISOString().slice(0,10)}
function seedSandbox(){
  const d=blankDb();
  const customers=[['Harbour View Homes','18 Coral Way, Townsville QLD 4810'],['Saltwater Cafe','2 The Strand, Townsville QLD 4810'],['Banksia Property Group','41 Ross River Road, Townsville QLD 4812'],['Mundingburra Family','9 Cassia Street, Townsville QLD 4812']];
  d.customers=customers.map(([name,address],i)=>({id:`sb-c${i+1}`,name,address,phone:`0412 555 0${i+1}`,email:`hello${i+1}@example.com`,notes:'Sandbox scenario',createdAt:new Date().toISOString()}));
  const titles=['Driveway & path wash','Cafe courtyard clean','Body corporate entry','Pool surround rinse'];
  d.jobs=titles.map((title,i)=>({id:`sb-j${i+1}`,customerId:d.customers[i].id,title,status:i<2?'scheduled':'completed',date:isoDay(i+1),time:`0${8+i}:30`,address:d.customers[i].address,price:[385,520,690,310][i],notes:'Sandbox job',createdAt:new Date().toISOString()}));
  d.quotes=[{id:'sb-q1',customerId:d.customers[0].id,title:'Paver restoration',lineItems:[{description:'Pressure clean pavers',quantity:1,unitPrice:460}],subtotal:460,discount:20,gst:44,total:484,gstRate:.1,status:'sent',expiryDate:isoDay(8),createdAt:new Date().toISOString()},{id:'sb-q2',customerId:d.customers[3].id,title:'Roof soft wash',lineItems:[{description:'Soft wash roof',quantity:1,unitPrice:800}],subtotal:800,discount:0,gst:80,total:880,gstRate:.1,status:'accepted',expiryDate:isoDay(10),createdAt:new Date().toISOString()}];
  d.payments=[{id:'sb-p1',jobId:'sb-j3',amount:250,date:isoDay(-1),method:'PayID',notes:'Deposit'}];
  d.classes=[{id:'sb-cl1',title:'Mathematics',subject:'Maths',date:isoDay(2),startTime:'09:00',endTime:'10:00',notes:'Algebra'}, {id:'sb-cl2',title:'English Literature',subject:'English',date:isoDay(5),startTime:'11:00',endTime:'12:00',notes:'Essay workshop'}, {id:'sb-cl3',title:'Science Lab',subject:'Science',date:isoDay(9),startTime:'13:00',endTime:'14:00',notes:'Chemistry'}];
  d.homework=[{id:'sb-h1',title:'Algebra problem set',subject:'Maths',date:isoDay(3),startTime:'',endTime:'',status:'pending',notes:'Practice equations'}, {id:'sb-h2',title:'Climate essay plan',subject:'English',date:isoDay(7),status:'pending',notes:'Draft thesis'}, {id:'sb-h3',title:'Biology exam',subject:'Biology',date:isoDay(12),status:'pending',notes:'Exam deadline'}];
  return d;
}
function storeLocal(d){localStorage.setItem(sandboxMode?SANDBOX_KEY:STORE_KEY,JSON.stringify(d));}
async function localRequest(url,options={}){
  const d=localRead(), [collection,id,action]=url.replace(/^\/api\/?/,'').split('/');
  if(!collection)return {...d,integrations:{icloud:false}};
  const method=options.method||'GET', body=options.body?JSON.parse(options.body):{};
  if(action==='convert'){
    const q=d.quotes.find(x=>x.id===id);if(!q||q.convertedJobId||q.status!=='accepted')throw Error('Quote must be accepted and can only be converted once.');
    const c=d.customers.find(x=>x.id===q.customerId),j={id:crypto.randomUUID(),customerId:q.customerId,title:q.title,status:'scheduled',date:'',time:'',address:c.address,price:q.total,notes:'',quoteId:q.id,createdAt:new Date().toISOString()};q.convertedJobId=j.id;d.jobs.push(j);storeLocal(d);return j;
  }
  if(method==='GET')return id?d[collection].find(x=>x.id===id):d[collection];
  if(method==='POST'){
    const x={...body,id:crypto.randomUUID(),createdAt:new Date().toISOString()};
    if(collection==='quotes'){const sub=x.lineItems.reduce((s,i)=>s+i.quantity*i.unitPrice,0);x.subtotal=sub;x.gst=+(Math.max(0,sub-(x.discount||0))*(x.gstRate??.1)).toFixed(2);x.total=+(sub-(x.discount||0)+x.gst).toFixed(2);x.status=x.status||'draft';}
    if(collection==='payments'){const j=d.jobs.find(y=>y.id===x.jobId);if(!j)throw Error('Choose an existing job.');if(x.amount>j.price-d.payments.filter(y=>y.jobId===j.id).reduce((s,y)=>s+y.amount,0))throw Error('Payment exceeds the job’s outstanding balance.');}
    d[collection].push(x);storeLocal(d);return x;
  }
  if(method==='PUT'){const i=d[collection].findIndex(x=>x.id===id);if(i<0)throw Error('Record not found.');d[collection][i]={...d[collection][i],...body};storeLocal(d);return d[collection][i];}
  if(method==='DELETE'){const links=collection==='customers'&&(d.jobs.some(x=>x.customerId===id)||d.quotes.some(x=>x.customerId===id))||collection==='jobs'&&(d.payments.some(x=>x.jobId===id)||d.quotes.some(x=>x.convertedJobId===id));if(links)throw Error('This record has linked business history and cannot be deleted.');d[collection]=d[collection].filter(x=>x.id!==id);storeLocal(d);return null;}
}
async function sandboxRequest(url,options={}){
  sandboxDb=sandboxDb||JSON.parse(localStorage.getItem(SANDBOX_KEY)||'null')||seedSandbox();
  const d=sandboxDb,[collection,id,action]=url.replace(/^\/api\/?/,'').split('/'),method=options.method||'GET',body=options.body?JSON.parse(options.body):{};
  if(!collection)return {...d,integrations:{icloud:false}};
  if(action==='convert'){const q=d.quotes.find(x=>x.id===id);if(!q||q.status!=='accepted'||q.convertedJobId)throw Error('Quote must be accepted and can only be converted once.');const c=d.customers.find(x=>x.id===q.customerId),j={id:crypto.randomUUID(),customerId:q.customerId,title:q.title,status:'scheduled',date:'',time:'',address:c.address,price:q.total,quoteId:q.id};q.convertedJobId=j.id;d.jobs.push(j);localStorage.setItem(SANDBOX_KEY,JSON.stringify(d));return j;}
  if(method==='GET')return id?d[collection].find(x=>x.id===id):d[collection];
  if(method==='POST'){const x={...body,id:crypto.randomUUID(),createdAt:new Date().toISOString()};if(collection==='quotes'){const sub=x.lineItems.reduce((s,i)=>s+i.quantity*i.unitPrice,0);x.subtotal=sub;x.gst=+(Math.max(0,sub-(x.discount||0))*(x.gstRate??.1)).toFixed(2);x.total=+(sub-(x.discount||0)+x.gst).toFixed(2);x.status=x.status||'draft';}if(collection==='payments'){const j=d.jobs.find(y=>y.id===x.jobId);if(x.amount>j.price-d.payments.filter(y=>y.jobId===j.id).reduce((s,y)=>s+y.amount,0))throw Error('Payment exceeds the job’s outstanding balance.');}d[collection].push(x);localStorage.setItem(SANDBOX_KEY,JSON.stringify(d));return x;}
  if(method==='PUT'){const i=d[collection].findIndex(x=>x.id===id);d[collection][i]={...d[collection][i],...body};localStorage.setItem(SANDBOX_KEY,JSON.stringify(d));return d[collection][i];}
  if(method==='DELETE'){if(collection==='customers'&&(d.jobs.some(x=>x.customerId===id)||d.quotes.some(x=>x.customerId===id))||collection==='jobs'&&(d.payments.some(x=>x.jobId===id)||d.quotes.some(x=>x.convertedJobId===id)))throw Error('This record has linked business history and cannot be deleted.');d[collection]=d[collection].filter(x=>x.id!==id);localStorage.setItem(SANDBOX_KEY,JSON.stringify(d));}
}
function renderTown(){
  const homeSpots=[[8,21],[13,37],[8,63],[17,77],[24,18],[25,72],[35,15],[39,80],[54,15],[60,79],[72,19],[82,30],[86,55],[75,75],[89,72],[13,51],[66,14],[32,88],[48,85],[92,40]];
  const agentSpots=[[24,30],[28,64],[54,69],[78,63],[65,56],[49,27]];
  const homes=homeSpots.map(([x,y],i)=>`<button class="city-home home-${i%4}" style="left:${x}%;top:${y}%" data-page="customers" aria-label="Client neighborhood home ${i+1}"><span>${i%3===0?'🏡':'🏠'}</span></button>`).join('');
  const clashes=findClashes();
  return `<section class="city-stage">${sandboxMode?`<div class="sandbox-banner city-sandbox">SANDBOX MODE (14-DAY TEST) <span>Day ${sandboxDay+1} / 14</span></div><div class="sandbox-controls city-sandbox-controls"><button class="button secondary" data-warp="1">Play 1x</button><button class="button secondary" data-warp="5">Fast 5x</button><button class="button secondary" data-warp="20">Turbo 20x</button><button class="button secondary" data-warp="step">Step +1 Day</button><button class="button secondary" data-town="random">Random lead/homework</button><button class="button quiet" data-town="reset-sandbox">Reset test</button></div>`:''}<div class="city-sky"><div class="city-cloud cloud-one"></div><div class="city-cloud cloud-two"></div><div class="city-cloud cloud-three"></div><div class="city-island" id="city-island"><div class="city-green"></div><div class="city-path city-path-one"></div><div class="city-path city-path-two"></div><div class="city-path city-path-three"></div><div class="city-park park-one">🌳<small>Riverside Park</small></div><div class="city-park park-two">🌲<small>Town Green</small></div>${homes}
    <button class="city-building city-mayor" data-page="calendar"><b>🕰️</b><span>Mayor Cleo</span><small>Master Calendar</small></button>
    <button class="city-building city-sales" data-page="quotes"><b>🏢</b><span>Sales Office</span><small>Blake · Quotes</small></button>
    <button class="city-building city-dispatch" data-page="jobs"><b>🚚</b><span>Wash Depot</span><small>Maya · Job Routes</small></button>
    <button class="city-building city-bank" data-page="payments"><b>🏦</b><span>Accounts Bank</span><small>Sam · Payments</small></button>
    <button class="city-building city-campus" data-page="school"><b>🏫</b><span>Campus</span><small>Nova & Atlas · Study</small></button>
    <button class="city-building city-cafe" data-page="dashboard"><b>☕</b><span>Villager Café</span><small>Town Bulletin</small></button>
    <button class="city-building city-customer-office" data-page="customers"><b>🏘️</b><span>Neighborhood</span><small>Customers</small></button>
    <button class="city-building city-search" data-page="search"><b>🔎</b><span>Search</span><small>Australian wash businesses</small></button>
    <button class="city-person" data-town="profile"><span>${persona.emoji}</span><i>${esc(persona.name)}</i></button>
    ${villagers.map((v,i)=>{const [x,y]=agentSpots[i]||[18+(i*17)%70,24+(i*23)%55];return `<button class="city-agent agent-${i}" style="left:${x}%;top:${y}%" data-villager="${i}" title="Open ${esc(v.name)}"><span>${v.emoji}</span><i>${esc(v.name)}</i></button>`}).join('')}
    </div><div class="city-map-title"><span>✦</span><div><b>Townsville Village</b><small>${state.jobs.length} jobs · ${state.customers.length} neighbors · ${villagers.length} villagers</small></div></div><div class="city-zoom"><button data-city-zoom="in" aria-label="Zoom in">＋</button><button data-city-zoom="out" aria-label="Zoom out">−</button></div><div class="city-legend"><span>⌂ Neighborhood</span><span>♟ Villager agent</span><span>▦ Town service</span></div></div><footer class="city-dock"><div><b>Good day, ${esc(persona.name)}.</b><small>${clashes.length?esc(clashes[0]):'The village is running smoothly. Your places and people are all on the map.'}</small></div><button class="button primary" data-town="upload-material">＋ Add material for Mayor Cleo</button><button class="button secondary" data-town="add-villager">＋ Add villager</button><button class="button secondary" data-town="profile">Edit my person</button></footer></section>`;
}
function revenueThisWeek(){const now=new Date(),monday=new Date(now);monday.setDate(now.getDate()-(now.getDay()+6)%7);return state.payments.filter(p=>new Date(`${p.date}T00:00:00`)>=monday).reduce((s,p)=>s+p.amount,0)}
function revenueThisMonth(){const d=new Date();return state.payments.filter(p=>p.date?.slice(0,7)===d.toISOString().slice(0,7)).reduce((s,p)=>s+p.amount,0)}
function findClashes(){const blocks=[...state.events.filter(e=>e.date&&e.startTime).map(e=>({kind:'Other event',title:e.title,date:e.date,time:e.startTime,end:e.endTime||addHour(e.startTime)})),...state.jobs.filter(j=>j.date&&j.time&&j.status==='scheduled').map(j=>({kind:'Wash job',title:j.title,date:j.date,time:j.time,end:j.endTime||addHour(j.time)})),...state.classes.filter(c=>c.date).map(c=>({kind:'School class',title:c.title,date:c.date,time:c.startTime||'09:00',end:c.endTime||addHour(c.startTime||'09:00')}))];const found=[];blocks.forEach((a,i)=>blocks.slice(i+1).forEach(b=>{if(a.date===b.date&&a.kind!==b.kind&&a.time<b.end&&b.time<a.end)found.push(`${a.title} conflicts with ${b.title} on ${formatAU(a.date)}.`)}));return [...new Set(found)]}
function addHour(t){const [h,m]=(t||'09:00').split(':').map(Number);return `${String((h+1)%24).padStart(2,'0')}:${String(m||0).padStart(2,'0')}`}
function formatAU(d){if(!d)return 'Unscheduled';const [y,m,day]=d.slice(0,10).split('-');return `${day}/${m}/${y}`}
let calendarView='Week',calendarFilter='Combined';
let warpTimer=null;
function renderCalendar(){
  const all=[...state.jobs.filter(x=>x.date).map(x=>({...x,kind:'Business',startTime:x.time||'—'})),...state.classes.map(x=>({...x,kind:'School',startTime:x.startTime||'—'})),...state.homework.map(x=>({...x,kind:'Homework',startTime:'Due'})),...state.events.map(x=>({...x,kind:'Village event',startTime:x.startTime||'—'}))].filter(x=>calendarFilter==='Combined'||(calendarFilter==='School Only'?['School','Homework'].includes(x.kind):x.kind==='Business'||x.kind==='Village event')).filter(x=>calendarView==='Agenda'||x.date>=isoDay(sandboxMode?sandboxDay:0)&&x.date<=isoDay((sandboxMode?sandboxDay:0)+(calendarView==='Day'?0:6))).sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.startTime||'').localeCompare(b.startTime||''));
  const clashes=findClashes();
  return `${pageHeading('Mayor Cleo · Master Calendar','School, homework and wash operations across Townsville.',null)}<div class="calendar-topline"><div class="icloud-status">${state.integrations?.icloud?'✓ iCloud Calendar sync configured · dated items sync automatically':'iCloud sync setup needed · add your Apple app-specific password to .env'}</div><button class="button primary" data-town="upload-material">＋ Upload material</button></div><div class="calendar-toolbar"><div>${['Day','Week','Agenda'].map(v=>`<button class="button ${calendarView===v?'primary':'secondary'}" data-calview="${v}">${v}</button>`).join('')}</div><select id="calendar-filter"><option ${calendarFilter==='Combined'?'selected':''}>Combined</option><option ${calendarFilter==='School Only'?'selected':''}>School Only</option><option ${calendarFilter==='Business Only'?'selected':''}>Business Only</option></select><button class="button secondary" data-town="ics-export">Export .ics</button><label class="button secondary import-button">Import .ics<input id="ics-import" type="file" accept=".ics,text/calendar" hidden></label></div>${clashes.length?`<div class="clash-alert">⚠ ${clashes.map(esc).join(' · ')}</div>`:''}<div class="panel calendar-panel"><div class="calendar-date">${calendarView} view <span>${formatAU(isoDay(sandboxMode?sandboxDay:0))} – ${formatAU(isoDay((sandboxMode?sandboxDay:0)+(calendarView==='Day'?0:6)))}</span></div>${all.length?all.map(x=>`<article class="calendar-event ${x.kind.toLowerCase().replaceAll(' ','-')}"><time>${formatAU(x.date)}<small>${esc(x.startTime)}</small></time><b>${esc(x.title)}</b><span>${esc(x.kind)}${x.subject?' · '+esc(x.subject):''}</span></article>`).join(''):empty('No events in this view yet. Upload a class sheet, homework brief or schedule to Mayor Cleo.','▦')}</div>`
}
function renderSchool(){return `${pageHeading('Campus Village','Classes, homework deadlines and tutoring sessions.',null)}<div class="toolbar"><button class="button secondary" data-town="add-class">＋ Add class</button><button class="button secondary" data-town="add-homework">＋ Add homework</button><span class="date-label">${state.classes.length} classes · ${state.homework.length} study tasks</span></div><div class="school-grid"><section class="panel"><div class="panel-heading"><h3>Upcoming classes</h3></div>${state.classes.length?state.classes.map(c=>`<div class="activity-row"><div class="activity-icon">▦</div><div><b>${esc(c.title)}</b><small>${esc(c.subject||'Class')} · ${formatAU(c.date)} ${esc(c.startTime||'')}</small></div><span class="right">${esc(c.endTime||'')}</span></div>`).join(''):empty('No classes added yet.')}</section><section class="panel"><div class="panel-heading"><h3>Homework & exams</h3></div>${state.homework.length?state.homework.map(h=>`<div class="activity-row"><div class="activity-icon">✦</div><div><b>${esc(h.title)}</b><small>${esc(h.subject||'Study')} · Due ${formatAU(h.date)}</small></div><button class="link-button" data-town="tutor" data-title="${esc(h.title)}">Ask Nova</button><button class="link-button" data-homework-done="${h.id}">Done</button></div>`).join(''):empty('Your assignments and deadlines will appear here.')}<button class="button secondary" data-town="tutor">Open Homework Helper</button></section></div>`}
function drawTown(){const island=document.querySelector('.city-island');if(!island)return;island.style.setProperty('--city-zoom',cityZoom);}
function editPersona(){const name=prompt('What should your town character be called?',persona.name);if(!name)return;const emoji=prompt('Choose an emoji for your town character',persona.emoji)||persona.emoji;persona={...persona,name:name.trim(),emoji};localStorage.setItem('aitown-persona',JSON.stringify(persona));render();showToast(`${persona.name} joined the town and is available to all agents.`);}
function celebrate(label='+Study XP'){document.body.classList.remove('celebrating');void document.body.offsetWidth;document.body.classList.add('celebrating');const badge=document.createElement('div');badge.className='celebrate-badge';badge.textContent=label;document.body.append(badge);document.querySelectorAll('.city-agent').forEach(el=>{el.classList.add('celebrating-agent');setTimeout(()=>el.classList.remove('celebrating-agent'),1700)});setTimeout(()=>{badge.remove();document.body.classList.remove('celebrating')},1800);try{const C=window.AudioContext||window.webkitAudioContext;if(C){const c=new C(),o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.setValueAtTime(620,c.currentTime);o.frequency.exponentialRampToValueAtTime(980,c.currentTime+.16);g.gain.setValueAtTime(.04,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.3);o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+.31)}}catch{}}
function openVillager(index){selectedVillager=villagers[index];const v=selectedVillager;document.querySelectorAll('.city-agent').forEach((x,i)=>x.classList.toggle('selected',i===index));const island=document.querySelector('.city-island');if(island){island.style.setProperty('--city-zoom','1.24');const agent=document.querySelector(`.agent-${index}`);if(agent){const x=parseFloat(agent.style.left)||50,y=parseFloat(agent.style.top)||50;island.style.setProperty('--focus-x',`${50-x}%`);island.style.setProperty('--focus-y',`${50-y}%`);}}$('#drawer-root').innerHTML=`<div class="drawer-backdrop" data-town="close-drawer"></div><aside class="inspector"><button class="icon-button drawer-close" data-town="close-drawer">×</button><div class="inspector-person"><span>${v.emoji}</span><div><small>${esc(v.village)}</small><h2>${esc(v.name)}</h2><p>${esc(v.role)}</p></div></div><div class="agent-status"><i></i> Connected · Offline/Demo ready</div><label class="include-me"><input id="include-me" type="checkbox" ${addMeToAgents ? 'checked' : ''}> Include me in all agents</label><div class="field"><label>Model</label><select id="agent-model"><option>gpt-4o-mini</option><option>gpt-4o</option><option>o3-mini</option></select></div><div class="field"><label>API endpoint</label><input id="agent-endpoint" value="https://api.openai.com/v1/chat/completions"></div><div class="field"><label>API key (stored in this browser)</label><input id="agent-key" type="password" placeholder="Optional OpenAI key"></div><div class="field"><label>Agent instructions</label><textarea id="agent-prompt">${esc(v.prompt)}</textarea></div><div class="memory-log"><b>Memory log</b><p>${esc(v.name)} is ready. Sandbox and task history stay local to this workspace.</p></div><div class="chat-console"><div class="field"><label>Chat with ${esc(v.name)}</label><textarea id="agent-message" placeholder="Ask for help with a task…"></textarea></div><button class="button primary" data-town="chat-send">Send to villager</button><button class="button secondary" data-town="celebrate">Preview completion celebration</button><div id="agent-reply" class="agent-reply">Offline/Demo mode is active. Add a key to enable ChatGPT calls.</div></div></aside>`;const key=localStorage.getItem('aitown-openai-key');if(key)$('#agent-key').value=key;}
function demoReply(v,msg){if(/nova|homework|tutor/i.test(v.name))return `Let's work through “${msg}” in small steps. First, identify what the question gives you. Next, choose the rule or method that connects those facts. Work one line at a time, then check your result by substituting it back into the original question. Practice: explain why that method applies here.`;if(v.name==='Mayor Cleo')return `Town briefing: ${aud.format(revenueThisWeek())} received this week and ${findClashes().length} school/business schedule clashes. ${findClashes().join(' ')||'No overlaps detected.'}`;return `Here is a practical next step for “${msg}”: confirm the customer and timing, state the price clearly in AUD (including GST where applicable), and send a concise follow-up with the action you need from them.`}

document.querySelectorAll('.nav-item').forEach(button => button.addEventListener('click', () => { activePage = button.dataset.page; render(); }));
content.addEventListener('click', async event => {
  const nav = event.target.closest('[data-page]');
  if (nav) { activePage = nav.dataset.page; render(); return; }
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, type, id, status } = button.dataset;
  const collection = type || 'quotes';
  const existing = state[collection]?.find(item => item.id === id);
  try {
    if (action === 'new') return openEditor(type);
    if (action === 'edit') return openEditor(type, existing);
    if (action === 'delete') {
      if (!confirm('Delete this record? Linked business history is protected.')) return;
      await request(`/api/${collection}/${id}`, { method: 'DELETE' }); showToast('Record deleted.'); await refresh();
    }
    if (action === 'status') {
      await request(`/api/quotes/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }); showToast(`Quote marked ${status}.`); await refresh();
    }
    if (action === 'convert') {
      await request(`/api/quotes/${id}/convert`, { method: 'POST', body: '{}' }); selectedVillager=villagers[1];celebrate('+AUD');showToast('Accepted quote converted to a job.'); activePage = 'jobs'; await refresh();
    }
  } catch (error) { showToast(error.message); }
});
content.addEventListener('input', event => {
  if (event.target.matches('[data-search="customers"]')) {
    const term = event.target.value.toLowerCase();
    document.querySelectorAll('tbody tr').forEach(row => row.hidden = !row.textContent.toLowerCase().includes(term));
  }
});
content.addEventListener('input',event=>{if(event.target.id!=='prospect-query')return;prospectQuery=event.target.value;const query=prospectQuery.toLowerCase();let count=0;document.querySelectorAll('.prospect-card').forEach(card=>{const visible=card.textContent.toLowerCase().includes(query);card.hidden=!visible;if(visible)count++;});const stat=content.querySelector('.prospect-summary>div:nth-child(2) b');if(stat)stat.textContent=String(count);});
content.addEventListener('change',event=>{if(event.target.id==='prospect-state'){prospectState=event.target.value;render();}});
content.addEventListener('click',event=>{const save=event.target.closest('[data-prospect-save]');if(save){const saved=new Set(JSON.parse(localStorage.getItem('aitown-prospect-shortlist')||'[]'));if(saved.has(save.dataset.prospectSave))saved.delete(save.dataset.prospectSave);else saved.add(save.dataset.prospectSave);localStorage.setItem('aitown-prospect-shortlist',JSON.stringify([...saved]));if(prospectFilter==='shortlist')render();else{save.classList.toggle('saved',saved.has(save.dataset.prospectSave));save.textContent=saved.has(save.dataset.prospectSave)?'★':'☆';}return;}const filter=event.target.closest('[data-prospect-filter]');if(filter){prospectFilter=prospectFilter==='shortlist'?'all':'shortlist';render();return;}const add=event.target.closest('[data-prospect-customer]');if(add){const p=prospects.find(x=>x.id===add.dataset.prospectCustomer);if(!p)return;openEditor('customers',{name:p.name,phone:p.phone||'',email:p.email||'',address:p.address||p.area||'',notes:`Researched prospect. Services: ${p.services}. Source: ${p.source}`});}});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  const collection = editRecord.collection;
  if (collection === 'quotes') values.lineItems = [{ description: values.lineDescription, quantity: Number(values.quantity), unitPrice: Number(values.unitPrice) }];
  delete values.lineDescription; delete values.quantity; delete values.unitPrice;
  if (collection === 'jobs' || collection === 'payments') values.price = values.price === '' ? undefined : Number(values.price);
  if (collection === 'payments') values.amount = Number(values.amount);
  if (collection === 'quotes') { values.discount = Number(values.discount || 0); values.gstRate = Number(values.gstRate); }
  try {
    await request(`/api/${collection}${editRecord.id ? `/${editRecord.id}` : ''}`, { method: editRecord.id ? 'PUT' : 'POST', body: JSON.stringify(values) });
    editor.close(); showToast(editRecord.id ? 'Changes saved.' : 'Record created.'); if(collection==='payments'){selectedVillager=villagers[2];celebrate('+AUD');} if(collection==='quotes'){selectedVillager=villagers[0];celebrate('+AUD');} if(collection==='jobs'&&values.status==='completed'){selectedVillager=villagers[1];celebrate('+AUD');} if(collection==='homework'&&values.status==='completed'){selectedVillager=villagers[3];celebrate('+Study XP');} await refresh();
  } catch (error) { $('#form-error').textContent = error.message; }
});
$('#modal-close').addEventListener('click', () => editor.close());
$('#modal-cancel').addEventListener('click', () => editor.close());

$('#sandbox-toggle').addEventListener('click', async()=>{
  sandboxMode=!sandboxMode;
  if(sandboxMode){sandboxDay=0;sandboxDb=JSON.parse(localStorage.getItem(SANDBOX_KEY)||'null')||seedSandbox();localStorage.setItem(SANDBOX_KEY,JSON.stringify(sandboxDb));$('#sandbox-toggle').textContent='Exit Sandbox';$('#mode-badge').innerHTML='<i></i> SANDBOX MODE';}
  else{sandboxDb=null;$('#sandbox-toggle').textContent='2-Week Test Drive';$('#mode-badge').innerHTML='<i></i> Live records';}
  await refresh();
});
content.addEventListener('click',async event=>{
  const villager=event.target.closest('[data-villager]');if(villager){openVillager(Number(villager.dataset.villager));return;}
  const view=event.target.closest('[data-calview]');if(view){calendarView=view.dataset.calview;render();return;}
  const done=event.target.closest('[data-homework-done]');if(done){await request(`/api/homework/${done.dataset.homeworkDone}`,{method:'PUT',body:JSON.stringify({status:'completed'})});selectedVillager=villagers[3];celebrate('+Study XP');await refresh();return;}
  const warp=event.target.closest('[data-warp]');if(warp){if(warp.dataset.warp==='step'){advanceSandboxDay();render();return;}if(warpTimer){clearInterval(warpTimer);warpTimer=null;showToast('Sandbox clock paused.');return;}const speed=Number(warp.dataset.warp);warpTimer=setInterval(()=>{advanceSandboxDay();render();},1000/speed);showToast(`Sandbox clock running at ${speed}x. Click a speed again to pause.`);return;}
  const zoom=event.target.closest('[data-city-zoom]');if(zoom){cityZoom=Math.max(.8,Math.min(1.35,cityZoom+(zoom.dataset.cityZoom==='in'?.1:-.1)));document.querySelector('.city-island')?.style.setProperty('--city-zoom',cityZoom);return;}
  const action=event.target.closest('[data-town]')?.dataset.town;if(!action)return;
  if(action==='close-drawer'){$('#drawer-root').innerHTML='';return;}
  if(action==='upload-material'){$('#material-input').click();return;}
  if(action==='profile'){editPersona();return;}
  if(action==='celebrate'){celebrate(selectedVillager?.name==='Professor Nova'?'+Study XP':'+AUD');return;}
  if(action==='reset-sandbox'){sandboxDay=0;sandboxDb=seedSandbox();localStorage.setItem(SANDBOX_KEY,JSON.stringify(sandboxDb));state=sandboxDb;render();return;}
  if(action==='random'){const homework=Math.random()>.5;const x=homework?{id:crypto.randomUUID(),title:'Surprise revision sprint',subject:'Study',date:isoDay(sandboxDay+1),status:'pending',notes:'Sandbox-generated'}:{id:crypto.randomUUID(),customerId:state.customers[0]?.id,title:'New driveway lead',status:'draft',lineItems:[{description:'Driveway wash',quantity:1,unitPrice:320}],discount:0,gstRate:.1,expiryDate:isoDay(sandboxDay+5)};if(homework)await request('/api/homework',{method:'POST',body:JSON.stringify(x)});else await request('/api/quotes',{method:'POST',body:JSON.stringify(x)});celebrate(homework?'+Study XP':'+AUD');await refresh();return;}
  if(action==='add-villager'){const name=prompt('Villager name');if(!name)return;villagers.push({name,role:'Custom AI Villager',village:'Town Square Village',emoji:'🧑‍🚀',color:'#9ee6c0',prompt:`Help with ${name}'s assigned tasks.`});render();showToast(`${name} joined the village.`);return;}
  if(action==='add-class'||action==='add-homework'){const isClass=action==='add-class',title=prompt(isClass?'Class name':'Homework or exam title');if(!title)return;const date=prompt('Date (YYYY-MM-DD)',isoDay(1));const subject=prompt('Subject','General');const body={title,date,subject,status:isClass?'scheduled':'pending',startTime:isClass?'09:00':'',endTime:isClass?'10:00':'',notes:''};await request(`/api/${isClass?'classes':'homework'}`,{method:'POST',body:JSON.stringify(body)});await refresh();return;}
  if(action==='tutor'){openVillager(3);if(event.target.dataset.title)$('#agent-message').value=`Help me with ${event.target.dataset.title}`;return;}
  if(action==='chat-send'){const msg=$('#agent-message').value.trim();if(!msg)return;const reply=$('#agent-reply');reply.textContent='Thinking…';const key=$('#agent-key').value.trim();if(key){localStorage.setItem('aitown-openai-key',key);try{const response=await fetch($('#agent-endpoint').value,{method:'POST',headers:{'content-type':'application/json',Authorization:`Bearer ${key}`},body:JSON.stringify({model:$('#agent-model').value,messages:[{role:'system',content:(addMeToAgents?`${$('#agent-prompt').value}\nCollaborator profile: ${persona.name}, ${persona.role}. Include the user in planning and refer to them by name.`:$('#agent-prompt').value)},{role:'user',content:msg}]})});const data=await response.json();if(!response.ok)throw Error(data.error?.message||'Chat request failed');reply.textContent=data.choices?.[0]?.message?.content||'No response returned.';}catch(err){reply.textContent=`ChatGPT request unavailable (${err.message}). Demo response: ${demoReply(selectedVillager,msg)}`;}}else reply.textContent=demoReply(selectedVillager,msg);celebrate(selectedVillager?.name==='Professor Nova'?'+Study XP':'+AUD');return;}
  if(action==='ics-export'){const events=[...state.jobs.filter(x=>x.date).map(x=>({title:x.title,date:x.date,time:x.time||'',kind:'Wash job'})),...state.classes.map(x=>({title:x.title,date:x.date,time:x.startTime||'',kind:'Class'})),...state.homework.map(x=>({title:x.title,date:x.date,time:'',kind:'Homework'})),...state.events.map(x=>({title:x.title,date:x.date,time:x.startTime||'',kind:'Village event'}))];const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//AITOWN//Townsville Command//EN',...events.flatMap(x=>['BEGIN:VEVENT',x.time?`DTSTART:${x.date.replaceAll('-','')}T${x.time.replace(':','')}00`:`DTSTART;VALUE=DATE:${x.date.replaceAll('-','')}`,`SUMMARY:${x.kind}: ${x.title.replace(/[,;]/g,' ')}`,'END:VEVENT']),'END:VCALENDAR'];const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar'}));a.download='aitown-calendar.ics';a.click();URL.revokeObjectURL(a.href);return;}
});
content.addEventListener('change',async event=>{
  if(event.target.id==='calendar-filter'){calendarFilter=event.target.value;render();return;}
  if(event.target.id==='ics-import'){const file=event.target.files?.[0];if(!file)return;const text=await file.text();const records=[...text.matchAll(/BEGIN:VEVENT([\s\S]*?)END:VEVENT/g)].map(([,raw])=>{const get=k=>raw.match(new RegExp(`^${k}[^:]*:(.*)$`,'m'))?.[1]?.trim()||'';const dt=get('DTSTART');return {title:get('SUMMARY').replace(/^(Wash job|Class|Homework):\s*/,''),date:dt.length>=8?`${dt.slice(0,4)}-${dt.slice(4,6)}-${dt.slice(6,8)}`:isoDay(1),startTime:dt.length>=13?`${dt.slice(9,11)}:${dt.slice(11,13)}`:'09:00',endTime:'10:00',subject:'Imported',status:'scheduled',notes:'Imported from calendar'};});for(const x of records)await request('/api/classes',{method:'POST',body:JSON.stringify(x)});showToast(`Imported ${records.length} calendar events.`);await refresh();}
});
$('#drawer-root').addEventListener('change',event=>{if(event.target.id==='include-me'){addMeToAgents=event.target.checked;localStorage.setItem('aitown-add-me-to-agents',String(addMeToAgents));if(selectedVillager)openVillager(villagers.indexOf(selectedVillager));}});
$('#drawer-root').addEventListener('click',async event=>{if(event.target.closest('[data-town="close-drawer"]')){$('#drawer-root').innerHTML='';return;}if(event.target.closest('[data-town="chat-send"]')){const msg=$('#agent-message').value.trim(),reply=$('#agent-reply');if(!msg)return;const key=$('#agent-key').value.trim();if(key){localStorage.setItem('aitown-openai-key',key);reply.textContent='Thinking…';try{const response=await fetch($('#agent-endpoint').value,{method:'POST',headers:{'content-type':'application/json',Authorization:`Bearer ${key}`},body:JSON.stringify({model:$('#agent-model').value,messages:[{role:'system',content:(addMeToAgents?`${$('#agent-prompt').value}\nCollaborator profile: ${persona.name}, ${persona.role}. Include the user in planning and refer to them by name.`:$('#agent-prompt').value)},{role:'user',content:msg}]})});const data=await response.json();if(!response.ok)throw Error(data.error?.message||'Request failed');reply.textContent=data.choices?.[0]?.message?.content||'No response returned.';}catch(err){reply.textContent=`ChatGPT request unavailable (${err.message}). Demo response: ${demoReply(selectedVillager,msg)}`;}}else reply.textContent=demoReply(selectedVillager,msg);celebrate(selectedVillager?.name==='Professor Nova'?'+Study XP':'+AUD');}});
function arrayBufferBase64(buffer){const bytes=new Uint8Array(buffer);let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(binary)}
function normaliseDate(value){if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value;const m=value.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})$/);if(!m)return null;const year=m[3].length===2?`20${m[3]}`:m[3];return `${year}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`}
function heuristicEvents(text){const proposals=[];for(const line of text.split(/\r?\n/)){const dates=[...line.matchAll(/(\d{4}-\d{2}-\d{2}|\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4})/g)];for(const found of dates){const date=normaliseDate(found[0]);if(!date)continue;const times=[...line.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g)].map(m=>`${m[1].padStart(2,'0')}:${m[2]}`);const title=line.replace(found[0],'').replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g,'').replace(/\s+/g,' ').replace(/^[\s:–—-]+|[\s:–—-]+$/g,'').trim();if(!title)continue;const lower=title.toLowerCase(),kind=/homework|assignment|essay|exam|test|due|revision/.test(lower)?'homework':/class|lecture|lesson|tutorial|lab/.test(lower)?'classes':'events';proposals.push({title,date,startTime:times[0]||'',endTime:times[1]||'',notes:`Extracted from uploaded material: ${line.trim()}`,kind});}}
return proposals;}
async function extractMaterial(file){
  const ext=file.name.split('.').pop().toLowerCase();let text='',imageData=null;
  if(['txt','md','csv','ics'].includes(ext))text=await file.text();
  else if(['png','jpg','jpeg','webp'].includes(ext))imageData=`data:${file.type||'image/jpeg'};base64,${arrayBufferBase64(await file.arrayBuffer())}`;
  else {const extracted=await request('/api/materials/extract',{method:'POST',body:JSON.stringify({fileName:file.name,data:arrayBufferBase64(await file.arrayBuffer())})});text=extracted.text||'';}
  const key=localStorage.getItem('aitown-openai-key');
  if(key){const userContent=imageData?[{type:'text',text:`Read this uploaded ${file.name}. Extract dates and times for classes, homework, exams, jobs, appointments, or deadlines. Use Australia/Brisbane local dates. Return JSON only: {"events":[{"title":"...","kind":"events|classes|homework","date":"YYYY-MM-DD","startTime":"HH:MM or empty","endTime":"HH:MM or empty","notes":"..."}]}. Only include dates stated in the material; do not invent dates.`},{type:'image_url',image_url:{url:imageData}}]:`Uploaded file: ${file.name}\nToday in Australia/Brisbane: ${isoDay()}\nExtract dated schedule items (classes, homework, exams, jobs, appointments, deadlines). Return JSON only: {"events":[{"title":"...","kind":"events|classes|homework","date":"YYYY-MM-DD","startTime":"HH:MM or empty","endTime":"HH:MM or empty","notes":"..."}]}. Only include dates explicitly stated; convert DD/MM/YYYY to YYYY-MM-DD; do not invent dates.\n\n${text.slice(0,40000)}`;
    const response=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json',Authorization:`Bearer ${key}`},body:JSON.stringify({model:'gpt-4o-mini',response_format:{type:'json_object'},messages:[{role:'system',content:'You are Mayor Cleo, the Townsville master scheduler. Extract calendar events from user-provided material faithfully.'},{role:'user',content:userContent}]})});
    const payload=await response.json();if(!response.ok)throw new Error(payload.error?.message||'AI extraction failed.');const parsed=JSON.parse(payload.choices?.[0]?.message?.content||'{}');return (parsed.events||[]).map(x=>({...x,kind:['classes','homework'].includes(x.kind)?x.kind:'events',date:normaliseDate(x.date||''),startTime:x.startTime||'',endTime:x.endTime||'',notes:x.notes||`Extracted from ${file.name}`})).filter(x=>x.title&&x.date);
  }
  return heuristicEvents(text);
}
function openMaterialReview(events,source,aiUsed){materialProposal=events;$('#material-source').textContent=`${source} · ${events.length} dated item${events.length===1?'':'s'} found · ${aiUsed?'Mayor Cleo AI':'local date scan'}`;$('#material-events').innerHTML=events.length?events.map((x,i)=>`<article class="material-event-row"><label class="material-check"><input type="checkbox" data-material-select="${i}" checked><span>Add</span></label><input aria-label="Event title" data-material-field="title" data-index="${i}" value="${esc(x.title)}"><select aria-label="Event type" data-material-field="kind" data-index="${i}"><option value="events" ${x.kind==='events'?'selected':''}>Village event</option><option value="classes" ${x.kind==='classes'?'selected':''}>School class</option><option value="homework" ${x.kind==='homework'?'selected':''}>Homework / exam</option></select><input aria-label="Date" type="date" data-material-field="date" data-index="${i}" value="${esc(x.date)}"><input aria-label="Start time" type="time" data-material-field="startTime" data-index="${i}" value="${esc(x.startTime)}"><input aria-label="End time" type="time" data-material-field="endTime" data-index="${i}" value="${esc(x.endTime)}"><input aria-label="Notes" data-material-field="notes" data-index="${i}" value="${esc(x.notes)}"></article>`).join(''):empty('No dated items found. Try a clearer schedule or paste the dates into a text file.','⌕');$('#material-error').textContent='';$('#material-dialog').showModal();}

$('#material-input').addEventListener('change',async event=>{const files=[...event.target.files||[]];if(!files.length)return;const proposals=[];const usedAI=Boolean(localStorage.getItem('aitown-openai-key'));try{for(const file of files){if(file.name.toLowerCase().endsWith('.ics')){const raw=await file.text();for(const [,item] of raw.matchAll(/BEGIN:VEVENT([\s\S]*?)END:VEVENT/g)){const get=k=>item.match(new RegExp(`^${k}[^:]*:(.*)$`,'m'))?.[1]?.trim()||'';const dt=get('DTSTART'),date=dt.match(/^(\d{4})(\d{2})(\d{2})/)?.slice(1);const title=get('SUMMARY').replace(/^(Wash job|Class|Homework):\s*/,'');if(date&&title)proposals.push({title,date:`${date[0]}-${date[1]}-${date[2]}`,startTime:dt.length>=13?`${dt.slice(9,11)}:${dt.slice(11,13)}`:'',endTime:'',notes:`Imported from ${file.name}`,kind:/homework|due|exam/i.test(title)?'homework':/class|lesson|lecture/i.test(title)?'classes':'events'});}}else proposals.push(...await extractMaterial(file));}openMaterialReview(proposals,files.map(f=>f.name).join(', '),usedAI);}catch(error){showToast(error.message);$('#material-source').textContent='';openMaterialReview([],files.map(f=>f.name).join(', '),usedAI);$('#material-error').textContent=error.message;}finally{event.target.value='';}});
$('#material-dialog').addEventListener('click',event=>{if(event.target.id==='material-dialog'||event.target.closest('#material-close,#material-cancel'))$('#material-dialog').close();});
$('#material-form').addEventListener('submit',async event=>{event.preventDefault();const chosen=[];$('#material-events').querySelectorAll('[data-material-select]:checked').forEach(box=>{const i=Number(box.dataset.materialSelect),item={...materialProposal[i]};$('#material-events').querySelectorAll(`[data-index="${i}"]`).forEach(field=>item[field.dataset.materialField]=field.value);if(item.title&&item.date)chosen.push(item);});if(!chosen.length){$('#material-error').textContent='Select at least one dated item with a title and date.';return;}try{for(const item of chosen){const {kind,...fields}=item;await request(`/api/${kind}`,{method:'POST',body:JSON.stringify({...fields,status:kind==='homework'?'pending':'scheduled',subject:kind==='classes'?(item.subject||'Imported'):undefined})});}$('#material-dialog').close();activePage='calendar';await refresh();celebrate('+Study XP');showToast(`${chosen.length} item${chosen.length===1?'':'s'} added to Mayor Cleo’s calendar.`);}catch(error){$('#material-error').textContent=error.message;}});

function advanceSandboxDay(){if(!sandboxMode)return;sandboxDay=(sandboxDay+1)%14;const today=isoDay(sandboxDay);let completed=false;for(const j of state.jobs)if(j.status==='scheduled'&&j.date&&j.date<=today){j.status='completed';completed=true;}if(completed)celebrate('+AUD');localStorage.setItem(SANDBOX_KEY,JSON.stringify(state));}

refresh().catch(error => { content.innerHTML = `${pageHeading('Could not load ODY', 'The local server could not read its data store.', null)}<div class="panel">${empty(esc(error.message), '!')}</div>`; });
