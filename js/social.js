// js/social.js - 일정 공유 & 실시간 멀티플레이어 룸 동기화 모듈
class SocialManager {
    constructor() {
        this.roomCode = this.getOrCreateRoomCode();
        this.playerName = localStorage.getItem('modong_player_name') || '나';
        this.playerId = this.getOrCreatePlayerId();
        this.peerId = 'peer_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
        window.sessionPeerId = this.peerId;
        this.friends = {}; // { peerId: { avatar, name, customData, lastPos } }
        this.guestbook = this.loadGuestbook();

        // BroadcastChannel을 활용한 브라우저 탭/창간 실시간 동기화
        this.channel = null;
        this.positionTimer = null;
        this.initChannel();

        // 가상 동물 친구 (혼자 테스트할 때도 바로 만날 수 있는 모동숲 NPC)
        this.npcTimer = null;
        this.npcAvatar = null;

        window.addEventListener('beforeunload', () => {
            if (this.channel) {
                this.channel.postMessage({ type: 'leave', peerId: this.peerId, playerId: this.playerId });
                this.channel.close();
            }
        });
    }

    getOrCreatePlayerId() {
        let id = localStorage.getItem('modong_player_id');
        if (!id) {
            id = 'player_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
            localStorage.setItem('modong_player_id', id);
        }
        return id;
    }

    getOrCreateRoomCode() {
        // URL 쿼리에 room이 있다면 우선 적용
        const urlParams = new URLSearchParams(window.location.search);
        const qRoom = urlParams.get('room');
        if (qRoom) return qRoom.toUpperCase();

        let code = localStorage.getItem('modong_room_code');
        if (!code) {
            code = 'ISLAND-' + Math.floor(100 + Math.random() * 900);
            localStorage.setItem('modong_room_code', code);
        }
        return code;
    }

    setPlayerName(newName) {
        this.playerName = newName.trim() || '나';
        localStorage.setItem('modong_player_name', this.playerName);
        if (window.playerAvatar) {
            window.playerAvatar.name = this.playerName;
            window.playerAvatar.createNameTag();
        }
        this.broadcastPlayerState();
    }

    initChannel() {
        try {
            this.channel = new BroadcastChannel('modong_room_' + this.roomCode);
            this.channel.onmessage = (e) => this.handlePeerMessage(e.data);

            // 입장 알림 브로드캐스트
            setTimeout(() => {
                this.broadcastPlayerState('join');
            }, 500);

            // 0.1초마다 내 아바타 위치 브로드캐스트
            if (this.positionTimer) clearInterval(this.positionTimer);
            this.positionTimer = setInterval(() => {
                if (window.playerAvatar && window.playerAvatar.isMoving) {
                    this.broadcastPosition();
                }
            }, 100);
        } catch (err) {
            console.warn('BroadcastChannel not supported or restricted:', err);
        }
    }

    switchRoom(newRoomCode) {
        if (!newRoomCode) return;
        const cleanCode = newRoomCode.trim().toUpperCase();
        if (this.channel) this.channel.close();

        // 기존 친구 아바타 제거
        Object.keys(this.friends).forEach(peerId => this.removeFriend(peerId));

        this.roomCode = cleanCode;
        localStorage.setItem('modong_room_code', this.roomCode);
        this.guestbook = this.loadGuestbook();

        // URL 업데이트 (히스토리)
        const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname + '?room=' + this.roomCode;
        window.history.pushState({ path: newUrl }, '', newUrl);

        this.initChannel();

        window.soundManager.playFanfare();
        window.dispatchEvent(new CustomEvent('roomSwitched', { detail: { roomCode: this.roomCode } }));
    }

    broadcastPlayerState(type = 'update') {
        if (!this.channel || !window.playerAvatar) return;
        const pos = window.playerAvatar.group.position;
        const payload = {
            type,
            peerId: this.peerId,
            playerId: this.playerId,
            name: this.playerName,
            pos: { x: pos.x, z: pos.z, rot: window.playerAvatar.group.rotation.y },
            customData: window.customizer ? window.customizer.data : {},
            weeklyStats: window.planner ? window.planner.getWeeklyStats() : {},
            plans: window.planner ? window.planner.plans : {}
        };
        this.channel.postMessage(payload);
    }

    broadcastPosition() {
        if (!this.channel || !window.playerAvatar) return;
        const pos = window.playerAvatar.group.position;
        this.channel.postMessage({
            type: 'move',
            peerId: this.peerId,
            playerId: this.playerId,
            pos: { x: pos.x, z: pos.z, rot: window.playerAvatar.group.rotation.y }
        });
    }

    broadcastEmote(emoteType) {
        if (!this.channel) return;
        this.channel.postMessage({
            type: 'emote',
            peerId: this.peerId,
            playerId: this.playerId,
            emoteType
        });
    }

    broadcastChat(message) {
        if (!this.channel) return;
        this.channel.postMessage({
            type: 'chat',
            peerId: this.peerId,
            playerId: this.playerId,
            name: this.playerName,
            message
        });
    }

