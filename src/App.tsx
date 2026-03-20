import { useState } from 'react';
import { LayoutDashboard, Network, Database, FileText, KanbanSquare } from 'lucide-react';
import { Whiteboard } from './components/Whiteboard';
import { MindMap } from './components/MindMap';
import { Editor } from './components/Editor';
import { Kanban } from './components/Kanban';

export default function App() {
  const [activeTab, setActiveTab] = useState<'whiteboard' | 'mindmap' | 'docs' | 'kanban'>('whiteboard');

  return (
    <div className="flex h-screen w-full bg-[#121212] text-white overflow-hidden font-sans">
      <aside className="w-16 md:w-64 bg-[#1e1e1e] border-r border-white/10 flex flex-col transition-all duration-300">
        <div className="h-16 flex items-center justify-center md:justify-start md:px-6 border-b border-white/10">
          <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center font-bold text-lg shrink-0">
            69
          </div>
          <span className="ml-3 font-semibold text-lg hidden md:block tracking-tight">
            Soluções
          </span>
        </div>

        <nav className="flex-1 py-4 flex flex-col gap-2 px-2">
          <button
            onClick={() => setActiveTab('whiteboard')}
            className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-colors ${
              activeTab === 'whiteboard'
                ? 'bg-indigo-500/10 text-indigo-400'
                : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
            }`}
          >
            <LayoutDashboard className="w-5 h-5 shrink-0" />
            <span className="hidden md:block font-medium">Quadro Branco</span>
          </button>

          <button
            onClick={() => setActiveTab('mindmap')}
            className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-colors ${
              activeTab === 'mindmap'
                ? 'bg-indigo-500/10 text-indigo-400'
                : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
            }`}
          >
            <Network className="w-5 h-5 shrink-0" />
            <span className="hidden md:block font-medium">Mapas Mentais</span>
          </button>

          <button
            onClick={() => setActiveTab('docs')}
            className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-colors ${
              activeTab === 'docs'
                ? 'bg-indigo-500/10 text-indigo-400'
                : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
            }`}
          >
            <FileText className="w-5 h-5 shrink-0" />
            <span className="hidden md:block font-medium">Documentos</span>
          </button>

          <button
            onClick={() => setActiveTab('kanban')}
            className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-colors ${
              activeTab === 'kanban'
                ? 'bg-indigo-500/10 text-indigo-400'
                : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
            }`}
          >
            <KanbanSquare className="w-5 h-5 shrink-0" />
            <span className="hidden md:block font-medium">Kanban</span>
          </button>
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center justify-center md:justify-start gap-3 text-xs text-emerald-500">
            <Database className="w-4 h-4" />
            <span className="hidden md:block">SQLite Ativo</span>
          </div>
        </div>
      </aside>

      <main className="flex-1 relative flex flex-col h-full overflow-hidden bg-[#121212]">
        {activeTab === 'whiteboard' && <Whiteboard />}
        {activeTab === 'mindmap' && <MindMap />}
        {activeTab === 'docs' && <Editor />}
        {activeTab === 'kanban' && <Kanban />}
      </main>
    </div>
  );
}
