"use client";
import { useEffect, useRef, useState } from "react";
import SplitFlapText from "../component/SplitFlapText";
import { useSiteFeatures } from "@/app/context/SiteFeaturesContext";
import HeroModelCarousel from "./HeroModelCarousel";

const Hero = () => {
  const { stlUploads, quotes } = useSiteFeatures();
  const instantQuotes = stlUploads && quotes;
  const figure = useRef<HTMLDivElement>(null);
  const [showFigure, setShowFigure] = useState(false);
  useEffect(() => {
    const target = figure.current;
    if (!target) return;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      timer = window.setTimeout(() => setShowFigure(true), 1300);
    }, { rootMargin: "120px" });
    observer.observe(target);
    return () => { observer.disconnect(); window.clearTimeout(timer); };
  }, []);

  return (
    <section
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
            specifications. {instantQuotes
              ? "Upload your STL file and choose a material for an instant estimate."
              : "Tell us about your project and we’ll help you choose a material and finish."}
          </p>

          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mt-8">
            <a
              href={instantQuotes ? "/Stl" : "/Contact_Us"}
              className="bg-yellow-500 text-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 text-center"
            >
              {instantQuotes ? "Get an Instant Quote" : "Discuss Your Project"}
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
        <div ref={figure} className="min-w-0">
          <HeroModelCarousel enabled={showFigure} />
        </div>
      </div>
    </section>
  );
};
export default Hero;
