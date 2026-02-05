import React, { useCallback, useRef, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { useNote, useNotes } from '../../hooks/useNotes';
import { useEscapeShortcut, useSaveShortcut } from '../../hooks/useKeyboardShortcut';
import { pushNote } from '../../lib/sync';
import { NoteEditor } from '../../components/NoteEditor';
import { TaskList } from '../../components/TaskList';

export default function NoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { note, tasks, refresh, refreshFromServer } = useNote(id);
  const { updateNote } = useNotes(user?.id);

  const pushTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleContentChange = useCallback(
    async (content: string) => {
      if (!id || !user) return;

      await updateNote(id, content);

      // Debounced push to server
      if (pushTimeoutRef.current) {
        clearTimeout(pushTimeoutRef.current);
      }
      pushTimeoutRef.current = setTimeout(() => {
        pushNote({ id, user_id: user.id, user_note: content });
      }, 1000);
    },
    [id, user, updateNote]
  );

  const handleSave = useCallback(() => {
    if (!note || !user) return;
    pushNote({ id: note.id, user_id: user.id, user_note: note.user_note });
  }, [note, user]);

  const handleBack = useCallback(() => {
    router.back();
  }, [router]);

  // Keyboard shortcuts
  useEscapeShortcut(handleBack);
  useSaveShortcut(handleSave);

  // Refresh tasks from server periodically
  useEffect(() => {
    const interval = setInterval(refreshFromServer, 30000);
    return () => clearInterval(interval);
  }, [refreshFromServer]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (pushTimeoutRef.current) {
        clearTimeout(pushTimeoutRef.current);
      }
    };
  }, []);

  if (!note) {
    return null;
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={100}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.editorContainer}>
          <NoteEditor
            initialContent={note.user_note}
            onContentChange={handleContentChange}
            autoFocus={note.user_note === ''}
          />
        </View>

        <TaskList tasks={tasks} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  editorContainer: {
    minHeight: 200,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#eee',
  },
});
