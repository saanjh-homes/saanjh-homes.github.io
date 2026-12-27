import { SceneSection } from "@/components/scene/SceneSection";
import { RevealText } from "@/components/ui/Reveal";

export function FogNight() {
  return (
    <SceneSection id="fog" mode="fog" label="Fog in the garden at night" className="shell !h-[125vh]">
      <div className="flex max-w-[430px] wide:max-w-[min(430px,36vw)] flex-col gap-4 pt-[14vh] wide:pt-[30vh]">
        <RevealText as="h2" className="t-xl">At night the garden keeps its fog</RevealText>
        <RevealText className="lead">
          <span className="pointer-coarse:hidden">Move over the trees. The fog opens around you and closes again.</span>
          <span className="hidden pointer-coarse:inline">Touch the trees. The fog opens under your finger and closes again.</span>
        </RevealText>
      </div>
    </SceneSection>
  );
}
