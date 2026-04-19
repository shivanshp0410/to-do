// ===== MOTIVATIONAL POPUP (shows when all daily tasks complete) =====
window.MotivPopup = (() => {
    const DURATION = 30; // seconds

    const MESSAGES = [
        { emoji: '🔥', title: 'Daily Goal Crushed!',   msg: 'Daily list is clear! Ready to crush a Weekly task now?' },
        { emoji: '⭐', title: 'You Did It!',            msg: 'All daily tasks complete! Got time to knock out a Monthly goal?' },
        { emoji: '🚀', title: 'All Systems Go!',        msg: 'Unstoppable momentum! Let\'s knock out a future task while you\'re hot.' },
        { emoji: '💎', title: 'Flawless Execution!',   msg: 'Daily routine locked in. How about tackling a bigger project next?' },
        { emoji: '🏆', title: 'Gold Performance!',      msg: 'Daily board clear! Use this energy to get ahead on tomorrow.' },
        { emoji: '🎯', title: 'Bullseye Day!',          msg: 'Hit every target. Check your Weekly tab for your next challenge!' },
        { emoji: '💪', title: 'Unstoppable!',           msg: 'Day owned. You showed up and delivered. What\'s next?' },
        { emoji: '🌟', title: 'Shining Today!',         msg: 'Clear mind, clean list. Time to focus on those long-term goals.' },
    ];

    const popup  = document.getElementById('motiv-popup');
    const emojiEl = document.getElementById('motiv-emoji');
    const titleEl = document.getElementById('motiv-title');
    const msgEl   = document.getElementById('motiv-msg');
    const circle  = document.getElementById('mtr-circle');
    const label   = document.getElementById('mtr-label');
    const closeBtn = document.getElementById('motiv-close');

    const CIRC = 2 * Math.PI * 22; // r=22 → ~138.23

    let timer = null;

    const close = () => {
        if (timer) { clearInterval(timer); timer = null; }
        popup.classList.add('hidden');
    };

    closeBtn && closeBtn.addEventListener('click', close);
    popup && popup.addEventListener('click', (e) => { if (e.target === popup) close(); });

    const show = () => {
        if (!popup) return;

        // Already open – reset
        if (timer) { clearInterval(timer); timer = null; }

        // Pick random message
        const m = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
        if (emojiEl) emojiEl.textContent = m.emoji;
        if (titleEl) titleEl.textContent = m.title;
        if (msgEl)   msgEl.textContent   = m.msg;

        // Apply a random animation
        const inner = popup.querySelector('.motiv-popup-inner');
        if (inner) {
            inner.className = 'motiv-popup-inner'; // Reset classes
            void inner.offsetWidth; // Trigger reflow to restart animation
            const anims = ['anim-bounce', 'anim-zoom', 'anim-slide', 'anim-flip'];
            inner.classList.add(anims[Math.floor(Math.random() * anims.length)]);
        }

        // Reset ring
        let remaining = DURATION;
        if (circle) {
            circle.style.strokeDasharray  = CIRC;
            circle.style.strokeDashoffset = 0;
        }
        if (label) label.textContent = remaining;

        popup.classList.remove('hidden');

        // Countdown
        timer = setInterval(() => {
            remaining--;
            if (label) label.textContent = remaining;
            if (circle) {
                const offset = CIRC * (1 - remaining / DURATION);
                circle.style.strokeDashoffset = offset;
            }
            if (remaining <= 0) close();
        }, 1000);
    };

    return { show, close };
})();
