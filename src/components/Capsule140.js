import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The front is +Z. The footprint is 14 × 10 ft. Details inside it are
// proportioned from the 140 sq ft walkthrough, not a fabrication drawing.
export const W = 5.04, D = 3.6, H = 2.68, Y = .56;
const R = .395, F = Y + .155, T = Y + H - .125, G = 1.51;
const half = W / 2, rear = -D / 2, front = D / 2, mid = Y + H / 2;
const clamp = THREE.MathUtils.clamp;
const ease = (a,b,v) => THREE.MathUtils.smoothstep(v,a,b);

function surface(w,h,paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  paint(canvas.getContext('2d'), w,h);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Fine, deterministic timber grain. No downloaded textures or video required.
function timber(planks = false) {
  return surface(512,512,(ctx,w,h) => {
    let seed = 111;
    const rand = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
    ctx.fillStyle = planks ? '#bf9b79' : '#ae8056'; ctx.fillRect(0,0,w,h);
    if (!planks) { ctx.translate(0,h); ctx.rotate(-Math.PI/2); }
    for (let i=0; i<3600; i++) {
      const y = rand()*h, x = rand()*w*1.5-w*.5;
      ctx.strokeStyle = rand()>.46 ? 'rgba(74,40,20,.08)' : 'rgba(255,247,228,.12)';
      ctx.lineWidth = rand()*1.2;
      ctx.beginPath(); ctx.moveTo(x,y);
      ctx.quadraticCurveTo(x+85,y+rand()*3-1.5,x+rand()*370,y+rand()*1.5);
      ctx.stroke();
    }
    if (!planks) return;
    ctx.strokeStyle = 'rgba(54,27,9,.57)';
    for (let row=0; row<14; row++) {
      const y = row*h/14;
      ctx.fillStyle = 'rgba(63,38,14,'+rand()*.09+')';
      ctx.fillRect(0,y,w,h/14);
      ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(w,y);
      for (let x=(row%3)*w/9; x<w; x+=w/3) {
        ctx.moveTo(x,y); ctx.lineTo(x,y+h/14);
      }
      ctx.stroke();
    }
  });
}

// Extrude the same profile used by the steel hoops. The profile is hollow
// so the ceiling, sill and both rounded sides join without capping the glass.
function outline(inset) {
  const shape = new THREE.Shape(), x = half - R, r = R - inset;
  const b = Y + R, t = Y + H - R, q = Math.PI / 2;
  shape.absarc(x,b,r,-q,0); shape.absarc(x,t,r,0,q);
  shape.absarc(-x,t,r,q,2*q); shape.absarc(-x,b,r,2*q,3*q);
  shape.closePath();
  return shape;
}

function extrusion(outer,inner,depth) {
  const contour = outline(outer);
  if (inner != null) contour.holes.push(outline(inner));
  return new THREE.ExtrudeGeometry(contour, {
    depth, curveSegments: 18, bevelEnabled: false,
  });
}

// Batch rigid parts by finish within each moving layer. A cabinet, for
// example, never needs a separate draw call for each of its handles.
function batch(group) {
  const parts = new Map();
  for (const mesh of group.children) {
    if (!mesh.isMesh) continue;
    if (!parts.has(mesh.material)) parts.set(mesh.material,[]);
    parts.get(mesh.material).push(mesh);
  }
  for (const [material, meshes] of parts) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map(mesh => {
      mesh.updateMatrix();
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
      geo.applyMatrix4(mesh.matrix);
      group.remove(mesh);
      if (geo !== mesh.geometry) mesh.geometry.dispose();
      return geo;
    });
    const merged = new THREE.Mesh(mergeGeometries(geometries),material);
    merged.castShadow = meshes[0].castShadow;
    merged.receiveShadow = meshes[0].receiveShadow;
    group.add(merged);
    geometries.forEach(g => g.dispose());
  }
}

