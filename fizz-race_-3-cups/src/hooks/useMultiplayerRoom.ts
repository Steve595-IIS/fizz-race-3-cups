import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientRoomView } from '../game/rooms.ts';
import { normalizeRoomCode } from '../game/rooms.ts';

function getOrCreateClientId(): string {
  if (typeof window === 'undefined') return 'ssr-client';
  try {
    const existing = window.sessionStorage.getItem('fizz-race-client-id');
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `c-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    window.sessionStorage.setItem('fizz-race-client-id', generated);
    return generated;
  } catch {
    return `c-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }
}

export interface MultiplayerActions {
  room: ClientRoomView | null;
  connected: boolean;
  connecting: boolean;
  error: string | null;
  clearError: () => void;
  createRoom: (teamCount: number, teamName?: string, characterEmoji?: string) => void;
  joinRoom: (code: string, slotIndex?: number, teamName?: string) => void;
  leaveRoom: () => void;
  renameTeam: (name: string) => void;
  selectCharacter: (emoji: string) => void;
  startRace: () => void;
  pickCup: (cupIndex: number) => void;
  lockIn: () => void;
  forceReveal: () => void;
  nextRound: () => void;
  viewResults: () => void;
  restartRoom: () => void;
}

export function useMultiplayerRoom(): MultiplayerActions {
  const clientIdRef = useRef<string>(getOrCreateClientId());
  const wsRef = useRef<WebSocket | null>(null);
  const pendingQueueRef = useRef<Record<string, unknown>[]>([]);
  const activeCodeRef = useRef<string | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [room, setRoom] = useState<ClientRoomView | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = useCallback((payload: Record<string, unknown>) => {
    const full = { ...payload, clientId: clientIdRef.current };
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(full));
    } else {
      pendingQueueRef.current.push(full);
    }
  }, []);

  const connectSocket = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    setConnecting(true);
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setConnecting(false);
      if (activeCodeRef.current) {
        ws.send(
          JSON.stringify({
            type: 'room:sync',
            code: activeCodeRef.current,
            clientId: clientIdRef.current,
          }),
        );
      }
      while (pendingQueueRef.current.length > 0) {
        const next = pendingQueueRef.current.shift();
        if (next) ws.send(JSON.stringify(next));
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as {
          type: string;
          room?: ClientRoomView;
          error?: string;
        };
        if (data.type === 'room:state' && data.room) {
          activeCodeRef.current = data.room.code;
          setRoom(data.room);
          setError(null);
        } else if (data.type === 'room:error' && data.error) {
          setError(data.error);
        }
      } catch {
        // Ignore malformed messages
      }
    };

    ws.onclose = () => {
      setConnected(false);
      setConnecting(false);
      wsRef.current = null;
      if (activeCodeRef.current) {
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = setTimeout(() => {
          connectSocket();
        }, 1200);
      }
    };

    ws.onerror = () => {
      setConnecting(false);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlCode = normalizeRoomCode(params.get('room') || '');
    if (urlCode) {
      activeCodeRef.current = urlCode;
      connectSocket();
      sendMessage({ type: 'room:join', code: urlCode });
    }
    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connectSocket, sendMessage]);

  const clearError = useCallback(() => setError(null), []);

  const createRoom = useCallback(
    (teamCount: number, teamName?: string, characterEmoji?: string) => {
      setError(null);
      connectSocket();
      sendMessage({ type: 'room:create', teamCount, teamName, characterEmoji });
    },
    [connectSocket, sendMessage],
  );

  const joinRoom = useCallback(
    (code: string, slotIndex?: number, teamName?: string) => {
      const normalized = normalizeRoomCode(code);
      if (!normalized) {
        setError('Please enter a room code.');
        return;
      }
      setError(null);
      activeCodeRef.current = normalized;
      connectSocket();
      sendMessage({
        type: 'room:join',
        code: normalized,
        slotIndex,
        teamName,
      });
    },
    [connectSocket, sendMessage],
  );

  const leaveRoom = useCallback(() => {
    if (activeCodeRef.current) {
      sendMessage({ type: 'room:leave', code: activeCodeRef.current });
    }
    activeCodeRef.current = null;
    setRoom(null);
    setError(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      }
    }
  }, [sendMessage]);

  const renameTeam = useCallback(
    (name: string) => {
      if (!activeCodeRef.current) return;
      sendMessage({ type: 'room:rename', code: activeCodeRef.current, name });
    },
    [sendMessage],
  );

  const selectCharacter = useCallback(
    (emoji: string) => {
      if (!activeCodeRef.current) return;
      sendMessage({ type: 'room:character', code: activeCodeRef.current, emoji });
    },
    [sendMessage],
  );

  const startRace = useCallback(() => {
    if (!activeCodeRef.current) return;
    sendMessage({ type: 'room:start', code: activeCodeRef.current });
  }, [sendMessage]);

  const pickCup = useCallback(
    (cupIndex: number) => {
      if (!activeCodeRef.current) return;
      sendMessage({ type: 'room:pick', code: activeCodeRef.current, cupIndex });
    },
    [sendMessage],
  );

  const lockIn = useCallback(() => {
    if (!activeCodeRef.current) return;
    sendMessage({ type: 'room:lock', code: activeCodeRef.current });
  }, [sendMessage]);

  const forceReveal = useCallback(() => {
    if (!activeCodeRef.current) return;
    sendMessage({ type: 'room:force_reveal', code: activeCodeRef.current });
  }, [sendMessage]);

  const nextRound = useCallback(() => {
    if (!activeCodeRef.current) return;
    sendMessage({ type: 'room:next', code: activeCodeRef.current });
  }, [sendMessage]);

  const viewResults = useCallback(() => {
    if (!activeCodeRef.current) return;
    sendMessage({ type: 'room:view_results', code: activeCodeRef.current });
  }, [sendMessage]);

  const restartRoom = useCallback(() => {
    if (!activeCodeRef.current) return;
    sendMessage({ type: 'room:restart', code: activeCodeRef.current });
  }, [sendMessage]);

  return {
    room,
    connected,
    connecting,
    error,
    clearError,
    createRoom,
    joinRoom,
    leaveRoom,
    renameTeam,
    selectCharacter,
    startRace,
    pickCup,
    lockIn,
    forceReveal,
    nextRound,
    viewResults,
    restartRoom,
  };
}
