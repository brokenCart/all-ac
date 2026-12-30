import { MapView } from "@/components/MapView";
import { SheetHead } from "@/components/SheetHead";

export default function Home() {
  return (
    <>
      <div className="page">
        <SheetHead />
      </div>
      <MapView />
    </>
  );
}
