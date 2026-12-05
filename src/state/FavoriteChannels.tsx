import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';

import { useAuth } from './AuthContext';

type Favorites = { favoriteIds: string[]; toggleFavorite: (id: string) => void; ready: boolean };
const FavoritesContext = createContext<Favorites | null>(null);

async function read(key: string) {
  const value = Platform.OS === 'web' ? globalThis.localStorage.getItem(key) : await SecureStore.getItemAsync(key);
  const parsed: unknown = JSON.parse(value ?? '[]');
  return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
}

async function write(key: string, ids: string[]) {
  const value = JSON.stringify(ids);
  if (Platform.OS === 'web') globalThis.localStorage.setItem(key, value);
  else await SecureStore.setItemAsync(key, value);
}

export function FavoriteChannelsProvider({ children }: PropsWithChildren): React.JSX.Element {
  const { user } = useAuth();
  const key = `connectflow.favorites.${String(user?.id ?? 'guest').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const [snapshot, setSnapshot] = useState<{ key: string; ids: string[] } | null>(null);
  const current = useRef<{ key: string; ids: string[] } | null>(null);
  const pendingWrite = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    void pendingWrite.current.then(() => read(key)).catch(() => []).then((ids) => {
      if (!active) return;
      current.current = { key, ids };
      setSnapshot(current.current);
    });
    return () => { active = false; };
  }, [key]);

  const toggleFavorite = useCallback((id: string) => {
    if (current.current?.key !== key) return;
    const previous = current.current.ids;
    const ids = previous.includes(id) ? previous.filter((item) => item !== id) : [id, ...previous].slice(0, 48);
    current.current = { key, ids };
    setSnapshot(current.current);
    pendingWrite.current = pendingWrite.current.then(() => write(key, ids)).catch(() => {});
  }, [key]);

  const ready = snapshot?.key === key;
  return <FavoritesContext.Provider value={{ favoriteIds: ready ? snapshot.ids : [], toggleFavorite, ready }}>{children}</FavoritesContext.Provider>;
}

export function useFavoriteChannels(): Favorites {
  const favorites = useContext(FavoritesContext);
  if (!favorites) throw new Error('FavoriteChannelsProvider is required.');
  return favorites;
}
