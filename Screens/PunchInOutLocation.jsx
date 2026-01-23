import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Image,
  Alert,
  ActivityIndicator,
  ScrollView,  
} from 'react-native';

import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';

import AsyncStorage from '@react-native-async-storage/async-storage';
import AlertWithIcon from '../Component/AlertWithIcon';

/* ===================== CONSTANTS ===================== */

const FACE_API = {
  KEY: 'RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_',
  SECRET: 'LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP',
  DETECT_URL: 'https://api-us.faceplusplus.com/facepp/v3/detect',
  COMPARE_URL: 'https://api-us.faceplusplus.com/facepp/v3/compare',
};



const LOCATION_THRESHOLD = 0.0005;
const FACE_MATCH_SCORE = 80;

/* ===================== COMPONENT ===================== */

export default function PunchInOutLocation() {
  /* ---------- STATE ---------- */
  const [username, setUsername] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState(null);
  const [allowedRadius, setAllowedRadius] = useState(null);
  const [distance, setDistance] = useState(0);
   const [isHovered, setIsHovered] = useState(false);
   const [isOutHovered, setOutIsHovered] = useState(false);
  const [imageUri, setImageUri] = useState(null);
  const [faceDetected, setFaceDetected] = useState(null);
  const [masterFace, setMasterFace] = useState(null);
 const [responseMessage, setResponseMessage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
   const [masterLocation, setMasterLocation] = useState({ latitude: null, longitude: null, allowedRadius: 50 });


  const [alert, setAlert] = useState({
    visible: false,
    title: '',
    message: '',
    type: '',
  });

  /* ---------- INIT ---------- */
  useEffect(() => {
    loadUser();
    // loadMasterFace();    
  }, []);

 useEffect(() => {
    const init = async () => {
      const storedTime = await AsyncStorage.getItem('serverTime');
      if (storedTime) {
        const serverDate = new Date(storedTime);
        setCurrentTime(serverDate);
      }
    };
    init();

    const timer = setInterval(() => {
      setCurrentTime(prev => new Date(prev.getTime() + 1000));
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const formatDate = (date) => {
    if (!date) return '';
    // Example: Jan 23, 2026
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };


  const loadUser = async () => {
    const user = await AsyncStorage.getItem('empname');
    setUsername(user || 'User');
  };  

  const formatTime12Hour = (date) => {
    if (!date) return '';
    return date.toLocaleTimeString('en-US', { hour12: true });
  };

  // const loadMasterFace = async () => {
  //   const stored = await AsyncStorage.getItem('MASTER_FACE');
  //   if (stored) setMasterFace(JSON.parse(stored));
  // };

  

   /* ===================== MAIN FLOW ===================== */

  const handlePunch = async (type) => {
    try {
      setLoading(true);
      setStatus('📍 Fetching location...');      

      const loc = await getAccurateLocation();
      if (!loc) return;
      console.log("Get Accurate Location Is", loc);
      //setLocation(loc);

      const livedistance = getDistanceInMeters(
        masterLocation.latitude,
        masterLocation.longitude,
        loc.latitude,
        loc.longitude
      );

      // 🚫 BLOCK if outside radius
      if (livedistance > allowedRadius) {
        // Alert.alert(
        //   'Outside Office Area',
        //   `You are ${distance.toFixed(2)} meters away. Punch not allowed.`
        // );

        setAlert({
            visible: true,
            title: 'Outside Office Area',
            message: `You are ${distance.toFixed(2)} meters away. Punch not allowed.`,
            type: 'warning',
          });
        return;
      }

       // ✅ Continue punch flow
      setStatus('📷 Capturing image...');
      const uri = await captureImage();
      if (!uri) return;
      setImageUri(uri); 

      // setStatus('👤 Detecting face...');
      // const detectedFace = await detectFace(uri);

      // setStatus('🧠 Verifying face...');
      // const faceResult = await compareOrRegisterFace(detectedFace);

      // console.log('Face Verified:', faceResult.confidence);

      setStatus('💾 Saving attendance...');
      await savePunchIn(type, loc);

      setAlert({
            visible: true,
            title: 'Success',
            message: `Punch ${type === 'IN' ? 'In' : 'Out'} completed successfully!`,
            type: 'success',
          });
      setStatus('✅ Completed');
    } catch (err) {
      Alert.alert('Error', err.message);
      setStatus(err.message);
    } finally {
      setLoading(false);
    }
  };


  /* ===================== LOCATION ===================== */

  const getAccurateLocation = async (retries = 3) => {
  for (let i = 0; i < retries; i++) {
    const loc = await getCurrentLocation();
    if (loc) return loc;
    await new Promise(r => setTimeout(r, 2000));
  }

   setAlert({
            visible: true,
            title: 'Location Error',
            message: 'Unable to get accurate GPS. Please enable GPS and try again.',
            type: 'error',
          });
  return null;
};

// Fetch master location from API
  const fetchMasterLocation = async () => {
    try {
      const loggedUser = await AsyncStorage.getItem('username');

      const postData = {
          token: "IEBL0001",
          apiId: "59",
          inApiParameters: [
            {
              label: "P_EMPLOYEE_ID",
              value: loggedUser
            }
          ]
        };

        const response = await fetch('https://ebazarapi.iffco.in/API', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'ReactNativeApp/1.0',
            'Accept': 'application/json',
          },
          body: JSON.stringify(postData),
        });

        const text = await response.text();
        let data;
        try {
          data = JSON.parse(text);
        } catch {
          throw new Error('Invalid JSON from server');
        }

        console.log('RAW RESPONSE:', text);

        const output = data?.output?.[0];
        if (!output || !output.LATITUDE || !output.LONGITUDE) {
          throw new Error('Master location not found');
        }

        setMasterLocation({
          latitude: parseFloat(output.LATITUDE),
          longitude: parseFloat(output.LONGITUDE),
          allowedRadius: parseFloat(output.DIST_MTRS) || 50,
        });

      } catch (err) {
        console.error('Failed to fetch master location:', err);
        Alert.alert('Error', 'Unable to fetch office location');
      }
    };

const getCurrentLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Location access required');
      return null;
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.BestForNavigation, // 🔥 highest
      timeInterval: 1000,
      distanceInterval: 0,
    });

    // const currentLoc = {
    //     latitude: location.coords.latitude,
    //     longitude: location.coords.longitude,
    //     mocked: location.mocked,
    //   };

      const currentLoc = {
        latitude: 27.486864,
        longitude: 77.65421,
        mocked: location.mocked,
      };

    // 🔒 Fake GPS detection (Android only)
    if (location.mocked) {   
      setAlert({
            visible: true,
            title: 'Fake GPS Detected',
            message: 'Please disable mock location and try again.',
            type: 'warning',
          });
      return null;
    }

      setLocation(currentLoc);



       // Calculate distance if master location is available
      if (masterLocation.latitude && masterLocation.longitude) {
        const dist = getDistanceInMeters(
          masterLocation.latitude,
          masterLocation.longitude,
          currentLoc.latitude,
          currentLoc.longitude
        );
        setDistance(dist);
      }
      setAllowedRadius(masterLocation.allowedRadius);

    const { latitude, longitude, accuracy } = location.coords;

    //console.log('GPS accuracy:', accuracy);

    // ❌ Reject poor GPS
    if (accuracy > 50) {
      // Alert.alert(
      //   'Low GPS Accuracy',
      //   `Location accuracy is ${Math.round(accuracy)}m. Please move outdoors.`
      // );
      setAlert({
            visible: true,
            title: 'Low GPS Accuracy',
            message: `Location accuracy is ${Math.round(accuracy)}m. Please move outdoors.`,
            type: 'warning',
          });
      return null;
    }

    return {
      latitude,
      longitude,
      accuracy,
    };
  };

  useEffect(() => {
    const init = async () => {
      await fetchMasterLocation(); // fetch office location first
      await getAccurateLocation();  // then get user location
    };
    init();
  }, []);



  const getDistanceInMeters = (lat1, lon1, lat2, lon2) => {
    //console.log('Location lat is:', lat1);
    //console.log('Location lon is:', lon1);

  const R = 6371000; // Earth radius in meters
  const toRad = (v) => (v * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) ** 2;

      console.log('Location distance is:', R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));

      setDistance(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

  /* ===================== IMAGE ===================== */

  const captureImage = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) {
      setAlert({
        visible: true,
        title: 'Permission Required',
        message: 'Camera access is required',
        type: 'warning',
      });
      return null;
    }

    const result = await ImagePicker.launchCameraAsync({
      quality: 0.6,
    });

    if (result.canceled) return null;
    return result.assets[0].uri;
  };

  const convertToBase64 = async (uri) => {
    return await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
  };

  /* ===================== FACE ===================== */

  const detectFace = async (uri) => {
    const base64 = await convertToBase64(uri);

    const formData = new FormData();
    formData.append('api_key', FACE_API.KEY);
    formData.append('api_secret', FACE_API.SECRET);
    formData.append('image_base64', base64);

    const res = await fetch(FACE_API.DETECT_URL, {
      method: 'POST',
      body: formData,
    });

    const result = await res.json();
    console.log('Detected face API result:', result);
    if (result.face_num === 0) {
        setResponseMessage('No faces detected.');
      } else {
        const faceData = result.faces.map(face => ({
          face_token: face.face_token,
          face_rectangle: face.face_rectangle,
          attributes: face.attributes,
          landmarks: face.landmark,
        }));

         const face = result.faces[0];
           //setFaceDetected(face);

        setFaceDetected(faceData);
        setResponseMessage('Face detected successfully');

        return face;
      }
  };


  const compareOrRegisterFace = async (detectedFace) => {
    try {
      /* ================= FETCH MASTER FACE FROM API ================= */

      const masterFaceResponse = await fetch(
        'https://ebazarapi.iffco.in/getMasterFace',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: 'IEBL0001',
            apiId: 'GET_MASTER_FACE',
          }),
        }
      );

      const masterFaceResult = await masterFaceResponse.json();

      if (!masterFaceResult?.face_token) {
        throw new Error('Master face not registered');
      }

      const masterFaceToken = masterFaceResult.face_token;

      /* ================= COMPARE FACE ================= */

      const formData = new FormData();
        formData.append('api_key', FACE_API.KEY);
        formData.append('api_secret', FACE_API.SECRET);
        formData.append('face_token1', masterFaceToken);
        formData.append('face_token2', detectedFace.face_token);

        const res = await fetch(FACE_API.COMPARE_URL, {
          method: 'POST',
          body: formData,
        });

        const result = await res.json();

        if (!result?.confidence) {
          throw new Error('Face compare failed');
        }

        /* ================= VALIDATION ================= */

        if (result.confidence < FACE_MATCH_SCORE) {
          throw new Error(
            `Face mismatch (score: ${result.confidence})`
          );
        }

        return {
          matched: true,
          confidence: result.confidence,
        };

      } catch (error) {
        console.error('Face verification error:', error);
        throw error;
      }
    };


  /* ===================== ATTENDANCE ===================== */

  const savePunchIn = async (punchType, currentLoc) => {
    try {
      // ✅ Calculate distance from office/master location
      const distance = getDistanceInMeters(masterLocation.latitude, masterLocation.longitude, currentLoc.latitude, currentLoc.longitude);

      if (distance > allowedRadius) {
        throw new Error(`You are ${distance.toFixed(2)}m away from office. Punch not allowed.`);
      }

      console.log("Within allowed radius:", distance);

      const user = await AsyncStorage.getItem('username');
      const office = await AsyncStorage.getItem('officeCode');

      const safeDistance = Number(distance || 0).toFixed(2);

      const payload = {
        token: "IEBL0001",
        apiId: "61",
        inApiParameters: [
          { label: 'P_EMPLOYEE_ID', value: String(user) },
          { label: 'P_STORE_ID', value: String(office) },
          { label: 'P_PUNCH_TYPE', value: String(punchType) },
          { label: 'P_LATITUDE', value: currentLoc.latitude.toString() },
          { label: 'P_LONGITUDE', value: currentLoc.longitude.toString() },
          { label: 'P_DISTANCE_MTR', value: safeDistance.toString() },
        ]
      };

      console.log('payload is:', payload);

      const res = await fetch("https://ebazarapi.iffco.in/API", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "ReactNativeApp/1.0",
          "Accept": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const text = await res.text();

      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error("Invalid JSON from server");
      }

      console.log("data posted:", data);

      if (!res.ok) {
        throw new Error("Server error while saving attendance location");
      }

      const outVal = data?.output?.OUT_PARAM_1?.toString().trim();
      console.log("outVal posted:", outVal);

      if (!outVal) {
        throw new Error("Invalid response from server");
      }

      if (/ORA-\d+/i.test(outVal) || outVal.toUpperCase().includes("ERROR")) {
        throw new Error(outVal);
      }

      // ✅ Return success with distance
      return {
        matched: true,
        distance
      };
    } catch (err) {
      console.error('savePunchIn error:', err);
      throw err;
    }
  };


  /* ===================== UI ===================== */

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.user}>{username}</Text>             
        {/* <Text style={styles.time}>{currentTime.toLocaleTimeString()}</Text>         */}
        <Text style={styles.time}>{formatTime12Hour(currentTime)}</Text>   
         <Text style={{ fontSize: 14, fontWeight: '600', color: '#919397ff' }}>
        {formatDate(currentTime)}
      </Text>    
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>📍 current Location</Text>
        <Text>Latitude: {location?.latitude || '--'}</Text>
        <Text>Longitude: {location?.longitude || '--'}</Text>
        <Text>Distance: {distance || '--'}</Text>
        <Text>Allowed radius: {masterLocation.allowedRadius} m</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>🖼 Face Image</Text>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.image} />
        ) : (
          <Text>No image captured</Text>
        )}
      </View> 
      

      {loading && <ActivityIndicator size="large" />}
      {status && <Text style={styles.status}>{status}</Text>}
      {responseMessage && <Text style={styles.status}>{responseMessage}</Text>}

      {/* <View style={styles.buttonRow}>
        <Pressable style={styles.inBtn} onPress={() => handlePunch('I')}>
          <Text style={styles.btnText}>PUNCH IN</Text>
        </Pressable>

        <Pressable style={styles.outBtn} onPress={() => handlePunch('O')}>
          <Text style={styles.btnText}>PUNCH OUT</Text>
        </Pressable>
      </View> */}

        <View style={styles.modalActions}>                 
            <Pressable
            style={[styles.button, isOutHovered && styles.buttonHovered]}                
            onPressIn={() => setOutIsHovered(true)}  // Detect when the button is pressed
            onPressOut={() => setOutIsHovered(false)} // Detect when the button press is released
            onPress={() => handlePunch('IN')} >                 
            {/* <Ionicons name="location-outline" size={24} color="#fff" /> */}
              <Text style={styles.buttonText}>PUNCH IN</Text>           
            </Pressable>

            <Pressable 
            //style={styles.button} 
            style={[styles.callButton, isHovered && styles.callbuttonHovered]}
            onPressIn={() => setIsHovered(true)}  // Detect when the button is pressed
            onPressOut={() => setIsHovered(false)} // Detect when the button press is released
            onPress={() => handlePunch('OUT')} >
            <Text style={styles.buttonText}>PUNCH OUT</Text>
            </Pressable>                  
        </View>

      <AlertWithIcon
        visible={alert.visible}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert({ ...alert, visible: false })}
      />
    </ScrollView>
  );
}

