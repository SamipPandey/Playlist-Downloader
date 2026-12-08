import { useEffect, useState } from 'react';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { palette } from '@/constants/palette';
import { API_URL, api } from '@/lib/api';

export default function SettingsScreen() {
  const [status, setStatus] = useState(
    API_URL ? 'Checking cloud service…' : 'Not configured'
  );

  useEffect(() => {
    if (!API_URL) return;
    api.health()
      .then(() => setStatus('Connected'))
      .catch(() => setStatus('Unavailable'));
  }, []);

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.content}>
        <Text style={s.eyebrow}>PREFERENCES</Text>
        <Text style={s.heading}>Settings.</Text>

        <View style={s.group}>
          <Text style={s.label}>MUSIC SERVICE</Text>
          <View style={s.row}>
            <Text style={s.name}>Cloud service</Text>
            <Text style={[s.value, status === 'Connected' ? { color: palette.green } : { color: palette.secondary }]}>
              {status}
            </Text>
          </View>
        </View>

        <View style={s.group}>
          <Text style={s.label}>DEVELOPER</Text>
          <View style={s.profile}>
            <View style={s.avatar}>
              <Text style={s.initials}>SP</Text>
            </View>
            <View style={s.profileInfo}>
              <Text style={s.developerName}>Samip Pandey</Text>
              <Text style={s.role}>App Developer</Text>
            </View>
          </View>
          <Text style={s.note}>
            Designed and developed with care.
          </Text>
        </View>

        <Text style={s.footer}>MADE BY SAMIP PANDEY</Text>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  content: { padding: 22, paddingTop: 18 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, color: palette.red },
  heading: { fontSize: 34, fontWeight: '800', letterSpacing: -1.1, color: palette.text, marginTop: 14 },
  group: { marginTop: 30, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.separator },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 1, color: palette.secondary, marginTop: 18, marginBottom: 5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.separator },
  name: { fontSize: 13, color: palette.text },
  value: { fontSize: 11, color: palette.secondary, maxWidth: '58%', textAlign: 'right' },
  profile: { flexDirection: 'row', alignItems: 'center', paddingVertical: 18 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: palette.red, alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  profileInfo: { marginLeft: 15 },
  developerName: { color: palette.text, fontSize: 17, fontWeight: '700' },
  role: { color: palette.secondary, fontSize: 12, marginTop: 4 },
  note: { fontSize: 12, lineHeight: 19, color: palette.secondary, marginTop: 8 },
  footer: { color: palette.secondary, fontSize: 9, fontWeight: '700', letterSpacing: 2, marginTop: 42, textAlign: 'center' },
});
