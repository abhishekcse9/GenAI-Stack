// Home.js
import { PipelineToolbar } from "@/components/toolbar";
import { PipelineUI } from "@/components/ui";
import { SubmitButton } from "@/components/submit";
import { Header } from "@/components/header";

export default function Home() {
  return (
    <div className="h-screen bg-gray-100 flex flex-col">
      <Header />
      <div className="flex flex-1 min-h-0">
        <PipelineToolbar />
        <div className="flex-1 relative">
          <PipelineUI />
          <SubmitButton />
        </div>
      </div>
    </div>
  );
}