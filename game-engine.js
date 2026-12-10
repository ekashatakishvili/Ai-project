// ============================================================================
// რობოტუნიების ციფრული ქალაქი — 3D Roblox-Style Build & Defend Engine (Three.js)
// ============================================================================

// Web Audio Synthesizer (ხმოვანი ეფექტები გარე ფაილების გარეშე)
const SoundFX = {
  enabled: true,
  ctx: null,
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
  },
  play(type) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    const now = this.ctx.currentTime;

    if (type === "correct") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      osc.frequency.setValueAtTime(783.99, now + 0.16);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (type === "build") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.25);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === "alarm") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.setValueAtTime(140, now + 0.15);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.45);
    } else if (type === "destroy") {
      osc.type = "square";
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.35);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.start(now);
      osc.stop(now + 0.38);
    } else if (type === "crystal") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1174.66, now + 0.07);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.22);
    }
  }
};

// თამაშის მდგომარეობა (State)
const GameState = {
  playerName: "",
  playerGrade: "7-9",
  score: 0,
  crystals: 20,
  correctCount: 0,
  totalAnswered: 0,
  answeredIds: [],
  builtIndices: [], // აშენებული სტრუქტურების ინდექსები (0..23)
  upgrades: {
    speed: 1,
    shield: 0,
    drones: 0
  },
  isPaused: true
};

// Three.js ძირითადი ცვლადები
let scene, camera, renderer, clock;
let playerGroup, leftArm, rightArm, leftLeg, rightLeg;
let playerPos = new THREE.Vector3(0, 1.5, 4);
let playerVelY = 0;
let isGrounded = true;
let camYaw = 0;
let isRightDragging = false;
let lastMouseX = 0;

const keys = {};
const islands = [];
const buildSlots = [];
const terminals = [];
const collectibles = [];
const evilBots = [];
const friendlyDrones = [];
const particles = [];

let activeTerminal = null;
let currentQuestion = null;

// კუნძულების კონფიგურაცია (4 დიდი ლოკაცია)
const ISLAND_CONFIGS = [
  { id: 1, name: "კიბერ-ჰიგიენის ბაზა", x: 0, z: 0, size: 26, color: 0x10b981, bridgeDir: "east" },
  { id: 2, name: "პრომპტების ველი", x: 38, z: 0, size: 26, color: 0x0ea5e9, bridgeDir: "north" },
  { id: 3, name: "Deepfake ლაბირინთი", x: 38, z: -38, size: 26, color: 0x8b5cf6, bridgeDir: "west" },
  { id: 4, name: "AI მთავარი ციტადელი", x: 0, z: -38, size: 28, color: 0xf59e0b, bridgeDir: null }
];

// ============================================================================
// ინიციალიზაცია
// ============================================================================
function initThree() {
  const container = document.getElementById("game-container");
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b132b);
  scene.fog = new THREE.FogExp2(0x0b132b, 0.0085);

  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 350);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  clock = new THREE.Clock();

  // განათება
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
  dirLight.position.set(30, 55, 25);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 160;
  const d = 65;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);

  buildWorld();
  createPlayerAvatar();
  spawnCollectibles();

  window.addEventListener("resize", onWindowResize);
  setupControls();
  animate();
}

