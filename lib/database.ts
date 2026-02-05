import * as SQLite from 'expo-sqlite';
import { LocalNote, LocalTask, Note, Task } from '../types/database';

let db: SQLite.SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (db) return db;
  db = await SQLite.openDatabaseAsync('notes.db');
  await initDatabase(db);
  return db;
}

async function initDatabase(database: SQLite.SQLiteDatabase): Promise<void> {
  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_note TEXT NOT NULL DEFAULT '',
      llm_summary TEXT,
      is_done INTEGER DEFAULT 0,
      person_of_interest TEXT,
      last_processed_at TEXT,
      modified_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      sync_status TEXT DEFAULT 'synced',
      local_modified_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      note_id TEXT NOT NULL,
      description TEXT NOT NULL,
      person_of_interest TEXT,
      deadline TEXT,
      priority INTEGER,
      description_overwrite TEXT,
      person_of_interest_overwrite TEXT,
      deadline_overwrite TEXT,
      created_at TEXT NOT NULL,
      sync_status TEXT DEFAULT 'synced',
      FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_notes_sync ON notes(sync_status);
    CREATE INDEX IF NOT EXISTS idx_notes_modified ON notes(local_modified_at DESC);
    CREATE INDEX IF NOT EXISTS idx_tasks_note ON tasks(note_id);
  `);
}

// Note operations
export async function getAllNotes(userId: string): Promise<LocalNote[]> {
  const database = await getDatabase();
  const result = await database.getAllAsync<LocalNote>(
    'SELECT * FROM notes WHERE user_id = ? ORDER BY local_modified_at DESC',
    [userId]
  );
  return result.map(row => ({
    ...row,
    is_done: Boolean(row.is_done),
  }));
}

export async function getNote(id: string): Promise<LocalNote | null> {
  const database = await getDatabase();
  const result = await database.getFirstAsync<LocalNote>(
    'SELECT * FROM notes WHERE id = ?',
    [id]
  );
  if (!result) return null;
  return { ...result, is_done: Boolean(result.is_done) };
}

export async function createNote(note: Omit<LocalNote, 'sync_status'>): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    `INSERT INTO notes (id, user_id, user_note, llm_summary, is_done, person_of_interest,
      last_processed_at, modified_at, created_at, sync_status, local_modified_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    [
      note.id,
      note.user_id,
      note.user_note,
      note.llm_summary,
      note.is_done ? 1 : 0,
      note.person_of_interest,
      note.last_processed_at,
      note.modified_at,
      note.created_at,
      note.local_modified_at,
    ]
  );
}

export async function updateNote(
  id: string,
  updates: Partial<LocalNote>
): Promise<void> {
  const database = await getDatabase();
  const now = new Date().toISOString();

  await database.runAsync(
    `UPDATE notes SET
      user_note = COALESCE(?, user_note),
      is_done = COALESCE(?, is_done),
      sync_status = 'pending',
      local_modified_at = ?
     WHERE id = ?`,
    [updates.user_note ?? null, updates.is_done !== undefined ? (updates.is_done ? 1 : 0) : null, now, id]
  );
}

export async function deleteNote(id: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM notes WHERE id = ?', [id]);
}

export async function getPendingNotes(): Promise<LocalNote[]> {
  const database = await getDatabase();
  const result = await database.getAllAsync<LocalNote>(
    "SELECT * FROM notes WHERE sync_status = 'pending'"
  );
  return result.map(row => ({ ...row, is_done: Boolean(row.is_done) }));
}

export async function markNoteSynced(id: string, serverModifiedAt: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    "UPDATE notes SET sync_status = 'synced', modified_at = ? WHERE id = ?",
    [serverModifiedAt, id]
  );
}

export async function upsertNoteFromServer(note: Note): Promise<void> {
  const database = await getDatabase();
  const existing = await getNote(note.id);

  if (!existing) {
    await database.runAsync(
      `INSERT INTO notes (id, user_id, user_note, llm_summary, is_done, person_of_interest,
        last_processed_at, modified_at, created_at, sync_status, local_modified_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', ?)`,
      [
        note.id,
        note.user_id,
        note.user_note,
        note.llm_summary,
        note.is_done ? 1 : 0,
        note.person_of_interest,
        note.last_processed_at,
        note.modified_at,
        note.created_at,
        note.modified_at,
      ]
    );
  } else if (existing.sync_status === 'synced') {
    await database.runAsync(
      `UPDATE notes SET
        user_note = ?, llm_summary = ?, is_done = ?, person_of_interest = ?,
        last_processed_at = ?, modified_at = ?, sync_status = 'synced', local_modified_at = ?
       WHERE id = ?`,
      [
        note.user_note,
        note.llm_summary,
        note.is_done ? 1 : 0,
        note.person_of_interest,
        note.last_processed_at,
        note.modified_at,
        note.modified_at,
        note.id,
      ]
    );
  }
  // If pending, keep local changes (last-write-wins handled by sync)
}

// Task operations
export async function getTasksForNote(noteId: string): Promise<LocalTask[]> {
  const database = await getDatabase();
  return database.getAllAsync<LocalTask>(
    'SELECT * FROM tasks WHERE note_id = ? ORDER BY priority DESC, created_at ASC',
    [noteId]
  );
}

export async function upsertTasksFromServer(tasks: Task[]): Promise<void> {
  const database = await getDatabase();
  for (const task of tasks) {
    await database.runAsync(
      `INSERT OR REPLACE INTO tasks
        (id, note_id, description, person_of_interest, deadline, priority,
         description_overwrite, person_of_interest_overwrite, deadline_overwrite, created_at, sync_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced')`,
      [
        task.id,
        task.note_id,
        task.description,
        task.person_of_interest,
        task.deadline,
        task.priority,
        task.description_overwrite,
        task.person_of_interest_overwrite,
        task.deadline_overwrite,
        task.created_at,
      ]
    );
  }
}

export async function deleteTasksForNote(noteId: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM tasks WHERE note_id = ?', [noteId]);
}

export async function clearAllData(): Promise<void> {
  const database = await getDatabase();
  await database.execAsync('DELETE FROM tasks; DELETE FROM notes;');
}
