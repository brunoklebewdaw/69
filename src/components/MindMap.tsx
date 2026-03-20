import { useCallback, useEffect, useState, useRef } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  useReactFlow,
  addEdge,
  Connection,
  Edge,
  Node,
  Panel,
  ReactFlowProvider,
  BackgroundVariant,
  ConnectionMode,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { io, Socket } from 'socket.io-client';
import { v4 as uuidv4 } from 'uuid';
import { Plus, Trash2, Edit2, Brain, Sparkles, Download, Camera } from 'lucide-react';
import { toPng } from 'html-to-image';
import { IdeaNode } from './IdeaNode';

const initialNodes: Node[] = [
  {
    id: '1',
    position: { x: 400, y: 300 },
    data: { label: 'Ideia Central', description: 'Clique para editar', icon: 'bulb' },
    type: 'idea',
  },
];

const initialEdges: Edge[] = [];

const MindMapWithFlow = () => {
  const { deleteElements, fitView } = useReactFlow();
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [activeMapId, setActiveMapId] = useState('default');
  const [mapsList, setMapsList] = useState<{id: string, name: string}[]>([]);
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [isConnected, setIsConnected] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const isRemoteUpdate = useRef(false);

  const onDeleteNode = useCallback((nodeId: string) => {
    deleteElements({ nodes: [{ id: nodeId }] });
  }, [deleteElements]);

  const nodeTypesWithDelete = {
    idea: (props: any) => <IdeaNode {...props} onDelete={onDeleteNode} />,
  };

  const saveMapAsImage = async () => {
    if (!reactFlowWrapper.current) return;
    
    setIsSaving(true);
    
    const mapName = mapsList.find(m => m.id === activeMapId)?.name || 'mapa';
    const fileName = `${mapName.replace(/\s+/g, '_')}_${Date.now()}.png`;
    
    try {
      const dataUrl = await toPng(reactFlowWrapper.current, {
        backgroundColor: '#121212',
        pixelRatio: 2,
        filter: (node) => {
          const excludeClasses = ['react-flow__minimap', 'react-flow__controls'];
          if (node.className) {
            return !excludeClasses.some((cls) => node.className.includes(cls));
          }
          return true;
        },
      });
      
      const link = document.createElement('a');
      link.download = fileName;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Erro ao salvar imagem:', err);
      alert('Erro ao salvar imagem');
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    const socket = io(typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      socket.emit('get-mindmaps-list');
      socket.emit('get-mindmap', activeMapId);
    });

    socket.on('mindmaps-list', (maps: {id: string, name: string}[]) => {
      setMapsList(maps);
    });

    socket.on('mindmap-init', (payload: { id: string, data: { nodes: Node[]; edges: Edge[] } }) => {
      if (payload.id === activeMapId) {
        const data = payload.data;
        if (data && data.nodes && data.nodes.length > 0) {
          isRemoteUpdate.current = true;
          setNodes(data.nodes);
          setEdges(data.edges || []);
        } else {
          isRemoteUpdate.current = true;
          setNodes(initialNodes);
          setEdges(initialEdges);
          socket.emit('mindmap-update', { id: activeMapId, data: { nodes: initialNodes, edges: initialEdges } });
        }
      }
    });

    socket.on('mindmap-update', (payload: { id: string, data: { nodes: Node[]; edges: Edge[] } }) => {
      if (payload.id === activeMapId) {
        isRemoteUpdate.current = true;
        setNodes(payload.data.nodes);
        setEdges(payload.data.edges);
      }
    });

    socket.on('mindmap-created', ({ id, name }: { id: string, name: string }) => {
      setMapsList(prev => [...prev, { id, name }]);
    });

    socket.on('mindmap-deleted', (id: string) => {
      setMapsList(prev => prev.filter(m => m.id !== id));
      if (activeMapId === id) {
        setActiveMapId('default');
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [activeMapId, setNodes, setEdges]);

  useEffect(() => {
    if (socketRef.current) {
      socketRef.current.emit('get-mindmap', activeMapId);
    }
  }, [activeMapId]);

  useEffect(() => {
    if (isRemoteUpdate.current) {
      isRemoteUpdate.current = false;
      return;
    }
    if (socketRef.current && isConnected) {
      socketRef.current.emit('mindmap-update', { id: activeMapId, data: { nodes, edges } });
    }
  }, [nodes, edges, isConnected, activeMapId]);

  const onConnect = useCallback(
    (params: Connection | Edge) => {
      setEdges((eds) => addEdge({
        ...params,
        markerEnd: { type: MarkerType.ArrowClosed, width: 15, height: 15, color: '#6366f1' },
      }, eds));
    },
    [setEdges]
  );

  const addNode = () => {
    const newNode: Node = {
      id: uuidv4(),
      position: { x: Math.random() * 300 + 200, y: Math.random() * 300 + 150 },
      data: { label: 'Nova Ideia', description: '', icon: 'bulb' },
      type: 'idea',
    };
    setNodes((nds) => [...nds, newNode]);
  };

  const createNewMap = () => {
    const name = window.prompt('Nome do novo mapa:');
    if (name) {
      const newId = `map-${uuidv4()}`;
      if (socketRef.current) {
        socketRef.current.emit('create-mindmap', { id: newId, name });
      }
      setActiveMapId(newId);
      setNodes(initialNodes);
      setEdges(initialEdges);
    }
  };

  const deleteMap = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (id === 'default') return;
    if (confirm('Tem certeza que deseja excluir este mapa?')) {
      if (socketRef.current) {
        socketRef.current.emit('delete-mindmap', id);
      }
    }
  };

  const renameMap = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const currentName = mapsList.find(m => m.id === id)?.name || '';
    const newName = window.prompt('Novo nome:', currentName);
    if (newName && newName !== currentName) {
      setMapsList(prev => prev.map(m => m.id === id ? { ...m, name: newName } : m));
    }
  };

  return (
    <div className="w-full h-full relative flex bg-[#121212]">
      <div className="w-56 bg-[#1a1a1a] border-r border-white/10 flex flex-col z-10">
        <div className="p-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Mapas Mentais</h2>
              <p className="text-xs text-gray-500">{mapsList.length} mapas</p>
            </div>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
          {mapsList.map((map) => (
            <div
              key={map.id}
              className={`group flex items-center gap-1 ${activeMapId === map.id ? 'bg-indigo-500/20 text-indigo-300' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'}`}
            >
              <button
                onClick={() => setActiveMapId(map.id)}
                className="flex-1 text-left px-3 py-2 rounded-lg text-sm transition-colors truncate flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                {map.name}
              </button>
              {map.id !== 'default' && (
                <>
                  <button
                    onClick={(e) => renameMap(map.id, e)}
                    className="p-1.5 rounded opacity-0 group-hover:opacity-100 hover:bg-white/10 transition-opacity"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => deleteMap(map.id, e)}
                    className="p-1.5 rounded opacity-0 group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400 transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
        
        <div className="p-2 border-t border-white/10">
          <button
            onClick={createNewMap}
            className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2.5 rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            Novo Mapa
          </button>
        </div>
      </div>

      <div className="flex-1 relative" ref={reactFlowWrapper}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypesWithDelete}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          colorMode="dark"
          connectionMode={ConnectionMode.Loose}
          fitView
          proOptions={{ hideAttribution: true }}
          defaultEdgeOptions={{
            style: { stroke: '#6366f1', strokeWidth: 2 },
          }}
        >
          <Controls />
          <MiniMap nodeStrokeColor="#555" nodeColor="#333" maskColor="#00000080" />
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#333" />
          
          <Panel position="top-right" className="flex gap-2">
            <button
              onClick={addNode}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
            >
              <Plus className="w-4 h-4" />
              Nova Ideia
            </button>
            <button
              onClick={saveMapAsImage}
              disabled={isSaving}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
            >
              <Camera className="w-4 h-4" />
              {isSaving ? 'Salvando...' : 'Salvar Imagem'}
            </button>
          </Panel>
          
          <Panel position="top-left">
            <div className="bg-[#1a1a1a] border border-white/10 px-3 py-1.5 rounded-lg text-xs text-gray-400 flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`} />
              {isConnected ? 'Conectado' : 'Desconectado'}
            </div>
          </Panel>
        </ReactFlow>
      </div>
    </div>
  );
};

export function MindMap() {
  return (
    <ReactFlowProvider>
      <MindMapWithFlow />
    </ReactFlowProvider>
  );
}
