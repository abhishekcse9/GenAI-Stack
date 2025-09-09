// outputNode.js
import { useState, useCallback } from 'react';
import { Handle, Position, useReactFlow } from 'reactflow';
import { FileOutput } from 'lucide-react';
import { NodeHeader } from './nodeHeader';
import {
  Card,
  CardContent,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"

export const OutputNode = ({ id, data }) => {
  const { setNodes } = useReactFlow();
  
  const updateNodeData = useCallback((field, value) => {
    setNodes((nds) =>
      nds.map((node) =>
        node.id === id
          ? {
            ...node,
            data: {
              ...node.data,
              [field]: value
            }
          }
          : node
      )
    );
  }, [id, setNodes]);

  return (
    <>
      <Card className="w-80 shadow-sm border border-gray-200">
        <NodeHeader
          icon={<FileOutput className="w-5 h-5 text-gray-600" />}
          title="Output"
        />

        <CardContent className="p-0">
          <div className="bg-blue-50 p-4">
            <p className="text-sm text-gray-500">Output of the result nodes as text</p>
          </div>


          <div className="p-4">
            <div className="space-y-3">
              <div>
                <Label className="text-sm font-medium text-gray-900">Output Text</Label>
                <div className="mt-2 min-h-[80px] bg-gray-50 rounded-md p-3 border border-gray-200">
                  <p className="text-sm text-gray-500">Output will be generated based on query</p>
                </div>
              </div>
            </div>

            <div className="flex justify-start mt-4 relative">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 rounded-full relative">
                  <Handle
                    type="target"
                    position={Position.Left}
                    id={`${id}-value`}
                    className="w-3 h-3 !bg-green-400 border-0 absolute top-0 left-0 transform -translate-x-1/2 -translate-y-1/2"
                    style={{
                      padding: "5px",
                      position: 'absolute',
                      left: '-22px',
                      top: '50%',
                      transform: 'translateY(-50%)'
                    }}
                  />
                </div>
                <span className="text-sm font-medium text-gray-900" style={{ marginLeft: '-10px' }}>Output</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}