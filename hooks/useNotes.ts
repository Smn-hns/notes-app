import { useState, useEffect, useCallback } from 'react';
import { LocalNote, Note, Task } from '../types/database';
import {
  getAllNotes,
  getNote,
  createNote as createLocalNote,
  updateNote as updateLocalNote,
  deleteNote as deleteLocalNote,
  getTasksForNote,
  upsertNoteFromServer,
  upsertTasksFromServer,
} from '../lib/database';
import {
  syncNotes,
  pushNote,
  deleteNoteFromServer,
  fetchNotesFromServer,
  fetchTasksFromServer,
} from '../lib/sync';

// Simple UUID v4 generator (no external dependencies)
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function useNotes(userId: string | undefined) {
  const [notes, setNotes] = useState<LocalNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const loadNotes = useCallback(async () => {
    if (!userId) return;
    try {
      const localNotes = await getAllNotes(userId);
      setNotes(localNotes);
    } catch (err) {
      console.error('Failed to load notes:', err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const sync = useCallback(async () => {
    if (!userId || syncing) return;
    setSyncing(true);
    try {
      // First try to sync with server
      const result = await syncNotes(userId);
      if (!result.success) {
        console.warn('Sync had errors:', result.errors);
      }
      // Reload from local DB
      await loadNotes();
    } catch (err) {
      console.error('Sync failed:', err);
    } finally {
      setSyncing(false);
    }
  }, [userId, syncing, loadNotes]);

  const createNote = useCallback(async (): Promise<string | null> => {
    if (!userId) return null;

    const now = new Date().toISOString();
    const id = generateUUID();

    const newNote: Omit<LocalNote, 'sync_status'> = {
      id,
      user_id: userId,
      user_note: '',
      llm_summary: null,
      is_done: false,
      person_of_interest: null,
      last_processed_at: null,
      modified_at: now,
      created_at: now,
      local_modified_at: now,
    };

    try {
      await createLocalNote(newNote);
      // Try to push to server immediately
      pushNote({ id, user_id: userId, user_note: '' }).catch(console.error);
      await loadNotes();
      return id;
    } catch (err) {
      console.error('Failed to create note:', err);
      return null;
    }
  }, [userId, loadNotes]);

  const updateNote = useCallback(
    async (id: string, content: string) => {
      try {
        await updateLocalNote(id, { user_note: content });
        // Debounced push happens in the component
        await loadNotes();
      } catch (err) {
        console.error('Failed to update note:', err);
      }
    },
    [loadNotes]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      try {
        await deleteLocalNote(id);
        deleteNoteFromServer(id).catch(console.error);
        await loadNotes();
      } catch (err) {
        console.error('Failed to delete note:', err);
      }
    },
    [loadNotes]
  );

  const toggleDone = useCallback(
    async (id: string, isDone: boolean) => {
      try {
        await updateLocalNote(id, { is_done: isDone });
        await loadNotes();
      } catch (err) {
        console.error('Failed to toggle done:', err);
      }
    },
    [loadNotes]
  );

  // Initial load
  useEffect(() => {
    if (userId) {
      loadNotes();
    }
  }, [userId, loadNotes]);

  return {
    notes,
    loading,
    syncing,
    sync,
    createNote,
    updateNote,
    deleteNote,
    toggleDone,
    refresh: loadNotes,
  };
}

export function useNote(noteId: string | undefined) {
  const [note, setNote] = useState<LocalNote | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNote = useCallback(async () => {
    if (!noteId) return;
    try {
      const localNote = await getNote(noteId);
      setNote(localNote);

      if (localNote) {
        const localTasks = await getTasksForNote(noteId);
        setTasks(localTasks);
      }
    } catch (err) {
      console.error('Failed to load note:', err);
    } finally {
      setLoading(false);
    }
  }, [noteId]);

  const refreshFromServer = useCallback(async () => {
    if (!noteId) return;
    try {
      const serverTasks = await fetchTasksFromServer(noteId);
      await upsertTasksFromServer(serverTasks);
      setTasks(serverTasks);
    } catch (err) {
      console.error('Failed to refresh from server:', err);
    }
  }, [noteId]);

  useEffect(() => {
    loadNote();
  }, [loadNote]);

  return {
    note,
    tasks,
    loading,
    refresh: loadNote,
    refreshFromServer,
  };
}
