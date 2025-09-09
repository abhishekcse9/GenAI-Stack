// draggableNode.js
import {
  MoreHorizontal,
  MessageSquare,
  Sparkles,
  BookOpen,
  Globe,
  FileOutput,
} from "lucide-react";

const getIcon = (type) => {
  switch (type) {
    case "customInput":
      return <MessageSquare className="w-4 h-4" />;
    case "llm":
      return <Sparkles className="w-4 h-4" />;
    case "knowledge":
      return <BookOpen className="w-4 h-4" />;
    case "websearch":
      return <Globe className="w-4 h-4" />;
    case "customOutput":
      return <FileOutput className="w-4 h-4" />;
    default:
      return <MessageSquare className="w-4 h-4" />;
  }
};

export const DraggableNode = ({ type, label }) => {
  const onDragStart = (event, nodeType) => {
    const appData = { nodeType };
    event.target.style.cursor = "grabbing";
    event.dataTransfer.setData(
      "application/reactflow",
      JSON.stringify(appData)
    );
    event.dataTransfer.effectAllowed = "move";
  };

  return (
    <div
      className={`${type} cursor-grab hover:bg-gray-50 transition-colors group`}
      onDragStart={(event) => onDragStart(event, type)}
      onDragEnd={(event) => (event.target.style.cursor = "grab")}
      draggable
    >
      <div className="flex items-center justify-between p-3 border border-gray-300 rounded-lg bg-white hover:border-gray-400 transition-colors">
        <div className="flex items-center space-x-3">
          <div className="text-gray-600">{getIcon(type)}</div>
          <span className="text-sm text-gray-800 font-normal">{label}</span>
        </div>
        <MoreHorizontal className="w-4 h-4 text-gray-400" />
      </div>
    </div>
  );
};
