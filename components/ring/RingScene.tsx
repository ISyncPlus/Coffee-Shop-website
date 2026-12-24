'use client';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Suspense, use, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BAG_MODEL, CUP_MODEL } from '@/lib/assets';
import { brandFonts, sharpness } from '@/lib/client';
import { FOV, RING, type Frame } from '@/lib/frame';
import { lerp } from '@/lib/motion';
import type { RingMotion } from '@/lib/ring-motion';
import { shop, type Coffee } from '@/lib/shop';

/* The 3D ring. One world unit is one mockup pixel, with the origin at the middle of the 1440 × 728 frame.
   Nothing here decides how things move: RingMotion does, and each part reads it every frame. */

type Parts = { bag: THREE.Object3D; cup: THREE.Object3D; label: THREE.BufferGeometry };
const eachMesh = (object: THREE.Object3D, fn: (mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>) => void) => object.traverse(o => { if (o instanceof THREE.Mesh) fn(o); });

/** A copy scaled to a height in mockup px, standing on its base. */
function standing(source: THREE.Object3D, height: number) {
  const object = source.clone(true); object.scale.multiplyScalar(height / new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3()).y);
  const box = new THREE.Box3().setFromObject(object), middle = box.getCenter(new THREE.Vector3()); object.position.sub(new THREE.Vector3(middle.x, box.min.y, middle.z));
  return object;
}
/** A copy with materials of its own, so it can fade by itself. */
function fading(source: THREE.Object3D, change?: (material: THREE.MeshStandardMaterial) => void) {
  const object = source.clone(true), materials: THREE.MeshStandardMaterial[] = [];
  eachMesh(object, mesh => { mesh.material = mesh.material.clone(); mesh.material.transparent = true; change?.(mesh.material); materials.push(mesh.material); });
  return { object, materials };
}

/** The print on the bag: the logo, then a label with the coffee's name and notes. */
function labelTexture({ name, notes, ink, label, labelInk }: Coffee) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 600; const g = canvas.getContext('2d')!;
  const write = (text: string, x: number, y: number, room: number, font: (size: number) => string, size: number) => { g.font = font(size); const w = g.measureText(text).width; if (w > room) g.font = font(size * room / w); g.fillText(text, x, y); };
  g.fillStyle = ink; g.textAlign = 'center'; shop.logo.forEach((word, i) => write(word, 256, 150 + 112 * i, 480, s => `800 ${s}px Fraunces`, 132));
  const [x, y, w, h] = [60, 372, 392, 158], ring = [x + w - 62, y + h / 2] as const;
  g.fillStyle = label; g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill();
  g.fillStyle = labelInk; g.textAlign = 'left'; [`${name} ·`, notes].forEach((text, i) => write(text, x + 26, y + 64 + 46 * i, 262, s => `600 ${s}px Manrope`, 34));
  g.strokeStyle = labelInk; g.lineWidth = 3; g.beginPath(); g.arc(...ring, 32, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(...ring, 15, .4, Math.PI * 1.7); g.stroke();
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  return texture;
}

