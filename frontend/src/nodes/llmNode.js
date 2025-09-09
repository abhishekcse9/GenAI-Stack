// llmNode.js
import { useState, useCallback } from 'react';
import { Handle, Position, useReactFlow } from 'reactflow';
import { Sparkles, Eye, EyeOff, ChevronDown, ChevronUp } from 'lucide-react';
import { NodeHeader } from './nodeHeader';
import {
  Card,
  CardContent,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export const LLMNode = ({ id, data }) => {
  const { setNodes } = useReactFlow();
  const [model, setModel] = useState(data?.model || 'GPT 4o- Mini');
  const [apiKey, setApiKey] = useState(data?.apiKey || '');
  const [showApiKey, setShowApiKey] = useState(false);
  const [prompt, setPrompt] = useState(data?.prompt || 'You are a helpful AI assistant. Follow user query.');
  const [temperature, setTemperature] = useState(data?.temperature || '0.75');
  const [webSearchTool, setWebSearchTool] = useState(data?.webSearchTool ?? true);
  const [serfApi, setSerfApi] = useState(data?.serfApi || '');
  const [showSerfApi, setShowSerfApi] = useState(false);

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

  const handleModelChange = (value) => {
    setModel(value);
    updateNodeData('model', value);
  };

  const handleApiKeyChange = (e) => {
    const value = e.target.value;
    setApiKey(value);
    updateNodeData('apiKey', value);
  };

  const handlePromptChange = (e) => {
    const value = e.target.value;
    setPrompt(value);
    updateNodeData('prompt', value);
  };

  const handleTemperatureChange = (e) => {
    const value = e.target.value;
    setTemperature(value);
    updateNodeData('temperature', value);
  };

  const handleWebSearchChange = (checked) => {
    setWebSearchTool(checked);
    updateNodeData('webSearchTool', checked);
  };

  const handleSerfApiChange = (e) => {
    const value = e.target.value;
    setSerfApi(value);
    updateNodeData('serfApi', value);
  };

  return (
    <>
      <Card className="w-80 shadow-sm border border-gray-200">
        <NodeHeader
          icon={<Sparkles className="w-5 h-5 text-gray-600" />}
          title="LLM (OpenAI)"
        />

        <CardContent className="p-0">
          <div className="bg-blue-50 p-4">
            <p className="text-sm text-gray-700">Run a query with OpenAI LLM</p>
          </div>

          <div className="p-4">
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-medium text-gray-900">Model</Label>
                <Select value={model} onValueChange={handleModelChange}>
                  <SelectTrigger className="w-full mt-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GPT-4.1 mini">GPT-4.1 mini</SelectItem>
                    <SelectItem value="GPT 4o- Mini">GPT 4o Mini</SelectItem>
                    <SelectItem value="GPT-4">GPT-4</SelectItem>
                    <SelectItem value="GPT-4.1">GPT-4.1</SelectItem>
                    <SelectItem value="GPT-4.1 nano">GPT-4.1 nano</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-sm font-medium text-gray-900">API Key</Label>
                <div className="relative mt-2">
                  <Input
                    type={showApiKey ? "text" : "password"}
                    value={apiKey}
                    onChange={handleApiKeyChange}
                    placeholder="Enter your OpenAI API key"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2"
                  >
                    {showApiKey ? (
                      <EyeOff className="w-4 h-4 text-gray-400" />
                    ) : (
                      <Eye className="w-4 h-4 text-gray-400" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <Label className="text-sm font-medium text-gray-900">Prompt</Label>
                <Textarea
                  value={prompt}
                  onChange={handlePromptChange}
                  className="mt-2 min-h-[120px] resize-none text-sm"
                />
              </div>

              <div>
                <Label className="text-sm font-medium text-gray-900">Temperature</Label>
                <div className="relative mt-2">
                  <Input
                    type="text"
                    value={temperature}
                    onChange={handleTemperatureChange}
                    className="pr-10"
                  />
                  <div className="absolute right-3 top-1/2 transform -translate-y-1/2 flex flex-col">
                    <ChevronUp className="w-3 h-3 text-gray-400" />
                    <ChevronDown className="w-3 h-3 text-gray-400" />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium text-gray-900">WebSearch Tool</Label>
                <Switch
                  checked={webSearchTool}
                  onCheckedChange={handleWebSearchChange}
                />
              </div>

              {webSearchTool && (
                <div>
                  <Label className="text-sm font-medium text-gray-900">SERF API</Label>
                  <div className="relative mt-2">
                    <Input
                      type={showSerfApi ? "text" : "password"}
                      value={serfApi}
                      onChange={handleSerfApiChange}
                      placeholder="Enter your SERF API key"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSerfApi(!showSerfApi)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2"
                    >
                      {showSerfApi ? (
                        <EyeOff className="w-4 h-4 text-gray-400" />
                      ) : (
                        <Eye className="w-4 h-4 text-gray-400" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-between mt-4 relative">
              <div className="flex flex-col space-y-4">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 rounded-full relative">
                    <Handle
                      type="target"
                      position={Position.Left}
                      id={`${id}-context`}
                      className="w-3 h-3 !bg-purple-400 border-0"
                      style={{
                        padding: "5px",
                        position: 'absolute',
                        left: '-22px',
                        top: '50%',
                        transform: 'translateY(-50%)'
                      }}
                    />
                  </div>
                  <span className="text-sm font-medium text-gray-900" style={{ marginLeft: '-10px' }}>Content</span>
                </div>

                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 rounded-full relative">
                    <Handle
                      type="target"
                      position={Position.Left}
                      id={`${id}-query`}
                      className="w-3 h-3 !bg-purple-400 border-0"
                      style={{
                        padding: "5px",
                        position: 'absolute',
                        left: '-22px',
                        top: '50%',
                        transform: 'translateY(-50%)'
                      }}
                    />
                  </div>
                  <span className="text-sm font-medium text-gray-900" style={{ marginLeft: '-10px' }}>Query</span>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <span className="text-sm font-medium text-gray-900" style={{ marginRight: '-18px' }}>Output</span>
                <div className="w-3 h-3 rounded-full relative">
                  <Handle
                    type="source"
                    position={Position.Right}
                    id={`${id}-output`}
                    className="w-3 h-3 !bg-purple-400 border-0"
                    style={{
                      padding: "5px",
                      position: 'absolute',
                      right: '-22px',
                      top: '50%',
                      transform: 'translateY(-50%)'
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}