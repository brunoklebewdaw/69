import { Handle, Position, useReactFlow } from '@xyflow/react';
import { Lightbulb, AlertCircle, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';

const icons = {
  bulb: Lightbulb,
  alert: AlertCircle,
  star: Star,
};

const iconColors = {
  bulb: { bg: 'bg-amber-500/20', text: 'text-amber-400' },
  alert: { bg: 'bg-red-500/20', text: 'text-red-400' },
  star: { bg: 'bg-purple-500/20', text: 'text-purple-400' },
};

export function IdeaNode({ id, data, selected, onDelete }: { id: string; data: any; selected?: boolean; onDelete?: (id: string) => void }) {
  const { updateNodeData } = useReactFlow();
  const [showIconMenu, setShowIconMenu] = useState(false);

  const Icon = icons[data.icon] || Lightbulb;
  const iconColor = iconColors[data.icon] || iconColors.bulb;

  const handleIconChange = (newIcon: string) => {
    updateNodeData(id, { icon: newIcon });
    setShowIconMenu(false);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Excluir esta ideia?')) {
      onDelete?.(id);
    }
  };

  return (
    <div className={`
      bg-[#1e1e1e] border border-white/10 rounded-xl min-w-[240px] overflow-hidden
      transition-all duration-200
      ${selected ? 'border-indigo-500' : 'hover:border-indigo-500/50'}
    `}>
      <Handle type="target" position={Position.Top} className="!w-4 !h-4 !bg-indigo-500 !border-2 !border-gray-900" />
      <Handle type="source" position={Position.Bottom} className="!w-4 !h-4 !bg-indigo-500 !border-2 !border-gray-900" />

      <div className="bg-[#252525] px-4 py-2 flex items-center gap-2 border-b border-white/5">
        <div 
          className="relative"
          onClick={(e) => { e.stopPropagation(); setShowIconMenu(!showIconMenu); }}
        >
          <div className={`w-8 h-8 rounded-lg ${iconColor.bg} ${iconColor.text} flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity`}>
            <Icon className="w-4 h-4" />
          </div>
          {showIconMenu && (
            <div 
              className="absolute top-full left-0 mt-1 bg-[#252525] border border-white/10 rounded-lg shadow-xl z-50 p-1 flex gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => handleIconChange('bulb')}
                className={`w-8 h-8 rounded flex items-center justify-center ${data.icon === 'bulb' ? 'bg-amber-500/30 text-amber-400' : 'text-gray-400 hover:bg-white/10'}`}
              >
                <Lightbulb className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleIconChange('alert')}
                className={`w-8 h-8 rounded flex items-center justify-center ${data.icon === 'alert' ? 'bg-red-500/30 text-red-400' : 'text-gray-400 hover:bg-white/10'}`}
              >
                <AlertCircle className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleIconChange('star')}
                className={`w-8 h-8 rounded flex items-center justify-center ${data.icon === 'star' ? 'bg-purple-500/30 text-purple-400' : 'text-gray-400 hover:bg-white/10'}`}
              >
                <Star className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
        <input
          type="text"
          value={data.label}
          onChange={(e) => updateNodeData(id, { label: e.target.value })}
          className="flex-1 bg-transparent border-none outline-none text-gray-200 font-medium text-sm focus:ring-0"
          placeholder="Titulo da ideia..."
        />
        {selected && (
          <button
            onClick={handleDelete}
            className="p-1.5 rounded hover:bg-red-500/20 text-gray-400 hover:text-red-400 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
      
      <div className="p-3">
        <textarea
          value={data.description || ''}
          onChange={(e) => updateNodeData(id, { description: e.target.value })}
          className="w-full bg-[#1a1a1a] border border-white/5 rounded-lg px-3 py-2 text-gray-300 text-sm outline-none focus:border-indigo-500/50 resize-none min-h-[60px]"
          placeholder="Descricao da ideia..."
          rows={2}
        />
      </div>
    </div>
  );
}
