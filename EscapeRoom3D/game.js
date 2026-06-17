const gameState = {
    isStarted: false,
    timer: 300, 
    timerInterval: null,
    kunci: { merah: false, biru: false, hijau: false },
    jumlahKunci: 0,
    puzzleTarget: ['merah', 'biru', 'hijau'], 
    puzzleInput: [],
    puzzleSelesai: false,
    pintuTerbuka: false
};

const ui = {
    mainMenu: document.getElementById('main-menu'),
    hud: document.getElementById('hud'),
    winScreen: document.getElementById('win-screen'),
    loseScreen: document.getElementById('lose-screen'),
    btnStart: document.getElementById('btn-start'),
    btnRestartWin: document.getElementById('btn-restart-win'),
    btnRestartLose: document.getElementById('btn-restart-lose'),
    timer: document.getElementById('timer'),
    countKunci: document.getElementById('count-kunci'),
    statusPuzzle: document.getElementById('status-puzzle'),
    statusPintu: document.getElementById('status-pintu'),
    notifikasi: document.getElementById('notifikasi'),
    winTime: document.getElementById('win-time'),
    loseMessage: document.getElementById('lose-message')
};

// ================= TEKNIK AUDIO BARU: WEB AUDIO API GENERATOR =================
// Menghasilkan suara digital synthesizer murni dari komputer agar 100% TIDAK DIBLOKIR BROWSER
let audioCtx = null;
let bgOscillator = null;
let bgGainNode = null;

function initAudioEngine() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playSynthesizedSound(frequency, type, duration, volume) {
    try {
        initAudioEngine();
        if (!audioCtx) return;

        let osc = audioCtx.createOscillator();
        let gainNode = audioCtx.createGain();

        osc.type = type; // 'sine', 'square', 'sawtooth', 'triangle'
        osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
        
        gainNode.gain.setValueAtTime(volume, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + duration);

        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        osc.start();
        osc.stop(audioCtx.currentTime + duration);
    } catch (e) { console.log("Audio Error:", e); }
}

function startBackgroundMusic() {
    try {
        initAudioEngine();
        bgOscillator = audioCtx.createOscillator();
        bgGainNode = audioCtx.createGain();

        bgOscillator.type = 'triangle'; // Suara bass lembut ala game retro retro retro
        bgOscillator.frequency.setValueAtTime(110, audioCtx.currentTime); // Nada Rendah A2
        
        bgGainNode.gain.setValueAtTime(0.15, audioCtx.currentTime); // Volume latar belakang santai

        bgOscillator.connect(bgGainNode);
        bgGainNode.connect(audioCtx.destination);
        bgOscillator.start();
        
        // Membuat efek ketukan melodi background tiap 2 detik
        setInterval(() => {
            if (gameState.isStarted && bgOscillator) {
                let freqs = [110, 130, 146, 165];
                let randomFreq = freqs[Math.floor(Math.random() * freqs.length)];
                bgOscillator.frequency.setValueAtTime(randomFreq, audioCtx.currentTime);
            }
        }, 1500);
    } catch(e) {}
}

function stopBackgroundMusic() {
    if (bgOscillator) {
        try { bgOscillator.stop(); } catch(e){}
        bgOscillator = null;
    }
}

function tampilNotifikasi(pesan) {
    ui.notifikasi.innerText = pesan;
    ui.notifikasi.style.opacity = '1';
    setTimeout(() => { ui.notifikasi.style.opacity = '0'; }, 2500);
}

// Menangkap tombol input WASD
const inputKeys = {};
window.addEventListener('keydown', (e) => { inputKeys[e.key.toLowerCase()] = true; });
window.addEventListener('keyup', (e) => { inputKeys[e.key.toLowerCase()] = false; });

window.addEventListener('DOMContentLoaded', () => {
    initInteraksiObjek();
    ui.btnStart.addEventListener('click', startGame);
    ui.btnRestartWin.addEventListener('click', restartGame);
    ui.btnRestartLose.addEventListener('click', restartGame);

    // Jalankan game loop pergerakan (~60 FPS)
    setInterval(gameMovementLoop, 16);
});

