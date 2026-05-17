"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, useTexture } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

type HeroCoin3DProps = {
  className?: string;
  displacementScale?: number;
  metalness?: number;
  roughness?: number;
  rotationSpeed?: number;
  bloomIntensity?: number;
  cameraPosition?: [number, number, number];
};

const COIN_RADIUS = .85;
const COIN_THICKNESS = 0.1;
const FACE_SEGMENTS = 192;
const FACE_RINGS = 192;
const BASE_ROTATION_X = -0.04;
const BASE_ROTATION_Y = -0.18;
const MAX_INTERACTION_ROTATION = THREE.MathUtils.degToRad(10);
const IDLE_ROTATION_RANGE = THREE.MathUtils.degToRad(2.5);

function createCoinFaceGeometry(radius: number, segments: number, rings: number) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  positions.push(0, 0, 0);
  uvs.push(0.5, 0.5);

  for (let ring = 1; ring <= rings; ring += 1) {
    const ringRadius = (ring / rings) * radius;

    for (let segment = 0; segment < segments; segment += 1) {
      const angle = (segment / segments) * Math.PI * 2;
      const x = Math.cos(angle) * ringRadius;
      const y = Math.sin(angle) * ringRadius;

      positions.push(x, y, 0);
      uvs.push((x / radius + 1) * 0.5, (y / radius + 1) * 0.5);
    }
  }

  const vertexAt = (ring: number, segment: number) => 1 + (ring - 1) * segments + ((segment + segments) % segments);

  for (let segment = 0; segment < segments; segment += 1) {
    indices.push(0, vertexAt(1, segment), vertexAt(1, segment + 1));
  }

  for (let ring = 2; ring <= rings; ring += 1) {
    for (let segment = 0; segment < segments; segment += 1) {
      const a = vertexAt(ring - 1, segment);
      const b = vertexAt(ring, segment);
      const c = vertexAt(ring, segment + 1);
      const d = vertexAt(ring - 1, segment + 1);

      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();

  return geometry;
}

function useReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotionPreference = () => setReducedMotion(mediaQuery.matches);

    updateMotionPreference();
    mediaQuery.addEventListener("change", updateMotionPreference);

    return () => mediaQuery.removeEventListener("change", updateMotionPreference);
  }, []);

  return reducedMotion;
}

type CoinSceneProps = Required<Omit<HeroCoin3DProps, "className">>;

