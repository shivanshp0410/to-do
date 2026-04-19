// ===== CARTOON SPEAKER — fires on weekly task complete =====
window.CartoonSpeaker = (() => {
    const MOTIV_LINES = [
        "You're building unstoppable momentum!",
        "Each task is a step toward greatness.",
        "Consistency is your superpower — keep going!",
        "You show up, you win. Every. Single. Time.",
        "Progress made. Legends are built this way.",
        "Small steps. Big results. You're proof.",
        "Discipline beats motivation — and you have both!",
        "One task at a time, you're changing your future.",
        "Hard work in silence, success speaks loudly.",
        "You didn't wait — you acted. That's the difference.",
    ];

    const FUTURE_WISHES = [
        "Keep this energy all week — it looks great on you! 🌟",
        "Tomorrow, do it all over again. You've got this! 🚀",
        "Can't wait to see you crush the rest of your goals! 💪",
        "The best version of you is built one task at a time. ✨",
        "On to the next one — you're on a roll! 🎯",
        "Stay consistent and the results will blow your mind! 🔥",
        "Future you is already grateful for what you're doing now. 🙏",
        "Keep the streak alive — every day counts! ⭐",
    ];

    const CHARACTERS = [
        { // Fox
            icon: '🦊',
            bodyColor: '#f97316',
            earColor: '#fff',
            name: 'Finn',
        },
        { // Panda
            icon: '🐼',
            bodyColor: '#e2e8f0',
            earColor: '#0f172a',
            name: 'Panda',
        },
        { // Robot
            icon: '🤖',
            bodyColor: '#7C3AED',
            earColor: '#a78bfa',
            name: 'Robo',
        },
        { // Cat
            icon: '😺',
            bodyColor: '#fbbf24',
            earColor: '#f59e0b',
            name: 'Cleo',
        },
    ];

    let overlay = null;
    let speakTimeout = null;
    let hideTimeout = null;

    const build = () => {
        if (document.getElementById('cartoon-overlay')) return;
        overlay = document.createElement('div');
        overlay.id = 'cartoon-overlay';
        overlay.innerHTML = `
            <div class="cartoon-card" id="cartoon-card">
                <button class="cartoon-close" id="cartoon-close-btn" title="Close">×</button>
                <div class="cartoon-char" id="cartoon-char">
                    <div class="cartoon-face" id="cartoon-face">
                        <span class="cartoon-icon" id="cartoon-icon">🦊</span>
                        <div class="cartoon-eyes">
                            <div class="cartoon-eye"><div class="cartoon-pupil"></div></div>
                            <div class="cartoon-eye"><div class="cartoon-pupil"></div></div>
                        </div>
                        <div class="cartoon-mouth" id="cartoon-mouth"></div>
                    </div>
                    <div class="cartoon-body" id="cartoon-body"></div>
                    <div class="cartoon-bounce-shadow"></div>
                </div>
                <div class="cartoon-bubble" id="cartoon-bubble">
                    <span id="cartoon-bubble-text">...</span>
                </div>
            </div>`;
        document.body.appendChild(overlay);

        document.getElementById('cartoon-close-btn').addEventListener('click', close);
        overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    };

    const close = () => {
        if (speakTimeout) { clearTimeout(speakTimeout); speakTimeout = null; }
        if (hideTimeout)  { clearTimeout(hideTimeout);  hideTimeout = null; }
        window.speechSynthesis && window.speechSynthesis.cancel();
        const card = document.getElementById('cartoon-card');
        if (card) card.classList.add('cartoon-exit');
        setTimeout(() => {
            if (overlay) { overlay.remove(); overlay = null; }
        }, 600);
    };

    const speak = (text, onEnd) => {
        if (!window.speechSynthesis) { onEnd && onEnd(); return; }
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        utt.rate = 0.92; utt.pitch = 1.1; utt.volume = 1;
        // Try to pick a beautiful, natural female voice (prioritizing Windows high-quality voices)
        const voices = window.speechSynthesis.getVoices();
        const prefer = voices.find(v =>
            v.name.toLowerCase().includes('zira') ||    // Windows US Female
            v.name.toLowerCase().includes('hazel') ||   // Windows UK Female
            v.name.toLowerCase().includes('aria') ||    // Windows Online Female
            v.name.toLowerCase().includes('jenny') ||   // Windows Online Female
            v.name.toLowerCase().includes('google uk english female') ||
            v.name.toLowerCase().includes('samantha') ||
            v.name.toLowerCase().includes('female')
        ) || voices[0];
        if (prefer) utt.voice = prefer;
        utt.onend = () => { onEnd && onEnd(); };
        window.speechSynthesis.speak(utt);
    };

    const setBubble = (text, anim = false) => {
        const el = document.getElementById('cartoon-bubble-text');
        if (!el) return;
        el.textContent = text;
        if (anim) {
            const bubble = document.getElementById('cartoon-bubble');
            if (bubble) { bubble.classList.remove('bubble-pop'); void bubble.offsetWidth; bubble.classList.add('bubble-pop'); }
        }
    };

    const animateMouth = (active) => {
        const mouth = document.getElementById('cartoon-mouth');
        if (!mouth) return;
        if (active) mouth.classList.add('talking');
        else        mouth.classList.remove('talking');
    };

    const show = (taskName) => {
        if (!(window._soundEnabled ? window._soundEnabled() : true)) return;

        build();

        const char = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
        const motiv = MOTIV_LINES[Math.floor(Math.random() * MOTIV_LINES.length)];
        const wish  = FUTURE_WISHES[Math.floor(Math.random() * FUTURE_WISHES.length)];

        const iconEl = document.getElementById('cartoon-icon');
        const bodyEl = document.getElementById('cartoon-body');
        if (iconEl) iconEl.textContent = char.icon;
        if (bodyEl) bodyEl.style.background = char.bodyColor;

        // Phase 1: Say task name
        setBubble(`✅ "${taskName}" — Done!`, true);
        animateMouth(true);
        speak(`Great job! You completed: ${taskName}.`, () => {
            animateMouth(false);

            // Phase 2: Motivational line
            speakTimeout = setTimeout(() => {
                setBubble(motiv, true);
                animateMouth(true);
                speak(motiv, () => {
                    animateMouth(false);

                    // Phase 3: Future wish
                    speakTimeout = setTimeout(() => {
                        setBubble(wish, true);
                        animateMouth(true);
                        speak(wish, () => {
                            animateMouth(false);
                            // Auto-hide 3s after speaking ends
                            hideTimeout = setTimeout(close, 3000);
                        });
                    }, 400);
                });
            }, 400);
        });

        // Safety: auto-close after 30s regardless
        hideTimeout = setTimeout(close, 30000);
    };

    return { show, close };
})();