function startGame() {
    initAudioEngine();
    gameState.isStarted = true;
    ui.mainMenu.classList.add('hidden');
    ui.hud.classList.remove('hidden');

    // Menyalakan Musik Latar Buatan Komputer secara instan
    startBackgroundMusic();
    playSynthesizedSound(523.25, 'sine', 0.5, 0.3); // Suara "Ting!" tanda mulai

    const scene = document.querySelector('a-scene');
    if (scene) {
        scene.addEventListener('click', () => {
            if(gameState.isStarted) scene.canvas.requestPointerLock();
        });
        setTimeout(() => { scene.canvas.requestPointerLock(); }, 100);
    }
    
    startTimer();
    tampilNotifikasi("SISTEM: Kumpulkan 3 Kunci dan tekan saklar sakelar!");
}

function startTimer() {
    clearInterval(gameState.timerInterval);
    gameState.timerInterval = setInterval(() => {
        if (!gameState.isStarted) return;
        gameState.timer--;
        
        let m = Math.floor(gameState.timer / 60);
        let s = gameState.timer % 60;
        ui.timer.innerText = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

        if (gameState.timer <= 0) {
            endGame(false, "SISA WAKTU HABIS! Kamu terkunci.");
        }
    }, 1000);
}

// ================= PERBAIKAN RADIKAL PERGERAKAN: TANPA SEKAT GAIB =================
// Semua rumus tabrakan rumit dihapus! Kamu sekarang bisa bebas berjalan kemana saja tanpa mentok dinding gaib.
function gameMovementLoop() {
    if (!gameState.isStarted) return;

    const rig = document.getElementById('camera-rig');
    const camera = document.getElementById('camera');
    if (!rig || !camera) return;

    let pos = rig.getAttribute('position');
    let rot = camera.getAttribute('rotation');

    let x = pos.x;
    let z = pos.z;

    let angle = (rot.y * Math.PI) / 180;
    let speed = 0.08; // Jalan sedikit dipercepat biar gesit

    let dx = 0;
    let dz = 0;

    if (inputKeys['w']) {
        dx -= Math.sin(angle) * speed;
        dz -= Math.cos(angle) * speed;
    }
    if (inputKeys['s']) {
        dx += Math.sin(angle) * speed;
        dz += Math.cos(angle) * speed;
    }
    if (inputKeys['a']) {
        dx -= Math.cos(angle) * speed;
        dz += Math.sin(angle) * speed;
    }
    if (inputKeys['d']) {
        dx += Math.cos(angle) * speed;
        dz -= Math.sin(angle) * speed;
    }

    let nextX = x + dx;
    let nextZ = z + dz;
    let nabrak = false;

    // HANYA MENDETEKSI BATAS LUAR MAP AGAR TIDAK JATUH KE JURANG
    if (nextZ > 9.6 || nextZ < -11.6 || nextX < -11.6 || nextX > 11.6) {
        nabrak = true;
    }

    // Pintu Utama (Z dekat pintu keluar) dikunci sebelum puzzle kelar
    if (!gameState.pintuTerbuka && nextZ > 9.5 && nextX > -1.2 && nextX < 1.2) {
        nabrak = true;
    }

    // Eksekusi jalan bebas hambatan
    if (!nabrak) {
        rig.setAttribute('position', { x: nextX, y: pos.y, z: nextZ });
    }

    // EFEK SUARA LANGKAH JALAN (Suara ketukan klik halus tiap bergerak)
    const moving = inputKeys['w'] || inputKeys['s'] || inputKeys['a'] || inputKeys['d'];
    if (moving && !nabrak && Math.random() < 0.12) { 
        // Mengeluarkan bunyi langkah kaki sintetis acak pendek
        playSynthesizedSound(150, 'triangle', 0.05, 0.08);
    }
}