// ============================================================================
// 3D სამყაროსა და ასაშენებელი ქალაქის გენერაცია
// ============================================================================
function buildWorld() {
  // ვარსკვლავები ცაში
  const starGeo = new THREE.BufferGeometry();
  const starVerts = [];
  for (let i = 0; i < 900; i++) {
    starVerts.push((Math.random() - 0.5) * 300, Math.random() * 120 + 15, (Math.random() - 0.5) * 300);
  }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starVerts, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.65 });
  scene.add(new THREE.Points(starGeo, starMat));

  let slotIndex = 0;

  ISLAND_CONFIGS.forEach((cfg) => {
    // მთავარი კუნძული (Roblox Blocky Style)
    const baseGeo = new THREE.BoxGeometry(cfg.size, 3, cfg.size);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.set(cfg.x, -1.5, cfg.z);
    baseMesh.receiveShadow = true;
    scene.add(baseMesh);

    // ზედა ფერადი საფარი
    const topGeo = new THREE.BoxGeometry(cfg.size - 0.6, 0.4, cfg.size - 0.6);
    const topMat = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.65 });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.position.set(cfg.x, 0.1, cfg.z);
    topMesh.receiveShadow = true;
    scene.add(topMesh);

    islands.push({ ...cfg, mesh: baseMesh });

    // 2 კითხვის ტერმინალი თითო კუნძულზე
    const termOffsets = [
      { dx: -5, dz: -4 },
      { dx: 5, dz: 4 }
    ];
    termOffsets.forEach((off, idx) => {
      createTerminal(cfg.x + off.dx, cfg.z + off.dz, cfg.id, `${cfg.name} • ტერმინალი #${idx + 1}`);
    });

    // 6 ასაშენებელი სტრუქტურა თითო კუნძულზე (სულ 24 სტრუქტურა)
    const structures = [
      { type: "wall", dx: -9, dz: 9, w: 6, h: 3.2, d: 1.2, label: "დამცავი კედელი" },
      { type: "wall", dx: 9, dz: -9, w: 6, h: 3.2, d: 1.2, label: "კიბერ-ბარიერი" },
      { type: "tower", dx: -9, dz: -9, w: 2.8, h: 6.5, d: 2.8, label: "ლაზერული კოშკი" },
      { type: "tower", dx: 9, dz: 9, w: 2.8, h: 6.5, d: 2.8, label: "AI რადარი" },
      { type: "core", dx: 0, dz: 0, w: 4.2, h: 5.5, d: 4.2, label: "ცოდნის ბირთვი" },
      { type: "bridge", dx: 0, dz: 0, w: 4, h: 0.6, d: 12, label: "ენერგო-ხიდი", bridgeDir: cfg.bridgeDir }
    ];

    structures.forEach((st) => {
      let wx = cfg.x + st.dx;
      let wz = cfg.z + st.dz;
      let w = st.w, d = st.d;

      if (st.type === "bridge") {
        if (st.bridgeDir === "east") { wx = cfg.x + 19; wz = cfg.z; w = 12; d = 4.2; }
        else if (st.bridgeDir === "north") { wx = cfg.x; wz = cfg.z - 19; w = 4.2; d = 12; }
        else if (st.bridgeDir === "west") { wx = cfg.x - 19; wz = cfg.z; w = 12; d = 4.2; }
        else {
          // ფინალური მე-4 კუნძულის გიგანტური გვირგვინი
          wx = cfg.x; wz = cfg.z; w = 6; st.h = 9; d = 6; st.label = "AI მთავარი ციტადელი";
        }
      }

      // მოჩვენებითი ჩარჩო (Blueprint) სანამ აშენდება
      const ghostGeo = new THREE.BoxGeometry(w, st.h, d);
      const ghostMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.35
      });
      const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat);
      ghostMesh.position.set(wx, st.h / 2 + 0.3, wz);
      scene.add(ghostMesh);

      // რეალური 3D ნაგებობა
      const solidMat = new THREE.MeshStandardMaterial({
        color: st.type === "bridge" ? 0x38bdf8 : (st.type === "core" ? 0xfacc15 : 0xe2e8f0),
        metalness: 0.35,
        roughness: 0.3,
        emissive: st.type === "bridge" ? 0x0284c7 : 0x000000,
        emissiveIntensity: st.type === "bridge" ? 0.35 : 0
      });
      const solidMesh = new THREE.Mesh(ghostGeo, solidMat);
      solidMesh.position.set(wx, st.h / 2 + 0.3, wz);
      solidMesh.castShadow = true;
      solidMesh.receiveShadow = true;
      solidMesh.visible = false;
      scene.add(solidMesh);

      buildSlots.push({
        index: slotIndex++,
        islandId: cfg.id,
        type: st.type,
        label: st.label,
        x: wx,
        z: wz,
        w, h: st.h, d,
        ghostMesh,
        solidMesh,
        built: false
      });
    });
  });
}

function createTerminal(x, z, islandId, title) {
  const group = new THREE.Group();
  group.position.set(x, 0.3, z);

  // სადგამი
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 1.8, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5 })
  );
  stand.position.y = 0.9;
  stand.castShadow = true;
  group.add(stand);

  // მანათობელი ეკრანი
  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 1.1, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 })
  );
  screen.position.set(0, 2.2, 0);
  screen.rotation.x = -0.25;
  group.add(screen);

  // მბრუნავი ჰოლოგრამა-კუბი თავზე
  const holo = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.8 })
  );
  holo.position.y = 3.4;
  group.add(holo);

  scene.add(group);
  terminals.push({ group, holo, x, z, islandId, title });
}

// ============================================================================
// Roblox-Style კეთილი რობოტუნია ავატარი
// ============================================================================
function createPlayerAvatar() {
  playerGroup = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.8 });
  const limbMat = new THREE.MeshStandardMaterial({ color: 0x334155 });

  // ტანი
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 0.7), bodyMat);
  torso.position.y = 1.45;
  torso.castShadow = true;
  playerGroup.add(torso);

  // თავი
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.9, 0.95), headMat);
  head.position.y = 2.6;
  head.castShadow = true;
  playerGroup.add(head);

  // ნეონის თვალები (Visor)
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.25, 0.1), visorMat);
  visor.position.set(0, 2.65, 0.46);
  playerGroup.add(visor);

  // ანტენა
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45), limbMat);
  antenna.position.set(0, 3.25, 0);
  playerGroup.add(antenna);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14), visorMat);
  bulb.position.set(0, 3.5, 0);
  playerGroup.add(bulb);

  // ხელები და ფეხები
  leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.1, 0.38), limbMat);
  leftArm.position.set(-0.85, 1.45, 0);
  playerGroup.add(leftArm);

  rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.1, 0.38), limbMat);
  rightArm.position.set(0.85, 1.45, 0);
  playerGroup.add(rightArm);

  leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.8, 0.45), limbMat);
  leftLeg.position.set(-0.32, 0.4, 0);
  playerGroup.add(leftLeg);

  rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.8, 0.45), limbMat);
  rightLeg.position.set(0.32, 0.4, 0);
  playerGroup.add(rightLeg);

  playerGroup.position.copy(playerPos);
  scene.add(playerGroup);
}

