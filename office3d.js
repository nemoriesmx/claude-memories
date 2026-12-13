// Agent Office 3D — a small low-poly office where every Claude Code agent has a desk.
// Ideas borrowed from similar projects: characters that sit, type and walk (Pixel Agents),
// the main session as the "boss" desk with subagents as staff (Claude Office Visualizer),
// an isometric diorama camera (AI Office). Events come from server.py over SSE.
import * as THREE from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "./vendor/CSS2DRenderer.js";

const $ = s => document.querySelector(s);
const short = (s, n) => { s = (s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const mmss = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const hhmmss = t => new Date(t * 1000).toLocaleTimeString("vi-VN", { hour12: false });

// ---------------------------------------------------------------- layout
// x: left→right, z: back wall (-8) → front (+8). Seat = where the character sits, face = yaw.
const AISLE_Z = 0.4;
const BOSS_STAND = new THREE.Vector3(-5.5, 0, 0);
const BOARD_STAND = new THREE.Vector3(0, 0, -6.7);
const A = (x, z) => ({ desk: [x, z], seat: [x, z - 1.05], face: 0, row: "back" });   // sits facing +z
const B = (x, z) => ({ desk: [x, z], seat: [x, z - 1.05], face: 0, row: "front" });
const AGENTS = [
  { id: "user", label: "Bạn", role: "người giao việc", color: "#5b6b7d", stand: [-11.6, 0], face: Math.PI / 2 },
  { id: "main", label: "Claude chính", role: "điều phối", color: "#c8643b", desk: [-7, 0], seat: [-8.15, 0], face: Math.PI / 2, boss: true },
  { id: "team-lead", label: "team-lead", role: "trưởng nhóm", color: "#d4a514", ...A(-7, -4.6) },
  { id: "isaac-engineer", label: "isaac-engineer", role: "Isaac Sim", color: "#3f9a55", ...A(-1.5, -2.4) },
  { id: "ros2-engineer", label: "ros2-engineer", role: "ROS2 / Gazebo", color: "#3b74c4", ...A(2.5, -2.4) },
  { id: "map-builder", label: "map-builder", role: "bản đồ", color: "#2aa3a8", ...A(6.5, -2.4) },
  { id: "cad-designer", label: "cad-designer", role: "CAD", color: "#e07b28", ...A(10.5, -2.4) },
  { id: "paper-writer", label: "paper-writer", role: "viết báo", color: "#8a5cc2", ...B(-1.5, 3.6) },
  { id: "log-reader", label: "log-reader", role: "đọc log", color: "#7c8590", ...B(2.5, 3.6) },
  { id: "result-checker", label: "result-checker", role: "kiểm tra", color: "#c94848", ...B(6.5, 3.6) },
  { id: "other", label: "agent khác", role: "Explore…", color: "#9a8f80", ...B(10.5, 3.6) },
];
const byId = Object.fromEntries(AGENTS.map(a => [a.id, a]));
const deskOf = type => byId[type] ? type : (type ? "other" : "main");

// ---------------------------------------------------------------- renderer / scene
const stage = $("#stage");
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
catch (err) {
  stage.innerHTML = `<div style="padding:40px;font-size:16px;line-height:1.6">
    <b>Trình duyệt này không bật WebGL nên không vẽ được phòng 3D.</b><br>
    Mở trang bằng Chrome/Firefox/Edge (bật tăng tốc phần cứng), hoặc xem <a href="/2d${location.search}">sơ đồ phòng 2D</a>.</div>`;
  throw err;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.prepend(renderer.domElement);
const labelRenderer = new CSS2DRenderer({ element: $("#labels") });

const scene = new THREE.Scene();
scene.background = new THREE.Color("#efe7da");
scene.fog = new THREE.Fog("#efe7da", 45, 80);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 6; controls.maxDistance = 60;

scene.add(new THREE.HemisphereLight("#fff8ec", "#b49a7a", 1.6));
const sun = new THREE.DirectionalLight("#fff3e0", 2.2);
sun.position.set(10, 22, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 14, bottom: -14, near: 1, far: 60 });
sun.shadow.bias = -0.0005;
scene.add(sun);

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02, ...extra });
const box = (w, h, d, m, x = 0, y = 0, z = 0, parent = scene) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
};
const cyl = (rt, rb, h, m, x, y, z, parent = scene, seg = 16) => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
};

// ---------------------------------------------------------------- room
function floorTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d");
  const cols = ["#d9bf98", "#d3b78f", "#dcc39d", "#cfb289"];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
    g.fillStyle = cols[(i * 3 + j * 5) % 4];
    const off = (i % 2) * 64;
    g.fillRect(j * 128 - off, i * 64, 128, 64); g.fillRect(j * 128 - off + 512, i * 64, 128, 64);
    g.strokeStyle = "#b99c74"; g.lineWidth = 2; g.strokeRect(j * 128 - off, i * 64, 128, 64);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 4);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 16), mat("#ffffff", { map: floorTexture() }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48), mat("#e6dccb"));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);

