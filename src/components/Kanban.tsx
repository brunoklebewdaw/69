import { useState, useEffect, useCallback } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { io, Socket } from 'socket.io-client';
import { Plus, GripVertical, CheckCircle2, Trash2, Kanban as KanbanIcon } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

type Card = {
  id: string;
  title: string;
  description: string;
  order: number;
};

type Column = {
  id: string;
  title: string;
  order: number;
  cards: Card[];
};

type KanbanBoard = {
  id: string;
  name: string;
  columns: Column[];
};

export function Kanban() {
  const [activeBoardId, setActiveBoardId] = useState('default');
  const [boardsList, setBoardsList] = useState<{id: string, name: string}[]>([]);
  const [boardData, setBoardData] = useState<KanbanBoard>({ id: 'default', name: 'Quadro Kanban', columns: [] });
  const [isConnected, setIsConnected] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    const newSocket = io(typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
    setSocket(newSocket);

    newSocket.on('connect', () => {
      setIsConnected(true);
      newSocket.emit('get-kanbans-list');
      newSocket.emit('get-kanban', activeBoardId);
    });

    newSocket.on('kanbans-list', (boards: {id: string, name: string}[]) => {
      setBoardsList(boards);
    });

    newSocket.on('kanban-init', (data: { id: string, name: string, columns: Column[] }) => {
      if (data.id === activeBoardId) {
        setBoardData({ id: data.id, name: data.name, columns: data.columns || [] });
      }
    });

    newSocket.on('kanban-update', (data: { id: string, data: KanbanBoard }) => {
      if (data.id === activeBoardId) {
        setBoardData(data.data);
      }
    });

    newSocket.on('kanban-created', ({ id, name }: { id: string, name: string }) => {
      setBoardsList(prev => [...prev, { id, name }]);
    });

    newSocket.on('kanban-deleted', (id: string) => {
      setBoardsList(prev => prev.filter(b => b.id !== id));
      if (activeBoardId === id) {
        setActiveBoardId('default');
      }
    });

    return () => {
      newSocket.disconnect();
    };
  }, [activeBoardId]);

  const updateBoard = useCallback((newData: KanbanBoard) => {
    setBoardData(newData);
    if (socket && isConnected) {
      socket.emit('kanban-update', { id: activeBoardId, data: newData });
    }
  }, [socket, isConnected, activeBoardId]);

  const createNewBoard = () => {
    const name = window.prompt('Nome do novo quadro:');
    if (name) {
      const newId = `kanban-${uuidv4()}`;
      socket?.emit('create-kanban', { id: newId, name });
      setActiveBoardId(newId);
      setBoardData({ id: newId, name, columns: [] });
    }
  };

  const deleteBoard = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (id === 'default') return;
    if (confirm('Tem certeza que deseja excluir este quadro?')) {
      socket?.emit('delete-kanban', id);
    }
  };

  const addColumn = () => {
    const title = window.prompt('Nome da coluna:');
    if (!title) return;
    const newColumn: Column = {
      id: `col-${uuidv4()}`,
      title,
      order: boardData.columns.length,
      cards: [],
    };
    updateBoard({ ...boardData, columns: [...boardData.columns, newColumn] });
  };

  const addCard = (columnId: string) => {
    const title = window.prompt('Titulo do card:');
    if (!title) return;
    const description = window.prompt('Descricao (opcional):') || '';
    const column = boardData.columns.find(c => c.id === columnId);
    if (!column) return;
    const newCard: Card = {
      id: `card-${uuidv4()}`,
      title,
      description,
      order: column.cards.length,
    };
    const newColumns = boardData.columns.map(col => {
      if (col.id === columnId) {
        return { ...col, cards: [...col.cards, newCard] };
      }
      return col;
    });
    updateBoard({ ...boardData, columns: newColumns });
  };

  const deleteCard = (columnId: string, cardId: string) => {
    const newColumns = boardData.columns.map(col => {
      if (col.id === columnId) {
        return { ...col, cards: col.cards.filter(c => c.id !== cardId) };
      }
      return col;
    });
    updateBoard({ ...boardData, columns: newColumns });
  };

  const deleteColumn = (columnId: string) => {
    if (!confirm('Tem certeza que deseja excluir esta coluna e todos os cards?')) return;
    const newColumns = boardData.columns.filter(c => c.id !== columnId);
    updateBoard({ ...boardData, columns: newColumns });
  };

  const onDragEnd = (result: DropResult) => {
    const { destination, source, draggableId, type } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) {
      return;
    }
    if (type === 'card') {
      const sourceColumn = boardData.columns.find(c => c.id === source.droppableId);
      const destColumn = boardData.columns.find(c => c.id === destination.droppableId);
      if (!sourceColumn || !destColumn) return;
      if (sourceColumn.id === destColumn.id) {
        const newCards = Array.from(sourceColumn.cards);
        newCards.splice(source.index, 1);
        newCards.splice(destination.index, 0, newCards.splice(source.index, 1)[0]);
        const newColumns = boardData.columns.map(col => {
          if (col.id === sourceColumn.id) {
            return { ...col, cards: newCards.map((c, i) => ({ ...c, order: i })) };
          }
          return col;
        });
        updateBoard({ ...boardData, columns: newColumns });
      } else {
        const sourceCards = Array.from(sourceColumn.cards);
        const [movedCard] = sourceCards.splice(source.index, 1);
        const destCards = Array.from(destColumn.cards);
        destCards.splice(destination.index, 0, movedCard);
        const newColumns = boardData.columns.map(col => {
          if (col.id === sourceColumn.id) {
            return { ...col, cards: sourceCards.map((c, i) => ({ ...c, order: i })) };
          }
          if (col.id === destColumn.id) {
            return { ...col, cards: destCards.map((c, i) => ({ ...c, order: i })) };
          }
          return col;
        });
        updateBoard({ ...boardData, columns: newColumns });
      }
    }
  };

  const toggleCardComplete = (columnId: string, cardId: string) => {
    const doneColumn = boardData.columns.find(c => c.title === 'Concluido') || boardData.columns[boardData.columns.length - 1];
    if (!doneColumn || doneColumn.id === columnId) return;
    const sourceColumn = boardData.columns.find(c => c.id === columnId);
    const card = sourceColumn?.cards.find(c => c.id === cardId);
    if (!card) return;
    const newSourceCards = sourceColumn.cards.filter(c => c.id !== cardId);
    const destCards = [...doneColumn.cards, card];
    const newColumns = boardData.columns.map(col => {
      if (col.id === columnId) {
        return { ...col, cards: newSourceCards.map((c, i) => ({ ...c, order: i })) };
      }
      if (col.id === doneColumn.id) {
        return { ...col, cards: destCards.map((c, i) => ({ ...c, order: i })) };
      }
      return col;
    });
    updateBoard({ ...boardData, columns: newColumns });
  };

  return (
    <div className="w-full h-full bg-[#121212] flex">
      <div className="w-56 bg-[#1a1a1a] border-r border-white/10 flex flex-col z-10">
        <div className="p-4 border-b border-white/10">
          <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Meus Quadros</h3>
        </div>
        <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
          {boardsList.map(board => (
            <div
              key={board.id}
              className={`group flex items-center gap-1 ${activeBoardId === board.id ? 'bg-indigo-500/20 text-indigo-300' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'}`}
            >
              <button
                onClick={() => setActiveBoardId(board.id)}
                className="flex-1 text-left px-3 py-2 rounded-md text-sm transition-colors truncate flex items-center gap-2"
              >
                <KanbanIcon className="w-4 h-4 shrink-0" />
                <span className="truncate">{board.name}</span>
              </button>
              {board.id !== 'default' && (
                <button
                  onClick={(e) => deleteBoard(board.id, e)}
                  className="p-1.5 rounded-md opacity-0 group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400 transition-opacity shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="p-2 border-t border-white/10">
          <button
            onClick={createNewBoard}
            className="w-full flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-gray-300 px-3 py-2 rounded-md text-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Novo Quadro
          </button>
        </div>
      </div>
      <div className="flex-1 p-6 overflow-x-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-semibold text-white">{boardData.name}</h2>
          <div className="flex items-center gap-4">
            <button
              onClick={addColumn}
              className="flex items-center gap-2 bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 px-3 py-1.5 rounded-md transition-colors text-sm"
            >
              <Plus className="w-4 h-4" />
              Nova Coluna
            </button>
            <div className="flex items-center gap-2 bg-[#1e1e1e] border border-white/10 px-3 py-1.5 rounded-md text-xs text-gray-400">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`} />
              {isConnected ? 'Sincronizado' : 'Desconectado'}
            </div>
          </div>
        </div>
        <DragDropContext onDragEnd={onDragEnd}>
          <div className="flex gap-6 h-[calc(100%-80px)]">
            {boardData.columns.map(column => (
              <div key={column.id} className="flex flex-col w-80 shrink-0 bg-[#1e1e1e] rounded-xl border border-white/5 shadow-lg">
                <div className="p-4 border-b border-white/5 flex items-center justify-between">
                  <h3 className="font-medium text-gray-200">{column.title}</h3>
                  <div className="flex items-center gap-1">
                    <span className="bg-white/10 text-gray-400 text-xs px-2 py-1 rounded-full">{column.cards.length}</span>
                    <button
                      onClick={() => deleteColumn(column.id)}
                      className="p-1 rounded hover:bg-red-500/20 text-gray-500 hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <Droppable droppableId={column.id} type="card">
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 p-4 overflow-y-auto transition-colors ${snapshot.isDraggingOver ? 'bg-white/5' : ''}`}
                    >
                      {column.cards.map((card, index) => (
                        <Draggable key={card.id} draggableId={card.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              className={`mb-3 p-4 rounded-lg bg-[#2a2a2a] border border-white/10 shadow-sm group ${snapshot.isDragging ? 'shadow-xl ring-2 ring-indigo-500/50' : ''}`}
                            >
                              <div className="flex items-start gap-3">
                                <div
                                  {...provided.dragHandleProps}
                                  className="mt-1 text-gray-500 hover:text-gray-300 cursor-grab active:cursor-grabbing"
                                >
                                  <GripVertical className="w-4 h-4" />
                                </div>
                                <div className="flex-1">
                                  <p className="text-sm text-gray-200 font-medium">{card.title}</p>
                                  {card.description && (
                                    <p className="text-xs text-gray-500 mt-1">{card.description}</p>
                                  )}
                                </div>
                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button
                                    onClick={() => toggleCardComplete(column.id, card.id)}
                                    className="p-1 rounded hover:bg-emerald-500/20 text-gray-500 hover:text-emerald-400 transition-colors"
                                    title="Marcar como concluido"
                                  >
                                    <CheckCircle2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => deleteCard(column.id, card.id)}
                                    className="p-1 rounded hover:bg-red-500/20 text-gray-500 hover:text-red-400 transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
                <div className="p-3 border-t border-white/5">
                  <button
                    onClick={() => addCard(column.id)}
                    className="flex items-center gap-2 w-full p-2 text-sm text-gray-400 hover:text-gray-200 hover:bg-white/5 rounded-lg transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Adicionar Card
                  </button>
                </div>
              </div>
            ))}
          </div>
        </DragDropContext>
      </div>
    </div>
  );
}
