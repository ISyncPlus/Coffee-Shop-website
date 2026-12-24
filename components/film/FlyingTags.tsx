'use client';
import { Canvas, useThree } from '@react-three/fiber';
import { Suspense, use, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { brandFonts, sharpness } from '@/lib/client';
import { easeOut, lerp, seg } from '@/lib/motion';
import { tagsAt } from '@/lib/reel';
import { shop } from '@/lib/shop';
import { useStage } from '@/components/shared/StageProvider';

/* Flat, straight bars set like spokes around the vortex. Each one points at the middle of the screen: thin and far
   at its inner end, wide and close at its outer end. They come out small and fly past the lens.
   angle: on screen, in degrees (0 = right, + = up). from / to: distance from the centre line at the inner / outer end.
   nearer: how much nearer the camera the outer end is. width: of the bar. */
const BARS = [
  { text: shop.tags[0], angle: 17.7, from: 113, to: 226, nearer: 400, width: 42 },
  { text: shop.tags[1], angle: 4, from: 239, to: 370, nearer: 350, width: 36 },
  { text: shop.tags[2], angle: -170.4, from: 198, to: 351, nearer: 380, width: 40 },
  { text: shop.tags[3], angle: -27, from: 171, to: 346, nearer: 360, width: 40 },
  { text: '', angle: 154, from: 199, to: 370, nearer: 250, width: 9 },
  { text: '', angle: -10, from: 60, to: 120, nearer: 250, width: 8 },
  { text: '', angle: 75, from: 70, to: 150, nearer: 250, width: 7 },
];
type Bar = (typeof BARS)[number];

/** The bar's face, drawn at its own proportions so the lettering keeps its shape. */
function face({ text, from, to, nearer, width }: Bar) {
  const canvas = document.createElement('canvas'), w = canvas.width = 2048, h = canvas.height = Math.max(24, Math.round(w * width / Math.hypot(to - from, nearer))), g = canvas.getContext('2d')!;
  const fill = g.createLinearGradient(0, 0, w, 0);
  fill.addColorStop(0, 'rgba(62,43,31,0)'); fill.addColorStop(.03, 'rgba(62,43,31,.96)'); fill.addColorStop(.97, 'rgba(58,40,29,.96)'); fill.addColorStop(1, 'rgba(58,40,29,0)');
  g.fillStyle = fill; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,240,220,.10)'; g.fillRect(0, 0, w, Math.max(2, h * .04));
  if (text) {
    g.fillStyle = '#EEDFCB'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `400 ${Math.round(h * .72)}px Anton`; g.letterSpacing = `${Math.round(h * .03)}px`;
    g.translate(w / 2, h * .54); g.scale(Math.min(1, w * .9 / g.measureText(text).width), 1); g.fillText(text, 0, 0);
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  return texture;
}

function Bars({ shift }: { shift: () => number }) {
  use(brandFonts());
  const stage = useStage(), gl = useThree(s => s.gl), scene = useThree(s => s.scene), camera = useThree(s => s.camera) as THREE.PerspectiveCamera, advance = useThree(s => s.advance), { width: w, height: h } = useThree(s => s.size);
  const meshes = useMemo(() => BARS.map(bar => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 1, 1, 0], 2)); geometry.setIndex([0, 1, 2, 1, 3, 2]);
    const map = face(bar), mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    mesh.frustumCulled = false;
    return { bar, mesh, map };
  }), []);
  useEffect(() => { meshes.forEach(m => gl.initTexture(m.map)); gl.compile(scene, camera); stage.built('tags'); }, [stage, gl, scene, camera, meshes]);   // ready before they're needed
  useEffect(() => () => meshes.forEach(({ mesh, map }) => { mesh.geometry.dispose(); mesh.material.dispose(); map.dispose(); }), [meshes]);

  useEffect(() => {
    const upright = w < h * .9, squash = upright ? .62 : 1; camera.fov = upright ? 50 : 34; camera.updateProjectionMatrix();
    const inner = new THREE.Vector3(), outer = new THREE.Vector3(), along = new THREE.Vector3(), facing = new THREE.Vector3(), side = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    const place = (t: number) => {
      // depth of the inner ends: out of the vortex, past the lens, gone as the camera dips
      const depth = t < 6.62 ? lerp(2600, 1150, easeOut(seg(t, 6.32, 6.62))) : t < 6.94 ? lerp(1150, 700, seg(t, 6.62, 6.94)) : lerp(700, 380, seg(t, 6.94, 7.3));
      camera.clearViewOffset(); camera.updateMatrixWorld();
      meshes.forEach(({ bar, mesh, map }) => {
        const angle = bar.angle * Math.PI / 180 + (t - 6.6) * .35, x = Math.cos(angle) * squash, y = Math.sin(angle);   // the spokes drift round with the crema
        inner.set(x * bar.from, y * bar.from, -depth); outer.set(x * bar.to, y * bar.to, bar.nearer - depth);
        along.subVectors(outer, inner).normalize(); facing.addVectors(inner, outer).multiplyScalar(-.5).normalize(); side.crossVectors(along, facing).normalize().multiplyScalar(bar.width / 2);
        const p = mesh.geometry.attributes.position as THREE.BufferAttribute;
        [a.copy(inner).add(side), b.copy(inner).sub(side)].forEach((v, i) => p.setXYZ(i, v.x, v.y, v.z)); [a.copy(outer).add(side), b.copy(outer).sub(side)].forEach((v, i) => p.setXYZ(i + 2, v.x, v.y, v.z));
        p.needsUpdate = true;
        // the words always read left to right, the right way up
        const mirrored = a.copy(outer).project(camera).x < b.copy(inner).project(camera).x, upsideDown = a.copy(inner).add(side).project(camera).y < b.copy(inner).sub(side).project(camera).y;
        map.repeat.set(mirrored ? -1 : 1, upsideDown ? -1 : 1); map.offset.set(mirrored ? 1 : 0, upsideDown ? 1 : 0);
      });
      camera.setViewOffset(w, h, -shift() * w, 0, w, h);
      advance(performance.now() / 1000);
    };
    const show = () => {
      const { q, reel, iris } = stage.reading, t = q > 0 ? iris : reel, opacity = tagsAt(t);
      gl.domElement.style.opacity = String(opacity); if (opacity) place(t);
    };
    show();
    return stage.subscribe(show);
  }, [stage, gl, camera, advance, meshes, shift, w, h]);

  return meshes.map(({ mesh }, i) => <primitive key={i} object={mesh}/>);
}

export default function FlyingTags({ shift }: { shift: () => number }) {
  return <Canvas aria-hidden="true" frameloop="never" dpr={sharpness(window.innerWidth, window.innerHeight, 4e6)} camera={{ fov: 34, near: 1, far: 20000, position: [0, 0, 0], rotation: [0, 0, 0] }} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
    <Suspense fallback={null}><Bars shift={shift}/></Suspense>
  </Canvas>;
}