/* ===================== STYLES ===================== */

const styles = StyleSheet.create({
  container: { padding: 12, backgroundColor: '#f5f5f5', marginBottom: 40 },
  header: { marginBottom: 10, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center' },
  user: { fontSize: 16, fontWeight: '400', marginBottom: 20, color: '#0466f8ff' },
  time: { fontSize: 30, color: '#666', fontWeight: '600' },
  card: {
    backgroundColor: '#fff',
    padding: 12,
    marginBottom: 10,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: { fontWeight: '600', marginBottom: 5 },
  image: { width: 160, height: 200, borderRadius: 6 },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  inBtn: {
    backgroundColor: '#068b7aff',
    width: '48%',
    padding: 14,
    borderRadius: 30,
    alignItems: 'center',
     elevation: 5
  },
  outBtn: {
    backgroundColor: '#faae3c',
    width: '48%',
    padding: 14,
    borderRadius: 30,
    alignItems: 'center',
     elevation: 5
  },
  btnText: { color: '#fff', fontWeight: '600' },
  status: { marginTop: 10, textAlign: 'center' },
  modalActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
          marginTop: 10,
          //marginBottom: 60,
      },
      callButton: {
        backgroundColor: '#068b7aff', 
        //paddingVertical: 10,
        //paddingHorizontal: 20,
       width: '48%',
    padding: 14,
    borderRadius: 30,
    alignItems: 'center',
        borderWidth: 1,
        borderColor: '#f5f5f5',
        width: '48%',
        alignItems: 'center',
        //justifyContent: 'space-around',
        // Shadow for iOS
        shadowColor: '#000', // Color of the shadow
        shadowOffset: { width: 0, height: 4 }, // Shadow offset (x, y)
        shadowOpacity: 0.1, // Transparency of the shadow
        shadowRadius: 5, // Blur effect of the shadow
        // Shadow for android
        elevation: 5
      },
      callbuttonHovered: {
        backgroundColor: '#05cab0ff', 
      },
      button: {
        backgroundColor: '#faae3c',
        paddingVertical: 10,
        paddingHorizontal: 20,
        width: '48%',
        borderRadius: 30,
        borderWidth: 1,
        borderColor: '#f5f5f5',
        alignItems: 'center',
        justifyContent: 'space-around',
        // Shadow for iOS
        shadowColor: '#000', // Color of the shadow
        shadowOffset: { width: 0, height: 4 }, // Shadow offset (x, y)
        shadowOpacity: 0.1, // Transparency of the shadow
        shadowRadius: 5, // Blur effect of the shadow
        // Shadow for android
        elevation: 5
      },
      buttonHovered: {
        backgroundColor: '#fabb5cff',
      },
      buttonText: {
        color: '#fff',
        fontSize: 16,
        fontFamily: 'sans-serif',
        fontWeight: '600',
        letterSpacing: 0.3, 
      },
});
