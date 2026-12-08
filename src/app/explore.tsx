import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api, formatDuration, type Job, type Preview } from '@/lib/api';
import { saveCompletedJobToPhone } from '@/lib/music-library';
import { palette } from '@/constants/palette';

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export default function AddMusicScreen() {
  const [url, setUrl] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [format, setFormat] = useState<'mp3' | 'mp4'>('mp3');
  const [quality, setQuality] = useState('192');
  const [lyrics, setLyrics] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function inspect() {
    setBusy(true);
    setError('');
    setMessage('');
    setPreview(null);
    try {
      setPreview(await api.preview(url.trim()));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read link.');
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    setBusy(true);
    setError('');
    setMessage('Starting download…');
    try {
      const started = await api.download({
        url: url.trim(),
        format,
        quality,
        lyrics,
      });

      let job: Job = started;
      for (let attempt = 0; attempt < 180; attempt += 1) {
        if (job.status === 'completed' || job.status === 'failed') break;
        setMessage(job.status === 'downloading'
          ? 'Downloading on the music server…'
          : 'Waiting for download to start…');
        await wait(2000);
        job = await api.job(started.id);
      }

      if (job.status !== 'completed') {
        throw new Error(
          job.status === 'failed'
            ? job.message
            : 'Download is taking too long. Check Activity and try again.'
        );
      }

      setMessage('Download complete. Saving music to your phone…');
      const count = await saveCompletedJobToPhone(job);
      setMessage(`${count} ${count === 1 ? 'track' : 'tracks'} saved to your phone.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not complete download.');
      setMessage('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.eyebrow}>MUSIC LIBRARY</Text>
        <Text style={s.heading}>Add music.</Text>
        <Text style={s.intro}>Bring a video or playlist into your library.</Text>

        <View style={s.inputWrap}>
          <Ionicons name="link-outline" size={19} color={palette.secondary} />
          <TextInput
            value={url}
            onChangeText={setUrl}
            placeholder="Paste a YouTube link"
            placeholderTextColor={palette.secondary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={s.input}
          />
          {url ? (
            <Pressable onPress={() => { setUrl(''); setPreview(null); }}>
              <Ionicons name="close-circle" size={19} color={palette.secondary} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          disabled={busy || !url.trim()}
          style={[s.primary, (busy || !url.trim()) && s.disabled]}
          onPress={inspect}
        >
          {busy
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.primaryText}>Find tracks</Text>}
        </Pressable>

        {preview ? (
          <View style={s.panel}>
            <View style={s.panelTop}>
              <Text style={s.panelTitle}>{preview.title}</Text>
              <Text style={s.panelCount}>{preview.count} TRACKS</Text>
            </View>
            {preview.tracks.slice(0, 8).map((track, i) => (
              <View style={s.track} key={`${track.id}-${i}`}>
                <Text style={s.number}>{String(i + 1).padStart(2, '0')}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.trackTitle} numberOfLines={1}>{track.title}</Text>
                  <Text style={s.trackArtist} numberOfLines={1}>{track.artist}</Text>
                </View>
                <Text style={s.duration}>{formatDuration(track.duration)}</Text>
              </View>
            ))}
            {preview.count > 8
              ? <Text style={s.more}>+ {preview.count - 8} more tracks</Text>
              : null}

            <Text style={s.optionLabel}>FORMAT</Text>
            <View style={s.segment}>
              {(['mp3', 'mp4'] as const).map(value => (
                <Pressable
                  key={value}
                  onPress={() => setFormat(value)}
                  style={[s.segmentItem, format === value && s.segmentActive]}
                >
                  <Text style={[s.segmentText, format === value && s.segmentTextActive]}>
                    {value.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>

            {format === 'mp3' ? (
              <>
                <Text style={s.optionLabel}>AUDIO QUALITY</Text>
                <View style={s.segment}>
                  {['128', '192', '256', '320'].map(value => (
                    <Pressable
                      key={value}
                      onPress={() => setQuality(value)}
                      style={[s.segmentItem, quality === value && s.segmentActive]}
                    >
                      <Text style={[s.segmentText, quality === value && s.segmentTextActive]}>
                        {value}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable style={s.toggleRow} onPress={() => setLyrics(!lyrics)}>
                  <Text style={s.toggleText}>Find available lyrics</Text>
                  <Ionicons
                    name={lyrics ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={lyrics ? palette.red : palette.secondary}
                  />
                </Pressable>
              </>
            ) : null}

            <Pressable
              disabled={busy}
              style={[s.primary, { marginTop: 18 }, busy && s.disabled]}
              onPress={download}
            >
              {busy
                ? <ActivityIndicator color="#fff" />
                : <Text style={s.primaryText}>Download to phone</Text>}
            </Pressable>
            <Text style={s.footnote}>
              Music will be saved offline in your phone's library.
            </Text>
          </View>
        ) : null}

        {message ? <Text style={s.success}>{message}</Text> : null}
        {error ? <Text style={s.error}>{error}</Text> : null}
        <Text style={s.disclaimer}>
          Only download media you own or have permission to save. Spotify links are not supported in this first mobile release.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  content: { padding: 22, paddingTop: 18, paddingBottom: 40 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, color: palette.red },
  heading: { fontSize: 34, fontWeight: '800', letterSpacing: -1.1, color: palette.text, marginTop: 14 },
  intro: { fontSize: 15, color: palette.secondary, marginTop: 5, marginBottom: 25 },
  inputWrap: { height: 54, borderRadius: 12, backgroundColor: palette.grouped, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, fontSize: 14, color: palette.text },
  primary: { height: 50, borderRadius: 12, backgroundColor: palette.red, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  primaryText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  disabled: { opacity: 0.45 },
  panel: { marginTop: 24 },
  panelTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  panelTitle: { fontSize: 18, fontWeight: '700', color: palette.text, flex: 1, paddingRight: 10 },
  panelCount: { fontSize: 10, fontWeight: '700', color: palette.secondary, letterSpacing: 0.8 },
  track: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.separator, gap: 12 },
  number: { width: 20, fontSize: 11, color: palette.secondary, fontVariant: ['tabular-nums'] },
  trackTitle: { fontSize: 13, fontWeight: '600', color: palette.text },
  trackArtist: { fontSize: 11, color: palette.secondary, marginTop: 3 },
  duration: { fontSize: 11, color: palette.secondary },
  more: { fontSize: 12, color: palette.secondary, marginTop: 10 },
  optionLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1, color: palette.secondary, marginTop: 22, marginBottom: 9 },
  segment: { flexDirection: 'row', backgroundColor: palette.grouped, borderRadius: 10, padding: 3 },
  segmentItem: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  segmentActive: { backgroundColor: '#fff' },
  segmentText: { fontSize: 12, fontWeight: '600', color: palette.secondary },
  segmentTextActive: { color: palette.text },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 15 },
  toggleText: { fontSize: 13, color: palette.text },
  footnote: { fontSize: 11, color: palette.secondary, textAlign: 'center', marginTop: 10 },
  success: { color: palette.green, fontSize: 13, marginTop: 16 },
  error: { color: palette.red, fontSize: 12, marginTop: 14 },
  disclaimer: { fontSize: 11, color: palette.secondary, lineHeight: 17, marginTop: 26 },
});
