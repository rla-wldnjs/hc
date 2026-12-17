// js/ad_video.js - 모동플래너 30초 공식 광고영상 캔버스 렌더러 및 비디오 익스포터

// Canvas 2D roundRect 폴리필 (구형 브라우저 완벽 호환)
if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
        if (typeof r === 'undefined') r = 0;
        if (typeof r === 'number') r = { tl: r, tr: r, br: r, bl: r };
        this.beginPath();
        this.moveTo(x + r.tl, y);
        this.lineTo(x + w - r.tr, y);
        this.quadraticCurveTo(x + w, y, x + w, y + r.tr);
        this.lineTo(x + w, y + h - r.br);
        this.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h);
        this.lineTo(x + r.bl, y + h);
        this.quadraticCurveTo(x, y + h, x, y + h - r.bl);
        this.lineTo(x, y + r.tl);
        this.quadraticCurveTo(x, y, x + r.tl, y);
        this.closePath();
        return this;
    };
}

class ModongCommercialVideo {
    constructor() {
        this.canvas = document.getElementById('video-canvas');
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        this.duration = 32.0; // 32초 CM
        this.currentTime = 0;
        this.isPlaying = false;
        this.lastFrameTime = 0;
        this.animId = null;

        // 오디오 시스템
        this.audioCtx = null;
        this.audioGain = null;
        this.volume = 0.75;
        this.bgmTimer = null;
        this.bgmStep = 0;
        this.lastTriggeredScene = -1;

        // 비디오 녹화기
        this.mediaRecorder = null;
        this.recordedChunks = [];
        this.isRecording = false;

        // 이미지 에셋 로딩
        this.images = {
            banner: new Image(),
            alarm: new Image(),
            planner: new Image()
        };

        const onImgLoad = () => {
            this.renderCurrentFrame();
        };

        this.images.banner.onload = onImgLoad;
        this.images.alarm.onload = onImgLoad;
        this.images.planner.onload = onImgLoad;

        this.images.banner.src = 'promo_banner.jpg';
        this.images.alarm.src = 'promo_alarm.jpg';
        this.images.planner.src = 'promo_planner.jpg';

        // 파티클 (꽃잎, 별가루, 단풍/잎사귀)
        this.particles = [];
        this.initParticles();

        // 씬 구성 (총 6막)
        this.scenes = [
            {
                start: 0,
                end: 5.0,
                tag: 'PROLOGUE',
                title: '매일 아침 피곤하고 지루했던 일상...',
                desc: '아직도 딱딱한 플래너와 끄고 다시 자는 알람을 쓰고 계신가요?',
                render: (t, p) => this.renderScene1(t, p)
            },
            {
                start: 5.0,
                end: 11.0,
                tag: 'NEW LIFE',
                title: '당신을 위한 힐링 공간, 🏝️ 모동플래너',
                desc: '모여봐요 동물의 숲 감성의 아늑한 3D 방에서 펼쳐지는 새로운 하루!',
                render: (t, p) => this.renderScene2(t, p)
            },
            {
                start: 11.0,
                end: 17.0,
                tag: 'WAKE UP MISSION',
                title: '절대 다시 잘 수 없는 ⏰ 스마트 기상 알람',
                desc: '잡초 뽑기 🌿, 모닝 체조 연타 🤸, 두뇌 수학 퀴즈 ➕ 로 상쾌한 기상 완료!',
                render: (t, p) => this.renderScene3(t, p)
            },
            {
                start: 17.0,
                end: 23.0,
                tag: 'REWARD & GROWTH',
                title: '할 일을 완료할 때마다 쏟아지는 🪙 벨 & 레벨업!',
                desc: '주간 일정표 체크로 성취감 폭발! 나만의 캐릭터가 성장합니다.',
                render: (t, p) => this.renderScene4(t, p)
            },
            {
                start: 23.0,
                end: 28.0,
                tag: 'CUSTOM & DIARY',
                title: '나만의 아늑한 인테리어와 📖 감성 비밀일기',
                desc: '가구 배치, 옷과 헤어 코디, 날씨와 기분을 스티커로 남기는 힐링 루틴',
                render: (t, p) => this.renderScene5(t, p)
            },
            {
                start: 28.0,
                end: 32.0,
                tag: 'START NOW',
                title: '지금 나만의 섬에서 하루를 시작하세요! ✨',
                desc: '모동플래너 (IslandDay) - 당신의 일상이 게임처럼 즐거워집니다.',
                render: (t, p) => this.renderScene6(t, p)
            }
        ];

        this.bindEvents();
        this.renderCurrentFrame();

        // 무음으로 미리보기 루프 시작 (페이지 열리자마자 바로 움직임)
        this.startSilentPreview();
    }

