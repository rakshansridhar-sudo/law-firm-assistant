import Workspace from "@/components/Workspace";
import { firm } from "@/firm.config";

export default function Home() {
  return (
    <>
      <header>
        <p className="eyebrow">
          {firm.name} · {firm.label}
        </p>
        <h1>Law Firm Assistant</h1>
        <p className="explain">
          AI prepares a first version of routine paperwork. Staff check each item against its source document, then
          approve, edit or reject it. It does not give legal advice.
        </p>
      </header>
      <Workspace />
    </>
  );
}