function Bag({ coffee, index, parts, motion, rx }: { coffee: Coffee; index: number; parts: Parts; motion: RingMotion; rx: number }) {
  const stand = useRef<THREE.Group>(null!), turn = useRef<THREE.Group>(null!), pair = useRef<THREE.Group>(null!), single = useRef<THREE.Group>(null!);
  const made = useMemo(() => {
    const bag = fading(parts.bag, m => { m.color = new THREE.Color(coffee.bag).multiplyScalar(1.12); m.roughness = .78; });
    const print = new THREE.MeshStandardMaterial({ map: labelTexture(coffee), transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false });
    const cup = (x: number, z: number, size: number, yaw: number) => { const c = fading(parts.cup); c.object.scale.multiplyScalar(size); c.object.position.x += x; c.object.position.z += z; c.object.rotation.y = yaw; return c; };
    // two cups stand by a bag on the left, one by a bag on the right
    return { bag, print, two: [cup(60, 330, 1, .3), cup(225, 270, 1.04, -.15)], one: [cup(30, 250, 1.06, -.5)] };
  }, [parts, coffee]);
  useEffect(() => () => { made.print.map?.dispose(); made.print.dispose(); [made.bag, ...made.two, ...made.one].forEach(o => o.materials.forEach(m => m.dispose())); }, [made]);

  useFrame(() => {
    const at = motion.place(index, rx, RING.rz);
    stand.current.position.set(at.x, RING.base, at.z); stand.current.visible = at.opacity > .01; turn.current.rotation.y = at.yaw;
    made.print.opacity = at.opacity; made.bag.materials.forEach(m => { m.opacity = at.opacity; });
    pair.current.visible = at.pair > .02; made.two.forEach(c => c.materials.forEach(m => { m.opacity = at.pair; }));
    single.current.visible = at.single > .02; made.one.forEach(c => c.materials.forEach(m => { m.opacity = at.single; }));
  });

  return <group ref={stand}>
    <group ref={turn}><primitive object={made.bag.object}/><mesh geometry={parts.label} material={made.print}/></group>
    <group ref={pair}>{made.two.map((c, i) => <primitive key={i} object={c.object}/>)}</group>
    <group ref={single}>{made.one.map((c, i) => <primitive key={i} object={c.object}/>)}</group>
  </group>;
}

