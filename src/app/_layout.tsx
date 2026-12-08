import AppTabs from '@/components/app-tabs';
import { PlayerProvider } from '@/components/player-provider';

export default function RootLayout() {
  return (
    <PlayerProvider>
      <AppTabs />
    </PlayerProvider>
  );
}
