/* ============================================================
   ToDoFlow — Vanilla JS Application Logic
   Modular: State, Storage, Render, Tasks, UI, Pomodoro, Utils
   ============================================================ */

(() => {
  'use strict';

  /* ---------- Constants ---------- */
  const STORAGE_KEYS = {
    tasks: 'todoflow:tasks',
    settings: 'todoflow:settings',
    streak: 'todoflow:streak',
  };

  const DEFAULT_CATEGORIES = [
    { id: 'personal', name: 'Personal', color: '#6366f1' },
    { id: 'work', name: 'Work', color: '#0ea5e9' },
    { id: 'study', name: 'Study', color: '#10b981' },
    { id: 'shopping', name: 'Shopping', color: '#f59e0b' },
    { id: 'health', name: 'Health', color: '#ef4444' },
  ];

  const PRIORITY_ORDER = { high: 3, medium: 2, low: 1 };
  const PRIORITY_LABELS = { high: '🔴 High', medium: '🟡 Medium', low: '🟢 Low' };

  const QUOTES = [
    'Small progress is still progress.',
    'Done is better than perfect.',
    'Focus on progress, not perfection.',
    'Your future is created by what you do today.',
    'Discipline is the bridge between goals and accomplishment.',
    'You don\'t have to be great to start, but you have to start to be great.',
    'The secret of getting ahead is getting started.',
    'Productivity is never an accident. It is always the result of a commitment to excellence.',
    'Do something today that your future self will thank you for.',
    'A year from now you may wish you had started today.',
  ];

  /* ---------- State ---------- */
  let state = {
    tasks: [],
    categories: [...DEFAULT_CATEGORIES],
    settings: {
      theme: 'light',
      accent: '#6366f1',
      cardStyle: 'glass',
      compact: false,
    },
    filter: 'all',
    sort: 'created',
    search: '',
    editingId: null,
    selectedEmoji: '',
  };

  let confirmCallback = null;
  let pomodoroTimer = null;

  /* ---------- Storage ---------- */
  const Storage = {
    load() {
      try {
        const tasks = JSON.parse(localStorage.getItem(STORAGE_KEYS.tasks) || '[]');
        const settings = JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) || '{}');
        const streak = JSON.parse(localStorage.getItem(STORAGE_KEYS.streak) || '{}');
        if (Array.isArray(tasks)) state.tasks = tasks;
        state.settings = { ...state.settings, ...settings };
        if (Array.isArray(settings.categories)) state.categories = settings.categories;
        state.streak = streak;
      } catch (e) {
        console.warn('Storage load failed', e);
      }
    },
    saveTasks() { localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(state.tasks)); },
    saveSettings() {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify({
        ...state.settings,
        categories: state.categories,
      }));
    },
    saveStreak() { localStorage.setItem(STORAGE_KEYS.streak, JSON.stringify(state.streak)); },
  };

  /* ---------- DOM refs ---------- */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const els = {
    taskList: $('#taskList'),
    emptyState: $('#emptyState'),
    taskForm: $('#taskForm'),
    taskInput: $('#taskInput'),
    prioritySelect: $('#prioritySelect'),
    categorySelect: $('#categorySelect'),
    dueDateInput: $('#dueDateInput'),
    searchInput: $('#searchInput'),
    sortSelect: $('#sortSelect'),
    filterChips: $('#filterChips'),
    toastContainer: $('#toastContainer'),
    editModal: $('#editModal'),
    editForm: $('#editForm'),
    editTitle: $('#editTitle'),
    editNotes: $('#editNotes'),
    editPriority: $('#editPriority'),
    editCategory: $('#editCategory'),
    editDueDate: $('#editDueDate'),
    emojiPicker: $('#emojiPicker'),
    editCancel: $('#editCancel'),
    confirmModal: $('#confirmModal'),
    confirmTitle: $('#confirmTitle'),
    confirmMessage: $('#confirmMessage'),
    confirmOk: $('#confirmOk'),
    confirmCancel: $('#confirmCancel'),
    settingsModal: $('#settingsModal'),
    settingsBtn: $('#settingsBtn'),
    settingsClose: $('#settingsClose'),
    accentSwatches: $('#accentSwatches'),
    cardStyleSeg: $('#cardStyleSeg'),
    compactToggle: $('#compactToggle'),
    customCatName: $('#customCatName'),
    customCatColor: $('#customCatColor'),
    addCatBtn: $('#addCatBtn'),
    customCatList: $('#customCatList'),
    themeToggle: $('#themeToggle'),
    streakBtn: $('#streakBtn'),
    streakCount: $('#streakCount'),
    completeAllBtn: $('#completeAllBtn'),
    deleteCompletedBtn: $('#deleteCompletedBtn'),
    clearAllBtn: $('#clearAllBtn'),
    exportBtn: $('#exportBtn'),
    importBtn: $('#importBtn'),
    importFile: $('#importFile'),
    printBtn: $('#printBtn'),
    fab: $('#fab'),
    dailyQuote: $('#dailyQuote'),
    progressRing: $('#progressRing'),
    progressPercent: $('#progressPercent'),
    progressMessage: $('#progressMessage'),
    pomoDisplay: $('#pomoDisplay'),
    pomoStart: $('#pomoStart'),
    pomoReset: $('#pomoReset'),
    pomoStatus: $('#pomoStatus'),
    confettiCanvas: $('#confettiCanvas'),
  };

  /* ---------- Utils ---------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const todayISO = () => new Date().toISOString().slice(0, 10);
  const tomorrowISO = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };

  const formatDate = (iso) => {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const dueStatus = (iso) => {
    if (!iso) return null;
    const t = todayISO();
    const tm = tomorrowISO();
    if (iso < t) return 'overdue';
    if (iso === t) return 'today';
    if (iso === tm) return 'tomorrow';
    return 'upcoming';
  };

  const escapeHtml = (str) => {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  };

  const getCategory = (id) => state.categories.find((c) => c.id === id) || state.categories[0];

  /* ---------- Toast ---------- */
  const toast = (message, type = 'info') => {
    const icons = { success: '✅', error: '⚠️', info: '💡' };
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span class="toast-icon">${icons[type] || '💡'}</span><span>${escapeHtml(message)}</span>`;
    els.toastContainer.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 300);
    }, 2600);
  };

  /* ---------- Confirm dialog ---------- */
  const confirm = (title, message, onOk) => {
    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    confirmCallback = onOk;
    openModal(els.confirmModal);
  };

  /* ---------- Modal helpers ---------- */
  const openModal = (modal) => { modal.hidden = false; document.body.style.overflow = 'hidden'; };
  const closeModal = (modal) => { modal.hidden = true; document.body.style.overflow = ''; };

  /* ---------- Tasks: CRUD ---------- */
  const addTask = (data) => {
    const task = {
      id: uid(),
      title: data.title.trim(),
      notes: data.notes || '',
      priority: data.priority || 'medium',
      category: data.category || 'personal',
      dueDate: data.dueDate || '',
      emoji: data.emoji || '',
      completed: false,
      createdAt: Date.now(),
      order: state.tasks.length,
    };
    state.tasks.unshift(task);
    Storage.saveTasks();
    render();
    toast('Task added', 'success');
    checkConfetti();
  };

  const updateTask = (id, data) => {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    Object.assign(t, data);
    Storage.saveTasks();
    render();
    toast('Task updated', 'success');
  };

  const deleteTask = (id) => {
    const el = els.taskList.querySelector(`[data-id="${id}"]`);
    if (el) {
      el.classList.add('removing');
      setTimeout(() => {
        state.tasks = state.tasks.filter((t) => t.id !== id);
        Storage.saveTasks();
        render();
        toast('Task deleted', 'info');
      }, 300);
    } else {
      state.tasks = state.tasks.filter((t) => t.id !== id);
      Storage.saveTasks();
      render();
    }
  };

  const toggleComplete = (id) => {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    t.completed = !t.completed;
    if (t.completed) {
      const el = els.taskList.querySelector(`[data-id="${id}"]`);
      if (el) el.classList.add('completing');
      toast('Task completed! 🎉', 'success');
      updateStreak();
    } else {
      toast('Task marked active', 'info');
    }
    Storage.saveTasks();
    setTimeout(render, 200);
    checkConfetti();
  };

  /* ---------- Filtering / Sorting ---------- */
  const getVisibleTasks = () => {
    let list = [...state.tasks];
    const search = state.search.toLowerCase();

    // filter
    if (state.filter === 'active') list = list.filter((t) => !t.completed);
    else if (state.filter === 'completed') list = list.filter((t) => t.completed);
    else if (state.filter === 'high') list = list.filter((t) => t.priority === 'high');
    else if (state.filter === 'today') list = list.filter((t) => dueStatus(t.dueDate) === 'today');
    else if (state.filter === 'overdue') list = list.filter((t) => dueStatus(t.dueDate) === 'overdue' && !t.completed);

    // search
    if (search) {
      list = list.filter((t) =>
        t.title.toLowerCase().includes(search) ||
        (t.notes || '').toLowerCase().includes(search)
      );
    }

    // sort
    if (state.sort === 'created') list.sort((a, b) => b.createdAt - a.createdAt);
    else if (state.sort === 'due') list.sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
    else if (state.sort === 'priority') list.sort((a, b) => PRIORITY_ORDER[b.priority] - PRIORITY_ORDER[a.priority]);
    else if (state.sort === 'alpha') list.sort((a, b) => a.title.localeCompare(b.title));

    return list;
  };

  /* ---------- Render ---------- */
  const render = () => {
    const list = getVisibleTasks();
    els.taskList.innerHTML = '';

    if (list.length === 0) {
      els.emptyState.hidden = false;
      const anyTasks = state.tasks.length > 0;
      els.emptyState.querySelector('h3').textContent = anyTasks ? 'No matching tasks.' : 'No tasks yet.';
      els.emptyState.querySelector('p').textContent = anyTasks ? 'Try a different filter or search.' : "Let's make today productive!";
    } else {
      els.emptyState.hidden = true;
      list.forEach((task) => els.taskList.appendChild(createTaskEl(task)));
    }

    renderStats();
    renderProgress();
    renderCategories();
  };

  const createTaskEl = (task) => {
    const li = document.createElement('li');
    li.className = 'task-item' + (task.completed ? ' completed' : '');
    li.dataset.id = task.id;
    li.setAttribute('draggable', 'true');

    const cat = getCategory(task.category);
    const due = dueStatus(task.dueDate);

    const dueBadge = task.dueDate
      ? `<span class="badge badge-due ${due}">${due === 'overdue' && !task.completed ? 'Overdue' : due === 'today' ? 'Today' : due === 'tomorrow' ? 'Tomorrow' : 'Upcoming'} · ${formatDate(task.dueDate)}</span>`
      : '';

    const notesBadge = task.notes
      ? `<span class="badge badge-notes" title="${escapeHtml(task.notes)}">📝 Note</span>`
      : '';

    li.innerHTML = `
      <span class="drag-handle" aria-hidden="true">⠿</span>
      <div class="priority-bar ${task.priority}" aria-hidden="true"></div>
      <button class="task-check" aria-label="${task.completed ? 'Undo complete' : 'Mark complete'}" data-action="toggle">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>
      </button>
      <div class="task-body">
        <div class="task-item-title">${task.emoji ? `<span class="task-emoji">${escapeHtml(task.emoji)}</span>` : ''}${escapeHtml(task.title)}</div>
        <div class="task-meta">
          <span class="badge badge-cat" style="background:${cat.color}">${escapeHtml(cat.name)}</span>
          <span class="badge" style="background:var(--accent-soft);color:var(--accent)">${PRIORITY_LABELS[task.priority]}</span>
          ${dueBadge}
          ${notesBadge}
        </div>
      </div>
      <div class="task-actions">
        <button class="task-action-btn" data-action="edit" aria-label="Edit task" title="Edit">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button class="task-action-btn delete" data-action="delete" aria-label="Delete task" title="Delete">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    `;

    // event delegation per-item
    li.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'toggle') toggleComplete(task.id);
      else if (action === 'edit') openEdit(task.id);
      else if (action === 'delete') deleteTask(task.id);
    });

    attachDragHandlers(li);
    return li;
  };

  /* ---------- Animated counting stats ---------- */
  const renderStats = () => {
    const total = state.tasks.length;
    const completed = state.tasks.filter((t) => t.completed).length;
    const pending = total - completed;
    const pct = total ? Math.round((completed / total) * 100) : 0;
    const overdue = state.tasks.filter((t) => dueStatus(t.dueDate) === 'overdue' && !t.completed).length;

    const values = [total, completed, pending, pct, overdue];
    const statValues = $$('.stat-value');
    values.forEach((v, i) => {
      const target = statValues[i];
      if (!target) return;
      const inner = target.querySelector('[data-count]') || target;
      animateCount(inner, parseInt(inner.dataset.count || '0', 10), v);
      if (inner !== target) inner.dataset.count = v;
      else target.dataset.count = v;
    });
  };

  const animateCount = (el, from, to) => {
    const duration = 600;
    const start = performance.now();
    const step = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(from + (to - from) * eased);
      el.textContent = val;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  /* ---------- Progress ring ---------- */
  const renderProgress = () => {
    const total = state.tasks.length;
    const completed = state.tasks.filter((t) => t.completed).length;
    const pct = total ? Math.round((completed / total) * 100) : 0;
    const circumference = 2 * Math.PI * 62;
    els.progressRing.style.strokeDasharray = circumference;
    els.progressRing.style.strokeDashoffset = circumference - (pct / 100) * circumference;
    els.progressPercent.textContent = pct + '%';
    const msg = pct === 100 ? 'All done! Amazing work! 🎉' :
                pct >= 75 ? 'Almost there!' :
                pct >= 50 ? 'Halfway through — keep going!' :
                pct > 0 ? 'Great start!' : "Let's get started!";
    els.progressMessage.textContent = msg;
  };

  /* ---------- Categories render ---------- */
  const renderCategories = () => {
    // main composer select
    const current = els.categorySelect.value;
    els.categorySelect.innerHTML = state.categories.map((c) =>
      `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    els.categorySelect.value = current || state.categories[0].id;

    // edit modal select
    els.editCategory.innerHTML = state.categories.map((c) =>
      `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');

    // custom cat list
    els.customCatList.innerHTML = state.categories
      .filter((c) => !DEFAULT_CATEGORIES.find((d) => d.id === c.id))
      .map((c) => `
        <div class="custom-cat-item">
          <span class="cat-dot" style="background:${c.color}"></span>
          <span>${escapeHtml(c.name)}</span>
          <button class="cat-del" data-cat="${c.id}" aria-label="Delete category">✕</button>
        </div>`).join('');
  };

  /* ---------- Edit modal ---------- */
  const openEdit = (id) => {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    state.editingId = id;
    state.selectedEmoji = t.emoji || '';
    els.editTitle.value = t.title;
    els.editNotes.value = t.notes || '';
    els.editPriority.value = t.priority;
    els.editCategory.value = t.category;
    els.editDueDate.value = t.dueDate || '';
    $$('.emoji-opt').forEach((b) => b.classList.toggle('active', b.dataset.emoji === t.emoji));
    openModal(els.editModal);
    setTimeout(() => els.editTitle.focus(), 100);
  };

  /* ---------- Drag and Drop ---------- */
  let dragId = null;
  const attachDragHandlers = (li) => {
    li.addEventListener('dragstart', (e) => {
      dragId = li.dataset.id;
      li.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    li.addEventListener('dragend', () => {
      li.classList.remove('dragging');
      $$('.task-item').forEach((x) => x.classList.remove('drag-over'));
      saveOrder();
    });
    li.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (li.dataset.id !== dragId) li.classList.add('drag-over');
    });
    li.addEventListener('dragleave', () => li.classList.remove('drag-over'));
    li.addEventListener('drop', (e) => {
      e.preventDefault();
      li.classList.remove('drag-over');
      const fromId = dragId;
      const toId = li.dataset.id;
      if (!fromId || fromId === toId) return;
      reorderTasks(fromId, toId);
    });
  };

  const reorderTasks = (fromId, toId) => {
    const fromIdx = state.tasks.findIndex((t) => t.id === fromId);
    const toIdx = state.tasks.findIndex((t) => t.id === toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = state.tasks.splice(fromIdx, 1);
    state.tasks.splice(toIdx, 0, moved);
    Storage.saveTasks();
    render();
  };

  const saveOrder = () => {
    state.tasks.forEach((t, i) => (t.order = i));
    Storage.saveTasks();
  };

  /* ---------- Confetti ---------- */
  const checkConfetti = () => {
    const total = state.tasks.length;
    if (total === 0) return;
    const allDone = state.tasks.every((t) => t.completed);
    if (allDone) burstConfetti();
  };

  const burstConfetti = () => {
    const canvas = els.confettiCanvas;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#6366f1', '#06b6d4', '#f59e0b', '#ec4899', '#10b981', '#ef4444'];
    const particles = [];
    for (let i = 0; i < 140; i++) {
      particles.push({
        x: canvas.width / 2,
        y: canvas.height / 3,
        vx: (Math.random() - 0.5) * 12,
        vy: Math.random() * -12 - 4,
        size: Math.random() * 8 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        life: 1,
      });
    }
    let frame = 0;
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.vy += 0.25;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life -= 0.008;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(p.life, 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      });
      frame++;
      if (frame < 160) requestAnimationFrame(animate);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    animate();
  };

  /* ---------- Streak ---------- */
  const updateStreak = () => {
    const today = todayISO();
    const streak = state.streak || { count: 0, lastDate: '' };
    if (streak.lastDate === today) return;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (streak.lastDate === yesterday.toISOString().slice(0, 10)) {
      streak.count += 1;
    } else {
      streak.count = 1;
    }
    streak.lastDate = today;
    state.streak = streak;
    Storage.saveStreak();
    els.streakCount.textContent = streak.count;
  };

  const loadStreak = () => {
    const streak = state.streak || { count: 0, lastDate: '' };
    els.streakCount.textContent = streak.count;
  };

  /* ---------- Theme / Settings ---------- */
  const applyTheme = () => {
    document.documentElement.dataset.theme = state.settings.theme;
  };

  const applyAccent = () => {
    document.documentElement.style.setProperty('--accent', state.settings.accent);
    document.documentElement.style.setProperty('--accent-soft', hexToRgba(state.settings.accent, 0.14));
  };

  const applyCardStyle = () => {
    document.documentElement.dataset.cardstyle = state.settings.cardStyle;
  };

  const applyCompact = () => {
    document.body.classList.toggle('compact', state.settings.compact);
    els.compactToggle.checked = state.settings.compact;
  };

  const hexToRgba = (hex, a) => {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${a})`;
  };

  /* ---------- Pomodoro ---------- */
  const Pomo = {
    mode: 'work',
    remaining: 25 * 60,
    running: false,
    durations: { work: 25 * 60, break: 5 * 60 },

    setMode(mode) {
      this.mode = mode;
      this.remaining = this.durations[mode];
      this.stop();
      this.render();
      $$('.pomo-mode').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
      els.pomoStatus.textContent = mode === 'work' ? 'Stay focused, one session at a time.' : 'Take a breather. You earned it.';
    },

    start() {
      if (this.running) { this.stop(); return; }
      this.running = true;
      els.pomoStart.textContent = 'Pause';
      const tick = () => {
        if (!this.running) return;
        this.remaining--;
        if (this.remaining <= 0) {
          this.stop();
          toast(this.mode === 'work' ? 'Focus session complete! 🎉' : 'Break over — back to work!', 'success');
          this.setMode(this.mode === 'work' ? 'break' : 'work');
          return;
        }
        this.render();
        pomodoroTimer = setTimeout(tick, 1000);
      };
      pomodoroTimer = setTimeout(tick, 1000);
    },

    stop() {
      this.running = false;
      els.pomoStart.textContent = 'Start';
      if (pomodoroTimer) clearTimeout(pomodoroTimer);
    },

    reset() {
      this.stop();
      this.remaining = this.durations[this.mode];
      this.render();
    },

    render() {
      const m = Math.floor(this.remaining / 60).toString().padStart(2, '0');
      const s = (this.remaining % 60).toString().padStart(2, '0');
      els.pomoDisplay.textContent = `${m}:${s}`;
    },
  };

  /* ---------- Events ---------- */
  const initEvents = () => {
    // Add task form
    els.taskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = els.taskInput.value.trim();
      if (!title) { toast('Please enter a task title', 'error'); return; }
      addTask({
        title,
        priority: els.prioritySelect.value,
        category: els.categorySelect.value,
        dueDate: els.dueDateInput.value,
      });
      els.taskForm.reset();
      els.prioritySelect.value = 'medium';
      els.taskInput.focus();
    });

    // Search
    els.searchInput.addEventListener('input', (e) => {
      state.search = e.target.value;
      render();
    });

    // Sort
    els.sortSelect.addEventListener('change', (e) => {
      state.sort = e.target.value;
      render();
    });

    // Filters
    els.filterChips.addEventListener('click', (e) => {
      const chip = e.target.closest('.filter-chip');
      if (!chip) return;
      $$('.filter-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      state.filter = chip.dataset.filter;
      render();
    });

    // Quick actions
    els.completeAllBtn.addEventListener('click', () => {
      const active = state.tasks.filter((t) => !t.completed);
      if (active.length === 0) { toast('All tasks already complete', 'info'); return; }
      active.forEach((t) => (t.completed = true));
      Storage.saveTasks();
      render();
      toast(`Completed ${active.length} tasks`, 'success');
      updateStreak();
      checkConfetti();
    });

    els.deleteCompletedBtn.addEventListener('click', () => {
      const done = state.tasks.filter((t) => t.completed);
      if (done.length === 0) { toast('No completed tasks to delete', 'info'); return; }
      confirm('Delete completed?', `Remove ${done.length} completed task(s)?`, () => {
        state.tasks = state.tasks.filter((t) => !t.completed);
        Storage.saveTasks();
        render();
        toast('Completed tasks deleted', 'info');
      });
    });

    els.clearAllBtn.addEventListener('click', () => {
      if (state.tasks.length === 0) { toast('No tasks to clear', 'info'); return; }
      confirm('Clear all?', `Delete all ${state.tasks.length} task(s)? This cannot be undone.`, () => {
        state.tasks = [];
        Storage.saveTasks();
        render();
        toast('All tasks cleared', 'info');
      });
    });

    // Export / Import / Print
    els.exportBtn.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state.tasks, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `todoflow-${todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Tasks exported', 'success');
    });

    els.importBtn.addEventListener('click', () => els.importFile.click());
    els.importFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const imported = JSON.parse(ev.target.result);
          if (!Array.isArray(imported)) throw new Error('Invalid format');
          state.tasks = imported.map((t) => ({ ...t, id: t.id || uid() }));
          Storage.saveTasks();
          render();
          toast(`Imported ${imported.length} tasks`, 'success');
        } catch (err) {
          toast('Import failed: invalid JSON', 'error');
        }
      };
      reader.readAsText(file);
      els.importFile.value = '';
    });

    els.printBtn.addEventListener('click', () => {
      const win = window.open('', '_blank');
      const items = state.tasks.map((t) => `<li style="${t.completed ? 'text-decoration:line-through;opacity:.6' : ''}">${escapeHtml(t.title)}</li>`).join('');
      win.document.write(`<html><head><title>ToDoFlow — Print</title><style>body{font-family:Arial;padding:40px}h1{color:#6366f1}li{padding:6px 0;border-bottom:1px solid #eee}</style></head><body><h1>ToDoFlow — Task List</h1><p>${new Date().toLocaleDateString()}</p><ul>${items}</ul></body></html>`);
      win.document.close();
      win.print();
    });

    // Theme toggle
    els.themeToggle.addEventListener('click', () => {
      state.settings.theme = state.settings.theme === 'light' ? 'dark' : 'light';
      applyTheme();
      Storage.saveSettings();
      toast(state.settings.theme === 'dark' ? 'Dark mode on' : 'Light mode on', 'info');
    });

    // FAB → focus input
    els.fab.addEventListener('click', () => {
      els.taskInput.focus();
      els.taskInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    // Edit modal
    els.editForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!state.editingId) return;
      const title = els.editTitle.value.trim();
      if (!title) { toast('Title cannot be empty', 'error'); return; }
      updateTask(state.editingId, {
        title,
        notes: els.editNotes.value.trim(),
        priority: els.editPriority.value,
        category: els.editCategory.value,
        dueDate: els.editDueDate.value,
        emoji: state.selectedEmoji,
      });
      closeModal(els.editModal);
      state.editingId = null;
    });

    els.editCancel.addEventListener('click', () => {
      closeModal(els.editModal);
      state.editingId = null;
    });

    // Emoji picker
    els.emojiPicker.addEventListener('click', (e) => {
      const opt = e.target.closest('.emoji-opt');
      if (!opt) return;
      $$('.emoji-opt').forEach((b) => b.classList.remove('active'));
      opt.classList.add('active');
      state.selectedEmoji = opt.dataset.emoji;
    });

    // Confirm modal
    els.confirmOk.addEventListener('click', () => {
      if (confirmCallback) confirmCallback();
      confirmCallback = null;
      closeModal(els.confirmModal);
    });
    els.confirmCancel.addEventListener('click', () => {
      confirmCallback = null;
      closeModal(els.confirmModal);
    });

    // Settings drawer
    els.settingsBtn.addEventListener('click', () => openModal(els.settingsModal));
    els.settingsClose.addEventListener('click', () => closeModal(els.settingsModal));
    els.settingsModal.addEventListener('click', (e) => {
      if (e.target === els.settingsModal) closeModal(els.settingsModal);
    });

    // Accent swatches
    els.accentSwatches.addEventListener('click', (e) => {
      const sw = e.target.closest('.swatch');
      if (!sw) return;
      $$('.swatch').forEach((s) => s.classList.remove('active'));
      sw.classList.add('active');
      state.settings.accent = sw.dataset.accent;
      applyAccent();
      Storage.saveSettings();
    });

    // Card style
    els.cardStyleSeg.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      $$('.seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.settings.cardStyle = btn.dataset.cardstyle;
      applyCardStyle();
      Storage.saveSettings();
    });

    // Compact
    els.compactToggle.addEventListener('change', (e) => {
      state.settings.compact = e.target.checked;
      applyCompact();
      Storage.saveSettings();
    });

    // Custom category
    els.addCatBtn.addEventListener('click', () => {
      const name = els.customCatName.value.trim();
      if (!name) { toast('Enter a category name', 'error'); return; }
      const id = name.toLowerCase().replace(/[^a-z0-9]/g, '-');
      if (state.categories.find((c) => c.id === id)) { toast('Category already exists', 'error'); return; }
      state.categories.push({ id, name, color: els.customCatColor.value });
      Storage.saveSettings();
      renderCategories();
      els.customCatName.value = '';
      toast('Category added', 'success');
    });

    els.customCatList.addEventListener('click', (e) => {
      const btn = e.target.closest('.cat-del');
      if (!btn) return;
      const id = btn.dataset.cat;
      state.categories = state.categories.filter((c) => c.id !== id);
      state.tasks.forEach((t) => { if (t.category === id) t.category = 'personal'; });
      Storage.saveSettings();
      Storage.saveTasks();
      renderCategories();
      render();
      toast('Category deleted', 'info');
    });

    // Pomodoro
    $$('.pomo-mode').forEach((b) => b.addEventListener('click', () => Pomo.setMode(b.dataset.mode)));
    els.pomoStart.addEventListener('click', () => Pomo.start());
    els.pomoReset.addEventListener('click', () => Pomo.reset());

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!els.editModal.hidden) { closeModal(els.editModal); state.editingId = null; }
        else if (!els.confirmModal.hidden) { closeModal(els.confirmModal); confirmCallback = null; }
        else if (!els.settingsModal.hidden) closeModal(els.settingsModal);
      }
      // Enter adds task only if focus is in input (handled by form submit)
    });

    // Modal overlay click to close
    [els.editModal, els.confirmModal].forEach((m) => {
      m.addEventListener('click', (e) => { if (e.target === m) closeModal(m); });
    });

    // Ripple effect on buttons
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn');
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      btn.style.setProperty('--rx', ((e.clientX - rect.left) / rect.width) * 100 + '%');
      btn.style.setProperty('--ry', ((e.clientY - rect.top) / rect.height) * 100 + '%');
    });

    // Streak button tooltip
    els.streakBtn.addEventListener('click', () => {
      toast(`Current streak: ${state.streak?.count || 0} day(s)`, 'info');
    });
  };

  /* ---------- Init ---------- */
  const init = () => {
    Storage.load();
    applyTheme();
    applyAccent();
    applyCardStyle();
    applyCompact();
    loadStreak();
    initEvents();
    Pomo.render();
    els.dailyQuote.textContent = `"${QUOTES[Math.floor(Math.random() * QUOTES.length)]}"`;
    render();
  };

  document.addEventListener('DOMContentLoaded', init);
})();
