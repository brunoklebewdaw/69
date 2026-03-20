import Database from 'better-sqlite3';
import path from 'path';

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

export default db;

export const dbOperations = {
  mindmaps: {
    getAll: () => db.prepare('SELECT * FROM mindmaps ORDER BY updated_at DESC').all(),
    getById: (id: string) => db.prepare('SELECT * FROM mindmaps WHERE id = ?').get(id),
    create: (id: string, name: string) => db.prepare('INSERT INTO mindmaps (id, name) VALUES (?, ?)').run(id, name),
    update: (id: string, name: string) => db.prepare('UPDATE mindmaps SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(name, id),
    delete: (id: string) => db.prepare('DELETE FROM mindmaps WHERE id = ?').run(id),
  },
  
  nodes: {
    getByMapId: (mapId: string) => db.prepare('SELECT * FROM mindmap_nodes WHERE map_id = ?').all(mapId),
    create: (id: string, mapId: string, x: number, y: number) => 
      db.prepare('INSERT INTO mindmap_nodes (id, map_id, position_x, position_y) VALUES (?, ?, ?, ?)').run(id, mapId, x, y),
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
      db.prepare('INSERT INTO mindmap_edges (id, map_id, source, target) VALUES (?, ?, ?, ?)').run(id, mapId, source, target),
    delete: (id: string) => db.prepare('DELETE FROM mindmap_edges WHERE id = ?').run(id),
    deleteByMapId: (mapId: string) => db.prepare('DELETE FROM mindmap_edges WHERE map_id = ?').run(mapId),
  },

  documents: {
    getAll: () => db.prepare('SELECT * FROM documents ORDER BY updated_at DESC').all(),
    getById: (id: string) => db.prepare('SELECT * FROM documents WHERE id = ?').get(id),
    create: (id: string, name: string) => db.prepare('INSERT INTO documents (id, name) VALUES (?, ?)').run(id, name),
    update: (id: string, content: string) => db.prepare('UPDATE documents SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(content, id),
    updateName: (id: string, name: string) => db.prepare('UPDATE documents SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(name, id),
    delete: (id: string) => db.prepare('DELETE FROM documents WHERE id = ?').run(id),
  },

  kanbans: {
    getAll: () => db.prepare('SELECT * FROM kanbans ORDER BY updated_at DESC').all(),
    getById: (id: string) => db.prepare('SELECT * FROM kanbans WHERE id = ?').get(id),
    create: (id: string, name: string) => db.prepare('INSERT INTO kanbans (id, name) VALUES (?, ?)').run(id, name),
    update: (id: string, name: string) => db.prepare('UPDATE kanbans SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(name, id),
    delete: (id: string) => db.prepare('DELETE FROM kanbans WHERE id = ?').run(id),
  },

  kanbanColumns: {
    getByKanbanId: (kanbanId: string) => db.prepare('SELECT * FROM kanban_columns WHERE kanban_id = ? ORDER BY "order"').all(kanbanId),
    create: (id: string, kanbanId: string, title: string, order: number) => 
      db.prepare('INSERT INTO kanban_columns (id, kanban_id, title, "order") VALUES (?, ?, ?, ?)').run(id, kanbanId, title, order),
    update: (id: string, title: string, order: number) => 
      db.prepare('UPDATE kanban_columns SET title = ?, "order" = ? WHERE id = ?').run(title, order, id),
    delete: (id: string) => db.prepare('DELETE FROM kanban_columns WHERE id = ?').run(id),
  },

  kanbanCards: {
    getByColumnId: (columnId: string) => db.prepare('SELECT * FROM kanban_cards WHERE column_id = ? ORDER BY "order"').all(columnId),
    create: (id: string, columnId: string, title: string, description: string, order: number) => 
      db.prepare('INSERT INTO kanban_cards (id, column_id, title, description, "order") VALUES (?, ?, ?, ?, ?)').run(id, columnId, title, description, order),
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