const wallM = mat("#f3ece0"), trimM = mat("#8a735c");
box(26.4, 3.2, 0.25, wallM, 0, 1.6, -8.12);                 // back wall
box(0.25, 3.2, 7, wallM, -13.12, 1.6, -4.5);                // left wall (door gap at z -1..1)
box(0.25, 3.2, 7, wallM, -13.12, 1.6, 4.5);
box(26.4, 0.18, 0.3, trimM, 0, 0.09, -7.98);
box(0.25, 0.5, 2.4, trimM, -13.12, 2.95, 0);               // door lintel
for (const x of [-10, 7.5, 11]) {                            // windows
  box(2.6, 1.4, 0.06, mat("#bfe3f2", { emissive: "#bfe3f2", emissiveIntensity: 0.35 }), x, 1.9, -7.97);
  box(2.8, 0.1, 0.12, trimM, x, 1.15, -7.95);
}
// whiteboard (plan of team-lead)
const boardCanvas = document.createElement("canvas"); boardCanvas.width = 1280; boardCanvas.height = 600;
const boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace; boardTex.anisotropy = 8;
box(6.4, 3.0, 0.08, trimM, 0, 1.85, -7.95);
const board = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.9), new THREE.MeshBasicMaterial({ map: boardTex }));
board.position.set(0, 1.85, -7.9); scene.add(board);
box(6.0, 0.08, 0.2, mat("#9aa5ae"), 0, 0.38, -7.85);

// lounge: rug, sofa, coffee machine, plants
const rug = new THREE.Mesh(new THREE.CircleGeometry(2.4, 40), mat("#c9a77c"));
rug.rotation.x = -Math.PI / 2; rug.position.set(-9.6, 0.01, 5.4); rug.receiveShadow = true; scene.add(rug);
const sofaM = mat("#6f8fa6");
box(3.2, 0.5, 1.0, sofaM, -9.6, 0.35, 7.1); box(3.2, 0.8, 0.3, sofaM, -9.6, 0.75, 7.55);
box(0.3, 0.7, 1.0, sofaM, -11.15, 0.5, 7.1); box(0.3, 0.7, 1.0, sofaM, -8.05, 0.5, 7.1);
cyl(0.7, 0.7, 0.08, mat("#8a6a4c"), -9.6, 0.5, 5.3); cyl(0.08, 0.08, 0.5, trimM, -9.6, 0.25, 5.3);
box(0.8, 1.5, 0.7, mat("#59616b"), -12.3, 0.75, 6.8);
box(0.5, 0.3, 0.05, mat("#9ad0e8", { emissive: "#6bb8d8", emissiveIntensity: 0.6 }), -12.3, 1.2, 7.17);
function plant(x, z, s = 1) {
  cyl(0.28 * s, 0.22 * s, 0.5 * s, mat("#a46b45"), x, 0.25 * s, z);
  const leaves = mat("#6f9d5a");
  for (const [dx, dy, dz, r] of [[0, 0.85, 0, 0.42], [0.2, 1.1, 0.1, 0.32], [-0.18, 1.05, -0.1, 0.3]]) {
    const o = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 0), leaves);
    o.position.set(x + dx * s, dy * s, z + dz * s); o.castShadow = true; scene.add(o);
  }
}
plant(-12.2, -7.2, 1.2); plant(12.3, -7.2, 1.2); plant(12.3, 7.2, 1.1); plant(-12.3, 4.6, 0.9); plant(4.5, -7.3, 0.9);
// aisle runner
const runner = new THREE.Mesh(new THREE.PlaneGeometry(19, 1.3), mat("#cdb38c"));
runner.rotation.x = -Math.PI / 2; runner.position.set(2.5, 0.011, AISLE_Z); runner.receiveShadow = true; scene.add(runner);

// ---------------------------------------------------------------- desks
const deskTopM = mat("#c99a6b"), legM = mat("#6a5845"), chairM = mat("#3d4752");
function makeDesk(a) {
  const g = new THREE.Group(); scene.add(g);
  const [x, z] = a.desk; g.position.set(x, 0, z);
  const boss = !!a.boss, w = boss ? 2.6 : 1.9, d = boss ? 1.3 : 1.0;
  g.rotation.y = boss ? Math.PI / 2 : 0;          // boss desk faces +x
  box(w, 0.08, d, deskTopM, 0, 0.78, 0, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.07, 0.76, 0.07, legM, sx * (w / 2 - 0.08), 0.38, sz * (d / 2 - 0.08), g);
  if (boss) box(w - 0.1, 0.6, 0.05, mat("#a57a50"), 0, 0.45, d / 2 - 0.05, g);   // modesty panel
  // monitor faces the seat (local -z side)
  const mon = new THREE.Group(); mon.position.set(0, 0.82, 0.22); g.add(mon);
  box(0.12, 0.3, 0.12, legM, 0, 0.15, 0, mon);
  box(0.95, 0.58, 0.05, mat("#24282e"), 0, 0.6, 0, mon);
  const screenM = new THREE.MeshStandardMaterial({ color: "#2f353d", emissive: "#000000", roughness: 0.4 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.5), screenM);
  screen.position.set(0, 0.6, -0.03); screen.rotation.y = Math.PI; mon.add(screen);
  const lampM = new THREE.MeshStandardMaterial({ color: "#777", emissive: "#000" });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), lampM); lamp.position.set(0.4, 0.94, 0); mon.add(lamp);
  box(0.7, 0.03, 0.22, mat("#e9e2d6"), 0, 0.835, -0.2, g);               // keyboard
  cyl(0.06, 0.05, 0.12, mat("#ffffff"), -0.65, 0.88, -0.15, g, 10);       // mug
  box(0.3, 0.02, 0.4, mat("#f2efe8"), 0.62, 0.83, -0.1, g).rotation.y = 0.2; // papers
  if (!boss) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.05), mat(a.color)); c.position.set(0, 0.79, d / 2 + 0.01); g.add(c); }
  // chair at the seat
  const ch = new THREE.Group(); scene.add(ch);
  ch.position.set(a.seat[0], 0, a.seat[1]); ch.rotation.y = a.face;
  box(0.6, 0.08, 0.6, chairM, 0, 0.5, 0, ch); box(0.6, 0.7, 0.08, chairM, 0, 0.9, -0.3, ch);
  cyl(0.04, 0.04, 0.45, legM, 0, 0.26, 0, ch, 8); cyl(0.3, 0.3, 0.04, legM, 0, 0.04, 0, ch, 12);
  return { screenM, lampM };
}