export function makeCapsule(scene) {
  const solid = (color, options = {}) => new THREE.MeshStandardMaterial({
    color, roughness: .69, metalness: .025, ...options,
  });
  const steel = solid(0x596664,{metalness:.52, roughness:.34});
  const iron = solid(0x19212d,{metalness:.28, roughness:.4});
  const black = solid(0x10131a,{metalness:.17});
  const shell = solid(0xf5f8ff,{roughness:.38});
  const plaster = solid(0xf6eddf);
  const ivory = solid(0xfff4dd);
  const chrome = solid(0x909798,{metalness:.38,roughness:.2});
  const oak = solid(0xffffff,{map:timber()});
  const floor = solid(0xffffff,{map:timber(true)});
  const caramel = solid(0xa77a51);
  const curtain = solid(0xe9e3d6,{side:THREE.DoubleSide});
  const glass = solid(0x8eb7c9,{
    roughness:.14, metalness:.02, opacity:.115, transparent:true,
    side:THREE.DoubleSide, depthWrite:false,
  });
  glass.forceSinglePass = true;
  const led = new THREE.MeshBasicMaterial({color:0xfff2d9,toneMapped:false});
  const shade = new THREE.MeshBasicMaterial({map:surface(128,128,(ctx,w,h)=>{
    const grad=ctx.createRadialGradient(64,64,2,64,64,64);
    grad.addColorStop(0,'rgba(16,21,24,.6)'); grad.addColorStop(.58,'rgba(16,21,24,.32)');
    grad.addColorStop(1,'rgba(16,21,24,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  }),transparent:true,depthWrite:false,toneMapped:false});

  const layers = [];
  function layer(step, lift = 0, hideInPlan = false) {
    const group = new THREE.Group();
    layers.push({group,step,lift,hideInPlan});
    scene.add(group);
    return group;
  }
  const base = layer(0);
  const frame = layer(1,.45);
  const framingTop = layer(1,.45,true);
  const floorLayer = layer(2,.45);
  const windows = layer(3,.35);
  const lintel = layer(3,.35,true);
  const room = layer(4,.32);
  const body = layer(5,.85,true);
  const ceiling = layer(5,.85,true);
  const deck = layer(6,-.09);
  const cut = layer(null);
  const door = new THREE.Group();
  door.position.set(-.55,0,G+.028); windows.add(door);

  function add(group,mat,geometry,x,y,z) {
    const mesh = new THREE.Mesh(geometry,mat);
    mesh.position.set(x,y,z);
    mesh.castShadow = mat!==glass && mat!==led && mat!==shade && mat!==curtain;
    mesh.receiveShadow = mat!==led && mat!==shade;
    group.add(mesh);
    return mesh;
  }
  const box = (g,m,x,y,z,w,h,d,r=0) =>
    add(g,m,r ? new RoundedBoxGeometry(w,h,d,2,r) : new THREE.BoxGeometry(w,h,d),x,y,z);
  const cyl = (g,m,x,y,z,r,h) => add(g,m,new THREE.CylinderGeometry(r,r,h,24),x,y,z);
  function rod(g,m,a,b,r) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const along = end.clone().sub(start);
    const mesh = add(g,m,new THREE.CylinderGeometry(r,r,along.length(),10),...start.lerp(end,.5).toArray());
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),along.normalize());
  }
  const contact = (g,x,y,z,w,d) => {
    const mesh=add(g,shade,new THREE.PlaneGeometry(w,d),x,y,z);
    mesh.rotation.x = -Math.PI/2;
  };
  // Six feet, cross beams, then two curved steel hoops as in the original scroll.
  for (const x of [-2,0,2]) for (const z of [-1.28,1.28]) {
    box(base,iron,x,.275,z,.196,.48,.196,.012);
    box(base,steel,x,.04,z,.45,.08,.45,.014);
    contact(base,x,.003,z,.91,.91);
  }
  for (const z of [-1.28,1.28]) box(base,iron,0,.5,z,4.4,.12,.18);
  const backRail = rear+.068;
  for (const z of [backRail,G]) {
    const points = outline(0).getPoints(12);
    const path = new THREE.CatmullRomCurve3(
      points.slice(0,-1).map(p=>new THREE.Vector3(p.x,p.y,0)),true,'centripetal',
    );
    add(framingTop,steel,new THREE.TubeGeometry(path,144,.041,8,true),0,0,z);
    for (const x of [-1.34,-.55,.55,1.34]) {
      rod(framingTop,steel,[x,Y,z],[x,Y+H,z],.02);
    }
  }
  for (const x of [-half+R,half-R]) for (const y of [Y,Y+H]) {
    rod(y===Y ? frame : framingTop,steel,[x,y,backRail],[x,y,G],.043);
  }
  // Slab, warm plank finish and the solid rear wall.
  box(floorLayer,caramel,0,F-.068,-.062,4.61,.134,3.296);
  box(floorLayer,floor,0,F-.01,-.054,4.65,.02,3.29);
  add(floorLayer,plaster,extrusion(.01,null,.124),0,0,rear+.009);
  contact(floorLayer,0,.009,0,7.2,5.5);
  // Five panes, with an outward-swinging centre door. Leave the doorway empty.
  const lightHeight = T-F;
  const rails = [-2.18,-1.34,-.55,.55,1.34,2.18];
  for (const x of rails) box(windows,iron,x,(T+F)/2,G,.053,lightHeight,.075);
  for (let i=0; i<rails.length-1; i++) {
    if (i===2) continue;
    const x = (rails[i]+rails[i+1])/2;
    add(windows,glass,new THREE.PlaneGeometry(rails[i+1]-rails[i]-.03,lightHeight-.06),x,(T+F)/2,G+.008);
  }
  for (const y of [F+.031,T-.034]) box(y>T-.1?lintel:windows,iron,0,y,G,4.4,.068,.095);
  for (const x of [.025,1.065]) box(door,iron,x,(T+F)/2,0,.041,lightHeight-.094,.046);
  for (const y of [F+.074,T-.075]) box(door,iron,.545,y,0,1.077,.044,.046);
  add(door,glass,new THREE.PlaneGeometry(1.023,lightHeight-.18),.545,(T+F)/2,0);
  box(door,black,1.02,F+1.15,.049,.107,.285,.071,.012);
  box(door,chrome,1.02,F+1.165,.087,.078,.19,.008);
  for (let k=0;k<12;k++) box(door,iron,1+.02*(k%3),F+1.216-.032*Math.floor(k/3),.093,.011,.013,.005);
  rod(door,iron,[1.01,F+.87,-.057],[1.01,F+1.18,-.057],.017);

  // Inside, the bed runs left to right with the headboard against the left wall.
  const bed = solid(0x99918b), linen = solid(0x71949a), trim = solid(0xd3a389);
  const seam = solid(0x587983), fabric = solid(0xd0bba1), cushion = solid(0x9ead86);
  contact(room,-1.13,F+.004,-.60,3.45,2.78);
  contact(room,-1.09,F+.005,.293,3.46,.64);
  contact(room,-.015,F+.005,-.59,.62,2.6);
  box(room,bed,-1.145,F+.21,-.61,2.21,.418,1.8,.065);
  box(room,ivory,-1.14,F+.465,-.61,2.22,.20,1.81,.078);
  box(room,linen,-.99,F+.531,-.61,1.995,.256,1.85,.11);
  for (let k=0;k<7;k++) {
    const z=-1.38+k*.256;
    box(room,fabric,-2.244,F+.694,z,.147,1.23,.25,.05);
    if (k!==0) box(room,seam,-1.015,F+.66,z-.128,1.69,.003,.006);
  }
  for (const z of [-1.044,-.177]) {
    const pillow=box(room,ivory,-1.895,F+.693,z,.534,.193,.779,.092);
    pillow.rotation.z=-.14;
  }
  box(room,trim,-.427,F+.669,-.61,.426,.025,1.856,.012);
  for (const z of [-1.546,.326]) box(room,trim,-.427,F+.515,z,.425,.307,.023,.01);
  // Upholstered chair between the bed and the window.
  contact(room,-1.834,F+.005,.88,1.43,1.22);
  box(room,fabric,-1.84,F+.185,.845,.86,.329,.903,.085);
  box(room,fabric,-2.166,F+.55,.845,.241,.786,.872,.109);
  for (const z of [.445,1.245]) box(room,fabric,-1.854,F+.424,z,.808,.42,.138,.067);
  box(room,ivory,-1.73,F+.4,.845,.623,.203,.681,.096);
  box(room,cushion,-1.99,F+.676,.845,.183,.392,.374,.091).rotation.z=.133;
  // AC, wardrobe and the under-counter refrigerator on the back wall.
  box(room,shell,-1.154,T-.433,-1.524,.91,.324,.262,.052);
  for (let i=0; i<3; i++) box(room,iron,-1.154,T-.521+i*.023,-1.394,.806,.009,.008);
  box(room,steel,-.806,T-.39,-1.39,.093,.049,.009);
  contact(room,.512,F+.004,-1.374,1.38,1.03);
  box(room,caramel,.523,F+1.09,-1.365,.698,2.18,.571);
  for (const x of [.352,.696]) {
    box(room,oak,x,F+1.412,-1.053,.337,1.528,.055,.008);
    box(room,black,x<.5?.486:.563,F+1.407,-1.007,.022,.231,.028,.006);
  }
  box(room,black,.523,F+.32,-1.06,.642,.618,.112);
  box(room,chrome,.523,F+.309,-.999,.591,.55,.02);
  box(room,black,.523,F+.314,-.986,.523,.49,.021);
  // Ensuite at the rear right, with the TV and fold-down table on its outer wall.
  const partition = .945, bathFront = .306;
  box(room,oak,partition,(F+T)/2,-.66,.105,T-F,2.04);
  box(room,black,.857,F+1.5,-.452,.067,.54,.91,.022);
  box(room,solid(0x283038),.821,F+1.5,-.452,.012,.49,.856);
  box(room,iron,.85,F+.651,-.446,.081,.531,.879);
  box(room,oak,.783,F+.651,-.446,.069,.519,.861,.02);
  for (const [x,width] of [[1.072,.267],[2.194,.41]]) {
    box(room,oak,x,(F+T)/2,bathFront,width,T-F,.1);
  }
  box(room,oak,1.596,(F+T)/2,bathFront-.033,.77,T-F,.051);
  box(room,black,1.9,F+1.136,bathFront+.025,.05,.215,.051,.01);
  box(room,black,2.082,F+1.336,bathFront+.061,.123,.102,.024);
  const tile = solid(0xb4aea2), grout=solid(0x736b5e);
  box(room,grout,1.687,F+.014,-.665,1.375,.028,1.818);
  for (let i=0;i<3;i++) for (let j=0;j<4;j++) {
    box(room,tile,1.229+i*.452,F+.031,-1.373+j*.459,.443,.01,.45);
  }
  box(room,tile,1.676,mid,-1.647,1.36,H-.27,.046);
  box(room,chrome,1.68,F+.91,-1.613,.268,.173,.035);
  box(room,ivory,1.68,F+.34,-1.302,.432,.36,.604,.145);
  box(room,shell,1.68,F+.528,-1.302,.443,.059,.614,.029);
  box(room,chrome,2.159,F+.041,-1.195,.124,.012,.12);
  rod(room,chrome,[1.019,F+.75,-.423],[1.019,F+2.084,-.423],.013);
  rod(room,chrome,[1.019,F+2.084,-.423],[1.337,F+2.084,-.423],.013);
  cyl(room,chrome,1.337,F+2.063,-.423,.122,.032);
  // Basin and backlit round mirror near the entrance on the right-hand side.
  contact(room,2.014,F+.005,.829,1.22,1.56);
  box(room,oak,2.017,F+.386,.872,.577,.761,.78,.012);
  box(room,iron,1.712,F+.638,.872,.035,.025,.404);
  box(room,ivory,2.014,F+.786,.872,.64,.063,.832,.019);
  box(room,shell,2.004,F+.865,.872,.426,.109,.543,.051);
  for (const z of [.617,1.127]) box(room,shell,2.004,F+.943,z,.427,.093,.043,.018);
  for (const x of [1.809,2.199]) box(room,shell,x,F+.944,.872,.043,.093,.525,.019);
  cyl(room,chrome,2.004,F+.923,.872,.03,.009);
  cyl(room,chrome,2.267,F+.941,.872,.021,.27);
  rod(room,chrome,[2.267,F+1.073,.872],[2.131,F+1.073,.872],.016);
  cyl(room,led,2.343,F+1.56,.872,.341,.044).rotation.z=Math.PI/2;
  cyl(room,chrome,2.318,F+1.56,.872,.326,.031).rotation.z=Math.PI/2;

  // The smooth white shell is continuous across the sides and roof. The
  // timber return and light line sit behind its front lip, around the glass.
  add(body,shell,extrusion(-.055,.072,D),0,0,rear);
  add(body,caramel,extrusion(.069,.098,front-G+.022),0,0,G-.027);
  add(body,led,extrusion(.09,.101,.009),0,0,front-.065);
  for (const side of [-1,1]) {
    box(body,iron,side*2.279,mid,G+.01,.158,2.29,.127);
    for (let i=0;i<5;i++) {
      box(body,steel,side*(2.223+i*.034),mid,G+.084,.017,2.248,.032,.005);
    }
    box(body,led,side*2.142,mid,G-.046,.043,2.132,.025);
    // The plan view keeps the perimeter but removes the roof and top beams.
    box(cut,shell,side*(half-.027),F+.232,-.03,.143,.7,D-.06,.018);
    box(room,plaster,side*(half-.147),mid,-.088,.049,T-F,D-.29);
  }
  box(cut,shell,0,F-.087,front-.114,4.858,.17,.223);
  // Ceiling spots and the small dome camera at the right of the recess.
  for (const x of [-1.71,-.43,1.64]) for (const z of [-.94,.862]) {
    cyl(ceiling,chrome,x,T+.025,z,.096,.031);
    cyl(ceiling,led,x,T+.009,z,.078,.015);
  }
  cyl(ceiling,shell,1.964,T-.042,G+.131,.096,.075);
  add(ceiling,black,new THREE.SphereGeometry(.066,16,12),1.964,T-.076,G+.139);
  // A single low, full-width deck. The planks run across the entrance.
  const deckWood = solid(0xb7977e), lightWood = solid(0xbfa48d);
  box(deck,solid(0xab8e76),0,.136,2.794,5.053,.193,1.816,.009);
  for (let row=0; row<9; row++) {
    const offset = [0,.47,.94][row%3];
    for (let i=-1; i<=3; i++) {
      const a=Math.max(-2.53,-2.53+i*1.5+offset);
      const b=Math.min(2.53,-2.53+(i+1)*1.5+offset);
      if (b-a>.01) box(deck,(row+i)%4?deckWood:lightWood,(a+b)/2,.24,1.986+.202*row,
        b-a-.008,.029,.194,.003);
    }
  }
  contact(deck,0,.012,2.72,7.67,2.98);

  // Batch fixed parts before adding individually moving pleated curtains.
  for (const {group} of layers) batch(group);
  batch(door);

  // The fabric gathers to the edges when the entry opens. Scale only its
  // width, so that the pleats stay full depth throughout the motion.
  const drapes = [];
  for (const side of [-1,1]) {
    const geo=new THREE.PlaneGeometry(1,T-F-.081,168,1);
    const positions=geo.attributes.position;
    for (let i=0;i<positions.count;i++) {
      const u=positions.getX(i)+.5;
      positions.setX(i,u);
      positions.setZ(i,.043*Math.sin(2*Math.PI*u*14));
    }
    geo.computeVertexNormals();
    const panel = add(body,curtain,geo,side*2.142,(F+T)/2,G-.111);
    if (side===1) panel.rotation.y = Math.PI;
    drapes.push(panel);
  }

  // Fades are shared within a layer but independent between steps.
  for (const item of layers) {
    const materials = new Map();
    item.group.traverse(mesh=>{
      if (!mesh.isMesh) return;
      const source=mesh.material;
      if (!materials.has(source)) materials.set(source,source.clone());
      mesh.material=materials.get(source);
    });
    item.materials = materials;
  }

  function update(stage, plan) {
    const open = ease(5.15,5.92,stage);
    door.rotation.y = -1.54*ease(5.44,6,stage);
    for (const panel of drapes) panel.scale.x = 2.145 - 1.765*open;
    for (const {group,step,lift,materials,hideInPlan} of layers) {
      const built = step===null ? plan : step===0 ? 1 : ease(step-.92,step-.06,stage);
      const visible = built * (hideInPlan ? 1-plan : 1);
      group.visible = visible>.001;
      if (!group.visible) continue;
      group.position.y = (1-built)*lift;
      for (const [source,material] of materials) {
        material.opacity = source.opacity * visible;
        material.transparent = source.transparent || visible<.999;
      }
    }
  }
  return {update};
}

// Keep the construction angle through the first three steps. Rise over
// the fit-out, then settle at eye level to reveal the opening door.
export function frameCapsule(camera,stage,plan,w,h) {
  const inside = ease(3,4,stage) * (1-ease(4,5,stage));
  const finished = ease(4.76,6,stage);
  const azimuth = (.734-.045*stage - .65*inside - .171*finished) * (1-plan);
  const elevation = THREE.MathUtils.lerp(.301+.549*inside-.122*finished,1.363,plan);
  const range = 14.55;
  camera.position.set(
    Math.sin(azimuth)*Math.cos(elevation)*range,
    Math.sin(elevation)*range + mid,
    Math.cos(azimuth)*Math.cos(elevation)*range,
  );
  camera.lookAt(0,mid,0);
  camera.updateMatrixWorld();
  // Fit the projected capsule and, as it arrives, the near edge of the
  // deck. This keeps the silhouette out of the step label and caption.
  const bounds = new THREE.Box2(), point = new THREE.Vector3(), uv = new THREE.Vector2();
  function measure(x,y,z) {
    point.set(x,y,z).applyMatrix4(camera.matrixWorldInverse);
    bounds.expandByPoint(uv.set(point.x,point.y).multiplyScalar(-range/point.z));
  }
  for (const side of [-1,1]) {
    for (const z of [rear,front]) {
      measure(side*2.58,Y+H+.05,z);
      measure(side*2.58,Y,z);
      measure(side*2.23,0,z*.84);
    }
    measure(side*2.53,0,front+1.905*ease(5,5.37,stage));
  }
  const pad = h<310 ? 44 : h<500 ? 61 : 81;
  const room = clamp(h-2*pad, h*.52,h*.83);
  const size = bounds.getSize(new THREE.Vector2());
  const center = bounds.getCenter(new THREE.Vector2());
  const frustum = Math.max(size.x*h/(w*.83), size.y*h/room);
  camera.fov = THREE.MathUtils.radToDeg(2*Math.atan(frustum/(2*range)));
  camera.setViewOffset(w,h,h*center.x/frustum,-h*center.y/frustum,w,h);
}
