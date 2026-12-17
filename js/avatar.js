// js/avatar.js - 모동숲 스타일 3D 아바타 모델링, 이동 애니메이션, 커스터마이징 및 멀티플레이어 아바타
class Avatar {
    constructor(scene, isLocalPlayer = true, name = '나') {
        this.scene = scene;
        this.isLocalPlayer = isLocalPlayer;
        this.name = name;

        this.group = new THREE.Group();
        this.isMoving = false;
        this.speed = 4.8;
        this.animTime = 0;
        this.targetPos = null; // 마우스 클릭 이동 목표 지점
        this.footstepTimer = 0;

        // 신체 부위 메시 참조
        this.headMesh = null;
        this.hairMesh = null;
        this.bodyMesh = null;
        this.leftArm = null;
        this.rightArm = null;
        this.leftLeg = null;
        this.rightLeg = null;
        this.hatMesh = null;
        this.avatarSprite = null;
        this.avatarFallback = null;
        this.spriteBaseWidth = 2.85;
        this.spriteBaseHeight = 3.15;
        this.spriteFacing = 1;
        this.bodyBaseY = 1.0;

        // 기본 커스텀 설정
        this.customData = {
            skinColor: '#ffe0bd',
            hairColor: '#2b1b1a',
            hairStyle: 'bob', // 'round', 'bob', 'short'
            shirtColor: '#e53935',
            pantsColor: '#f7f7f2',
            shoeColor: '#c62828',
            hat: 'straw', // 'none', 'cap', 'beanie', 'straw'
            outfitStyle: 'island-summer',
            spriteUrl: 'assets/avatar-island-summer-v2.png'
        };

        // 감정표현 상태
        this.currentEmote = null;
        this.emoteTimer = 0;

        this.buildAvatar();
        this.scene.add(this.group);
    }

    buildAvatar() {
        // 기존 부위 제거 후 재생성
        while (this.group.children.length > 0) {
            this.group.remove(this.group.children[0]);
        }

        this.headMesh = null;
        this.bodyMesh = null;
        this.leftArm = null;
        this.rightArm = null;
        this.leftLeg = null;
        this.rightLeg = null;
        this.hatMesh = null;
        this.avatarSprite = null;
        this.avatarFallback = null;

        if (this.customData.spriteUrl) {
            this.createImageSprite(this.customData.spriteUrl);
            this.createNameTag();
            return;
        }

        const skinMat = new THREE.MeshStandardMaterial({
            color: this.customData.skinColor,
            roughness: 0.6
        });
        const hairMat = new THREE.MeshStandardMaterial({
            color: this.customData.hairColor,
            roughness: 0.5
        });
        const shirtMat = new THREE.MeshStandardMaterial({
            color: this.customData.shirtColor,
            roughness: 0.7
        });
        const pantsMat = new THREE.MeshStandardMaterial({
            color: this.customData.pantsColor,
            roughness: 0.7
        });
        const shoeMat = new THREE.MeshStandardMaterial({
            color: this.customData.shoeColor || '#3e2723',
            roughness: 0.6
        });

        const isIslandSummer = this.customData.outfitStyle === 'island-summer';

        // 1. 몸통 (Body)
        const bodyGeo = isIslandSummer
            ? new THREE.CylinderGeometry(0.34, 0.4, 0.6, 20)
            : new THREE.CylinderGeometry(0.35, 0.45, 0.8, 16);
        this.bodyMesh = new THREE.Mesh(bodyGeo, shirtMat);
        this.bodyBaseY = isIslandSummer ? 1.15 : 1.0;
        this.bodyMesh.position.y = this.bodyBaseY;
        this.bodyMesh.castShadow = true;
        this.group.add(this.bodyMesh);

        if (isIslandSummer) {
            // 레퍼런스의 흰색 주름치마와 짧은 빨간 상의를 단순한 3D 형태로 재해석한다.
            const skirtGeo = new THREE.CylinderGeometry(0.4, 0.58, 0.72, 24);
            const skirt = new THREE.Mesh(skirtGeo, pantsMat);
            skirt.position.y = 0.72;
            skirt.castShadow = true;
            this.group.add(skirt);

            const waistMat = new THREE.MeshStandardMaterial({ color: 0xfff3e0, roughness: 0.75 });
            const waistBand = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.035, 8, 24), waistMat);
            waistBand.position.y = 1.0;
            waistBand.rotation.x = Math.PI / 2;
            this.group.add(waistBand);

