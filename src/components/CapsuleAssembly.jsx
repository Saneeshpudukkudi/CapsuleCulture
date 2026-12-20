import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };

export default function CapsuleAssembly({ progress, reducedMotion }) {
  const mount = useRef(null);
  const progressRef = useRef(progress);
  const requestFrame = useRef(null);
  useEffect(() => {
    progressRef.current = progress;
    requestFrame.current?.();
  }, [progress]);

  useEffect(() => {
    const host = mount.current;
    if (!host) return;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
    catch { host.classList.add('webgl-fallback'); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.7;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.classList.remove('webgl-fallback');
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
    const focus = new THREE.Vector3(0, 1.65, .75);
    camera.position.set(10, 7.4, 16);
    camera.lookAt(focus);
    const ambient = new THREE.HemisphereLight(0xe7f3f2, 0x544632, 2.5);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffffff, 3.6);
    sun.position.set(-4, 10, 8); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -10; sun.shadow.camera.right = 10; sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
    sun.shadow.bias = -.0003; scene.add(sun);
    const rim = new THREE.DirectionalLight(0xa8d9cc, 2.4);
    rim.position.set(6, 5, -7); scene.add(rim);
    const root = new THREE.Group(); scene.add(root);

    const material = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .1, transparent: true, ...opts });
    const steel = material(0x657370, { roughness: .3, metalness: .7 });
    const floorMat = material(0xb28859, { roughness: .7 });
    const cream = material(0xe6dfce, { roughness: .44, metalness: .18 });
    const dark = material(0x1a302d, { roughness: .32, metalness: .55 });
    const wood = material(0x916948, { roughness: .67 });
    const glass = material(0x639da2, { roughness: .09, metalness: .18, opacity: .38, depthWrite: false, side: THREE.FrontSide });
    const glow = new THREE.MeshStandardMaterial({ color: 0xffd89c, emissive: 0xf8a94b, emissiveIntensity: 1.8, transparent: true });
    const stages = Array.from({ length: 7 }, () => []);
    const add = (geometry, mat, stage, x, y, z, opts = {}) => {
      const mesh = new THREE.Mesh(geometry, mat.clone());
      mesh.position.set(x, y, z);
      mesh.castShadow = !opts.noShadow; mesh.receiveShadow = true;
      root.add(mesh); stages[stage].push({ mesh, targetY: y, baseOpacity: mesh.material.opacity });
      return mesh;
    };
    const box = (stage, x, y, z, w, h, d, mat) => add(new THREE.BoxGeometry(w, h, d), mat, stage, x, y, z);
    const rod = (stage, a, b, radius, mat) => {
      const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), delta = end.clone().sub(start);
      const mesh = add(new THREE.CylinderGeometry(radius, radius, delta.length(), 8), mat, stage, ...start.clone().add(end).multiplyScalar(.5).toArray());
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    };
    // 20 ft × 10 ft × 8 ft: the long elevation is twice as wide as the depth.
    const W = 7.2, D = 3.6, Y = .55, H = 2.88, R = .85;
    // One circular profile for the steel frame, skin, seals and glass.
    // Positive offsets expand the profile without moving the corner centres.
    const outline = (offset = 0) => {
      const s = new THREE.Shape(), x = W / 2 - R;
      const bottom = Y + R, top = Y + H - R, r = R + offset;
      const quarter = Math.PI / 2;
      s.absarc(x, bottom, r, -quarter, 0);
      s.absarc(x, top, r, 0, quarter);
      s.absarc(-x, top, r, quarter, Math.PI);
      s.absarc(-x, bottom, r, Math.PI, 3 * quarter);
      s.closePath();
      return s;
    };
    const band = (outer, inner, depth) => {
      const profile = outline(outer);
      profile.holes.push(outline(inner));
      return new THREE.ExtrudeGeometry(profile, {
        depth, curveSegments: 16, bevelEnabled: false,
      });
    };
    const face = (stage, offset, z, mat) =>
      add(new THREE.ShapeGeometry(outline(offset), 16), mat, stage, 0, 0, z, { noShadow: true });
    // Ground and foundation
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .15 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -.035; ground.receiveShadow = true; scene.add(ground);
    for (const x of [-2.7, 0, 2.7]) for (const z of [-1.24, 1.24]) {
      box(0, x, .28, z, .24, .45, .24, steel);
      box(0, x, .045, z, .58, .09, .58, dark);
    }
    for (const z of [-1.24,1.24]) box(0,0,.49,z,5.7,.12,.2,dark);
    // Long rounded elevation, with matching structural curves at both ends.
    for (const y of [Y,Y+H]) {
      for (const z of [-D/2,D/2]) rod(1,[-W/2+R,y,z],[W/2-R,y,z],.055,steel);
    }
    for (const z of [-D/2,D/2]) {
      for (const x of [-W/2,W/2]) rod(1,[x,Y+R,z],[x,Y+H-R,z],.055,steel);
      for (const [cx,cy,start,end] of [[W/2-R,Y+R,-Math.PI/2,0],[W/2-R,Y+H-R,0,Math.PI/2],[-W/2+R,Y+H-R,Math.PI/2,Math.PI],[-W/2+R,Y+R,Math.PI,3*Math.PI/2]]) {
        const pts = Array.from({length:9},(_,i)=>new THREE.Vector3(cx+R*Math.cos(start+(end-start)*i/8),cy+R*Math.sin(start+(end-start)*i/8),z));
        add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),12,.055,8,false),steel,1,0,0,0);
      }
    }
    for (const x of [-2,0,2]) {
      for (const z of [-D/2,D/2]) rod(1,[x,Y,z],[x,Y+H,z],.034,steel);
    }
    for (const x of [-W/2+R,W/2-R]) for (const y of [Y,Y+H]) rod(1,[x,y,-D/2],[x,y,D/2],.05,steel);
    // The subfloor extends under the full interior, inside the curved shell.
    box(2,0,Y+.105,0,W-1.25,.11,D-.04,floorMat);
    face(2,-.055,-D/2+.06,cream);
    const front = D/2;
    face(3,-.135,front+.068,glass);
    add(band(.01,-.16,.065),dark,3,0,0,front+.03);
    for (const x of [-2,0,2]) box(3,x,Y+H/2,front+.09,.09,H-.28,.065,dark);
    // Interior: cabinetry, sofa, bed, lighting
    box(4,-2,Y+.46,-1.08,1.4,.73,.65,wood);
    box(4,-2,Y+.85,-1.08,1.45,.08,.7,floorMat);
    box(4,1.7,Y+.41,-.9,1.55,.5,1.25,dark);
    box(4,1.7,Y+.74,-1.46,1.55,.42,.2,cream);
    box(4,1.7,Y+.72,-.9,1.4,.13,1.1,cream);
    for (const x of [1.35,2.05]) box(4,x,Y+.85,-1.23,.57,.14,.28,floorMat);
    for (const x of [-2.35,-1.65]) {
      box(4,x,Y+.49,-.747,.665,.64,.023,floorMat);
      box(4,x,Y+.68,-.72,.18,.025,.026,dark);
    }
    box(4,-.25,Y+.41,.37,1.4,.16,.7,wood);
    box(4,-.25,Y+.24,.37,.82,.19,.43,wood);
    for (const x of [-2,0,2]) box(4,x,Y+H-.16,0,.8,.018,.035,glow);
    // A hollow, continuous extrusion closes both sides and the underside.
    // The steel tubes sit inside the wall instead of poking through the roof.
    add(band(.082,-.075,D+.18),cream,5,0,0,-front-.09);
    add(band(.088,-.085,.055),dark,5,0,0,-front-.12);
    box(5,0,Y+H+.095,0,W-2*R-.34,.028,D-.36,dark);
    for (let i=-3;i<=3;i++) box(5,i*.65,Y+H+.114,0,.018,.012,D-.4,steel);
    // Front fascia, recessed seal and a full-height timber privacy panel.
    add(band(.083,-.105,.11),cream,6,0,0,front+.09);
    add(band(-.105,-.165,.055),dark,6,0,0,front+.096);
    box(6,-2.4,Y+H/2,front+.106,.75,H-.32,.064,wood);
    for (let i=0;i<6;i++) {
      box(6,-2.72+i*.12,Y+H/2,front+.15,.072,H-.34,.032,floorMat);
    }
    // The door meets the existing mullions and threshold.
    for (const x of [.09,1.91]) box(6,x,Y+H/2,front+.14,.06,H-.31,.06,dark);
    for (const y of [Y+.19,Y+H-.19]) box(6,1,y,front+.14,1.82,.065,.06,dark);
    box(6,1.76,Y+1.36,front+.205,.036,.39,.045,dark);
    box(6,.3,Y+H-.135,front+.159,4.85,.023,.018,glow);
    // Recessed ventilation grille on the solid end wall.
    box(6,W/2+.086,Y+H/2,-.98,.018,.62,.94,dark);
    for (let i=-3;i<=3;i++) box(6,W/2+.107,Y+H/2+i*.075,-.98,.03,.022,.85,steel);
    // Deck and finishing details
    for (const x of [-2.32,0,2.32]) for (const z of [front+.36,front+1.83]) {
      box(6,x,.2,z,.17,.4,.17,dark);
    }
    box(6,0,.395,front+1.17,5.3,.14,1.98,wood);
    for (let i=0;i<15;i++) box(6,(i-7)*.35,.48,front+1.17,.339,.04,1.98,floorMat);
    box(6,1,.165,front+2.35,2.28,.33,.4,wood);
    box(6,1,.08,front+2.73,2.28,.16,.39,wood);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.4,.012,4,80), new THREE.MeshBasicMaterial({ color: 0x9bbdb2, transparent: true, opacity: .35 }));
    ring.rotation.x = Math.PI/2; ring.position.y = -.01; scene.add(ring);

    let frame;
    let shown = progressRef.current;
    let lastFrame = performance.now();
    function schedule() {
      if (frame == null) frame = requestAnimationFrame(render);
    }
    requestFrame.current = schedule;
    const resize = () => {
      const w=host.clientWidth, h=host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w,h,false);
      camera.aspect=w/h;
      // Leave room for the deck, the rounded ends and the caption on tall screens.
      const reserved = h < 300 ? 86 : h < 500 ? 120 : 162;
      const height = Math.max(6.1 * h / Math.max(90, h - reserved), 10.65 / camera.aspect);
      // Centre the silhouette including the near steps, which project below the floor.
      camera.setViewOffset(w, h, w * .015, h * .85 / height, w, h);
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / (2 * camera.position.distanceTo(focus))));
      camera.updateProjectionMatrix();
      schedule();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    function render(now) {
      frame = null;
      const target = clamp(progressRef.current);
      const elapsed = Math.min(.06, Math.max(0, now - lastFrame) / 1000);
      lastFrame = now;
      shown += (target - shown) * (reducedMotion ? 1 : 1 - Math.exp(-elapsed * 12));
      if (Math.abs(target - shown) < .0005) shown = target;
      const stageFloat = shown * (stages.length - 1);
      stages.forEach((group, i) => {
        const visibility = i === 0 ? 1 : smooth((stageFloat - i + .92) / .86);
        group.forEach(({mesh,targetY,baseOpacity}) => {
          mesh.visible = visibility > .002;
          mesh.material.opacity = baseOpacity * visibility;
          mesh.material.transparent = mesh.material.opacity < 1;
          mesh.position.y = targetY + (1 - visibility) * (i === 5 ? .85 : i === 6 ? -.5 : .45);
        });
      });
      root.rotation.y = -.16 + shown * .19;
      renderer.render(scene,camera);
      if (shown !== target) schedule();
    }
    const lost = () => host.classList.add('webgl-fallback');
    const restored = () => { host.classList.remove('webgl-fallback'); schedule(); };
    renderer.domElement.addEventListener('webglcontextlost', lost);
    renderer.domElement.addEventListener('webglcontextrestored', restored);
    return () => {
      requestFrame.current = null;
      renderer.domElement.removeEventListener('webglcontextlost', lost);
      renderer.domElement.removeEventListener('webglcontextrestored', restored);
      cancelAnimationFrame(frame); observer.disconnect();
      scene.traverse(obj => { if (obj.geometry) obj.geometry.dispose(); if (obj.material) { if (Array.isArray(obj.material)) obj.material.forEach(m=>m.dispose()); else obj.material.dispose(); } });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, [reducedMotion]);
  return <div className="assembly-canvas" ref={mount} role="img" aria-label="Interactive 3D capsule assembled in stages as the page scrolls"><img className="fallback-image" src="/gallery-exterior2.jpg" alt="Capsule design concept"/></div>;
}
