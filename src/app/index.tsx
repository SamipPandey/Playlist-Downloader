import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getLocalLibrary, type LocalTrack } from '@/lib/music-library';
import { formatSize } from '@/lib/api';
import { palette } from '@/constants/palette';

export default function ListenScreen() {
  const [items, setItems] = useState<LocalTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const router = useRouter();

  const load = useCallback(async () => {
    try {
      setError('');
      setItems(await getLocalLibrary());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your music.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    load();
  }, [load]));

  return (
    <SafeAreaView style={s.safe}>
      <FlatList
        data={items}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={s.content}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={load}
            tintColor={palette.red}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={s.top}>
              <Text style={s.eyebrow}>YOUR MUSIC</Text>
              <Ionicons name="ellipsis-horizontal" size={23} color={palette.text} />
            </View>
            <Text style={s.heading}>Listen now.</Text>
            <Text style={s.subheading}>Your music, always within reach.</Text>

            <Pressable style={s.addCard} onPress={() => router.push('/explore')}>
              <View style={s.addIcon}>
                <Ionicons name="add" size={25} color={palette.red} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.addTitle}>Add music</Text>
                <Text style={s.addSub}>Import a video or playlist link</Text>
              </View>
              <Ionicons name="chevron-forward" size={19} color={palette.secondary} />
            </Pressable>

            <View style={s.sectionHead}>
              <Text style={s.sectionTitle}>Recently added</Text>
              <Text style={s.count}>{items.length} TRACKS</Text>
            </View>
            {error ? <Text style={s.error}>{error}</Text> : null}
            {loading && items.length === 0 ? (
              <ActivityIndicator color={palette.red} style={{ marginTop: 24 }} />
            ) : null}
            {!loading && items.length === 0 && !error ? (
              <View style={s.empty}>
                <Ionicons name="musical-notes" size={34} color={palette.secondary} />
                <Text style={s.emptyTitle}>Your library is waiting.</Text>
                <Text style={s.emptyText}>Music you save to your phone will appear here.</Text>
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable style={s.row} onPress={() => {
            // Playback screen will be connected in the next step.
          }}>
            <View style={s.art}>
              <Ionicons name="musical-note" size={23} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={s.trackTitle}>{item.title}</Text>
              <Text style={s.trackMeta}>
                {item.fileName.toLowerCase().endsWith('.mp4') ? 'VIDEO' : 'AUDIO'}
                {' · '}{formatSize(item.size)}
              </Text>
            </View>
            <Ionicons name="ellipsis-horizontal" size={22} color={palette.secondary} />
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  content: { paddingHorizontal: 22, paddingTop: 16, paddingBottom: 30 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, color: palette.red },
  heading: { fontSize: 34, fontWeight: '800', letterSpacing: -1.1, color: palette.text, marginTop: 14 },
  subheading: { fontSize: 15, color: palette.secondary, marginTop: 5 },
  addCard: { marginTop: 24, backgroundColor: palette.grouped, borderRadius: 15, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 13 },
  addIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: palette.redSoft, alignItems: 'center', justifyContent: 'center' },
  addTitle: { fontSize: 15, fontWeight: '700', color: palette.text },
  addSub: { fontSize: 12, color: palette.secondary, marginTop: 3 },
  sectionHead: { marginTop: 31, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 21, fontWeight: '700', letterSpacing: -0.4, color: palette.text },
  count: { fontSize: 10, letterSpacing: 1, color: palette.secondary, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.separator },
  art: { width: 48, height: 48, borderRadius: 7, backgroundColor: '#9B9BA3', alignItems: 'center', justifyContent: 'center' },
  trackTitle: { fontSize: 14, fontWeight: '600', color: palette.text },
  trackMeta: { fontSize: 10, color: palette.secondary, marginTop: 4, letterSpacing: 0.5 },
  empty: { alignItems: 'center', paddingVertical: 44, gap: 9 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: palette.text },
  emptyText: { fontSize: 13, color: palette.secondary },
  error: { color: palette.red, fontSize: 12, marginTop: 12 },
});
