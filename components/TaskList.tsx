import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
} from 'react-native';
import { Task } from '../types/database';

interface TaskListProps {
  tasks: Task[];
}

function getPriorityColor(priority: number | null): string {
  if (priority === null) return '#888';
  if (priority >= 8) return '#FF3B30';
  if (priority >= 5) return '#FF9500';
  if (priority >= 3) return '#007AFF';
  return '#34C759';
}

function TaskItem({ task }: { task: Task }) {
  const description = task.description_overwrite || task.description;
  const poi = task.person_of_interest_overwrite || task.person_of_interest;
  const deadline = task.deadline_overwrite || task.deadline;
  const priorityColor = getPriorityColor(task.priority);

  const formattedDeadline = deadline
    ? new Date(deadline).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })
    : null;

  return (
    <View style={styles.taskItem}>
      <View style={[styles.priorityIndicator, { backgroundColor: priorityColor }]} />
      <View style={styles.taskContent}>
        <Text style={styles.taskDescription}>{description}</Text>
        <View style={styles.taskMeta}>
          {poi && (
            <Text style={styles.poi}>@{poi}</Text>
          )}
          {formattedDeadline && (
            <Text style={styles.deadline}>{formattedDeadline}</Text>
          )}
          {task.priority !== null && (
            <Text style={[styles.priority, { color: priorityColor }]}>
              P{task.priority}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

export function TaskList({ tasks }: TaskListProps) {
  if (tasks.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>
          No tasks yet. Tasks will be extracted when your note is processed.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Tasks ({tasks.length})</Text>
      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <TaskItem task={item} />}
        scrollEnabled={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    margin: 16,
  },
  header: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  taskItem: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 8,
    overflow: 'hidden',
  },
  priorityIndicator: {
    width: 4,
  },
  taskContent: {
    flex: 1,
    padding: 12,
  },
  taskDescription: {
    fontSize: 15,
    color: '#1a1a1a',
    lineHeight: 20,
  },
  taskMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 8,
  },
  poi: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '500',
  },
  deadline: {
    fontSize: 12,
    color: '#FF9500',
    fontWeight: '500',
  },
  priority: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    lineHeight: 20,
  },
});