// ============================================================================
// დამალული კრისტალები (Exploration)
// ============================================================================
function spawnCollectibles() {
  ISLAND_CONFIGS.forEach((cfg) => {
    for (let i = 0; i < 4; i++) {
      const angle = (Math.PI / 2) * i + 0.5;
      const cx = cfg.x + Math.cos(angle) * 10.5;
      const cz = cfg.z + Math.sin(angle) * 10.5;
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.5),
        new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 0.7 })
      );
      mesh.position.set(cx, 1.3, cz);
      scene.add(mesh);
      collectibles.push({ mesh, x: cx, z: cz, active: true, respawnTimer: 0 });
    }
  });
}

// ============================================================================
// ბოროტი ვირუს-რობოტები (მცდარ პასუხზე შეტევა და ნგრევა!)
// ============================================================================
function spawnEvilBotAttack() {
  // მოძებნე უახლოესი აშენებული ობიექტი ან უბრალოდ შეუტიე მოთამაშის კუნძულს
  const builtTargets = buildSlots.filter(s => s.built);
  const currentIsland = getCurrentIsland();
  const spawnX = currentIsland.x + (Math.random() > 0.5 ? 11 : -11);
  const spawnZ = currentIsland.z + (Math.random() > 0.5 ? 11 : -11);

  const botGroup = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 1.5, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.4 })
  );
  body.position.y = 1.1;
  botGroup.add(body);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.9, 1.0),
    new THREE.MeshStandardMaterial({ color: 0x1f2937 })
  );
  head.position.y = 2.35;
  botGroup.add(head);

  const redEyes = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.22, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 1.5 })
  );
  redEyes.position.set(0, 2.4, 0.48);
  botGroup.add(redEyes);

  botGroup.position.set(spawnX, 0.3, spawnZ);
  scene.add(botGroup);

  const targetSlot = builtTargets.length > 0
    ? builtTargets[Math.floor(Math.random() * builtTargets.length)]
    : null;

  evilBots.push({
    mesh: botGroup,
    targetSlot,
    hp: 100,
    speed: Math.max(2.6, 4.4 - GameState.upgrades.shield * 0.6)
  });

  SoundFX.play("alarm");
  showAlert("⚠️ განგაში! მცდარმა პასუხმა ბოროტი ვირუს-რობოტი გააჩინა! ის ქალაქის დანგრევას ცდილობს!", "danger");
}

function spawnParticles(x, y, z, colorHex, count = 18) {
  for (let i = 0; i < count; i++) {
    const p = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.35, 0.35),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    p.position.set(x, y, z);
    scene.add(p);
    particles.push({
      mesh: p,
      vx: (Math.random() - 0.5) * 9,
      vy: Math.random() * 7 + 2,
      vz: (Math.random() - 0.5) * 9,
      life: 1.0
    });
  }
}

// ============================================================================
// მშენებლობის მექანიკა
// ============================================================================
function buildNextStructure(free = false) {
  const cost = 10;
  if (!free && GameState.crystals < cost) {
    showAlert("💎 არ გაქვს საკმარისი კრისტალი! უპასუხე ტერმინალის კითხვებს (საჭიროა 10 💎).", "danger");
    return false;
  }

  const nextSlot = buildSlots.find(s => !s.built);
  if (!nextSlot) {
    showAlert("🏆 გილოცავ! ოთხივე კუნძული სრულად აშენებულია! შეგიძლია გააგრძელო ქულების დაგროვება.", "success");
    return false;
  }

  if (!free) GameState.crystals -= cost;
  nextSlot.built = true;
  nextSlot.solidMesh.visible = true;
  nextSlot.ghostMesh.visible = false;

  if (!GameState.builtIndices.includes(nextSlot.index)) {
    GameState.builtIndices.push(nextSlot.index);
  }

  SoundFX.play("build");
  spawnParticles(nextSlot.x, 2, nextSlot.z, 0x38bdf8, 22);
  showAlert(`🏗️ აშენდა: ${nextSlot.label} (კუნძული #${nextSlot.islandId})!`, "success");

  saveAndRefreshUI();
  return true;
}

function applySavedBuildings() {
  buildSlots.forEach(s => {
    const isBuilt = GameState.builtIndices.includes(s.index);
    s.built = isBuilt;
    s.solidMesh.visible = isBuilt;
    s.ghostMesh.visible = !isBuilt;
  });
  updateFriendlyDrones();
}

function updateFriendlyDrones() {
  while (friendlyDrones.length < GameState.upgrades.drones) {
    const drone = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 })
    );
    scene.add(drone);
    friendlyDrones.push({ mesh: drone, angle: friendlyDrones.length * 2.1 });
  }
}

