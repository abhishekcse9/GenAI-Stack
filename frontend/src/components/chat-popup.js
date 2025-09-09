"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, Send } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { useReactFlow } from 'reactflow';
import { API_URL } from "@/lib/constants";

export default function ChatPopup({ onClose }) {
  const { getNodes, getEdges } = useReactFlow();
  const [messages, setMessages] = useState([
    {
      id: Date.now(),
      type: "ai",
      content: "Hello! I'm your AI assistant. I'm here to help you test and interact with your GenAI stack."
    }
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [preparationId, setPreparationId] = useState(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isThinking]);


  // Process query through workflow
  const processQuery = useCallback(async (query, prepId = null, history = []) => {
    try {
      const nodes = getNodes();
      const edges = getEdges();

      // Update input node with the query
      const updatedNodes = nodes.map(node => {
        if (node.type === 'customInput') {
          return {
            ...node,
            data: { ...node.data, query: query },
            inputData: { ...node.inputData, query: query }
          };
        }
        return node;
      });

      const workflowData = {
        nodes: updatedNodes,
        edges: edges,
        timestamp: new Date().toISOString(),
        history: history 
      };

      let url = `${API_URL}/pipelines/parse`;
      if (prepId) {
        url += `?preparation_id=${prepId}`;
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          "ngrok-skip-browser-warning": "true",
          "User-Agent": "Custom-User-Agent"
        },
        body: JSON.stringify(workflowData),
      });

      const result = await response.json();

      if (result.success) {
        const outputNode = Object.values(result.outputs).find(output => output.type === 'output');
        return outputNode ? outputNode.final_output : 'No output generated';
      } else {
        return `Error processing query: ${result.message}`;
      }
    } catch (error) {
      console.error('Error processing query:', error);
      return `Error: Failed to process your query. Please check your workflow configuration.`;
    }
  }, [getNodes, getEdges]);

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    const userMessage = {
      id: Date.now(),
      type: "user",
      content: inputValue,
    };

    const currentQuery = inputValue;
    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setIsThinking(true);

    try {
      let currentPrepId = preparationId;
      if (!currentPrepId) {
        console.log('Building stack for first-time preparation...');
        currentPrepId = localStorage.getItem('knowledge_preparation_id');
        if (currentPrepId) {
          setPreparationId(currentPrepId);
          console.log('Preparation ID set:', currentPrepId);
        }
      }

      const aiResponse = await processQuery(currentQuery, currentPrepId, messages);

      setIsThinking(false);

      const aiMessage = {
        id: Date.now() + 1,
        type: "ai",
        content: aiResponse,
      };

      setMessages((prev) => [...prev, aiMessage]);

    } catch (error) {
      console.error('Error in handleSendMessage:', error);
      setIsThinking(false);

      const errorMessage = {
        id: Date.now() + 1,
        type: "ai",
        content: "Sorry, I encountered an error processing your request. Please make sure your workflow is properly configured with all required nodes and connections.",
      };

      setMessages((prev) => [...prev, errorMessage]);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter") {
      handleSendMessage();
    }
  };


  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-[850px] h-[650px] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center">
              <div className="w-4 h-4 bg-white rounded-full flex items-center justify-center">
                <div className="w-2 h-2 bg-green-600 rounded-full"></div>
              </div>
            </div>
            <span className="font-semibold text-gray-900">
              GenAI Stack Chat
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 p-1"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && !isThinking && (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-12 h-12 bg-green-600 rounded-full flex items-center justify-center mb-4">
                <div className="w-6 h-6 bg-white rounded-full flex items-center justify-center">
                  <div className="w-3 h-3 bg-green-600 rounded-full"></div>
                </div>
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">
                GenAI Stack Chat
              </h3>
              <p className="text-gray-500 text-sm">
                Start a conversation to test your stack
              </p>
            </div>
          )}

          {messages.map((message) => (
            <div key={message.id} className="flex gap-3">
              {message.type === "user" ? (
                <>
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <div className="w-5 h-5 bg-blue-600 rounded flex items-center justify-center">
                      <span className="text-white text-xs font-bold">👤</span>
                    </div>
                  </div>
                  <div className="flex-1">
                    <p className="text-gray-900 text-sm leading-relaxed">
                      {message.content}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <div className="w-5 h-5 bg-green-600 rounded flex items-center justify-center">
                      <div className="w-2 h-2 bg-white rounded-full"></div>
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="text-gray-900 text-sm leading-relaxed prose prose-sm max-w-none prose-headings:text-gray-900 prose-p:text-gray-900 prose-strong:text-gray-900 prose-em:text-gray-700 prose-ul:text-gray-900 prose-ol:text-gray-900">
                      <ReactMarkdown>{message.content}</ReactMarkdown>
                    </div>
                  </div>
                </>
              )}
            </div>
          ))}

          {isThinking && (
            <div className="flex gap-3">
              <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <div className="w-5 h-5 bg-green-600 rounded flex items-center justify-center">
                  <div className="w-2 h-2 bg-white rounded-full"></div>
                </div>
              </div>
              <div className="flex-1">
                <p className="text-gray-500 text-sm">Thinking...</p>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 border-t border-gray-200">
          <div className="flex gap-2">
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Send a message"
              className="flex-1 border-gray-300 focus:border-gray-400 focus:ring-0"
              disabled={isThinking}
            />
            <Button
              onClick={handleSendMessage}
              disabled={!inputValue.trim() || isThinking}
              size="sm"
              className="bg-gray-900 hover:bg-gray-800 text-white px-3"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
