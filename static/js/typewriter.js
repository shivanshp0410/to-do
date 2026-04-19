// ===== TYPEWRITER QUOTES + QUICK-ADD DAILY TASK =====
(function() {
    const QUOTES = [
        "Stay hungry, stay consistent. 💪",
        "Coffee + focus = getting stuff done. ☕",
        "One task at a time. You've got this! 🎯",
        "Small wins build big momentum. 🚀",
        "Done is better than perfect. ✅",
        "Discipline today, reward tomorrow. 🏆",
        "Your future self is counting on you. ⭐",
        "Focus is a superpower. Use it wisely. 🧠",
        "Every expert was once a beginner. 🌱",
        "Progress, not perfection. Keep going! 🔥",
        "Show up. Do the work. Win the day. 💼",
        "Momentum starts with a single step. 👟",
        "Consistency beats motivation every time. 📈",
        "You are closer than you think. 🌟",
        "Start somewhere. Anywhere. Just start. ✨",
        "What gets scheduled, gets done. 🗓️",
        "Hard work quietly compounds. 📊",
        "Ship it. Improve it. Repeat. 🔁",
        "Clarity precedes mastery. 💡",
        "Execution separates dreams from reality. 🦾",
    ];

    const input = document.getElementById('quick-task-input');
    if (!input) return;

    let quoteIdx = 0;
    let charIdx  = 0;
    let isDeleting = false;
    let isPaused   = false;
    let twTimer    = null;

    const TYPE_SPEED   = 55;
    const DELETE_SPEED = 28;
    const PAUSE_AFTER  = 2200;
    const PAUSE_BEFORE = 400;

    const stopTypewriter = () => {
        if (twTimer) { clearTimeout(twTimer); twTimer = null; }
    };

    const startTypewriter = () => {
        stopTypewriter();
        tick();
    };

    const tick = () => {
        // Don't animate if user is typing
        if (document.activeElement === input && input.value.length > 0) {
            twTimer = setTimeout(tick, 300);
            return;
        }

        const current = QUOTES[quoteIdx];

        if (isPaused) {
            isPaused = false;
            isDeleting = true;
            twTimer = setTimeout(tick, PAUSE_AFTER);
            return;
        }

        if (!isDeleting) {
            charIdx++;
            input.placeholder = current.slice(0, charIdx) + '|';

            if (charIdx === current.length) {
                isPaused = true;
                twTimer = setTimeout(tick, PAUSE_AFTER);
            } else {
                twTimer = setTimeout(tick, TYPE_SPEED);
            }
        } else {
            charIdx--;
            input.placeholder = current.slice(0, charIdx) + (charIdx > 0 ? '|' : '');

            if (charIdx === 0) {
                isDeleting = false;
                quoteIdx   = (quoteIdx + 1) % QUOTES.length;
                twTimer = setTimeout(tick, PAUSE_BEFORE);
            } else {
                twTimer = setTimeout(tick, DELETE_SPEED);
            }
        }
    };

    // Stop typewriter while user focuses, resume after blur (only if input is empty)
    input.addEventListener('focus', () => {
        stopTypewriter();
        if (input.value.length === 0) input.placeholder = 'Type a task and press Enter to add it...';
    });

    input.addEventListener('blur', () => {
        if (input.value.length === 0) {
            charIdx = 0; isDeleting = false; isPaused = false;
            startTypewriter();
        }
    });

    // ===== QUICK-ADD: press Enter to create daily task =====
    input.addEventListener('keydown', async (e) => {
        if (e.key !== 'Enter') return;
        const title = input.value.trim();
        if (!title) return;

        input.value = '';
        input.blur(); // triggers blur -> resumes typewriter

        try {
            const res = await fetch('api.php/tasks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title,
                    description: '',
                    list_type: 'daily',
                    priority: 'low',
                    tags: '',
                    deadline: null,
                    timer_minutes: 0,
                }),
            });
            if (!res.ok) throw new Error(await res.text());
            const task = await res.json();

            // Inject into TaskManager's task list and re-render
            if (window.TaskManager && window.TaskManager._addTask) {
                window.TaskManager._addTask(task);
            } else {
                // Fallback: reload
                window.location.reload();
            }

            // Brief "added" feedback
            input.placeholder = '✅ Task added to Daily!';
        } catch (err) {
            console.error("Quick Add Failed:", err);
            input.placeholder = '❌ Error adding task...';
        }
        setTimeout(() => {
            charIdx = 0; isDeleting = false; isPaused = false;
            startTypewriter();
        }, 1500);
    });

    startTypewriter();
})();
