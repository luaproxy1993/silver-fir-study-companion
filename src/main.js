import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { COLORS, DEFAULT_VIEW } from "./config.js";
import { createMaterials } from "./materials.js";
import { buildRoom } from "./room.js";
import { makeStarryBackdrop, makeFloatingPlinthGlow } from "./backdrop.js";
import { buildFurniture } from "./furniture.js";
import { setupLighting } from "./lighting.js";
import { makeStarryExterior } from "./exterior.js";
import { makeWindowPortal, createPortalTarget, renderExteriorToPortal } from "./portal.js";
import { createAtmosphere, wrapGtaoHideNoAO } from "./atmosphere.js";
import { makeNpc, whenNpcReady } from "./npc.js";
import { createStudyDialogue } from "./dialogue-modal.js";
import { mountLofiPlayer } from "./music.js";
import { initXhsEnv } from "./xhs-env.js";

const bootFallback = document.getElementById("boot-fallback");

// Top discreet study badge
const studyBadge = document.createElement("div");
studyBadge.id = "study-badge";
const studyPill = document.createElement("span");
studyPill.className = "study-badge-pill";
studyPill.textContent = "银杉书斋 · 点击艾薇大小姐自习陪伴";
studyBadge.appendChild(studyPill);
document.body.appendChild(studyBadge);

// Tooltip & Bottom HUD (Lofi Radio + Summon Ivy Ashford)
const tooltip = document.createElement("div");
tooltip.id = "npc-tooltip";
tooltip.textContent = "点击与艾薇大小姐对话";
document.body.appendChild(tooltip);

const bottomHud = document.createElement("div");
bottomHud.id = "bottom-hud";
document.body.appendChild(bottomHud);

const lofi = mountLofiPlayer(bottomHud);

const summonBtn = document.createElement("button");
summonBtn.id = "summon-btn";
summonBtn.type = "button";
const dotSpan = document.createElement("span");
dotSpan.className = "dot";
const labelSpan = document.createElement("span");
labelSpan.textContent = "唤出艾薇大小姐";
summonBtn.appendChild(dotSpan);
summonBtn.appendChild(labelSpan);
bottomHud.appendChild(summonBtn);

let lastT = 0;
let npcHover = false;
let npc = null;

const dialogue = createStudyDialogue({
  onOpen() {
    setHover(false);
    if (npc && npc.userData && npc.userData.setPaused) {
      npc.userData.setPaused(true, lastT);
    }
  },
  onClose() {
    if (npc && npc.userData && npc.userData.setPaused) {
      npc.userData.setPaused(false, lastT);
    }
  },
});

summonBtn.addEventListener("click", function () {
  dialogue.open();
});

initXhsEnv().then(function () {
  dialogue.syncHistory();
});

function setHover(on) {
  if (on === npcHover) return;
  npcHover = on;
  if (npc && npc.userData && npc.userData.setHover) {
    npc.userData.setHover(on);
  }
  if (canvas) canvas.style.cursor = on ? "pointer" : "";
  if (on) tooltip.classList.add("on");
  else tooltip.classList.remove("on");
}

// Create WebGL 3D Silver-Fir Study with context-loss & non-WebGL fallback
const canvas = document.createElement("canvas");
canvas.id = "study-canvas";
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", "银杉庄园雨夜烛光书房 3D 场景");
document.body.insertBefore(canvas, document.body.firstChild);

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    stencil: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
} catch (e) {
  renderer = null;
}

