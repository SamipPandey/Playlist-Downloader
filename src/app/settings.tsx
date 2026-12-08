import { useEffect, useState } from 'react';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { palette } from '@/constants/palette';
import { API_URL, api } from '@/lib/api';

export default function SettingsScreen() {
  const [status,setStatus]=useState('Checking laptop connection…');
  useEffect(()=>{api.health().then(()=>setStatus('Connected')).catch(()=>setStatus('Not connected'));},[]);
  return <SafeAreaView style={s.safe}><View style={s.content}><Text style={s.eyebrow}>PREFERENCES</Text><Text style={s.heading}>Settings.</Text><View style={s.group}><Text style={s.label}>DOWNLOADER</Text><View style={s.row}><Text style={s.name}>Laptop connection</Text><Text style={[s.value,status==='Connected'?{color:palette.green}:{color:palette.red}]}>{status}</Text></View><View style={s.row}><Text style={s.name}>Server address</Text><Text style={s.value}>{API_URL}</Text></View></View><Text style={s.note}>Keep the laptop service running and connect both devices to the same trusted Wi-Fi network. Downloads are saved to the laptop’s Downloads/Song folder.</Text></View></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:palette.background},content:{padding:22,paddingTop:18},eyebrow:{fontSize:11,fontWeight:'700',letterSpacing:1.5,color:palette.red},heading:{fontSize:34,fontWeight:'800',letterSpacing:-1.1,color:palette.text,marginTop:14},group:{marginTop:30,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:palette.separator},label:{fontSize:10,fontWeight:'700',letterSpacing:1,color:palette.secondary,marginTop:18,marginBottom:5},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:14,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:palette.separator},name:{fontSize:13,color:palette.text},value:{fontSize:11,color:palette.secondary,maxWidth:'58%',textAlign:'right'},note:{fontSize:12,lineHeight:19,color:palette.secondary,marginTop:22}});