// ============================================================================
// კითხვებისა და ტერმინალების ლოგიკა
// ============================================================================
function openTerminalQuiz(terminal) {
  GameState.isPaused = true;
  const allQuestions = StorageManager.getAllQuestions();
  // კუნძულის შესაბამისი ან ჯერ არნახული კითხვები
  let pool = allQuestions.filter(q => q.island === terminal.islandId && !GameState.answeredIds.includes(q.id));
  if (pool.length === 0) {
    pool = allQuestions.filter(q => !GameState.answeredIds.includes(q.id));
  }
  if (pool.length === 0) {
    // თუ მთელი ბაზა ამოიწურა, თავიდან ვატრიალებთ
    GameState.answeredIds = [];
    pool = allQuestions;
  }

  currentQuestion = pool[Math.floor(Math.random() * pool.length)];

  document.getElementById("quiz-category").textContent = currentQuestion.category || "AI & კიბერუსაფრთხოება";
  document.getElementById("quiz-difficulty").textContent = `კუნძული #${currentQuestion.island || 1}`;
  document.getElementById("quiz-question").textContent = currentQuestion.question;
  document.getElementById("quiz-pool-info").textContent = `დარჩენილი ახალი კითხვები ბაზაში: ${pool.length}`;

  const optContainer = document.getElementById("quiz-options");
  optContainer.innerHTML = "";
  const feedback = document.getElementById("quiz-feedback");
  feedback.classList.add("hidden");
  document.getElementById("btn-next-question").classList.add("hidden");

  currentQuestion.options.forEach((optText, idx) => {
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.textContent = `${["A", "B", "C", "D"][idx]}. ${optText}`;
    btn.onclick = () => handleAnswer(idx, btn);
    optContainer.appendChild(btn);
  });

  document.getElementById("quiz-modal").classList.add("active");
}

function handleAnswer(selectedIdx, clickedBtn) {
  const buttons = document.querySelectorAll(".option-btn");
  buttons.forEach(b => b.disabled = true);

  const isCorrect = selectedIdx === currentQuestion.correct;
  const feedback = document.getElementById("quiz-feedback");
  feedback.classList.remove("hidden", "ok", "err");

  GameState.totalAnswered++;

  if (isCorrect) {
    clickedBtn.classList.add("correct");
    SoundFX.play("correct");
    GameState.correctCount++;
    GameState.score += 100;
    GameState.crystals += 15;
    if (!GameState.answeredIds.includes(currentQuestion.id)) {
      GameState.answeredIds.push(currentQuestion.id);
    }

    feedback.classList.add("ok");
    feedback.innerHTML = `✅ <b>სწორია! +15 💎 კრისტალი და +100 ქულა!</b><br>${currentQuestion.explanation || ""}`;
    showAlert("💎 შესანიშნავია! მიიღე +15 კრისტალი ქალაქის ასაშენებლად!", "success");
  } else {
    clickedBtn.classList.add("wrong");
    if (buttons[currentQuestion.correct]) {
      buttons[currentQuestion.correct].classList.add("correct");
    }
    feedback.classList.add("err");
    feedback.innerHTML = `❌ <b>მცდარია! ვირუს-რობოტებმა იერიში დაიწყეს!</b><br>${currentQuestion.explanation || ""}`;

    // ვუშვებთ ბოროტ რობოტს სამყაროს დასანგრევად
    setTimeout(() => {
      spawnEvilBotAttack();
    }, 400);
  }

  document.getElementById("btn-next-question").classList.remove("hidden");
  saveAndRefreshUI();
}

// ============================================================================
// მაღაზია (Upgrades)
// ============================================================================
const SHOP_CATALOG = [
  {
    id: "speed",
    title: "⚡ ტურბო ძრავა",
    desc: "ზრდის შენი რობოტუნიას სირბილის სიჩქარეს კუნძულებზე.",
    cost: 25,
    max: 4,
    getLevel: () => GameState.upgrades.speed,
    apply: () => { GameState.upgrades.speed++; }
  },
  {
    id: "shield",
    title: "🛡️ კიბერ-ფარი",
    desc: "ანელებს ბოროტ ვირუს-რობოტებს, რომ ვერ მოასწრონ კედლების დანგრევა.",
    cost: 30,
    max: 3,
    getLevel: () => GameState.upgrades.shield,
    apply: () => { GameState.upgrades.shield++; }
  },
  {
    id: "drones",
    title: "🛸 მცველი დრონი",
    desc: "უშვებს კეთილ მცველ დრონს, რომელიც ავტომატურად ანადგურებს ბოროტ რობოტებს!",
    cost: 40,
    max: 3,
    getLevel: () => GameState.upgrades.drones,
    apply: () => { GameState.upgrades.drones++; updateFriendlyDrones(); }
  }
];

