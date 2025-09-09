// nodeHeader.js
import { Settings } from "lucide-react";

export const NodeHeader = ({ icon, title }) => {
  return (
    <div className="flex items-center justify-between p-4 border-b border-gray-200">
      <div className="flex items-center space-x-2">
        {icon}
        <span className="font-medium text-gray-900">{title}</span>
      </div>
      <Settings className="w-4 h-4 text-gray-500" />
    </div>
  );
};
