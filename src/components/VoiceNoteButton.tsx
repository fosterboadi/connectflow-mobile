import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text } from 'react-native';
import { Audio } from 'expo-av';

export type VoiceNote = { uri: string; duration: number };

export function VoiceNoteButton({ disabled, onActive, onRecording, onError }: {
  disabled: boolean;
  onActive: (active: boolean) => void;
  onRecording: (recording: VoiceNote) => void;
  onError: (message: string) => void;
}) {
  const recording = useRef<Audio.Recording | null>(null);
  const mounted = useRef(false);
  const working = useRef(false);
  const [status, setStatus] = useState<'ready' | 'working' | 'recording'>('ready');

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const current = recording.current;
      recording.current = null;
      if (current) void current.stopAndUnloadAsync().catch(() => undefined)
        .finally(() => Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => undefined));
    };
  }, []);

  async function start() {
    if (working.current) return;
    working.current = true;
    setStatus('working');
    onActive(true);
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!mounted.current) return;
      if (!permission.granted) throw new Error('Enable microphone access to record a voice note.');
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const result = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      if (!mounted.current) {
        await result.recording.stopAndUnloadAsync();
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
        return;
      }
      recording.current = result.recording;
      setStatus('recording');
    } catch (error) {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => undefined);
      if (!mounted.current) return;
      setStatus('ready');
      onActive(false);
      onError(error instanceof Error ? error.message : 'Could not start recording.');
    } finally {
      working.current = false;
    }
  }

  async function stop() {
    const current = recording.current;
    if (!current || working.current) return;
    working.current = true;
    recording.current = null;
    setStatus('working');
    try {
      const result = await current.stopAndUnloadAsync();
      const uri = current.getURI();
      if (!uri || !result.durationMillis) throw new Error('No voice note was recorded.');
      if (mounted.current) onRecording({ uri, duration: Math.max(1, Math.round(result.durationMillis / 1000)) });
    } catch (error) {
      if (mounted.current) onError(error instanceof Error ? error.message : 'Could not save the voice note.');
    } finally {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => undefined);
      working.current = false;
      if (mounted.current) {
        setStatus('ready');
        onActive(false);
      }
    }
  }

  if (Platform.OS === 'web') return null;
  return <Pressable accessibilityRole="button" disabled={disabled || status === 'working'}
    onPress={() => void (status === 'recording' ? stop() : start())}>
    <Text>{status === 'recording' ? 'Stop recording' : status === 'working' ? 'Preparing…' : 'Record voice note'}</Text>
  </Pressable>;
}
