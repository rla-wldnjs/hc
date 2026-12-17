// js/sound.js - Web Audio API 기반 모동숲 스타일 효과음 & 알라미 알람 사운드 시스템
class SoundManager {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.alarmInterval = null;
    }

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContext();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // 모동숲 특유의 둥글고 귀여운 뿅! 클릭 사운드
    playPop() {
        if (this.muted) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);

        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.09);
    }

    // 발자국 소리 (뽀각/토독)
    playFootstep() {
        if (this.muted) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        const baseFreq = 180 + Math.random() * 40;
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.05);

        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.06);
    }

    // 할 일 체크 & 코인(벨) 획득 짤랑~ 소리
    playCoin() {
        if (this.muted) return;
        this.init();
        const now = this.ctx.currentTime;

        [987.77, 1318.51].forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.07);

            gain.gain.setValueAtTime(0.25, now + idx * 0.07);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.25);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now + idx * 0.07);
            osc.stop(now + idx * 0.07 + 0.26);
        });
    }

    // 모동숲 팡파레 (퀘스트/미션 클리어 연출)
    playFanfare() {
        if (this.muted) return;
        this.init();
        const now = this.ctx.currentTime;
        const notes = [
            { f: 523.25, t: 0.0 },   // C5
            { f: 659.25, t: 0.1 },   // E5
            { f: 783.99, t: 0.2 },   // G5
            { f: 1046.50, t: 0.32 }, // C6
            { f: 880.00, t: 0.44 },  // A5
            { f: 1046.50, t: 0.58 }  // C6 (롱)
        ];

        notes.forEach(n => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(n.f, now + n.t);

            gain.gain.setValueAtTime(0.25, now + n.t);
            const duration = n.t === 0.58 ? 0.4 : 0.12;
            gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + duration);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now + n.t);
            osc.stop(now + n.t + duration + 0.02);
        });
    }

    // 상호작용 말풍선 띠링 소리
    playInteract() {
        if (this.muted) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);

        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.13);
    }

    // 감정표현 (하트/인사/춤)
    playEmotion() {
        if (this.muted) return;
        this.init();
        const now = this.ctx.currentTime;
        [659.25, 783.99, 987.77].forEach((f, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, now + i * 0.06);
            gain.gain.setValueAtTime(0.2, now + i * 0.06);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.15);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now + i * 0.06);
            osc.stop(now + i * 0.06 + 0.16);
        });
    }

    // 알라미 기상 미션 강력 알람음 반복 재생
    startAlarmSound() {
        this.init();
        this.stopAlarmSound();

        const playChime = () => {
            if (this.muted) return;
            const now = this.ctx.currentTime;
            const notes = [659.25, 659.25, 0, 659.25, 0, 523.25, 659.25, 0, 783.99];
            notes.forEach((freq, idx) => {
                if (freq === 0) return;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(freq, now + idx * 0.08);

                gain.gain.setValueAtTime(0.2, now + idx * 0.08);
                gain.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.08 + 0.07);

                osc.connect(gain);
                gain.connect(this.ctx.destination);

                osc.start(now + idx * 0.08);
                osc.stop(now + idx * 0.08 + 0.08);
            });
        };

        playChime();
        this.alarmInterval = setInterval(playChime, 1400);
    }

    stopAlarmSound() {
        if (this.alarmInterval) {
            clearInterval(this.alarmInterval);
            this.alarmInterval = null;
        }
    }

    // 모동숲 잡초 쏙! 뽑기 효과음
    playWeedPull() {
        if (this.muted) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(740, now + 0.12);

        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.15);
    }

    // 모동숲 감성의 따뜻한 BGM 루프 (오르골 & 실로폰 스타일 코드 진행)
    startBgm() {
        if (this.bgmPlaying || this.muted) return;
        this.init();
        this.bgmPlaying = true;

        const chordProgression = [
            // Cmaj7 -> Fmaj7 -> Em7 -> G7
            [261.63, 329.63, 392.00, 493.88], // C, E, G, B
            [349.23, 440.00, 523.25, 659.25], // F, A, C, E
            [329.63, 392.00, 493.88, 587.33], // E, G, B, D
            [392.00, 493.88, 587.33, 698.46]  // G, B, D, F
        ];

        let chordIndex = 0;
        const playBar = () => {
            if (!this.bgmPlaying || this.muted) return;
            const now = this.ctx.currentTime;
            const chord = chordProgression[chordIndex % chordProgression.length];
            chordIndex++;

            // 잔잔하고 맑은 칼림바/마림바 감성의 아르페지오
            chord.forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + i * 0.4);

                gain.gain.setValueAtTime(0.045, now + i * 0.4);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.4 + 1.2);

                osc.connect(gain);
                gain.connect(this.ctx.destination);

                osc.start(now + i * 0.4);
                osc.stop(now + i * 0.4 + 1.3);
            });
        };

        playBar();
        this.bgmTimer = setInterval(playBar, 2000);
    }

    stopBgm() {
        this.bgmPlaying = false;
        if (this.bgmTimer) {
            clearInterval(this.bgmTimer);
            this.bgmTimer = null;
        }
    }

    toggleBgm() {
        if (this.bgmPlaying) {
            this.stopBgm();
            return false;
        } else {
            this.startBgm();
            return true;
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.muted) {
            this.stopAlarmSound();
            this.stopBgm();
        }
        return this.muted;
    }

    // 다이어리 연필/펜 사각사각 ASMR 필기 소리
    playPencilScratch() {
        if (this.muted) return;
        this.init();
        const now = this.ctx.currentTime;
        const bufferSize = Math.floor(this.ctx.sampleRate * 0.04);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1400 + Math.random() * 800, now);
        filter.Q.setValueAtTime(3.0, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noise.start(now);
    }

    // 종이 스르륵 넘기는 책장 소리
    playPaperTurn() {
        if (this.muted) return;
        this.init();
        const now = this.ctx.currentTime;
        const bufferSize = Math.floor(this.ctx.sampleRate * 0.12);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1200, now);
        filter.frequency.linearRampToValueAtTime(400, now + 0.12);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noise.start(now);
    }
}

window.soundManager = new SoundManager();

