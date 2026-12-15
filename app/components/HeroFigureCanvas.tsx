"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { Box3, Vector3, type Group } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

type SceneProps = {
  modelUrl: string;
  modelName: string;
  spinning: boolean;
  onStatus: (status: "ready" | "unavailable") => void;
  onInteractionStart: () => void;
  onInteractionEnd: () => void;
};

const cameraPosition: [number, number, number] = [0, 9, 104];
const cameraOptions = { position: cameraPosition, fov: 48 };
const slidePosition: [number, number, number] = [20, 0, 0];
const restingPosition: [number, number, number] = [0, 0, 0];
const initialRotation: [number, number, number] = [0, -0.32, 0];

class ModelBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFailure();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function HeroFigure({ modelUrl, spinning, slideIn, onStatus }: Pick<SceneProps, "modelUrl" | "spinning" | "onStatus"> & { slideIn: boolean }) {
  const figure = useRef<Group>(null);
  const { scene } = useGLTF(modelUrl, false, false);
  const { offset, scale } = useMemo(() => {
    // Cached rigged models can retain transforms from their previous slide.
    scene.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(scene, true);
    const size = bounds.getSize(new Vector3());

    return {
      offset: bounds.getCenter(new Vector3()).negate(),
      scale: 74 / (Math.max(size.y, Math.hypot(size.x, size.z)) || 1),
    };
  }, [scene]);

  useEffect(() => { onStatus("ready"); }, [onStatus]);

  useFrame((_, delta) => {
    const group = figure.current;
    if (!group) return;
    if (spinning) group.rotation.y += Math.min(delta, 0.05) * 0.3;
    if (slideIn && group.position.x > 0) group.position.x = Math.max(0, group.position.x - delta * 48);
  });

  return (
    <group ref={figure} position={slideIn ? slidePosition : restingPosition} rotation={initialRotation} scale={scale}>
      <group position={offset}>
        <primitive object={scene} />
      </group>
    </group>
  );
}

function CameraControls({ modelUrl, onInteractionStart, onInteractionEnd }: Pick<SceneProps, "modelUrl" | "onInteractionStart" | "onInteractionEnd">) {
  const controlsRef = useRef<OrbitControlsImpl>(null);

  useLayoutEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    controls.object.position.set(...cameraPosition);
    controls.target.set(0, 0, 0);
    controls.update();
    controls.saveState();
  }, [modelUrl]);

  return <OrbitControls ref={controlsRef} enablePan={false} minDistance={44} maxDistance={165} onStart={onInteractionStart} onEnd={onInteractionEnd} />;
}

export default function HeroFigureCanvas({ modelUrl, modelName, spinning, onStatus, onInteractionStart, onInteractionEnd }: SceneProps) {
  const reduceMotion = useReducedMotion();
  return (
    <Canvas
      aria-label={`Interactive 3D model of ${modelName}`}
      camera={cameraOptions}
      frameloop={reduceMotion ? "demand" : "always"}
      dpr={[1, 1.5]}
    >
      <hemisphereLight args={["#ffffff", "#373044", 1.4]} />
      <directionalLight position={[-45, 60, 70]} intensity={2.1} />
      <directionalLight position={[55, -20, 35]} color="#c4d9ff" intensity={1} />

      <ModelBoundary key={modelUrl} onFailure={() => onStatus("unavailable")}>
        <Suspense fallback={null}>
          <HeroFigure modelUrl={modelUrl} spinning={spinning && !reduceMotion} slideIn={!reduceMotion} onStatus={onStatus} />
        </Suspense>
      </ModelBoundary>

      <CameraControls modelUrl={modelUrl} onInteractionStart={onInteractionStart} onInteractionEnd={onInteractionEnd} />
    </Canvas>
  );
}
