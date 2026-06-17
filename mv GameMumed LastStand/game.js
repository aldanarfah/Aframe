// ================= KONFIGURASI GAME =================
const GAME_DURATION = 60; 
let hp = 100;
let score = 0;
let timeLeft = GAME_DURATION;
let isGameRunning = false;
let spawnInterval;
let gameTimer;
let zombieSpeed = 0.042; 
let spawnRate = 2500; 

let audioCtx;
const MAP_LIMIT = 55; 
let obstaclesList = []; // Menyimpan data bounding box (AABB) gedung-gedung
let lastSafePlayerPos = { x: 0, z: 0 };

// Fitur Tembak Otomatis
let isShooting = false;
let lastShotTime = 0;
const FIRE_RATE = 130; 

// DOM Elements
const mainMenu = document.getElementById('main-menu');
const hud = document.getElementById('hud');
const crosshair = document.getElementById('crosshair');
const gameOverScreen = document.getElementById('game-over-screen');
const victoryScreen = document.getElementById('victory-screen');
const playerEl = document.getElementById('player');
const weaponModel = document.getElementById('weapon-model');
const zombieContainer = document.getElementById('zombie-container');
const environmentContainer = document.getElementById('environment');

// ================= AUDIO SINTETIS (Web Audio API) =================
function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}