// ---------------------------------------------------------------- characters
const skinM = mat("#f1cfae"), eyeM = mat("#2b2620"), shoeM = mat("#3a3530");
const HAIR = ["#3b2a20", "#1f1b18", "#6b4a2f", "#2c2c34", "#8a5a3a"];
function makeCharacter(a, i) {
  const root = new THREE.Group(); scene.add(root);
  const body = new THREE.Group(); root.add(body);
  const shirt = mat(a.color), pants = mat("#4a4f5a"), hair = mat(HAIR[i % HAIR.length]);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.14, 0.82, 0); body.add(hip);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.55, 4, 8), pants); leg.position.y = -0.38; leg.castShadow = true; hip.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), shoeM); shoe.position.set(0, -0.76, 0.05); shoe.castShadow = true; hip.add(shoe);
    legs.push(hip);
    const sh = new THREE.Group(); sh.position.set(s * 0.36, 1.5, 0); body.add(sh);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.45, 4, 8), shirt); arm.position.y = -0.27; arm.castShadow = true; sh.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), skinM); hand.position.y = -0.56; sh.add(hand);
    arms.push(sh);
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.29, 0.45, 6, 12), shirt); torso.position.y = 1.22; torso.castShadow = true; body.add(torso);
  if (a.boss) { const tie = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.02), mat("#2b2620")); tie.position.set(0, 1.35, 0.29); body.add(tie); }
  const headG = new THREE.Group(); headG.position.y = 1.86; body.add(headG);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 16), skinM); head.castShadow = true; headG.add(head);
  const hairM = new THREE.Mesh(new THREE.SphereGeometry(0.285, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  hairM.rotation.x = -0.25; hairM.position.y = 0.02; headG.add(hairM);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), eyeM); e.position.set(s * 0.09, 0.02, 0.25); headG.add(e); }
  // envelope carried when reporting
  const env = new THREE.Group(); env.visible = false; env.position.set(0, 1.25, 0.42); body.add(env);
  box(0.36, 0.24, 0.03, mat("#fffdf5"), 0, 0, 0, env); box(0.36, 0.05, 0.035, mat(a.color), 0, 0.03, 0, env);
  // labels
  const tag = document.createElement("div"); tag.className = "tag"; tag.style.setProperty("--c", a.color);
  tag.innerHTML = `<i></i><span></span><em></em>`; tag.querySelector("span").textContent = a.label;
  const tagObj = new CSS2DObject(tag); tagObj.position.set(0, 2.55, 0); root.add(tagObj);
  const bub = document.createElement("div"); bub.className = "bub";
  const bubObj = new CSS2DObject(bub); bubObj.position.set(0, 3.0, 0); root.add(bubObj);
  // picking proxy
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.3, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 1.15; hit.userData.id = a.id; root.add(hit);
  return { root, body, legs, arms, headG, env, tag, bub, hit };
}

// ---------------------------------------------------------------- agent runtime state
const ui = {};
AGENTS.forEach((a, i) => {
  const ch = makeCharacter(a, i);
  const desk = a.desk ? makeDesk(a) : null;
  const home = a.seat ? new THREE.Vector3(a.seat[0], 0, a.seat[1]) : new THREE.Vector3(a.stand[0], 0, a.stand[1]);
  ch.root.position.copy(home); ch.root.rotation.y = a.face;
  ui[a.id] = { a, ch, desk, home, homeFace: a.face, sitting: !!a.seat, state: "idle", task: "", last: "", started: 0,
               tools: 0, tasks: 0, model: "", type: "", path: [], speed: 3.2, carry: false, pause: 0, onArrive: null,
               bubbleTimer: 0, doneTimer: 0, typeBoost: 0 };
  ch.tag.addEventListener("click", () => focusAgent(a.id));
});

