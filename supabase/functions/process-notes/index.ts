import { createClient } from '@supabase/supabase-js';

interface Task {
  id: string;
  note_id: string;
  description: string;
  person_of_interest: string | null;
  deadline: string | null;
  priority: number | null;
  description_overwrite: string | null;
  person_of_interest_overwrite: string | null;
  deadline_overwrite: string | null;
}

interface Note {
  id: string;
  user_id: string;
  user_note: string;
  llm_summary: string | null;
  last_processed_at: string | null;
  modified_at: string;
}

interface ExistingTaskInput {
  index: number;
  id: string;
  description: string;
  has_overwrites: boolean;
}

interface LLMTaskResponse {
  existing_index: number | null;
  description: string;
  person_of_interest: string | null;
  deadline: string | null;
  priority: number;
}

interface LLMResponse {
  summary: string;
  tasks: LLMTaskResponse[];
  tasks_to_delete: number[];
}

const LITELLM_API_BASE = Deno.env.get('LITELLM_API_BASE') || 'https://litellm.sph-prod.ethz.ch';
const LITELLM_API_KEY = Deno.env.get('LITELLM_API_KEY') || '';
const LITELLM_MODEL = Deno.env.get('LITELLM_MODEL') || 'gpt-4o-mini';

const SYSTEM_PROMPT = `You are a task extraction assistant. You will receive:
- A note's content
- A list of existing tasks with their indexes
- A list of known people/projects

Respond with structured JSON:
{
  "summary": "1-2 sentence summary",
  "tasks": [
    {
      "existing_index": <number or null>,
      "description": "task description",
      "person_of_interest": "name from existing list or new",
      "deadline": "ISO date or null",
      "priority": 0-10
    }
  ],
  "tasks_to_delete": [<indexes of obsolete tasks>]
}

Rules:
- Match existing tasks by semantic similarity, use their index to update
- Only delete tasks that are truly obsolete from the note
- Prefer existing person_of_interest names when applicable
- Priority 0-10: 0=lowest, 10=urgent/critical
- Extract deadlines when mentioned (e.g., "by Friday", "next week", "March 15")
- Identify actionable items, not just statements
- Return valid JSON only, no markdown`;

async function callLLM(
  noteContent: string,
  existingTasks: ExistingTaskInput[],
  existingPois: string[]
): Promise<LLMResponse> {
  const userMessage = JSON.stringify({
    note_content: noteContent,
    existing_tasks: existingTasks,
    existing_pois: existingPois,
  });

  const response = await fetch(`${LITELLM_API_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${LITELLM_API_KEY}`,
    },
    body: JSON.stringify({
      model: LITELLM_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
      temperature: 0.3,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`LLM API error: ${response.status} - ${error}`);
  }

  const data = await response.json();
  const content = data.choices[0]?.message?.content;

  if (!content) {
    throw new Error('Empty response from LLM');
  }

  return JSON.parse(content) as LLMResponse;
}

Deno.serve(async (req: Request) => {
  try {
    // Create Supabase client with service role
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Find notes that need processing via database function
    const { data: notes, error: notesError } = await supabase
      .rpc('get_notes_to_process', { batch_limit: 10 });

    if (notesError) {
      throw notesError;
    }

    if (!notes || notes.length === 0) {
      return new Response(JSON.stringify({ processed: 0 }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    let processed = 0;

    for (const note of notes as Note[]) {
      try {
        // Get existing tasks for this note
        const { data: existingTasks } = await supabase
          .from('tasks')
          .select('*')
          .eq('note_id', note.id);

        const tasksWithIndex: ExistingTaskInput[] = (existingTasks || []).map(
          (task: Task, index: number) => ({
            index,
            id: task.id,
            description: task.description,
            has_overwrites: !!(
              task.description_overwrite ||
              task.person_of_interest_overwrite ||
              task.deadline_overwrite
            ),
          })
        );

        // Get existing POIs across all user's notes/tasks for consistency
        const { data: allUserNotes } = await supabase
          .from('notes')
          .select('person_of_interest')
          .eq('user_id', note.user_id)
          .not('person_of_interest', 'is', null);

        const { data: allUserTasks } = await supabase
          .from('tasks')
          .select('person_of_interest')
          .in(
            'note_id',
            (allUserNotes || []).map((n: any) => n.id)
          )
          .not('person_of_interest', 'is', null);

        const existingPois = [
          ...new Set([
            ...(allUserNotes || []).map((n: any) => n.person_of_interest).filter(Boolean),
            ...(allUserTasks || []).map((t: any) => t.person_of_interest).filter(Boolean),
          ]),
        ] as string[];

        // Call LLM
        const llmResponse = await callLLM(note.user_note, tasksWithIndex, existingPois);

        // Process deletions (only if no overwrites)
        for (const deleteIndex of llmResponse.tasks_to_delete) {
          const taskToDelete = tasksWithIndex[deleteIndex];
          if (taskToDelete && !taskToDelete.has_overwrites) {
            await supabase.from('tasks').delete().eq('id', taskToDelete.id);
          }
        }

        // Process tasks
        for (const llmTask of llmResponse.tasks) {
          if (llmTask.existing_index !== null) {
            // Update existing task
            const existingTask = existingTasks?.[llmTask.existing_index] as Task | undefined;
            if (existingTask) {
              await supabase
                .from('tasks')
                .update({
                  description: llmTask.description,
                  person_of_interest: llmTask.person_of_interest,
                  deadline: llmTask.deadline,
                  priority: llmTask.priority,
                })
                .eq('id', existingTask.id);
            }
          } else {
            // Insert new task
            await supabase.from('tasks').insert({
              note_id: note.id,
              description: llmTask.description,
              person_of_interest: llmTask.person_of_interest,
              deadline: llmTask.deadline,
              priority: llmTask.priority,
            });
          }
        }

        // Update note with summary and processing timestamp
        await supabase
          .from('notes')
          .update({
            llm_summary: llmResponse.summary,
            last_processed_at: new Date().toISOString(),
          })
          .eq('id', note.id);

        processed++;
      } catch (noteError) {
        console.error(`Failed to process note ${note.id}:`, noteError);
        // Continue with other notes
      }
    }

    return new Response(JSON.stringify({ processed }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Process notes error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