    initParticles() {
        this.particles = [];
        for (let i = 0; i < 40; i++) {
            this.particles.push({
                x: Math.random() * 1920,
                y: Math.random() * 1080,
                speedY: 1 + Math.random() * 2,
                speedX: Math.sin(Math.random() * Math.PI * 2) * 1.5,
                size: 8 + Math.random() * 14,
                rot: Math.random() * Math.PI * 2,
                rotSpeed: 0.02 + Math.random() * 0.04,
                type: Math.random() > 0.5 ? 'leaf' : 'star'
            });
        }
    }

    bindEvents() {
        const btnStart = document.getElementById('btn-start-play');
        const startCurtain = document.getElementById('start-curtain');
        const btnPlayPause = document.getElementById('btn-play-pause');
        const btnReplay = document.getElementById('btn-replay');
        const btnSoundToggle = document.getElementById('btn-sound-toggle');
        const volumeSlider = document.getElementById('volume-slider');
        const timelineBar = document.getElementById('timeline-bar');
        const btnFullscreen = document.getElementById('btn-fullscreen');
        const btnRecord = document.getElementById('btn-record-download');
        const chips = document.querySelectorAll('.chip-btn');

        if (btnStart) {
            btnStart.addEventListener('click', () => {
                this.initAudio();
                if (startCurtain) startCurtain.classList.add('hidden');
                this.seek(0);
                this.play();
            });
        }

        if (btnPlayPause) {
            btnPlayPause.addEventListener('click', () => {
                this.initAudio();
                if (startCurtain) startCurtain.classList.add('hidden');
                if (this.isPlaying) {
                    this.pause();
                } else {
                    this.play();
                }
            });
        }

        if (btnReplay) {
            btnReplay.addEventListener('click', () => {
                this.seek(0);
                this.play();
            });
        }

        if (btnSoundToggle) {
            btnSoundToggle.addEventListener('click', () => {
                if (!this.audioGain) this.initAudio();
                if (this.volume > 0) {
                    this.setVolume(0);
                    btnSoundToggle.textContent = '🔇';
                    if (volumeSlider) volumeSlider.value = 0;
                } else {
                    this.setVolume(0.75);
                    btnSoundToggle.textContent = '🔊';
                    if (volumeSlider) volumeSlider.value = 0.75;
                }
            });
        }

        if (volumeSlider) {
            volumeSlider.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                this.setVolume(val);
                if (btnSoundToggle) {
                    btnSoundToggle.textContent = val === 0 ? '🔇' : (val < 0.5 ? '🔉' : '🔊');
                }
            });
        }

        if (timelineBar) {
            timelineBar.addEventListener('click', (e) => {
                const rect = timelineBar.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                this.seek(ratio * this.duration);
            });
        }

        chips.forEach(chip => {
            chip.addEventListener('click', () => {
                const targetTime = parseFloat(chip.dataset.time);
                if (startCurtain) startCurtain.classList.add('hidden');
                this.initAudio();
                this.seek(targetTime);
                this.play();
            });
        });

        if (btnFullscreen) {
            btnFullscreen.addEventListener('click', () => {
                const viewport = document.getElementById('video-viewport');
                if (!document.fullscreenElement) {
                    if (viewport && viewport.requestFullscreen) {
                        viewport.requestFullscreen().catch(err => console.log(err));
                    }
                } else {
                    document.exitFullscreen();
                }
            });
        }

        if (btnRecord) {
            btnRecord.addEventListener('click', () => {
                this.startRecordingAndDownload();
            });
        }

        // 커튼 영역 어디를 클릭해도 즉시 소리와 함께 재생 시작
        if (startCurtain) {
            startCurtain.addEventListener('click', (e) => {
                if (e.target !== btnStart) {
                    this.initAudio();
                    startCurtain.classList.add('hidden');
                    this.seek(0);
                    this.play();
                }
            });
        }

        // 키보드 단축키 & 핫키 시스템
        window.addEventListener('keydown', (e) => {
            // 인풋 포커스 중이 아닐 때만 동작
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

            const key = e.key.toLowerCase();
            if (key === ' ' || key === 'k') {
                e.preventDefault();
                this.initAudio();
                if (startCurtain) startCurtain.classList.add('hidden');
                if (this.isPlaying) this.pause(); else this.play();
            } else if (key === 'm') {
                if (btnSoundToggle) btnSoundToggle.click();
            } else if (key === 'f') {
                if (btnFullscreen) btnFullscreen.click();
            } else if (key === 'r') {
                if (btnReplay) btnReplay.click();
            } else if (key === 'p' || key === 'escape') {
                // 앱(index.html)으로 바로가기
                window.location.href = 'index.html';
            }
        });

        // 부모 창(index.html)과의 통신 (postMessage)
        window.addEventListener('message', (e) => {
            if (e.data && e.data.action === 'play') {
                this.initAudio();
                if (startCurtain) startCurtain.classList.add('hidden');
                this.seek(0);
                this.play();
            }
        });

        // URL 파라미터(?autoplay=1 또는 #play)로 바로 실행 요청 시 자동 재생
        const params = new URLSearchParams(window.location.search);
        if (params.get('autoplay') === '1' || window.location.hash.includes('play')) {
            setTimeout(() => {
                try {
                    this.initAudio();
                    if (startCurtain) startCurtain.classList.add('hidden');
                    this.seek(0);
                    this.play();
                } catch (err) {
                    console.log('Autoplay audio policy deferred:', err);
                }
            }, 100);
        }
    }

    startSilentPreview() {
        this.isPlaying = true;
        this.lastFrameTime = performance.now();
        this.loop(performance.now());
    }

    initAudio() {
        if (!this.audioCtx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioContext();
            this.audioGain = this.audioCtx.createGain();
            this.audioGain.gain.setValueAtTime(this.volume, this.audioCtx.currentTime);
            this.audioGain.connect(this.audioCtx.destination);
        }
        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
        if (!this.bgmTimer) {
            this.startBgmLoop();
        }
    }

    setVolume(vol) {
        this.volume = vol;
        if (this.audioGain && this.audioCtx) {
            this.audioGain.gain.setValueAtTime(vol, this.audioCtx.currentTime);
        }
    }

    play() {
        if (this.isPlaying && this.bgmTimer) return;
        this.isPlaying = true;
        const btnPlayPause = document.getElementById('btn-play-pause');
        if (btnPlayPause) btnPlayPause.textContent = '⏸';
        this.lastFrameTime = performance.now();
        if (this.audioCtx) this.startBgmLoop();
        if (!this.animId) this.loop(performance.now());
    }

    pause() {
        this.isPlaying = false;
        const btnPlayPause = document.getElementById('btn-play-pause');
        if (btnPlayPause) btnPlayPause.textContent = '▶';
        if (this.animId) {
            cancelAnimationFrame(this.animId);
            this.animId = null;
        }
        this.stopBgmLoop();
    }

    seek(time) {
        this.currentTime = Math.max(0, Math.min(this.duration, time));
        this.lastTriggeredScene = -1;
        this.updateUI();
        this.renderCurrentFrame();
    }

    loop(timestamp) {
        if (!this.isPlaying) return;
        const dt = (timestamp - this.lastFrameTime) / 1000;
        this.lastFrameTime = timestamp;

        this.currentTime += dt;
        if (this.currentTime >= this.duration) {
            this.currentTime = 0; // 루프 재생
            this.lastTriggeredScene = -1;
        }

        this.checkSceneAudioTriggers();
        this.updateUI();
        this.renderCurrentFrame();

        this.animId = requestAnimationFrame((ts) => this.loop(ts));
    }

    checkSceneAudioTriggers() {
        if (!this.audioCtx || this.volume === 0) return;
        const sceneIndex = this.scenes.findIndex(s => this.currentTime >= s.start && this.currentTime < s.end);
        if (sceneIndex !== -1 && sceneIndex !== this.lastTriggeredScene) {
            this.lastTriggeredScene = sceneIndex;
            this.playSceneSfx(sceneIndex);
        }
    }

    playSceneSfx(idx) {
        if (!this.audioCtx || this.volume === 0) return;
        if (idx === 0) this.playClockTick();
        else if (idx === 1) this.playChime();
        else if (idx === 2) this.playAlarmSfx();
        else if (idx === 3) this.playCoinFanfare();
        else if (idx === 4) this.playDiarySfx();
        else if (idx === 5) this.playGrandFanfare();
    }

    startBgmLoop() {
        this.stopBgmLoop();
        if (!this.audioCtx) return;

        const notes = [
            523.25, 659.25, 783.99, 1046.50,
            880.00, 783.99, 659.25, 523.25,
            587.33, 659.25, 783.99, 880.00,
            783.99, 659.25, 587.33, 523.25
        ];
        const bassNotes = [261.63, 329.63, 392.00, 349.23];

        this.bgmStep = 0;
        this.bgmTimer = setInterval(() => {
            if (!this.isPlaying || !this.audioCtx || this.volume === 0) return;
            const now = this.audioCtx.currentTime;

            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            const noteFreq = notes[this.bgmStep % notes.length];

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(noteFreq, now);

            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

            osc.connect(gain);
            gain.connect(this.audioGain);

            osc.start(now);
            osc.stop(now + 0.24);

            if (this.bgmStep % 4 === 0) {
                const bassOsc = this.audioCtx.createOscillator();
                const bassGain = this.audioCtx.createGain();
                const bFreq = bassNotes[(this.bgmStep / 4) % bassNotes.length];

                bassOsc.type = 'sine';
                bassOsc.frequency.setValueAtTime(bFreq, now);

                bassGain.gain.setValueAtTime(0.12, now);
                bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

                bassOsc.connect(bassGain);
                bassGain.connect(this.audioGain);

                bassOsc.start(now);
                bassOsc.stop(now + 0.65);
            }

            this.bgmStep++;
        }, 220);
    }

    stopBgmLoop() {
        if (this.bgmTimer) {
            clearInterval(this.bgmTimer);
            this.bgmTimer = null;
        }
    }

    playClockTick() {
        const now = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.05);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(gain);
        gain.connect(this.audioGain);
        osc.start(now);
        osc.stop(now + 0.06);
    }

    playChime() {
        const now = this.audioCtx.currentTime;
        [523.25, 659.25, 783.99, 1046.50].forEach((freq, idx) => {
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.08);
            gain.gain.setValueAtTime(0.15, now + idx * 0.08);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.4);
            osc.connect(gain);
            gain.connect(this.audioGain);
            osc.start(now + idx * 0.08);
            osc.stop(now + idx * 0.08 + 0.45);
        });
    }

    playAlarmSfx() {
        const now = this.audioCtx.currentTime;
        for (let i = 0; i < 4; i++) {
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(880, now + i * 0.12);
            gain.gain.setValueAtTime(0.12, now + i * 0.12);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.08);
            osc.connect(gain);
            gain.connect(this.audioGain);
            osc.start(now + i * 0.12);
            osc.stop(now + i * 0.12 + 0.09);
        }
    }

    playCoinFanfare() {
        const now = this.audioCtx.currentTime;
        [987.77, 1318.51, 1567.98].forEach((freq, idx) => {
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.09);
            gain.gain.setValueAtTime(0.2, now + idx * 0.09);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.3);
            osc.connect(gain);
            gain.connect(this.audioGain);
            osc.start(now + idx * 0.09);
            osc.stop(now + idx * 0.09 + 0.35);
        });
    }

    playDiarySfx() {
        const now = this.audioCtx.currentTime;
        [440, 554.37, 659.25].forEach((freq, idx) => {
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + idx * 0.1);
            gain.gain.setValueAtTime(0.18, now + idx * 0.1);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.5);
            osc.connect(gain);
            gain.connect(this.audioGain);
            osc.start(now + idx * 0.1);
            osc.stop(now + idx * 0.1 + 0.55);
        });
    }

    playGrandFanfare() {
        const now = this.audioCtx.currentTime;
        const chords = [523.25, 659.25, 783.99, 1046.50, 1318.51];
        chords.forEach((freq, idx) => {
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.06);
            gain.gain.setValueAtTime(0.22, now + idx * 0.06);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.7);
            osc.connect(gain);
            gain.connect(this.audioGain);
            osc.start(now + idx * 0.06);
            osc.stop(now + idx * 0.06 + 0.75);
        });
    }

    updateUI() {
        const progress = (this.currentTime / this.duration) * 100;
        const progEl = document.getElementById('timeline-progress');
        const timeEl = document.getElementById('time-current');
        if (progEl) progEl.style.width = `${progress}%`;
        if (timeEl) timeEl.textContent = this.formatTime(this.currentTime);

        const currentScene = this.scenes.find(s => this.currentTime >= s.start && this.currentTime < s.end) || this.scenes[0];
        const tagEl = document.getElementById('overlay-tag');
        const titleEl = document.getElementById('overlay-title');
        const descEl = document.getElementById('overlay-desc');
        if (tagEl) tagEl.textContent = currentScene.tag;
        if (titleEl) titleEl.textContent = currentScene.title;
        if (descEl) descEl.textContent = currentScene.desc;

        const sceneIndex = this.scenes.indexOf(currentScene);
        document.querySelectorAll('.chip-btn').forEach((chip, idx) => {
            chip.classList.toggle('active', idx === sceneIndex);
        });
    }

    formatTime(sec) {
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    renderCurrentFrame() {
        if (!this.ctx) return;
        const currentScene = this.scenes.find(s => this.currentTime >= s.start && this.currentTime < s.end) || this.scenes[this.scenes.length - 1];
        const sceneProgress = Math.max(0, Math.min(1, (this.currentTime - currentScene.start) / (currentScene.end - currentScene.start)));

        this.ctx.clearRect(0, 0, 1920, 1080);
        currentScene.render(this.currentTime, sceneProgress);
        this.renderParticles();
        this.renderCinemaVignette();
    }

    renderScene1(t, p) {
        const ctx = this.ctx;
        const grad = ctx.createLinearGradient(0, 0, 1920, 1080);
        grad.addColorStop(0, '#1a2228');
        grad.addColorStop(1, '#0e1418');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1920, 1080);

        ctx.save();
        ctx.translate(960, 500);
        const scale = 1.0 - p * 0.05;
        ctx.scale(scale, scale);

        ctx.beginPath();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 4;
        ctx.roundRect(-450, -280, 900, 560, 24);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 36px Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('📅 딱딱하고 지루한 기존 플래너...', 0, -180);

        ctx.font = '28px Pretendard, sans-serif';
        ctx.fillStyle = '#64748b';
        ctx.fillText('❌ 매일 아침 울려도 무시하는 알람', 0, -80);
        ctx.fillText('❌ 작심삼일로 끝나는 일정 관리', 0, -10);
        ctx.fillText('❌ 재미없는 텍스트 일기장', 0, 60);

        ctx.font = '80px Pretendard, sans-serif';
        ctx.fillText('🤔', 0, 180);
        ctx.restore();

        const lightGrad = ctx.createRadialGradient(960, 540, 10, 960, 540, 1000);
        lightGrad.addColorStop(0, `rgba(255, 240, 180, ${p * 0.4})`);
        lightGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lightGrad;
        ctx.fillRect(0, 0, 1920, 1080);
    }

    renderScene2(t, p) {
        const ctx = this.ctx;
        if (this.images.banner.complete && this.images.banner.naturalWidth > 0) {
            const scale = 1.0 + p * 0.12;
            const panX = -p * 60;
            ctx.save();
            ctx.translate(960 + panX, 540);
            ctx.scale(scale, scale);
            ctx.drawImage(this.images.banner, -960, -540, 1920, 1080);
            ctx.restore();
        } else {
            ctx.fillStyle = '#48a97c';
            ctx.fillRect(0, 0, 1920, 1080);
        }

        ctx.save();
        ctx.translate(340, 240 + Math.sin(t * 3) * 12);
        ctx.beginPath();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = '#48a97c';
        ctx.lineWidth = 6;
        ctx.roundRect(-240, -70, 480, 140, 28);
        ctx.fill();
        ctx.stroke();

        ctx.font = 'bold 38px Pretendard, sans-serif';
        ctx.fillStyle = '#245037';
        ctx.textAlign = 'center';
        ctx.fillText('✨ 3D 아늑한 나만의 방', 0, -6);
        ctx.font = 'bold 24px Pretendard, sans-serif';
        ctx.fillStyle = '#48a97c';
        ctx.fillText('아침부터 밤까지 실시간 햇살 조명!', 0, 36);
        ctx.restore();
    }

    renderScene3(t, p) {
        const ctx = this.ctx;
        if (this.images.alarm.complete && this.images.alarm.naturalWidth > 0) {
            const scale = 1.08 - p * 0.08;
            ctx.save();
            ctx.translate(960, 540);
            ctx.scale(scale, scale);
            ctx.drawImage(this.images.alarm, -960, -540, 1920, 1080);
            ctx.restore();
        } else {
            ctx.fillStyle = '#f8b334';
            ctx.fillRect(0, 0, 1920, 1080);
        }

        const missions = [
            { icon: '🌿', name: '잡초 뽑기', desc: '모동숲 잡초를 쏙쏙!' },
            { icon: '🤸', name: '체조 연타', desc: '신나는 모닝 체조 타임' },
            { icon: '➕', name: '수학 퀴즈', desc: '뇌를 깨우는 산수 문제' }
        ];

        missions.forEach((m, idx) => {
            const cardX = 400 + idx * 560;
            const popTime = Math.min(1, Math.max(0, (p * 3) - idx * 0.6));
            const cardY = 220 + (1 - popTime) * 60 + Math.sin(t * 4 + idx) * 8;

            ctx.save();
            ctx.translate(cardX, cardY);
            ctx.beginPath();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
            ctx.strokeStyle = '#f8b334';
            ctx.lineWidth = 5;
            ctx.roundRect(-220, -75, 440, 150, 24);
            ctx.fill();
            ctx.stroke();

            ctx.font = '54px Pretendard, sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(m.icon, -190, 16);

            ctx.font = 'bold 32px Pretendard, sans-serif';
            ctx.fillStyle = '#3e2400';
            ctx.fillText(m.name, -110, -10);

            ctx.font = '22px Pretendard, sans-serif';
            ctx.fillStyle = '#7c5820';
            ctx.fillText(m.desc, -110, 30);
            ctx.restore();
        });
    }

    renderScene4(t, p) {
        const ctx = this.ctx;
        if (this.images.planner.complete && this.images.planner.naturalWidth > 0) {
            const scale = 1.0 + p * 0.1;
            const panY = -p * 40;
            ctx.save();
            ctx.translate(960, 540 + panY);
            ctx.scale(scale, scale);
            ctx.drawImage(this.images.planner, -960, -540, 1920, 1080);
            ctx.restore();
        } else {
            ctx.fillStyle = '#ffcf40';
            ctx.fillRect(0, 0, 1920, 1080);
        }

        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2;
            const dist = 120 + ((p * 2 + i * 0.2) % 1) * 380;
            const coinX = 960 + Math.cos(angle) * dist;
            const coinY = 480 + Math.sin(angle) * dist * 0.6 - p * 80;

            ctx.save();
            ctx.translate(coinX, coinY);
            ctx.rotate(t * 5 + i);

            ctx.beginPath();
            ctx.arc(0, 0, 24, 0, Math.PI * 2);
            ctx.fillStyle = '#ffd700';
            ctx.fill();
            ctx.strokeStyle = '#b8860b';
            ctx.lineWidth = 4;
            ctx.stroke();

            ctx.fillStyle = '#b8860b';
            ctx.font = 'bold 22px Pretendard, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🪙', 0, 0);
            ctx.restore();
        }

        ctx.save();
        ctx.translate(960, 200 + Math.sin(t * 5) * 10);
        ctx.beginPath();
        ctx.fillStyle = '#ff4757';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 8;
        ctx.roundRect(-240, -50, 480, 100, 999);
        ctx.fill();
        ctx.stroke();

        ctx.font = '900 40px Pretendard, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎉 QUEST COMPLETE! +500 벨', 0, 0);
        ctx.restore();
    }

    renderScene5(t, p) {
        const ctx = this.ctx;
        const grad = ctx.createLinearGradient(0, 0, 1920, 1080);
        grad.addColorStop(0, '#fef3c7');
        grad.addColorStop(0.5, '#ecfdf5');
        grad.addColorStop(1, '#fce7f3');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1920, 1080);

        if (this.images.banner.complete && this.images.banner.naturalWidth > 0) {
            ctx.save();
            ctx.globalAlpha = 0.45;
            ctx.drawImage(this.images.banner, 0, 0, 1920, 1080);
            ctx.restore();
        }

        ctx.save();
        ctx.translate(560, 480 + Math.sin(t * 3) * 10);
        ctx.beginPath();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = '#48a97c';
        ctx.lineWidth = 6;
        ctx.roundRect(-340, -220, 680, 440, 32);
        ctx.fill();
        ctx.stroke();

        ctx.font = '64px Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🪑 👗 🎨', 0, -100);
        ctx.font = 'bold 36px Pretendard, sans-serif';
        ctx.fillStyle = '#245037';
        ctx.fillText('자유로운 3D 가구 & 패션 코디', 0, -20);
        ctx.font = '24px Pretendard, sans-serif';
        ctx.fillStyle = '#52796f';
        ctx.fillText('침대, 책상, 옷장, 조명까지 내 맘대로!', 0, 40);
        ctx.fillText('헤어스타일과 의상을 매일 체인지', 0, 85);
        ctx.restore();

        ctx.save();
        ctx.translate(1360, 480 + Math.cos(t * 3) * 10);
        ctx.beginPath();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 6;
        ctx.roundRect(-340, -220, 680, 440, 32);
        ctx.fill();
        ctx.stroke();

        ctx.font = '64px Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('📖 ☀️ 💖', 0, -100);
        ctx.font = 'bold 36px Pretendard, sans-serif';
        ctx.fillStyle = '#831843';
        ctx.fillText('오늘 하루를 담는 비밀일기', 0, -20);
        ctx.font = '24px Pretendard, sans-serif';
        ctx.fillStyle = '#9d174d';
        ctx.fillText('오늘의 날씨와 기분 스티커 톡톡!', 0, 40);
        ctx.fillText('친구와 함께 섬을 방문하고 소통해요', 0, 85);
        ctx.restore();
    }

    renderScene6(t, p) {
        const ctx = this.ctx;
        if (this.images.banner.complete && this.images.banner.naturalWidth > 0) {
            ctx.save();
            ctx.drawImage(this.images.banner, 0, 0, 1920, 1080);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(0, 0, 1920, 1080);
            ctx.restore();
        }

        ctx.save();
        ctx.translate(960, 480);
        const scale = 0.95 + Math.sin(t * 4) * 0.05;
        ctx.scale(scale, scale);

        ctx.beginPath();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.strokeStyle = '#48a97c';
        ctx.lineWidth = 8;
        ctx.roundRect(-500, -220, 1000, 440, 36);
        ctx.fill();
        ctx.stroke();

        ctx.font = '900 68px Pretendard, sans-serif';
        ctx.fillStyle = '#245037';
        ctx.textAlign = 'center';
        ctx.fillText('🏝️ 모동플래너', 0, -80);

        ctx.font = 'bold 34px Pretendard, sans-serif';
        ctx.fillStyle = '#48a97c';
        ctx.fillText('IslandDay Planner', 0, -20);

        ctx.font = '600 28px Pretendard, sans-serif';
        ctx.fillStyle = '#334155';
        ctx.fillText('3D 모동숲 & 알라미 기상 일정 관리 앱', 0, 45);

        ctx.beginPath();
        ctx.fillStyle = '#48a97c';
        ctx.roundRect(-240, 95, 480, 80, 999);
        ctx.fill();

        ctx.font = 'bold 32px Pretendard, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('▶ 지금 바로 플레이하기', 0, 146);
        ctx.restore();
    }

    renderParticles() {
        const ctx = this.ctx;
        this.particles.forEach(p => {
            p.y += p.speedY;
            p.x += p.speedX;
            p.rot += p.rotSpeed;

            if (p.y > 1100) {
                p.y = -20;
                p.x = Math.random() * 1920;
            }

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);

            if (p.type === 'leaf') {
                ctx.fillStyle = '#6ee7b7';
                ctx.beginPath();
                ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.fillStyle = '#fde047';
                ctx.font = `${p.size * 1.6}px Pretendard, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('⭐', 0, 0);
            }
            ctx.restore();
        });
    }

    renderCinemaVignette() {
        const ctx = this.ctx;
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, 1920, 24);
        ctx.fillRect(0, 1056, 1920, 24);

        const vig = ctx.createRadialGradient(960, 540, 600, 960, 540, 1100);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.3)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, 1920, 1080);
    }

    startRecordingAndDownload() {
        if (this.isRecording) return;
        this.initAudio();

        const badge = document.getElementById('recording-badge');
        const btnRecord = document.getElementById('btn-record-download');
        if (badge) badge.hidden = false;
        if (btnRecord) {
            btnRecord.disabled = true;
            btnRecord.textContent = '⏳ 녹화 중... (32초)';
        }

        this.seek(0);
        this.play();

        const canvasStream = this.canvas.captureStream(60);

        if (this.audioGain && this.audioCtx) {
            const dest = this.audioCtx.createMediaStreamDestination();
            this.audioGain.connect(dest);
            dest.stream.getAudioTracks().forEach(track => canvasStream.addTrack(track));
        }

        this.recordedChunks = [];
        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
            ? 'video/webm;codecs=vp9'
            : (MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : '');

        try {
            this.mediaRecorder = new MediaRecorder(canvasStream, mimeType ? { mimeType, videoBitsPerSecond: 6000000 } : {});
        } catch (err) {
            console.error('MediaRecorder error:', err);
            this.mediaRecorder = new MediaRecorder(canvasStream);
        }

        this.mediaRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) {
                this.recordedChunks.push(e.data);
            }
        };

        this.mediaRecorder.onstop = () => {
            const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            a.download = '모동플래너_공식광고영상.webm';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
            }, 100);

            if (badge) badge.hidden = true;
            if (btnRecord) {
                btnRecord.disabled = false;
                btnRecord.textContent = '📥 동영상 파일 저장 (.webm)';
            }
            alert('🎉 모동플래너 광고영상 녹화가 완료되어 동영상 파일이 다운로드되었습니다!');
        };

        this.mediaRecorder.start(200);
        this.isRecording = true;

        setTimeout(() => {
            if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
                this.mediaRecorder.stop();
                this.isRecording = false;
            }
        }, (this.duration + 0.5) * 1000);
    }
}

// 초기화
window.addEventListener('DOMContentLoaded', () => {
    window.modongCommercial = new ModongCommercialVideo();
});