function renderShop() {
  const grid = document.getElementById("shop-items");
  grid.innerHTML = "";
  SHOP_CATALOG.forEach(item => {
    const lvl = item.getLevel();
    const isMax = lvl >= item.max;
    const card = document.createElement("div");
    card.className = "shop-item";
    card.innerHTML = `
      <div>
        <h4>${item.title} (დონე ${lvl}/${item.max})</h4>
        <p>${item.desc}</p>
      </div>
      <button class="btn ${isMax ? "ghost-btn" : "primary-btn"}" ${isMax ? "disabled" : ""}>
        ${isMax ? "მაქსიმალური დონე" : `გაუმჯობესება (${item.cost} 💎)`}
      </button>
    `;
    const btn = card.querySelector("button");
    if (!isMax) {
      btn.onclick = () => {
        if (GameState.crystals < item.cost) {
          showAlert("💎 არ გაქვს საკმარისი კრისტალი!", "danger");
          return;
        }
        GameState.crystals -= item.cost;
        item.apply();
        SoundFX.play("build");
        saveAndRefreshUI();
        renderShop();
      };
    }
    grid.appendChild(card);
  });
}

// ============================================================================
// მოძრაობა, ფიზიკა და ანიმაციის ციკლი
// ============================================================================
function getCurrentIsland() {
  let closest = ISLAND_CONFIGS[0];
  let minD = Infinity;
  ISLAND_CONFIGS.forEach(cfg => {
    const d = Math.hypot(playerPos.x - cfg.x, playerPos.z - cfg.z);
    if (d < minD) { minD = d; closest = cfg; }
  });
  return closest;
}

function isPositionWalkable(x, z) {
  // შეამოწმე კუნძულები
  for (const cfg of ISLAND_CONFIGS) {
    const half = cfg.size / 2 - 0.6;
    if (Math.abs(x - cfg.x) <= half && Math.abs(z - cfg.z) <= half) {
      return true;
    }
  }
  // შეამოწმე აშენებული ხიდები
  for (const slot of buildSlots) {
    if (slot.type === "bridge" && slot.built && slot.bridgeDir) {
      if (Math.abs(x - slot.x) <= slot.w / 2 + 0.5 && Math.abs(z - slot.z) <= slot.d / 2 + 0.5) {
        return true;
      }
    }
  }
  return false;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  // ტერმინალების და კრისტალების ტრიალი
  terminals.forEach((t, i) => {
    t.holo.rotation.y += dt * 2;
    t.holo.position.y = 3.4 + Math.sin(elapsed * 3 + i) * 0.2;
  });

  collectibles.forEach((c, i) => {
    if (c.active) {
      c.mesh.rotation.y += dt * 2.5;
      c.mesh.position.y = 1.2 + Math.sin(elapsed * 3 + i) * 0.2;
    } else {
      c.respawnTimer -= dt;
      if (c.respawnTimer <= 0) {
        c.active = true;
        c.mesh.visible = true;
      }
    }
  });

  if (!GameState.isPaused && playerGroup) {
    updatePlayerMovement(dt, elapsed);
    updateEvilBots(dt);
    updateDronesAndCombat(dt, elapsed);
  }

  updateParticles(dt);

  // კამერის რბილი მიყოლა (Third-Person Roblox Camera)
  if (playerGroup) {
    const camDist = 11;
    const camHeight = 7.5;
    const targetCamX = playerPos.x + Math.sin(camYaw) * camDist;
    const targetCamZ = playerPos.z + Math.cos(camYaw) * camDist;
    camera.position.lerp(new THREE.Vector3(targetCamX, playerPos.y + camHeight, targetCamZ), 0.12);
    camera.lookAt(playerPos.x, playerPos.y + 1.8, playerPos.z);
  }

  renderer.render(scene, camera);
}

function updatePlayerMovement(dt, elapsed) {
  let moveForward = 0;
  let moveRight = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) moveForward -= 1;
  if (keys["KeyS"] || keys["ArrowDown"]) moveForward += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) moveRight -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) moveRight += 1;

  const speed = 7.5 + (GameState.upgrades.speed - 1) * 2.2;
  const isMoving = moveForward !== 0 || moveRight !== 0;

  if (isMoving) {
    const angle = Math.atan2(moveRight, moveForward) + camYaw;
    const dx = Math.sin(angle) * speed * dt;
    const dz = Math.cos(angle) * speed * dt;

    const nextX = playerPos.x + dx;
    const nextZ = playerPos.z + dz;

    if (isPositionWalkable(nextX, playerPos.z)) playerPos.x = nextX;
    if (isPositionWalkable(playerPos.x, nextZ)) playerPos.z = nextZ;

    playerGroup.rotation.y = angle;

    // სირბილის ანიმაცია
    const swing = Math.sin(elapsed * 14) * 0.65;
    leftLeg.rotation.x = swing;
    rightLeg.rotation.x = -swing;
    leftArm.rotation.x = -swing;
    rightArm.rotation.x = swing;
  } else {
    leftLeg.rotation.x = 0;
    rightLeg.rotation.x = 0;
    leftArm.rotation.x = 0;
    rightArm.rotation.x = 0;
  }

  // ხტომა
  if (keys["Space"] && isGrounded) {
    playerVelY = 9.5;
    isGrounded = false;
  }
  playerPos.y += playerVelY * dt;
  if (playerPos.y > 0.3) {
    playerVelY -= 24 * dt;
  } else {
    playerPos.y = 0.3;
    playerVelY = 0;
    isGrounded = true;
  }

  playerGroup.position.copy(playerPos);

  // კრისტალების აკრეფა
  collectibles.forEach(c => {
    if (c.active && Math.hypot(playerPos.x - c.x, playerPos.z - c.z) < 1.8) {
      c.active = false;
      c.mesh.visible = false;
      c.respawnTimer = 25;
      GameState.crystals += 5;
      GameState.score += 25;
      SoundFX.play("crystal");
      spawnParticles(c.x, 1.5, c.z, 0xc084fc, 10);
      saveAndRefreshUI();
    }
  });

  // ტერმინალთან სიახლოვის შემოწმება
  activeTerminal = null;
  for (const t of terminals) {
    if (Math.hypot(playerPos.x - t.x, playerPos.z - t.z) < 3.2) {
      activeTerminal = t;
      break;
    }
  }
  const promptEl = document.getElementById("interact-prompt");
  if (activeTerminal) promptEl.classList.remove("hidden");
  else promptEl.classList.add("hidden");

  // კუნძულის ინდიკატორი
  const cur = getCurrentIsland();
  document.getElementById("hud-island").textContent = `${cur.id} / 4 (${cur.name})`;
}