if (!renderer) {
  if (bootFallback) {
    const sub = bootFallback.querySelector(".boot-sub");
    if (sub) sub.textContent = "当前设备暂不支持 3D 渲染，可点击右下角直接与艾薇大小姐对话";
  }
} else {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 120);
  let azimuthOffset = 0;

  function applyCamera(w, h) {
    const target = DEFAULT_VIEW.target;
    const azimuth = DEFAULT_VIEW.azimuth + azimuthOffset;
    const elevation = DEFAULT_VIEW.elevation;
    const distance = DEFAULT_VIEW.distance;
    const frustum = DEFAULT_VIEW.frustum;
    const aspect = Math.max(0.25, w / Math.max(1, h));
    const minWorldWidth = 8.6;
    const effectiveFrustum = Math.max(frustum, minWorldWidth / aspect);
    camera.left = (-effectiveFrustum * aspect) / 2;
    camera.right = (effectiveFrustum * aspect) / 2;
    camera.top = effectiveFrustum / 2;
    camera.bottom = -effectiveFrustum / 2;
    camera.position.set(
      target[0] + distance * Math.cos(elevation) * Math.sin(azimuth),
      target[1] + distance * Math.sin(elevation),
      target[2] + distance * Math.cos(elevation) * Math.cos(azimuth),
    );
    camera.lookAt(target[0], target[1], target[2]);
    camera.updateProjectionMatrix();
  }
  applyCamera(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.bg);

  const mats = createMaterials();
  const room = buildRoom(mats);
  scene.add(room);

  const furniture = buildFurniture(mats);
  scene.add(furniture);

  const backdrop = makeStarryBackdrop();
  scene.add(backdrop);

  const plinthGlow = makeFloatingPlinthGlow();
  scene.add(plinthGlow);

  const lights = setupLighting(scene);

  const exterior = makeStarryExterior();
  const portalRT = createPortalTarget(1024, 1120);
  const portal = makeWindowPortal(portalRT);
  scene.add(portal);

  const atmosphere = createAtmosphere({ dir: lights.dir, winCenter: lights.winCenter });
  scene.add(atmosphere);

  npc = makeNpc({ azimuth: DEFAULT_VIEW.azimuth });
  scene.add(npc);

  const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
    type: THREE.HalfFloatType,
    samples: 4,
    stencilBuffer: true,
    depthBuffer: true,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));

  const pr = renderer.getPixelRatio();
  const gtao = new GTAOPass(scene, camera, window.innerWidth * pr, window.innerHeight * pr);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.72;
  gtao.updateGtaoMaterial({
    radius: 0.32,
    distanceExponent: 1.4,
    thickness: 0.9,
    scale: 1.05,
    samples: 16,
    distanceFallOff: 1.0,
    screenSpaceRadius: false,
  });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 16 });
  wrapGtaoHideNoAO(gtao, scene);
  composer.addPass(gtao);

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.34,
    0.52,
    0.88,
  );
  composer.addPass(bloom);

  const grade = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      vig: { value: 0.24 },
    },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader:
      "uniform sampler2D tDiffuse; uniform float vig; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = (vUv - 0.5) * vec2(1.22, 1.0); float v = 1.0 - vig * smoothstep(0.30, 0.92, length(d)); gl_FragColor = vec4(c.rgb * v, c.a); }",
  });
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();

  function hitNpc(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -(((clientY - rect.top) / rect.height) * 2 - 1),
    );
    raycaster.setFromCamera(pointer, camera);
    scene.updateMatrixWorld();
    return npc.userData.hitTest(raycaster.ray);
  }

  let tapStart = null;
  let dragging = false;
  let dragLastX = 0;

  canvas.addEventListener("pointerdown", function (e) {
    if (dialogue.isOpen) return;
    tapStart = { x: e.clientX, y: e.clientY };
    dragging = true;
    dragLastX = e.clientX;
  });

  canvas.addEventListener("pointermove", function (e) {
    if (dialogue.isOpen) return;
    if (dragging) {
      const dx = e.clientX - dragLastX;
      dragLastX = e.clientX;
      azimuthOffset = Math.max(-0.42, Math.min(0.42, azimuthOffset - dx * 0.0032));
      applyCamera(window.innerWidth, window.innerHeight);
      return;
    }
    if (e.pointerType !== "touch") {
      setHover(hitNpc(e.clientX, e.clientY));
    }
  });

  canvas.addEventListener("pointerleave", function () {
    dragging = false;
    setHover(false);
  });

  canvas.addEventListener("pointerup", function (e) {
    dragging = false;
    if (dialogue.isOpen || !tapStart) return;
    const dist = Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y);
    tapStart = null;
    if (dist < 14 && hitNpc(e.clientX, e.clientY)) {
      dialogue.open();
    }
  });

  window.addEventListener("resize", function () {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    applyCamera(w, h);
    composer.setSize(w, h);
    backdrop.userData.resize(w, h);
  });

  let rafId = 0;
  let contextLost = false;
  const t0 = performance.now();

  canvas.addEventListener("webglcontextlost", function (e) {
    e.preventDefault();
    contextLost = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (bootFallback) {
      bootFallback.classList.remove("is-hidden");
      const sub = bootFallback.querySelector(".boot-sub");
      if (sub) sub.textContent = "3D 画布已暂停，可点击右下角继续与艾薇大小姐对话";
    }
  });

  canvas.addEventListener("webglcontextrestored", function () {
    contextLost = false;
    if (bootFallback) bootFallback.classList.add("is-hidden");
    scheduleFrame();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (!contextLost) {
      scheduleFrame();
    }
  });

  function scheduleFrame() {
    if (!rafId && !document.hidden && !contextLost) {
      rafId = requestAnimationFrame(animate);
    }
  }

  let firstFrameDone = false;
  function animate(now) {
    rafId = 0;
    if (document.hidden || contextLost) return;
    const t = (now - t0) / 1000;
    lastT = t;

    backdrop.userData.update(t);
    furniture.userData.update(t);
    lights.update(t);
    exterior.update(t);
    atmosphere.userData.update(t);
    npc.userData.update(t, camera);

    if (npcHover && !dialogue.isOpen) {
      const sp = npc.userData.getScreenPos(camera, canvas, 1.82);
      tooltip.style.left = sp.x + "px";
      tooltip.style.top = sp.y + "px";
    }

    renderExteriorToPortal(renderer, portalRT, exterior);
    composer.render();

    if (!firstFrameDone) {
      firstFrameDone = true;
      if (bootFallback) bootFallback.classList.add("is-hidden");
    }

    scheduleFrame();
  }

  whenNpcReady().then(function () {
    window.__study = {
      getNpcScreenPos: function () { return npc.userData.getScreenPos(camera, canvas, 0.92); },
      dialogue: dialogue,
      lofi: lofi,
      npc: npc,
    };
    scheduleFrame();
  });
}
