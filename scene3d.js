/*
  scene3d.js: one three.js scene behind the whole page. Each section owns an
  object; the object follows its section as the page scrolls and turns slowly.
  The words stay in HTML on top of it: nothing here is text, and the page reads
  completely without it.

  Adapted from the hero stone in Leo's starter (MIT, see LICENSE): same
  renderer, palette reading and lifecycle rules, extended to a scroll-driven
  scene. Loaded only when WebGL works and reduced motion is off.
*/
import {
  WebGLRenderer, Scene, PerspectiveCamera, IcosahedronGeometry, TorusKnotGeometry,
  BoxGeometry, OctahedronGeometry, TorusGeometry, PlaneGeometry,
  MeshStandardMaterial, Mesh, EdgesGeometry, LineSegments, LineBasicMaterial,
  AmbientLight, DirectionalLight, Group, Color, MathUtils,
  BufferGeometry, Float32BufferAttribute, Points, PointsMaterial
} from "./vendor/three/three.module.js";

function cssColor(value) {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return (r << 16) | (g << 8) | b;
}

function readPalette() {
  const s = getComputedStyle(document.documentElement);
  return {
    accent: cssColor(s.getPropertyValue("--accent").trim()),
    ink: cssColor(s.getPropertyValue("--ink").trim()),
    bg: cssColor(s.getPropertyValue("--bg").trim())
  };
}

/* Each entry: the section it belongs to and the shape it carries. */
function buildShape(kind, material, edgeMaterial) {
  let geo;
  switch (kind) {
    case "knot":
      geo = new TorusKnotGeometry(0.9, 0.26, 96, 14, 2, 3);
      break;
    case "boxes":
      geo = new BoxGeometry(1.35, 1.35, 1.35, 1, 1, 1);
      break;
    case "octa":
      geo = new OctahedronGeometry(1.25, 0);
      break;
    case "ring":
      geo = new TorusGeometry(1.05, 0.3, 20, 48);
      break;
    case "plane":
      geo = new PlaneGeometry(1.9, 1.9, 6, 6);
      break;
    default:
      geo = new IcosahedronGeometry(1.45, 1);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const k = 1 + Math.sin(x * 7.1 + y * 3.7 + z * 5.3) * 0.06;
        pos.setXYZ(i, x * k, y * k, z * k);
      }
      geo.computeVertexNormals();
  }
  const group = new Group();
  const mesh = new Mesh(geo, material.clone());
  mesh.material.flatShading = true;
  mesh.material.transparent = true;
  group.add(mesh);
  const edges = new LineSegments(new EdgesGeometry(geo, 24), edgeMaterial.clone());
  edges.scale.setScalar(1.002);
  group.add(edges);
  return { group, mesh, edges };
}

export function startScene(canvasHost, { sections, onReady } = {}) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setClearAlpha(0);
  canvasHost.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(0, 0, 7.6);

  const stoneMat = new MeshStandardMaterial({ flatShading: true, roughness: 0.52, metalness: 0.12 });
  const edgeMat = new LineBasicMaterial({ transparent: true, opacity: 0.32 });

  const kinds = []; /* the new design keeps only the starfield: no floating shapes */
  const items = sections.map((section, i) => {
    const built = buildShape(kinds[i % kinds.length], stoneMat, edgeMat);
    scene.add(built.group);
    return Object.assign({ section, offset: 0, phase: i * 1.7, active: 0 }, built);
  });

  /* A quiet starfield far behind everything: depth at almost no cost. */
  const starCount = 700;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 34;
    starPos[i * 3 + 1] = (Math.random() - 0.5) * 34;
    starPos[i * 3 + 2] = -8 - Math.random() * 18;
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute("position", new Float32BufferAttribute(starPos, 3));
  const starMat = new PointsMaterial({ size: 0.055, transparent: true, opacity: 0.45, sizeAttenuation: true, depthWrite: false });
  starMat.color = new Color(readPalette().ink);
  const stars = new Points(starGeo, starMat);
  scene.add(stars);

  scene.add(new AmbientLight(0xffffff, 0.5));
  const key = new DirectionalLight(0xffffff, 2.2);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rim = new DirectionalLight(0xffffff, 0.9);
  rim.position.set(-4, -2, -3);
  scene.add(rim);

  function applyPalette() {
    const p = readPalette();
    items.forEach((it) => {
      it.mesh.material.color = new Color(p.accent);
      it.edges.material.color = new Color(p.ink);
    });
    if (typeof starMat !== "undefined") starMat.color = new Color(p.ink);
    rim.color = new Color(p.accent);
  }
  applyPalette();
  new MutationObserver(applyPalette).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-lang"] });

  const narrow = window.matchMedia("(max-width: 820px)");

  function measure() {
    const vh = window.innerHeight;
    items.forEach((it) => {
      const r = it.section.getBoundingClientRect();
      it.offset = r.top + window.scrollY + r.height / 2;
    });
    camera.aspect = window.innerWidth / vh;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, vh, false);
  }
  measure();
  new ResizeObserver(measure).observe(document.body);
  window.addEventListener("resize", measure);

  let scroll = window.scrollY;
  window.addEventListener("scroll", () => { scroll = window.scrollY; }, { passive: true });

  const target = { x: 0, y: 0 };
  const current = { x: 0, y: 0 };
  window.addEventListener("pointermove", (e) => {
    target.x = (e.clientX / window.innerWidth) * 2 - 1;
    target.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  let running = false;
  let last = performance.now();
  let spin = 0;

  function frame(now) {
    if (!running) return;
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
    last = now;
    const vh = window.innerHeight;
    current.x += (target.x - current.x) * 0.04;
    current.y += (target.y - current.y) * 0.04;
    spin += dt;
    stars.rotation.y = spin * 0.02;

    const phone = narrow.matches;
    const side = phone ? 0.8 : 2.35;

    items.forEach((it) => {
      // -1 when the section is a screen below the fold, 0 when centred, 1 above.
      const p = (it.offset - scroll - vh / 2) / vh;
      const near = Math.max(0, 1 - Math.abs(p) * 0.95);
      it.active = near;
      const g = it.group;
      g.visible = near > 0.02;
      g.position.set(
        side + current.x * 0.28,
        -p * vh / 120 + current.y * 0.16,
        -1.6 - Math.abs(p) * 2.2
      );
      g.rotation.y = spin * 0.16 + it.phase + p * 1.1;
      g.rotation.x = 0.25 + Math.sin(spin * 0.4 + it.phase) * 0.12;
      g.scale.setScalar((phone ? 0.44 : 0.92) * (0.55 + near * 0.55));
      const o = near * (phone ? 0.24 : 0.46);
      it.mesh.material.opacity = o;
      it.edges.material.opacity = o * 0.55;
    });

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  function setRunning(on) {
    if (on === running) return;
    running = on;
    if (on) { last = performance.now(); requestAnimationFrame(frame); }
  }

  document.addEventListener("visibilitychange", () => setRunning(!document.hidden));
  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    setRunning(false);
    canvasHost.classList.remove("has-3d");
  });

  renderer.render(scene, camera);
  canvasHost.classList.add("has-3d");
  setRunning(true);
  if (onReady) onReady();
}
