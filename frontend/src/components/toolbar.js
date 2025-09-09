// toolbar.js
"use client";
import { DraggableNode } from "@/components/draggableNode";
import { MessageSquare} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import ChatPopup from "@/components/chat-popup";


export const PipelineToolbar = () => {
  const [isChatOpen, setIsChatOpen] = useState(false);

  return (
    <div className="w-64 bg-white border-r border-gray-200 flex flex-col">
      {/* Chat With AI Header */}
      <div className="p-4 bg-gray-50 border-b border-gray-200">
        <Button
          variant="outline"
          onClick={() => setIsChatOpen(true)}
          size="lg"
          className="w-full justify-between items-center gap-3 px-6 py-3 rounded-lg bg-white border-gray-200 hover:bg-gray-100 transition-colors"
        >
          <span className="font-medium text-gray-900">Chat With AI</span>
          <MessageSquare className="w-5 h-5 text-gray-600" />
        </Button>

        {isChatOpen && <ChatPopup onClose={() => setIsChatOpen(false)} />}
      </div>

      {/* Components Section */}
      <div className="p-4">
        <h3 className="text-sm font-normal text-gray-700 mb-4">Components</h3>
        <div className="space-y-3">
          <DraggableNode type="customInput" label="User Query" />
          <DraggableNode type="llm" label="LLM (OpenAI)" />
          <DraggableNode type="knowledge" label="Knowledge Base" />
          <DraggableNode type="customOutput" label="Output" />
        </div>
      </div>
    </div>
  );
};
