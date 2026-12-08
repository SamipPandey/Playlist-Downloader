import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import {
  createAudioPlayer,
  setAudioModeAsync,
  useAudioPlayerStatus,
} from 'expo-audio';
import type { LocalTrack } from '@/lib/music-library';

type PlayerContextValue = {
  player: ReturnType<typeof createAudioPlayer>;
  status: ReturnType<typeof useAudioPlayerStatus>;
  currentTrack: LocalTrack | null;
  queue: LocalTrack[];
  currentIndex: number;
  playTrack: (track: LocalTrack, tracks?: LocalTrack[]) => void;
  togglePlayback: () => void;
  seekTo: (seconds: number) => Promise<void>;
  playNext: () => void;
  playPrevious: () => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: PropsWithChildren) {
  const [player] = useState(() => createAudioPlayer(null, { updateInterval: 500 }));
  const status = useAudioPlayerStatus(player);
  const [queue, setQueue] = useState<LocalTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);

  const currentTrack = currentIndex >= 0 ? queue[currentIndex] ?? null : null;

  useEffect(() => {
    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch(error => console.warn('Could not configure audio session:', error));

    return () => {
      player.clearLockScreenControls();
      player.remove();
    };
  }, [player]);

  const startTrack = useCallback((track: LocalTrack) => {
    player.replace(track.fileUri);
    player.setActiveForLockScreen(true, {
      title: track.title,
      artist: track.artist || 'Unknown artist',
      ...(track.artworkUrl ? { artworkUrl: track.artworkUrl } : {}),
    }, {
      showNextTrack: true,
      showPreviousTrack: true,
    });
    player.play();
  }, [player]);

  const playTrack = useCallback((track: LocalTrack, tracks?: LocalTrack[]) => {
    const list = tracks?.length ? tracks : [track];
    const index = list.findIndex(item => item.id === track.id);
    setQueue(list);
    setCurrentIndex(index >= 0 ? index : 0);
    startTrack(track);
  }, [startTrack]);

  const playNext = useCallback(() => {
    if (!queue.length) return;
    const nextIndex = (currentIndex + 1) % queue.length;
    setCurrentIndex(nextIndex);
    startTrack(queue[nextIndex]);
  }, [currentIndex, queue, startTrack]);

  const playPrevious = useCallback(() => {
    if (!queue.length) return;
    if (status.currentTime > 3) {
      void player.seekTo(0);
      return;
    }
    const previousIndex = currentIndex <= 0 ? queue.length - 1 : currentIndex - 1;
    setCurrentIndex(previousIndex);
    startTrack(queue[previousIndex]);
  }, [currentIndex, player, queue, startTrack, status.currentTime]);

  useEffect(() => {
    if (status.didJustFinish && queue.length) {
      playNext();
    }
  }, [playNext, queue.length, status.didJustFinish]);

  const value = useMemo<PlayerContextValue>(() => ({
    player,
    status,
    currentTrack,
    queue,
    currentIndex,
    playTrack,
    togglePlayback: () => status.playing ? player.pause() : player.play(),
    seekTo: seconds => player.seekTo(seconds),
    playNext,
    playPrevious,
  }), [
    player, status, currentTrack, queue, currentIndex,
    playTrack, playNext, playPrevious,
  ]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function useMusicPlayer() {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error('useMusicPlayer must be used inside PlayerProvider');
  }
  return context;
}
