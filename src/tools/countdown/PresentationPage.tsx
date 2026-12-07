import { useLocation } from "react-router";
import { readDemo } from "./demo";
import { StageScene } from "./StageScene";

export function PresentationPage() {
  const { search } = useLocation();
  const { settings, sample } = readDemo(search);
  return (
    <main className="presentation-window" aria-label="Stage Countdown · muestra visual">
      <StageScene settings={settings} sample={sample} />
    </main>
  );
}
