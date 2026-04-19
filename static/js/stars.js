// Live Moving Stars Background
(function() {
    const canvas = document.getElementById('stars-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let W, H, stars = [];

    const resize = () => {
        W = canvas.width = window.innerWidth;
        H = canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const N_STARS = 180;
    for (let i = 0; i < N_STARS; i++) {
        stars.push({
            x: Math.random() * W,
            y: Math.random() * H,
            r: Math.random() * 1.5 + 0.2,
            alpha: Math.random(),
            alphaDir: Math.random() > 0.5 ? 1 : -1,
            alphaSpeed: Math.random() * 0.005 + 0.001,
            vx: (Math.random() - 0.5) * 0.12,
            vy: (Math.random() - 0.5) * 0.12,
        });
    }

    // Shooting stars
    let shooters = [];
    const addShooter = () => {
        shooters.push({
            x: Math.random() * W * 0.7,
            y: Math.random() * H * 0.4,
            len: Math.random() * 120 + 60,
            speed: Math.random() * 6 + 4,
            angle: Math.PI / 6 + (Math.random() - 0.5) * 0.3,
            life: 1.0,
        });
    };
    setInterval(addShooter, 4000);

    const draw = () => {
        ctx.clearRect(0, 0, W, H);

        // Stars
        stars.forEach(s => {
            s.x += s.vx; s.y += s.vy;
            s.alpha += s.alphaDir * s.alphaSpeed;
            if (s.alpha >= 1 || s.alpha <= 0.05) s.alphaDir *= -1;
            if (s.x < 0) s.x = W; if (s.x > W) s.x = 0;
            if (s.y < 0) s.y = H; if (s.y > H) s.y = 0;
            ctx.save();
            ctx.globalAlpha = s.alpha * 0.6;
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // Shooting stars
        shooters = shooters.filter(s => s.life > 0);
        shooters.forEach(s => {
            const ex = s.x + Math.cos(s.angle) * s.len;
            const ey = s.y + Math.sin(s.angle) * s.len;
            ctx.save();
            ctx.globalAlpha = s.life * 0.7;
            const grad = ctx.createLinearGradient(s.x, s.y, ex, ey);
            grad.addColorStop(0, 'rgba(255,255,255,0)');
            grad.addColorStop(1, 'rgba(167,139,250,0.9)');
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(s.x, s.y);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.restore();
            s.x += Math.cos(s.angle) * s.speed;
            s.y += Math.sin(s.angle) * s.speed;
            s.life -= 0.02;
        });

        requestAnimationFrame(draw);
    };
    draw();
})();