function setState(id, state, holdMs) {
  const u = ui[id]; if (!u) return;
  clearTimeout(u.doneTimer);
  u.state = state;
  if (state === "working") { if (!u.started) u.started = Date.now(); } else u.started = 0;
  if (state === "idle") { u.task = ""; u.last = ""; }
  u.ch.tag.classList.toggle("working", state === "working");
  u.ch.tag.classList.toggle("done", state === "done");
  if (u.desk) {
    const on = state === "working", done = state === "done";
    u.desk.screenM.emissive.set(on ? "#7cc8f0" : done ? "#8fd6a0" : "#000000");
    u.desk.screenM.emissiveIntensity = on || done ? 0.9 : 0;
    u.desk.lampM.emissive.set(on ? "#33cc55" : done ? "#3b82c4" : "#000000");
  }
  if (holdMs) u.doneTimer = setTimeout(() => setState(id, "idle"), holdMs);
  renderTag(id); updateStats();
}
function renderTag(id) {
  const u = ui[id], em = u.ch.tag.querySelector("em");
  em.textContent = u.state === "working" && u.started && id !== "main" && id !== "user" ? mmss(Date.now() - u.started)
                 : u.state === "done" ? "✓" : "";
}
function bubble(id, text, ms = 3800) {
  const u = ui[id]; if (!u || instant) return;
  u.ch.bub.textContent = text; u.ch.bub.classList.add("show");
  clearTimeout(u.bubbleTimer);
  u.bubbleTimer = setTimeout(() => u.ch.bub.classList.remove("show"), ms);
}
const TOOL_ICON = { Bash: "⌨️", Read: "📖", Grep: "🔎", Glob: "🗂️", Edit: "✏️", Write: "📝", WebSearch: "🌐", WebFetch: "🌐", Agent: "📨", Task: "📨" };
const toolIcon = n => TOOL_ICON[n] || "⚙️";

// walking: a list of waypoints, then an optional pause and callback
function routeFromSeat(u) {
  const [x, z] = [u.home.x, u.home.z];
  if (u.a.row === "back") return [new THREE.Vector3(x + 1.25, 0, z), new THREE.Vector3(x + 1.25, 0, AISLE_Z)];
  if (u.a.row === "front") return [new THREE.Vector3(x, 0, AISLE_Z)];
  return [];
}
function walk(id, points, onArrive) {
  const u = ui[id]; if (instant) { onArrive?.(); return; }
  u.sitting = false; u.path = points.map(p => p.clone()); u.onArrive = onArrive;
}
function goReport(id, toBoard) {
  const u = ui[id]; if (!u.a.seat || id === "main") return;
  const out = routeFromSeat(u);
  const dest = toBoard
    ? [new THREE.Vector3(u.home.x + 1.4, 0, u.home.z), new THREE.Vector3(u.home.x + 1.4, 0, -6.7), BOARD_STAND]
    : [...out, new THREE.Vector3(BOSS_STAND.x, 0, AISLE_Z), BOSS_STAND];
  u.carry = !toBoard;
  walk(id, dest, () => {
    u.pause = toBoard ? 2.6 : 1.2;
    u.faceTarget = toBoard ? Math.PI : -Math.PI / 2;
    if (!toBoard) { bubble("main", "📥 nhận báo cáo của " + u.a.label, 3000); }
    u.afterPause = () => {
      u.carry = false;
      const back = toBoard ? dest.slice(0, -1).reverse() : [new THREE.Vector3(BOSS_STAND.x, 0, AISLE_Z), ...out.slice().reverse()];
      walk(id, [...back, u.home], () => { u.sitting = true; u.faceTarget = u.homeFace; });
    };
  });
}

// envelopes flying between people
const flights = [];
function fly(fromId, toId, color) {
  if (instant) return;
  const a = ui[fromId].ch.root.position, b = ui[toId].ch.root.position;
  const g = new THREE.Group(); scene.add(g);
  box(0.42, 0.28, 0.04, mat("#fffdf5"), 0, 0, 0, g); box(0.42, 0.06, 0.045, mat(color), 0, 0.04, 0, g);
  const p0 = a.clone().setY(1.6), p2 = b.clone().setY(1.6);
  const p1 = p0.clone().lerp(p2, 0.5).setY(3.4 + p0.distanceTo(p2) * 0.12);
  flights.push({ g, curve: new THREE.QuadraticBezierCurve3(p0, p1, p2), t: 0, dur: 1.1 + p0.distanceTo(p2) * 0.06 });
}