    handlePeerMessage(data) {
        if (!data || data.peerId === this.peerId || (data.playerId && data.playerId === this.playerId)) return;

        if (data.type === 'join' || data.type === 'update') {
            this.upsertFriend(data);
            if (data.type === 'join') {
                // 내 상태도 응답 전달
                this.broadcastPlayerState('update');
                window.soundManager.playFanfare();
                window.dispatchEvent(new CustomEvent('friendJoined', { detail: { name: data.name } }));
            }
        } else if (data.type === 'move') {
            if (this.friends[data.peerId]) {
                const friendAvatar = this.friends[data.peerId].avatar;
                friendAvatar.group.position.x = data.pos.x;
                friendAvatar.group.position.z = data.pos.z;
                friendAvatar.group.rotation.y = data.pos.rot;
                friendAvatar.isMoving = true;
            }
        } else if (data.type === 'emote') {
            if (this.friends[data.peerId]) {
                this.friends[data.peerId].avatar.triggerEmote(data.emoteType);
            }
        } else if (data.type === 'chat') {
            if (this.friends[data.peerId]) {
                this.showChatBubble(this.friends[data.peerId].avatar, data.message);
            }
            window.dispatchEvent(new CustomEvent('chatReceived', { detail: data }));
        } else if (data.type === 'leave') {
            this.removeFriend(data.peerId);
        }
    }

    upsertFriend(data) {
        if (!this.friends[data.peerId]) {
            // 새 친구 아바타 3D 생성
            const friendAvatar = new window.Avatar(window.engine3d.scene, false, data.name);
            friendAvatar.group.position.set(data.pos.x || 0, 0, data.pos.z || 3);
            if (data.customData) friendAvatar.updateCustomization(data.customData);

            this.friends[data.peerId] = {
                avatar: friendAvatar,
                name: data.name,
                plans: data.plans,
                weeklyStats: data.weeklyStats
            };
        } else {
            this.friends[data.peerId].name = data.name;
            this.friends[data.peerId].plans = data.plans;
            this.friends[data.peerId].weeklyStats = data.weeklyStats;
            if (data.customData) this.friends[data.peerId].avatar.updateCustomization(data.customData);
        }
    }

    removeFriend(peerId) {
        if (this.friends[peerId]) {
            window.engine3d.scene.remove(this.friends[peerId].avatar.group);
            delete this.friends[peerId];
        }
    }

    showChatBubble(avatar, text) {
        const bubble = document.createElement('div');
        bubble.className = 'world-chat-bubble';
        bubble.innerText = text;
        document.body.appendChild(bubble);

        // 3D 위치를 2D 화면 좌표로 투영
        const updateBubblePos = () => {
            if (!avatar || !bubble.parentElement) return;
            const pos = avatar.group.position.clone();
            pos.y += 3.8;
            pos.project(window.engine3d.camera);

            const x = (pos.x * 0.5 + 0.5) * window.innerWidth;
            const y = (-(pos.y * 0.5) + 0.5) * window.innerHeight;
            bubble.style.left = `${x}px`;
            bubble.style.top = `${y}px`;
        };

        const interval = setInterval(updateBubblePos, 30);
        setTimeout(() => {
            clearInterval(interval);
            if (bubble.parentElement) bubble.remove();
        }, 3500);
    }

    // 모동숲 NPC 친구(여울이/너굴이) 소환 모드 (단독 테스트용)
    spawnNpcFriend(name = '여울이') {
        if (this.npcAvatar) return;

        const npcCustom = {
            skinColor: '#ffeaa7',
            hairStyle: 'bob',
            hairColor: '#fdcb6e',
            shirtColor: '#00b894',
            pantsColor: '#55efc4',
            hat: 'none'
        };

        this.npcAvatar = new window.Avatar(window.engine3d.scene, false, '🌸 ' + name);
        this.npcAvatar.updateCustomization(npcCustom);
        this.npcAvatar.group.position.set(1.5, 0, 1.5);

        window.soundManager.playFanfare();
        window.dispatchEvent(new CustomEvent('friendJoined', { detail: { name: '🌸 ' + name } }));

        // 주기적으로 방 안을 가볍게 돌아다니고 말풍선 인사하기
        let step = 0;
        this.npcTimer = setInterval(() => {
            if (!this.npcAvatar) return;
            step++;
            const targets = [
                { x: 1.5, z: -1.0 },
                { x: -1.5, z: 0.5 },
                { x: 0, z: 2.0 },
                { x: 2.2, z: 1.2 }
            ];
            const t = targets[step % targets.length];
            this.npcAvatar.targetPos = t;

            if (step % 3 === 0) {
                this.npcAvatar.triggerEmote('wave');
                const cheers = [
                    '오늘도 계획대로 멋진 하루 보내요! ✨',
                    '주간 목표 달성 화이팅입니다! 🍀',
                    '방 인테리어가 정말 아늑하고 예뻐요! 💖',
                    '체조 알람 꼭 클리어하세요~! ⏰'
                ];
                this.showChatBubble(this.npcAvatar, cheers[Math.floor(Math.random() * cheers.length)]);
            }
        }, 4000);
    }

    // 방명록 & 응원 스티커
    loadGuestbook() {
        const saved = localStorage.getItem('modong_guestbook_' + this.roomCode);
        if (saved) {
            try { return JSON.parse(saved); } catch (e) { }
        }
        return [
            { id: 'gb1', sender: '여울이', sticker: '🌸', message: '방에 놀러왔어요! 이번 주도 화이팅!', time: '방금 전' }
        ];
    }

    addGuestbookEntry(entry) {
        this.guestbook.unshift({
            id: 'gb_' + Date.now(),
            sender: entry.sender || this.playerName,
            sticker: entry.sticker || '💖',
            message: entry.message,
            time: '방금 전'
        });
        localStorage.setItem('modong_guestbook_' + this.roomCode, JSON.stringify(this.guestbook));
        window.soundManager.playFanfare();
    }
}

window.SocialManager = SocialManager;
