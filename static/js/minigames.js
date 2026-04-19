window.MiniGames = (() => {
    const overlay    = document.getElementById('game-overlay');
    const canvas     = document.getElementById('game-canvas');
    const ctx        = canvas ? canvas.getContext('2d') : null;
    const titleEl    = document.getElementById('game-overlay-title');
    const timerBar   = document.getElementById('game-timer-bar');
    const timerLabel = document.getElementById('game-timer-label');

    let activeInterval = null;
    let boundKey = null;
    let boundClick = null;
    let autoCloseTimeout = null;
    let autoCloseInterval = null;

    const GAME_DURATION = 5 * 60; // 5 minutes in seconds
    const getPointerPosition = (event) => {
        const rect = canvas.getBoundingClientRect();
        return {
            x: ((event.clientX - rect.left) * canvas.width) / rect.width,
            y: ((event.clientY - rect.top) * canvas.height) / rect.height,
        };
    };

    const safeClose = () => {
        if (activeInterval)    { clearInterval(activeInterval);  activeInterval = null; }
        if (autoCloseTimeout)  { clearTimeout(autoCloseTimeout); autoCloseTimeout = null; }
        if (autoCloseInterval) { clearInterval(autoCloseInterval); autoCloseInterval = null; }
        if (boundKey)   { document.removeEventListener('keydown', boundKey); boundKey = null; }
        if (boundClick) { canvas.removeEventListener('click', boundClick);   boundClick = null; }
        overlay.classList.add('hidden');
    };

    document.getElementById('close-game-btn').addEventListener('click', safeClose);

    const startGameTimer = () => {
        let remaining = GAME_DURATION;
        const update = () => {
            const m = Math.floor(remaining / 60), s = remaining % 60;
            if (timerLabel) timerLabel.textContent = `${m}:${String(s).padStart(2,'0')}`;
            const pct = (remaining / GAME_DURATION) * 100;
            if (timerBar) timerBar.style.setProperty('--bar-pct', pct + '%');
            remaining--;
            if (remaining < 0) { safeClose(); MiniGames.loadScores(); }
        };
        update();
        autoCloseInterval = setInterval(update, 1000);
    };

    const GAMES = ['snake', 'memory', 'target', 'reflex'];

    const launchRandom = (fromType) => {
        const pick = GAMES[Math.floor(Math.random() * GAMES.length)];
        const names = { snake:'🐍 Snake', memory:'🧠 Memory Match', target:'🎯 Target Click', reflex:'⚡ Reflex Test' };
        safeClose();
        overlay.classList.remove('hidden');
        if (timerLabel) timerLabel.textContent = '5:00';
        if (timerBar)   timerBar.style.setProperty('--bar-pct', '100%');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        const heading = { daily:'Daily', weekly:'Weekly', monthly:'Monthly' }[fromType] || 'All';
        if (titleEl) titleEl.textContent = `🏆 ${heading} Complete! – ${names[pick]}`;
        window.Gamification && window.Gamification.triggerFail && (() => {})(); // silence – reward already triggered
        startGameTimer();
        if (pick === 'snake')  startSnake();
        if (pick === 'memory') startMemory();
        if (pick === 'target') startTarget();
        if (pick === 'reflex') startReflex();
    };

    // Manual play buttons
    document.querySelectorAll('.play-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const game = btn.closest('.game-card').getAttribute('data-game');
            const names = { snake:'🐍 Snake', memory:'🧠 Memory Match', target:'🎯 Target Click', reflex:'⚡ Reflex Test' };
            safeClose();
            overlay.classList.remove('hidden');
            if (timerLabel) timerLabel.textContent = '5:00';
            if (timerBar)   timerBar.style.setProperty('--bar-pct', '100%');
            if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
            if (titleEl) titleEl.textContent = names[game] || game;
            startGameTimer();
            if (game === 'snake')  startSnake();
            else if (game === 'memory') startMemory();
            else if (game === 'target') startTarget();
            else if (game === 'reflex') startReflex();
            else drawText('Coming soon! 🚧', 250, 210);
        });
    });

    /* Helper */
    const drawText = (msg, x, y, color='#a78bfa', size=22) => {
        ctx.fillStyle = color; ctx.font = `${size}px Inter`;
        ctx.textAlign = 'center'; ctx.fillText(msg, x, y);
    };

    const saveScore = (game, score) => {
        fetch('api.php/scores', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({game, score}) });
    };

    // ===== SNAKE =====
    function startSnake() {
        let snake=[{x:240,y:200}], dx=10, dy=0, food=rf(), score=0, running=true;
        function rf(){ return {x:Math.floor(Math.random()*50)*10, y:Math.floor(Math.random()*42)*10}; }
        boundKey = (e) => {
            if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) e.preventDefault();
            if(e.key==='ArrowLeft'&&dx===0){dx=-10;dy=0;}
            else if(e.key==='ArrowRight'&&dx===0){dx=10;dy=0;}
            else if(e.key==='ArrowUp'&&dy===0){dx=0;dy=-10;}
            else if(e.key==='ArrowDown'&&dy===0){dx=0;dy=10;}
        };
        document.addEventListener('keydown', boundKey);
        activeInterval = setInterval(() => {
            if(!running) return;
            const head={x:snake[0].x+dx, y:snake[0].y+dy};
            if(head.x<0||head.x>=500||head.y<0||head.y>=420||snake.slice(1).some(s=>s.x===head.x&&s.y===head.y)){
                running=false; saveScore('snake',score);
                ctx.fillStyle='rgba(0,0,0,0.7)'; ctx.fillRect(0,0,500,420);
                drawText('Game Over!',250,195,'#ef4444',32); drawText(`Score: ${score}`,250,238,'#fff',22);
                return;
            }
            snake.unshift(head);
            if(Math.abs(head.x-food.x)<10&&Math.abs(head.y-food.y)<10){score+=10;food=rf();}
            else snake.pop();
            ctx.fillStyle='#0d0d14'; ctx.fillRect(0,0,500,420);
            snake.forEach((s,i)=>{ ctx.fillStyle=i===0?'#7C3AED':'#a78bfa'; ctx.fillRect(s.x,s.y,9,9); });
            ctx.fillStyle='#f97316'; ctx.beginPath(); ctx.arc(food.x+4,food.y+4,5,0,Math.PI*2); ctx.fill();
            drawText(`Score: ${score}`,45,16,'#a78bfa',13);
        }, 120);
    }

    // ===== MEMORY MATCH =====
    function startMemory() {
        const emojis=['🎯','🚀','⭐','🔥','🧩','💎','🎮','🌈'];
        const deck=[...emojis,...emojis].sort(()=>Math.random()-0.5);
        const cards=deck.map((sym,i)=>({sym,x:(i%4)*110+30,y:Math.floor(i/4)*100+10,w:90,h:85,flipped:false,matched:false}));
        let picked=[],canFlip=true;
        const draw=()=>{
            ctx.fillStyle='#0d0d14'; ctx.fillRect(0,0,500,420);
            cards.forEach(c=>{
                ctx.fillStyle=c.matched?'rgba(124,58,237,0.2)':c.flipped?'#1a1a2e':'#12121a';
                ctx.strokeStyle=c.matched?'#7C3AED':'rgba(255,255,255,0.1)';
                ctx.lineWidth=2; ctx.beginPath(); ctx.roundRect(c.x,c.y,c.w,c.h,8); ctx.fill(); ctx.stroke();
                if(c.flipped||c.matched){ctx.font='32px serif';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText(c.sym,c.x+c.w/2,c.y+c.h/2+11);}
            });
        };
        draw();
        boundClick=(e)=>{
            if(!canFlip) return;
            const { x: mx, y: my } = getPointerPosition(e);
            const hit=cards.find(c=>mx>c.x&&mx<c.x+c.w&&my>c.y&&my<c.y+c.h&&!c.flipped&&!c.matched);
            if(!hit) return;
            hit.flipped=true; picked.push(hit); draw();
            if(picked.length===2){
                canFlip=false;
                setTimeout(()=>{
                    if(picked[0].sym===picked[1].sym){picked[0].matched=true;picked[1].matched=true;}
                    else{picked[0].flipped=false;picked[1].flipped=false;}
                    picked=[]; canFlip=true; draw();
                    if(cards.every(c=>c.matched)){saveScore('memory',cards.length*10);ctx.fillStyle='rgba(0,0,0,0.7)';ctx.fillRect(0,0,500,420);drawText('You Win! 🏆',250,210,'#a78bfa',36);}
                },800);
            }
        };
        canvas.addEventListener('click',boundClick);
    }

    // ===== TARGET CLICK =====
    function startTarget() {
        let score=0,timeLeft=30,target=nt();
        function nt(){return{x:30+Math.random()*430,y:30+Math.random()*360,r:25};}
        const draw=()=>{
            ctx.fillStyle='#0d0d14';ctx.fillRect(0,0,500,420);
            ctx.fillStyle='#ef4444';ctx.beginPath();ctx.arc(target.x,target.y,target.r,0,Math.PI*2);ctx.fill();
            ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(target.x,target.y,target.r/3,0,Math.PI*2);ctx.fill();
            drawText(`Score: ${score}`,60,22,'#a78bfa',15);
            drawText(`Time: ${timeLeft}s`,440,22,'#f59e0b',15);
        };
        boundClick=(e)=>{const { x, y } = getPointerPosition(e);const dx=x-target.x,dy=y-target.y;if(Math.sqrt(dx*dx+dy*dy)<target.r){score++;target=nt();draw();}};
        canvas.addEventListener('click',boundClick);
        draw();
        activeInterval=setInterval(()=>{timeLeft--;if(timeLeft<=0){clearInterval(activeInterval);canvas.removeEventListener('click',boundClick);saveScore('target',score);ctx.fillStyle='rgba(0,0,0,0.7)';ctx.fillRect(0,0,500,420);drawText('Time Up!',250,200,'#ef4444',32);drawText(`Score: ${score}`,250,245,'#fff',22);}else draw();},1000);
    }

    // ===== REFLEX TEST =====
    function startReflex() {
        let state='waiting',start=0;
        const reset=()=>{
            state='waiting';ctx.fillStyle='#12121a';ctx.fillRect(0,0,500,420);
            drawText('Reflex Test',250,175,'#a78bfa',28);
            drawText('Click when the screen turns GREEN!',250,220,'#6b7280',16);
            setTimeout(()=>{if(state==='waiting'){state='ready';start=Date.now();ctx.fillStyle='#16a34a';ctx.fillRect(0,0,500,420);drawText('Click NOW! ⚡',250,210,'#fff',36);}},1500+Math.random()*3000);
        };
        reset();
        boundClick=(e)=>{
            if(state==='ready'){const ms=Date.now()-start;state='done';ctx.fillStyle='#0d0d14';ctx.fillRect(0,0,500,420);drawText(`${ms}ms`,250,195,'#a78bfa',52);drawText('Click to try again',250,255,'#6b7280',16);saveScore('reflex',ms);}
            else if(state==='done'){reset();}
            else if(state==='waiting'){state='done';ctx.fillStyle='#0d0d14';ctx.fillRect(0,0,500,420);drawText('Too early! 😅',250,195,'#ef4444',28);drawText('Click to retry',250,240,'#6b7280',16);}
        };
        canvas.addEventListener('click',boundClick);
    }

    const loadScores = async () => {
        const res    = await fetch('api.php/scores');
        const scores = await res.json();
        const el     = document.getElementById('highscores-list');
        if (!el) return;
        if (!scores.length) { el.innerHTML='<div class="hs-row"><span style="color:var(--text-muted)">No scores yet. Play a game!</span></div>'; return; }
        el.innerHTML = scores.map(s=>`<div class="hs-row"><span class="hs-game">${s.game}</span><span class="hs-score">${s.score}</span><span class="hs-date">${(s.achieved_at||'').replace('T',' ').slice(0,19)}</span></div>`).join('');
    };

    const MiniGames = { loadScores, launchRandom };
    return MiniGames;
})();