// ---------------------------------------------------------------- whiteboard
let plan = [];
function drawBoard() {
  const g = boardCanvas.getContext("2d"), W = boardCanvas.width, H = boardCanvas.height;
  g.fillStyle = "#fbfdff"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#5b6670"; g.font = "700 40px system-ui, sans-serif"; g.fillText("BẢNG KẾ HOẠCH · team-lead", 40, 64);
  g.fillStyle = "#e4e9ee"; g.fillRect(40, 84, W - 80, 4);
  if (!plan.length) {
    g.fillStyle = "#9aa5ae"; g.font = "italic 34px system-ui, sans-serif";
    g.fillText("chưa có kế hoạch — team-lead sẽ viết ở đây", 40, 160);
  }
  plan.slice(0, 7).forEach((it, i) => {
    const y = 140 + i * 64, color = byId[deskOf(it.agent)].color;
    g.fillStyle = color; g.beginPath(); g.roundRect(40, y - 30, 26, 26, 6); g.fill();
    g.font = "600 31px system-ui, sans-serif";
    g.fillStyle = it.status === "done" ? "#9aa5ae" : "#2e3a44";
    const icon = it.status === "done" ? "✓" : it.status === "doing" ? "▶" : "○";
    g.fillText(`${icon} ${it.n}. ${it.agent}: ${short(it.text, 56)}`, 82, y);
    if (it.status === "done") { g.fillStyle = "#9aa5ae"; g.fillRect(82, y - 11, Math.min(W - 130, g.measureText(`${icon} ${it.n}. ${it.agent}: ${short(it.text, 56)}`).width), 2); }
  });
  boardTex.needsUpdate = true;
}
function parsePlan(text) {
  const items = [], re = /(\d+)\.\s*\[([a-z0-9-]+)\]\s*([^]*?)(?=\s\d+\.\s*\[|\sPARALLEL:|\sRISKS:|$)/g;
  let m; while ((m = re.exec(text))) items.push({ n: m[1], agent: m[2], text: m[3].split(" — ")[0], status: "todo" });
  return items;
}
function planMark(agent, status) {
  const it = plan.find(p => p.agent === agent && (status === "done" ? p.status === "doing" : p.status === "todo"))
          || (status === "done" && plan.find(p => p.agent === agent && p.status !== "done"));
  if (it) { it.status = status; drawBoard(); }
}

// ---------------------------------------------------------------- side panel
const feed = $("#feed");
const EMPTY = '<div class="empty">Chưa có hoạt động. Mở một phiên Claude Code trong thư mục <i>mo phong</i> và giao việc cho đội, hoặc bấm “Xem demo”.</div>';
function post(kind, o) {
  feed.querySelector(".empty")?.remove();
  const a = byId[o.desk] || byId.main, div = document.createElement("div");
  div.className = "msg " + kind; div.style.setProperty("--c", a.color);
  const head = document.createElement("div"); head.className = "head";
  const who = document.createElement("b"); who.textContent = o.who || a.label; head.append(who);
  if (o.to) { const s = document.createElement("span"); s.textContent = "→ " + o.to; head.append(s); }
  const tm = document.createElement("span"); tm.className = "time"; tm.textContent = hhmmss(o.t); head.append(tm);
  div.append(head);
  if (o.task) { const t = document.createElement("div"); t.className = "task"; t.textContent = o.task; div.append(t); }
  if (o.body) { const b = document.createElement(kind === "tool" ? "code" : "div"); if (kind !== "tool") b.className = "body"; b.textContent = o.body; div.append(b); }
  if (kind === "tool") div.hidden = !$("#showTools").checked;
  const stick = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 60;
  feed.append(div);
  while (feed.children.length > 400) feed.firstChild.remove();
  if (stick || instant) feed.scrollTop = feed.scrollHeight;
}
$("#showTools").addEventListener("change", e => feed.querySelectorAll(".msg.tool").forEach(m => m.hidden = !e.target.checked));

const stats = { deleg: 0, tools: 0, reports: 0 };
const workingIds = () => Object.keys(ui).filter(k => k !== "user" && ui[k].state === "working");
function updateStats() {
  $("#sDeleg").textContent = stats.deleg; $("#sTools").textContent = stats.tools; $("#sReports").textContent = stats.reports;
  $("#sActive").textContent = workingIds().filter(k => k !== "main").length;
  renderCards();
}
function renderCards() {
  const box_ = $("#cards");
  const ids = workingIds().sort((a, b) => (a === "main") - (b === "main") || ui[a].started - ui[b].started);
  box_.innerHTML = "";
  if (!ids.length) { box_.innerHTML = '<div class="nobody">Không ai đang làm, phòng đang nghỉ.</div>'; return; }
  for (const id of ids) {
    const u = ui[id], c = document.createElement("div");
    c.className = "card"; c.style.setProperty("--c", u.a.color); c.onclick = () => focusAgent(id);
    c.innerHTML = '<div class="bar"></div><div class="name"></div><div class="timer"></div><div class="what"></div>';
    c.querySelector(".name").textContent = id === "other" ? (u.type || u.a.label) : u.a.label;
    c.querySelector(".timer").textContent = u.started ? mmss(Date.now() - u.started) : "";
    const what = c.querySelector(".what");
    what.textContent = (u.task || (id === "main" ? "điều phối" : "")) + (u.last ? " · " : "");
    if (u.last) { const code = document.createElement("code"); code.textContent = short(u.last, 90); what.append(code); }
    box_.append(c);
  }
}

// ---------------------------------------------------------------- events
let instant = false;
const pending = [], agents = {};
function reset() {
  plan = []; drawBoard(); pending.length = 0;
  for (const k in agents) delete agents[k];
  for (const id in ui) {
    const u = ui[id];
    Object.assign(u, { tools: 0, tasks: 0, model: "", type: "", path: [], carry: false, pause: 0, sitting: !!u.a.seat });
    u.ch.root.position.copy(u.home); u.ch.root.rotation.y = u.homeFace; u.faceTarget = u.homeFace;
    if (id === "other") u.ch.tag.querySelector("span").textContent = u.a.label;
    setState(id, "idle");
  }
  stats.deleg = stats.tools = stats.reports = 0; updateStats();
  feed.innerHTML = EMPTY;
  for (const f of flights.splice(0)) scene.remove(f.g);
}
function report(desk, text, t, type) {
  stats.reports++;
  const isPlan = desk === "team-lead" && /PLAN/.test(text);
  post(isPlan ? "plan" : "report", { desk, t, to: "Claude chính", who: desk === "other" ? type : undefined, body: text });
  setState(desk, "done", instant ? 0 : 8000); if (instant) setState(desk, "idle");
  planMark(type, "done");
  if (isPlan) {
    const items = parsePlan(text);
    if (items.length) {
      bubble(desk, "🖊️ viết kế hoạch lên bảng", 3500);
      goReport(desk, true);
      setTimeout(() => { plan = items; drawBoard(); }, instant ? 0 : 2200);
      setTimeout(() => fly(desk, "main", byId[desk].color), instant ? 0 : 4200);
    }
  } else {
    bubble(desk, "📤 nộp báo cáo", 2500);
    goReport(desk, false);
  }
}
function handle(e) {
  if (e.history) instant = true;
  switch (e.ev) {
    case "Reset": reset(); setMode(e.mode); break;
    case "HistoryEnd": instant = false; for (const id in ui) if (ui[id].state !== "working") setState(id, "idle"); break;
    case "DemoEnd": post("tool", { desk: "main", t: Date.now() / 1000, body: "— hết demo —" }); break;
    case "UserPromptSubmit":
      if (e.from_agent) break;
      post("user", { desk: "user", t: e.t, to: "Claude chính", body: e.text });
      bubble("user", "💬 " + short(e.text, 70), 5000); fly("user", "main", byId.user.color);
      ui.main.task = short(e.text, 60); setState("main", "working");
      break;
    case "PreToolUse": {
      const desk = e.agent_id ? (agents[e.agent_id]?.desk || deskOf(e.agent_type)) : "main";
      if (e.tool === "Agent" || e.tool === "Task") {
        pending.push({ to: e.to, task: e.task, text: e.text, t: e.t });
        bubble(desk, "📨 giao việc → " + e.to);
        setTimeout(() => {
          const i = pending.findIndex(p => p.t === e.t && p.to === e.to);
          if (i >= 0) { pending.splice(i, 1); post("warn", { desk: "main", t: e.t, body: `Không giao được: chưa có agent “${e.to}” trong phiên này.` }); }
        }, instant ? 0 : 6000);
        break;
      }
      if (e.tool === "SubagentHandback") {
        const a = agents[e.agent_id] || { desk, type: e.agent_type };
        a.reported = true; report(a.desk, e.text, e.t, a.type); break;
      }
      stats.tools++;
      const u = ui[desk]; u.tools++;
      const name = e.tool.replace(/^mcp__[^_]+(__)?/, "").replace(/^ccd_turn__/, "");
      u.last = `${name}: ${e.text || ""}`; u.typeBoost = 1.5;
      setState(desk, "working");
      bubble(desk, `${toolIcon(name)} ${name}: ${short(e.text, 60)}`);
      post("tool", { desk, t: e.t, who: desk === "other" ? e.agent_type : undefined, body: `${name}  ${short(e.text, 140)}` });
      break;
    }
    case "SubagentStart": {
      const type = e.agent_type || "general-purpose", desk = deskOf(type);
      let i = pending.findIndex(p => p.to === type); if (i < 0) i = 0;
      const job = pending.splice(i, 1)[0] || { task: "", text: "" };
      agents[e.agent_id] = { type, desk, reported: false };
      stats.deleg++;
      const u = ui[desk]; u.tasks++; u.task = job.task || type; u.type = type;
      if (desk === "other") u.ch.tag.querySelector("span").textContent = type;
      post("deleg", { desk: "main", t: e.t, to: desk === "other" ? type : byId[desk].label, task: job.task, body: short(job.text, 400) });
      fly("main", desk, byId.main.color);
      if (instant) setState(desk, "working");
      else setTimeout(() => { setState(desk, "working"); bubble(desk, "📩 nhận việc: " + (job.task || type)); }, 1300);
      planMark(type, "doing");
      break;
    }
    case "PostToolUse":
      if (e.async) { const a = agents[e.launched]; if (a && e.model) ui[a.desk].model = e.model; break; }
      if (e.text) {
        const desk = deskOf(e.to), a = Object.values(agents).find(x => x.desk === desk && !x.reported);
        if (a) a.reported = true;
        report(desk, e.text, e.t, e.to);
      }
      break;
    case "SubagentStop": {
      const a = agents[e.agent_id]; if (!a) break;
      if (!a.reported && e.text) { a.reported = true; report(a.desk, e.text, e.t, a.type); }
      else if (ui[a.desk].state === "working") setState(a.desk, "done", instant ? 0 : 6000);
      break;
    }
    case "Stop": setState("main", "idle"); bubble("main", "☕ xong lượt, chờ bạn", 4000); break;
  }
  if (e.history) instant = false;
}

// ---------------------------------------------------------------- camera
const VIEWS = {
  overview: { pos: [10, 19, 25], target: [0, 0, 0] },
  top: { pos: [0.5, 30, 2], target: [0, 0, 0] },
  boss: { pos: [-1.5, 6, 6], target: [-7, 1, 0] },
  board: { pos: [0, 4.5, 2.5], target: [0, 1.8, -7.5] },
};
let camGoal = null, follow = null, lastUser = -1e9, auto = false;
function setView(name) {
  const v = VIEWS[name]; follow = null;
  camGoal = { pos: new THREE.Vector3(...v.pos), target: new THREE.Vector3(...v.target) };
  document.querySelectorAll(".views button").forEach(b => b.classList.toggle("on", b.dataset.view === name));
}
function focusAgent(id) {
  follow = id; lastUser = performance.now();
  Object.values(ui).forEach(u => u.ch.tag.classList.toggle("sel", u.a.id === id));
  document.querySelectorAll(".views button").forEach(b => b.classList.remove("on"));
}
document.querySelectorAll(".views button").forEach(b => b.addEventListener("click", () => { setView(b.dataset.view); lastUser = performance.now(); }));
controls.addEventListener("start", () => { lastUser = performance.now(); camGoal = null; });
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
renderer.domElement.addEventListener("click", ev => {
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(Object.values(ui).map(u => u.ch.hit))[0];
  if (hit) focusAgent(hit.object.userData.id);
  else { follow = null; Object.values(ui).forEach(u => u.ch.tag.classList.remove("sel")); }
});
const setAuto = on => { auto = on; $("#autoBtn").classList.toggle("on", on); };
$("#autoBtn").addEventListener("click", () => setAuto(!auto));
function director(dt, now) {
  if (follow) {
    const p = ui[follow].ch.root.position;
    controls.target.lerp(new THREE.Vector3(p.x, 1.2, p.z), 1 - Math.exp(-dt * 3));
    return;
  }
  if (camGoal) {
    const k = 1 - Math.exp(-dt * 2.5);
    camera.position.lerp(camGoal.pos, k); controls.target.lerp(camGoal.target, k);
    if (camera.position.distanceTo(camGoal.pos) < 0.05) camGoal = null;
    return;
  }
  if (!auto || now - lastUser < 15000) { controls.autoRotate = false; return; }
  const ids = workingIds().filter(k => k !== "main" && k !== "user");
  const goal = new THREE.Vector3();
  if (ids.length) { ids.forEach(k => goal.add(ui[k].ch.root.position)); goal.divideScalar(ids.length).setY(1); goal.lerp(new THREE.Vector3(0, 0, 0), 0.35); }
  controls.target.lerp(goal, 1 - Math.exp(-dt * 0.8));
  controls.autoRotate = true; controls.autoRotateSpeed = ids.length ? 0.25 : 0.5;
  const dist = camera.position.distanceTo(controls.target), want = ids.length ? 22 : 28;
  camera.position.sub(controls.target).multiplyScalar(1 + (want / dist - 1) * (1 - Math.exp(-dt * 0.5))).add(controls.target);
}

// ---------------------------------------------------------------- animation loop
const clock = new THREE.Clock();
const tmp = new THREE.Vector3();
function animate() {
  const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime, now = performance.now();
  for (const id in ui) {
    const u = ui[id], c = u.ch;
    let walking = false;
    if (u.path.length) {
      const target = u.path[0]; tmp.subVectors(target, c.root.position); tmp.y = 0;
      const d = tmp.length(), step = u.speed * dt;
      if (d <= step) { c.root.position.copy(target); u.path.shift(); if (!u.path.length) { const f = u.onArrive; u.onArrive = null; f?.(); } }
      else { c.root.position.addScaledVector(tmp.normalize(), step); u.faceTarget = Math.atan2(tmp.x, tmp.z); walking = true; }
    } else if (u.pause > 0) {
      u.pause -= dt; if (u.pause <= 0) { const f = u.afterPause; u.afterPause = null; f?.(); }
    }
    if (u.faceTarget !== undefined) {
      let dy = u.faceTarget - c.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      c.root.rotation.y += dy * (1 - Math.exp(-dt * 10));
    }
    const sit = u.sitting && !walking && !u.path.length;
    c.body.position.y = THREE.MathUtils.lerp(c.body.position.y, sit ? -0.3 : 0, 1 - Math.exp(-dt * 12));
    c.env.visible = u.carry;
    const working = u.state === "working" && sit;
    u.typeBoost = Math.max(0, u.typeBoost - dt);
    const typeSpeed = 14 + u.typeBoost * 10, ph = t * typeSpeed + id.length;
    c.legs.forEach((l, i) => {
      const goal = sit ? -Math.PI / 2 : walking ? Math.sin(t * 9 + i * Math.PI) * 0.55 : 0;
      l.rotation.x = THREE.MathUtils.lerp(l.rotation.x, goal, 1 - Math.exp(-dt * 14));
    });
    c.arms.forEach((ar, i) => {
      let goal = 0;
      if (u.carry && walking) goal = -1.2;
      else if (walking) goal = Math.sin(t * 9 + i * Math.PI + Math.PI) * 0.5;
      else if (working) goal = -1.15 + Math.sin(ph + i * 2.1) * 0.12;
      else if (u.pause > 0 && u.faceTarget === Math.PI) goal = i ? -2.2 + Math.sin(t * 6) * 0.25 : 0; // writing on board
      else if (sit) goal = -0.55;
      ar.rotation.x = THREE.MathUtils.lerp(ar.rotation.x, goal, 1 - Math.exp(-dt * 14));
    });
    c.headG.rotation.x = working ? Math.sin(t * 3 + id.length) * 0.06 + 0.12 : sit ? -0.05 + Math.sin(t * 0.8 + id.length) * 0.03 : 0;
    c.headG.rotation.y = !working && !walking ? Math.sin(t * 0.35 + id.length * 1.7) * 0.35 : 0;
    c.body.position.y += walking ? Math.abs(Math.sin(t * 9)) * 0.05 : 0;
    if (u.desk && u.state === "working") u.desk.screenM.emissiveIntensity = 0.75 + Math.sin(t * 7 + id.length) * 0.15;
  }
  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i]; f.t += dt / f.dur;
    if (f.t >= 1) { scene.remove(f.g); flights.splice(i, 1); continue; }
    f.g.position.copy(f.curve.getPoint(f.t)); f.g.rotation.y = t * 4;
  }
  director(dt, now);
  controls.update(dt);
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  requestAnimationFrame(animate);
}

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h); labelRenderer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);

