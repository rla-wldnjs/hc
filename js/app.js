// js/app.js - 메인 애플리케이션 진입점 및 UI 상호작용 컨트롤러
document.addEventListener('DOMContentLoaded', () => {
    // 1. 인스턴스 초기화
    const engine = new window.Engine3D('game-canvas');
    window.engine3d = engine;

    const playerAvatar = new window.Avatar(engine.scene, true, localStorage.getItem('modong_player_name') || '나');
    window.playerAvatar = playerAvatar;

    const planner = new window.WeeklyPlanner();
    window.planner = planner;

    const alarmMgr = new window.AlarmManager();
    window.alarmManager = alarmMgr;

    const diaryMgr = new window.DiaryManager();
    window.diaryManager = diaryMgr;

    const customizer = new window.CustomizerManager();
    window.customizer = customizer;

    const social = new window.SocialManager();
    window.socialManager = social;

    // 저장된 커스터마이징 적용
    playerAvatar.updateCustomization(customizer.data);
    engine.updateRoomDecor(customizer.data);
    engine.syncUserFurniture(customizer.data.furniture);

    // 2. 키보드 조작 상태
    const keys = { KeyW: false, KeyA: false, KeyS: false, KeyD: false, ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false };
    let joystickDir = null;
    let pendingFurnitureType = null;
    const furniturePlacementBanner = document.getElementById('furniture-placement-banner');

    function cancelFurniturePlacement() {
        pendingFurnitureType = null;
        window.isFurniturePlacementMode = false;
        furniturePlacementBanner.hidden = true;
    }

    // 키보드 버퍼 (치트키 및 시크릿 암호 감지)
    let keyBuffer = '';
    let bufferTimer = null;

    window.addEventListener('keydown', (e) => {
        // 단축키: Ctrl+K 또는 물결(~) / F2 키로 퀵런처 토글
        if ((e.ctrlKey && e.code === 'KeyK') || e.code === 'Backquote' || e.code === 'F2') {
            e.preventDefault();
            toggleQuickLaunch();
            return;
        }

        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

        if (e.code === 'Escape') {
            if (pendingFurnitureType) {
                cancelFurniturePlacement();
                return;
            }
            closeAllModals();
            return;
        }

        // [V] 키로 광고영상 즉시 열기
        if (e.code === 'KeyV') {
            e.preventDefault();
            executeSecretCommand('video');
            return;
        }

        // [P] 키로 주간 계획표 열기
        if (e.code === 'KeyP') {
            e.preventDefault();
            executeSecretCommand('planner');
            return;
        }

        if (keys.hasOwnProperty(e.code)) {
            keys[e.code] = true;
        }
        // [E] 키 또는 스페이스바로 현재 근접한 가구와 상호작용
        if ((e.code === 'KeyE' || e.code === 'Space') && engine.currentHoverObject) {
            e.preventDefault();
            window.soundManager.playPop();
            openModal(engine.currentHoverObject.userData.type);
        }
        // 숫자 1, 2, 3, 4로 감정표현
        if (e.code === 'Digit1') triggerPlayerEmote('wave');
        if (e.code === 'Digit2') triggerPlayerEmote('heart');
        if (e.code === 'Digit3') triggerPlayerEmote('joy');
        if (e.code === 'Digit4') triggerPlayerEmote('dance');

        // 글로벌 타이핑 치트키 감지 ('video', 'bell', 'clean', '7777' 등)
        if (/^[a-zA-Z0-9]$/.test(e.key)) {
            keyBuffer += e.key.toLowerCase();
            clearTimeout(bufferTimer);
            bufferTimer = setTimeout(() => { keyBuffer = ''; }, 2000);

            const secretMap = [
                { match: 'video', cmd: 'video' },
                { match: 'play', cmd: 'video' },
                { match: 'cm', cmd: 'video' },
                { match: '7777', cmd: 'video' },
                { match: 'bell', cmd: 'bell' },
                { match: 'coin', cmd: 'bell' },
                { match: 'rich', cmd: 'bell' },
                { match: '9999', cmd: 'bell' },
                { match: 'clean', cmd: 'clean' },
                { match: 'dance', cmd: 'dance' },
                { match: 'alarm', cmd: 'alarm' },
                { match: 'diary', cmd: 'diary' },
                { match: 'plan', cmd: 'planner' }
            ];

            for (const item of secretMap) {
                if (keyBuffer.endsWith(item.match)) {
                    executeSecretCommand(item.cmd);
                    keyBuffer = '';
                    break;
                }
            }
        }
    });

    window.addEventListener('keyup', (e) => {
        if (keys.hasOwnProperty(e.code)) {
            keys[e.code] = false;
        }
    });

    // 마우스 클릭으로 이동 (3D 바닥 평면 레이캐스트)
    const raycaster = new THREE.Raycaster();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const planeIntersect = new THREE.Vector3();

    engine.canvas.addEventListener('click', (e) => {
        // 모달이 열려있으면 이동과 배치 생략
        if (document.querySelector('.modal-backdrop.active')) return;

        const rect = engine.canvas.getBoundingClientRect();
        const mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const mouseY = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera({ x: mouseX, y: mouseY }, engine.camera);
        if (raycaster.ray.intersectPlane(groundPlane, planeIntersect)) {
            if (pendingFurnitureType) {
                if (customizer.data.furniture.length >= 30) {
                    alert('가구는 최대 30개까지 배치할 수 있습니다. 사용하지 않는 가구를 먼저 삭제해 주세요.');
                    cancelFurniturePlacement();
                    return;
                }
                const item = customizer.addFurniture(pendingFurnitureType, planeIntersect.x, planeIntersect.z);
                engine.addUserFurniture(item);
                cancelFurniturePlacement();
                window.soundManager.playFanfare();
                return;
            }

            // 상호작용 가구를 클릭한 경우 캐릭터 이동 생략
            if (engine.currentHoverObject) return;
            playerAvatar.targetPos = {
                x: Math.max(-5.8, Math.min(5.8, planeIntersect.x)),
                z: Math.max(-5.8, Math.min(5.8, planeIntersect.z))
            };
        }
    });

    // 3. 메인 게임 렌더 루프
    const clock = new THREE.Clock();
    function animate() {
        requestAnimationFrame(animate);

        const delta = clock.getDelta();

        // 키보드 방향 계산
        let inputDir = null;
        const up = keys.KeyW || keys.ArrowUp;
        const down = keys.KeyS || keys.ArrowDown;
        const left = keys.KeyA || keys.ArrowLeft;
        const right = keys.KeyD || keys.ArrowRight;

        if (up || down || left || right) {
            inputDir = {
                x: (right ? 1 : 0) - (left ? 1 : 0),
                z: (down ? 1 : 0) - (up ? 1 : 0)
            };
        } else if (joystickDir) {
            inputDir = joystickDir;
        }

        // 아바타 업데이트
        playerAvatar.update(delta, inputDir);

        // 친구 아바타 업데이트
        Object.values(social.friends).forEach(f => {
            if (f.avatar) f.avatar.update(delta, null);
        });
        if (social.npcAvatar) {
            social.npcAvatar.update(delta, null);
        }

        // 가구 상호작용 거리 체크
        engine.checkInteractions(playerAvatar.group.position);

        // 3D 렌더링
        engine.render();
    }
    animate();

    // 4. 상호작용 플로팅 프롬프트 UI
    const promptEl = document.getElementById('interact-prompt');
    const promptText = document.getElementById('prompt-text');
    const promptBtn = document.getElementById('prompt-action-btn');

    window.addEventListener('interactionPrompt', (e) => {
        if (e.detail) {
            promptText.innerText = e.detail.label;
            promptEl.classList.add('visible');

            // 3D 위치를 화면 좌표로 변환
            const p = e.detail.pos;
            const screenPos = new THREE.Vector3(p.x, p.y, p.z).project(engine.camera);
            const x = (screenPos.x * 0.5 + 0.5) * window.innerWidth;
            const y = (-(screenPos.y * 0.5) + 0.5) * window.innerHeight;

            promptEl.style.left = `${x}px`;
            promptEl.style.top = `${y}px`;
        } else {
            promptEl.classList.remove('visible');
        }
    });

    promptBtn.addEventListener('click', () => {
        if (engine.currentHoverObject) {
            window.soundManager.playPop();
            openModal(engine.currentHoverObject.userData.type);
        }
    });

    // 5. 모달 시스템
    const modals = {
        planner: document.getElementById('modal-planner'),
        alarm: document.getElementById('modal-alarm'),
        diary: document.getElementById('modal-diary'),
        customizer: document.getElementById('modal-customizer'),
        social: document.getElementById('modal-social'),
        promo: document.getElementById('modal-promo'),
        quicklaunch: document.getElementById('modal-quicklaunch')
    };

    const btnPromoVideo = document.getElementById('btn-promo-video');
    if (btnPromoVideo) {
        btnPromoVideo.addEventListener('click', () => openModal('promo'));
    }

    const btnQuicklaunch = document.getElementById('btn-quicklaunch');
    if (btnQuicklaunch) {
        btnQuicklaunch.addEventListener('click', () => toggleQuickLaunch());
    }

    function closeAllModals() {
        Object.values(modals).forEach(m => {
            if (m) m.classList.remove('active');
        });
    }
    window.closeAllModals = closeAllModals;

    function toggleQuickLaunch() {
        if (modals.quicklaunch && modals.quicklaunch.classList.contains('active')) {
            modals.quicklaunch.classList.remove('active');
        } else {
            closeAllModals();
            openModal('quicklaunch');
        }
    }
    window.toggleQuickLaunch = toggleQuickLaunch;

    function openModal(type) {
        if (!modals[type]) return;
        window.soundManager.playPop();
        modals[type].classList.add('active');

        if (type === 'planner') renderPlannerView();
        if (type === 'alarm') renderAlarmView();
        if (type === 'diary') renderDiaryView();
        if (type === 'customizer') renderCustomizerView();
        if (type === 'social') renderSocialView();
        if (type === 'promo') {
            const iframe = document.getElementById('promo-iframe');
            if (iframe && iframe.contentWindow) {
                iframe.contentWindow.postMessage({ action: 'play' }, '*');
            }
        }
        if (type === 'quicklaunch') {
            const input = document.getElementById('quicklaunch-input');
            if (input) {
                setTimeout(() => {
                    input.value = '';
                    input.focus();
                }, 50);
            }
        }
    }
    window.openModal = openModal;

    // 시크릿 암호 및 명령어 실행 엔진
    function executeSecretCommand(cmd) {
        if (!cmd) return;
        const c = cmd.trim().toLowerCase();

        if (c === 'video' || c === 'v' || c === 'play' || c === 'cm' || c === '7777' || c === '광고' || c === '광고영상' || c === '비디오') {
            closeAllModals();
            openModal('promo');
            showToast('🎬 공식 30초 광고영상을 재생합니다!');
            return true;
        }
        if (c === 'bell' || c === 'coin' || c === 'rich' || c === '돈' || c === '9999' || c === '코인') {
            planner.coins += 99999;
            planner.save();
            updateHUD();
            window.soundManager.playCoin();
            showToast('🪙 [치트키] 99,999 벨이 주머니에 가득 찼습니다!', true);
            triggerPlayerEmote('joy');
            return true;
        }
        if (c === 'clean' || c === 'weed' || c === '풀' || c === '잡초') {
            const weeds = document.querySelectorAll('.weed-tile');
            weeds.forEach(w => w.click());
            showToast('🌿 [치트키] 마을 잡초 12포기를 모두 쏙쏙 정리했습니다!');
            window.soundManager.playSuccess();
            return true;
        }
        if (c === 'dance' || c === '춤' || c === '댄스') {
            triggerPlayerEmote('dance');
            showToast('💃 신나는 동물의 숲 댄스 타임!');
            return true;
        }
        if (c === 'planner' || c === 'plan' || c === 'p' || c === '계획' || c === '플래너') {
            closeAllModals();
            openModal('planner');
            showToast('📅 주간 계획표를 열었습니다.');
            return true;
        }
        if (c === 'alarm' || c === 'a' || c === '알람' || c === '알라미') {
            closeAllModals();
            openModal('alarm');
            showToast('⏰ 알라미 기상 미션을 열었습니다.');
            return true;
        }
        if (c === 'diary' || c === 'd' || c === '일기' || c === '다이어리') {
            closeAllModals();
            openModal('diary');
            showToast('📖 감성 비밀일기를 열었습니다.');
            return true;
        }
        if (c === 'custom' || c === 'customizer' || c === 'c' || c === '옷' || c === '꾸미기') {
            closeAllModals();
            openModal('customizer');
            showToast('👗 옷 & 방 꾸미기를 열었습니다.');
            return true;
        }
        if (c === 'day' || c === 'morning' || c === '낮' || c === '아침') {
            engine.setTimeOfDay('morning');
            showToast('☀️ 따스한 햇살 가득한 아침으로 변경되었습니다.');
            return true;
        }
        if (c === 'night' || c === '밤') {
            engine.setTimeOfDay('night');
            showToast('🌙 고요하고 아늑한 밤으로 변경되었습니다.');
            return true;
        }
        if (c === 'sunset' || c === '노을') {
            engine.setTimeOfDay('sunset');
            showToast('🌇 황금빛 노을 풍경으로 변경되었습니다.');
            return true;
        }
        if (c === 'desktop' || c === '바탕화면' || c === '즐겨찾기' || c === 'shortcut') {
            downloadDesktopShortcuts();
            showToast('🖥️ 바탕화면 즐겨찾기 다운로드가 실행되었습니다!');
            return true;
        }

        showToast(`❓ 알 수 없는 암호입니다: "${cmd}"`, false);
        return false;
    }
    window.executeSecretCommand = executeSecretCommand;

    // 화면 토스트 알림
    function showToast(msg, isCoin = false) {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = `cheat-toast ${isCoin ? 'coin-toast' : ''}`;
        toast.innerHTML = `<span>✨</span><span>${msg}</span>`;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(-12px)';
            setTimeout(() => toast.remove(), 400);
        }, 2600);
    }
    window.showToast = showToast;

    // 브라우저 바탕화면 바로가기(.url) 원클릭 생성 다운로드
    function downloadDesktopShortcuts() {
        const currentPath = window.location.href.substring(0, window.location.href.lastIndexOf('/') + 1);
        const urlContent = `[InternetShortcut]\r\nURL=${currentPath}ad_video.html?autoplay=1\r\nIconFile=msedge.exe\r\nIconIndex=0\r\n`;
        const blob = new Blob([urlContent], { type: 'application/octet-stream' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = '🎬 모동플래너_공식영상.url';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }

    // 퀵런처 인풋 이벤트 (Enter 시 실행)
    const quickInput = document.getElementById('quicklaunch-input');
    if (quickInput) {
        quickInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const val = quickInput.value.trim();
                if (val) {
                    executeSecretCommand(val);
                    if (modals.quicklaunch) modals.quicklaunch.classList.remove('active');
                }
            }
        });
    }

    // 퀵런처 즐겨찾기 액션 버튼 클릭
    document.querySelectorAll('.quicklaunch-action-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const act = btn.dataset.action;
            if (act) {
                if (modals.quicklaunch) modals.quicklaunch.classList.remove('active');
                executeSecretCommand(act);
            }
        });
    });

    // 퀵런처 암호 태그 클릭 시 즉시 입력 및 실행
    document.querySelectorAll('.secret-code-tag').forEach(tag => {
        tag.addEventListener('click', () => {
            const code = tag.dataset.code;
            if (code) {
                if (modals.quicklaunch) modals.quicklaunch.classList.remove('active');
                executeSecretCommand(code);
            }
        });
    });

    document.querySelectorAll('.modal-close-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal-backdrop');
            if (modal) modal.classList.remove('active');
            window.soundManager.playPop();
        });
    });

    // 바깥 클릭 시 닫기
    document.querySelectorAll('.modal-backdrop').forEach(bd => {
        bd.addEventListener('click', (e) => {
            if (e.target === bd) {
                bd.classList.remove('active');
                window.soundManager.playPop();
            }
        });
    });

    // 6. UI HUD 갱신 (코인/XP, 시간대)
    function updateHUD() {
        document.getElementById('hud-coins').innerText = planner.coins.toLocaleString();
        document.getElementById('hud-xp').innerText = planner.xp.toLocaleString();
        document.getElementById('hud-level').innerText = `Lv.${Math.floor(planner.xp / 100) + 1}`;
    }
    updateHUD();

    window.addEventListener('rewardEarned', (e) => {
        updateHUD();
        spawnCoinFlyEffect(e.detail.coins);
    });

    // 튀어오르는 벨 코인 파티클 효과
    function spawnCoinFlyEffect(coins) {
        const floater = document.createElement('div');
        floater.className = 'coin-fly-effect';
        floater.innerHTML = `+${coins} 🪙 벨!`;
        document.body.appendChild(floater);

        setTimeout(() => {
            if (floater.parentElement) floater.remove();
        }, 1500);
    }

    // 시간대 버튼 이벤트
    document.querySelectorAll('.time-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const timeMode = btn.dataset.time;
            document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            if (timeMode === 'auto') {
                engine.isAutoTime = true;
                engine.updateTimeFromSystem();
            } else {
                engine.isAutoTime = false;
                engine.setTimeOfDay(timeMode);
            }
            window.soundManager.playPop();
        });
    });

    // 하단 빠른 메뉴 바 버튼 바인딩
    document.getElementById('quick-btn-planner').addEventListener('click', () => openModal('planner'));
    document.getElementById('quick-btn-alarm').addEventListener('click', () => openModal('alarm'));
    document.getElementById('quick-btn-diary').addEventListener('click', () => openModal('diary'));
    document.getElementById('quick-btn-custom').addEventListener('click', () => openModal('customizer'));
    document.getElementById('quick-btn-social').addEventListener('click', () => openModal('social'));

    // 사운드 토글
    const muteBtn = document.getElementById('btn-mute');
    muteBtn.addEventListener('click', () => {
        const isMuted = window.soundManager.toggleMute();
        muteBtn.innerText = isMuted ? '🔇' : '🔊';
        muteBtn.title = isMuted ? '소리 켜기' : '음소거';
        if (isMuted && bgmBtn) {
            bgmBtn.classList.remove('playing');
            bgmBtn.innerText = '🎵 BGM';
        }
    });

    // BGM 토글
    const bgmBtn = document.getElementById('btn-bgm');
    if (bgmBtn) {
        bgmBtn.addEventListener('click', () => {
            const isPlaying = window.soundManager.toggleBgm();
            bgmBtn.classList.toggle('playing', isPlaying);
            bgmBtn.innerText = isPlaying ? '🎶 BGM ON' : '🎵 BGM';
        });
    }

    // 모바일 가상 조이스틱 터치 컨트롤
    const joystickBase = document.getElementById('joystick-base');
    const joystickThumb = document.getElementById('joystick-thumb');

    if (joystickBase && joystickThumb) {
        let isDragging = false;
        let baseRect = null;

        const handleStart = (e) => {
            isDragging = true;
            baseRect = joystickBase.getBoundingClientRect();
            handleMove(e);
        };

        const handleMove = (e) => {
            if (!isDragging) return;
            const touch = e.touches ? e.touches[0] : e;
            const centerX = baseRect.left + baseRect.width / 2;
            const centerY = baseRect.top + baseRect.height / 2;

            let dx = touch.clientX - centerX;
            let dy = touch.clientY - centerY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const maxRadius = baseRect.width / 2 - 10;

            if (dist > maxRadius) {
                dx = (dx / dist) * maxRadius;
                dy = (dy / dist) * maxRadius;
            }

            joystickThumb.style.transform = `translate(${dx}px, ${dy}px)`;

            if (dist > 8) {
                joystickDir = {
                    x: dx / maxRadius,
                    z: dy / maxRadius
                };
            } else {
                joystickDir = null;
            }
        };

        const handleEnd = () => {
            isDragging = false;
            joystickThumb.style.transform = `translate(0px, 0px)`;
            joystickDir = null;
        };

        joystickBase.addEventListener('touchstart', handleStart, { passive: false });
        window.addEventListener('touchmove', handleMove, { passive: false });
        window.addEventListener('touchend', handleEnd);
        window.addEventListener('touchcancel', handleEnd);
    }

    // 감정표현 실행
    function triggerPlayerEmote(type) {
        playerAvatar.triggerEmote(type);
        social.broadcastEmote(type);
    }
    window.triggerPlayerEmote = triggerPlayerEmote;

    document.querySelectorAll('.emote-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            triggerPlayerEmote(btn.dataset.emote);
        });
    });

    // 7. [주간 계획표] 상세 렌더링
    let selectedDayKey = planner.dayKeys[planner.currentDayIndex];
    let editingPlanId = null;

    function resetPlanForm() {
        editingPlanId = null;
        document.getElementById('plan-form-title').innerText = '✨ 새 일정 추가하기';
        document.getElementById('btn-submit-plan').innerText = '+ 추가';
        document.getElementById('btn-cancel-plan-edit').hidden = true;
        document.getElementById('new-plan-title').value = '';
    }

    function renderPlannerView() {
        const tabsContainer = document.getElementById('planner-day-tabs');
        tabsContainer.innerHTML = '';

        planner.dayKeys.forEach((key, idx) => {
            const btn = document.createElement('button');
            btn.className = `day-tab-btn ${key === selectedDayKey ? 'active' : ''}`;
            const count = (planner.plans[key] || []).length;
            btn.innerHTML = `<span>${planner.days[idx]}</span><span class="day-badge">${count}</span>`;
            btn.addEventListener('click', () => {
                selectedDayKey = key;
                resetPlanForm();
                renderPlannerView();
                window.soundManager.playPop();
            });
            tabsContainer.appendChild(btn);
        });

        // 달성률 통계
        const stats = planner.getWeeklyStats();
        document.getElementById('planner-stats-text').innerText = `${stats.completed} / ${stats.total}개 완료 (${stats.percent}%)`;
        document.getElementById('planner-progress-bar').style.width = `${stats.percent}%`;

        // 리스트 렌더링
        const listEl = document.getElementById('planner-items-list');
        listEl.innerHTML = '';
        const dayPlans = planner.plans[selectedDayKey] || [];

        if (dayPlans.length === 0) {
            listEl.innerHTML = `<div class="empty-plan-msg">🌿 등록된 일정이 없습니다. 아래에서 새 일정을 추가해 보세요!</div>`;
        } else {
            dayPlans.forEach(item => {
                const cat = planner.categories.find(c => c.id === item.category) || planner.categories[0];
                const itemDiv = document.createElement('div');
                itemDiv.className = `plan-item-card ${item.done ? 'done' : ''}`;
                itemDiv.innerHTML = `
                    <div class="plan-check-box ${item.done ? 'checked' : ''}">
                        ${item.done ? '✓' : ''}
                    </div>
                    <div class="plan-info">
                        <div class="plan-time-cat">
                            <span class="plan-time">⏰ ${item.time}</span>
                            <span class="plan-cat-tag" style="background:${cat.color}22; color:${cat.color}">${cat.icon} ${cat.name}</span>
                        </div>
                        <div class="plan-title ${item.done ? 'strikethrough' : ''}">${escapeHtml(item.title)}</div>
                    </div>
                    <div class="plan-actions">
                        <button class="plan-edit-btn" type="button" title="수정">✏️</button>
                        <button class="plan-del-btn" type="button" title="삭제">🗑️</button>
                    </div>
                `;

                // 체크 토글
                itemDiv.querySelector('.plan-check-box').addEventListener('click', () => {
                    planner.togglePlanDone(selectedDayKey, item.id);
                    renderPlannerView();
                });

                itemDiv.querySelector('.plan-edit-btn').addEventListener('click', () => {
                    editingPlanId = item.id;
                    document.getElementById('new-plan-time').value = item.time;
                    document.getElementById('new-plan-title').value = item.title;
                    document.getElementById('new-plan-cat').value = item.category;
                    document.getElementById('plan-form-title').innerText = '✏️ 일정 수정하기';
                    document.getElementById('btn-submit-plan').innerText = '저장';
                    document.getElementById('btn-cancel-plan-edit').hidden = false;
                    document.getElementById('new-plan-title').focus();
                });

                // 삭제
                itemDiv.querySelector('.plan-del-btn').addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (confirm('이 일정을 삭제할까요?')) {
                        planner.deletePlan(selectedDayKey, item.id);
                        if (editingPlanId === item.id) resetPlanForm();
                        window.soundManager.playPop();
                        renderPlannerView();
                    }
                });

                listEl.appendChild(itemDiv);
            });
        }
    }

    // 새 일정 등록 폼
    document.getElementById('form-add-plan').addEventListener('submit', (e) => {
        e.preventDefault();
        const timeInput = document.getElementById('new-plan-time');
        const titleInput = document.getElementById('new-plan-title');
        const catSelect = document.getElementById('new-plan-cat');

        if (!titleInput.value.trim()) return;

        const planData = {
            time: timeInput.value || '12:00',
            title: titleInput.value,
            category: catSelect.value
        };

        if (editingPlanId) {
            planner.updatePlan(selectedDayKey, editingPlanId, planData);
            window.soundManager.playPop();
        } else {
            planner.addPlan(selectedDayKey, planData);
            window.soundManager.playCoin();
        }

        resetPlanForm();
        renderPlannerView();
    });

    document.getElementById('btn-cancel-plan-edit').addEventListener('click', resetPlanForm);

    // 8. [알라미 스마트 알람] 상세 렌더링 & 미션
    function renderAlarmView() {
        const listEl = document.getElementById('alarm-items-list');
        listEl.innerHTML = '';

        const dayLabels = { mon: '월', tue: '화', wed: '수', thu: '목', fri: '금', sat: '토', sun: '일' };

        alarmMgr.alarms.forEach(a => {
            const card = document.createElement('div');
            card.className = `alarm-card ${a.enabled ? 'active' : ''}`;
            const missionLabel = a.mission === 'tap' ? '🏃 체조 연타 미션' : (a.mission === 'weed' ? '🌿 잡초 뽑기 미션' : '🧠 산수 퀴즈 미션');
            card.innerHTML = `
                <div class="alarm-info">
                    <div class="alarm-time">${a.time}</div>
                    <div class="alarm-label">${escapeHtml(a.label)} <span class="alarm-mission-tag">${missionLabel}</span></div>
                    <div class="alarm-repeat-days">반복 · ${(a.days || []).map(day => dayLabels[day]).filter(Boolean).join(' · ') || '반복 없음'}</div>
                </div>
                <div class="alarm-controls">
                    <button class="alarm-test-btn" title="미션 바로 체험하기">⚡ 테스트</button>
                    <label class="switch">
                        <input type="checkbox" class="alarm-toggle-chk" ${a.enabled ? 'checked' : ''}>
                        <span class="slider round"></span>
                    </label>
                    <button class="alarm-del-btn">🗑️</button>
                </div>
            `;

            // 토글
            card.querySelector('.alarm-toggle-chk').addEventListener('change', () => {
                alarmMgr.toggleAlarm(a.id);
                window.soundManager.playPop();
                renderAlarmView();
            });

            // 즉시 체험 테스트
            card.querySelector('.alarm-test-btn').addEventListener('click', () => {
                // 모달 닫고 즉시 알람 발동
                document.getElementById('modal-alarm').classList.remove('active');
                alarmMgr.triggerAlarm(a);
            });

            // 삭제
            card.querySelector('.alarm-del-btn').addEventListener('click', () => {
                if (confirm('이 알람을 삭제하시겠습니까?')) {
                    alarmMgr.deleteAlarm(a.id);
                    window.soundManager.playPop();
                    renderAlarmView();
                }
            });

            listEl.appendChild(card);
        });
    }

    // 새 알람 등록
    document.getElementById('form-add-alarm').addEventListener('submit', (e) => {
        e.preventDefault();
        const timeVal = document.getElementById('new-alarm-time').value;
        const labelVal = document.getElementById('new-alarm-label').value;
        const missionVal = document.getElementById('new-alarm-mission').value;
        const selectedDays = Array.from(document.querySelectorAll('input[name="alarm-day"]:checked')).map(input => input.value);

        if (!timeVal) return;
        if (selectedDays.length === 0) {
            alert('알람이 울릴 요일을 하나 이상 선택해 주세요!');
            return;
        }

        alarmMgr.addAlarm({
            time: timeVal,
            label: labelVal || '기상 알람',
            mission: missionVal,
            days: selectedDays
        });

        window.soundManager.playFanfare();
        renderAlarmView();
    });

    // 풀스크린 알라미 기상 미션 모달
    const missionModal = document.getElementById('fullscreen-alarm-modal');
    const missionTapView = document.getElementById('mission-tap-view');
    const missionMathView = document.getElementById('mission-math-view');
    const missionWeedView = document.getElementById('mission-weed-view');
    const tapGaugeBar = document.getElementById('tap-gauge-bar');
    const tapCountText = document.getElementById('tap-count-text');
    const weedGaugeBar = document.getElementById('weed-gauge-bar');
    const weedCountText = document.getElementById('weed-count-text');
    const weedField = document.getElementById('weed-field');
    const mathQuestionText = document.getElementById('math-question-text');
    const mathInput = document.getElementById('math-answer-input');
    const mathErrorMsg = document.getElementById('math-error-msg');

    function renderWeedField() {
        if (!weedField) return;
        weedField.innerHTML = '';
        const weedEmojis = ['🌱', '🌿', '🌾', '🍀', '🌼', '🌱', '🌿', '🌾', '🍀', '🌼', '🌱', '🌿'];
        weedEmojis.forEach((emoji) => {
            const item = document.createElement('div');
            item.className = 'weed-item';
            item.innerHTML = emoji;
            item.title = '터치해서 잡초 뽑기!';
            item.addEventListener('click', () => {
                if (item.classList.contains('pulled')) return;
                item.classList.add('pulled');
                const res = alarmMgr.pullWeed();
                weedGaugeBar.style.width = `${res.progress}%`;
                weedCountText.innerText = `${res.pulled} / ${res.total}`;
                playerAvatar.triggerEmote('joy');
            });
            weedField.appendChild(item);
        });
    }

    window.addEventListener('alarmRinging', (e) => {
        const { alarm, missionType, mathQuestion } = e.detail;
        missionModal.classList.add('active');
        document.getElementById('alarm-mission-title').innerText = alarm.label;

        if (missionType === 'tap') {
            missionTapView.style.display = 'block';
            missionMathView.style.display = 'none';
            if (missionWeedView) missionWeedView.style.display = 'none';
            tapGaugeBar.style.width = '0%';
            tapCountText.innerText = `0 / ${alarmMgr.targetTaps}`;
        } else if (missionType === 'weed') {
            missionTapView.style.display = 'none';
            missionMathView.style.display = 'none';
            if (missionWeedView) {
                missionWeedView.style.display = 'block';
                weedGaugeBar.style.width = '0%';
                weedCountText.innerText = `0 / ${alarmMgr.targetWeeds}`;
                renderWeedField();
            }
        } else {
            missionTapView.style.display = 'none';
            if (missionWeedView) missionWeedView.style.display = 'none';
            missionMathView.style.display = 'block';
            mathQuestionText.innerText = mathQuestion ? mathQuestion.qText : '';
            mathInput.value = '';
            mathErrorMsg.innerText = '';
            mathInput.focus();
        }
    });

    // 체조 연타 탭 버튼
    document.getElementById('btn-tap-exercise').addEventListener('click', () => {
        const res = alarmMgr.registerTap();
        tapGaugeBar.style.width = `${res.progress}%`;
        tapCountText.innerText = `${res.tapCount || alarmMgr.targetTaps} / ${alarmMgr.targetTaps}`;

        // 아바타 깡총 점프 연출
        playerAvatar.triggerEmote('joy');
    });

    // 산수 퀴즈 제출
    document.getElementById('form-math-mission').addEventListener('submit', (e) => {
        e.preventDefault();
        const ans = mathInput.value.trim();
        const res = alarmMgr.checkMathAnswer(ans);

        if (res.completed) {
            // 완료됨
        } else if (res.correct) {
            mathQuestionText.innerText = res.nextQuestion.qText;
            mathInput.value = '';
            mathErrorMsg.innerText = `딩동댕! 남은 문제: ${res.remaining}개 ✨`;
            mathErrorMsg.style.color = '#27ae60';
            mathInput.focus();
        } else {
            mathErrorMsg.innerText = res.error;
            mathErrorMsg.style.color = '#e74c3c';
            mathInput.focus();
        }
    });

    // 기상 미션 완료 닫기 이벤트
    window.addEventListener('alarmDismissed', () => {
        missionModal.classList.remove('active');
    });

    // 9. [감성 일기장] 실제 리얼 노트 테마 & 손글씨 필기 시스템
    const diaryThemeClassMap = {
        'lined': 'theme-spring-lined',
        'grid': 'theme-grid-journal',
        'vintage': 'theme-vintage-parchment',
        'ac-leaf': 'theme-ac-leaf',
        'midnight': 'theme-midnight'
    };

    function applyDiaryTheme(themeKey) {
        const frame = document.getElementById('notebook-outer-frame');
        if (!frame) return;

        Object.values(diaryThemeClassMap).forEach(cls => frame.classList.remove(cls));
        const targetCls = diaryThemeClassMap[themeKey] || 'theme-spring-lined';
        frame.classList.add(targetCls);

        document.querySelectorAll('.diary-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === themeKey);
        });
    }

    function applyDiaryFont(fontKey) {
        const titleInput = document.getElementById('diary-title-input');
        const contentInput = document.getElementById('diary-content-input');
        const fontClasses = ['font-gaegu', 'font-nanum', 'font-gowun', 'font-jua'];

        [titleInput, contentInput].forEach(el => {
            if (el) {
                fontClasses.forEach(c => el.classList.remove(c));
                el.classList.add(fontKey);
            }
        });

        const select = document.getElementById('diary-font-select');
        if (select) select.value = fontKey;
    }

    function applyDiaryInk(inkKey) {
        const titleInput = document.getElementById('diary-title-input');
        const contentInput = document.getElementById('diary-content-input');
        const inkClasses = ['ink-graphite', 'ink-deepblue', 'ink-sepia', 'ink-pink'];

        [titleInput, contentInput].forEach(el => {
            if (el) {
                inkClasses.forEach(c => el.classList.remove(c));
                el.classList.add(inkKey);
            }
        });

        document.querySelectorAll('.ink-dot').forEach(dot => {
            dot.classList.toggle('active', dot.dataset.ink === inkKey);
        });
    }

    function updateAsmrButton() {
        const btn = document.getElementById('btn-asmr-toggle');
        if (!btn) return;
        if (diaryMgr.asmrEnabled) {
            btn.textContent = '🎧 ASMR: ON';
            btn.classList.remove('off');
        } else {
            btn.textContent = '🎧 ASMR: OFF';
            btn.classList.add('off');
        }
    }

    function renderDiaryView() {
        const todayStr = diaryMgr.getLocalDateString();
        document.getElementById('diary-date-input').value = todayStr;

        applyDiaryTheme(diaryMgr.theme);
        applyDiaryFont(diaryMgr.font);
        applyDiaryInk(diaryMgr.ink);
        updateAsmrButton();

        loadDiaryIntoForm(todayStr);
        renderDiaryArchiveList();
    }

    function loadDiaryIntoForm(dateStr) {
        const found = diaryMgr.getDiaryByDate(dateStr);
        document.getElementById('btn-delete-diary').hidden = !found;
        if (found) {
            document.getElementById('diary-title-input').value = found.title;
            document.getElementById('diary-content-input').value = found.content;
            setRadioValue('diary-weather', found.weather);
            setRadioValue('diary-mood', found.mood);
            setRadioValue('diary-sticker', found.sticker);
        } else {
            document.getElementById('diary-title-input').value = '';
            document.getElementById('diary-content-input').value = '';
            setRadioValue('diary-weather', '☀️');
            setRadioValue('diary-mood', '🥰');
            setRadioValue('diary-sticker', '🌿');
        }
    }

    function renderDiaryArchiveList() {
        const listEl = document.getElementById('diary-archive-list');
        const badgeEl = document.getElementById('diary-count-badge');
        if (!listEl) return;
        listEl.innerHTML = '';

        if (badgeEl) {
            badgeEl.textContent = `${diaryMgr.diaries.length}편 보관중`;
        }

        if (diaryMgr.diaries.length === 0) {
            listEl.innerHTML = `<div class="empty-plan-msg" style="grid-column: 1 / -1; text-align:center; padding: 20px;">아직 작성된 일기가 없습니다. 오늘 하루를 첫 페이지로 시작해보세요! 📖</div>`;
            return;
        }

        diaryMgr.diaries.forEach(d => {
            const card = document.createElement('div');
            card.className = 'diary-entry-card';
            card.innerHTML = `
                <div class="diary-entry-header">
                    <span>${d.date} ${d.weather} ${d.mood}</span>
                    <span>${d.sticker}</span>
                </div>
                <div class="diary-entry-title">${escapeHtml(d.title)}</div>
                <div class="diary-entry-snippet">${escapeHtml(d.content.slice(0, 70))}...</div>
            `;
            card.addEventListener('click', () => {
                document.getElementById('diary-date-input').value = d.date;
                loadDiaryIntoForm(d.date);
                window.soundManager.playPaperTurn();
            });
            listEl.appendChild(card);
        });
    }

    // 테마 탭 전환 이벤트
    document.querySelectorAll('.diary-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const theme = btn.dataset.theme;
            diaryMgr.setTheme(theme);
            applyDiaryTheme(theme);
            window.soundManager.playPaperTurn();
        });
    });

    // 폰트 셀렉트 이벤트
    const fontSelect = document.getElementById('diary-font-select');
    if (fontSelect) {
        fontSelect.addEventListener('change', (e) => {
            const font = e.target.value;
            diaryMgr.setFont(font);
            applyDiaryFont(font);
            window.soundManager.playPop();
        });
    }

    // 잉크 색상 변경 이벤트
    document.querySelectorAll('.ink-dot').forEach(dot => {
        dot.addEventListener('click', () => {
            const ink = dot.dataset.ink;
            diaryMgr.setInk(ink);
            applyDiaryInk(ink);
            window.soundManager.playPop();
        });
    });

    // ASMR 소리 토글 이벤트
    const asmrToggleBtn = document.getElementById('btn-asmr-toggle');
    if (asmrToggleBtn) {
        asmrToggleBtn.addEventListener('click', () => {
            diaryMgr.toggleAsmr();
            updateAsmrButton();
            window.soundManager.playPop();
        });
    }

    // 연필/펜 사각사각 ASMR 타이핑 소리
    let lastScratchTime = 0;
    function handleDiaryTypingAsmr() {
        if (!diaryMgr.asmrEnabled) return;
        const now = Date.now();
        if (now - lastScratchTime > 80) {
            lastScratchTime = now;
            window.soundManager.playPencilScratch();
        }
    }

    const diaryTitleInput = document.getElementById('diary-title-input');
    const diaryContentInput = document.getElementById('diary-content-input');
    if (diaryTitleInput) diaryTitleInput.addEventListener('input', handleDiaryTypingAsmr);
    if (diaryContentInput) diaryContentInput.addEventListener('input', handleDiaryTypingAsmr);

    document.getElementById('diary-date-input').addEventListener('change', (e) => {
        loadDiaryIntoForm(e.target.value);
    });

    document.getElementById('form-diary').addEventListener('submit', (e) => {
        e.preventDefault();
        const dateVal = document.getElementById('diary-date-input').value;
        const titleVal = document.getElementById('diary-title-input').value.trim();
        const contentVal = document.getElementById('diary-content-input').value.trim();

        if (!titleVal || !contentVal) {
            alert('일기 제목과 내용을 입력해 주세요!');
            return;
        }

        const isNewDiary = !diaryMgr.getDiaryByDate(dateVal);
        diaryMgr.saveOrUpdateDiary({
            date: dateVal,
            title: titleVal,
            content: contentVal,
            weather: getRadioValue('diary-weather', '☀️'),
            mood: getRadioValue('diary-mood', '🥰'),
            sticker: getRadioValue('diary-sticker', '🌿')
        });

        renderDiaryArchiveList();
        showToast(isNewDiary
            ? '📖 포근한 하루 일기가 다이어리에 기록되었습니다! (+50 벨 획득)'
            : '✨ 일기 내용이 새롭게 저장되었습니다!', isNewDiary);
    });

    document.getElementById('btn-delete-diary').addEventListener('click', () => {
        const dateVal = document.getElementById('diary-date-input').value;
        if (!diaryMgr.getDiaryByDate(dateVal)) return;
        if (!confirm(`${dateVal} 일기를 삭제할까요?`)) return;

        diaryMgr.deleteDiary(dateVal);
        loadDiaryIntoForm(dateVal);
        renderDiaryArchiveList();
        window.soundManager.playPop();
        showToast('🗑️ 일기가 삭제되었습니다.');
    });

    // 10. [꾸미기 & 인테리어] 렌더링
    function renderCustomizerView() {
        const d = customizer.data;
        let selectedLabel = '선택한 코디';
        document.querySelectorAll('[data-outfit-preset]').forEach(button => {
            const selected = button.dataset.outfitPreset === d.outfitPreset;
            button.classList.toggle('active', selected);
            button.setAttribute('aria-pressed', String(selected));
            if (selected) selectedLabel = button.querySelector('span').textContent.trim();
        });

        const previewImage = document.getElementById('outfit-live-preview-image');
        const previewName = document.getElementById('outfit-live-preview-name');
        if (previewImage) previewImage.src = d.spriteUrl;
        if (previewName) previewName.textContent = selectedLabel;

        setSelectVal('custom-wall-color', d.wallColor);
        setSelectVal('custom-floor-color', d.floorColor);
        setSelectVal('custom-blanket-color', d.blanketColor);
        renderPlacedFurnitureList();
    }

    // 커스텀 옵션 변경 이벤트 바인딩
    const customBinds = [
        ['custom-wall-color', 'wallColor'],
        ['custom-floor-color', 'floorColor'],
        ['custom-blanket-color', 'blanketColor']
    ];

    customBinds.forEach(([elemId, key]) => {
        const el = document.getElementById(elemId);
        if (el) {
            el.addEventListener('change', () => {
                customizer.updateField(key, el.value);
                window.soundManager.playPop();
            });
        }
    });

    document.querySelectorAll('[data-outfit-preset]').forEach(button => {
        button.addEventListener('click', () => {
            customizer.updateField('outfitPreset', button.dataset.outfitPreset);
            renderCustomizerView();
            window.soundManager.playPop();
            showToast(`👗 ${button.querySelector('span').textContent.trim()} 코디로 갈아입었어요.`);
        });
    });

    document.getElementById('btn-apply-outfit').addEventListener('click', () => {
        playerAvatar.updateCustomization(customizer.data);
        document.getElementById('modal-customizer').classList.remove('active');
        window.soundManager.playPop();
        showToast('👗 선택한 코디를 입고 방으로 돌아왔어요.');
    });

    const furnitureCatalog = {
        sofa: { label: '소파', icon: '🛋️' },
        table: { label: '원형 테이블', icon: '☕' },
        chair: { label: '의자', icon: '🪑' },
        plant: { label: '화분', icon: '🪴' },
        lamp: { label: '스탠드', icon: '💡' },
        shelf: { label: '책장', icon: '📚' }
    };

    document.querySelectorAll('[data-furniture-type]').forEach(button => {
        button.addEventListener('click', () => {
            pendingFurnitureType = button.dataset.furnitureType;
            window.isFurniturePlacementMode = true;
            furniturePlacementBanner.hidden = false;
            document.getElementById('modal-customizer').classList.remove('active');
            window.soundManager.playPop();
        });
    });

    document.getElementById('btn-cancel-furniture-placement').addEventListener('click', cancelFurniturePlacement);

    function renderPlacedFurnitureList() {
        const list = document.getElementById('placed-furniture-list');
        list.innerHTML = '';
        const furnitureItems = customizer.data.furniture || [];

        if (furnitureItems.length === 0) {
            list.innerHTML = '<div class="empty-plan-msg">아직 추가로 배치한 가구가 없습니다.</div>';
            return;
        }

        furnitureItems.forEach((item, index) => {
            const info = furnitureCatalog[item.type] || { label: item.type, icon: '🪑' };
            const row = document.createElement('div');
            row.className = 'placed-furniture-item';
            row.innerHTML = `
                <span>${info.icon} ${info.label} ${index + 1}</span>
                <div class="placed-furniture-actions">
                    <button type="button" class="furniture-rotate-btn" title="90도 회전">↻ 회전</button>
                    <button type="button" class="furniture-delete-btn" title="가구 삭제">🗑️</button>
                </div>
            `;

            row.querySelector('.furniture-rotate-btn').addEventListener('click', () => {
                const updated = customizer.rotateFurniture(item.id);
                if (updated) engine.rotateUserFurniture(item.id, updated.rotation);
                window.soundManager.playPop();
            });

            row.querySelector('.furniture-delete-btn').addEventListener('click', () => {
                if (!confirm(`${info.label}을(를) 방에서 치울까요?`)) return;
                if (customizer.deleteFurniture(item.id)) {
                    engine.removeUserFurniture(item.id);
                    renderPlacedFurnitureList();
                    window.soundManager.playPop();
                }
            });

            list.appendChild(row);
        });
    }

    // 11. [소셜 & 친구 초대] 렌더링
    let roomChatMessages = [];

    function renderSocialView() {
        document.getElementById('my-room-code-display').innerText = social.roomCode;
        document.getElementById('input-player-name').value = social.playerName;

        // 친구 목록
        const friendListEl = document.getElementById('current-friends-list');
        friendListEl.innerHTML = '';
        const friendEntries = Object.values(social.friends);

        if (friendEntries.length === 0 && !social.npcAvatar) {
            friendListEl.innerHTML = `<div class="empty-plan-msg">아직 방에 들어온 친구가 없습니다. 방 코드를 공유하거나 '여울이 부르기' 버튼을 눌러보세요! 🌸</div>`;
        } else {
            if (social.npcAvatar) {
                const npcCard = document.createElement('div');
                npcCard.className = 'friend-card npc';
                npcCard.innerHTML = `
                    <div class="friend-name">🌸 여울이 (가상 섬 친구)</div>
                    <div class="friend-stats">현재 내 방에 놀러와 있어요!</div>
                `;
                friendListEl.appendChild(npcCard);
            }

            friendEntries.forEach(f => {
                const fCard = document.createElement('div');
                fCard.className = 'friend-card';
                const stats = f.weeklyStats || { completed: 0, total: 0, percent: 0 };
                fCard.innerHTML = `
                    <div class="friend-name">👤 ${escapeHtml(f.name)}</div>
                    <div class="friend-stats">주간 계획 달성률: ${stats.completed}/${stats.total} (${stats.percent}%)</div>
                `;
                friendListEl.appendChild(fCard);
            });
        }

        // 방명록 렌더링
        renderRoomChat();
        renderGuestbookList();
    }

    function addRoomChatMessage(message) {
        roomChatMessages.push(message);
        roomChatMessages = roomChatMessages.slice(-40);
        renderRoomChat();
    }

    function renderRoomChat() {
        const chatList = document.getElementById('room-chat-list');
        chatList.innerHTML = '';
        if (roomChatMessages.length === 0) {
            chatList.innerHTML = '<div class="chat-empty">같은 방에 접속한 친구와 이야기를 나눠보세요.</div>';
            return;
        }

        roomChatMessages.forEach(message => {
            const item = document.createElement('div');
            item.className = `room-chat-message ${message.mine ? 'mine' : ''}`;
            item.innerHTML = `
                <div class="chat-sender">${escapeHtml(message.name)}</div>
                <div class="chat-text">${escapeHtml(message.text)}</div>
            `;
            chatList.appendChild(item);
        });
        chatList.scrollTop = chatList.scrollHeight;
    }

    document.getElementById('form-room-chat').addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('room-chat-input');
        const message = input.value.trim().slice(0, 120);
        if (!message) return;

        social.broadcastChat(message);
        addRoomChatMessage({ name: social.playerName, text: message, mine: true });
        input.value = '';
        window.soundManager.playPop();
    });

    window.addEventListener('chatReceived', (e) => {
        addRoomChatMessage({ name: e.detail.name || '친구', text: e.detail.message || '', mine: false });
    });

    window.addEventListener('friendJoined', () => {
        if (document.getElementById('modal-social').classList.contains('active')) renderSocialView();
    });

    // 이름 변경
    document.getElementById('btn-save-player-name').addEventListener('click', () => {
        const nameVal = document.getElementById('input-player-name').value;
        social.setPlayerName(nameVal);
        window.soundManager.playFanfare();
        alert(`아바타 이름이 '${social.playerName}'(으)로 변경되었습니다!`);
    });

    // 방 코드 복사
    document.getElementById('btn-copy-room-code').addEventListener('click', () => {
        const shareUrl = window.location.origin + window.location.pathname + '?room=' + social.roomCode;
        navigator.clipboard.writeText(shareUrl).then(() => {
            window.soundManager.playCoin();
            alert(`🏝️ 초대 링크가 복사되었습니다!\n다른 탭이나 친구에게 전달해 함께 접속해 보세요:\n${shareUrl}`);
        }).catch(() => {
            prompt('초대 주소를 복사하세요:', shareUrl);
        });
    });

    // 다른 방 코드로 접속
    document.getElementById('btn-join-room').addEventListener('click', () => {
        const targetCode = document.getElementById('input-join-room-code').value;
        if (targetCode) {
            social.switchRoom(targetCode);
            roomChatMessages = [];
            renderSocialView();
        }
    });

    // 가상 동물 친구 여울이 부르기
    document.getElementById('btn-spawn-npc').addEventListener('click', () => {
        social.spawnNpcFriend('여울이');
        renderSocialView();
        document.getElementById('modal-social').classList.remove('active');
    });

    // 방명록 작성
    function renderGuestbookList() {
        const gbList = document.getElementById('guestbook-list');
        gbList.innerHTML = '';
        social.guestbook.forEach(entry => {
            const el = document.createElement('div');
            el.className = 'guestbook-card';
            el.innerHTML = `
                <div class="gb-header">
                    <span class="gb-sender">${entry.sticker} ${escapeHtml(entry.sender)}</span>
                    <span class="gb-time">${entry.time}</span>
                </div>
                <div class="gb-content">${escapeHtml(entry.message)}</div>
            `;
            gbList.appendChild(el);
        });
    }

    document.getElementById('form-guestbook').addEventListener('submit', (e) => {
        e.preventDefault();
        const msgInput = document.getElementById('guestbook-message-input');
        const stickerSelect = document.getElementById('guestbook-sticker-select');
        if (!msgInput.value.trim()) return;

        social.addGuestbookEntry({
            sender: social.playerName,
            sticker: stickerSelect.value,
            message: msgInput.value.trim()
        });

        msgInput.value = '';
        renderGuestbookList();
    });

    // 헬퍼 함수들
    function escapeHtml(str) {
        if (!str) return '';
        return str.replace(/[&<>'"]/g, tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag));
    }

    function setRadioValue(name, val) {
        const el = document.querySelector(`input[name="${name}"][value="${val}"]`);
        if (el) el.checked = true;
    }

    function getRadioValue(name, defaultVal) {
        const el = document.querySelector(`input[name="${name}"]:checked`);
        return el ? el.value : defaultVal;
    }

    function setSelectVal(id, val) {
        const el = document.getElementById(id);
        if (el && val) el.value = val;
    }
});