function playShootSound() {
    initAudio();
    let osc = audioCtx.createOscillator();
    let gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(450, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(10, audioCtx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.08);
    osc.start(); osc.stop(audioCtx.currentTime + 0.08);
}

function playZombieGrowl() {
    if (!isGameRunning || Math.random() > 0.4) return;
    initAudio();
    let osc = audioCtx.createOscillator();
    let gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(50, audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(20, audioCtx.currentTime + 0.6);
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.6);
    osc.start(); osc.stop(audioCtx.currentTime + 0.6);
}

function playZombieHitSound() {
    initAudio();
    let osc = audioCtx.createOscillator();
    let gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.type = 'square';
    osc.frequency.setValueAtTime(200, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(30, audioCtx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
    osc.start(); osc.stop(audioCtx.currentTime + 0.1);
}

function playZombieDeathSound() {
    initAudio();
    let osc = audioCtx.createOscillator();
    let gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(10, audioCtx.currentTime + 0.4);
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
    osc.start(); osc.stop(audioCtx.currentTime + 0.4);
}

// ================= GENERATOR MAP KOTA MATI =================
function buildEnvironment() {
    environmentContainer.innerHTML = ''; 
    obstaclesList = []; 

    const ground = document.querySelector('a-plane');
    if (ground) ground.setAttribute('color', '#1c1c1e');

    // Buat Gedung-gedung Pencakar Langit Terbengkalai
    for (let i = 0; i < 40; i++) {
        let w = 6 + Math.random() * 8; 
        let d = 6 + Math.random() * 8; 
        let h = 15 + Math.random() * 30; 
        
        let x = (Math.random() - 0.5) * 100;
        let z = (Math.random() - 0.5) * 100;
        
        if (Math.abs(x) < 12 && Math.abs(z) < 12) continue; 

        let building = document.createElement('a-box');
        building.setAttribute('width', w);
        building.setAttribute('height', h);
        building.setAttribute('depth', d);
        
        // Warna dinding gedung dinaikkan sedikitt agar kontras dengan kabut
        let colors = ['#242426', '#1c2024', '#282525', '#1b1b1d'];
        building.setAttribute('color', colors[Math.floor(Math.random() * colors.length)]);
        building.setAttribute('position', `${x} ${h/2} ${z}`);

        // Jendela menyala redup
        if (Math.random() > 0.5) {
            let windowGlow = document.createElement('a-plane');
            windowGlow.setAttribute('width', '1');
            windowGlow.setAttribute('height', '1.5');
            windowGlow.setAttribute('material', 'color: #ffaa00; shader: flat; opacity: 0.8');
            windowGlow.setAttribute('position', `0 ${h/4} ${d/2 + 0.01}`);
            building.appendChild(windowGlow);
        }

        // TRAMPILAN DINAMIS: Efek Gedung Terbakar Api (Setiap kelipatan 6 gedung)
        if (i % 6 === 0) {
            let fireVisual = document.createElement('a-box');
            fireVisual.setAttribute('width', '2'); fireVisual.setAttribute('height', '3'); fireVisual.setAttribute('depth', '0.2');
            fireVisual.setAttribute('material', 'color: #ff4500; shader: flat; emissive: #ff4500; emissiveIntensity: 1');
            fireVisual.setAttribute('position', `0 1.5 ${d/2 + 0.1}`);
            building.appendChild(fireVisual);

            let fireLight = document.createElement('a-entity');
            fireLight.setAttribute('light', 'type: point; color: #ff5500; intensity: 2.5; distance: 15');
            fireLight.setAttribute('position', `0 1.5 ${d/2 + 1}`);
            building.appendChild(fireLight);

            // Logika kedipan api biar dinamis bergoyang
            setInterval(() => {
                if (isGameRunning) {
                    fireLight.setAttribute('light', 'intensity', 2.0 + Math.random() * 1.5);
                }
            }, 80);
        }

        // TAMPILAN DINAMIS: Tiang Lampu Jalan Rusak & Kedap-Kedip
        if (i % 4 === 0) {
            let lampPost = document.createElement('a-entity');
            lampPost.setAttribute('position', `${x + w/2 + 1.5} 0 ${z + d/2 + 1.5}`);

            let pole = document.createElement('a-cylinder');
            pole.setAttribute('radius', '0.06'); pole.setAttribute('height', '5'); pole.setAttribute('color', '#333');
            pole.setAttribute('position', '0 2.5 0');
            lampPost.appendChild(pole);

            let lightSource = document.createElement('a-entity');
            lightSource.setAttribute('light', 'type: spot; color: #ffbb66; intensity: 3; distance: 12; angle: 50');
            lightSource.setAttribute('position', '0 4.9 0');
            lightSource.setAttribute('rotation', '-90 0 0');
            lampPost.appendChild(lightSource);

            let bulb = document.createElement('a-sphere');
            bulb.setAttribute('radius', '0.15'); bulb.setAttribute('material', 'color: #ffddaa; shader: flat');
            bulb.setAttribute('position', '0 4.9 0');
            lampPost.appendChild(bulb);

            // Logika Lampu Konslet (Kedap-kedip)
            setInterval(() => {
                if (isGameRunning) {
                    if (Math.random() > 0.93) { 
                        lightSource.setAttribute('light', 'intensity', 0.1);
                        bulb.setAttribute('material', 'color', '#444');
                    } else {
                        lightSource.setAttribute('light', 'intensity', 3.0);
                        bulb.setAttribute('material', 'color', '#ffddaa');
                    }
                }
            }, 200);

            environmentContainer.appendChild(lampPost);
        }

        environmentContainer.appendChild(building);

        obstaclesList.push({
            minX: x - w/2, maxX: x + w/2,
            minZ: z - d/2, maxZ: z + d/2
        });
    }

    // Rongsokan mobil di jalanan
    for(let i=0; i<10; i++) {
        let x = (Math.random() - 0.5) * 60;
        let z = (Math.random() - 0.5) * 60;
        if (Math.abs(x) < 5 && Math.abs(z) < 5) continue;
        
        let car = document.createElement('a-box');
        car.setAttribute('width', '2'); car.setAttribute('height', '1.2'); car.setAttribute('depth', '4');
        car.setAttribute('color', '#3a2222');
        car.setAttribute('position', `${x} 0.6 ${z}`);
        car.setAttribute('rotation', `0 ${Math.random()*360} 0`);
        environmentContainer.appendChild(car);
        
        obstaclesList.push({
            minX: x - 2, maxX: x + 2,
            minZ: z - 3, maxZ: z + 3
        });
    }
}

// ================= SISTEM ZOMBIE HOROR =================
function spawnZombie() {
    if (!isGameRunning) return;

    let zombie = document.createElement('a-entity');
    zombie.classList.add('zombie');

    let angle = Math.random() * Math.PI * 2;
    let radius = 28; 
    let playerPos = playerEl.getAttribute('position');
    let x = Math.sin(angle) * radius + playerPos.x;
    let z = Math.cos(angle) * radius + playerPos.z;

    zombie.setAttribute('geometry', { primitive: 'box', width: 1.0, height: 2.0, depth: 1.0 });
    zombie.setAttribute('material', { transparent: true, opacity: 0 }); 

    const zHeadColor = '#2d4d22'; // Hijau busuk gelap
    const zBodyColor = '#1c5e5e'; // Baju kusam robek
    const zPantsColor = '#29264a'; // Celana gelap

    // 1. Badan (Body)
    let bodyMesh = document.createElement('a-box');
    bodyMesh.setAttribute('width', '0.5'); bodyMesh.setAttribute('height', '0.75'); bodyMesh.setAttribute('depth', '0.25');
    bodyMesh.setAttribute('color', zBodyColor);
    bodyMesh.setAttribute('position', '0 0.8 0');
    zombie.appendChild(bodyMesh);

    // 2. Kepala Balok (Head)
    let head = document.createElement('a-box');
    head.setAttribute('width', '0.5'); head.setAttribute('height', '0.5'); head.setAttribute('depth', '0.5');
    head.setAttribute('color', zHeadColor);
    head.setAttribute('position', '0 0.65 0'); 
    
    // MATA KIRI HOROR (Emissive bercahaya merah di kegelapan)
    let eyeL = document.createElement('a-plane');
    eyeL.setAttribute('width', '0.08'); eyeL.setAttribute('height', '0.05');
    eyeL.setAttribute('material', 'color: #ff0000; shader: flat; emissive: #ff0000; emissiveIntensity: 2');
    eyeL.setAttribute('position', '-0.12 0.08 -0.252');
    head.appendChild(eyeL);

    // MATA KANAN HOROR
    let eyeR = document.createElement('a-plane');
    eyeR.setAttribute('width', '0.08'); eyeR.setAttribute('height', '0.05');
    eyeR.setAttribute('material', 'color: #ff0000; shader: flat; emissive: #ff0000; emissiveIntensity: 2');
    eyeR.setAttribute('position', '0.12 0.08 -0.252');
    head.appendChild(eyeR);

    // MULUT PENUH DARAH
    let mouth = document.createElement('a-plane');
    mouth.setAttribute('width', '0.25'); mouth.setAttribute('height', '0.12');
    mouth.setAttribute('material', 'color: #660000; shader: flat'); 
    mouth.setAttribute('position', '0 -0.12 -0.252');
    head.appendChild(mouth);

    // Detail tambahan darah menetes ke bawah dagu
    let bloodDrip = document.createElement('a-plane');
    bloodDrip.setAttribute('width', '0.06'); bloodDrip.setAttribute('height', '0.1');
    bloodDrip.setAttribute('material', 'color: #8b0000; shader: flat');
    bloodDrip.setAttribute('position', '-0.06 -0.2 -0.253');
    head.appendChild(bloodDrip);

    bodyMesh.appendChild(head);

    // 3. Tangan Terangkat (Dibuat asimetris/posisi patah agar lebih mengerikan)
    let armL = document.createElement('a-box');
    armL.setAttribute('width', '0.18'); armL.setAttribute('height', '0.18'); armL.setAttribute('depth', '0.6');
    armL.setAttribute('color', zHeadColor); 
    armL.setAttribute('position', '-0.35 0.2 -0.2');
    armL.setAttribute('rotation', '15 10 0'); 
    bodyMesh.appendChild(armL);

    let armR = document.createElement('a-box');
    armR.setAttribute('width', '0.18'); armR.setAttribute('height', '0.18'); armR.setAttribute('depth', '0.6');
    armR.setAttribute('color', zHeadColor);
    armR.setAttribute('position', '0.35 0.15 -0.2');
    armR.setAttribute('rotation', '-10 -15 20'); // Efek lengan kanan patah terkulai
    bodyMesh.appendChild(armR);

    // 4. Celana / Kaki
    let legs = document.createElement('a-box');
    legs.setAttribute('width', '0.5'); legs.setAttribute('height', '0.7'); legs.setAttribute('depth', '0.25');
    legs.setAttribute('color', zPantsColor);
    legs.setAttribute('position', '0 0.35 0');
    zombie.appendChild(legs);

    zombie.setAttribute('position', `${x} 0 ${z}`);
    zombie.isDead = false;
    zombie.zombieHP = 30; 
    zombie.bodyRef = bodyMesh; 

    zombieContainer.appendChild(zombie);
    playZombieGrowl();
}

// ================= LOOP UTAMA GAME =================
function updateGameLoop(time) {
    if (!isGameRunning) return;

    if (isShooting && time - lastShotTime > FIRE_RATE) {
        shoot();
        lastShotTime = time;
    }

    let playerPos = playerEl.getAttribute('position');

    // Deteksi tabrakan gedung/dinding kota
    let collisionDetected = false;
    let pRadius = 0.5; 

    if (Math.abs(playerPos.x) > MAP_LIMIT || Math.abs(playerPos.z) > MAP_LIMIT) {
        collisionDetected = true;
    }

    if (!collisionDetected) {
        for (let obs of obstaclesList) {
            if (playerPos.x + pRadius > obs.minX && playerPos.x - pRadius < obs.maxX &&
                playerPos.z + pRadius > obs.minZ && playerPos.z - pRadius < obs.maxZ) {
                collisionDetected = true;
                break;
            }
        }
    }

    if (collisionDetected) {
        playerEl.setAttribute('position', { x: lastSafePlayerPos.x, y: playerPos.y, z: lastSafePlayerPos.z });
    } else {
        lastSafePlayerPos = { x: playerPos.x, z: playerPos.z };
    }

    // Gerakan AI Zombie
    let zombies = document.querySelectorAll('.zombie');
    zombies.forEach((zombie) => {
        if (zombie.isDead) return;

        let zPos = zombie.getAttribute('position');
        let dx = playerPos.x - zPos.x;
        let dz = playerPos.z - zPos.z;
        let dist = Math.sqrt(dx * dx + dz * dz);

        if (dist > 1.2) {
            let vx = (dx / dist) * zombieSpeed;
            let vz = (dz / dist) * zombieSpeed;

            let zombieWillHit = false;
            let zRadius = 0.5;
            let nextX = zPos.x + vx;
            let nextZ = zPos.z + vz;

            for (let obs of obstaclesList) {
                if (nextX + zRadius > obs.minX && nextX - zRadius < obs.maxX &&
                    nextZ + zRadius > obs.minZ && nextZ - zRadius < obs.maxZ) {
                    zombieWillHit = true; break;
                }
            }

            if (!zombieWillHit) {
                zombie.setAttribute('position', { x: nextX, y: zPos.y, z: nextZ });
            } else {
                zombie.setAttribute('position', { x: zPos.x - vz * 0.4, y: zPos.y, z: zPos.z + vx * 0.4 });
            }
            
            let angle = Math.atan2(dx, dz) * (180 / Math.PI);
            zombie.setAttribute('rotation', `0 ${angle} 0`);
        } else {
            takeDamage(0.4); 
        }
    });

    requestAnimationFrame(updateGameLoop);
}

// ================= MEKANIK TEMBAKAN =================
function shoot() {
    playShootSound();
    
    const flash = document.getElementById('muzzle-flash');
    if (flash) {
        flash.setAttribute('intensity', '4');
        setTimeout(() => { flash.setAttribute('intensity', '0'); }, 40);
    }
    
    weaponModel.setAttribute('position', '0.3 -0.32 -0.52');
    setTimeout(() => weaponModel.setAttribute('position', '0.3 -0.35 -0.6'), 60);

    const cameraEl = document.getElementById('main-camera');
    const camera = cameraEl.getObject3D('camera');
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

    const zombies = Array.from(document.querySelectorAll('.zombie'));
    const intersects = raycaster.intersectObjects(zombies.map(z => z.object3D), true);

    if (intersects.length > 0) {
        let hitObj = intersects[0].object;
        
        while (hitObj.parent && (!hitObj.el || !hitObj.el.classList.contains('zombie'))) {
            hitObj = hitObj.parent;
        }

        let zombieEl = hitObj.el;
        if (zombieEl && zombieEl.classList.contains('zombie') && !zombieEl.isDead) {
            
            zombieEl.zombieHP -= 10;
            
            if (zombieEl.zombieHP > 0) {
                playZombieHitSound(); 
                
                // Kedipkan bodi zombie menjadi merah jika terkena peluru
                if (zombieEl.bodyRef) {
                    zombieEl.bodyRef.setAttribute('color', '#ff5555');
                    setTimeout(() => {
                        if(zombieEl && !zombieEl.isDead) zombieEl.bodyRef.setAttribute('color', '#1c5e5e');
                    }, 80);
                }
            } else {
                zombieEl.isDead = true;
                playZombieDeathSound(); 
                zombieContainer.removeChild(zombieEl);
                
                score += 10;
                document.getElementById('score-val').innerText = score;
            }
        }
    }
}

function takeDamage(amount) {
    hp -= amount;
    document.getElementById('hp-val').innerText = Math.ceil(hp);
    if (hp <= 0) endGame(false);
}

// ================= SYSTEM MANAGEMENT =================
function startGame() {
    initAudio();
    hp = 100; score = 0; timeLeft = GAME_DURATION; spawnRate = 2500; 
    document.getElementById('hp-val').innerText = hp;
    document.getElementById('score-val').innerText = score;

    mainMenu.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    victoryScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    crosshair.classList.remove('hidden');

    buildEnvironment();
    isGameRunning = true;
    
    clearInterval(spawnInterval);
    spawnInterval = setInterval(spawnZombie, spawnRate);
    
    clearInterval(gameTimer);
    gameTimer = setInterval(() => {
        timeLeft--;
        let min = Math.floor(timeLeft/60); let sec = timeLeft%60;
        document.getElementById('timer-val').innerText = `${min}:${sec < 10 ? '0' : ''}${sec}`;
        
        if (timeLeft % 15 === 0) {
            if (spawnRate > 1500) { 
                spawnRate -= 400; 
                clearInterval(spawnInterval);
                spawnInterval = setInterval(spawnZombie, spawnRate); 
            }
        }
        if (timeLeft <= 0) endGame(true);
    }, 1000);

    requestAnimationFrame(updateGameLoop);
}

function endGame(win) {
    isGameRunning = false;
    isShooting = false;
    clearInterval(gameTimer); clearInterval(spawnInterval);
    hud.classList.add('hidden'); crosshair.classList.add('hidden');
    document.exitPointerLock();
    
    if (win) {
        document.getElementById('final-score-win').innerText = score;
        victoryScreen.classList.remove('hidden');
    } else {
        document.getElementById('final-score-lose').innerText = score;
        gameOverScreen.classList.remove('hidden');
    }
}

// ================= INPUT LISTENERS =================
window.addEventListener('mousedown', (e) => { 
    if (isGameRunning && e.target.tagName !== 'BUTTON') {
        isShooting = true; 
    }
});
window.addEventListener('mouseup', () => { isShooting = false; });
document.getElementById('start-btn').addEventListener('click', startGame);
document.querySelectorAll('.restart-btn').forEach(b => b.addEventListener('click', startGame));