function updateEvilBots(dt) {
  for (let i = evilBots.length - 1; i >= 0; i--) {
    const bot = evilBots[i];
    const targetX = bot.targetSlot && bot.targetSlot.built ? bot.targetSlot.x : playerPos.x;
    const targetZ = bot.targetSlot && bot.targetSlot.built ? bot.targetSlot.z : playerPos.z;

    const dx = targetX - bot.mesh.position.x;
    const dz = targetZ - bot.mesh.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 1.6) {
      bot.mesh.position.x += (dx / dist) * bot.speed * dt;
      bot.mesh.position.z += (dz / dist) * bot.speed * dt;
      bot.mesh.rotation.y = Math.atan2(dx, dz);
    } else {
      // მიაღწია ნაგებობას — ანგრევს მას!
      if (bot.targetSlot && bot.targetSlot.built) {
        bot.targetSlot.built = false;
        bot.targetSlot.solidMesh.visible = false;
        bot.targetSlot.ghostMesh.visible = true;
        GameState.builtIndices = GameState.builtIndices.filter(idx => idx !== bot.targetSlot.index);
        SoundFX.play("destroy");
        spawnParticles(bot.targetSlot.x, 2, bot.targetSlot.z, 0xef4444, 28);
        showAlert(`💥 ვირუს-რობოტმა დაანგრია: ${bot.targetSlot.label}! აღადგინე სწორი პასუხებით!`, "danger");
        saveAndRefreshUI();
      }
      scene.remove(bot.mesh);
      evilBots.splice(i, 1);
      continue;
    }

    // მოთამაშეს შეუძლია შეეჯახოს და გაანადგუროს ბოროტი რობოტი!
    if (Math.hypot(playerPos.x - bot.mesh.position.x, playerPos.z - bot.mesh.position.z) < 2.0) {
      SoundFX.play("correct");
      spawnParticles(bot.mesh.position.x, 1.5, bot.mesh.position.z, 0xfacc15, 20);
      showAlert("🛡️ შენ დაამარცხე ვირუს-რობოტი და გადაარჩინე ნაგებობა! (+50 ქულა)", "success");
      GameState.score += 50;
      scene.remove(bot.mesh);
      evilBots.splice(i, 1);
      saveAndRefreshUI();
    }
  }
}

function updateDronesAndCombat(dt, elapsed) {
  friendlyDrones.forEach((d, idx) => {
    d.angle += dt * 2.5;
    d.mesh.position.set(
      playerPos.x + Math.cos(d.angle + idx) * 2.2,
      playerPos.y + 3.4 + Math.sin(elapsed * 4 + idx) * 0.25,
      playerPos.z + Math.sin(d.angle + idx) * 2.2
    );

    // დრონი ავტომატურად ანადგურებს ახლომდებარე ბოროტ ბოტს
    for (let i = evilBots.length - 1; i >= 0; i--) {
      const bot = evilBots[i];
      if (Math.hypot(d.mesh.position.x - bot.mesh.position.x, d.mesh.position.z - bot.mesh.position.z) < 6.5) {
        spawnParticles(bot.mesh.position.x, 1.5, bot.mesh.position.z, 0x38bdf8, 18);
        SoundFX.play("correct");
        showAlert("🛸 მცველმა დრონმა გაანადგურა ვირუს-რობოტი!", "success");
        scene.remove(bot.mesh);
        evilBots.splice(i, 1);
        break;
      }
    }
  });
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt * 1.4;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      particles.splice(i, 1);
      continue;
    }
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    p.vy -= 15 * dt;
    p.mesh.scale.setScalar(p.life);
  }
}

// ============================================================================
// UI, ივენთები და მასწავლებლის პანელი
// ============================================================================
function showAlert(msg, type = "success") {
  const banner = document.getElementById("alert-banner");
  banner.textContent = msg;
  banner.className = `alert-banner ${type === "danger" ? "alert-danger" : "alert-success"}`;
  clearTimeout(banner._timer);
  banner._timer = setTimeout(() => {
    banner.classList.add("hidden");
  }, 4200);
}

