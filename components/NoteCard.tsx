import React from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';
import { LocalNote } from '../types/database';

interface NoteCardProps {
  note: LocalNote;
  onPress: () => void;
  onLongPress?: () => void;
}

export function NoteCard({ note, onPress, onLongPress }: NoteCardProps) {
  const preview = note.user_note.slice(0, 100) || 'Empty note';
  const title = note.user_note.split('\n')[0]?.slice(0, 50) || 'Untitled';

  const formattedDate = new Date(note.modified_at).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <Pressable
      style={({ pressed }) => [
        styles.container,
        pressed && styles.pressed,
        note.is_done && styles.done,
      ]}
      onPress={onPress}
      onLongPress={onLongPress}
    >
      <View style={styles.header}>
        <Text style={[styles.title, note.is_done && styles.doneText]} numberOfLines={1}>
          {title}
        </Text>
        {note.sync_status === 'pending' && (
          <View style={styles.syncBadge}>
            <Text style={styles.syncText}>Syncing</Text>
          </View>
        )}
      </View>

      {note.llm_summary && (
        <Text style={styles.summary} numberOfLines={2}>
          {note.llm_summary}
        </Text>
      )}

      <Text style={styles.preview} numberOfLines={2}>
        {preview}
      </Text>

      <View style={styles.footer}>
        <Text style={styles.date}>{formattedDate}</Text>
        {note.person_of_interest && (
          <Text style={styles.poi}>@{note.person_of_interest}</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.98 }],
  },
  done: {
    opacity: 0.6,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#1a1a1a',
    flex: 1,
  },
  doneText: {
    textDecorationLine: 'line-through',
    color: '#888',
  },
  syncBadge: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },
  syncText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  summary: {
    fontSize: 14,
    color: '#007AFF',
    marginBottom: 8,
    fontStyle: 'italic',
  },
  preview: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#eee',
  },
  date: {
    fontSize: 12,
    color: '#999',
  },
  poi: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '500',
  },
});
