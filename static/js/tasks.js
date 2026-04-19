const QUOTES = [
    "Coffee + focus = getting stuff done. ☕ You got this!",
    "Small wins, big momentum. Keep going! 🚀",
    "Today's tasks are tomorrow's achievements. ⭐",
    "Stay hungry, stay consistent. 💪",
    "Done is better than perfect. Go execute! ✅",
];

window.TaskManager = (() => {
    let tasks = [];
    const pad = (value) => String(value).padStart(2, '0');
    const toLocalDateKey = (value = new Date()) => {
        const date = value instanceof Date ? value : new Date(value);
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    };

    const DAILY_LIST   = document.getElementById('daily-task-list');
    const WEEKLY_LIST  = document.getElementById('weekly-task-list');
    const MONTHLY_LIST = document.getElementById('monthly-task-list');
    const escape = (s) => { const p = document.createElement('p'); p.appendChild(document.createTextNode(s||'')); return p.innerHTML; };
    const isTaskInViewPeriod = (task, type) => {
        const created = task.created_at ? toLocalDateKey(task.created_at) : null;
        if (!created) return true;

        if (type === 'daily') return created === today();

        if (type === 'weekly') {
            const { start, end } = weekRange();
            return created >= start && created <= end;
        }

        if (type === 'monthly') {
            const { year, month } = monthRange();
            const createdDate = new Date(created);
            return createdDate.getFullYear() === year && createdDate.getMonth() === month;
        }

        return true;
    };

    const today = () => {
        const d = new Date();
        d.setDate(d.getDate() + (window._getDailyOffset ? window._getDailyOffset() : 0));
        return toLocalDateKey(d);
    };

    // Compute the monday of the current (possibly offset) week
    const weekRange = () => {
        const off = window._getWeekOffset ? window._getWeekOffset() : 0;
        const d = new Date(); d.setDate(d.getDate() + off * 7);
        const day = d.getDay(), diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const mon = new Date(d); mon.setDate(diff);
        const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
        return {
            start: toLocalDateKey(mon),
            end:   toLocalDateKey(sun),
        };
    };

    const monthRange = () => {
        const n = new Date();
        return { year: n.getFullYear(), month: n.getMonth() };
    };

    const load = async () => {
        const res = await fetch('api.php/tasks');
        tasks = await res.json();
        renderAll();
        startTimers();
    };

    const renderAll = () => {
        renderSection(DAILY_LIST,   'daily');
        renderSection(WEEKLY_LIST,  'weekly');
        renderSection(MONTHLY_LIST, 'monthly');
        updateGameUnlock();
        updateStats();
        if (window.updateCharts) window.updateCharts(tasks);
    };

    const renderSection = (container, type) => {
        const filter   = window._getCurrentFilter ? window._getCurrentFilter() : 'all';

        let list = tasks.filter(t => {
            if (t.status === 'deleted') return false;
            if (t.list_type !== type) return false;
            if (!isTaskInViewPeriod(t, type)) return false;

            // Status filter (daily only)
            if (type === 'daily') {
                if (filter === 'incomplete') return t.status === 'incomplete';
                if (filter === 'completed')  return t.status === 'completed';
            }
            return true;
        });

        // Sort high->medium->low then by deadline
        list.sort((a, b) => {
            const order = { high: 0, medium: 1, low: 2 };
            const pd = (order[a.priority] ?? 1) - (order[b.priority] ?? 1);
            if (pd !== 0) return pd;
            if (!a.deadline && !b.deadline) return 0;
            if (!a.deadline) return 1;
            if (!b.deadline) return -1;
            return new Date(a.deadline) - new Date(b.deadline);
        });

        // Update progress ring for daily
        if (type === 'daily') {
            const all = tasks.filter(t => {
                return t.list_type === 'daily' && t.status !== 'deleted' && isTaskInViewPeriod(t, 'daily');
            });
            const done = all.filter(t => t.status === 'completed').length;
            window.updateRing && window.updateRing(done, all.length);
        }

        container.innerHTML = '';
        if (!list.length) {
            const label = { daily: "No tasks for today.", weekly: "Nothing planned this week.", monthly: "Monthly slate is empty." }[type];
            container.innerHTML = `<div class="empty-state"><i class="fa-regular fa-calendar-check"></i><span>${label}</span></div>`;
            return;
        }

        list.forEach(task => {
            const el   = document.createElement('div');
            el.className = `task-item priority-${task.priority||'medium'} ${task.status==='completed' ? 'completed' : ''}`;
            const tags = task.tags ? task.tags.split(',').map(t=>t.trim()).filter(Boolean) : [];
            const tagHtml = tags.map(t=>`<span class="tag-chip">${escape(t)}</span>`).join('');
            const timerHtml = task.deadline ? `<span class="task-timer-badge" id="timer-${task.id}"><i class="fa-regular fa-clock"></i> --</span>` : '';
            el.innerHTML = `
                <div class="task-cb" data-id="${task.id}"></div>
                <div class="task-body">
                    <div class="task-name">${escape(task.title)}</div>
                    ${task.description ? `<div class="task-sub">${escape(task.description)}</div>` : ''}
                    <div class="task-meta">
                        <span class="priority-badge ${task.priority||'medium'}">${task.priority||'medium'}</span>
                        ${tagHtml}
                    </div>
                </div>
                <div class="task-right">
                    ${timerHtml}
                    <div class="task-actions">
                        <button class="task-action-btn edit" data-id="${task.id}" title="Edit"><i class="fa-solid fa-pen-to-square"></i></button>
                        <button class="task-action-btn del" data-id="${task.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </div>`;
            container.appendChild(el);
        });

        attachListeners(container);
    };

    const attachListeners = (container) => {
        container.querySelectorAll('.task-cb').forEach(cb => {
            cb.addEventListener('click', async (e) => {
                const id   = cb.getAttribute('data-id');
                const task = tasks.find(t => t.id == id);
                if (!task) return;
                const now      = new Date();
                const deadline = task.deadline ? new Date(task.deadline) : null;
                const isLateCompletion = !!(deadline && now > deadline);
                let newStatus;
                if (task.status === 'completed') {
                    newStatus = 'incomplete';
                } else {
                    newStatus = 'completed';
                }
                const previousStatus = task.status;
                const previousCompletedAt = task.completed_at;
                task.status = newStatus;

                try {
                    const res = await fetch(`api.php/tasks/${id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ status: newStatus })
                    });
                    if (!res.ok) throw new Error(await res.text());
                    const updatedTask = await res.json();
                    Object.assign(task, updatedTask);
                } catch (err) {
                    console.error('Failed to update task status', err);
                    task.status = previousStatus;
                    task.completed_at = previousCompletedAt;
                    alert('Failed to update task status.');
                    renderAll();
                    return;
                }

                if (newStatus === 'completed') {
                    if (isLateCompletion) {
                        window.Gamification && window.Gamification.triggerFail();
                    } else {
                        window.Gamification && window.Gamification.triggerReward(e);
                        window.StreakTracker && window.StreakTracker.increment();
                    }
                }

                // Weekly task completed → trigger cartoon speaker
                if (newStatus === 'completed' && task.list_type === 'weekly') {
                    setTimeout(() => window.CartoonSpeaker && window.CartoonSpeaker.show(task.title), 500);
                }

                renderAll();
                // Check if ALL tasks in this type are now complete → reward
                checkAllComplete(task.list_type);
            });
        });

        container.querySelectorAll('.task-action-btn.edit').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-id');
                const task = tasks.find(t => t.id == id);
                if (!task) return;
                
                document.getElementById('task-edit-id').value = task.id;
                document.getElementById('task-title').value = task.title;
                document.getElementById('task-desc').value = task.description || '';
                document.getElementById('task-priority').value = task.priority || 'medium';
                document.getElementById('task-timer').value = task.timer_minutes || 0;
                document.getElementById('task-tags').value = task.tags || '';
                
                if (task.deadline) {
                    const d = new Date(task.deadline);
                    const offset = d.getTimezoneOffset() * 60000;
                    const localIso = new Date(d.getTime() - offset).toISOString();
                    document.getElementById('task-due-date').value = localIso.split('T')[0];
                    document.getElementById('task-due-time').value = localIso.split('T')[1].substring(0, 5);
                } else {
                    document.getElementById('task-due-date').value = '';
                    document.getElementById('task-due-time').value = '';
                }

                // Call main.js helper
                if (window._openModalEdit) window._openModalEdit(task.list_type);
            });
        });

        container.querySelectorAll('.task-action-btn.del').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                try {
                    const res = await fetch(`api.php/tasks/${id}`, { method: 'DELETE' });
                    if (!res.ok) throw new Error(await res.text());
                    const task = tasks.find(t => t.id == id);
                    if (task) task.status = 'deleted';
                    renderAll();
                } catch (err) {
                    console.error('Failed to delete task', err);
                    alert('Failed to delete task.');
                }
            });
        });
    };

    // Check if all non-deleted tasks in a section are complete → reward
    const checkAllComplete = (type) => {
        const sectionTasks = tasks.filter(t => (
            t.list_type === type &&
            t.status !== 'deleted' &&
            isTaskInViewPeriod(t, type)
        ));
        if (sectionTasks.length === 0) return;
        const allDone = sectionTasks.every(t => t.status === 'completed');
        if (!allDone) return;

        if (type === 'daily') {
            // Show victory celebration
            setTimeout(() => window.Gamification && window.Gamification.triggerVictory(), 600);
        } else if (type === 'monthly') {
            // Launch random game for 5 minutes
            setTimeout(() => window.MiniGames && window.MiniGames.launchRandom('monthly'), 800);
        }
    };

    // Timers
    let timerIntv;
    const startTimers = () => { if(timerIntv) clearInterval(timerIntv); tick(); timerIntv = setInterval(tick, 1000); };
    const tick = () => {
        tasks.forEach(t => {
            if (!t.deadline || t.status === 'deleted') return;
            const el = document.getElementById(`timer-${t.id}`);
            if (!el) return;
            
            if (t.status === 'completed') { 
                el.innerHTML = '<i class="fa-solid fa-check"></i> Finished'; 
                el.className = 'task-timer-badge'; 
                return; 
            }
            
            const diff = new Date(t.deadline) - new Date();
            if (diff <= 0) { 
                el.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Overdue'; 
                el.className = 'task-timer-badge danger'; 
                return; 
            }

            const h = Math.floor(diff / 3600000);
            const m = Math.floor((diff % 3600000) / 60000);
            const s = Math.floor((diff % 60000) / 1000);

            // If time is low (under 1 hour), show more urgency
            const timeString = h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s).padStart(2, '0')}s`;
            el.innerHTML = `<i class="fa-regular fa-clock"></i> ${timeString}`;
            el.className = (h === 0 && m < 30) ? 'task-timer-badge danger' : 'task-timer-badge';
        });
    };

    // Game unlock status (games page hint only – no locking requirement)
    const updateGameUnlock = () => {
        const hint = document.getElementById('games-unlock-hint');
        if (hint) hint.textContent = '🎮 Complete all tasks in any section to unlock a surprise game!';
        document.querySelectorAll('.game-card').forEach(c => c.classList.remove('locked'));
    };

    // Stats
    const updateStats = () => {
        const todayStr = toLocalDateKey();
        const n = new Date();
        const el = (id, v) => { const e = document.getElementById(id); if(e) e.textContent = v; };
        el('stat-today', tasks.filter(t => t.status === 'completed' && t.completed_at && toLocalDateKey(t.completed_at) === todayStr).length);
        const ws = new Date(); ws.setDate(ws.getDate() - ws.getDay());
        el('stat-week',  tasks.filter(t => t.status==='completed' && t.completed_at && new Date(t.completed_at) >= ws).length);
        el('stat-month', tasks.filter(t => { if(t.status!=='completed'||!t.completed_at) return false; const d=new Date(t.completed_at); return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear(); }).length);
    };

    // Form submit
    const form = document.getElementById('task-form');
    if (form) form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = document.getElementById('task-title').value.trim();
        if (!title) return;
        const dateVal = document.getElementById('task-due-date').value;
        const timeVal = document.getElementById('task-due-time').value;
        let deadline  = null;
        if (dateVal) deadline = timeVal ? new Date(`${dateVal}T${timeVal}`).toISOString() : new Date(`${dateVal}T23:59:59`).toISOString();
        const payload = {
            title, description: document.getElementById('task-desc').value,
            list_type:      document.getElementById('task-list-type').value,
            priority:       document.getElementById('task-priority').value,
            timer_minutes:  parseInt(document.getElementById('task-timer').value)||0,
            tags:           document.getElementById('task-tags').value,
            deadline,
        };
        const editId = document.getElementById('task-edit-id').value;

        try {
            if (editId) {
                const res = await fetch(`api.php/tasks/${editId}`, { 
                    method: 'PUT', 
                    headers: { 'Content-Type': 'application/json' }, 
                    body: JSON.stringify(payload) 
                });
                if (!res.ok) throw new Error(await res.text());
                const updatedTask = await res.json();
                const idx = tasks.findIndex(t => t.id == editId);
                if (idx > -1) tasks[idx] = updatedTask;
            } else {
                const res = await fetch('api.php/tasks', { 
                    method: 'POST', 
                    headers: { 'Content-Type': 'application/json' }, 
                    body: JSON.stringify(payload) 
                });
                if (!res.ok) throw new Error(await res.text());
                const task = await res.json();
                tasks.push(task);
            }
        } catch (err) {
            console.error("Task Action Failed:", err);
            alert("Failed to save task. Check console for details.");
        }
        
        closeModal();
        renderAll();
        startTimers();
    });

    // Expose so typewriter.js can inject quick-added tasks
    const _addTask = (task) => {
        tasks.push(task);
        renderAll();
        startTimers();
    };

    load();
    return { renderAll, _addTask, getTasksSnapshot: () => tasks.map(task => ({ ...task })) };
})();
