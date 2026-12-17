// js/alarm.js - 알라미(Alarmy) 스타일 스마트 기상 미션 알람 시스템
class AlarmManager {
    constructor() {
        this.storageKey = 'modong_alarms';
        this.alarms = this.loadAlarms();
        this.checkTimer = null;
        this.activeAlarm = null;

        // 기상 미션 진행 상태
        this.currentMissionType = 'tap'; // 'tap' (체조 연타), 'math' (산수 퀴즈), 'weed' (잡초 뽑기)
        this.tapCount = 0;
        this.targetTaps = 20;

        this.mathQuestions = [];
        this.currentMathIndex = 0;

        this.pulledWeedsCount = 0;
        this.targetWeeds = 12;

        this.startBackgroundCheck();
    }

    loadAlarms() {
        const saved = localStorage.getItem(this.storageKey);
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                console.error(e);
            }
        }
        return [
            {
                id: 'alarm_1',
                time: '07:30',
                label: '상쾌한 모동숲 아침 기상 🌅',
                enabled: true,
                mission: 'tap',
                days: ['mon', 'tue', 'wed', 'thu', 'fri']
            },
            {
                id: 'alarm_2',
                time: '23:00',
                label: '취침 전 일기 쓰기 리마인더 🌙',
                enabled: false,
                mission: 'math',
                days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
            }
        ];
    }

    saveAlarms() {
        localStorage.setItem(this.storageKey, JSON.stringify(this.alarms));
    }

    addAlarm(alarmData) {
        const newAlarm = {
            id: 'alarm_' + Date.now(),
            time: alarmData.time,
            label: alarmData.label || '알람',
            enabled: true,
            mission: alarmData.mission || 'tap',
            days: alarmData.days || ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
        };
        this.alarms.push(newAlarm);
        this.alarms.sort((a, b) => a.time.localeCompare(b.time));
        this.saveAlarms();
        return newAlarm;
    }

    deleteAlarm(alarmId) {
        this.alarms = this.alarms.filter(a => a.id !== alarmId);
        this.saveAlarms();
    }

    toggleAlarm(alarmId) {
        const target = this.alarms.find(a => a.id === alarmId);
        if (target) {
            target.enabled = !target.enabled;
            this.saveAlarms();
            return target.enabled;
        }
        return false;
    }

    startBackgroundCheck() {
        if (this.checkTimer) clearInterval(this.checkTimer);
        // 매 3초마다 현재 시각(HH:MM) 확인
        let lastTriggeredMinute = '';

        this.checkTimer = setInterval(() => {
            const now = new Date();
            const hours = String(now.getHours()).padStart(2, '0');
            const minutes = String(now.getMinutes()).padStart(2, '0');
            const currentHM = `${hours}:${minutes}`;

            if (currentHM !== lastTriggeredMinute) {
                const dayIndex = now.getDay();
                const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
                const currentDayKey = dayKeys[dayIndex];

                const match = this.alarms.find(a =>
                    a.enabled &&
                    a.time === currentHM &&
                    a.days.includes(currentDayKey)
                );

                if (match) {
                    lastTriggeredMinute = currentHM;
                    this.triggerAlarm(match);
                }
            }
        }, 3000);
    }

    // 알람 발생! (테스트 즉시 발동 포함)
    triggerAlarm(alarm) {
        this.activeAlarm = alarm;
        this.currentMissionType = alarm.mission || 'tap';

        // 1. 알람 사운드 시작
        window.soundManager.startAlarmSound();

        // 2. 브라우저 알림 전송 (지원 시)
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('⏰ 알라미 미션 알람 울림!', {
                body: `${alarm.label} - 지금 일어나서 기상 미션을 완수하세요!`
            });
        }

        // 3. 미션 초기화
        if (this.currentMissionType === 'tap') {
            this.tapCount = 0;
        } else if (this.currentMissionType === 'weed') {
            this.pulledWeedsCount = 0;
        } else {
            this.initMathQuestions();
        }

        // 4. 전역 UI 이벤트 발생
        window.dispatchEvent(new CustomEvent('alarmRinging', {
            detail: {
                alarm,
                missionType: this.currentMissionType,
                mathQuestion: this.currentMissionType === 'math' ? this.mathQuestions[0] : null,
                targetWeeds: this.targetWeeds
            }
        }));
    }

    // 미션 1: 체조 연타
    registerTap() {
        this.tapCount++;
        window.soundManager.playPop();

        const progress = Math.min(100, Math.round((this.tapCount / this.targetTaps) * 100));

        if (this.tapCount >= this.targetTaps) {
            this.completeMission();
            return { completed: true, progress: 100 };
        }
        return { completed: false, progress, tapCount: this.tapCount, targetTaps: this.targetTaps };
    }

    // 미션 3: 모동숲 잡초 뽑기
    pullWeed() {
        this.pulledWeedsCount++;
        window.soundManager.playWeedPull();

        const progress = Math.min(100, Math.round((this.pulledWeedsCount / this.targetWeeds) * 100));

        if (this.pulledWeedsCount >= this.targetWeeds) {
            this.completeMission();
            return { completed: true, progress: 100, pulled: this.pulledWeedsCount, total: this.targetWeeds };
        }
        return { completed: false, progress, pulled: this.pulledWeedsCount, total: this.targetWeeds };
    }

    // 미션 2: 산수 퀴즈 초기화
    initMathQuestions() {
        this.mathQuestions = [];
        this.currentMathIndex = 0;
        for (let i = 0; i < 3; i++) {
            const a = Math.floor(Math.random() * 40) + 11;
            const b = Math.floor(Math.random() * 30) + 5;
            const isAdd = Math.random() > 0.3;
            const qText = isAdd ? `${a} + ${b} = ?` : `${a} - ${b} = ?`;
            const answer = isAdd ? (a + b) : (a - b);
            this.mathQuestions.push({ qText, answer });
        }
    }

    checkMathAnswer(userAnswer) {
        const currentQ = this.mathQuestions[this.currentMathIndex];
        if (parseInt(userAnswer, 10) === currentQ.answer) {
            window.soundManager.playInteract();
            this.currentMathIndex++;

            if (this.currentMathIndex >= this.mathQuestions.length) {
                this.completeMission();
                return { completed: true };
            } else {
                return {
                    completed: false,
                    correct: true,
                    nextQuestion: this.mathQuestions[this.currentMathIndex],
                    remaining: this.mathQuestions.length - this.currentMathIndex
                };
            }
        } else {
            return { completed: false, correct: false, error: '틀렸습니다! 다시 계산해 보세요.' };
        }
    }

    // 기상 미션 클리어!
    completeMission() {
        // 알람음 정지
        window.soundManager.stopAlarmSound();
        window.soundManager.playFanfare();

        // 벨 코인 +100 보상
        if (window.planner) {
            window.planner.addReward(100, 100);
        }

        const finishedAlarm = this.activeAlarm;
        this.activeAlarm = null;

        window.dispatchEvent(new CustomEvent('alarmDismissed', {
            detail: { alarm: finishedAlarm, reward: { coins: 100, xp: 100 } }
        }));
    }

    // 강제 중지 (테스트용)
    cancelActiveAlarm() {
        window.soundManager.stopAlarmSound();
        this.activeAlarm = null;
        window.dispatchEvent(new CustomEvent('alarmDismissed', { detail: null }));
    }
}

window.AlarmManager = AlarmManager;
