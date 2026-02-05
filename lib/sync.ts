import { supabase } from './supabase';
import {
  getAllNotes,
  getPendingNotes,
  markNoteSynced,
  upsertNoteFromServer,
  upsertTasksFromServer,
  deleteTasksForNote,
} from './database';
import { Note, Task } from '../types/database';

export interface SyncResult {
  success: boolean;
  pushed: number;
  pulled: number;
  errors: string[];
}

export async function syncNotes(userId: string): Promise<SyncResult> {
  const result: SyncResult = {
    success: true,
    pushed: 0,
    pulled: 0,
    errors: [],
  };

  try {
    // Push pending local changes to server
    const pendingNotes = await getPendingNotes();

    for (const note of pendingNotes) {
      try {
        const { data, error } = await supabase
          .from('notes')
          .upsert({
            id: note.id,
            user_id: note.user_id,
            user_note: note.user_note,
            is_done: note.is_done,
          })
          .select()
          .single();

        if (error) throw error;
        if (data) {
          await markNoteSynced(note.id, data.modified_at);
          result.pushed++;
        }
      } catch (err) {
        result.errors.push(`Failed to push note ${note.id}: ${err}`);
      }
    }

    // Pull latest from server
    const localNotes = await getAllNotes(userId);
    const lastSync = localNotes.reduce((max, note) => {
      const noteDate = new Date(note.modified_at).getTime();
      return noteDate > max ? noteDate : max;
    }, 0);

    const { data: serverNotes, error: fetchError } = await supabase
      .from('notes')
      .select('*')
      .eq('user_id', userId)
      .gt('modified_at', lastSync ? new Date(lastSync).toISOString() : '1970-01-01');

    if (fetchError) throw fetchError;

    if (serverNotes) {
      for (const note of serverNotes) {
        await upsertNoteFromServer(note);
        result.pulled++;

        // Also fetch tasks for this note
        const { data: tasks } = await supabase
          .from('tasks')
          .select('*')
          .eq('note_id', note.id);

        if (tasks) {
          await deleteTasksForNote(note.id);
          await upsertTasksFromServer(tasks);
        }
      }
    }
  } catch (err) {
    result.success = false;
    result.errors.push(`Sync failed: ${err}`);
  }

  return result;
}

export async function pushNote(note: {
  id: string;
  user_id: string;
  user_note: string;
  is_done?: boolean;
}): Promise<Note | null> {
  const { data, error } = await supabase
    .from('notes')
    .upsert({
      id: note.id,
      user_id: note.user_id,
      user_note: note.user_note,
      is_done: note.is_done ?? false,
    })
    .select()
    .single();

  if (error) {
    console.error('Failed to push note:', error);
    return null;
  }

  if (data) {
    await markNoteSynced(note.id, data.modified_at);
  }

  return data;
}

export async function deleteNoteFromServer(noteId: string): Promise<boolean> {
  const { error } = await supabase.from('notes').delete().eq('id', noteId);
  return !error;
}

export async function fetchNotesFromServer(userId: string): Promise<Note[]> {
  const { data, error } = await supabase
    .from('notes')
    .select('*')
    .eq('user_id', userId)
    .order('modified_at', { ascending: false });

  if (error) {
    console.error('Failed to fetch notes:', error);
    return [];
  }

  return data ?? [];
}

export async function fetchTasksFromServer(noteId: string): Promise<Task[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('note_id', noteId)
    .order('priority', { ascending: false });

  if (error) {
    console.error('Failed to fetch tasks:', error);
    return [];
  }

  return data ?? [];
}
