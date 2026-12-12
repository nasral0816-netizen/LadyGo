import React, { useState } from 'react';
import { SafeAreaView, ScrollView, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { YandexMapView, Marker, Polyline } from 'expo-yandex-mapkit';

const green = '#16834B';

// Изолированный демонстрационный экран: все записи и координаты вымышлены.
// Здесь нет GPS, Supabase-запросов, заказов или управления водителями.
const sampleHistory = [
  { id: 'LG-DEMO-1042', date: '21 ноября · 14:20', route: 'Курортный бульвар → Вокзальная', status: 'Завершена', amount: '450 руб.' },
  { id: 'LG-DEMO-1038', date: '20 ноября · 11:05', route: 'Проспект Победы → Колоннада', status: 'Завершена', amount: '320 руб.' },
  { id: 'LG-DEMO-1021', date: '18 ноября · 18:40', route: 'Улица Ленина → Старое озеро', status: 'Отменена', amount: '—' },
];
const sampleApplications = [
  { name: 'Анна К.', car: 'Kia Rio · белый', status: 'На проверке' },
  { name: 'Мария С.', car: 'Hyundai Solaris · серый', status: 'Нужны документы' },
];

export default function LadyGoPreview({ onBack }) {
  const [demoOrders, setDemoOrders] = useState([]);
  const [demoCounter, setDemoCounter] = useState(1);
  const addDemoOrder = () => {
    const id = 'LG-TEST-' + String(demoCounter).padStart(4, '0');
    setDemoOrders(current => [{ id, date: 'Только что', route: 'Тестовый адрес подачи → Тестовое назначение', status: 'Новый тестовый заказ', amount: 'Тест' }, ...current]);
    setDemoCounter(value => value + 1);
  };
  const cancelDemoOrder = id => setDemoOrders(current => current.map(order =>
    order.id === id ? { ...order, status: 'Отменена в демо', amount: '—' } : order
  ));
  const points = [
    { type: 'Feature', geometry: { type: 'Point', coordinates: [42.7148, 43.9052] }, properties: { color: '#16834B' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [42.7212, 43.9111] }, properties: { color: green } },
  ];
  const route = {
    type: 'Feature',
    geometry: { type: 'LineString', coordinates: [[42.7148,43.9052],[42.7160,43.9064],[42.7178,43.9070],[42.7191,43.9090],[42.7212,43.9111]] },
    properties: {},
  };
  return <SafeAreaView style={s.screen}>
    <View style={s.header}>
      <TouchableOpacity onPress={onBack} style={s.back}><Text style={s.backText}>‹</Text></TouchableOpacity>
      <View style={{ flex: 1 }}><Text style={s.brand}>LadyGo</Text><Text style={s.sub}>Предпросмотр обновлённого интерфейса</Text></View>
      <View style={s.demoPill}><Text style={s.demoText}>ДЕМО</Text></View>
    </View>
    <ScrollView contentContainerStyle={s.content}>
      <View style={s.notice}><Text style={s.noticeTitle}>Демонстрационные данные</Text><Text style={s.noticeText}>Карта, маршруты, история и анкеты ниже — примеры интерфейса. Они не связаны с реальными поездками или людьми.</Text></View>
      <Text style={s.section}>Карта LadyGo</Text>
      <View style={s.map}>
        <YandexMapView
          style={{ flex: 1 }}
          mapType="map"
          cameraPosition={{ latitude: 43.908, longitude: 42.718, zoom: 14.8, tilt: 35 }}
          showUserPosition={false}
        >
          <Polyline
            points={[
              { latitude: 43.9052, longitude: 42.7148 },
              { latitude: 43.9064, longitude: 42.7160 },
              { latitude: 43.9070, longitude: 42.7178 },
              { latitude: 43.9090, longitude: 42.7191 },
              { latitude: 43.9111, longitude: 42.7212 }
            ]}
            strokeColor={green}
            strokeWidth={5}
            outlineColor="#FFFFFF"
            outlineWidth={3}
          />
          <Marker point={{ latitude: 43.9052, longitude: 42.7148 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: green, borderColor: '#FFFFFF', borderWidth: 3 }} />
          </Marker>
          <Marker point={{ latitude: 43.9111, longitude: 42.7212 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#26382D', borderColor: '#FFFFFF', borderWidth: 3 }} />
          </Marker>
        </YandexMapView>breView>
        <View style={s.mapTag}><Text style={s.mapTagText}>Маршрут-пример · Кисловодск</Text></View>
      </View>
      <View style={s.stats}>
        <View style={s.stat}><Text style={s.statValue}>24</Text><Text style={s.statLabel}>Пример поездок</Text></View>
        <View style={s.stat}><Text style={s.statValue}>4,9</Text><Text style={s.statLabel}>Средняя оценка</Text></View>
        <View style={s.stat}><Text style={s.statValue}>2</Text><Text style={s.statLabel}>Анкеты в демо</Text></View>
      </View>
      <Text style={s.section}>Проверка кнопок · демо</Text>
      <View style={s.card}>
        <Text style={s.routeText}>Создай тестовый заказ</Text>
        <Text style={s.mutedSmall}>Никакие данные не отправляются на сервер, водителям или пассажирам.</Text>
        <TouchableOpacity accessibilityRole="button" onPress={addDemoOrder} style={s.demoButton}>
          <Text style={s.demoButtonText}>＋ Создать тестовый заказ</Text>
        </TouchableOpacity>
      </View>
      {demoOrders.map(order => <View key={order.id} style={s.card}>
        <View style={s.cardTop}><Text style={s.cardId}>{order.id}</Text><Text style={s.status}>{order.status}</Text></View>
        <Text style={s.routeText}>{order.route}</Text>
        <View style={s.cardBottom}><Text style={s.muted}>{order.date}</Text><Text style={s.amount}>{order.amount}</Text></View>
        {order.status === 'Новый тестовый заказ' && <TouchableOpacity accessibilityRole="button" onPress={() => cancelDemoOrder(order.id)} style={s.cancelButton}>
          <Text style={s.cancelButtonText}>Отменить тестовый заказ</Text>
        </TouchableOpacity>}
      </View>)}
      <Text style={s.section}>История поездок · пример</Text>
      {sampleHistory.map(item => <View key={item.id} style={s.card}>
        <View style={s.cardTop}><Text style={s.cardId}>{item.id}</Text><Text style={[s.status, item.status === 'Завершена' ? s.done : s.cancelled]}>{item.status}</Text></View>
        <Text style={s.routeText}>{item.route}</Text>
        <View style={s.cardBottom}><Text style={s.muted}>{item.date}</Text><Text style={s.amount}>{item.amount}</Text></View>
      </View>)}
      <Text style={s.section}>Заявки водителей · пример</Text>
      {sampleApplications.map((item, i) => <View key={i} style={s.card}>
        <View style={s.appRow}><View style={s.avatar}><Text style={s.avatarText}>{item.name[0]}</Text></View><View style={{ flex: 1 }}><Text style={s.name}>{item.name}</Text><Text style={s.muted}>{item.car}</Text></View></View>
        <Text style={s.review}>{item.status}</Text>
        <Text style={s.mutedSmall}>Демонстрационная карточка. Кнопки одобрения не выполняют действий.</Text>
      </View>)}
      <Text style={s.footer}>LadyGo · Поездки с заботой</Text>
    </ScrollView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  screen:{flex:1,backgroundColor:'#FFF'}, header:{height:66,paddingHorizontal:16,flexDirection:'row',alignItems:'center',gap:12,borderBottomWidth:1,borderColor:'#E1E9E3'},
  back:{width:38,height:38,borderRadius:13,backgroundColor:'#EEF6F0',alignItems:'center',justifyContent:'center'},backText:{fontSize:30,color:green,marginTop:-4},
  brand:{fontSize:22,fontWeight:'900',color:green},sub:{fontSize:10,color:'#68756D',marginTop:1},demoPill:{backgroundColor:'#EEF6F0',paddingHorizontal:10,paddingVertical:6,borderRadius:9},demoText:{fontSize:10,fontWeight:'900',color:green},
  content:{padding:16,paddingBottom:32},notice:{backgroundColor:'#F5F8F6',borderColor:'#DCEBE0',borderWidth:1,borderRadius:15,padding:13,marginBottom:18},noticeTitle:{fontWeight:'900',color:'#16834B',fontSize:13},noticeText:{color:'#68756D',fontSize:12,lineHeight:18,marginTop:4},
  section:{fontSize:18,fontWeight:'900',color:'#19171B',marginBottom:10,marginTop:8},map:{height:245,borderRadius:20,overflow:'hidden',backgroundColor:'#EDF4EF',marginBottom:14},mapTag:{position:'absolute',left:10,bottom:10,backgroundColor:'#FFFFFFE8',paddingHorizontal:11,paddingVertical:8,borderRadius:11},mapTagText:{fontSize:11,fontWeight:'800',color:'#17231C'},
  stats:{flexDirection:'row',gap:8,marginBottom:18},stat:{flex:1,backgroundColor:'#F5F8F6',borderRadius:14,padding:12},statValue:{fontSize:21,fontWeight:'900',color:green},statLabel:{fontSize:10,color:'#68756D',marginTop:2},
  card:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#F0E9ED',borderRadius:16,padding:14,marginBottom:9},cardTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},cardId:{fontSize:10,fontWeight:'800',color:'#68756D'},status:{fontSize:10,fontWeight:'800',paddingHorizontal:8,paddingVertical:5,borderRadius:8},done:{backgroundColor:'#EAF7F0',color:'#16834B'},cancelled:{backgroundColor:'#F4F0F2',color:'#68756D'},
  routeText:{fontSize:14,fontWeight:'800',color:'#19171B',marginTop:9},cardBottom:{flexDirection:'row',justifyContent:'space-between',marginTop:10},muted:{fontSize:11,color:'#68756D'},amount:{fontSize:13,fontWeight:'900',color:'#19171B'},
  appRow:{flexDirection:'row',alignItems:'center',gap:10},avatar:{width:38,height:38,borderRadius:19,backgroundColor:'#EEF6F0',alignItems:'center',justifyContent:'center'},avatarText:{fontWeight:'900',fontSize:15,color:green},name:{fontWeight:'900',fontSize:14,color:'#19171B'},review:{alignSelf:'flex-start',marginTop:11,backgroundColor:'#FFF6E8',color:'#98621D',paddingHorizontal:9,paddingVertical:6,borderRadius:8,fontSize:11,fontWeight:'800'},mutedSmall:{fontSize:10,color:'#A69DA3',marginTop:8},
  demoButton:{marginTop:12,backgroundColor:green,borderRadius:12,paddingVertical:13,alignItems:'center'},demoButtonText:{color:'#FFFFFF',fontSize:13,fontWeight:'900'},
  cancelButton:{marginTop:12,borderWidth:1,borderColor:'#F1C9D8',borderRadius:10,paddingVertical:10,alignItems:'center'},cancelButtonText:{color:'#16834B',fontSize:12,fontWeight:'800'},
  footer:{textAlign:'center',color:'#A69DA3',fontSize:10,marginTop:18},
});
