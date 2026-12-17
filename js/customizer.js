// js/customizer.js - 캐릭터 및 룸 인테리어 커스터마이징 매니저
class CustomizerManager {
    constructor() {
        this.outfitPresets = {
            'summer-red': 'assets/avatar-island-summer-v2.png',
            'sky-walk': 'assets/avatar-outfit-sky-walk.png',
            'pink-hoodie': 'assets/avatar-outfit-pink-hoodie.png',
            'mint-garden': 'assets/avatar-outfit-mint-garden.png',
            'lavender-evening': 'assets/avatar-outfit-lavender-evening.png',
            'rugby-preppy': 'assets/avatar-outfit-rugby-preppy.png',
            'brown-suede': 'assets/avatar-outfit-brown-suede.png'
        };
        this.storageKey = 'modong_custom_settings';
        this.data = this.loadCustomization();
    }

    loadCustomization() {
        const defaults = {
            skinColor: '#ffe0bd',
            hairStyle: 'bob',
            hairColor: '#2b1b1a',
            shirtColor: '#e53935',
            pantsColor: '#f7f7f2',
            shoeColor: '#c62828',
            hat: 'straw',
            outfitStyle: 'island-summer',
            outfitPreset: 'summer-red',
            spriteUrl: this.outfitPresets['summer-red'],
            avatarStyleVersion: 5,
            wallColor: '#fbf7eb',
            floorColor: '#deb887',
            blanketColor: '#88d49e',
            furniture: []
        };
        const saved = localStorage.getItem(this.storageKey);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                const merged = { ...defaults, ...parsed, furniture: Array.isArray(parsed.furniture) ? parsed.furniture : [] };

                // 예전 버전이나 손상된 저장값의 이미지 경로 때문에 캐릭터가 비는 현상을 복구한다.
                const presetUrls = Object.values(this.outfitPresets);
                if (!presetUrls.includes(merged.spriteUrl)) {
                    const repairedPreset = this.outfitPresets[merged.outfitPreset] ? merged.outfitPreset : defaults.outfitPreset;
                    merged.outfitPreset = repairedPreset;
                    merged.spriteUrl = this.outfitPresets[repairedPreset];
                    localStorage.setItem(this.storageKey, JSON.stringify(merged));
                }

                // 기존 사용자의 방/가구는 유지하고 캐릭터만 새 레퍼런스 스타일로 한 번 전환한다.
                if ((parsed.avatarStyleVersion || 0) < defaults.avatarStyleVersion) {
                    Object.assign(merged, {
                        hairStyle: defaults.hairStyle,
                        hairColor: defaults.hairColor,
                        shirtColor: defaults.shirtColor,
                        pantsColor: defaults.pantsColor,
                        shoeColor: defaults.shoeColor,
                        hat: defaults.hat,
                        outfitStyle: defaults.outfitStyle,
                        outfitPreset: defaults.outfitPreset,
                        spriteUrl: defaults.spriteUrl,
                        avatarStyleVersion: defaults.avatarStyleVersion
                    });
                    localStorage.setItem(this.storageKey, JSON.stringify(merged));
                }

                return merged;
            } catch (e) {
                console.error(e);
            }
        }
        return defaults;
    }

    saveCustomization() {
        localStorage.setItem(this.storageKey, JSON.stringify(this.data));
    }

    updateField(key, value) {
        this.data[key] = value;

        if (key === 'outfitPreset' && this.outfitPresets[value]) {
            this.data.spriteUrl = this.outfitPresets[value];
        }
        this.saveCustomization();

        // 3D 씬 및 아바타에 즉각 반영
        if (window.playerAvatar) {
            window.playerAvatar.updateCustomization(this.data);
        }
        if (window.engine3d) {
            window.engine3d.updateRoomDecor(this.data);
        }

        // 멀티플레이 중이라면 네트워크로 전송
        if (window.socialManager) {
            window.socialManager.broadcastPlayerState();
        }
    }

    addFurniture(type, x, z) {
        const item = {
            id: 'furniture_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            type,
            x: Math.max(-5.4, Math.min(5.4, x)),
            z: Math.max(-5.4, Math.min(5.4, z)),
            rotation: 0
        };
        this.data.furniture.push(item);
        this.saveCustomization();
        return item;
    }

    rotateFurniture(id) {
        const item = this.data.furniture.find(furniture => furniture.id === id);
        if (!item) return null;
        item.rotation = ((item.rotation || 0) + Math.PI / 2) % (Math.PI * 2);
        this.saveCustomization();
        return item;
    }

    deleteFurniture(id) {
        const previousLength = this.data.furniture.length;
        this.data.furniture = this.data.furniture.filter(furniture => furniture.id !== id);
        this.saveCustomization();
        return this.data.furniture.length !== previousLength;
    }
}

window.CustomizerManager = CustomizerManager;
