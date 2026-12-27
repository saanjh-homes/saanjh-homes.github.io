import { Footer } from "@/components/layout/Footer";
import { CarsTeaser } from "@/components/sections/CarsTeaser";
import { ChooseFloor } from "@/components/sections/ChooseFloor";
import { DayOfLight } from "@/components/sections/DayOfLight";
import { FogNight } from "@/components/sections/FogNight";
import { Hero } from "@/components/sections/Hero";
import { Grounds } from "@/components/sections/Grounds";
import { HomeSlider } from "@/components/sections/HomeSlider";
import { Places } from "@/components/sections/Places";
import { Terraces } from "@/components/sections/Terraces";
import { WalkHome } from "@/components/sections/WalkHome";
import { Weathers } from "@/components/sections/Weathers";
import { Later } from "@/components/ui/Later";

export default function Home() {
  return (
    <>
      <Hero />
      <Later>
        <DayOfLight />
        <FogNight />
        <Weathers />
        <ChooseFloor />
        {/* from here on the living picture rests. Paper sections have their own ground, the open ones look through to the 3D layer */}
        <div id="paper" className="relative">
          <Terraces />
          <Grounds />
          <Places />
          <div className="relative bg-slate">
            <CarsTeaser />
            <HomeSlider />
          </div>
          {/* the last picture of the page is the evening on the balcony */}
          <WalkHome />
          <Footer />
        </div>
      </Later>
    </>
  );
}
