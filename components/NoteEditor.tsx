import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
} from 'react-native';

interface NoteEditorProps {
  initialContent: string;
  onContentChange: (content: string) => void;
  autoFocus?: boolean;
}

export function NoteEditor({
  initialContent,
  onContentChange,
  autoFocus = false,
}: NoteEditorProps) {
  const [content, setContent] = useState(initialContent);
  const inputRef = useRef<TextInput>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setContent(initialContent);
  }, [initialContent]);

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [autoFocus]);

  const handleChange = (text: string) => {
    setContent(text);

    // Debounce save
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      onContentChange(text);
    }, 500);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  return (
    <View style={styles.container}>
      <TextInput
        ref={inputRef}
        style={styles.input}
        value={content}
        onChangeText={handleChange}
        placeholder="Start writing..."
        placeholderTextColor="#999"
        multiline
        textAlignVertical="top"
        autoCapitalize="sentences"
        autoCorrect
        keyboardType="default"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  input: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
    padding: 16,
    color: '#1a1a1a',
  },
});