// ---------------------------------------------------------------- page controls
const params = new URLSearchParams(location.search);
const demo = params.get("demo") === "1";
const speedSel = $("#speed"); speedSel.value = params.get("speed") || "1";
const tvOn = on => {
  document.body.classList.toggle("tv", on);
  $("#tvBtn").textContent = on ? "Thoát ⛶" : "Màn hình lớn ⛶";
  const q = new URLSearchParams(location.search); on ? q.set("tv", "1") : q.delete("tv");
  history.replaceState(null, "", "?" + q.toString());
  if (on) setAuto(true);
};
const toggleTv = () => {
  const on = !document.body.classList.contains("tv"); tvOn(on);
  if (on && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  if (!on && document.fullscreenElement) document.exitFullscreen?.();
};
$("#tvBtn").addEventListener("click", toggleTv);
document.addEventListener("keydown", e => { if ((e.key === "f" || e.key === "F") && !e.target.closest("input,select")) toggleTv(); });
speedSel.addEventListener("change", () => { location.search = `?demo=1&speed=${speedSel.value}` + (document.body.classList.contains("tv") ? "&tv=1" : ""); });
let cursorTimer = 0;
document.addEventListener("mousemove", () => {
  document.body.classList.remove("idle-cursor"); clearTimeout(cursorTimer);
  cursorTimer = setTimeout(() => document.body.classList.add("idle-cursor"), 3000);
});
function setMode(m) {
  const n = $("#mode"); n.className = "mode " + m;
  n.querySelector("span").textContent = m === "live" ? "TRỰC TIẾP" : "DEMO";
  if ($("#demoBtn")) $("#demoBtn").hidden = m === "demo";
  if ($("#liveBtn")) $("#liveBtn").hidden = m !== "demo";
}
setInterval(() => {
  $("#clock").textContent = new Date().toLocaleTimeString("vi-VN", { hour12: false });
  for (const id in ui) if (ui[id].state === "working") renderTag(id);
  renderCards();
}, 1000);

camera.position.set(...VIEWS.overview.pos); controls.target.set(...VIEWS.overview.target);
if (params.get("tv") === "1") tvOn(true);
feed.innerHTML = EMPTY; drawBoard(); renderCards(); resize(); animate();

// Static hosting (GitHub Pages) has no server.py: replay the demo scenario in the browser, on a loop.
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function replayDemo() {
  const txt = await (await fetch("demo_events.jsonl")).text();
  const evs = txt.split("\n").filter(l => l.trim()).map(l => JSON.parse(l));
  const speed = Math.max(+speedSel.value || 1, 0.1);
  for (;;) {
    handle({ ev: "Reset", mode: "demo" });
    const t0 = evs[0].t, w0 = performance.now();
    for (const e of evs) {
      const wait = (e.t - t0) / speed * 1000 - (performance.now() - w0);
      if (wait > 0) await sleep(wait);
      try { handle({ ...e, t: Date.now() / 1000 }); } catch (err) { console.error(err, e); }
    }
    handle({ ev: "DemoEnd" });
    await sleep(12000);
  }
}
if (window.OFFICE_STATIC) {
  $("#liveBtn").remove(); $("#demoBtn").remove();
  replayDemo();
} else {
  const src = new EventSource(demo ? `/events?demo=1&speed=${speedSel.value}` : "/events");
  src.onmessage = m => { try { handle(JSON.parse(m.data)); } catch (err) { console.error(err, m.data); } };
  src.onerror = () => { const n = $("#mode"); n.className = "mode"; n.querySelector("span").textContent = "mất kết nối — thử lại…"; };
}

// ---------------------------------------------------------------- memory panel
const escH = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let memSig = "";
async function loadMemories() {
  const box = $("#mem");
  try {
    const txt = await (await fetch("memories.json", { cache: "no-store" })).text();
    if (txt === memSig) return;
    memSig = txt;
    const open = new Set([...box.querySelectorAll("details[open]")].map(d => d.dataset.f));
    const items = JSON.parse(txt).items;
    $(".memh").firstChild.textContent = `🧠 Bộ nhớ (${items.length}) `;
    box.innerHTML = items.length ? items.map(m => {
      const type = m.meta.type || "", name = m.meta.name || m.file.replace(/\.md$/, "");
      return `<details data-f="${escH(m.file)}"${open.has(m.file) ? " open" : ""}><summary>${type ? `<span class="mt ${escH(type)}">${escH(type)}</span>` : ""}${escH(name)}</summary>
        ${m.meta.description ? `<div class="md">${escH(m.meta.description)}</div>` : ""}<div class="mb">${escH(m.body)}</div></details>`;
    }).join("") : '<div class="nobody">Chưa có bộ nhớ nào.</div>';
  } catch (err) {
    box.innerHTML = '<div class="nobody">Không đọc được bộ nhớ.</div>';
  }
}
loadMemories(); setInterval(loadMemories, 30000);
window.__office = { ui, handle }; // for debugging in the console
