"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, useTexture } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

// --- tuneable constants ---
const COIN_RADIUS = .85;
const COIN_THICKNESS = 0.12;
const FRONT_SUBDIVISIONS = 256;

const BASE_ROTATION_X = -0.04;
const BASE_ROTATION_Y = -0.18;
const MAX_INTERACTION_ROTATION = THREE.MathUtils.degToRad(10);
const IDLE_ROTATION_RANGE = THREE.MathUtils.degToRad(2.5);

const DISPLACEMENT_SCALE = 0.035;
const NORMAL_SCALE = 0.55;
const FRONT_METALNESS = 0.65;
const FRONT_ROUGHNESS = 0.42;
const SIDE_METALNESS = 0.85;
const SIDE_ROUGHNESS = 0.36;

// set false to render only color + normal map (debug without displacement)
const USE_DISPLACEMENT = true;
// --------------------------

type HeroCoin3DProps = {
  className?: string;
  rotationSpeed?: number;
  bloomIntensity?: number;
  cameraPosition?: [number, number, number];
};

function createCircleAlphaTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const r = size / 2;
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "white";
  ctx.beginPath();
  ctx.arc(r, r, r * 0.997, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function useReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return reducedMotion;
}

function CoinScene({ rotationSpeed }: { rotationSpeed: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const targetRotation = useRef({ x: BASE_ROTATION_X, y: BASE_ROTATION_Y });
  const mouse = useRef({ x: 0, y: 0 });
  const reducedMotion = useReducedMotion();
  const viewport = useThree((state) => state.viewport);
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  const [colorMap, heightMap, normalMap] = useTexture([
    "/images/coin/coin-color.png",
    "/images/coin/coin-height.png",
    "/images/coin/coin-normal.png",
  ]);

  const alphaMap = useMemo(() => createCircleAlphaTexture(512), []);

  useEffect(() => {
    const maxAnisotropy = gl.capabilities.getMaxAnisotropy();
    colorMap.colorSpace = THREE.SRGBColorSpace;
    heightMap.colorSpace = THREE.NoColorSpace;
    normalMap.colorSpace = THREE.NoColorSpace;
    [colorMap, heightMap, normalMap].forEach((t) => {
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.anisotropy = maxAnisotropy;
      t.needsUpdate = true;
    });
  }, [colorMap, heightMap, normalMap, gl]);

  const faceGeometry = useMemo(
    () => new THREE.PlaneGeometry(COIN_RADIUS * 2, COIN_RADIUS * 2, FRONT_SUBDIVISIONS, FRONT_SUBDIVISIONS),
    [],
  );

  const normalScaleVec = useMemo(() => new THREE.Vector2(NORMAL_SCALE, NORMAL_SCALE), []);

  useEffect(
    () => () => {
      faceGeometry.dispose();
      alphaMap.dispose();
    },
    [faceGeometry, alphaMap],
  );

  useFrame((state) => {
    if (!groupRef.current) return;

    const mx = mouse.current.x;
    const my = mouse.current.y;

    const pointerX = THREE.MathUtils.clamp(
      -my * 0.1,
      -MAX_INTERACTION_ROTATION * 0.35,
      MAX_INTERACTION_ROTATION * 0.35,
    );
    const pointerY = THREE.MathUtils.clamp(
      mx * MAX_INTERACTION_ROTATION,
      -MAX_INTERACTION_ROTATION,
      MAX_INTERACTION_ROTATION,
    );
    const idle = reducedMotion
      ? 0
      : Math.sin(state.clock.elapsedTime * rotationSpeed) * IDLE_ROTATION_RANGE;

    targetRotation.current.x = reducedMotion ? BASE_ROTATION_X : BASE_ROTATION_X + pointerX;
    targetRotation.current.y = BASE_ROTATION_Y + pointerY + idle;

    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      targetRotation.current.x,
      0.045,
    );
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      targetRotation.current.y,
      0.04,
    );
    groupRef.current.rotation.z = THREE.MathUtils.lerp(
      groupRef.current.rotation.z,
      mx * 0.045,
      0.04,
    );
  });

  const scale = viewport.width < 4.5 ? 0.86 : 1;

  return (
    <group ref={groupRef} scale={scale} rotation={[BASE_ROTATION_X, BASE_ROTATION_Y, 0]}>
      {/* front face — PlaneGeometry avoids center-vertex convergence artifacts */}
      <mesh position={[0, 0, COIN_THICKNESS / 2 + 0.012]} geometry={faceGeometry}>
        <meshStandardMaterial
          map={colorMap}
          alphaMap={alphaMap}
          alphaTest={0.5}
          displacementMap={USE_DISPLACEMENT ? heightMap : undefined}
          displacementScale={USE_DISPLACEMENT ? DISPLACEMENT_SCALE : 0}
          displacementBias={USE_DISPLACEMENT ? -DISPLACEMENT_SCALE * 0.32 : 0}
          normalMap={normalMap}
          normalScale={normalScaleVec}
          metalness={FRONT_METALNESS}
          roughness={FRONT_ROUGHNESS}
          emissive="#ff6a2f"
          emissiveMap={colorMap}
          emissiveIntensity={0.12}
        />
      </mesh>

      {/* side — own material, no face textures */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[COIN_RADIUS, COIN_RADIUS, COIN_THICKNESS, 128, 1, true]} />
        <meshStandardMaterial color="#3a1f14" metalness={SIDE_METALNESS} roughness={SIDE_ROUGHNESS} />
      </mesh>

      {/* back face */}
      <mesh position={[0, 0, -COIN_THICKNESS / 2 - 0.004]} rotation={[0, Math.PI, 0]}>
        <circleGeometry args={[COIN_RADIUS * 0.985, 128]} />
        <meshStandardMaterial color="#2a1711" metalness={0.88} roughness={0.58} />
      </mesh>

      {/* outer rim */}
      <mesh position={[0, 0, COIN_THICKNESS / 2 + 0.024]}>
        <torusGeometry args={[COIN_RADIUS * 0.972, 0.038, 10, 128]} />
        <meshStandardMaterial
          color="#8a4c27"
          metalness={0.96}
          roughness={0.34}
          emissive="#321006"
          emissiveIntensity={0.15}
        />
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
        style={{ pointerEvents: "none" }}
      >
        <FrameLimiter />
        <CoinLights />
        <Suspense fallback={null}>
          <CoinScene rotationSpeed={rotationSpeed} />
          <Environment preset="night" environmentIntensity={0.38} />
          {bloomIntensity > 0 && (
            <EffectComposer multisampling={0} resolutionScale={0.65}>
              <Bloom
                intensity={bloomIntensity}
                luminanceThreshold={0.86}
                luminanceSmoothing={0.25}
                mipmapBlur
              />
            </EffectComposer>
          )}
        </Suspense>
      </Canvas>
    </div>
  );
}