/* The glowing line comes in from the left, passes behind the front bag, wraps around it and leaves to the right. */
function linePath() {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), points = [v(-1000, 72, -600), v(-720, 64, -320), v(-440, 42, -100), v(-235, 56, 10)];
  const loop = new THREE.Object3D(); loop.position.set(-30, -112, 0); loop.rotation.set(.98, 0, -.2); loop.updateMatrixWorld();
  for (let a = -Math.PI * .62; a >= -Math.PI * 2.56; a -= .1) points.push(v(285 * Math.cos(a), 0, 200 * Math.sin(a)).applyMatrix4(loop.matrixWorld));
  return new THREE.CatmullRomCurve3([...points, v(250, 34, -30), v(430, -22, -130), v(660, -120, -390), v(960, -200, -640)], false, 'centripetal');
}
const LAYERS = [{ radius: 2.4, colour: '#FFF7EC', opacity: 1 }, { radius: 6, colour: '#F4BE86', opacity: .45 }, { radius: 13, colour: '#E9A867', opacity: .16 }];
const LINE_VERTEX = 'varying float along; void main(){ along = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const LINE_FRAGMENT = `uniform float from, to, time, opacity; uniform vec3 colour; varying float along;
  void main(){
    float drawn = smoothstep(from, from + .02, along) * (1. - smoothstep(to - .004, to, along));
    float ends = smoothstep(0., .07, along) * (1. - smoothstep(.9, 1., along));
    float pulse = .62 + .38 * pow(.5 + .5 * sin((along * 3. - time * .32) * 6.2832), 5.);
    float head = (to > .002 && to < .998) ? exp(-pow((to - along) * 70., 2.)) * step(along, to + .01) : 0.;
    gl_FragColor = vec4(colour + head * .4, clamp(opacity * (drawn * ends * pulse + head * 1.6), 0., 1.));
    #include <colorspace_fragment>
  }`;
function GlowLine({ motion }: { motion: RingMotion }) {
  const layers = useMemo(() => {
    const path = linePath(), shared = { from: { value: 0 }, to: { value: 0 }, time: { value: 0 } };
    return LAYERS.map(({ radius, colour, opacity }) => ({ base: opacity, geometry: new THREE.TubeGeometry(path, 900, radius, 10, false), material: new THREE.ShaderMaterial({ uniforms: { ...shared, colour: { value: new THREE.Color(colour) }, opacity: { value: opacity } }, vertexShader: LINE_VERTEX, fragmentShader: LINE_FRAGMENT, transparent: true, depthWrite: false }) }));
  }, []);
  useEffect(() => () => layers.forEach(l => { l.geometry.dispose(); l.material.dispose(); }), [layers]);
  useFrame(({ clock }) => layers.forEach(({ base, material: { uniforms } }) => {
    uniforms.from.value = motion.line.from; uniforms.to.value = motion.line.to; uniforms.opacity.value = base * lerp(.7, 1, motion.warm);
    uniforms.time.value = clock.elapsedTime % 3.125;   // one full pulse, so the number never grows too big to be precise
  }));
  return layers.map((l, i) => <mesh key={i} geometry={l.geometry} material={l.material} renderOrder={3}/>);
}

function Scene({ motion, frame, onReady }: SceneProps) {
  use(brandFonts());
  const gl = useThree(s => s.gl), scene = useThree(s => s.scene), camera = useThree(s => s.camera) as THREE.PerspectiveCamera, advance = useThree(s => s.advance), size = useThree(s => s.size), ring = useRef<THREE.Group>(null!);
  const [bagFile, cupFile] = useLoader(GLTFLoader, [BAG_MODEL, CUP_MODEL], loader => { loader.setMeshoptDecoder(MeshoptDecoder); });

  const parts = useMemo<Parts>(() => {
    const bag = standing(bagFile.scene, 470), cup = standing(cupFile.scene, 118); bag.updateMatrixWorld(true);
    let mesh: THREE.Mesh | null = null; eachMesh(bag, m => { mesh ??= m; });
    const box = new THREE.Box3().setFromObject(bag), s = box.getSize(new THREE.Vector3());   // every bag is the same shape, so the label is wrapped on once
    return { bag, cup, label: new DecalGeometry(mesh!, new THREE.Vector3(0, box.min.y + s.y * .345, box.max.z), new THREE.Euler(), new THREE.Vector3(s.x * .78, s.y * .52, s.z * 1.4)) };
  }, [bagFile, cupFile]);
  useEffect(() => () => parts.label.dispose(), [parts]);

  useLayoutEffect(() => {
    const maker = new THREE.PMREMGenerator(gl), room = new RoomEnvironment(), light = maker.fromScene(room, .04);
    scene.environment = light.texture; scene.environmentIntensity = .9;
    return () => { scene.environment = null; light.dispose(); maker.dispose(); room.dispose(); };
  }, [gl, scene]);
  useLayoutEffect(() => { camera.position.set(frame.cx, frame.cy + 40, frame.distance); camera.lookAt(frame.cx, frame.cy, 0); camera.updateProjectionMatrix(); motion.wake(); }, [camera, frame, size, motion]);
  // everything goes to the graphics card up front, hidden bags included, so nothing has to stop and load mid-turn
  useEffect(() => {
    let live = true;
    scene.traverse(o => { if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) for (const map of [o.material.map, o.material.normalMap, o.material.roughnessMap, o.material.aoMap]) if (map) gl.initTexture(map); });
    const start = () => { if (live) onReady(now => advance(now / 1000)); live = false; }, limit = setTimeout(start, 3000);
    if (gl.extensions.has('KHR_parallel_shader_compile')) gl.compileAsync(scene, camera).then(start, start); else { gl.compile(scene, camera); start(); }
    return () => { live = false; clearTimeout(limit); };
  }, [gl, scene, camera, advance, onReady]);
  useFrame(() => { ring.current.position.y = motion.lift; gl.toneMappingExposure = lerp(.62, 1, motion.warm); });

  return <>
    <directionalLight color="#fff3e4" intensity={1.6} position={[-300, 600, 700]}/>
    <group ref={ring}>{shop.coffees.map((coffee, i) => <Bag key={coffee.name} coffee={coffee} index={i} parts={parts} motion={motion} rx={frame.small ? RING.rxSmall : RING.rx}/>)}</group>
    <GlowLine motion={motion}/>
  </>;
}

type SceneProps = { motion: RingMotion; frame: Frame; /** Hands over a function that draws one frame. */ onReady: (draw: (now: number) => void) => void };
export default function RingScene(props: SceneProps) {
  return <Canvas frameloop="never" dpr={sharpness(props.frame.w, props.frame.h)} camera={{ fov: FOV, near: 10, far: 20000, position: [0, 0, 1700] }}><Suspense fallback={null}><Scene {...props}/></Suspense></Canvas>;
}