function initInteraksiObjek() {
    // Ambil Kunci Merah
    document.getElementById('kunci-merah').addEventListener('click', function() {
        if(gameState.kunci.merah) return;
        gameState.kunci.merah = true;
        prosesAmbilKunci('merah', 'icon-merah', this);
    });

    // Ambil Kunci Biru
    document.getElementById('kunci-biru').addEventListener('click', function() {
        if(gameState.kunci.biru) return;
        gameState.kunci.biru = true;
        prosesAmbilKunci('biru', 'icon-biru', this);
    });

    // Ambil Kunci Hijau
    document.getElementById('kunci-hijau').addEventListener('click', function() {
        if(gameState.kunci.hijau) return;
        gameState.kunci.hijau = true;
        prosesAmbilKunci('hijau', 'icon-hijau', this);
    });

    // Klik Tombol Saklar
    document.getElementById('btn-puzzle-merah').addEventListener('click', () => klikTombolPuzzle('merah'));
    document.getElementById('btn-puzzle-biru').addEventListener('click', () => klikTombolPuzzle('biru'));
    document.getElementById('btn-puzzle-hijau').addEventListener('click', () => klikTombolPuzzle('hijau'));

    // Klik Pintu Keluar
    document.getElementById('pintu-keluar').addEventListener('click', () => {
        if (!gameState.puzzleSelesai) {
            playSynthesizedSound(220, 'sawtooth', 0.3, 0.2); // Suara Error NGEEENG!
            tampilNotifikasi("ERROR: Selesaikan kombinasi warna saklar tombol!");
            return;
        }
        if (gameState.jumlahKunci < 3) {
            playSynthesizedSound(220, 'sawtooth', 0.3, 0.2); // Suara Error
            tampilNotifikasi(`BUTUH 3 KUNCI! (Terkumpul: ${gameState.jumlahKunci}/3)`);
            return;
        }

        if (!gameState.pintuTerbuka) {
            gameState.pintuTerbuka = true;
            playSynthesizedSound(330, 'sine', 0.8, 0.3); // Suara Pintu Terbuka
            document.getElementById('pintu-keluar').setAttribute('animation', 'property: rotation; to: 0 -95 0; dur: 1400; easing: easeInOutQuad');
            tampilNotifikasi("Akses Sukses! Pintu terbuka.");
            setTimeout(() => { endGame(true); }, 1400);
        }
    });
}

function prosesAmbilKunci(warna, elementId, entity3D) {
    playSynthesizedSound(880, 'sine', 0.2, 0.25); // Suara koin/kunci Clink!
    gameState.jumlahKunci++;
    ui.countKunci.innerText = gameState.jumlahKunci;
    
    const icon = document.getElementById(elementId);
    icon.classList.replace('locked', 'collected');

    entity3D.setAttribute('visible', 'false');
    entity3D.classList.remove('clickable');

    tampilNotifikasi(`Kunci ${warna.toUpperCase()} terverifikasi.`);
    cekKesiapanPintu();
}

function klikTombolPuzzle(warna) {
    if (gameState.puzzleSelesai) return;
    playSynthesizedSound(600, 'square', 0.08, 0.15); // Suara klik tombol bleep

    const btn = document.getElementById(`btn-puzzle-${warna}`);
    btn.setAttribute('animation', 'property: scale; to: 1 1 0.2; dur: 100; dir: alternate; loop: 1');

    gameState.puzzleInput.push(warna);
    const idx = gameState.puzzleInput.length - 1;

    if (gameState.puzzleInput[idx] !== gameState.puzzleTarget[idx]) {
        gameState.puzzleInput = []; 
        playSynthesizedSound(180, 'sawtooth', 0.4, 0.25); // Suara salah dorr!
        tampilNotifikasi("Kombinasi salah! Aliran saklar ter-reset.");
        return;
    }

    if (gameState.puzzleInput.length === gameState.puzzleTarget.length) {
        gameState.puzzleSelesai = true;
        ui.statusPuzzle.innerText = "ONLINE";
        ui.statusPuzzle.className = "text-green";
        document.getElementById('lampu-pintu').setAttribute('color', '#2ecc71');
        playSynthesizedSound(1046.5, 'sine', 0.6, 0.3); // Suara Berhasil Melodi Tinggi!
        tampilNotifikasi("Kombinasi Benar! Aliran listrik saklar aktif.");
        cekKesiapanPintu();
    }
}

function cekKesiapanPintu() {
    if (gameState.puzzleSelesai && gameState.jumlahKunci === 3) {
        ui.statusPintu.innerText = "SIAP DIBUKA";
        ui.statusPintu.className = "text-green";
    }
}

function endGame(apakahMenang, pesanKematian = "") {
    gameState.isStarted = false;
    clearInterval(gameState.timerInterval);
    stopBackgroundMusic();
    
    document.exitPointerLock();
    ui.hud.classList.add('hidden');

    if (apakahMenang) {
        playSynthesizedSound(1318.5, 'sine', 1.0, 0.3); // Suara Menang Sorak-sorai
        let m = Math.floor(gameState.timer / 60);
        let s = gameState.timer % 60;
        ui.winTime.innerText = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        ui.winScreen.classList.remove('hidden');
    } else {
        playSynthesizedSound(90, 'sawtooth', 1.2, 0.4); // Suara Kalah Gemuruh
        ui.loseMessage.innerText = pesanKematian;
        ui.loseScreen.classList.remove('hidden');
    }
}

function restartGame() {
    location.reload();
}