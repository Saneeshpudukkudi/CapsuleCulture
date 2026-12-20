import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { makeCapsule, frameCapsule } from './Capsule140';

export default function CapsuleAssembly({ progress, reducedMotion }) {
  const mount = useRef(null);
  const targets = useRef({ progress, plan: 0, reducedMotion });
  const requestFrame = useRef(null);
  const [plan, setPlan] = useState(false);
  const complete = progress >= .98;
  useEffect(() => {
    if (!complete) setPlan(false);
    targets.current = { progress, plan: complete && plan ? 1 : 0, reducedMotion };
    requestFrame.current?.();
  }, [complete, progress, reducedMotion, plan]);

  useEffect(() => {
    const host = mount.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      host.classList.add('webgl-fallback');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    host.classList.remove('webgl-fallback');
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34,1,.1,75);
    scene.add(new THREE.HemisphereLight(0xe9f1ff,0xc5b29d,1.87));
    const sun = new THREE.DirectionalLight(0xfff7e7,2.08);
    sun.position.set(-4,9,5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:1,far:26});
    sun.shadow.normalBias = .009;
    sun.shadow.bias = -.00023;
    sun.shadow.radius = 3;
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xc3e2ff,1.1);
    rim.position.set(6,4,-6); scene.add(rim);
    const downlight = new THREE.PointLight(0xffe3c0,0,3.45,1.85);
    downlight.position.set(-.32,2.852,.36); scene.add(downlight);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(70,70), new THREE.ShadowMaterial({opacity:.13}));
    ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; scene.add(ground);

    const model = makeCapsule(scene);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.3,.012,4,96),
      new THREE.MeshBasicMaterial({color:0x9bbdb2,transparent:true,opacity:.35}));
    ring.rotation.x=Math.PI/2; ring.position.y=.001; scene.add(ring);

    let frame, width=0, height=0, previous=performance.now();
    let shown=targets.current.progress, cutaway=targets.current.plan;
    function schedule() {
      if (frame==null) frame=requestAnimationFrame(render);
    }
    requestFrame.current=schedule;
    function resize() {
      width=host.clientWidth; height=host.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width,height,false);
      schedule();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    function render(now) {
      frame=null;
      if (!width || !height) return;
      const target=targets.current;
      const elapsed=THREE.MathUtils.clamp((now-previous)/1000,0,.06);
      previous=now;
      const follow=(from,to,speed) => target.reducedMotion || Math.abs(to-from)<.0005
        ? to : THREE.MathUtils.damp(from,to,speed,elapsed);
      shown=follow(shown,target.progress,12);
      cutaway=follow(cutaway,target.plan,7);
      const stage=shown*6, planView=THREE.MathUtils.smoothstep(cutaway,0,1);
      model.update(stage,planView);
      frameCapsule(camera,stage,planView,width,height);
      ring.material.opacity=.38*(1-THREE.MathUtils.smoothstep(stage,2,4));
      ring.visible=stage<4;
      downlight.intensity=1.85*THREE.MathUtils.smoothstep(stage,3,5)*(1-planView);
      renderer.render(scene,camera);
      if (shown!==target.progress || cutaway!==target.plan) schedule();
    }
    const lost=()=>host.classList.add('webgl-fallback');
    const restored=()=>{host.classList.remove('webgl-fallback');schedule();};
    renderer.domElement.addEventListener('webglcontextlost',lost);
    renderer.domElement.addEventListener('webglcontextrestored',restored);
    return () => {
      requestFrame.current=null;
      renderer.domElement.removeEventListener('webglcontextlost',lost);
      renderer.domElement.removeEventListener('webglcontextrestored',restored);
      cancelAnimationFrame(frame);
      observer.disconnect();
      const resources=new Set();
      scene.traverse(obj=>{
        if (obj.geometry) resources.add(obj.geometry);
        if (obj.material) resources.add(obj.material);
        if (obj.material?.map) resources.add(obj.material.map);
      });
      resources.forEach(resource=>resource.dispose());
      sun.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  // The fallback atlas contains the seven stages and a roof-off layout
  // rendered from the same model. It only loads if WebGL is unavailable.
  const tile = plan && complete ? 7 : Math.round(progress*6);
  return <>
    <div className="assembly-canvas" ref={mount} role="img"
      aria-label={plan ? 'Cutaway of the 140 sq ft layout with a bed to the left and bathroom to the right' : 'Scroll to assemble a 140 sq ft Capsule Culture home'}>
      <div className="fallback-image" aria-hidden="true"
        style={{backgroundPosition: `${tile%2*100}% ${Math.floor(tile/2)*100/3}%`}}/>
    </div>
    {complete && <button type="button" className="layout-switch" onClick={()=>setPlan(!plan)}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
        {plan ? <><rect x="2" y="5" width="20" height="14" rx="4"/><path d="M9 6v12m6-12v12"/></> :
          <path d="M3 3h18v18H3zM15 3v10h6M3 15h6v6"/>}
      </svg>
      {plan ? 'View exterior' : 'View layout'}
    </button>}
  </>;
}
