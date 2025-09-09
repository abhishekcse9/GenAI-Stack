// knowledgeBaseNode.js
import { useState, useCallback, useRef } from 'react';
import { Handle, Position, useReactFlow } from 'reactflow';
import { BookOpen, Upload, Eye, EyeOff, ChevronDown, X } from 'lucide-react';
import { NodeHeader } from './nodeHeader';
import {
  Card,
  CardContent,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { API_URL } from "@/lib/constants";


export const KnowledgeBaseNode = ({ id, data }) => {
  const { setNodes } = useReactFlow();
  const fileInputRef = useRef(null);
  const [embeddingModel, setEmbeddingModel] = useState(data?.embeddingModel || 'text-embedding-3-small');
  const [apiKey, setApiKey] = useState(data?.apiKey || '');
  const [showApiKey, setShowApiKey] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(data?.uploadedFile || null);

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

  const handleEmbeddingModelChange = (value) => {
    setEmbeddingModel(value);
    updateNodeData('embeddingModel', value);
  };

  const handleApiKeyChange = (e) => {
    const value = e.target.value;
    setApiKey(value);
    updateNodeData('apiKey', value);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const formData = new FormData();
      formData.append('file', file);

      const urlParams = new URLSearchParams(window.location.search);
      fetch(`${API_URL}/upload-file/${urlParams.get('id') || ''}`, {
        method: 'POST',
        headers: {
          "ngrok-skip-browser-warning": "true",
          "User-Agent": "Custom-User-Agent"
        },
        body: formData,
      })
        .then(response => response.json())
        .then(data => {
          const fileData = {
            name: data.filename,
            size: file.size,
            type: file.type,
            file_id: data.file_id
          };
          setUploadedFile(fileData);
          updateNodeData('uploadedFile', fileData);
        })
        .catch(error => {
          console.error('Error uploading file:', error);
        });
    }
  };

  const handleFileRemove = () => {
    setUploadedFile(null);
    updateNodeData('uploadedFile', null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUploadClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  return (
    <>
      <Card className="w-80 shadow-sm border border-gray-200">
        <NodeHeader
          icon={<BookOpen className="w-5 h-5 text-gray-600" />}
          title="Knowledge Base"
        />

        <CardContent className="p-0">
          <div className="bg-blue-50 p-4">
            <p className="text-sm text-gray-700">Let LLM search info in your file</p>
          </div>


          <div className="p-4">
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-medium text-gray-900">File for Knowledge Base</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileUpload}
                  accept=".pdf,.txt,.doc,.docx"
                  className="hidden"
                />
                {!uploadedFile ? (
                  <div
                    className="mt-2 border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-gray-400 transition-colors"
                    onClick={handleUploadClick}
                  >
                    <div className="flex flex-col items-center space-y-2">
                      <Upload className="w-5 h-5 text-green-500" />
                      <span className="text-sm text-green-500 font-medium">Upload File</span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 border border-gray-300 rounded-lg p-3 bg-gray-50">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Upload className="w-4 h-4 text-green-500" />
                        <span className="text-sm font-medium text-gray-700">{uploadedFile.name}</span>
                      </div>
                      <button
                        onClick={handleFileRemove}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {(uploadedFile.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                )}
              </div>

              <div>
                <Label className="text-sm font-medium text-gray-900">Embedding Model</Label>
                <Select value={embeddingModel} onValueChange={handleEmbeddingModelChange}>
                  <SelectTrigger className="w-full mt-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text-embedding-3-small">text-embedding-3-small</SelectItem>
                    <SelectItem value="text-embedding-3-large">text-embedding-3-large</SelectItem>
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
            </div>

            <div className="flex justify-between mt-4 relative">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3  rounded-full relative">
                  <Handle
                    type="target"
                    position={Position.Left}
                    id={`${id}-query`}
                    className="w-3 h-3 !bg-orange-400 border-0 absolute top-0 left-0 transform -translate-x-1/2 -translate-y-1/2"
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

              <div className="flex items-center space-x-2">
                <span className="text-sm font-medium text-gray-900" style={{ marginRight: '-18px' }}>Context</span>
                <div className="w-3 h-3  rounded-full relative">
                  <Handle
                    type="source"
                    position={Position.Right}
                    id={`${id}-context`}
                    className="w-3 h-3 !bg-orange-400 border-0 absolute top-0 right-0 transform translate-x-1/2 -translate-y-1/2"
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