            const strapMat = new THREE.MeshStandardMaterial({ color: 0x147d80, roughness: 0.7 });
            const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.82, 0.045), strapMat);
            strap.position.set(0.08, 1.3, 0.405);
            strap.rotation.z = -0.55;
            this.group.add(strap);
        }

        // 2. 머리 (Head) - 모동숲 특유의 둥글넙적 귀여운 비율
        const headGeo = new THREE.SphereGeometry(0.65, 24, 24);
        headGeo.scale(1.1, 0.95, 1.05);
        this.headMesh = new THREE.Mesh(headGeo, skinMat);
        this.headMesh.position.set(0, 1.9, 0);
        this.headMesh.castShadow = true;
        this.group.add(this.headMesh);

        // 눈 & 볼터치
        this.createFaceFeatures();

        // 3. 헤어스타일 (Hair)
        this.createHair(hairMat);

        // 4. 모자/악세사리 (Hat)
        if (this.customData.hat !== 'none') {
            this.createHat();
        }

        // 5. 팔 (Arms)
        const armGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.5, 12);
        this.leftArm = new THREE.Group();
        const lMesh = new THREE.Mesh(armGeo, isIslandSummer ? skinMat : shirtMat);
        lMesh.position.y = -0.25;
        lMesh.castShadow = true;
        this.leftArm.add(lMesh);
        this.leftArm.position.set(-0.55, 1.35, 0);
        this.group.add(this.leftArm);

        this.rightArm = new THREE.Group();
        const rMesh = new THREE.Mesh(armGeo, isIslandSummer ? skinMat : shirtMat);
        rMesh.position.y = -0.25;
        rMesh.castShadow = true;
        this.rightArm.add(rMesh);
        this.rightArm.position.set(0.55, 1.35, 0);
        this.group.add(this.rightArm);

        // 6. 다리 & 발 (Legs & Shoes)
        const legGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.4, 12);
        const footGeo = new THREE.BoxGeometry(0.24, 0.18, 0.35);

        this.leftLeg = new THREE.Group();
        const llMesh = new THREE.Mesh(legGeo, pantsMat);
        llMesh.position.y = -0.2;
        llMesh.castShadow = true;
        const lfMesh = new THREE.Mesh(footGeo, shoeMat);
        lfMesh.position.set(0, -0.4, 0.08);
        lfMesh.castShadow = true;
        this.leftLeg.add(llMesh);
        this.leftLeg.add(lfMesh);
        this.leftLeg.position.set(-0.25, 0.6, 0);
        this.group.add(this.leftLeg);

        this.rightLeg = new THREE.Group();
        const rlMesh = new THREE.Mesh(legGeo, pantsMat);
        rlMesh.position.y = -0.2;
        rlMesh.castShadow = true;
        const rfMesh = new THREE.Mesh(footGeo, shoeMat);
        rfMesh.position.set(0, -0.4, 0.08);
        rfMesh.castShadow = true;
        this.rightLeg.add(rlMesh);
        this.rightLeg.add(rfMesh);
        this.rightLeg.position.set(0.25, 0.6, 0);
        this.group.add(this.rightLeg);

        // 7. 머리 위 네임태그 & 말풍선/이모지 컨테이너
        this.createNameTag();
    }

    createImageSprite(url) {
        // 이미지가 아직 로드되지 않았거나 로드에 실패해도 캐릭터가 사라지지 않도록
        // 가벼운 3D 대체 캐릭터를 먼저 표시한다.
        this.avatarFallback = this.createFallbackAvatar();
        this.group.add(this.avatarFallback);

        const texture = new THREE.TextureLoader().load(
            url,
            () => {
                if (this.avatarSprite) this.avatarSprite.visible = true;
                if (this.avatarFallback) this.avatarFallback.visible = false;
            },
            undefined,
            () => {
                console.warn(`캐릭터 이미지를 불러오지 못해 3D 캐릭터로 복구했습니다: ${url}`);
                if (this.avatarSprite) this.avatarSprite.visible = false;
                if (this.avatarFallback) this.avatarFallback.visible = true;
            }
        );
        texture.encoding = THREE.sRGBEncoding;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;

        const spriteMat = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthWrite: false,
            depthTest: false,
            alphaTest: 0.03
        });
        this.avatarSprite = new THREE.Sprite(spriteMat);
        this.avatarSprite.visible = false;
        this.avatarSprite.position.set(0, 1.42, 0);
        this.avatarSprite.scale.set(this.spriteBaseWidth, this.spriteBaseHeight, 1);
        this.avatarSprite.renderOrder = 20;
        this.group.add(this.avatarSprite);
    }

    createFallbackAvatar() {
        const fallback = new THREE.Group();
        fallback.name = 'avatar-fallback';

        const skin = new THREE.MeshStandardMaterial({ color: 0xffd6b3, roughness: 0.65 });
        const hair = new THREE.MeshStandardMaterial({ color: 0x3a2622, roughness: 0.75 });
        const shirt = new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.7 });
        const white = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.8 });
        const dark = new THREE.MeshBasicMaterial({ color: 0x2b211f });

        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 0.78, 20), shirt);
        body.position.y = 0.92;
        body.castShadow = true;
        fallback.add(body);

        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.72, 24), white);
        skirt.position.y = 0.48;
        skirt.castShadow = true;
        fallback.add(skirt);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.65, 24, 24), skin);
        head.scale.set(1.08, 0.96, 1);
        head.position.y = 1.75;
        head.castShadow = true;
        fallback.add(head);

        const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.68, 22, 22, 0, Math.PI * 2, 0, Math.PI * 0.58), hair);
        hairCap.position.y = 1.95;
        fallback.add(hairCap);

        [-0.25, 0.25].forEach(x => {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), dark);
            eye.position.set(x, 1.78, 0.62);
            fallback.add(eye);
        });

        const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.09, 28), new THREE.MeshStandardMaterial({ color: 0xe8bb6d, roughness: 0.9 }));
        hat.position.y = 2.35;
        fallback.add(hat);

        return fallback;
    }

    createFaceFeatures() {
        // 큰 반짝이는 검은 눈
        const eyeGeo = new THREE.SphereGeometry(0.08, 12, 12);
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0x222222 });

        const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
        leftEye.position.set(-0.28, 1.88, 0.64);
        leftEye.scale.set(1, 1.3, 0.5);
        this.group.add(leftEye);

        const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
        rightEye.position.set(0.28, 1.88, 0.64);
        rightEye.scale.set(1, 1.3, 0.5);
        this.group.add(rightEye);

        // 볼터치 (귀여운 모동숲 핑크 볼)
        const blushGeo = new THREE.CircleGeometry(0.12, 16);
        const blushMat = new THREE.MeshBasicMaterial({
            color: 0xff80ab,
            side: THREE.DoubleSide
        });

        const leftBlush = new THREE.Mesh(blushGeo, blushMat);
        leftBlush.position.set(-0.42, 1.72, 0.62);
        leftBlush.rotation.y = -0.3;
        this.group.add(leftBlush);

        const rightBlush = new THREE.Mesh(blushGeo, blushMat);
        rightBlush.position.set(0.42, 1.72, 0.62);
        rightBlush.rotation.y = 0.3;
        this.group.add(rightBlush);
    }

    createHair(hairMat) {
        if (this.customData.hairStyle === 'round') {
            // 둥근 헬멧형 단발머리
            const hairGeo = new THREE.SphereGeometry(0.72, 20, 20);
            hairGeo.scale(1.15, 0.9, 1.15);
            this.hairMesh = new THREE.Mesh(hairGeo, hairMat);
            this.hairMesh.position.set(0, 2.1, -0.05);
            this.group.add(this.hairMesh);
        } else if (this.customData.hairStyle === 'bob') {
            // 단발 & 앞머리
            const topGeo = new THREE.SphereGeometry(0.72, 20, 20);
            this.hairMesh = new THREE.Mesh(topGeo, hairMat);
            this.hairMesh.position.set(0, 2.12, -0.05);
            this.group.add(this.hairMesh);

            // 양옆 머리칼
            const sideGeo = new THREE.BoxGeometry(0.3, 0.7, 0.6);
            const lSide = new THREE.Mesh(sideGeo, hairMat);
            lSide.position.set(-0.65, 1.8, 0.1);
            const rSide = new THREE.Mesh(sideGeo, hairMat);
            rSide.position.set(0.65, 1.8, 0.1);
            this.group.add(lSide);
            this.group.add(rSide);
        } else {
            // 숏컷 / 기본형
            const hairGeo = new THREE.SphereGeometry(0.7, 18, 18);
            this.hairMesh = new THREE.Mesh(hairGeo, hairMat);
            this.hairMesh.position.set(0, 2.15, -0.08);
            this.group.add(this.hairMesh);
        }
    }

    createHat() {
        if (this.customData.hat === 'straw') {
            const strawGroup = new THREE.Group();
            strawGroup.position.set(0, 2.48, 0);

            const strawMat = new THREE.MeshStandardMaterial({ color: 0xe7b96d, roughness: 0.9 });
            const bandMat = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.72 });
            const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.08, 32), strawMat);
            const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.61, 0.38, 28), strawMat);
            crown.position.y = 0.2;
            const band = new THREE.Mesh(new THREE.CylinderGeometry(0.615, 0.62, 0.12, 28), bandMat);
            band.position.y = 0.08;

            brim.castShadow = true;
            crown.castShadow = true;
            strawGroup.add(brim, crown, band);
            this.hatMesh = strawGroup;
            this.group.add(strawGroup);
        } else if (this.customData.hat === 'cap') {
            const capGroup = new THREE.Group();
            capGroup.position.set(0, 2.45, 0);

            const capMat = new THREE.MeshStandardMaterial({ color: 0xff5252 });
            const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
            const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.05, 16, 1, false, -0.7, 1.4), capMat);
            visor.position.set(0, 0, 0.4);

            capGroup.add(capDome);
            capGroup.add(visor);
            this.group.add(capGroup);
        } else if (this.customData.hat === 'beanie') {
            const beanieGeo = new THREE.ConeGeometry(0.7, 0.8, 16);
            const beanieMat = new THREE.MeshStandardMaterial({ color: 0xffb300 });
            const beanie = new THREE.Mesh(beanieGeo, beanieMat);
            beanie.position.set(0, 2.65, -0.1);
            beanie.rotation.x = -0.2;
            this.group.add(beanie);
        }
    }

    createNameTag() {
        // 이름표 캔버스 텍스처
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = this.isLocalPlayer ? 'rgba(74, 144, 226, 0.85)' : 'rgba(46, 204, 113, 0.85)';
        ctx.roundRect ? ctx.roundRect(10, 10, 236, 44, 14) : ctx.rect(10, 10, 236, 44);
        ctx.fill();

        ctx.font = 'bold 22px Jua, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.name, 128, 32);

        const texture = new THREE.CanvasTexture(canvas);
        const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.position.set(0, 3.2, 0);
        sprite.scale.set(1.8, 0.45, 1);
        this.group.add(sprite);
    }

    // 커스터마이징 데이터 갱신
    updateCustomization(newCustom) {
        this.customData = { ...this.customData, ...newCustom };
        this.buildAvatar();
    }

    // 감정표현 (인사, 하트, 춤)
    triggerEmote(type) {
        this.currentEmote = type;
        this.emoteTimer = 0;
        window.soundManager.playEmotion();

        // 3D 공간에 떠오르는 이모지 스프라이트 생성
        this.spawnEmoteParticle(type);
    }

    spawnEmoteParticle(type) {
        const icons = {
            wave: '👋',
            heart: '❤️',
            joy: '✨',
            dance: '🎵'
        };
        const icon = icons[type] || '✨';

        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.font = '64px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(icon, 64, 64);

        const texture = new THREE.CanvasTexture(canvas);
        const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.position.set(0, 3.8, 0);
        sprite.scale.set(1.0, 1.0, 1.0);
        this.group.add(sprite);

        // 1.5초 후 제거
        const startTime = performance.now();
        const animateSprite = () => {
            const elapsed = (performance.now() - startTime) / 1000;
            if (elapsed < 1.5) {
                sprite.position.y += 0.015;
                sprite.material.opacity = 1 - elapsed / 1.5;
                requestAnimationFrame(animateSprite);
            } else {
                this.group.remove(sprite);
            }
        };
        animateSprite();
    }

    update(delta, inputDir) {
        this.animTime += delta * 10;

        // 1. 이동 처리
        let dx = 0;
        let dz = 0;

        if (this.isLocalPlayer) {
            if (inputDir && (inputDir.x !== 0 || inputDir.z !== 0)) {
                // 키보드 이동
                this.targetPos = null;
                // 아이소메트릭 카메라 기준 대각선 벡터 정렬
                dx = (inputDir.x - inputDir.z) * 0.707;
                dz = (inputDir.x + inputDir.z) * 0.707;
            } else if (this.targetPos) {
                // 마우스 클릭 타겟 이동
                const distToTarget = Math.hypot(this.targetPos.x - this.group.position.x, this.targetPos.z - this.group.position.z);
                if (distToTarget > 0.2) {
                    dx = (this.targetPos.x - this.group.position.x) / distToTarget;
                    dz = (this.targetPos.z - this.group.position.z) / distToTarget;
                } else {
                    this.targetPos = null;
                }
            }
        }

        const moving = (dx !== 0 || dz !== 0);
        this.isMoving = moving;

        if (moving) {
            // 위치 이동 및 경계 제한 (방 크기: 14x14)
            const nextX = this.group.position.x + dx * this.speed * delta;
            const nextZ = this.group.position.z + dz * this.speed * delta;

            // 방 벽 및 가구 침범 제한 클램핑
            this.group.position.x = Math.max(-5.8, Math.min(5.8, nextX));
            this.group.position.z = Math.max(-5.8, Math.min(5.8, nextZ));

            // 이동 방향으로 부드러운 회전
            const targetAngle = Math.atan2(dx, dz);
            let diff = targetAngle - this.group.rotation.y;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            this.group.rotation.y += diff * 12 * delta;

            // 걷기 애니메이션 (팔다리 스윙 & 귀여운 바운스)
            const swing = Math.sin(this.animTime * 1.2) * 0.65;
            const spriteStep = Math.sin(this.animTime * 1.2);
            if (this.leftLeg) this.leftLeg.rotation.x = swing;
            if (this.rightLeg) this.rightLeg.rotation.x = -swing;
            if (this.leftArm) this.leftArm.rotation.x = -swing;
            if (this.rightArm) this.rightArm.rotation.x = swing;

            // 살랑거리는 몸통 바운스
            if (this.bodyMesh) this.bodyMesh.position.y = this.bodyBaseY + Math.abs(Math.sin(this.animTime * 1.2)) * 0.08;
            if (this.headMesh) this.headMesh.position.y = 1.9 + Math.abs(Math.sin(this.animTime * 1.2)) * 0.08;
            if (this.avatarSprite) {
                if (Math.abs(dx) > 0.05) this.spriteFacing = dx < 0 ? -1 : 1;
                const bounce = Math.abs(spriteStep);
                this.avatarSprite.position.y = 1.42 + bounce * 0.1;
                this.avatarSprite.material.rotation = spriteStep * 0.045;
                this.avatarSprite.scale.set(
                    this.spriteBaseWidth * this.spriteFacing * (1 + bounce * 0.025),
                    this.spriteBaseHeight * (1 - bounce * 0.018),
                    1
                );
            }

            // 발자국 소리 주기적 재생
            this.footstepTimer += delta;
            if (this.footstepTimer > 0.28 && this.isLocalPlayer) {
                window.soundManager.playFootstep();
                this.footstepTimer = 0;
            }
        } else {
            // 정지 상태 (호흡 & 대기 애니메이션)
            const idleBreathe = Math.sin(this.animTime * 0.3) * 0.03;
            if (this.leftLeg) this.leftLeg.rotation.x = 0;
            if (this.rightLeg) this.rightLeg.rotation.x = 0;
            if (this.leftArm) this.leftArm.rotation.x = idleBreathe;
            if (this.rightArm) this.rightArm.rotation.x = idleBreathe;

            if (this.bodyMesh) this.bodyMesh.position.y = this.bodyBaseY + idleBreathe * 0.5;
            if (this.headMesh) this.headMesh.position.y = 1.9 + idleBreathe;
            if (this.avatarSprite) {
                this.avatarSprite.position.y = 1.42 + idleBreathe * 0.35;
                this.avatarSprite.material.rotation = Math.sin(this.animTime * 0.18) * 0.008;
                this.avatarSprite.scale.set(
                    this.spriteBaseWidth * this.spriteFacing * (1 + idleBreathe * 0.12),
                    this.spriteBaseHeight * (1 - idleBreathe * 0.08),
                    1
                );
            }
        }

        // 감정표현 애니메이션 진행
        if (this.currentEmote) {
            this.emoteTimer += delta;
            if (this.currentEmote === 'wave') {
                if (this.rightArm) {
                    this.rightArm.rotation.z = Math.PI * 0.8 + Math.sin(this.emoteTimer * 15) * 0.4;
                }
            } else if (this.currentEmote === 'joy' || this.currentEmote === 'dance') {
                this.group.position.y = Math.abs(Math.sin(this.emoteTimer * 8)) * 0.5;
                this.group.rotation.y += delta * 6;
                if (this.avatarSprite) this.avatarSprite.material.rotation = Math.sin(this.emoteTimer * 10) * 0.15;
            }

            if (this.emoteTimer > 2.0) {
                this.currentEmote = null;
                this.group.position.y = 0;
                if (this.rightArm) this.rightArm.rotation.z = 0;
                if (this.avatarSprite) this.avatarSprite.material.rotation = 0;
            }
        }
    }
}

window.Avatar = Avatar;
