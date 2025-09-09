// submit.js
"use client";
import { useCallback } from 'react';
import { useReactFlow } from 'reactflow';
import { toast } from "sonner"
import { Play } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useState, useEffect } from "react";
import { API_URL } from "@/lib/constants";

export const SubmitButton = () => {
  const [isLoading, setIsLoading] = useState(false);


  const { getNodes, getEdges } = useReactFlow();

  const extractNodeData = (nodes) => {
    return nodes.map(node => {
      const baseData = {
        id: node.id,
        type: node.type,
        position: node.position,
        data: node.data || {}
      };

      switch (node.type) {
        case 'customInput':
          return {
            ...baseData,
            inputData: {
              query: node.data?.query || '',
              inputName: node.data?.inputName || '',
              inputType: node.data?.inputType || 'Text'
            }
          };

        case 'llm':
          return {
            ...baseData,
            inputData: {
              model: node.data?.model || 'GPT 4o- Mini',
              apiKey: node.data?.apiKey || '',
              prompt: node.data?.prompt || '',
              temperature: node.data?.temperature || '0.75',
              webSearchTool: node.data?.webSearchTool ?? true,
              serfApi: node.data?.serfApi || ''
            }
          };

        case 'knowledge':
          return {
            ...baseData,
            inputData: {
              embeddingModel: node.data?.embeddingModel || 'text-embedding-3-large',
              apiKey: node.data?.apiKey || '',
              uploadedFile: node.data?.uploadedFile || null
            }
          };

        case 'customOutput':
          return {
            ...baseData,
            inputData: {
              outputName: node.data?.outputName || '',
              outputType: node.data?.outputType || 'Text',
              outputText: node.data?.outputText || ''
            }
          };

        default:
          return baseData;
      }
    });
  };

  const handleClick = useCallback(async () => {
    try {
      setIsLoading(true);
      const nodes = getNodes();
      const edges = getEdges();

      const nodesWithData = extractNodeData(nodes);

      const workflowData = {
        nodes: nodesWithData,
        edges: edges,
        timestamp: new Date().toISOString()
      };

      console.log('Workflow Data:', workflowData);
      console.log('Nodes with Input Data:', nodesWithData);
      console.log('Edges:', edges);

      const urlParams = new URLSearchParams(window.location.search);
      const workflowId = urlParams.get('id');
      const response = await fetch(`${API_URL}/buildstack/${workflowId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          "ngrok-skip-browser-warning": "true",
          "User-Agent": "Custom-User-Agent"
        },
        body: JSON.stringify(workflowData),
      });

      if (response.ok) {
        setIsLoading(false);
        const result = await response.json();
        console.log('Full response:', result);
        
        if (result.knowledge_preparation_id) {
          localStorage.setItem('knowledge_preparation_id', result.knowledge_preparation_id);
          console.log('Knowledge preparation ID saved to localStorage:', result.knowledge_preparation_id);
        }

        toast("Your results!", {
          description: (
            <>
              <div><strong>Workflow processed successfully!</strong></div>
            </>
          ),
          action: {
            label: "Close",
            onClick: () => console.log("Close"),
          },
        });
      } else {
        setIsLoading(false);
        throw new Error('Failed to submit workflow');
      }

    } catch (error) {
      setIsLoading(false);
      console.error('Error submitting workflow:', error);
      toast.error("Failed to submit workflow");
    }
  }, [getNodes, getEdges]);

  return (
    <div className="absolute bottom-6 right-6">
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={handleClick}
              className="relative bg-green-500 hover:bg-green-600 text-white rounded-full p-3 shadow-md transition-colors"
            >
              {isLoading ? (
                <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Play className="w-6 h-6" fill="white" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="left">
            <p>Build Stack</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
};