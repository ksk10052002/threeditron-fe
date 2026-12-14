"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Box3, Vector3, type Group } from "three";
import axios from "axios";
import SplitFlapText from "../component/SplitFlapText";

const heroFigureUrl = "/hero-figure.glb";

function HeroFigure({ spinning }: { spinning: boolean }) {
  const figure = useRef<Group>(null);
  const { scene } = useGLTF(heroFigureUrl, false, false);
  const { offset, scale } = useMemo(() => {
    const bounds = new Box3().setFromObject(scene, true);
    const size = bounds.getSize(new Vector3());

    return {
      offset: bounds.getCenter(new Vector3()).negate(),
      scale: 68 / Math.max(size.y, Math.hypot(size.x, size.z)),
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

const Hero = () => {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    axios
      .get(`${process.env.NEXT_PUBLIC_API_URL}/wakeup`)
      .then((response) => console.log(response.data))
      .catch((err) => {
        console.log("Axios error", err);
        console.log("Unable to wake server from client side");
      });
  }, []);
  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: "easeOut" }}
      className="min-h-full w-full bg-[#09090b] text-white [--hero-glow-position:50%_78%] md:[--hero-glow-position:76%_55%]"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at var(--hero-glow-position), rgba(234, 179, 8, 0.24), transparent 48%), linear-gradient(160deg, #17171a 0%, #101012 52%, #09090b 100%)",
      }}
    >
      <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-8 lg:gap-10 px-4 sm:px-6 py-12 sm:py-16 lg:py-20 items-center">
        {/* LEFT TEXT */}
        <div>
          <div className="mb-5 mx-auto max-w-full">
            <SplitFlapText
              words={["THREEDITRON", "CIRCUIT LAB", "3D PRINTLAB"]}
              // text={"THREEDITRON"}
              text
              flipDuration={0.12}
              stagger={0.06}
              cycleDelay={2400}
              charset="alphanumeric"
              flipsPerChar={8}
              tileColor="#111827"
              textColor="#f8fafc"
              tileRadius={8}
              gap={6}
              fontSize={52}
              loop={true}
              padTo={11}
            />
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-4xl font-bold leading-tight text-balance">
            From your design to a{" "}
            <span className="text-yellow-500">finished 3D print</span>
          </h1>

          <p className="text-gray-400 mt-6 text-lg">
            From functional prototypes to display pieces, we print to your
            specifications. Upload your STL file and choose a material to see
            your price estimate instantly.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mt-8">
            <a
              href="/Stl"
              className="bg-yellow-500 text-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 text-center"
            >
              Get an Instant Quote
            </a>

            <a
              href="/Services"
              className="border border-yellow-500 px-6 py-3 rounded-lg hover:bg-yellow-500 hover:text-black text-center"
            >
              Explore Services
            </a>
          </div>
        </div>

        {/* RIGHT 3D MODEL */}
        <div className="h-[250px]">
          <Canvas
            aria-label="Interactive 3D model of a green dragon"
            camera={{ position: [0, 9, 104], fov: 48 }}
            frameloop={reduceMotion ? "demand" : "always"}
          >
            <hemisphereLight args={["#ffffff", "#373044", 1.4]} />
            <directionalLight position={[-45, 60, 70]} intensity={2.1} />
            <directionalLight position={[55, -20, 35]} color="#c4d9ff" intensity={1} />

            <Suspense fallback={null}>
              <HeroFigure spinning={!reduceMotion} />
            </Suspense>

            <OrbitControls enableZoom={false} enablePan={false} />
          </Canvas>
        </div>
      </div>
    </motion.section>
  );
};
export default Hero;
