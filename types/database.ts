export interface Note {
  id: string;
  user_id: string;
  user_note: string;
  llm_summary: string | null;
  is_done: boolean;
  person_of_interest: string | null;
  last_processed_at: string | null;
  modified_at: string;
  created_at: string;
}

export interface Task {
  id: string;
  note_id: string;
  description: string;
  person_of_interest: string | null;
  deadline: string | null;
  priority: number | null;
  description_overwrite: string | null;
  person_of_interest_overwrite: string | null;
  deadline_overwrite: string | null;
  created_at: string;
}

export interface NoteWithTasks extends Note {
  tasks: Task[];
}

// Local database types for offline sync
export interface LocalNote extends Note {
  sync_status: 'synced' | 'pending' | 'conflict';
  local_modified_at: string;
}

export interface LocalTask extends Task {
  sync_status: 'synced' | 'pending' | 'conflict';
}

// LLM response types
export interface LLMTaskResponse {
  existing_index: number | null;
  description: string;
  person_of_interest: string | null;
  deadline: string | null;
  priority: number;
}

export interface LLMResponse {
  summary: string;
  tasks: LLMTaskResponse[];
  tasks_to_delete: number[];
}

export interface ExistingTaskInput {
  index: number;
  id: string;
  description: string;
  has_overwrites: boolean;
}

export interface LLMInput {
  note_content: string;
  existing_tasks: ExistingTaskInput[];
  existing_pois: string[];
}

// Supabase database type helper
export interface Database {
  public: {
    Tables: {
      notes: {
        Row: Note;
        Insert: {
          id?: string;
          user_id: string;
          user_note?: string;
          llm_summary?: string | null;
          is_done?: boolean;
          person_of_interest?: string | null;
          last_processed_at?: string | null;
          modified_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          user_note?: string;
          llm_summary?: string | null;
          is_done?: boolean;
          person_of_interest?: string | null;
          last_processed_at?: string | null;
          modified_at?: string;
        };
      };
      tasks: {
        Row: Task;
        Insert: {
          id?: string;
          note_id: string;
          description: string;
          person_of_interest?: string | null;
          deadline?: string | null;
          priority?: number | null;
          description_overwrite?: string | null;
          person_of_interest_overwrite?: string | null;
          deadline_overwrite?: string | null;
          created_at?: string;
        };
        Update: {
          description?: string;
          person_of_interest?: string | null;
          deadline?: string | null;
          priority?: number | null;
          description_overwrite?: string | null;
          person_of_interest_overwrite?: string | null;
          deadline_overwrite?: string | null;
        };
      };
    };
  };
}