function CoinScene({
  displacementScale,
  metalness,
  roughness,
  rotationSpeed,
}: CoinSceneProps) {
  const groupRef = useRef<THREE.Group>(null);
  const targetRotation = useRef({ x: BASE_ROTATION_X, y: BASE_ROTATION_Y });
  const reducedMotion = useReducedMotion();
  const viewport = useThree((state) => state.viewport);
  const [colorMap, displacementMap, normalMap] = useTexture([
    "/images/coin/coin-color.png",
    "/images/coin/coin-height.png",
    "/images/coin/coin-normal.png",
  ]);

  useEffect(() => {
    colorMap.colorSpace = THREE.SRGBColorSpace;
    colorMap.anisotropy = 8;
    displacementMap.anisotropy = 4;
    normalMap.anisotropy = 4;

    [colorMap, displacementMap, normalMap].forEach((texture) => {
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;
    });
  }, [colorMap, displacementMap, normalMap]);

  const faceGeometry = useMemo(
    () => createCoinFaceGeometry(COIN_RADIUS, FACE_SEGMENTS, FACE_RINGS),
    [],
  );
  const normalScale = useMemo(() => new THREE.Vector2(0.56, 0.56), []);

  useEffect(() => () => faceGeometry.dispose(), [faceGeometry]);

  useFrame((state) => {
    if (!groupRef.current) {
      return;
    }

    const pointerX = THREE.MathUtils.clamp(-state.pointer.y * 0.1, -MAX_INTERACTION_ROTATION * 0.35, MAX_INTERACTION_ROTATION * 0.35);
    const pointerY = THREE.MathUtils.clamp(state.pointer.x * MAX_INTERACTION_ROTATION, -MAX_INTERACTION_ROTATION, MAX_INTERACTION_ROTATION);
    const idleRotation = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * rotationSpeed) * IDLE_ROTATION_RANGE;

    targetRotation.current.x = reducedMotion ? BASE_ROTATION_X : BASE_ROTATION_X + pointerX;
    targetRotation.current.y = BASE_ROTATION_Y + pointerY + idleRotation;

    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotation.current.x, 0.045);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotation.current.y, 0.04);
    groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, state.pointer.x * 0.045, 0.04);
  });

  const scale = viewport.width < 4.5 ? 0.86 : 1;

  return (
    <group ref={groupRef} scale={scale} rotation={[BASE_ROTATION_X, BASE_ROTATION_Y, 0]}>
      <mesh position={[0, 0, COIN_THICKNESS / 2 + 0.012]} geometry={faceGeometry}>
        <meshStandardMaterial
          map={colorMap}
          displacementMap={displacementMap}
          displacementScale={displacementScale}
          displacementBias={-displacementScale * 0.32}
          normalMap={normalMap}
          normalScale={normalScale}
          metalness={metalness}
          roughness={roughness}
          emissive="#ff6a2f"
          emissiveMap={colorMap}
          emissiveIntensity={0.12}
        />
      </mesh>

      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[COIN_RADIUS, COIN_RADIUS, COIN_THICKNESS, 112, 1, true]} />
        <meshStandardMaterial color="#3c2218" metalness={0.92} roughness={0.48} />
      </mesh>

      <mesh position={[0, 0, -COIN_THICKNESS / 2 - 0.004]} rotation={[0, Math.PI, 0]}>
        <circleGeometry args={[COIN_RADIUS * 0.985, 112]} />
        <meshStandardMaterial color="#2a1711" metalness={0.88} roughness={0.58} />
      </mesh>

      <mesh position={[0, 0, COIN_THICKNESS / 2 + 0.024]}>
        <torusGeometry args={[COIN_RADIUS * 0.972, 0.038, 10, 112]} />
        <meshStandardMaterial color="#8a4c27" metalness={0.96} roughness={0.34} emissive="#321006" emissiveIntensity={0.15} />
      </mesh>
    </group>
  );
}

function CoinLights() {
  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight position={[-3, 2.5, 4]} intensity={1.2} color="#ffd0a0" />
      <pointLight position={[1.8, 0.65, 2.2]} intensity={5.4} distance={4.5} color="#ff6a2f" />
      <pointLight position={[-2.4, -1.2, 1.4]} intensity={1.9} distance={4} color="#b42a18" />
      <spotLight position={[0.6, 3.2, 2.5]} angle={0.34} penumbra={0.75} intensity={2.2} color="#ffb066" />
    </>
  );
}

function FrameLimiter({ fps = 30 }: { fps?: number }) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const interval = window.setInterval(() => invalidate(), 1000 / fps);

    return () => window.clearInterval(interval);
  }, [fps, invalidate]);

  return null;
}

export function HeroCoin3D({
  className,
  displacementScale = 0.135,
  metalness = 0.9,
  roughness = 0.36,
  rotationSpeed = 0.09,
  bloomIntensity = 0.18,
  cameraPosition = [0, 0, 4.2],
}: HeroCoin3DProps) {
  return (
    <div className={className} aria-hidden="true">
      <Canvas
        gl={{ alpha: true, antialias: false, powerPreference: "high-performance" }}
        camera={{ position: cameraPosition, fov: 34, near: 0.1, far: 30 }}
        dpr={[1, 1.25]}
        frameloop="demand"
        performance={{ min: 0.55 }}
      >
        <FrameLimiter />
        <CoinLights />
        <Suspense fallback={null}>
          <CoinScene
            displacementScale={displacementScale}
            metalness={metalness}
            roughness={roughness}
            rotationSpeed={rotationSpeed}
            bloomIntensity={bloomIntensity}
            cameraPosition={cameraPosition}
          />
          <Environment preset="night" environmentIntensity={0.38} />
          {bloomIntensity > 0 && (
            <EffectComposer multisampling={0} resolutionScale={0.65}>
              <Bloom intensity={bloomIntensity} luminanceThreshold={0.86} luminanceSmoothing={0.25} mipmapBlur />
            </EffectComposer>
          )}
        </Suspense>
      </Canvas>
    </div>
  );
}
