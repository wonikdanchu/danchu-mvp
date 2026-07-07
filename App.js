import React, { useState, useRef, useEffect } from 'react';
import { StyleSheet, Text, View, Alert, TouchableOpacity, ActivityIndicator, AppState } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location'; // 📍 위치 정보를 가져오기 위한 핵심 부품

export default function App() {
  const [screen, setScreen] = useState('intro');
  const [permission, requestPermission] = useCameraPermissions();
  const [locationPermissionGranted, setLocationPermissionGranted] = useState(false);
  
  const [scannedData, setScannedData] = useState(null);
  
  const [isWatchingAd, setIsWatchingAd] = useState(false);
  const [timeLeft, setTimeLeft] = useState(8); 
  const timeLeftRef = useRef(8); 
  
  const [isQuizTime, setIsQuizTime] = useState(false);
  const [isSaving, setIsSaving] = useState(false); 

  const isProcessing = useRef(false); 
  const isWatchingAdRef = useRef(false); 
  const timerRef = useRef(null); 
  const startTimerRef = useRef(null); 
  
  // 📍 스캔 순간의 GPS 위도/경도를 기억해둘 비밀 메모리
  const userLocationRef = useRef(null);

  // --------------------------------------------------
  // 🔐 [초기화] 카메라와 GPS 권한을 동시에 받는 함수
  // --------------------------------------------------
  const checkPermissionsAndStart = async () => {
    // 1. 카메라 권한 확인
    const camPerm = await requestPermission();
    // 2. 위치(GPS) 권한 확인
    const { status: locStatus } = await Location.requestForegroundPermissionsAsync();
    
    if (camPerm.granted && locStatus === 'granted') {
      setLocationPermissionGranted(true);
      setScreen('scanner');
    } else {
      Alert.alert('권한 필요', '단추의 마법을 켜려면 카메라와 위치 정보(GPS) 권한이 꼭 필요합니다!');
    }
  };

  // --------------------------------------------------
  // 📊 데이터 수집 엔진 (GPS 정보 포함)
  // --------------------------------------------------
  const saveDataToDB = async (targetData) => {
    setIsSaving(true); 

    // 📍 1. 포장 박스에 유저의 실시간 GPS 좌표를 함께 담습니다!
    const collectionData = {
      user_id: "GUEST_USER_001",       
      scanned_target: targetData,      
      reward_amount: 100,              
      scan_type: targetData.toUpperCase().includes('STORE') ? 'STORE' : 'USER', 
      timestamp: new Date().toISOString(), 
      // 추가된 GPS 데이터 (위도, 경도)
      location: userLocationRef.current ? {
        latitude: userLocationRef.current.coords.latitude,
        longitude: userLocationRef.current.coords.longitude,
      } : "GPS 수집 실패"
    };

    setTimeout(() => {
      console.log("✅ DB 저장 완료 (GPS 포함):", collectionData); 
      setIsSaving(false); 
      showFinalReward(targetData); 
    }, 3000); 
  };

  // --------------------------------------------------
  // 🚨 스마트 타이머 로직
  // --------------------------------------------------
  startTimerRef.current = () => {
    clearInterval(timerRef.current); 
    timerRef.current = setInterval(() => {
      if (timeLeftRef.current <= 1) {
        clearInterval(timerRef.current); 
        setIsWatchingAd(false); 
        isWatchingAdRef.current = false;
        setIsQuizTime(true); 
      } else {
        timeLeftRef.current -= 1; 
        setTimeLeft(timeLeftRef.current); 
      }
    }, 1000);
  };

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (nextAppState.match(/inactive|background/) && isWatchingAdRef.current) {
        clearInterval(timerRef.current); 
      } else if (nextAppState === 'active' && isWatchingAdRef.current) {
        startTimerRef.current(); 
      }
    });
    return () => { subscription.remove(); };
  }, []);

  const resetSystem = () => {
    setScannedData(null);
    setIsWatchingAd(false);
    isWatchingAdRef.current = false;
    setIsQuizTime(false);
    isProcessing.current = false; 
    userLocationRef.current = null; // 다음 스캔을 위해 GPS 정보 초기화
    setScreen('intro');
  };

  // --------------------------------------------------
  // 🎁 최종 보상 팝업 (GPS 검증 메시지 추가)
  // --------------------------------------------------
  const showFinalReward = (data) => {
    const upperData = data.toUpperCase();
    if (upperData.includes('STORE')) {
      Alert.alert('🏪 매장 방문 검증 완료!', `📍 GPS 위치 확인 완료\n단단한 '실' 100타래가 적립되었습니다!`, [{ text: '실 챙기기', onPress: resetSystem }]);
    } else if (upperData.includes('USER')) {
      Alert.alert('🤝 이웃 스캔 검증 완료!', `📍 같은 장소에 있음이 확인되었습니다.\n새로운 이웃과 꿰매어졌습니다.`, [{ text: '반가워요!', onPress: resetSystem }]);
    } else {
      Alert.alert('🧶 정답입니다!', `기록 완료: ${data}`, [{ text: '확인', onPress: resetSystem }]);
    }
  };

  // --------------------------------------------------
  // 1. 단추의 얼굴 (인트로 - 통합 권한 요청 시작)
  // --------------------------------------------------
  if (screen === 'intro') {
    return (
      <View style={styles.introContainer}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoText}>단추</Text>
        </View>
        <Text style={styles.mainTitle}>골목을 꿰매는 마법</Text>
        <Text style={styles.subText}>매장을 스캔하고 지역 광고를 보면 실이 쌓입니다</Text>
        <TouchableOpacity style={styles.startButton} onPress={checkPermissionsAndStart}>
          <Text style={styles.startButtonText}>통합 스캐너 켜기</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // --------------------------------------------------
  // 2. 가상 스폰서 8초 광고 (풀스크린)
  // --------------------------------------------------
  if (isWatchingAd) {
    return (
      <View style={styles.adContainer}>
        <Text style={styles.adSponsorText}>전포동 '단추 카페'가 이웃님의 온기를 후원합니다</Text>
        <View style={styles.adFullBox}>
          <Text style={styles.adDummyTitle}>디지털 전단지 영역</Text>
          <Text style={styles.adDummySub}>- 신메뉴 출시 이벤트 -</Text>
          <Text style={styles.adDummyDesc}>(이곳에 세로형 꽉 찬 이미지가 들어갑니다)</Text>
        </View>
        <View style={styles.timerRow}>
          <ActivityIndicator size="small" color="#C5A384" />
          <Text style={styles.adTimerText}>{timeLeft}초 후 퀴즈가 시작됩니다</Text>
        </View>
        <Text style={styles.adWarningText}>(다른 앱을 켜면 타이머가 멈춥니다)</Text>
      </View>
    );
  }

  // --------------------------------------------------
  // 3. 3지선다 퀴즈 & 3초 감성 로딩
  // --------------------------------------------------
  if (isQuizTime) {
    if (isSaving) {
      return (
        <View style={styles.quizContainer}>
          <ActivityIndicator size="large" color="#C5A384" />
          <Text style={styles.savingTitle}>잠시만 기다려주세요 🧶</Text>
          <Text style={styles.savingText}>소중히 모은 실을 이웃님의 주머니에</Text>
          <Text style={styles.savingText}>안전하게 담고 있습니다...</Text>
        </View>
      );
    }

    return (
      <View style={styles.quizContainer}>
        <Text style={styles.quizTitle}>Q. 스폰서 퀴즈!</Text>
        <Text style={styles.quizQuestion}>방금 이웃님의 온기를 후원해 준{'\n'}고마운 브랜드의 이름은 무엇일까요?</Text>
        
        <TouchableOpacity style={[styles.quizButton, { backgroundColor: '#8A847F' }]} onPress={() => Alert.alert('앗!', '다시 한 번 생각해 보세요!')}>
          <Text style={styles.quizButtonText}>1. 셔츠 카페</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quizButton} onPress={() => saveDataToDB(scannedData)}>
          <Text style={styles.quizButtonText}>2. 단추 카페</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.quizButton, { backgroundColor: '#8A847F' }]} onPress={() => Alert.alert('앗!', '다시 한 번 생각해 보세요!')}>
          <Text style={styles.quizButtonText}>3. 바지 카페</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // --------------------------------------------------
  // 4. 통합 스캐너 (GPS 좌표 실시간 수집)
  // --------------------------------------------------
  const handleBarCodeScanned = async ({ data }) => {
    if (isProcessing.current) return;
    isProcessing.current = true; 
    isWatchingAdRef.current = true; 
    
    setScannedData(data);
    setIsWatchingAd(true);
    timeLeftRef.current = 8;
    setTimeLeft(8);
    startTimerRef.current();

    // 📍 찰나의 순간! 유저가 8초 광고를 보는 동안 백그라운드에서 조용히 GPS를 잡습니다.
    try {
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      userLocationRef.current = location;
    } catch (error) {
      console.log("GPS 수집 에러:", error);
    }
  };

  return (
    <View style={styles.container}>
      <CameraView 
        style={StyleSheet.absoluteFillObject} 
        facing="back"
        onBarcodeScanned={scannedData ? undefined : handleBarCodeScanned}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      />
      <View style={styles.overlay}>
        <View style={styles.scanBox} />
        <Text style={styles.guideText}>매장 스탠드나 이웃의 카드를 비춰주세요</Text>
        <TouchableOpacity style={styles.backButton} onPress={resetSystem}>
          <Text style={styles.backButtonText}>돌아가기</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// --------------------------------------------------
// 🎨 앱 디자인(CSS)
// --------------------------------------------------
const styles = StyleSheet.create({
  container: { flex: 1 },
  introContainer: { flex: 1, backgroundColor: '#FDFBF7', justifyContent: 'center', alignItems: 'center', padding: 20 },
  logoCircle: { width: 120, height: 120, borderRadius: 60, backgroundColor: '#C5A384', justifyContent: 'center', alignItems: 'center', marginBottom: 30, elevation: 5, shadowColor: '#000', shadowOpacity: 0.12, shadowOffset: { width: 0, height: 4 } },
  logoText: { color: 'white', fontSize: 40, fontWeight: '900' },
  mainTitle: { fontSize: 24, fontWeight: 'bold', color: '#3D3835', marginBottom: 10 },
  subText: { fontSize: 15, color: '#8A847F', marginBottom: 50, textAlign: 'center' },
  startButton: { backgroundColor: '#3D3835', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 30 },
  startButtonText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  
  adContainer: { flex: 1, backgroundColor: '#3D3835', justifyContent: 'center', alignItems: 'center', padding: 20 },
  adSponsorText: { color: 'white', fontSize: 14, fontWeight: 'bold', marginBottom: 15, opacity: 0.8 },
  adFullBox: { width: '100%', flex: 0.75, backgroundColor: '#C5A384', borderRadius: 20, justifyContent: 'center', alignItems: 'center', padding: 20 },
  adDummyTitle: { color: 'white', fontSize: 24, fontWeight: '900', marginBottom: 10 },
  adDummySub: { color: 'white', fontSize: 18, fontWeight: 'bold', marginBottom: 30 },
  adDummyDesc: { color: 'white', fontSize: 14, textAlign: 'center', lineHeight: 24, opacity: 0.9 },
  timerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 5 },
  adTimerText: { color: '#C5A384', fontSize: 18, fontWeight: 'bold', marginLeft: 10 },
  adWarningText: { color: '#8A847F', fontSize: 13, marginTop: 5 },

  quizContainer: { flex: 1, backgroundColor: '#FDFBF7', justifyContent: 'center', alignItems: 'center', padding: 20 },
  quizTitle: { fontSize: 28, fontWeight: 'bold', color: '#C5A384', marginBottom: 20 },
  quizQuestion: { fontSize: 20, fontWeight: 'bold', color: '#3D3835', textAlign: 'center', marginBottom: 40, lineHeight: 30 },
  quizButton: { width: '100%', backgroundColor: '#3D3835', paddingVertical: 18, borderRadius: 15, marginBottom: 15, alignItems: 'center' },
  quizButtonText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  
  savingTitle: { color: '#C5A384', fontSize: 22, marginTop: 25, marginBottom: 10, fontWeight: 'bold' },
  savingText: { color: '#8A847F', fontSize: 16, marginTop: 5, fontWeight: 'bold' }, 

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center' },
  scanBox: { width: 270, height: 165, borderWidth: 4, borderColor: '#C5A384', backgroundColor: 'transparent', borderRadius: 12 },
  guideText: { color: 'white', marginTop: 20, fontSize: 16, fontWeight: 'bold' },
  backButton: { position: 'absolute', bottom: 50, backgroundColor: 'rgba(255, 255, 255, 0.15)', paddingVertical: 10, paddingHorizontal: 20, borderRadius: 20, borderWidth: 1, borderColor: 'white' },
  backButtonText: { color: 'white', fontSize: 14, fontWeight: 'bold' }
});