function saveAndRefreshUI() {
  document.getElementById("hud-score").textContent = GameState.score;
  document.getElementById("hud-crystals").textContent = GameState.crystals;
  document.getElementById("hud-built").textContent = `${GameState.builtIndices.length} / ${buildSlots.length}`;
  StorageManager.savePlayerState(GameState);
}

function setupControls() {
  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "KeyE" && !GameState.isPaused && activeTerminal) {
      openTerminalQuiz(activeTerminal);
    }
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });

  // კამერის ტრიალი მაუსით
  window.addEventListener("mousedown", (e) => {
    if (e.button === 2 || e.button === 0 && e.target.tagName === "CANVAS") {
      isRightDragging = true;
      lastMouseX = e.clientX;
    }
  });
  window.addEventListener("mouseup", () => { isRightDragging = false; });
  window.addEventListener("mousemove", (e) => {
    if (isRightDragging && !GameState.isPaused) {
      camYaw -= (e.clientX - lastMouseX) * 0.006;
      lastMouseX = e.clientX;
    }
  });
  window.addEventListener("contextmenu", (e) => e.preventDefault());

  // მობილური კონტროლები
  document.querySelectorAll("#mobile-controls [data-key]").forEach(btn => {
    const code = btn.getAttribute("data-key");
    btn.addEventListener("touchstart", (e) => { e.preventDefault(); keys[code] = true; });
    btn.addEventListener("touchend", (e) => { e.preventDefault(); keys[code] = false; });
  });
  document.getElementById("mob-jump").addEventListener("touchstart", (e) => { e.preventDefault(); keys["Space"] = true; });
  document.getElementById("mob-jump").addEventListener("touchend", (e) => { e.preventDefault(); keys["Space"] = false; });
  document.getElementById("mob-interact").addEventListener("click", () => {
    if (activeTerminal) openTerminalQuiz(activeTerminal);
  });
  document.getElementById("interact-prompt").addEventListener("click", () => {
    if (activeTerminal) openTerminalQuiz(activeTerminal);
  });

  // Start Screen
  const saved = StorageManager.loadPlayerState();
  if (saved && saved.playerName) {
    document.getElementById("player-name").value = saved.playerName;
    document.getElementById("player-grade").value = saved.playerGrade || "7-9";
  }

  document.getElementById("btn-start-game").onclick = async () => {
    const nameInput = document.getElementById("player-name").value.trim();
    if (!nameInput) {
      alert("გთხოვთ, შეიყვანოთ მოსწავლის სახელი და გვარი!");
      return;
    }
    await StorageManager.fetchRemoteQuestions();
    const existing = StorageManager.loadPlayerState();
    if (existing && existing.playerName === nameInput) {
      Object.assign(GameState, existing);
    } else {
      GameState.playerName = nameInput;
      GameState.playerGrade = document.getElementById("player-grade").value;
    }
    GameState.isPaused = false;
    document.getElementById("start-overlay").classList.remove("active");
    applySavedBuildings();
    saveAndRefreshUI();
    showAlert(`მოგესალმები, ${GameState.playerName}! მიუახლოვდი მანათობელ ტერმინალს [E] მისიის დასაწყებად!`, "success");
  };

  document.getElementById("btn-reset-save").onclick = () => {
    if (confirm("ნამდვილად გსურს შენახული პროგრესის წაშლა და თავიდან დაწყება?")) {
      StorageManager.resetPlayerState();
      location.reload();
    }
  };

  // HUD ღილაკები
  document.getElementById("btn-build-now").onclick = () => buildNextStructure(false);
  document.getElementById("btn-open-shop").onclick = () => {
    GameState.isPaused = true;
    renderShop();
    document.getElementById("shop-modal").classList.add("active");
  };
  document.getElementById("btn-close-shop").onclick = () => {
    document.getElementById("shop-modal").classList.remove("active");
    GameState.isPaused = false;
  };

  document.getElementById("btn-close-quiz").onclick = () => {
    document.getElementById("quiz-modal").classList.remove("active");
    GameState.isPaused = false;
  };
  document.getElementById("btn-next-question").onclick = () => {
    if (activeTerminal) openTerminalQuiz(activeTerminal);
  };

  document.getElementById("btn-toggle-sound").onclick = (e) => {
    SoundFX.enabled = !SoundFX.enabled;
    e.target.textContent = SoundFX.enabled ? "🔊" : "🔇";
  };

  // Teacher Panel
  setupTeacherPanel();
}

