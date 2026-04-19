window.Gamification = (() => {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    const playSuccess = () => {
        if (!window._soundEnabled || !window._soundEnabled()) return;
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const now = audioCtx.currentTime;
        [[523.25, 0], [659.25, 0.12], [783.99, 0.24]].forEach(([freq, delay]) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'triangle'; osc.frequency.value = freq;
            gain.gain.setValueAtTime(0, now + delay);
            gain.gain.linearRampToValueAtTime(0.25, now + delay + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.5);
            osc.connect(gain); gain.connect(audioCtx.destination);
            osc.start(now + delay); osc.stop(now + delay + 0.5);
        });
    };

    const spawnParticles = (x, y) => {
        if (!window._effectsEnabled || !window._effectsEnabled()) return;
        const canvas = document.getElementById('fx-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth; canvas.height = window.innerHeight;
        const colors = ['#7C3AED','#a78bfa','#FBBF24','#f472b6','#34d399'];
        const particles = [];
        for (let i = 0; i < 35; i++) {
            const angle = Math.random() * Math.PI * 2;
            const vel = Math.random() * 14 + 4;
            particles.push({ x, y, vx: Math.cos(angle)*vel, vy: Math.sin(angle)*vel, life: 1, color: colors[Math.floor(Math.random()*colors.length)], size: Math.random()*5+2 });
        }
        const animate = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            particles.forEach((p, i) => {
                p.x += p.vx; p.y += p.vy; p.vy += 0.4; p.life -= 0.02;
                if (p.life <= 0) return;
                ctx.save(); ctx.globalAlpha = p.life;
                ctx.fillStyle = p.color; ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI*2); ctx.fill(); ctx.restore();
            });
            if (particles.some(p => p.life > 0)) requestAnimationFrame(animate);
            else ctx.clearRect(0, 0, canvas.width, canvas.height);
        };
        animate();
    };

    const successMsgs = ["Nailed it! 🎯", "Excellent work! ⭐", "Momentum building! 🚀", "Keep it up! 💪"];
    const failMsgs = ["Deadline passed. Reset and refocus.", "One step back, two forward.", "Tomorrow's a new start."];

    const renderToast = ({ success = true, title, message }) => {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const div = document.createElement('div');
        div.className = `toast ${success ? '' : 'fail'}`;
        div.innerHTML = `
            <div class="toast-icon">${success ? '🎉' : '⏰'}</div>
            <div><div class="notif-title">${title}</div>
            <div class="notif-msg">${message}</div></div>`;
        container.appendChild(div);
        setTimeout(() => { div.style.transition = 'opacity 0.4s'; div.style.opacity = '0'; setTimeout(() => div.remove(), 400); }, 5000);
    };

    const showToast = (success, e) => {
        const msgs = success ? successMsgs : failMsgs;
        renderToast({
            success,
            title: success ? 'Task Complete!' : 'Deadline Passed',
            message: msgs[Math.floor(Math.random() * msgs.length)]
        });
    };

    window.showToast = (message, type = 'success') => {
        renderToast({
            success: type !== 'error',
            title: type === 'error' ? 'Action Failed' : 'Success',
            message
        });
    };

    const triggerReward = (e) => {
        playSuccess();
        if (e && e.clientX) spawnParticles(e.clientX, e.clientY);
        showToast(true, e);
    };

    const triggerVictory = () => {
        const overlay = document.getElementById('victory-overlay');
        if (!overlay) return;

        // Play sequence of success sounds
        playSuccess();
        setTimeout(playSuccess, 300);
        setTimeout(playSuccess, 600);

        // Explode particles multiple times
        for (let i = 0; i < 6; i++) {
            setTimeout(() => {
                const rx = window.innerWidth * (0.3 + Math.random() * 0.4);
                const ry = window.innerHeight * (0.3 + Math.random() * 0.4);
                spawnParticles(rx, ry);
            }, i * 250);
        }

        overlay.classList.add('active');

        // Allow closing the victory screen
        const closeBtn = document.getElementById('victory-close-btn');
        if (closeBtn) {
            closeBtn.onclick = () => {
                overlay.classList.remove('active');
                // Also show the standard motivational popup after clearing victory screen
                window.MotivPopup && window.MotivPopup.show();
            };
        }
    };

    const triggerFail = () => { showToast(false); };

    return { triggerReward, triggerFail, triggerVictory };
})();
