import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { v4 as uuidv4 } from 'uuid';
import { Plus, Trash2, FileText } from 'lucide-react';

export function Editor() {
  const [activeDocId, setActiveDocId] = useState('default');
  const [docsList, setDocsList] = useState<{id: string, name: string}[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [currentDocName, setCurrentDocName] = useState('Novo Projeto');

  const editor = useEditor({
    extensions: [
      StarterKit,
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'prose prose-invert prose-indigo max-w-none focus:outline-none min-h-[500px]',
      },
    },
    onUpdate: ({ editor }) => {
      if (socket && isConnected) {
        socket.emit('editor-update', { id: activeDocId, content: editor.getHTML() });
      }
    },
  });

  useEffect(() => {
    const newSocket = io(typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
    setSocket(newSocket);

    newSocket.on('connect', () => {
      setIsConnected(true);
      newSocket.emit('get-documents-list');
      newSocket.emit('get-editor', activeDocId);
    });

    newSocket.on('documents-list', (docs: {id: string, name: string}[]) => {
      setDocsList(docs);
    });

    newSocket.on('editor-init', (data: { id: string, name: string, content: string }) => {
      if (data.id === activeDocId && editor) {
        setCurrentDocName(data.name);
        if (editor.getHTML() !== data.content) {
          editor.commands.setContent(data.content || '', { emitUpdate: false });
        }
      }
    });

    newSocket.on('editor-update', (data: { id: string, content: string }) => {
      if (data.id === activeDocId && editor) {
        if (editor.getHTML() !== data.content) {
          editor.commands.setContent(data.content, { emitUpdate: false });
        }
      }
    });

    newSocket.on('document-created', ({ id, name }: { id: string, name: string }) => {
      setDocsList(prev => [...prev, { id, name }]);
    });

    newSocket.on('document-deleted', (id: string) => {
      setDocsList(prev => prev.filter(d => d.id !== id));
      if (activeDocId === id) {
        setActiveDocId('default');
      }
    });

    newSocket.on('document-name-updated', ({ id, name }: { id: string, name: string }) => {
      setDocsList(prev => prev.map(d => d.id === id ? { ...d, name } : d));
      if (activeDocId === id) {
        setCurrentDocName(name);
      }
    });

    return () => {
      newSocket.disconnect();
    };
  }, [activeDocId, editor]);

  useEffect(() => {
    if (socket) {
      socket.emit('get-editor', activeDocId);
    }
  }, [activeDocId, socket]);

  const createNewDocument = () => {
    const name = window.prompt('Nome do novo projeto:');
    if (name) {
      const newId = `doc-${uuidv4()}`;
      socket?.emit('create-document', { id: newId, name });
      setActiveDocId(newId);
      setCurrentDocName(name);
      editor?.commands.setContent('');
    }
  };

  const deleteDocument = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (id === 'default') return;
    if (confirm('Tem certeza que deseja excluir este documento?')) {
      socket?.emit('delete-document', id);
    }
  };

  const handleNameChange = (newName: string) => {
    setCurrentDocName(newName);
    socket?.emit('update-document-name', { id: activeDocId, name: newName });
    setEditingDocId(null);
  };

  if (!editor) {
    return null;
  }

  return (
    <div className="w-full h-full bg-[#121212] flex">
      <div className="w-56 bg-[#1a1a1a] border-r border-white/10 flex flex-col z-10">
        <div className="p-4 border-b border-white/10">
          <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Projetos</h3>
        </div>
        <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
          {docsList.map(doc => (
            <div
              key={doc.id}
              className={`group flex items-center gap-1 ${activeDocId === doc.id ? 'bg-indigo-500/20 text-indigo-300' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'}`}
            >
              <button
                onClick={() => setActiveDocId(doc.id)}
                className="flex-1 text-left px-3 py-2 rounded-md text-sm transition-colors truncate flex items-center gap-2"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span className="truncate">{doc.name}</span>
              </button>
              {doc.id !== 'default' && (
                <button
                  onClick={(e) => deleteDocument(doc.id, e)}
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
            onClick={createNewDocument}
            className="w-full flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-gray-300 px-3 py-2 rounded-md text-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Novo Projeto
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col items-center py-8">
        <div className="w-full max-w-4xl px-8">
          <div className="flex items-center justify-between mb-6">
            {editingDocId === activeDocId ? (
              <input
                type="text"
                defaultValue={currentDocName}
                autoFocus
                onBlur={(e) => handleNameChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleNameChange((e.target as HTMLInputElement).value);
                  }
                }}
                className="bg-transparent border-b-2 border-indigo-500 text-2xl font-bold text-gray-200 outline-none"
              />
            ) : (
              <h1 
                onClick={() => setEditingDocId(activeDocId)}
                className="text-2xl font-bold text-gray-200 cursor-pointer hover:text-indigo-400 transition-colors"
              >
                {currentDocName}
              </h1>
            )}
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`} />
              <span className="text-xs text-gray-400">{isConnected ? 'Sincronizado' : 'Desconectado'}</span>
            </div>
          </div>
        </div>
        <div className="w-full max-w-4xl px-8">
          <div className="bg-[#1e1e1e] rounded-xl shadow-2xl border border-white/5 min-h-[70vh] p-8">
            <EditorContent editor={editor} />
          </div>
        </div>
      </div>
    </div>
  );
}
