// ui.js
"use client";

import React from "react"
import { useState, useRef, useCallback } from 'react';
import ReactFlow, { Controls, Background, MiniMap } from 'reactflow';
import { useStore } from '@/lib/store';
import { shallow } from 'zustand/shallow';
import { InputNode } from '@/nodes/inputNode';
import { LLMNode } from '@/nodes/llmNode';
import { OutputNode } from '@/nodes/outputNode';
import { KnowledgeBaseNode } from '@/nodes/knowledgeBaseNode';


import { Handle, Position } from 'reactflow';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import 'reactflow/dist/style.css';


export const loadData = () => {
  const data = localStorage.getItem('nodelist');
  return data ? JSON.parse(data) : [];
};

const nodelist = loadData();
console.log(nodelist);


const generateNodeCode = (nodename, nodedescription, is_sourcenode, fields) => {
  const Component = () => {
    return (
      <div>
        <Card>
          <CardHeader>
            <CardTitle>{nodename}</CardTitle>
            <CardDescription>{nodedescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <div>
              <div className='flex flex-col'>
                {fields.map((field) => {
                  const { id, label, fieldtype, defaultvalue } = field;
                  let inputElement;

                  switch (fieldtype) {
                    case "string":
                      inputElement = <Input type="text" value={defaultvalue} />;
                      break;
                    case "bool":
                      inputElement = (
                        <div className="flex items-center space-x-2">
                          <Switch checked={true} />
                          <Label>Boolean</Label>
                        </div>
                      );
                      break;
                    case "number":
                      inputElement = <Input type="number" value={defaultvalue} />;
                      break;
                    default:
                      inputElement = <Textarea value={defaultvalue} />;
                      break;
                  }

                  return (
                    <div key={id} className="grid gap-3 mt-3">
                      <Label htmlFor={id}>{label}:</Label>
                      {inputElement}
                    </div>
                  );
                })}
              </div>
              {is_sourcenode ? (<Handle
                type='source'
                position={Position.Right}
              />) : (<Handle
                type='target'
                position={Position.Left}
              />)}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };

  Component.displayName = nodename;
  return Component;
};


const getUserNodes = nodelist.reduce((acc, node) => {
  const { nodename, nodedescription, is_sourcenode, fields } = node;
  acc[nodename] = generateNodeCode(nodename, nodedescription, is_sourcenode, fields);
  console.log(acc)
  return acc;
}, {});


const gridSize = 20;
const proOptions = { hideAttribution: true };
const nodeTypes = {
  customInput: InputNode,
  llm: LLMNode,
  customOutput: OutputNode,
  knowledge: KnowledgeBaseNode,
};

Object.assign(nodeTypes, getUserNodes);

const selector = (state) => ({
  nodes: state.nodes,
  edges: state.edges,
  getNodeID: state.getNodeID,
  addNode: state.addNode,
  onNodesChange: state.onNodesChange,
  onEdgesChange: state.onEdgesChange,
  onConnect: state.onConnect,
});

export const PipelineUI = () => {
  const reactFlowWrapper = useRef(null);
  const [reactFlowInstance, setReactFlowInstance] = useState(null);
  const {
    nodes,
    edges,
    getNodeID,
    addNode,
    onNodesChange,
    onEdgesChange,
    onConnect
  } = useStore(selector, shallow);

  const getInitNodeData = (nodeID, type) => {
    let nodeData = { id: nodeID, nodeType: `${type}` };
    return nodeData;
  }

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();

      const reactFlowBounds = reactFlowWrapper.current.getBoundingClientRect();
      if (event?.dataTransfer?.getData('application/reactflow')) {
        const appData = JSON.parse(event.dataTransfer.getData('application/reactflow'));
        const type = appData?.nodeType;

        if (typeof type === 'undefined' || !type) {
          return;
        }

        const position = reactFlowInstance.project({
          x: event.clientX - reactFlowBounds.left,
          y: event.clientY - reactFlowBounds.top,
        });

        const nodeID = getNodeID(type);
        const newNode = {
          id: nodeID,
          type,
          position,
          data: getInitNodeData(nodeID, type),
        };

        addNode(newNode);
      }
    },
    [reactFlowInstance]
  );

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  return (
    <div ref={reactFlowWrapper} className="w-full h-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onInit={setReactFlowInstance}
        nodeTypes={nodeTypes}
        proOptions={proOptions}
        snapGrid={[gridSize, gridSize]}
        connectionLineType='smoothstep'
      >
        <Background color="#aaa" gap={gridSize} />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
}
