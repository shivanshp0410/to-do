// ===== ROUTING =====
const views = document.querySelectorAll('.view');
const navItems = document.querySelectorAll('.nav-item');

function switchView(viewName) {
    views.forEach(v => v.classList.add('hidden'));
    navItems.forEach(n => n.classList.remove('active'));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.remove('hidden');
    const nav = document.querySelector(`.nav-item[data-view="${viewName}"]`);
    if (nav) nav.classList.add('active');
    if (viewName === 'activity') window.StreakTracker && window.StreakTracker.renderActivity();
    if (viewName === 'games') window.MiniGames && window.MiniGames.loadScores();
}

document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
        const viewName = item.getAttribute('data-view');
        if (viewName) switchView(viewName);
    });
});

// ===== MODAL =====
function openModal(type) {
    document.getElementById('task-form').reset();
    document.getElementById('task-edit-id').value = '';
    document.querySelector('#task-modal h3').textContent = 'New Task';
    document.querySelector('#task-modal .submit-btn').textContent = 'Add Task';
    // Set category pill
    document.querySelectorAll('.cat-pill').forEach(p => {
        p.classList.toggle('active', p.getAttribute('data-cat') === type);
    });
    document.getElementById('task-list-type').value = type;
    document.getElementById('task-modal').classList.remove('hidden');
}
window._openModalEdit = function(type) {
    document.querySelector('#task-modal h3').textContent = 'Edit Task';
    document.querySelector('#task-modal .submit-btn').textContent = 'Save Changes';
    document.querySelectorAll('.cat-pill').forEach(p => {
        p.classList.toggle('active', p.getAttribute('data-cat') === type);
    });
    document.getElementById('task-list-type').value = type;
    document.getElementById('task-modal').classList.remove('hidden');
}
function closeModal() {
    document.getElementById('task-edit-id').value = '';
    document.getElementById('task-modal').classList.add('hidden');
}

document.getElementById('open-daily-modal').addEventListener('click', () => openModal('daily'));
document.getElementById('open-weekly-modal').addEventListener('click', () => openModal('weekly'));
document.getElementById('open-monthly-modal').addEventListener('click', () => openModal('monthly'));
document.getElementById('close-task-modal').addEventListener('click', closeModal);
document.getElementById('task-modal').addEventListener('click', e => { if(e.target.id === 'task-modal') closeModal(); });

// Category pills interaction
document.querySelectorAll('.cat-pill').forEach(pill => {
    pill.addEventListener('click', () => {
        document.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        document.getElementById('task-list-type').value = pill.getAttribute('data-cat');
    });
});

// ===== DATE NAV - DAILY =====
let dailyOffset = 0;
function updateDailyLabel() {
    const d = new Date();
    d.setDate(d.getDate() + dailyOffset);
    const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('daily-date-label').textContent = d.toLocaleDateString('en-US', opts);
    window.TaskManager && window.TaskManager.renderAll();
}
document.getElementById('daily-prev').addEventListener('click', () => { dailyOffset--; updateDailyLabel(); });
document.getElementById('daily-next').addEventListener('click', () => { dailyOffset++; updateDailyLabel(); });
updateDailyLabel();

// ===== DATE NAV - WEEKLY =====
let weekOffset = 0;
function getWeekLabel() {
    const now = new Date();
    now.setDate(now.getDate() + weekOffset * 7);
    const jan1 = new Date(now.getFullYear(), 0, 1);
    const week = Math.ceil(((now - jan1) / 86400000 + jan1.getDay() + 1) / 7);
    return `Week ${week}, ${now.getFullYear()}`;
}
function updateWeekLabel() {
    document.getElementById('weekly-label').textContent = getWeekLabel();
}
document.getElementById('weekly-prev').addEventListener('click', () => { weekOffset--; updateWeekLabel(); window.TaskManager && window.TaskManager.renderAll(); });
document.getElementById('weekly-next').addEventListener('click', () => { weekOffset++; updateWeekLabel(); window.TaskManager && window.TaskManager.renderAll(); });
updateWeekLabel();

// ===== FILTER TABS =====
let currentFilter = 'all';
document.querySelectorAll('.filter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentFilter = tab.getAttribute('data-filter');
        window.TaskManager && window.TaskManager.renderAll();
    });
});

// ===== SOUND / EFFECTS TOGGLES =====
let soundEnabled = true, effectsEnabled = true;
const soundBtn = document.getElementById('sound-btn');
const effectsBtn = document.getElementById('effects-btn');
soundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundBtn.classList.toggle('off', !soundEnabled);
    soundBtn.querySelector('i').className = soundEnabled ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark';
});
effectsBtn.addEventListener('click', () => {
    effectsEnabled = !effectsEnabled;
    effectsBtn.classList.toggle('off', !effectsEnabled);
});
window._soundEnabled = () => soundEnabled;
window._effectsEnabled = () => effectsEnabled;

// ===== RESET DATABASE =====
const resetBtn = document.getElementById('reset-db-btn');
if (resetBtn) {
    resetBtn.addEventListener('click', async () => {
        const sure = confirm("⚠️ COMPLETELY RESET THE APP?\n\nThis will wipe all tasks, history, high scores, and streaks forever. Are you absolutely sure?");
        if (!sure) return;

        try {
            const res = await fetch('api.php/reset', { method: 'POST' });
            const data = await res.json();
            if (!res.ok) {
                alert(data.error || 'Failed to reset the app.');
                return;
            }
            window.location.reload();
        } catch (err) {
            console.error('Reset failed', err);
            alert('Failed to reset the app.');
        }
    });
}

// ===== RING UPDATER =====
window.updateRing = (done, total) => {
    const pct = total === 0 ? 0 : Math.round(done / total * 100);
    const r = 20, circ = 2 * Math.PI * r;
    document.getElementById('daily-ring').style.strokeDashoffset = circ * (1 - pct / 100);
    document.getElementById('daily-percent').textContent = pct + '%';
};

// ===== LOGOUT =====
const logoutBtn = document.getElementById('logout-btn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
        if (confirm("Sign out of TaskMaster?")) {
            window.logout && window.logout();
        }
    });
}

// Expose state accessors 
window._getDailyOffset = () => dailyOffset;
window._getWeekOffset = () => weekOffset;
window._getCurrentFilter = () => currentFilter;
