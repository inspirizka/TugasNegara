(() => {
  const STORE_COUNT = 15;
  const STATUSES = ['Belum dimulai', 'Sedang berjalan', 'Selesai', 'Tidak ditagih'];
  const config = window.APP_CONFIG || {};
  const supabaseReady = Boolean(config.supabaseUrl && config.supabaseAnonKey && window.supabase);
  const db = supabaseReady ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey) : null;
  const $ = (id) => document.getElementById(id);
  let tasks = [];
  let selectedTask = null;
  let activeFilter = 'Semua';
  let approvalFilter = 'Semua';
  let approvalDirection = 'Semua';
  let approvalSearch = '';
  let approvals = [];
  let searchText = '';
  let toastTimer;

  const storeSeed = [
    ['2065', 'ST EG OL CIPUTAT'], ['2116', 'ST EG OL CILEDUG'], ['2130', 'ST EG OL DAAN MOGOT TNG'], ['2176', 'ST EG PANDEGLANG'],
    ['2189', 'ST EG RANGKASBITUNG'], ['2190', 'ST EG OL BINTARO TANGGERANG'], ['2204', 'ST EG PAMULANG TANGSEL'], ['2233', 'ST EG AHMAD YANI CILEGON'],
    ['2236', 'ST EG CIPONDOH TANGERANG'], ['2283', 'ST EG SERANG KOTA'], ['2440', 'EIGER Store Cisauk Banten'], ['2455', 'EIGER Store Serang Barat'],
    ['5074', 'SH EG TANGERANG CITY'], ['5185', 'EIGER Showroom Cilegon Center Mall'], ['7002', 'ST EG SERPONG']
  ];
  const initialStores = Array.from({ length: STORE_COUNT }, (_, i) => ({ id: `store-${String(i + 1).padStart(2, '0')}`, site_code: storeSeed[i][0], name: storeSeed[i][1] }));
  const demoTasks = [{ id: 'demo-task', name: 'Pembaruan materi promosi', created_at: new Date().toISOString(), assignments: initialStores.map((s) => ({ store_id: s.id, status: 'Belum dimulai', updated_at: new Date().toISOString(), store: s })) }];
  const demoApprovals = [];

  function showToast(message) {
    const node = $('toast'); node.textContent = message; node.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('show'), 2600);
  }
  function slug(value) { return value.toLowerCase().replaceAll(' ', '-'); }
  function formatDate(value) {
    if (!value) return '—';
    return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
  }
  function allAssignments() { return selectedTask?.assignments || []; }
  function countStatus(status) { return allAssignments().filter((a) => a.status === status).length; }
  function render() {
    const assignments = allAssignments();
    const all = tasks.flatMap((t) => t.assignments || []);
    const done = all.filter((a) => a.status === 'Selesai').length, progress = all.filter((a) => a.status === 'Sedang berjalan').length, pending = all.filter((a) => a.status === 'Belum dimulai').length;
    $('total-count').textContent = tasks.length; $('done-count').textContent = done; $('progress-count').textContent = progress; $('pending-count').textContent = pending;
    $('current-task-name').textContent = selectedTask?.name || 'Belum ada tugas';
    $('summary-text').textContent = `${done} dari ${STORE_COUNT} toko selesai`;
    const percent = Math.round(done / STORE_COUNT * 100); $('overall-progress').style.width = `${percent}%`; $('progress-percent').textContent = `${percent}%`;
    $('filter-all-count').textContent = assignments.length;
    $('task-tabs').innerHTML = tasks.map((t) => `<button class="task-tab ${t.id === selectedTask?.id ? 'active' : ''}" data-task="${escapeHtml(t.id)}">${escapeHtml(t.name)}</button>`).join('');
    $('task-tabs').querySelectorAll('[data-task]').forEach((button) => button.addEventListener('click', () => { selectedTask = tasks.find((task) => task.id === button.dataset.task); activeFilter = 'Semua'; render(); }));
    const filtered = assignments.filter((a) => (activeFilter === 'Semua' || a.status === activeFilter) && a.store.name.toLowerCase().includes(searchText));
    $('empty-state').hidden = tasks.length > 0;
    $('store-rows').innerHTML = filtered.map((a, i) => `<tr><td><div class="store-name"><span class="store-avatar">${String(i + 1).padStart(2, '0')}</span>${a.store.site_code ? `<small class="site-code">${escapeHtml(a.store.site_code)}</small>` : ''}${escapeHtml(a.store.name)}</div></td><td><select aria-label="Status ${escapeHtml(a.store.name)}" class="status-select ${slug(a.status)}" data-assignment="${escapeHtml(a.id)}">${STATUSES.map((status) => `<option ${a.status === status ? 'selected' : ''}>${status}</option>`).join('')}</select></td><td class="updated">${formatDate(a.updated_at)}</td><td><button class="row-menu" aria-label="Opsi">···</button></td></tr>`).join('');
    $('store-rows').querySelectorAll('[data-assignment]').forEach((select) => select.addEventListener('change', () => updateStatus(select.dataset.assignment, select.value)));
    $('showing-count').textContent = `Menampilkan ${filtered.length} dari ${STORE_COUNT} toko`;
    document.querySelectorAll('.filter').forEach((button) => button.classList.toggle('active', button.dataset.filter === activeFilter));
    renderApprovals();
  }
  function renderApprovals() {
    const filtered = approvals.filter((a) => (approvalFilter === 'Semua' || a.status === approvalFilter) && (approvalDirection === 'Semua' || (a.direction || 'Masuk') === approvalDirection) && `${a.store_name} ${a.requester_name} ${a.request_detail}`.toLowerCase().includes(approvalSearch));
    $('approval-rows').innerHTML = filtered.map((a) => `<tr><td><div class="store-name"><span class="store-avatar">✓</span>${escapeHtml(a.store_name)}${a.site_code ? ` <small>${escapeHtml(a.site_code)}</small>` : ''}</div></td><td>${escapeHtml(a.requester_name)}</td><td class="updated">${formatDate(a.requested_at)}</td><td><select class="status-select ${slug(a.status)}" data-approval="${escapeHtml(a.id)}" aria-label="Status approval">${['Menunggu','Disetujui','Ditolak'].map((s) => `<option ${a.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></td><td>${escapeHtml(a.priority || 'Medium')}</td><td class="approval-detail">${a.request_link ? `<a href="${escapeHtml(a.request_link)}" target="_blank" rel="noreferrer">${escapeHtml(a.request_detail)} ↗</a>` : escapeHtml(a.request_detail)}</td><td><button class="row-menu" aria-label="Opsi">···</button></td></tr>`).join('');
    $('approval-count').textContent = `${filtered.length} pengajuan`;
    $('approval-rows').querySelectorAll('[data-approval]').forEach((select) => select.addEventListener('change', () => updateApproval(select.dataset.approval, select.value)));
  }
  function escapeHtml(value) { const node = document.createElement('span'); node.textContent = value; return node.innerHTML; }
  async function loadData() {
    if (!db) {
      tasks = JSON.parse(localStorage.getItem('pantautoko.tasks') || 'null') || demoTasks;
      tasks.forEach((task) => { task.assignments = (task.assignments || []).filter((a) => initialStores.some((s) => s.id === a.store_id)).map((a) => { a.store = initialStores.find((s) => s.id === a.store_id); return a; }); });
      approvals = JSON.parse(localStorage.getItem('pantautoko.approvals') || '[]') || demoApprovals;
      if (!localStorage.getItem('pantautoko.tasks')) localStorage.setItem('pantautoko.tasks', JSON.stringify(tasks));
      selectedTask = tasks[0] || null; render(); return;
    }
    try {
      const [{ data: storeRows, error: storeError }, { data: taskRows, error: taskError }, { data: approvalRows, error: approvalError }] = await Promise.all([db.from('stores').select('*').order('name'), db.from('tasks').select('*').order('created_at', { ascending: false }), db.from('approvals').select('*').order('requested_at', { ascending: false })]);
      if (storeError) throw storeError; if (taskError) throw taskError;
      if (approvalError) throw approvalError;
      if (!storeRows.length) throw new Error('Belum ada data toko. Jalankan schema.sql di Supabase.');
      const { data: assignments, error: assignmentError } = taskRows.length ? await db.from('task_assignments').select('*, store:stores(*)').in('task_id', taskRows.map((task) => task.id)) : { data: [], error: null };
      if (assignmentError) throw assignmentError;
      tasks = taskRows.map((task) => ({ ...task, assignments: (assignments || []).filter((a) => a.task_id === task.id) }));
      approvals = approvalRows || []; selectedTask = tasks[0] || null; render();
    } catch (error) { showToast(`Gagal memuat data: ${error.message}`); }
  }
  async function addTask(name) {
    const task = { id: crypto.randomUUID(), name, created_at: new Date().toISOString(), assignments: [] };
    if (db) {
      const { data, error } = await db.from('tasks').insert({ name }).select().single();
      if (error) return showToast(`Tugas gagal dibuat: ${error.message}`);
      task.id = data.id; task.created_at = data.created_at;
      const { data: stores, error: storeError } = await db.from('stores').select('id, name');
      if (storeError) return showToast(`Tugas dibuat, tetapi data toko gagal dibaca: ${storeError.message}`);
      const { data: created, error: assignError } = await db.from('task_assignments').insert(stores.map((store) => ({ task_id: task.id, store_id: store.id, status: 'Belum dimulai' }))).select('*, store:stores(*)');
      if (assignError) return showToast(`Tugas dibuat, tetapi status toko gagal dibuat: ${assignError.message}`);
      task.assignments = created;
    } else {
      task.assignments = initialStores.map((store) => ({ id: crypto.randomUUID(), store, store_id: store.id, status: 'Belum dimulai', updated_at: task.created_at }));
    }
    tasks.unshift(task); selectedTask = task; activeFilter = 'Semua'; persistDemo(); render(); showToast('Tugas baru berhasil dibuat.');
  }
  async function updateStatus(assignmentId, status) {
    const assignment = allAssignments().find((a) => a.id === assignmentId); if (!assignment) return;
    const before = assignment.status; assignment.status = status; assignment.updated_at = new Date().toISOString(); render();
    if (db) {
      const { error } = await db.from('task_assignments').update({ status: status, updated_at: assignment.updated_at }).eq('id', assignmentId);
      if (error) { assignment.status = before; render(); showToast(`Status gagal disimpan: ${error.message}`); }
    } else { persistDemo(); showToast('Status toko berhasil diperbarui.'); }
  }
  async function updateApproval(id, status) {
    const a = approvals.find((item) => item.id === id); if (!a) return;
    const old = a.status, oldDate = a.decided_at; a.status = status; a.decided_at = status === 'Menunggu' ? null : new Date().toISOString(); renderApprovals();
    if (db) { const { error } = await db.from('approvals').update({ status, decided_at: a.decided_at }).eq('id', id); if (error) { a.status = old; a.decided_at = oldDate; renderApprovals(); return showToast(`Approval gagal disimpan: ${error.message}`); } }
    else localStorage.setItem('pantautoko.approvals', JSON.stringify(approvals));
    showToast('Status approval diperbarui.');
  }
  async function addApproval(storeName, requester, detail, link, direction) {
    const approval = { store_name: storeName, requester_name: requester, request_detail: detail, request_link: link || null, priority: 'Medium', status: direction === 'Masuk' ? 'Menunggu' : 'Disetujui', direction, decided_at: direction === 'Masuk' ? null : new Date().toISOString() };
    if (db) { const { data, error } = await db.from('approvals').insert(approval).select().single(); if (error) return showToast(`Pengajuan gagal disimpan: ${error.message}`); approvals.unshift(data); }
    else { approvals.unshift({ ...approval, id: crypto.randomUUID(), requested_at: new Date().toISOString() }); localStorage.setItem('pantautoko.approvals', JSON.stringify(approvals)); }
    renderApprovals(); showToast('Pengajuan berhasil dicatat.');
  }
  function persistDemo() { if (!db) localStorage.setItem('pantautoko.tasks', JSON.stringify(tasks)); }
  function openDialog() { $('task-dialog').showModal(); $('task-name').focus(); }

  const validSiteCodes = new Set(storeSeed.map(([code]) => code));
  function openDashboard() {
    $('access-gate').hidden = true;
    $('app-shell').hidden = false;
    loadData();
  }
  $('today').textContent = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  $('access-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const code = $('site-code-input').value.trim();
    if (!validSiteCodes.has(code)) { $('access-error').textContent = 'Kode site tidak dikenali. Periksa kembali kode toko Anda.'; return; }
    sessionStorage.setItem('pantautoko.siteAccess', code);
    $('access-error').textContent = '';
    openDashboard();
  });
  $('new-task').addEventListener('click', openDialog); $('mobile-new').addEventListener('click', openDialog); $('empty-create').addEventListener('click', openDialog);
  $('close-dialog').addEventListener('click', () => $('task-dialog').close()); $('cancel-dialog').addEventListener('click', () => $('task-dialog').close());
  $('task-form').addEventListener('submit', async (event) => { event.preventDefault(); const name = $('task-name').value.trim(); if (!name) return; await addTask(name); $('task-form').reset(); $('task-dialog').close(); });
  $('filter-tabs').addEventListener('click', (event) => { const button = event.target.closest('[data-filter]'); if (button) { activeFilter = button.dataset.filter; render(); } });
  $('search').addEventListener('input', (event) => { searchText = event.target.value.trim().toLowerCase(); render(); });
  $('refresh-button').addEventListener('click', loadData);
  $('new-approval').addEventListener('click', () => $('approval-dialog').showModal());
  $('close-approval').addEventListener('click', () => $('approval-dialog').close()); $('cancel-approval').addEventListener('click', () => $('approval-dialog').close());
  $('approval-form').addEventListener('submit', async (event) => { event.preventDefault(); await addApproval($('approval-store').value.trim(), $('approval-requester').value.trim(), $('approval-detail').value.trim(), $('approval-link').value.trim(), $('approval-direction').value); $('approval-form').reset(); $('approval-dialog').close(); });
  $('approval-filters').addEventListener('click', (event) => { const button = event.target.closest('[data-filter], [data-direction]'); if (button) { if (button.dataset.filter) { approvalFilter = button.dataset.filter; approvalDirection = 'Semua'; } else { approvalDirection = button.dataset.direction; approvalFilter = 'Semua'; } renderApprovals(); $('approval-filters').querySelectorAll('.filter').forEach((b) => b.classList.toggle('active', b === button)); } });
  $('approval-search').addEventListener('input', (event) => { approvalSearch = event.target.value.toLowerCase().trim(); renderApprovals(); });
  document.querySelectorAll('[data-view]').forEach((link) => link.addEventListener('click', (event) => { event.preventDefault(); const approval = link.dataset.view === 'approval'; $('approval-section').hidden = !approval; document.querySelector('.task-panel:not(.approval-panel)').hidden = approval; document.querySelectorAll('[data-view]').forEach((item) => item.classList.toggle('active', item === link)); }));
  if (validSiteCodes.has(sessionStorage.getItem('pantautoko.siteAccess') || '')) openDashboard();
})();