function setupTeacherPanel() {
  const modal = document.getElementById("teacher-modal");
  document.getElementById("btn-open-teacher").onclick = () => {
    GameState.isPaused = true;
    modal.classList.add("active");
  };
  document.getElementById("btn-close-teacher").onclick = () => {
    modal.classList.remove("active");
    GameState.isPaused = false;
  };

  document.getElementById("btn-teacher-login").onclick = async () => {
    const pass = document.getElementById("teacher-pass").value;
    if (pass === "admin2026") {
      document.getElementById("teacher-login-view").classList.add("hidden");
      document.getElementById("teacher-dashboard-view").classList.remove("hidden");
      await refreshTeacherData();
    } else {
      alert("არასწორი პაროლი! (სცადეთ: admin2026)");
    }
  };

  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach(c => c.classList.add("hidden"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.remove("hidden");
    };
  });

  // ახალი კითხვის დამატება
  document.getElementById("btn-add-question").onclick = () => {
    const qText = document.getElementById("new-q-text").value.trim();
    const opts = [
      document.getElementById("new-q-opt0").value.trim(),
      document.getElementById("new-q-opt1").value.trim(),
      document.getElementById("new-q-opt2").value.trim(),
      document.getElementById("new-q-opt3").value.trim()
    ];
    if (!qText || opts.some(o => !o)) {
      alert("შეავსეთ კითხვა და ოთხივე სავარაუდო პასუხი!");
      return;
    }
    const newQ = {
      id: "custom_" + Date.now(),
      island: parseInt(document.getElementById("new-q-island").value, 10),
      category: document.getElementById("new-q-cat").value.trim() || "AI პრაქტიკუმი",
      question: qText,
      options: opts,
      correct: parseInt(document.getElementById("new-q-correct").value, 10),
      explanation: document.getElementById("new-q-exp").value.trim()
    };
    const all = StorageManager.addCustomQuestions([newQ]);
    document.getElementById("total-q-count").textContent = all.length;
    alert("კითხვა წარმატებით დაემატა ბაზაში!");
    document.getElementById("new-q-text").value = "";
  };

  // CSV/JSON Bulk Upload
  document.getElementById("bulk-file-input").onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target.result;
      let imported = [];
      if (file.name.endsWith(".json")) {
        imported = JSON.parse(content);
      } else {
        const lines = content.split(/\r?\n/).filter(l => l.trim());
        lines.forEach((line, i) => {
          const parts = line.split(";");
          if (parts.length >= 8 && !isNaN(parseInt(parts[7]))) {
            imported.push({
              id: `csv_${Date.now()}_${i}`,
              category: parts[0].trim(),
              island: parseInt(parts[1]) || 1,
              question: parts[2].trim(),
              options: [parts[3].trim(), parts[4].trim(), parts[5].trim(), parts[6].trim()],
              correct: parseInt(parts[7]) || 0,
              explanation: (parts[8] || "").trim()
            });
          }
        });
      }
      if (imported.length > 0) {
        const all = StorageManager.addCustomQuestions(imported);
        document.getElementById("total-q-count").textContent = all.length;
        alert(`წარმატებით აიტვირთა ${imported.length} ახალი კითხვა! სულ ბაზაშია: ${all.length}`);
      } else {
        alert("ფაილში სწორი ფორმატის კითხვები ვერ მოიძებნა.");
      }
    };
    reader.readAsText(file, "UTF-8");
  };

  // Sample CSV Download
  document.getElementById("btn-download-sample-csv").onclick = () => {
    const sample = "AI პრაქტიკუმი;1;რა არის ალგორითმი?;კომპიუტერის ნაწილი;ნაბიჯების თანმიმდევრობა;ვირუსი;ეკრანი;1;ალგორითმი არის ამოცანის გადაჭრის ზუსტი ინსტრუქცია.";
    const blob = new Blob(["\uFEFF" + sample], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "kitxvebis-nimushi.csv";
    a.click();
  };

  // Export Student Results CSV
  document.getElementById("btn-export-csv").onclick = async () => {
    const list = await StorageManager.getLeaderboard();
    let csv = "\uFEFFმოსწავლე;კლასი;ქულა;სწორი პასუხები;სულ კითხვა;აშენებული ბლოკები;ბოლო აქტივობა\n";
    list.forEach(r => {
      csv += `${r.name};${r.grade};${r.score};${r.correctCount};${r.totalAnswered};${r.builtCount};${r.updatedAt}\n`;
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "robotunia-shedegebi.csv";
    a.click();
  };

  // Firebase Config
  document.getElementById("firebase-url-input").value = StorageManager.getFirebaseUrl();
  document.getElementById("btn-save-firebase").onclick = () => {
    const url = StorageManager.setFirebaseUrl(document.getElementById("firebase-url-input").value);
    document.getElementById("firebase-status").textContent = url
      ? "✅ დაკავშირებულია: " + url
      : "ℹ️ Firebase გათიშულია (მუშაობს ლოკალურ მეხსიერებაზე).";
  };
}

async function refreshTeacherData() {
  const allQ = StorageManager.getAllQuestions();
  document.getElementById("total-q-count").textContent = allQ.length;

  const tbody = document.querySelector("#students-table tbody");
  tbody.innerHTML = "";
  const list = await StorageManager.getLeaderboard();
  list.forEach(r => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><b>${r.name}</b></td>
      <td>${r.grade}</td>
      <td>${r.score}</td>
      <td>${r.correctCount} / ${r.totalAnswered}</td>
      <td>${r.builtCount} / 24</td>
      <td>${r.updatedAt}</td>
    `;
    tbody.appendChild(tr);
  });
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// გაშვება
window.addEventListener("DOMContentLoaded", initThree);
