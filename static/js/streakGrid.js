window.StreakTracker = (() => {
    let streakData = {};
    const pad = (value) => String(value).padStart(2, '0');
    const toLocalDateKey = (value = new Date()) => {
        const date = value instanceof Date ? value : new Date(value);
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    };
    const setStreakData = (data) => {
        streakData = {};
        data.forEach(s => { streakData[s.date] = s.count; });
    };

    const computeStreak = () => {
        let streak = 0;
        const today = new Date();
        for (let i = 0; i < 365; i++) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const key = toLocalDateKey(d);
            if (streakData[key]) streak++;
            else if (i > 0) break;
        }
        return streak;
    };

    const renderActivity = async () => {
        const res = await fetch('api.php/streaks');
        const data = await res.json();
        setStreakData(data);

        const grid = document.getElementById('streak-grid-365');
        if (!grid) return;
        grid.innerHTML = '';

        const today = new Date();
        for (let i = 364; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const key = toLocalDateKey(d);
            const count = streakData[key] || 0;
            const cell = document.createElement('div');
            cell.className = 'cell-365';
            cell.title = `${key}: ${count} tasks`;
            if (count > 0) cell.classList.add(count >= 8 ? 'l4' : count >= 5 ? 'l3' : count >= 3 ? 'l2' : 'l1');
            grid.appendChild(cell);
        }

        const streak = computeStreak();
        const el = document.getElementById('stat-streak');
        if (el) el.textContent = streak;
        const sideEl = document.getElementById('sidebar-streak-count');
        if (sideEl) sideEl.textContent = streak;
    };

    const increment = async () => {
        const today = toLocalDateKey();
        streakData[today] = (streakData[today] || 0) + 1;
        const streak = computeStreak();
        const sideEl = document.getElementById('sidebar-streak-count');
        if (sideEl) sideEl.textContent = streak;
        await fetch('api.php/streaks/update', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ date: today })
        });
    };

    // Initial load of sidebar streak
    (async () => {
        const res = await fetch('api.php/streaks');
        const data = await res.json();
        setStreakData(data);
        const streak = computeStreak();
        const sideEl = document.getElementById('sidebar-streak-count');
        if (sideEl) sideEl.textContent = streak;
    })();

    return { renderActivity, increment };
})();
