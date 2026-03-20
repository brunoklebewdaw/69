import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { WebSocketServer } from 'ws';
// @ts-ignore
import { setupWSConnection } from 'y-websocket/bin/utils';
import Database from 'better-sqlite3';

const app = express();
const PORT = 3000;
const httpServer = createServer(app);

const wss = new WebSocketServer({ server: httpServer });
wss.on('connection', setupWSConnection);

const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const dbPath = path.join(process.cwd(), 'data.db');
const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS mindmaps (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS mindmap_nodes (
    id TEXT PRIMARY KEY,
    map_id TEXT NOT NULL,
    position_x REAL,
    position_y REAL,
    label TEXT DEFAULT '',
    description TEXT DEFAULT '',
    icon TEXT DEFAULT 'bulb',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (map_id) REFERENCES mindmaps(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS mindmap_edges (
    id TEXT PRIMARY KEY,
    map_id TEXT NOT NULL,
    source TEXT NOT NULL,
    target TEXT NOT NULL,
    FOREIGN KEY (map_id) REFERENCES mindmaps(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    content TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS kanbans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS kanban_columns (
    id TEXT PRIMARY KEY,
    kanban_id TEXT NOT NULL,
    title TEXT NOT NULL,
    "order" INTEGER DEFAULT 0,
    FOREIGN KEY (kanban_id) REFERENCES kanbans(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS kanban_cards (
    id TEXT PRIMARY KEY,
    column_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    "order" INTEGER DEFAULT 0,
    FOREIGN KEY (column_id) REFERENCES kanban_columns(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS whiteboard (
    id TEXT PRIMARY KEY,
    data TEXT DEFAULT '{}',
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

console.log('Database initialized at:', dbPath);

const dbOps = {
  mindmaps: {
    getAll: () => db.prepare('SELECT * FROM mindmaps ORDER BY updated_at DESC').all(),
    getById: (id: string) => db.prepare('SELECT * FROM mindmaps WHERE id = ?').get(id),
    create: (id: string, name: string) => db.prepare('INSERT OR REPLACE INTO mindmaps (id, name) VALUES (?, ?)').run(id, name),
    update: (id: string, name: string) => db.prepare('UPDATE mindmaps SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(name, id),
    delete: (id: string) => db.prepare('DELETE FROM mindmaps WHERE id = ?').run(id),
  },
  
  nodes: {
    getByMapId: (mapId: string) => db.prepare('SELECT * FROM mindmap_nodes WHERE map_id = ?').all(mapId),
    create: (id: string, mapId: string, x: number, y: number, label: string = '', description: string = '', icon: string = 'bulb') => 
      db.prepare('INSERT OR REPLACE INTO mindmap_nodes (id, map_id, position_x, position_y, label, description, icon) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, mapId, x, y, label, description, icon),
    update: (id: string, data: { label?: string; description?: string; icon?: string; position_x?: number; position_y?: number }) => {
      const updates: string[] = [];
      const values: any[] = [];
      if (data.label !== undefined) { updates.push('label = ?'); values.push(data.label); }
      if (data.description !== undefined) { updates.push('description = ?'); values.push(data.description); }
      if (data.icon !== undefined) { updates.push('icon = ?'); values.push(data.icon); }
      if (data.position_x !== undefined) { updates.push('position_x = ?'); values.push(data.position_x); }
      if (data.position_y !== undefined) { updates.push('position_y = ?'); values.push(data.position_y); }
      if (updates.length === 0) return;
      values.push(id);
      db.prepare(`UPDATE mindmap_nodes SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    },
    delete: (id: string) => db.prepare('DELETE FROM mindmap_nodes WHERE id = ?').run(id),
    deleteByMapId: (mapId: string) => db.prepare('DELETE FROM mindmap_nodes WHERE map_id = ?').run(mapId),
  },
  
  edges: {
    getByMapId: (mapId: string) => db.prepare('SELECT * FROM mindmap_edges WHERE map_id = ?').all(mapId),
    create: (id: string, mapId: string, source: string, target: string) => 
      db.prepare('INSERT OR REPLACE INTO mindmap_edges (id, map_id, source, target) VALUES (?, ?, ?, ?)').run(id, mapId, source, target),
    delete: (id: string) => db.prepare('DELETE FROM mindmap_edges WHERE id = ?').run(id),
    deleteByMapId: (mapId: string) => db.prepare('DELETE FROM mindmap_edges WHERE map_id = ?').run(mapId),
  },

  documents: {
    getAll: () => db.prepare('SELECT * FROM documents ORDER BY updated_at DESC').all(),
    getById: (id: string) => db.prepare('SELECT * FROM documents WHERE id = ?').get(id),
    create: (id: string, name: string) => db.prepare('INSERT OR REPLACE INTO documents (id, name) VALUES (?, ?)').run(id, name),
    update: (id: string, content: string) => db.prepare('UPDATE documents SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(content, id),
    updateName: (id: string, name: string) => db.prepare('UPDATE documents SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(name, id),
    delete: (id: string) => db.prepare('DELETE FROM documents WHERE id = ?').run(id),
  },

  kanbans: {
    getAll: () => db.prepare('SELECT * FROM kanbans ORDER BY updated_at DESC').all(),
    getById: (id: string) => db.prepare('SELECT * FROM kanbans WHERE id = ?').get(id),
    create: (id: string, name: string) => db.prepare('INSERT OR REPLACE INTO kanbans (id, name) VALUES (?, ?)').run(id, name),
    update: (id: string, name: string) => db.prepare('UPDATE kanbans SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(name, id),
    delete: (id: string) => db.prepare('DELETE FROM kanbans WHERE id = ?').run(id),
  },

  kanbanColumns: {
    getByKanbanId: (kanbanId: string) => db.prepare('SELECT * FROM kanban_columns WHERE kanban_id = ? ORDER BY "order"').all(kanbanId),
    create: (id: string, kanbanId: string, title: string, order: number) => 
      db.prepare('INSERT OR REPLACE INTO kanban_columns (id, kanban_id, title, "order") VALUES (?, ?, ?, ?)').run(id, kanbanId, title, order),
    update: (id: string, title: string, order: number) => 
      db.prepare('UPDATE kanban_columns SET title = ?, "order" = ? WHERE id = ?').run(title, order, id),
    delete: (id: string) => db.prepare('DELETE FROM kanban_columns WHERE id = ?').run(id),
  },

  kanbanCards: {
    getByColumnId: (columnId: string) => db.prepare('SELECT * FROM kanban_cards WHERE column_id = ? ORDER BY "order"').all(columnId),
    create: (id: string, columnId: string, title: string, description: string, order: number) => 
      db.prepare('INSERT OR REPLACE INTO kanban_cards (id, column_id, title, description, "order") VALUES (?, ?, ?, ?, ?)').run(id, columnId, title, description, order),
    update: (id: string, data: { title?: string; description?: string; order?: number; column_id?: string }) => {
      const updates: string[] = [];
      const values: any[] = [];
      if (data.title !== undefined) { updates.push('title = ?'); values.push(data.title); }
      if (data.description !== undefined) { updates.push('description = ?'); values.push(data.description); }
      if (data.order !== undefined) { updates.push('"order" = ?'); values.push(data.order); }
      if (data.column_id !== undefined) { updates.push('column_id = ?'); values.push(data.column_id); }
      if (updates.length === 0) return;
      values.push(id);
      db.prepare(`UPDATE kanban_cards SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    },
    delete: (id: string) => db.prepare('DELETE FROM kanban_cards WHERE id = ?').run(id),
  },

  whiteboard: {
    get: () => db.prepare('SELECT * FROM whiteboard WHERE id = ?').get('main'),
    save: (data: string) => {
      const existing = db.prepare('SELECT * FROM whiteboard WHERE id = ?').get('main');
      if (existing) {
        db.prepare('UPDATE whiteboard SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(data, 'main');
      } else {
        db.prepare('INSERT INTO whiteboard (id, data) VALUES (?, ?)').run('main', data);
      }
    },
  },
};

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('whiteboard-update', (data) => {
    dbOps.whiteboard.save(JSON.stringify(data));
    socket.broadcast.emit('whiteboard-update', data);
  });

  socket.on('get-whiteboard', () => {
    const wb = dbOps.whiteboard.get() as any;
    socket.emit('whiteboard-init', wb ? JSON.parse(wb.data) : {});
  });

  socket.on('get-mindmaps-list', () => {
    const maps = dbOps.mindmaps.getAll();
    socket.emit('mindmaps-list', maps);
  });

  socket.on('get-mindmap', (id = 'default') => {
    const map = dbOps.mindmaps.getById(id);
    if (!map) {
      dbOps.mindmaps.create(id, 'Mapa Principal');
      const defaultNodes = [{
        id: '1',
        position: { x: 250, y: 250 },
        data: { label: 'Ideia Central', description: '', icon: 'bulb' },
        type: 'idea',
      }];
      socket.emit('mindmap-init', { id, data: { nodes: defaultNodes, edges: [] } });
      return;
    }
    
    const nodes = dbOps.nodes.getByMapId(id).map((n: any) => ({
      id: n.id,
      position: { x: n.position_x, y: n.position_y },
      data: { label: n.label, description: n.description, icon: n.icon },
      type: 'idea',
    }));
    const edges = dbOps.edges.getByMapId(id).map((e: any) => ({
      id: e.id,
      source: e.source,
      target: e.target,
    }));
    
    socket.emit('mindmap-init', { id, data: { nodes, edges } });
  });

  socket.on('mindmap-update', ({ id = 'default', data }) => {
    dbOps.mindmaps.update(id, (dbOps.mindmaps.getById(id) as any)?.name || 'Mapa');
    dbOps.nodes.deleteByMapId(id);
    dbOps.edges.deleteByMapId(id);
    
    data.nodes.forEach((node: any) => {
      dbOps.nodes.create(node.id, id, node.position.x, node.position.y, node.data.label, node.data.description, node.data.icon);
    });
    data.edges.forEach((edge: any) => {
      dbOps.edges.create(edge.id, id, edge.source, edge.target);
    });
    
    socket.broadcast.emit('mindmap-update', { id, data });
  });

  socket.on('create-mindmap', ({ id, name }) => {
    dbOps.mindmaps.create(id, name);
    socket.emit('mindmap-created', { id, name });
  });

  socket.on('delete-mindmap', (id) => {
    dbOps.mindmaps.delete(id);
    socket.emit('mindmap-deleted', id);
  });

  socket.on('get-documents-list', () => {
    const docs = dbOps.documents.getAll();
    socket.emit('documents-list', docs);
  });

  socket.on('get-editor', (id = 'default') => {
    const doc = dbOps.documents.getById(id);
    if (!doc) {
      dbOps.documents.create(id, 'Novo Projeto');
      socket.emit('editor-init', { id, name: 'Novo Projeto', content: '' });
      return;
    }
    socket.emit('editor-init', { id, name: (doc as any).name, content: (doc as any).content });
  });

  socket.on('editor-update', ({ id = 'default', content }) => {
    dbOps.documents.update(id, content);
    socket.broadcast.emit('editor-update', { id, content });
  });

  socket.on('create-document', ({ id, name }) => {
    dbOps.documents.create(id, name);
    socket.emit('document-created', { id, name });
  });

  socket.on('update-document-name', ({ id, name }) => {
    dbOps.documents.updateName(id, name);
    socket.broadcast.emit('document-name-updated', { id, name });
  });

  socket.on('delete-document', (id) => {
    dbOps.documents.delete(id);
    socket.emit('document-deleted', id);
  });

  socket.on('get-kanbans-list', () => {
    const kanbans = dbOps.kanbans.getAll();
    socket.emit('kanbans-list', kanbans);
  });

  socket.on('get-kanban', (id = 'default') => {
    const kanban = dbOps.kanbans.getById(id);
    if (!kanban) {
      dbOps.kanbans.create(id, 'Quadro Kanban');
      socket.emit('kanban-init', { id, name: 'Quadro Kanban', columns: [] });
      return;
    }
    
    const columns = dbOps.kanbanColumns.getByKanbanId(id).map((col: any) => ({
      id: col.id,
      title: col.title,
      order: col.order,
      cards: dbOps.kanbanCards.getByColumnId(col.id).map((card: any) => ({
        id: card.id,
        title: card.title,
        description: card.description,
        order: card.order,
      })),
    }));
    
    socket.emit('kanban-init', { id, name: (kanban as any).name, columns });
  });

  socket.on('kanban-update', ({ id = 'default', data }) => {
    dbOps.kanbans.update(id, data.name || 'Quadro Kanban');
    
    const existingColumns = dbOps.kanbanColumns.getByKanbanId(id);
    existingColumns.forEach((col: any) => {
      db.prepare('DELETE FROM kanban_cards WHERE column_id = ?').run(col.id);
    });
    db.prepare('DELETE FROM kanban_columns WHERE kanban_id = ?').run(id);
    
    data.columns.forEach((col: any, colIndex: number) => {
      dbOps.kanbanColumns.create(col.id, id, col.title, colIndex);
      col.cards.forEach((card: any, cardIndex: number) => {
        dbOps.kanbanCards.create(card.id, col.id, card.title, card.description || '', cardIndex);
      });
    });
    
    socket.broadcast.emit('kanban-update', { id, data });
  });

  socket.on('create-kanban', ({ id, name }) => {
    dbOps.kanbans.create(id, name);
    socket.emit('kanban-created', { id, name });
  });

  socket.on('delete-kanban', (id) => {
    dbOps.kanbans.delete(id);
    socket.emit('kanban-deleted', id);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: dbPath });
});

if (process.env.NODE_ENV !== 'production') {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.join(process.cwd(), 'dist');
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Database: ${dbPath}`);
});
