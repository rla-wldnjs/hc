// js/planner.js - 모동숲 감성의 주간 계획표 & 보상 시스템
class WeeklyPlanner {
    constructor() {
        this.days = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'];
        this.dayKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
        this.currentDayIndex = this.getTodayIndex();

        this.storageKey = 'modong_weekly_plans';
        this.plans = this.loadPlans();

        this.categories = [
            { id: 'study', name: '공부/과제', icon: '📝', color: '#4a90e2' },
            { id: 'work', name: '업무/프로젝트', icon: '💼', color: '#f39c12' },
            { id: 'exercise', name: '운동/건강', icon: '🏃', color: '#2ecc71' },
            { id: 'hobby', name: '취미/여가', icon: '🎨', color: '#9b59b6' },
            { id: 'meet', name: '약속/모임', icon: '☕', color: '#e74c3c' },
            { id: 'rest', name: '휴식/힐링', icon: '🌿', color: '#1abc9c' }
        ];

        this.coins = parseInt(localStorage.getItem('modong_coins') || '120', 10);
        this.xp = parseInt(localStorage.getItem('modong_xp') || '40', 10);
    }

    getTodayIndex() {
        // 일요일이 0이므로 월(0)~일(6) 체계로 변환
        const jsDay = new Date().getDay();
        return jsDay === 0 ? 6 : jsDay - 1;
    }

    loadPlans() {
        const saved = localStorage.getItem(this.storageKey);
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                console.error(e);
            }
        }
        // 기본 웰컴 플랜 예시
        return {
            mon: [
                { id: 'p1', time: '09:00', title: '아침 기상 및 스트레칭 🧘', category: 'exercise', done: true },
                { id: 'p2', time: '14:00', title: '팀 프로젝트 일정 회의 💻', category: 'work', done: false }
            ],
            tue: [
                { id: 'p3', time: '10:00', title: '알고리즘 문제 풀기 🧠', category: 'study', done: false },
                { id: 'p4', time: '19:00', title: '친구와 저녁 식사 🍕', category: 'meet', done: false }
            ],
            wed: [
                { id: 'p5', time: '15:00', title: '모동숲 섬 마을 꾸미기 🏝️', category: 'hobby', done: false }
            ],
            thu: [
                { id: 'p6', time: '11:00', title: '독서 30분 하기 📖', category: 'study', done: false }
            ],
            fri: [
                { id: 'p7', time: '20:00', title: '한 주 마무리 및 일기 작성 ✨', category: 'rest', done: false }
            ],
            sat: [
                { id: 'p8', time: '13:00', title: '공원 산책 & 피크닉 🌸', category: 'rest', done: false }
            ],
            sun: [
                { id: 'p9', time: '17:00', title: '다음 주 주간 계획 세우기 🎯', category: 'study', done: false }
            ]
        };
    }

    savePlans() {
        localStorage.setItem(this.storageKey, JSON.stringify(this.plans));
    }

    addPlan(dayKey, planData) {
        if (!this.plans[dayKey]) this.plans[dayKey] = [];
        const newPlan = {
            id: 'plan_' + Date.now(),
            time: planData.time || '12:00',
            title: planData.title.trim(),
            category: planData.category || 'study',
            done: false
        };
        this.plans[dayKey].push(newPlan);
        // 시간순 정렬
        this.plans[dayKey].sort((a, b) => a.time.localeCompare(b.time));
        this.savePlans();
        return newPlan;
    }

    deletePlan(dayKey, planId) {
        if (!this.plans[dayKey]) return;
        this.plans[dayKey] = this.plans[dayKey].filter(p => p.id !== planId);
        this.savePlans();
    }

    updatePlan(dayKey, planId, changes) {
        const target = (this.plans[dayKey] || []).find(plan => plan.id === planId);
        if (!target) return null;

        target.time = changes.time || target.time;
        target.title = (changes.title || target.title).trim();
        target.category = changes.category || target.category;
        this.plans[dayKey].sort((a, b) => a.time.localeCompare(b.time));
        this.savePlans();
        return target;
    }

    togglePlanDone(dayKey, planId) {
        const list = this.plans[dayKey] || [];
        const target = list.find(p => p.id === planId);
        if (!target) return false;

        target.done = !target.done;
        this.savePlans();

        if (target.done) {
            // 보상 지급 (벨 코인 +30, 경험치 +50)
            this.addReward(30, 50);
            window.soundManager.playCoin();
        }

        return target.done;
    }

    addReward(coins, xp) {
        this.coins += coins;
        this.xp += xp;
        localStorage.setItem('modong_coins', this.coins);
        localStorage.setItem('modong_xp', this.xp);

        // 보상 UI 이벤트 전파
        window.dispatchEvent(new CustomEvent('rewardEarned', {
            detail: { coins, xp, totalCoins: this.coins, totalXp: this.xp }
        }));
    }

    getWeeklyStats() {
        let total = 0;
        let completed = 0;
        this.dayKeys.forEach(k => {
            const dayPlans = this.plans[k] || [];
            total += dayPlans.length;
            completed += dayPlans.filter(p => p.done).length;
        });
        const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
        return { total, completed, percent };
    }
}

window.WeeklyPlanner = WeeklyPlanner;
