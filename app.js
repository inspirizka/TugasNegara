(() => {
  const STORE_COUNT = 15;
  const STATUSES = ['Belum dimulai', 'Sedang berjalan', 'Selesai', 'Tidak ditagih'];
  const config = window.APP_CONFIG || {};
  const supabaseReady = Boolean(config.supabaseUrl && config.supabaseAnonKey && window.supabase);
  const db = supabaseReady ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey) : null;
  const $ = (id) => document.getElementById(id);
  let tasks = [];
  let stores = [];
  let managedProfiles = [];
  let selectedTask = null;
  let activeFilter = 'Semua';
  let approvalFilter = 'Semua';
  let approvalDirection = 'Semua';
  let approvalSearch = '';
  let approvals = [];
  let searchText = '';
  let toastTimer;
  let currentProfile = null;

  const storeSeed = [
    ['2065', 'ST EG OL CIPUTAT'], ['2116', 'ST EG OL CILEDUG'], ['2130', 'ST EG OL DAAN MOGOT TNG'], ['2176', 'ST EG PANDEGLANG'],
    ['2189', 'ST EG RANGKASBITUNG'], ['2190', 'ST EG OL BINTARO TANGGERANG'], ['2204', 'ST EG PAMULANG TANGSEL'], ['2233', 'ST EG AHMAD YANI CILEGON'],
    ['2236', 'ST EG CIPONDOH TANGERANG'], ['2283', 'ST EG SERANG KOTA'], ['2440', 'EIGER Store Cisauk Banten'], ['2455', 'EIGER Store Serang Barat'],
    ['5074', 'SH EG TANGERANG CITY'], ['5185', 'EIGER Showroom Cilegon Center Mall'], ['7002', 'ST EG SERPONG']
  ];
  const initialStores = Array.from({ length: STORE_COUNT }, (_, i) => ({ id: `store-${String(i + 1).padStart(2, '0')}`, site_code: storeSeed[i][0], name: storeSeed[i][1] }));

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
  function scopedAssignments(assignments) {
    return currentProfile?.role === 'SUPERADMIN' ? assignments : assignments.filter((a) => a.store_id === currentProfile?.store?.id);
  }
  function renderMatrix() {
    const orderedStores = [...stores].sort((a, b) => Number(a.site_code) - Number(b.site_code));
    $('matrix-head').innerHTML = `<tr><th>LIST TUGAS</th>${orderedStores.map((store) => `<th title="${escapeHtml(store.name)}"><span class="matrix-site-code">${escapeHtml(store.site_code || '')}</span>${escapeHtml(store.name)}</th>`).join('')}</tr>`;
    $('matrix-rows').innerHTML = tasks.map((task) => {
      const byStore = new Map((task.assignments || []).map((assignment) => [assignment.store_id, assignment]));
      return `<tr><th scope="row">${escapeHtml(task.name)}</th>${orderedStores.map((store) => {
        const assignment = byStore.get(store.id);
        return `<td>${assignment ? `<span class="matrix-status ${slug(assignment.status)}" title="${escapeHtml(store.name)}: ${escapeHtml(assignment.status)}">${escapeHtml(assignment.status)}</span>` : '<span class="matrix-missing">—</span>'}</td>`;
      }).join('')}</tr>`;
    }).join('');
    $('matrix-empty').hidden = tasks.length > 0;
    $('matrix-count').textContent = `${tasks.length} tugas · ${orderedStores.length} toko`;
  }
  function renderUserManagement() {
    if (currentProfile?.role !== 'SUPERADMIN') return;
    const orderedStores = [...stores].sort((a, b) => Number(a.site_code) - Number(b.site_code));
    $('user-rows').innerHTML = orderedStores.map((store) => {
      const account = managedProfiles.find((profile) => profile.site_code === store.site_code && profile.role === 'STORE');
      const actions = !account
        ? `<button class="outline-button" data-user-action="create" data-site="${escapeHtml(store.site_code)}">＋ Buat login</button>`
        : `<div class="user-actions"><button class="outline-button" data-user-action="password" data-user="${escapeHtml(account.user_id)}">Atur sandi</button><button class="outline-button" data-user-action="suspend" data-user="${escapeHtml(account.user_id)}">${account.suspended_at ? 'Aktifkan' : 'Suspend'}</button><button class="outline-button danger-button" data-user-action="delete" data-user="${escapeHtml(account.user_id)}">Hapus</button></div>`;
      return `<tr><td>${escapeHtml(store.site_code)}</td><td>${escapeHtml(store.name)}</td><td><span class="account-state ${!account ? 'missing' : account.suspended_at ? 'suspended' : 'active'}">${!account ? 'Belum dibuat' : account.suspended_at ? 'Ditangguhkan' : 'Aktif'}</span></td><td class="updated">${account?.password_updated_at ? formatDate(account.password_updated_at) : '—'}</td><td>${actions}</td></tr>`;
    }).join('');
    $('user-account-count').textContent = `${managedProfiles.filter((profile) => profile.role === 'STORE').length} dari ${orderedStores.length} akun toko terdaftar`;
  }
  function render() {
    const assignments = allAssignments();
    const all = tasks.flatMap((t) => t.assignments || []);
    const done = all.filter((a) => a.status === 'Selesai').length, progress = all.filter((a) => a.status === 'Sedang berjalan').length, pending = all.filter((a) => a.status === 'Belum dimulai').length;
    $('total-count').textContent = tasks.length; $('done-count').textContent = done; $('progress-count').textContent = progress; $('pending-count').textContent = pending;
    $('current-task-name').textContent = selectedTask?.name || 'Belum ada tugas';
    const scopedCurrentAssignments = scopedAssignments(assignments);
    const scopedDone = scopedCurrentAssignments.filter((a) => a.status === 'Selesai').length;
    const visibleStoreCount = currentProfile?.role === 'SUPERADMIN' ? stores.length : 1;
    $('summary-text').textContent = `${scopedDone} dari ${visibleStoreCount} toko selesai`;
    const percent = Math.round(scopedDone / Math.max(visibleStoreCount, 1) * 100); $('overall-progress').style.width = `${percent}%`; $('progress-percent').textContent = `${percent}%`;
    $('filter-all-count').textContent = scopedCurrentAssignments.length;
    $('task-tabs').innerHTML = tasks.map((t) => `<button class="task-tab ${t.id === selectedTask?.id ? 'active' : ''}" data-task="${escapeHtml(t.id)}">${escapeHtml(t.name)}</button>`).join('');
    $('task-tabs').querySelectorAll('[data-task]').forEach((button) => button.addEventListener('click', () => { selectedTask = tasks.find((task) => task.id === button.dataset.task); activeFilter = 'Semua'; render(); }));
    const filtered = scopedCurrentAssignments.filter((a) => (activeFilter === 'Semua' || a.status === activeFilter) && a.store.name.toLowerCase().includes(searchText));
    $('empty-state').hidden = tasks.length > 0 || currentProfile?.role !== 'SUPERADMIN';
    $('new-task').hidden = currentProfile?.role !== 'SUPERADMIN';
    $('mobile-new').hidden = currentProfile?.role !== 'SUPERADMIN';
    $('store-rows').innerHTML = filtered.map((a, i) => `<tr><td><div class="store-name"><span class="store-avatar">${String(i + 1).padStart(2, '0')}</span>${a.store.site_code ? `<small class="site-code">${escapeHtml(a.store.site_code)}</small>` : ''}${escapeHtml(a.store.name)}</div></td><td><select aria-label="Status ${escapeHtml(a.store.name)}" class="status-select ${slug(a.status)}" data-assignment="${escapeHtml(a.id)}">${STATUSES.map((status) => `<option ${a.status === status ? 'selected' : ''}>${status}</option>`).join('')}</select></td><td class="updated">${formatDate(a.updated_at)}</td><td><button class="row-menu" aria-label="Opsi">···</button></td></tr>`).join('');
    $('store-rows').querySelectorAll('[data-assignment]').forEach((select) => select.addEventListener('change', () => updateStatus(select.dataset.assignment, select.value)));
    $('showing-count').textContent = `Menampilkan ${filtered.length} dari ${scopedCurrentAssignments.length} toko yang dapat dikelola`;
    document.querySelectorAll('.filter').forEach((button) => button.classList.toggle('active', button.dataset.filter === activeFilter));
    renderMatrix(); renderApprovals(); renderUserManagement();
  }
  function renderApprovals() {
    const filtered = approvals.filter((a) => (approvalFilter === 'Semua' || a.status === approvalFilter) && (approvalDirection === 'Semua' || (a.direction || 'Masuk') === approvalDirection) && `${a.store_name} ${a.requester_name} ${a.request_detail}`.toLowerCase().includes(approvalSearch));
    $('approval-rows').innerHTML = filtered.map((a) => `<tr><td><div class="store-name"><span class="store-avatar">✓</span>${escapeHtml(a.store_name)}${a.site_code ? ` <small>${escapeHtml(a.site_code)}</small>` : ''}</div></td><td>${escapeHtml(a.requester_name)}</td><td class="updated">${formatDate(a.requested_at)}</td><td>${currentProfile?.role === 'SUPERADMIN' ? `<select class="status-select ${slug(a.status)}" data-approval="${escapeHtml(a.id)}" aria-label="Status approval">${['Menunggu','Disetujui','Ditolak'].map((s) => `<option ${a.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>` : `<span class="status-select ${slug(a.status)}">${escapeHtml(a.status)}</span>`}</td><td>${escapeHtml(a.priority || 'Medium')}</td><td class="approval-detail">${a.request_link ? `<a href="${escapeHtml(a.request_link)}" target="_blank" rel="noreferrer">${escapeHtml(a.request_detail)} ↗</a>` : escapeHtml(a.request_detail)}</td><td></td></tr>`).join('');
    $('approval-count').textContent = `${filtered.length} pengajuan`;
    $('new-approval').hidden = currentProfile?.role === 'SUPERADMIN';
    $('approval-rows').querySelectorAll('[data-approval]').forEach((select) => select.addEventListener('change', () => updateApproval(select.dataset.approval, select.value)));
  }
  function escapeHtml(value) { const node = document.createElement('span'); node.textContent = value; return node.innerHTML; }
  async function loadData() {
    if (!db || !currentProfile) return false;
    try {
      const profilesQuery = currentProfile.role === 'SUPERADMIN'
        ? db.functions.invoke('manage-site-user', { body: { action: 'list' } }).then(({ data, error }) => ({ data: data?.accounts || [], error }))
        : Promise.resolve({ data: [], error: null });
      const [{ data: storeRows, error: storeError }, { data: taskRows, error: taskError }, { data: approvalRows, error: approvalError }, { data: profileRows, error: profileError }] = await Promise.all([db.from('stores').select('*').order('site_code'), db.from('tasks').select('*').order('created_at', { ascending: false }), db.from('approvals').select('*').order('requested_at', { ascending: false }), profilesQuery]);
      if (storeError) throw storeError; if (taskError) throw taskError;
      if (approvalError) throw approvalError;
      if (profileError) throw profileError;
      if (!storeRows.length) throw new Error('Data toko belum tersedia. Periksa pengaturan database Supabase.');
      const { data: assignments, error: assignmentError } = taskRows.length ? await db.from('task_assignments').select('*, store:stores(*)').in('task_id', taskRows.map((task) => task.id)) : { data: [], error: null };
      if (assignmentError) throw assignmentError;
      stores = storeRows || [];
      managedProfiles = profileRows || [];
      tasks = taskRows.map((task) => ({ ...task, assignments: (assignments || []).filter((a) => a.task_id === task.id) }));
      approvals = approvalRows || []; selectedTask = tasks[0] || null; render();
      return true;
    } catch (error) { showToast(`Gagal memuat data: ${error.message}`); return false; }
  }
  async function addTask(name) {
    if (currentProfile?.role !== 'SUPERADMIN') return showToast('Hanya SUPERADMIN yang dapat membuat tugas.');
    const task = { id: crypto.randomUUID(), name, created_at: new Date().toISOString(), assignments: [] };
    if (db) {
      const { data, error } = await db.from('tasks').insert({ name }).select().single();
      if (error) return showToast(`Tugas gagal dibuat: ${error.message}`);
      task.id = data.id; task.created_at = data.created_at;
      const { data: storeRows, error: storeError } = await db.from('stores').select('id, name');
      if (storeError) return showToast(`Tugas dibuat, tetapi data toko gagal dibaca: ${storeError.message}`);
      const { data: created, error: assignError } = await db.from('task_assignments').insert(storeRows.map((store) => ({ task_id: task.id, store_id: store.id, status: 'Belum dimulai' }))).select('*, store:stores(*)');
      if (assignError) return showToast(`Tugas dibuat, tetapi status toko gagal dibuat: ${assignError.message}`);
      task.assignments = created;
    }
    tasks.unshift(task); selectedTask = task; activeFilter = 'Semua'; render(); showToast('Tugas baru berhasil dibuat.');
  }
  async function updateStatus(assignmentId, status) {
    const assignment = allAssignments().find((a) => a.id === assignmentId); if (!assignment) return;
    const before = assignment.status; assignment.status = status; assignment.updated_at = new Date().toISOString(); render();
    if (db) {
      const { error } = await db.from('task_assignments').update({ status: status, updated_at: assignment.updated_at }).eq('id', assignmentId);
      if (error) { assignment.status = before; render(); showToast(`Status gagal disimpan: ${error.message}`); }
    } else showToast('Koneksi database tidak tersedia.');
  }
  async function updateApproval(id, status) {
    const a = approvals.find((item) => item.id === id); if (!a) return;
    const old = a.status, oldDate = a.decided_at; a.status = status; a.decided_at = status === 'Menunggu' ? null : new Date().toISOString(); renderApprovals();
    if (db) { const { error } = await db.from('approvals').update({ status, decided_at: a.decided_at }).eq('id', id); if (error) { a.status = old; a.decided_at = oldDate; renderApprovals(); return showToast(`Approval gagal disimpan: ${error.message}`); } }
    else showToast('Koneksi database tidak tersedia.');
    showToast('Status approval diperbarui.');
  }
  async function addApproval(storeName, requester, detail, link, direction) {
    const approval = { site_code: currentProfile?.site_code, store_name: storeName, requester_name: requester, request_detail: detail, request_link: link || null, priority: 'Medium', status: direction === 'Masuk' ? 'Menunggu' : 'Disetujui', direction, decided_at: direction === 'Masuk' ? null : new Date().toISOString() };
    if (!db || !currentProfile) return showToast('Koneksi database tidak tersedia.');
    const { data, error } = await db.from('approvals').insert(approval).select().single(); if (error) return showToast(`Pengajuan gagal disimpan: ${error.message}`); approvals.unshift(data);
    renderApprovals(); showToast('Pengajuan berhasil dicatat.');
  }
  function openDialog() { $('task-dialog').showModal(); $('task-name').focus(); }
  let userDialogMode = 'create';
  let userDialogTarget = '';
  function openSiteUserDialog(siteCode, mode) {
    if (currentProfile?.role !== 'SUPERADMIN') return;
    userDialogMode = mode; userDialogTarget = '';
    const account = mode === 'password' ? managedProfiles.find((profile) => profile.user_id === siteCode) : null;
    const availableStores = mode === 'create'
      ? stores.filter((store) => !managedProfiles.some((profile) => profile.site_code === store.site_code && profile.role === 'STORE'))
      : stores.filter((store) => store.site_code === account?.site_code);
    $('site-user-select').innerHTML = availableStores.map((store) => `<option value="${escapeHtml(store.site_code)}">${escapeHtml(store.site_code)} · ${escapeHtml(store.name)}</option>`).join('');
    $('site-user-select').disabled = mode === 'password';
    if (mode === 'create' && siteCode) $('site-user-select').value = siteCode;
    if (mode === 'password' && account) userDialogTarget = account.user_id;
    $('site-user-dialog-title').textContent = mode === 'create' ? 'Buat login toko' : 'Atur ulang kata sandi';
    $('save-site-user').textContent = mode === 'create' ? 'Buat akun' : 'Simpan kata sandi';
    $('site-user-password').value = ''; $('site-user-error').textContent = '';
    $('site-user-dialog').showModal(); $('site-user-password').focus();
  }
  async function callUserManager(body) {
    if (currentProfile?.role !== 'SUPERADMIN') return showToast('Menu ini hanya untuk SUPERADMIN.');
    const { error } = await db.functions.invoke('manage-site-user', { body });
    if (error) throw error;
    if (!await loadData()) throw new Error('Aksi server selesai, tetapi daftar gagal diperbarui. Klik Segarkan dan periksa pesan error.');
  }

  function openDashboard() {
    $('access-gate').hidden = true;
    $('app-shell').hidden = false;
    loadData();
  }
  $('today').textContent = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  async function finishLogin(user) {
    const { data: profileData, error: profileError } = await db.from('profiles').select('user_id, site_code, role, store:stores(id, name, site_code)').eq('user_id', user.id).single();
    if (profileError || !profileData) { await db.auth.signOut(); $('access-error').textContent = 'Akun belum memiliki profil akses. Siapkan akun di Supabase terlebih dahulu.'; return; }
    currentProfile = profileData;
    const isAdmin = currentProfile.role === 'SUPERADMIN';
    $('users-nav').hidden = !isAdmin;
    $('approval-direction').value = isAdmin ? 'Diberikan' : 'Masuk';
    $('approval-direction').disabled = !isAdmin;
    $('profile-name').textContent = isAdmin ? 'SUPERADMIN' : (currentProfile.store?.name || currentProfile.site_code);
    $('profile-role').textContent = isAdmin ? 'Akses semua toko' : `Site ${currentProfile.site_code}`;
    $('welcome-title').innerHTML = `Halo, ${escapeHtml(isAdmin ? 'SUPERADMIN' : (currentProfile.store?.name || currentProfile.site_code))} <span>👋</span>`;
    $('access-error').textContent = ''; $('site-password').value = '';
    openDashboard();
  }
  $('access-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!db) { $('access-error').textContent = 'Koneksi Supabase belum dikonfigurasi.'; return; }
    const loginId = $('site-code-input').value.trim();
    let email;
    if (loginId.includes('@')) {
      email = loginId.toLowerCase();
      if (!['rizka.auliarahman1992@gmail.com', 'superadmin@pantautoko.invalid'].includes(email)) {
        $('access-error').textContent = 'Akun toko masuk dengan kode site, misalnya 2065. Email hanya untuk SUPERADMIN.'; return;
      }
    } else if (loginId.toUpperCase() === 'SUPERADMIN') {
      email = 'superadmin@pantautoko.invalid';
    } else if (/^\d{3,8}$/.test(loginId)) {
      email = `site-${loginId}@pantautoko.invalid`;
    } else {
      $('access-error').textContent = 'Masukkan kode site angka untuk toko, atau email SUPERADMIN.'; return;
    }
    const { data, error } = await db.auth.signInWithPassword({ email, password: $('site-password').value });
    if (error) { $('access-error').textContent = 'ID/kata sandi salah atau akun belum disiapkan di Supabase.'; return; }
    await finishLogin(data.user);
  });
  $('sign-out').addEventListener('click', async () => { if (db) await db.auth.signOut(); currentProfile = null; tasks = []; stores = []; managedProfiles = []; approvals = []; $('users-nav').hidden = true; $('app-shell').hidden = true; $('access-gate').hidden = false; $('site-code-input').value = ''; $('site-password').value = ''; });
  $('new-task').addEventListener('click', openDialog); $('mobile-new').addEventListener('click', openDialog); $('empty-create').addEventListener('click', openDialog);
  $('close-dialog').addEventListener('click', () => $('task-dialog').close()); $('cancel-dialog').addEventListener('click', () => $('task-dialog').close());
  $('task-form').addEventListener('submit', async (event) => { event.preventDefault(); const name = $('task-name').value.trim(); if (!name) return; await addTask(name); $('task-form').reset(); $('task-dialog').close(); });
  $('filter-tabs').addEventListener('click', (event) => { const button = event.target.closest('[data-filter]'); if (button) { activeFilter = button.dataset.filter; render(); } });
  $('search').addEventListener('input', (event) => { searchText = event.target.value.trim().toLowerCase(); render(); });
  $('refresh-button').addEventListener('click', loadData);
  $('matrix-refresh').addEventListener('click', loadData);
  $('users-refresh').addEventListener('click', loadData);
  $('user-rows').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-user-action]'); if (!button) return;
    const action = button.dataset.userAction;
    if (action === 'create' || action === 'password') return openSiteUserDialog(action === 'create' ? button.dataset.site : button.dataset.user, action);
    const account = managedProfiles.find((profile) => profile.user_id === button.dataset.user); if (!account) return;
    if (action === 'suspend') {
      const suspend = !account.suspended_at;
      if (!window.confirm(`${suspend ? 'Tangguhkan' : 'Aktifkan kembali'} login toko ${account.site_code}?`)) return;
      try { await callUserManager({ action: 'suspend', user_id: account.user_id, suspended: suspend }); showToast(suspend ? 'Login toko ditangguhkan.' : 'Login toko diaktifkan kembali.'); }
      catch (error) { showToast(`Perubahan gagal: ${error.message}`); }
    }
    if (action === 'delete') {
      if (!window.confirm(`Hapus akun login toko ${account.site_code}? Akun tidak dapat dipulihkan; data tugas toko tetap disimpan.`)) return;
      try { await callUserManager({ action: 'delete', user_id: account.user_id }); showToast('Akun login toko dihapus.'); }
      catch (error) { showToast(`Akun gagal dihapus: ${error.message}`); }
    }
  });
  $('close-site-user').addEventListener('click', () => $('site-user-dialog').close());
  $('cancel-site-user').addEventListener('click', () => $('site-user-dialog').close());
  $('site-user-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (currentProfile?.role !== 'SUPERADMIN') return;
    const password = $('site-user-password').value;
    const body = userDialogMode === 'create'
      ? { action: 'create', site_code: $('site-user-select').value, password }
      : { action: 'password', user_id: userDialogTarget, password };
    try {
      await callUserManager(body); $('site-user-dialog').close(); $('site-user-form').reset();
      showToast(userDialogMode === 'create' ? 'Akun login toko dibuat.' : 'Kata sandi berhasil diatur ulang.');
    } catch (error) { $('site-user-error').textContent = `Gagal menyimpan: ${error.message}`; }
  });
  $('new-approval').addEventListener('click', () => $('approval-dialog').showModal());
  $('close-approval').addEventListener('click', () => $('approval-dialog').close()); $('cancel-approval').addEventListener('click', () => $('approval-dialog').close());
  $('approval-form').addEventListener('submit', async (event) => { event.preventDefault(); await addApproval($('approval-store').value.trim(), $('approval-requester').value.trim(), $('approval-detail').value.trim(), $('approval-link').value.trim(), $('approval-direction').value); $('approval-form').reset(); $('approval-dialog').close(); });
  $('approval-filters').addEventListener('click', (event) => { const button = event.target.closest('[data-filter], [data-direction]'); if (button) { if (button.dataset.filter) { approvalFilter = button.dataset.filter; approvalDirection = 'Semua'; } else { approvalDirection = button.dataset.direction; approvalFilter = 'Semua'; } renderApprovals(); $('approval-filters').querySelectorAll('.filter').forEach((b) => b.classList.toggle('active', b === button)); } });
  $('approval-search').addEventListener('input', (event) => { approvalSearch = event.target.value.toLowerCase().trim(); renderApprovals(); });
  document.querySelectorAll('[data-view]').forEach((link) => link.addEventListener('click', (event) => {
    event.preventDefault(); const view = link.dataset.view;
    $('helicopter-section').hidden = view !== 'helicopter'; $('task-section').hidden = view !== 'tasks'; $('approval-section').hidden = view !== 'approval'; $('user-section').hidden = view !== 'users' || currentProfile?.role !== 'SUPERADMIN';
    document.querySelectorAll('[data-view]').forEach((item) => item.classList.toggle('active', item === link));
  }));
  if (db) db.auth.getSession().then(async ({ data }) => { if (data.session) await finishLogin(data.session.user); });
})();
