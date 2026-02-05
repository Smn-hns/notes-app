import React, { useCallback, useEffect } from 'react';
import {
  View,
  FlatList,
  Pressable,
  Text,
  StyleSheet,
  RefreshControl,
  Alert,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../hooks/useAuth';
import { useNotes } from '../hooks/useNotes';
import { useNewNoteShortcut, useSaveShortcut } from '../hooks/useKeyboardShortcut';
import { NoteCard } from '../components/NoteCard';

export default function NotesListScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const {
    notes,
    loading,
    syncing,
    sync,
    createNote,
    deleteNote,
  } = useNotes(user?.id);

  const handleCreateNote = useCallback(async () => {
    const noteId = await createNote();
    if (noteId) {
      router.push(`/note/${noteId}`);
    }
  }, [createNote, router]);

  const handleDeleteNote = useCallback(
    (noteId: string) => {
      if (Platform.OS === 'web') {
        if (confirm('Delete this note?')) {
          deleteNote(noteId);
        }
      } else {
        Alert.alert('Delete Note', 'Are you sure you want to delete this note?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => deleteNote(noteId) },
        ]);
      }
    },
    [deleteNote]
  );

  // Keyboard shortcuts
  useNewNoteShortcut(handleCreateNote);
  useSaveShortcut(sync);

  // Sync on mount
  useEffect(() => {
    sync();
  }, []);

  const renderNote = useCallback(
    ({ item }: { item: (typeof notes)[0] }) => (
      <NoteCard
        note={item}
        onPress={() => router.push(`/note/${item.id}`)}
        onLongPress={() => handleDeleteNote(item.id)}
      />
    ),
    [router, handleDeleteNote]
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={notes}
        keyExtractor={(item) => item.id}
        renderItem={renderNote}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={syncing} onRefresh={sync} tintColor="#007AFF" />
        }
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No notes yet</Text>
              <Text style={styles.emptyText}>
                {Platform.OS === 'web' || Platform.OS === 'macos'
                  ? 'Press Cmd+N to create your first note'
                  : 'Tap the + button to create your first note'}
              </Text>
            </View>
          ) : null
        }
      />

      <View style={styles.footer}>
        <Pressable style={styles.signOutButton} onPress={signOut}>
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>

        <Pressable style={styles.newButton} onPress={handleCreateNote}>
          <Text style={styles.newButtonText}>+</Text>
        </Pressable>
      </View>

      {(Platform.OS === 'web' || Platform.OS === 'macos') && (
        <View style={styles.shortcutHint}>
          <Text style={styles.shortcutText}>Cmd+N: New note • Cmd+S: Sync</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  list: {
    paddingVertical: 8,
    paddingBottom: 100,
  },
  empty: {
    flex: 1,
    padding: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  signOutButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
  },
  signOutText: {
    fontSize: 14,
    color: '#666',
  },
  newButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  newButtonText: {
    fontSize: 32,
    color: '#fff',
    fontWeight: '300',
    marginTop: -2,
  },
  shortcutHint: {
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  shortcutText: {
    fontSize: 11,
    color: '#aaa',
  },
});
