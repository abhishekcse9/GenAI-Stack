// inputNode.js
import { useState, useCallback } from "react";
import { Handle, Position, useReactFlow } from "reactflow";
import { MessageSquare } from "lucide-react";
import { NodeHeader } from "./nodeHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export const InputNode = ({ id, data }) => {
  const { setNodes } = useReactFlow();
  const [query, setQuery] = useState(data?.query || "");

  const updateNodeData = useCallback((field, value) => {
    setNodes((nds) =>
      nds.map((node) =>
        node.id === id
          ? {
            ...node,
            data: {
              ...node.data,
              [field]: value
            },
            inputData: {
              ...node.inputData,
              [field]: value
            }
          }
          : node
      )
    );
  }, [id, setNodes]);

  const handleQueryChange = (e) => {
    const value = e.target.value;
    setQuery(value);
    updateNodeData('query', value);
  };

  return (
    <>
      <Card className="w-80 shadow-sm border border-gray-200">
        <NodeHeader
          icon={<MessageSquare className="w-5 h-5 text-gray-600" />}
          title="User Query"
        />

        <CardContent className="p-0">
          <div className="bg-blue-50 p-4">
            <p className="text-sm text-gray-700">Enter point for querys</p>
          </div>

          <div className="p-4">
            <div className="space-y-3">
              <div>
                <Label className="text-sm font-medium text-gray-900">
                  User Query
                </Label>
                <Textarea
                  placeholder="Write your query here"
                  value={query}
                  onChange={handleQueryChange}
                  className="mt-2 min-h-[80px] resize-none w-full"
                />
              </div>
            </div>

            <div className="flex justify-end mt-4 relative">
              <div className="flex items-center space-x-2">
                <span className="text-sm font-medium text-gray-900">Query</span>
                  <Handle
                    type="source"
                    position={Position.Right}
                    id={`${id}-value`}
                    className="w-4 h-4 !bg-yellow-400 border-0 absolute top-0 right-0 transform translate-x-1/2 -translate-y-1/2"
                    style={{
                      padding: "5px",
                      position: "absolute",
                      right: "-22px",
                      top: "50%",
                      transform: "translateY(-50%)",
                    }}
                  />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
};