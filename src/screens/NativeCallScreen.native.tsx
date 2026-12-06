import { useEffect, useRef, useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MediaStream, RTCPeerConnection } from 'react-native-webrtc';

import { callApi, getCallWebSocketPath, type CallKind } from '../calls';
import { Screen } from '../components/Screen';
import { env } from '../config';
import type { AppStackParamList } from '../navigation/types';
import { useAuth } from '../state/AuthContext';
import { theme } from '../theme';
import type { Call } from '../types/api';

type Props = NativeStackScreenProps<AppStackParamList, 'NativeCall'>;
type Media = typeof import('react-native-webrtc');
type Signal = {
  type: string; user_id?: string; from_user_id?: string; should_create_offer?: boolean;
  offer?: Parameters<RTCPeerConnection['setRemoteDescription']>[0];
  answer?: Parameters<RTCPeerConnection['setRemoteDescription']>[0];
  candidate?: unknown;
};

function release(stream: MediaStream) {
  stream.getTracks().forEach((track) => track.stop());
  stream.release();
}

export function NativeCallScreen({ route, navigation }: Props) {
  const myId = String(useAuth().user?.id);
  const callId = 'callId' in route.params ? route.params.callId : undefined;
  const channelId = 'channelId' in route.params ? route.params.channelId : undefined;
  const [call, setCall] = useState<Call>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [local, setLocal] = useState<MediaStream>();
  const [remote, setRemote] = useState<Record<string, MediaStream>>({});
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [media, setMedia] = useState<Media>();
  const mounted = useRef(true);
  const session = useRef<{ close: () => void; id: string; host: boolean }>();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const active = session.current;
      session.current = undefined;
      if (active) {
        active.close();
        void callApi.finish(active.id, active.host ? 'end' : 'leave').catch(() => undefined);
      }
    };
  }, []);

  useEffect(() => {
    if (!callId) return;
    let cancelled = false;
    void callApi.get(callId).then((result) => {
      if (!cancelled) setCall(result);
    }).catch((cause: Error) => { if (!cancelled) setError(cause.message); });
    return () => { cancelled = true; };
  }, [callId]);

  async function start(kind: CallKind) {
    if (busy || session.current) return;
    setBusy(true);
    setError('');
    let stream: MediaStream | undefined;
    let current: Call | undefined = call;
    const peers = new Map<string, { connection: RTCPeerConnection; candidates: unknown[]; pendingLocal: unknown[]; announced: boolean }>();
    let socket: WebSocket | undefined;
    let readyTimer: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    function close() {
      closed = true;
      if (readyTimer) clearTimeout(readyTimer);
      if (socket) {
        socket.onclose = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onopen = null;
        socket.close();
      }
      for (const peer of peers.values()) peer.connection.close();
      peers.clear();
      if (stream) {
        release(stream);
        stream = undefined;
      }
    }

    try {
      if (!env.wsUrl.startsWith('wss://')) throw new Error('Secure call signaling is unavailable.');
      const rtc = require('react-native-webrtc') as Media;
      stream = await rtc.mediaDevices.getUserMedia({ audio: true, video: kind === 'VIDEO' ? { facingMode: 'user' } : false });
      if (!mounted.current) { close(); return; }
      setMedia(rtc);
      const callMedia = stream;
      if (!current) {
        if (!channelId) throw new Error('This call invitation is unavailable.');
        current = await callApi.start(channelId, kind);
      }
      const id = current.id;
      const host = String(current.initiator) === myId;
      if (!mounted.current) {
        close();
        if (host) void callApi.finish(id, 'end').catch(() => undefined);
        return;
      }
      session.current = { close, id, host };
      const config = await callApi.join(id);
      if (closed) return;
      const ws = new WebSocket(env.wsUrl + getCallWebSocketPath(id), config.protocol);
      socket = ws;
      setCall(current);
      setLocal(callMedia);
      setMuted(false);
      setCameraOff(false);
      setStatus('Connecting to call…');

      function send(type: string, peerId: string, key: string, value: unknown) {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type, to_user_id: peerId, [key]: value }));
      }

      function drop(peerId: string) {
        peers.get(peerId)?.connection.close();
        peers.delete(peerId);
        setRemote((items) => Object.fromEntries(Object.entries(items).filter(([key]) => key !== peerId)));
      }

      function peerFor(peerId: string) {
        const existing = peers.get(peerId);
        if (existing) return existing;
        const connection = new rtc.RTCPeerConnection({ iceServers: config.ice_servers });
        const peer = { connection, candidates: [] as unknown[], pendingLocal: [] as unknown[], announced: false };
        peers.set(peerId, peer);
        callMedia.getTracks().forEach((track) => connection.addTrack(track, callMedia));
        connection.addEventListener('icecandidate', ({ candidate }) => {
          if (!candidate || closed) return;
          if (peer.announced) send('ice_candidate', peerId, 'candidate', candidate.toJSON());
          else peer.pendingLocal.push(candidate.toJSON());
        });
        connection.addEventListener('track', ({ streams }) => {
          const incoming = streams[0];
          if (incoming && !closed) setRemote((items) => ({ ...items, [peerId]: incoming }));
        });
        connection.addEventListener('connectionstatechange', () => {
          if (closed) return;
          if (connection.connectionState === 'connected') setStatus('Connected');
          else if (connection.connectionState === 'failed') setError('Media connection failed. Leave the call and try again.');
        });
        return peer;
      }

      function announce(peerId: string, peer: ReturnType<typeof peerFor>, kind: 'offer' | 'answer') {
        send(kind, peerId, kind, peer.connection.localDescription);
        peer.announced = true;
        for (const candidate of peer.pendingLocal.splice(0)) send('ice_candidate', peerId, 'candidate', candidate);
      }

      async function receive(event: Signal) {
        if (closed) return;
        if (event.type === 'call_ended') {
          session.current = undefined;
          close();
          setLocal(undefined);
          setRemote({});
          setStatus('Call ended');
          navigation.goBack();
          return;
        }
        const peerId = event.from_user_id ?? event.user_id;
        if (!peerId || peerId === myId) return;
        if (event.type === 'user_left') { drop(peerId); return; }
        if (event.type === 'user_joined' && event.should_create_offer) {
          if (peers.has(peerId)) return;
          const peer = peerFor(peerId);
          await peer.connection.setLocalDescription(await peer.connection.createOffer());
          announce(peerId, peer, 'offer');
        } else if (event.type === 'webrtc_offer' || event.type === 'webrtc_answer') {
          const description = event.offer ?? event.answer;
          if (!description) return;
          const peer = peerFor(peerId);
          await peer.connection.setRemoteDescription(description);
          for (const candidate of peer.candidates.splice(0)) await peer.connection.addIceCandidate(candidate);
          if (event.type === 'webrtc_offer') {
            await peer.connection.setLocalDescription(await peer.connection.createAnswer());
            announce(peerId, peer, 'answer');
          }
        } else if (event.type === 'ice_candidate' && event.candidate) {
          const peer = peerFor(peerId);
          if (peer.connection.remoteDescription) await peer.connection.addIceCandidate(event.candidate);
          else peer.candidates.push(event.candidate);
        }
      }

      let queue = Promise.resolve();
      ws.onopen = () => {
        if (readyTimer) clearTimeout(readyTimer);
        setStatus('Waiting for participants…');
      };
      ws.onmessage = ({ data }) => {
        queue = queue.then(async () => {
          await receive(JSON.parse(String(data)) as Signal);
        }).catch(() => { if (!closed) setError('Call signaling was interrupted. Leave the call and try again.'); });
      };
      ws.onclose = () => { if (!closed) setError('Call signaling disconnected. Leave the call and try again.'); };
      readyTimer = setTimeout(() => {
        if (ws.readyState === WebSocket.CONNECTING && !closed) {
          setError('Call signaling timed out. Leave the call and try again.');
          ws.close();
        }
      }, 12000);
    } catch (cause) {
      const active = session.current;
      session.current = undefined;
      close();
      if (active) void callApi.finish(active.id, active.host ? 'end' : 'leave').catch(() => undefined);
      if (mounted.current) setError(cause instanceof Error ? cause.message : 'Unable to start media on this app build.');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function finish(reject = false) {
    const active = session.current;
    const id = active?.id ?? callId;
    if (!id) return;
    setBusy(true);
    setError('');
    try {
      await callApi.finish(id, reject ? 'reject' : active?.host ? 'end' : 'leave');
      session.current = undefined;
      active?.close();
      navigation.goBack();
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : 'Unable to update the call.');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  const Video = media?.RTCView;
  const available = call && ['RINGING', 'ACTIVE'].includes(call.status);
  return <Screen scroll><View style={styles.section}>
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    {local ? <>
      <Text>{status}</Text>
      {Video && local.getVideoTracks().length && !cameraOff ? <Video mirror streamURL={local.toURL()} style={styles.video} objectFit="cover" /> : null}
      {Video && call?.call_type === 'VIDEO' ? Object.entries(remote).map(([id, stream]) =>
        <Video key={id} streamURL={stream.toURL()} style={styles.video} objectFit="contain" />) : null}
      <Button title={muted ? 'Unmute microphone' : 'Mute microphone'} onPress={() => {
        local.getAudioTracks().forEach((track) => { track.enabled = muted; });
        setMuted(!muted);
      }} />
      {call?.call_type === 'VIDEO' ? <Button title={cameraOff ? 'Turn camera on' : 'Turn camera off'} onPress={() => {
        local.getVideoTracks().forEach((track) => { track.enabled = cameraOff; });
        setCameraOff(!cameraOff);
      }} /> : null}
      <Button title={session.current?.host ? 'End call for everyone' : 'Leave call'} disabled={busy} onPress={() => void finish()} />
    </> : <>
      {channelId && !call ? <>
        <Button title="Start voice call" disabled={busy} onPress={() => void start('AUDIO')} />
        <Button title="Start video call" disabled={busy} onPress={() => void start('VIDEO')} />
      </> : null}
      {available ? <>
        <Button title={call.call_type === 'VIDEO' ? 'Join video call' : 'Join voice call'} disabled={busy} onPress={() => void start(call.call_type === 'VIDEO' ? 'VIDEO' : 'AUDIO')} />
        {String(call.initiator) !== myId && call.status === 'RINGING' ? <Button title="Decline" disabled={busy} onPress={() => void finish(true)} /> : null}
      </> : call ? <Text>This call is no longer available.</Text> : callId && !error ? <Text>Loading invitation…</Text> : null}
    </>}
  </View></Screen>;
}

const styles = StyleSheet.create({
  section: { gap: theme.spacing.sm },
  video: { height: 200, backgroundColor: theme.colors.ink },
});
