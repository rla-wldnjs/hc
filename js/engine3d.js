// js/engine3d.js - Three.js 기반 모동숲 아이소메트릭 룸 & 동적 시간대 엔진
class Engine3D {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.clock = new THREE.Clock();

        // 조명 & 환경
        this.dirLight = null;
        this.ambientLight = null;
        this.roomLampLight = null;
        this.skyDome = null;
        this.stars = null;
        this.sunMoon = null;

        // 상호작용 오브젝트 목록
        this.interactables = [];
        this.currentHoverObject = null;

        // 시간대 상태 (0: Dawn, 1: Morning, 2: Afternoon, 3: Sunset, 4: Night)
        this.timeOfDay = 'afternoon';
        this.isAutoTime = true;

        // 가구 및 룸 메시 참조
        this.roomGroup = null;
        this.floorMesh = null;
        this.wallLeftMesh = null;
        this.wallRightMesh = null;
        this.bedMesh = null;
        this.rugMesh = null;
        this.userFurnitureGroup = null;
        this.userFurnitureMeshes = new Map();

        this.init();
    }

    init() {
        // 1. Scene
        this.scene = new THREE.Scene();

        // 2. Orthographic Camera (모동숲 특유의 미니어처 쿼터뷰)
        const aspect = window.innerWidth / window.innerHeight;
        const d = 11;
        this.camera = new THREE.OrthographicCamera(-d * aspect, d * aspect, d, -d, 1, 1000);
        this.camera.position.set(20, 22, 20);
        this.camera.lookAt(0, 2, 0);

        // 3. Renderer
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: true
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        // 4. Lighting
        this.setupLighting();

        // 5. Build Room & Furniture
        this.buildRoom();
        this.buildFurniture();
        this.userFurnitureGroup = new THREE.Group();
        this.userFurnitureGroup.name = 'user-furniture';
        this.scene.add(this.userFurnitureGroup);

        // 6. Window View & Celestial Objects (해/달/별)
        this.setupSkyAndWindowView();

        // 7. Event Listeners
        window.addEventListener('resize', () => this.onResize());
        this.setupRaycasting();

        // 8. 초기 시간대 적용 (실제 시간 기반)
        this.updateTimeFromSystem();
    }

    setupLighting() {
        // 부드러운 환경광
        this.ambientLight = new THREE.AmbientLight(0xfff5ea, 0.7);
        this.scene.add(this.ambientLight);

        // 창문에서 들어오는 햇살/달빛
        this.dirLight = new THREE.DirectionalLight(0xfff0dd, 1.2);
        this.dirLight.position.set(-15, 25, -10);
        this.dirLight.castShadow = true;
        this.dirLight.shadow.mapSize.width = 2048;
        this.dirLight.shadow.mapSize.height = 2048;
        this.dirLight.shadow.camera.near = 0.5;
        this.dirLight.shadow.camera.far = 60;
        const shadowD = 14;
        this.dirLight.shadow.camera.left = -shadowD;
        this.dirLight.shadow.camera.right = shadowD;
        this.dirLight.shadow.camera.top = shadowD;
        this.dirLight.shadow.camera.bottom = -shadowD;
        this.dirLight.shadow.bias = -0.0005;
        this.scene.add(this.dirLight);

        // 방 안의 아늑한 무드등 (책상/스탠드 램프)
        this.roomLampLight = new THREE.PointLight(0xffb86c, 0.8, 12);
        this.roomLampLight.position.set(4, 4.5, -4);
        this.roomLampLight.castShadow = true;
        this.scene.add(this.roomLampLight);
    }

    buildRoom() {
        this.roomGroup = new THREE.Group();
        this.scene.add(this.roomGroup);

        const roomSize = 14;
        const wallHeight = 9;

        // 바닥 (Floor)
        const floorGeo = new THREE.BoxGeometry(roomSize, 0.6, roomSize);
        const floorMat = new THREE.MeshStandardMaterial({
            color: 0xdeb887, // 따스한 오크 원목
            roughness: 0.6,
            metalness: 0.1
        });
        this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
        this.floorMesh.position.y = -0.3;
        this.floorMesh.receiveShadow = true;
        this.roomGroup.add(this.floorMesh);

        // 벽면 공통 재질
        const wallMat = new THREE.MeshStandardMaterial({
            color: 0xfbf7eb, // 포근한 크림 아이보리
            roughness: 0.8
        });

        // 뒷벽 (Back-Left Wall)
        const backWallGeo = new THREE.BoxGeometry(roomSize, wallHeight, 0.5);
        this.wallLeftMesh = new THREE.Mesh(backWallGeo, wallMat.clone());
        this.wallLeftMesh.position.set(0, wallHeight / 2, -roomSize / 2 - 0.25);
        this.wallLeftMesh.receiveShadow = true;
        this.roomGroup.add(this.wallLeftMesh);

        // 옆벽 (Back-Right Wall)
        const sideWallGeo = new THREE.BoxGeometry(0.5, wallHeight, roomSize);
        this.wallRightMesh = new THREE.Mesh(sideWallGeo, wallMat.clone());
        this.wallRightMesh.position.set(-roomSize / 2 - 0.25, wallHeight / 2, 0);
        this.wallRightMesh.receiveShadow = true;
        this.roomGroup.add(this.wallRightMesh);

        // 창문 (뒷벽에 위치 - 바깥 풍경과 시간대 뷰 연출)
        this.createWindow();

        // 둥근 러그 (Carpet)
        const rugGeo = new THREE.CylinderGeometry(3.5, 3.5, 0.05, 32);
        const rugMat = new THREE.MeshStandardMaterial({
            color: 0xfaebd7,
            roughness: 0.9
        });
        this.rugMesh = new THREE.Mesh(rugGeo, rugMat);
        this.rugMesh.position.set(0, 0.03, 0.5);
        this.rugMesh.receiveShadow = true;
        this.roomGroup.add(this.rugMesh);
    }

    createWindow() {
        // 창문 틀
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.5 });
        const windowGroup = new THREE.Group();
        windowGroup.position.set(0, 5.2, -7.0);

        // 큰 유리창 배경 (바깥 빛 방출)
        const glassGeo = new THREE.PlaneGeometry(5, 3.5);
        this.windowGlassMat = new THREE.MeshBasicMaterial({
            color: 0x87ceeb,
            side: THREE.DoubleSide
        });
        const glassMesh = new THREE.Mesh(glassGeo, this.windowGlassMat);
        glassMesh.position.z = 0.02;
        windowGroup.add(glassMesh);

        // 창살 격자
        const borderOuter = new THREE.BoxGeometry(5.4, 3.9, 0.3);
        const borderMesh = new THREE.Mesh(borderOuter, frameMat);
        windowGroup.add(borderMesh);

        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.5, 0.35), frameMat);
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(5, 0.2, 0.35), frameMat);
        windowGroup.add(vBar);
        windowGroup.add(hBar);

        // 햇살 커튼 (파스텔 옐로우)
        const curtainMat = new THREE.MeshStandardMaterial({ color: 0xfff0b5, roughness: 0.7 });
        const leftCurtain = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.8, 0.2), curtainMat);
        leftCurtain.position.set(-2.8, 0, 0.2);
        const rightCurtain = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.8, 0.2), curtainMat);
        rightCurtain.position.set(2.8, 0, 0.2);
        windowGroup.add(leftCurtain);
        windowGroup.add(rightCurtain);

        this.roomGroup.add(windowGroup);
    }

    buildFurniture() {
        // 1. 책상 세트 -> [주간 계획표 (Weekly Planner)]
        this.createDeskFurniture();

        // 2. 침대 세트 & 알람시계 -> [알라미 기상 미션 알람 (Alarmy Mission)]
        this.createBedFurniture();

        // 3. 일기장 & 책장 -> [감성 일기 (Daily Journal)]
        this.createDiaryFurniture();

        // 4. 옷장 & 전신거울 -> [룸 & 캐릭터 꾸미기 (Customizer)]
        this.createWardrobeFurniture();

        // 5. 현관문 & 우체통 -> [친구 초대 & 소셜 룸 (Social / Multiplayer)]
        this.createDoorFurniture();

        // 기타 귀여운 소품 (화분, 스탠드 조명, 벽걸이 시계)
        this.createCuteDecorations();
    }

    // 1. 책상 (주간 계획표)
    createDeskFurniture() {
        const deskGroup = new THREE.Group();
        deskGroup.position.set(-4.5, 0, -3.8);

        const woodMat = new THREE.MeshStandardMaterial({ color: 0xd2a679, roughness: 0.6 });

        // 상판
        const top = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 2.4), woodMat);
        top.position.y = 2.4;
        top.castShadow = true;
        top.receiveShadow = true;
        deskGroup.add(top);

        // 다리 4개
        const legGeo = new THREE.CylinderGeometry(0.12, 0.12, 2.4, 16);
        [[-1.8, -0.9], [1.8, -0.9], [-1.8, 0.9], [1.8, 0.9]].forEach(([x, z]) => {
            const leg = new THREE.Mesh(legGeo, woodMat);
            leg.position.set(x, 1.2, z);
            leg.castShadow = true;
            deskGroup.add(leg);
        });

        // 책상 위 계획 노트 & 펜
        const plannerBook = new THREE.Mesh(
            new THREE.BoxGeometry(1.0, 0.1, 1.3),
            new THREE.MeshStandardMaterial({ color: 0x4a90e2, roughness: 0.4 })
        );
        plannerBook.position.set(-0.7, 2.58, 0.2);
        plannerBook.rotation.y = 0.15;
        deskGroup.add(plannerBook);

        // 노트북/태블릿
        const laptopBase = new THREE.Mesh(
            new THREE.BoxGeometry(1.2, 0.08, 0.9),
            new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.3 })
        );
        laptopBase.position.set(0.8, 2.58, 0.1);
        deskGroup.add(laptopBase);

        const laptopScreen = new THREE.Mesh(
            new THREE.BoxGeometry(1.2, 0.9, 0.06),
            new THREE.MeshStandardMaterial({ color: 0x333333 })
        );
        laptopScreen.position.set(0.8, 3.0, -0.35);
        laptopScreen.rotation.x = 0.2;
        deskGroup.add(laptopScreen);

        // 의자
        const chair = new THREE.Mesh(
            new THREE.BoxGeometry(1.4, 0.2, 1.4),
            new THREE.MeshStandardMaterial({ color: 0xf5a623 })
        );
        chair.position.set(0, 1.3, 1.4);
        chair.castShadow = true;
        deskGroup.add(chair);

        this.roomGroup.add(deskGroup);

        // 상호작용 등록
        this.registerInteractable(deskGroup, 'planner', '📅 주간 계획표 열기', {
            x: -4.5, y: 3.2, z: -3.8
        });
    }

    // 2. 침대 & 알람시계 (알라미 기상 미션)
    createBedFurniture() {
        const bedGroup = new THREE.Group();
        bedGroup.position.set(4.5, 0, -3.8);

        // 침대 프레임
        const frameMat = new THREE.MeshStandardMaterial({ color: 0xc19a6b, roughness: 0.6 });
        const frame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.8, 5.0), frameMat);
        frame.position.y = 0.4;
        frame.castShadow = true;
        frame.receiveShadow = true;
        bedGroup.add(frame);

        // 헤드보드
        const headboard = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 0.4), frameMat);
        headboard.position.set(0, 1.6, -2.3);
        headboard.castShadow = true;
        bedGroup.add(headboard);

        // 매트리스 & 포근한 이불 (커스터마이징 가능)
        const mattress = new THREE.Mesh(
            new THREE.BoxGeometry(3.2, 0.7, 4.6),
            new THREE.MeshStandardMaterial({ color: 0xffffff })
        );
        mattress.position.set(0, 0.9, 0.1);
        bedGroup.add(mattress);

        const blanketMat = new THREE.MeshStandardMaterial({
            color: 0x88d49e, // 모동숲 파스텔 민트그린
            roughness: 0.7
        });
        this.blanketMesh = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.6, 3.2), blanketMat);
        this.blanketMesh.position.set(0, 1.1, 0.7);
        this.blanketMesh.castShadow = true;
        bedGroup.add(this.blanketMesh);

        // 베개 2개
        const pillowMat = new THREE.MeshStandardMaterial({ color: 0xfff9e6, roughness: 0.8 });
        [-0.8, 0.8].forEach(px => {
            const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 0.8), pillowMat);
            pillow.position.set(px, 1.35, -1.6);
            bedGroup.add(pillow);
        });

        // 협탁 & 알라미 시계
        const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 1.4), frameMat);
        table.position.set(-2.5, 0.75, -1.8);
        table.castShadow = true;
        bedGroup.add(table);

        // 귀여운 아날로그 알람시계
        const clockBody = new THREE.Mesh(
            new THREE.CylinderGeometry(0.35, 0.35, 0.25, 24),
            new THREE.MeshStandardMaterial({ color: 0xff5252 })
        );
        clockBody.rotation.x = Math.PI / 2;
        clockBody.position.set(-2.5, 1.85, -1.8);
        bedGroup.add(clockBody);

        // 알람 벨 2개
        [-0.25, 0.25].forEach(bx => {
            const bell = new THREE.Mesh(
                new THREE.SphereGeometry(0.12, 12, 12),
                new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8 })
            );
            bell.position.set(-2.5 + bx, 2.2, -1.8);
            bedGroup.add(bell);
        });

        this.roomGroup.add(bedGroup);

        // 상호작용 등록
        this.registerInteractable(bedGroup, 'alarm', '⏰ 알라미 미션 알람 설정', {
            x: 4.0, y: 2.8, z: -3.8
        });
    }

    // 3. 일기장 & 책장 (감성 일기)
    createDiaryFurniture() {
        const diaryGroup = new THREE.Group();
        diaryGroup.position.set(-5.6, 0, 2.5);

        const woodMat = new THREE.MeshStandardMaterial({ color: 0xb07d4b, roughness: 0.7 });

        // 클래식 책장
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.6, 6.5, 3.2), woodMat);
        shelf.position.y = 3.25;
        shelf.castShadow = true;
        shelf.receiveShadow = true;
        diaryGroup.add(shelf);

        // 책장에 꽂힌 알록달록한 책들
        const bookColors = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf39c12, 0x9b59b6];
        for (let row = 0; row < 3; row++) {
            for (let b = 0; b < 5; b++) {
                const book = new THREE.Mesh(
                    new THREE.BoxGeometry(1.0, 1.2, 0.35),
                    new THREE.MeshStandardMaterial({ color: bookColors[(row * 3 + b) % bookColors.length] })
                );
                book.position.set(0.1, 1.8 + row * 1.8, -1.1 + b * 0.55);
                diaryGroup.add(book);
            }
        }

        // 책장 옆 예쁜 다이어리 독서대
        const stand = new THREE.Mesh(
            new THREE.CylinderGeometry(0.6, 0.8, 2.2, 16),
            woodMat
        );
        stand.position.set(1.4, 1.1, 0.2);
        diaryGroup.add(stand);

        // 펼쳐진 감성 다이어리 책
        const diaryMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.9, 0.1, 1.1),
            new THREE.MeshStandardMaterial({ color: 0xffd166 })
        );
        diaryMesh.position.set(1.4, 2.25, 0.2);
        diaryMesh.rotation.y = 0.3;
        diaryGroup.add(diaryMesh);

        this.roomGroup.add(diaryGroup);

        this.registerInteractable(diaryGroup, 'diary', '📖 감성 일기장 열기', {
            x: -4.2, y: 3.0, z: 2.5
        });
    }

    // 4. 옷장 & 전신거울 (꾸미기)
    createWardrobeFurniture() {
        const wardrobeGroup = new THREE.Group();
        wardrobeGroup.position.set(5.5, 0, 2.6);

        const whiteWood = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
        const brass = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.6 });

        // 옷장 본체
        const closet = new THREE.Mesh(new THREE.BoxGeometry(1.8, 6.8, 3.4), whiteWood);
        closet.position.y = 3.4;
        closet.castShadow = true;
        wardrobeGroup.add(closet);

        // 옷장 손잡이
        [-0.4, 0.4].forEach(z => {
            const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5), brass);
            handle.position.set(-1.0, 3.4, z);
            wardrobeGroup.add(handle);
        });

        // 옷장 옆 전신거울
        const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.15, 4.5, 1.8), whiteWood);
        mirrorFrame.position.set(-1.4, 2.5, -2.4);
        wardrobeGroup.add(mirrorFrame);

        const mirrorGlass = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 4.1, 1.5),
            new THREE.MeshStandardMaterial({ color: 0xcde8f6, roughness: 0.1, metalness: 0.8 })
        );
        mirrorGlass.position.set(-1.4, 2.5, -2.4);
        wardrobeGroup.add(mirrorGlass);

        this.roomGroup.add(wardrobeGroup);

        this.registerInteractable(wardrobeGroup, 'customizer', '👗 캐릭터 & 룸 꾸미기', {
            x: 4.2, y: 3.5, z: 2.6
        });
    }

    // 5. 현관문 & 우체통 (친구 초대 & 소셜 룸)
    createDoorFurniture() {
        const doorGroup = new THREE.Group();
        doorGroup.position.set(0, 0, 6.6);

        const doorWood = new THREE.MeshStandardMaterial({ color: 0x935116, roughness: 0.5 });

        // 문짝 프레임 & 문
        const door = new THREE.Mesh(new THREE.BoxGeometry(3.0, 6.2, 0.3), doorWood);
        door.position.y = 3.1;
        doorGroup.add(door);

        // 황금 손잡이
        const knob = new THREE.Mesh(
            new THREE.SphereGeometry(0.15, 16, 16),
            new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.9 })
        );
        knob.position.set(1.0, 2.8, -0.25);
        doorGroup.add(knob);

        // 귀여운 모동숲 스타일 빨간 우체통
        const mailboxGroup = new THREE.Group();
        mailboxGroup.position.set(2.4, 0, -0.6);

        const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.09, 0.09, 2.2),
            new THREE.MeshStandardMaterial({ color: 0x5d4037 })
        );
        post.position.y = 1.1;
        mailboxGroup.add(post);

        const box = new THREE.Mesh(
            new THREE.BoxGeometry(0.9, 0.9, 1.2),
            new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.4 })
        );
        box.position.y = 2.4;
        box.castShadow = true;
        mailboxGroup.add(box);

        doorGroup.add(mailboxGroup);
        this.roomGroup.add(doorGroup);

        this.registerInteractable(doorGroup, 'social', '👥 친구와 함께하기 & 일정 공유', {
            x: 0, y: 3.2, z: 5.6
        });
    }

    // 기타 귀여운 장식품
    createCuteDecorations() {
        // 몬스테라 화분
        const plantGroup = new THREE.Group();
        plantGroup.position.set(-5.6, 0, -5.6);

        const pot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.7, 0.5, 1.2, 16),
            new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
        );
        pot.position.y = 0.6;
        pot.castShadow = true;
        plantGroup.add(pot);

        const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.5 });
        for (let i = 0; i < 5; i++) {
            const angle = (i / 5) * Math.PI * 2;
            const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, 0.05), leafMat);
            leaf.position.set(Math.cos(angle) * 0.4, 1.4, Math.sin(angle) * 0.4);
            leaf.rotation.set(0.3, angle, 0.4);
            leaf.castShadow = true;
            plantGroup.add(leaf);
        }
        this.roomGroup.add(plantGroup);
    }

    // 해/달/별 및 창밖 풍경
    setupSkyAndWindowView() {
        // 창밖 뒤편 하늘 백드롭
        const skyGeo = new THREE.PlaneGeometry(30, 20);
        this.skyMat = new THREE.MeshBasicMaterial({ color: 0x87ceeb });
        this.skyPlane = new THREE.Mesh(skyGeo, this.skyMat);
        this.skyPlane.position.set(0, 6, -15);
        this.scene.add(this.skyPlane);

        // 태양 / 달 오브젝트
        const sunMoonGeo = new THREE.SphereGeometry(1.6, 24, 24);
        this.sunMoonMat = new THREE.MeshBasicMaterial({ color: 0xfff7a8 });
        this.sunMoon = new THREE.Mesh(sunMoonGeo, this.sunMoonMat);
        this.sunMoon.position.set(-4, 9, -14);
        this.scene.add(this.sunMoon);

        // 반짝이는 별자리 파티클
        const starCount = 80;
        const starGeo = new THREE.BufferGeometry();
        const starPositions = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount; i++) {
            starPositions[i * 3] = (Math.random() - 0.5) * 26;
            starPositions[i * 3 + 1] = 3 + Math.random() * 12;
            starPositions[i * 3 + 2] = -14.2 + (Math.random() - 0.5) * 2;
        }
        starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
        this.starMat = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.35,
            transparent: true,
            opacity: 0.0
        });
        this.stars = new THREE.Points(starGeo, this.starMat);
        this.scene.add(this.stars);
    }

    // 상호작용 등록 함수
    registerInteractable(mesh, type, label, promptPos) {
        mesh.userData = {
            isInteractable: true,
            type: type,
            label: label,
            promptPos: promptPos
        };
        this.interactables.push(mesh);
    }

    // 동적 시간대 전환 (Day/Night Cycle)
    setTimeOfDay(mode) {
        this.timeOfDay = mode;
        const presets = {
            dawn: {
                sky: 0xd8bfd8, // 연보라 새벽하늘
                dirLight: 0xffd1b3,
                dirIntensity: 0.8,
                dirPos: [-12, 10, -12],
                ambient: 0x9370db,
                ambIntensity: 0.5,
                lampIntensity: 0.6,
                starOpacity: 0.2,
                sunColor: 0xffb07c,
                sunPos: [-7, 5, -14]
            },
            morning: {
                sky: 0xa0e0ff, // 상쾌한 연하늘
                dirLight: 0xfff4d6,
                dirIntensity: 1.3,
                dirPos: [-16, 26, -10],
                ambient: 0xfff8ee,
                ambIntensity: 0.8,
                lampIntensity: 0.2,
                starOpacity: 0.0,
                sunColor: 0xffeb3b,
                sunPos: [-3, 10, -14]
            },
            afternoon: {
                sky: 0x70c5ff, // 쨍하고 맑은 낮
                dirLight: 0xffffff,
                dirIntensity: 1.4,
                dirPos: [-10, 30, -5],
                ambient: 0xffffff,
                ambIntensity: 0.85,
                lampIntensity: 0.1,
                starOpacity: 0.0,
                sunColor: 0xffffff,
                sunPos: [2, 12, -14]
            },
            sunset: {
                sky: 0xf3722c, // 붉은 노을/석양
                dirLight: 0xff7043,
                dirIntensity: 1.1,
                dirPos: [15, 8, -10],
                ambient: 0xffab91,
                ambIntensity: 0.6,
                lampIntensity: 0.9,
                starOpacity: 0.3,
                sunColor: 0xf4511e,
                sunPos: [8, 4, -14]
            },
            night: {
                sky: 0x0d1b2a, // 깊은 밤하늘
                dirLight: 0x5c6bc0,
                dirIntensity: 0.4,
                dirPos: [0, 20, -10],
                ambient: 0x1b263b,
                ambIntensity: 0.45,
                lampIntensity: 1.4, // 밤에는 실내 무드등 강조
                starOpacity: 0.95,
                sunColor: 0xfff9c4, // 은은한 노란 달
                sunPos: [0, 11, -14]
            }
        };

        const config = presets[mode] || presets.afternoon;

        // 부드러운 전환
        this.skyMat.color.setHex(config.sky);
        this.windowGlassMat.color.setHex(config.sky);
        this.dirLight.color.setHex(config.dirLight);
        this.dirLight.intensity = config.dirIntensity;
        this.dirLight.position.set(...config.dirPos);
        this.ambientLight.color.setHex(config.ambient);
        this.ambientLight.intensity = config.ambIntensity;
        this.roomLampLight.intensity = config.lampIntensity;
        this.starMat.opacity = config.starOpacity;
        this.sunMoonMat.color.setHex(config.sunColor);
        this.sunMoon.position.set(...config.sunPos);

        // 이벤트 전달
        window.dispatchEvent(new CustomEvent('timeOfDayChanged', { detail: { mode } }));
    }

    // 시스템 시각 기반 자동 시간대 판별
    updateTimeFromSystem() {
        const hour = new Date().getHours();
        let mode = 'afternoon';
        if (hour >= 4 && hour < 7) mode = 'dawn';
        else if (hour >= 7 && hour < 12) mode = 'morning';
        else if (hour >= 12 && hour < 17) mode = 'afternoon';
        else if (hour >= 17 && hour < 20) mode = 'sunset';
        else mode = 'night';

        this.setTimeOfDay(mode);
    }

    // 방 인테리어 커스터마이징 적용 함수
    updateRoomDecor({ wallColor, floorColor, blanketColor }) {
        if (wallColor && this.wallLeftMesh && this.wallRightMesh) {
            this.wallLeftMesh.material.color.set(wallColor);
            this.wallRightMesh.material.color.set(wallColor);
        }
        if (floorColor && this.floorMesh) {
            this.floorMesh.material.color.set(floorColor);
        }
        if (blanketColor && this.blanketMesh) {
            this.blanketMesh.material.color.set(blanketColor);
        }
    }

    createUserFurniture(item) {
        const group = new THREE.Group();
        const wood = new THREE.MeshStandardMaterial({ color: 0xb98252, roughness: 0.68 });
        const cream = new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.82 });
        const mint = new THREE.MeshStandardMaterial({ color: 0x79c99e, roughness: 0.75 });
        const pink = new THREE.MeshStandardMaterial({ color: 0xf7a8b8, roughness: 0.78 });
        const dark = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.7 });

        const addMesh = (geometry, material, position) => {
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(...position);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            group.add(mesh);
            return mesh;
        };

        if (item.type === 'sofa') {
            addMesh(new THREE.BoxGeometry(2.5, 0.55, 1.05), mint, [0, 0.48, 0]);
            addMesh(new THREE.BoxGeometry(2.5, 1.05, 0.32), mint, [0, 1.05, -0.42]);
            addMesh(new THREE.BoxGeometry(0.28, 0.72, 1.08), cream, [-1.2, 0.68, 0]);
            addMesh(new THREE.BoxGeometry(0.28, 0.72, 1.08), cream, [1.2, 0.68, 0]);
        } else if (item.type === 'table') {
            addMesh(new THREE.CylinderGeometry(0.92, 0.92, 0.16, 28), wood, [0, 1.05, 0]);
            addMesh(new THREE.CylinderGeometry(0.16, 0.24, 1.02, 16), wood, [0, 0.52, 0]);
        } else if (item.type === 'chair') {
            addMesh(new THREE.BoxGeometry(0.95, 0.18, 0.95), pink, [0, 0.72, 0]);
            addMesh(new THREE.BoxGeometry(0.95, 1.15, 0.18), pink, [0, 1.28, -0.39]);
            [[-0.34, 0.34], [0.34, 0.34], [-0.34, -0.34], [0.34, -0.34]].forEach(([x, z]) => {
                addMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 10), dark, [x, 0.34, z]);
            });
        } else if (item.type === 'plant') {
            addMesh(new THREE.CylinderGeometry(0.46, 0.34, 0.7, 18), cream, [0, 0.35, 0]);
            for (let i = 0; i < 7; i++) {
                const leaf = addMesh(new THREE.SphereGeometry(0.28, 12, 10), mint, [0, 1.0 + (i % 3) * 0.25, 0]);
                const angle = (i / 7) * Math.PI * 2;
                leaf.position.x = Math.cos(angle) * 0.42;
                leaf.position.z = Math.sin(angle) * 0.42;
                leaf.scale.set(0.65, 1.45, 0.65);
                leaf.rotation.z = Math.cos(angle) * 0.45;
            }
        } else if (item.type === 'lamp') {
            addMesh(new THREE.CylinderGeometry(0.42, 0.5, 0.15, 20), dark, [0, 0.08, 0]);
            addMesh(new THREE.CylinderGeometry(0.06, 0.06, 2.25, 12), dark, [0, 1.18, 0]);
            addMesh(new THREE.ConeGeometry(0.58, 0.85, 20, 1, true), cream, [0, 2.25, 0]);
            const light = new THREE.PointLight(0xffd18a, 0.55, 5);
            light.position.set(0, 2.1, 0);
            group.add(light);
        } else if (item.type === 'shelf') {
            addMesh(new THREE.BoxGeometry(1.65, 2.8, 0.55), wood, [0, 1.4, 0]);
            [0.55, 1.35, 2.15].forEach((y, row) => {
                addMesh(new THREE.BoxGeometry(1.45, 0.09, 0.68), dark, [0, y, 0.06]);
                for (let book = 0; book < 4; book++) {
                    const material = (row + book) % 2 ? pink : mint;
                    addMesh(new THREE.BoxGeometry(0.22, 0.48, 0.38), material, [-0.48 + book * 0.32, y + 0.28, 0.02]);
                }
            });
        }

        group.position.set(item.x, 0, item.z);
        group.rotation.y = item.rotation || 0;
        group.userData = { furnitureId: item.id, furnitureType: item.type };
        return group;
    }

    addUserFurniture(item) {
        if (!this.userFurnitureGroup || this.userFurnitureMeshes.has(item.id)) return;
        const mesh = this.createUserFurniture(item);
        this.userFurnitureGroup.add(mesh);
        this.userFurnitureMeshes.set(item.id, mesh);
    }

    syncUserFurniture(items = []) {
        if (!this.userFurnitureGroup) return;
        while (this.userFurnitureGroup.children.length) {
            this.userFurnitureGroup.remove(this.userFurnitureGroup.children[0]);
        }
        this.userFurnitureMeshes.clear();
        items.forEach(item => this.addUserFurniture(item));
    }

    rotateUserFurniture(id, rotation) {
        const mesh = this.userFurnitureMeshes.get(id);
        if (mesh) mesh.rotation.y = rotation;
    }

    removeUserFurniture(id) {
        const mesh = this.userFurnitureMeshes.get(id);
        if (!mesh) return;
        this.userFurnitureGroup.remove(mesh);
        this.userFurnitureMeshes.delete(id);
    }

    // Raycasting 설정 (클릭 & 호버 감지)
    setupRaycasting() {
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();

        this.canvas.addEventListener('pointermove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        });

        this.canvas.addEventListener('click', (e) => {
            if (window.isFurniturePlacementMode) return;
            if (this.currentHoverObject) {
                const data = this.currentHoverObject.userData;
                window.soundManager.playPop();
                window.dispatchEvent(new CustomEvent('openMenu', { detail: { type: data.type } }));
            }
        });
    }

    checkInteractions(avatarPos) {
        // 1. 아바타와 가구 사이의 거리 체크 (근접 프롬프트)
        let nearest = null;
        let minDist = 3.5;

        for (const item of this.interactables) {
            const p = item.userData.promptPos;
            const dist = Math.hypot(avatarPos.x - p.x, avatarPos.z - p.z);
            if (dist < minDist) {
                minDist = dist;
                nearest = item;
            }
        }

        // 2. 마우스 레이캐스팅 체크
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.interactables, true);

        let hovered = null;
        if (intersects.length > 0) {
            let cur = intersects[0].object;
            while (cur && !cur.userData.isInteractable && cur.parent) {
                cur = cur.parent;
            }
            if (cur && cur.userData.isInteractable) {
                hovered = cur;
            }
        }

        const target = hovered || nearest;
        if (target !== this.currentHoverObject) {
            this.currentHoverObject = target;
            window.dispatchEvent(new CustomEvent('interactionPrompt', {
                detail: target ? {
                    type: target.userData.type,
                    label: target.userData.label,
                    pos: target.userData.promptPos
                } : null
            }));
        }
    }

    onResize() {
        const aspect = window.innerWidth / window.innerHeight;
        const d = 11;
        this.camera.left = -d * aspect;
        this.camera.right = d * aspect;
        this.camera.top = d;
        this.camera.bottom = -d;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    render() {
        const delta = this.clock.getDelta();

        // 별 반짝임 효과
        if (this.stars && this.starMat.opacity > 0.1) {
            this.stars.rotation.y += 0.0005;
        }

        this.renderer.render(this.scene, this.camera);
    }
}

window.Engine3D = Engine3D;
