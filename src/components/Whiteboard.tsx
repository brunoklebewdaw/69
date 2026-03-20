import { Tldraw } from 'tldraw';
import 'tldraw/tldraw.css';
import { useYjsStore } from '../hooks/useYjsStore';

export function Whiteboard() {
  const storeWithStatus = useYjsStore({
    roomId: '69-solucoes-whiteboard',
    hostUrl: typeof window !== 'undefined' ? window.location.origin : 'ws://localhost:3000',
  });

  return (
    <div className="w-full h-full relative">
      {storeWithStatus.status === 'loading' ? (
        <div className="w-full h-full flex items-center justify-center text-gray-400">
          Conectando ao quadro branco...
        </div>
      ) : (
        <Tldraw store={storeWithStatus.store} />
      )}
    </div>
  );
}
