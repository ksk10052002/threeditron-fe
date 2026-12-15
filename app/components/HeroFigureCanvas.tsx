"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { Suspense, useMemo, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { Box3, Vector3, type Group } from "three";

// Use a site-root URL for a GLB in public/.
const heroFigureUrl = "/hero-figure.glb";
// const heroFigureUrl = "/ip-minecraft__alex__real__sexy.glb";
// const heroFigureUrl = "/queens_throne_elegance.glb";

function HeroFigure({ spinning }: { spinning: boolean }) {
  const figure = useRef<Group>(null);
  const { scene } = useGLTF(heroFigureUrl, false, false);
  const { offset, scale } = useMemo(() => {
    const bounds = new Box3().setFromObject(scene, true);
    const size = bounds.getSize(new Vector3());

    return {
      offset: bounds.getCenter(new Vector3()).negate(),
      scale: 74 / (Math.max(size.y, Math.hypot(size.x, size.z)) || 1),
    };
  }, [scene]);

  useFrame((_, delta) => {
    if (spinning && figure.current) {
      figure.current.rotation.y += Math.min(delta, 0.05) * 0.3;
    }
  });

  return (
    <group ref={figure} rotation={[0, -0.32, 0]} scale={scale}>
      <group position={offset}>
        <primitive object={scene} />
      </group>
    </group>
  );
}

export default function HeroFigureCanvas() {
  const reduceMotion = useReducedMotion();
  return (
    <Canvas
      aria-label="Interactive homepage 3D model"
      camera={{ position: [0, 9, 104], fov: 48 }}
      frameloop={reduceMotion ? "demand" : "always"}
    >
      <hemisphereLight args={["#ffffff", "#373044", 1.4]} />
      <directionalLight position={[-45, 60, 70]} intensity={2.1} />
      <directionalLight position={[55, -20, 35]} color="#c4d9ff" intensity={1} />

      <Suspense fallback={null}>
        <HeroFigure spinning={!reduceMotion} />
      </Suspense>

      <OrbitControls enablePan={false} minDistance={44} maxDistance={165} />
    </Canvas>
  );
}
