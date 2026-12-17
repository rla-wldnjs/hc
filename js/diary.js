// js/diary.js - 모동숲 편지지/다이어리 감성 일기장 모듈
class DiaryManager {
    constructor() {
        this.storageKey = 'modong_diaries';
        this.diaries = this.loadDiaries();
        this.theme = localStorage.getItem('modong_diary_theme') || 'lined';
        this.font = localStorage.getItem('modong_diary_font') || 'font-gaegu';
        this.ink = localStorage.getItem('modong_diary_ink') || 'ink-graphite';
        this.asmrEnabled = localStorage.getItem('modong_diary_asmr') !== 'false';
    }

    setTheme(theme) {
        this.theme = theme;
        localStorage.setItem('modong_diary_theme', theme);
        return theme;
    }

    setFont(font) {
        this.font = font;
        localStorage.setItem('modong_diary_font', font);
        return font;
    }

    setInk(ink) {
        this.ink = ink;
        localStorage.setItem('modong_diary_ink', ink);
        return ink;
    }

    toggleAsmr() {
        this.asmrEnabled = !this.asmrEnabled;
        localStorage.setItem('modong_diary_asmr', String(this.asmrEnabled));
        return this.asmrEnabled;
    }

    loadDiaries() {
        const saved = localStorage.getItem(this.storageKey);
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                console.error(e);
            }
        }
        // 기본 환영 일기 예시
        const today = this.getLocalDateString();
        return [
            {
                id: 'd_welcome',
                date: today,
                weather: '☀️',
                mood: '🥰',
                sticker: '🌿',
                title: '모동플래너 아늑한 방에 첫 입주한 날!',
                content: '새로운 3D 방에 아바타와 함께 입주했다. 창밖으로 햇살이 들어오고 책상에서 주간 계획도 세웠다. 매일매일 재미있게 기록하고 멋진 하루를 만들어가야지!'
            }
        ];
    }

    getLocalDateString(date = new Date()) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    saveDiaries() {
        localStorage.setItem(this.storageKey, JSON.stringify(this.diaries));
    }

    getDiaryByDate(dateStr) {
        return this.diaries.find(d => d.date === dateStr);
    }

    saveOrUpdateDiary(diaryData) {
        const existingIndex = this.diaries.findIndex(d => d.date === diaryData.date);
        let isNew = false;

        if (existingIndex >= 0) {
            this.diaries[existingIndex] = {
                ...this.diaries[existingIndex],
                ...diaryData,
                updatedAt: Date.now()
            };
        } else {
            isNew = true;
            this.diaries.unshift({
                id: 'd_' + Date.now(),
                ...diaryData,
                createdAt: Date.now()
            });
        }

        this.saveDiaries();

        if (isNew) {
            // 새 일기 작성 시 보상 지급 (벨 코인 +50, XP +70)
            if (window.planner) {
                window.planner.addReward(50, 70);
            }
            window.soundManager.playFanfare();
        } else {
            window.soundManager.playCoin();
        }

        window.dispatchEvent(new CustomEvent('diarySaved', { detail: { isNew, diary: diaryData } }));
    }

    deleteDiary(dateStr) {
        this.diaries = this.diaries.filter(d => d.date !== dateStr);
        this.saveDiaries();
    }
}

window.DiaryManager = DiaryManager;
