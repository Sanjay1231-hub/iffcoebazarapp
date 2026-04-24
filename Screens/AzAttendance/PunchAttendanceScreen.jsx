import React, { useState, useEffect, useCallback  } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Image, ActivityIndicator, Alert} from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { API_URL,AZURE_ENDPOINT, AZURE_KEY_1, PERSON_GROUP_ID } from "@env";
import * as Location from 'expo-location';
import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AlertWithIcon from '../../Component/AlertWithIcon';
import { useNavigation  } from '@react-navigation/native';
import SwipePunchButton from "../../Component/SwipePunchButton";

const FACE_API = {  
  AZURE_ENDPOINT: AZURE_ENDPOINT,
  AZURE_KEY_1: AZURE_KEY_1,
  PERSON_GROUP_ID: PERSON_GROUP_ID,  
};

export default function PunchAttendanceScreen({ route }) {
  const [status, setStatus] = useState("Face Alignment Required");
  const [username, setUsername] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState(null);
  const [distance, setDistance] = useState(null);
  const [allowedRadius, setAllowedRadius] = useState(50);
  const [masterLocation, setMasterLocation] = useState({});
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(false);
  const [punchType, setPunchType] = useState(null);  
  const [isProcessing, setIsProcessing] = useState(false);
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: '' });

  const navigation = useNavigation();  
 
  useEffect(() => {
    let timer;
    const init = async () => {
      try {
        // Get multiple items at once (better performance)
        const values = await AsyncStorage.multiGet([
          'empname',
          'serverTime'
        ]);         

        const empname = values[0][1];
        const serverTime = values[1][1];

        setUsername(empname || 'User');

        // when AsyncStorage fails or returns username then Navigation Reset
          if (!empname) {
          navigation.reset({
            index: 0,
            routes: [{ name: 'Home' }],
          });
        }

        // //console.log("serverTime Data:", serverTime);

        // if (serverTime) {
        //   setCurrentTime(new Date(serverTime));
        // }

        if (masterLocation.time) {
          setCurrentTime(new Date(masterLocation.time));
        }

        // Start clock after setting initial time
        timer = setInterval(() => {
          setCurrentTime(prev => new Date(prev.getTime() + 1000));
        }, 1000);

      } catch (error) {          
        if (__DEV__) {
          console.log('AsyncStorage error:', error);
        }
      }
    };

    
    fetchMasterLocation();
    getAccurateLocation();
    init();

    return () => {
      if (timer) clearInterval(timer);
    };

  }, []);   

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
   
   useEffect(() => {
    if (route.params?.capturedBase64) {
      processFace(route.params.capturedBase64);

      setTimeout(() => {
        navigation.setParams({ capturedBase64: undefined });
      }, 0);
    }
  }, [route.params?.capturedBase64]);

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

    const currentLoc = {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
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

    const {accuracy } = location.coords;    
    if (accuracy > 50) {
      setAlert({
        visible: true,
        title: 'Low GPS Accuracy',
        message: `Location accuracy is ${Math.round(accuracy)}m. Please move outdoors.`,
        type: 'warning',
      });
      return null;
    }
    return location.coords;
  };

  useEffect(() => {
    if (!masterLocation || !location) return;

    const dist = getDistanceInMeters(
      masterLocation.latitude,
      masterLocation.longitude,
      location.latitude,
      location.longitude
    );

    setDistance(dist);
    setAllowedRadius(masterLocation.allowedRadius);

  }, [masterLocation, location]);

  const getDistanceInMeters = (lat1, lon1, lat2, lon2) => {
    const R = 6371000;
    const toRad = (v) => (v * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const fetchMasterLocation = async () => {
    try {
      const loggedUser = await AsyncStorage.getItem('username');
      //if (!loggedUser) throw new Error('Username not found');
      if (!loggedUser) {
        setAlert({
          visible: true,
          title: "Session Expired",
          message: "Please login again",
          type: "error"
        });
        return;
      }

      const postData = {
        token: 'IEBL0001',
        apiId: '59',
        inApiParameters: [{ label: 'P_EMPLOYEE_ID', value: loggedUser }]
      };

      const res = await fetch(API_URL, {
        method: 'POST',
         headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ReactNativeApp/1.0',
          'Accept': 'application/json',
        },
        body: JSON.stringify(postData)
      });

      const data = await res.json();
      const output = data?.output?.[0];

      if (!output) throw new Error('No office location found');
      //console.log("Masterlocation is", output);

      setMasterLocation({
        latitude: parseFloat(output.LATITUDE),
        longitude: parseFloat(output.LONGITUDE),
        allowedRadius: parseFloat(output.DIST_MTRS) || 50,
        //allowedRadius: parseFloat(output.DIST_MTRSS) || 50000000,
        faceRegistered: output.FACE_DATA_FLAG === 'Y',
        faceToken: output.FACE_TOKEN,
        storeName: output.STORE_NAME,
        time: output.SERVER_TIME,
        faceSetToken: output.FACESET_TOKEN,
      });

    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  /* ==================== ATTENDANCE ==================== */
  const splitIntoChunks = (str, size = 50000) => {
    const chunks = [];
    for (let i = 0; i < str.length; i += size) {
      chunks.push(str.substring(i, i + size));
    }
    return chunks;
  };

  const saveAttendance = async (punchType, currentLoc, matchScore, base64Image, status) => {
    try {  

      if (!masterLocation?.latitude) {
        Alert.alert("Error", "Master location not fetched. Please try again.");
        return;
      }
      
      const distance = getDistanceInMeters(masterLocation.latitude, masterLocation.longitude, currentLoc.latitude, currentLoc.longitude);
      if (distance > allowedRadius) {
        throw new Error(`You are ${distance.toFixed(2)}m away from office. Punch not allowed.`);
      }    

      const user = await AsyncStorage.getItem("username");
      const office = await AsyncStorage.getItem("officeCode");

      const safeDistance = Number(distance || 0).toFixed(2);

      /* ---------- SPLIT IMAGE ---------- */

      const cleanBase64 = base64Image.replace(/^data:image\/\w+;base64,/, "");
      const chunkSize = 32000;
      const chunks = splitIntoChunks(cleanBase64, chunkSize);
      const totalChunks = chunks.length;

      let serverResponse = null;

      for (let i = 0; i < chunks.length; i++) {

        const payload = {
          token: "IEBL0001",
          apiId: "61",
          inApiParameters: [
            { label: "P_EMPLOYEE_ID", value: String(user) },
            { label: "P_STORE_ID", value: String(office) },
            { label: "P_PUNCH_TYPE", value: String(punchType) },
            { label: "P_LATITUDE", value: currentLoc.latitude.toString() },
            { label: "P_LONGITUDE", value: currentLoc.longitude.toString() },
            { label: "P_DISTANCE_MTR", value: safeDistance.toString() },
            { label: "P_FACE_MATCH_PER", value: matchScore.toString() },
            { label: "P_TOTAL_CHUNKS", value: String(totalChunks) },
            { label: "P_FILE_BLOB", value: chunks[i] }
          ]
        };

        const res = await fetch(API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "ReactNativeApp/1.0",
            "Accept": "application/json"
          },
          body: JSON.stringify(payload)
        });

        const text = await res.text();


        try {
          serverResponse = JSON.parse(text);
          
        } catch {
          throw new Error("Invalid JSON from server");
        }

        if (!res.ok) {
          throw new Error("Server error while uploading image chunk");
        }

        /* optional small delay to prevent API overload */
        
          await new Promise(r => setTimeout(r, 150));
      
      }

      const outVal = serverResponse?.output?.OUT_PARAM_1?.toString().trim();

      if (!outVal) {
        throw new Error("Invalid response from server");
      }

      if (/ORA-\d+/i.test(outVal) || outVal.toUpperCase().includes("ERROR")) {
        throw new Error(outVal);
      }

      return {
        matched: true,
        distance
      };

    } catch (err) {
      throw err;
    }
  };

  const detectFace = async (base64) => {
    try {
      const blob = await fetch(`data:image/jpeg;base64,${base64}`).then(res => res.blob());

      const res = await fetch(`${FACE_API.AZURE_ENDPOINT}/face/v1.0/detect`, {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": FACE_API.AZURE_KEY_1,
          "Content-Type": "application/octet-stream"
        },
        body: blob
      });

      const data = await res.json();

      if (!data.length) {
        throw new Error("No face detected");
      }

      return data[0].faceId;

    } catch (err) {
      throw err;
    }
  };


  const identifyFace = async (faceId) => {
  const res = await fetch(`${FACE_API.AZURE_ENDPOINT}/face/v1.0/identify`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": FACE_API.AZURE_KEY_1,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      personGroupId: PERSON_GROUP_ID,
      faceIds: [faceId],
      confidenceThreshold: 0.7
    })
  });

  const data = await res.json();

  if (!data[0].candidates.length) {
    return { matched: false };
  }

  return {
    matched: true,
    personId: data[0].candidates[0].personId,
    confidence: data[0].candidates[0].confidence
  };
};



  /* ==================== PUNCH HANDLER ==================== */
  const handlePunch = async (type) => {
    try {
      if (!masterLocation?.latitude) {
        setAlert({
          visible: true,
          title: "Please Wait",
          message: "Office location is loading. Try again in a moment.",
          type: "warning",
        });
        return;
      }
       setLoading(true);
       setPunchType(type);
      setStatus("Checking location...");

      const coords = await getAccurateLocation();
      if (!coords) throw new Error('Unable to get location');
      if (!coords) return;

      const livedistance = getDistanceInMeters(
        masterLocation.latitude,
        masterLocation.longitude,
        coords.latitude,
        coords.longitude
      );

      if (livedistance > allowedRadius) {
        setAlert({
          visible: true,
          title: 'Outside Office Area',
          message: `You are ${livedistance.toFixed(2)} meters away. Punch not allowed.`,
          type: 'warning',
        });
        return;
      }  
    
        //setStatus('Starting liveness...');
        navigation.navigate('AzLivenessScreen');  

    } catch (err) {
      setAlert({ visible: true, title: 'Error', message: err.message, type: 'error' });
      //setStatus('');
    } finally {
      setLoading(false);
    }
  };


 const processFace = async (base64) => {   
      if (isProcessing) return; // block duplicate calls

      setIsProcessing(true);
      setLoading(true);
      setStatus("Processing face...");

      try {  
          const cleanBase64 = base64.replace(
            "data:image/jpeg;base64,",
            ""
          );
        
          const fileUri = FileSystem.documentDirectory + "liveness.jpg";

          await FileSystem.writeAsStringAsync(fileUri, cleanBase64, {
            encoding: FileSystem.EncodingType.Base64,
          });

          setImageUri(null);
          setTimeout(() => {
            setImageUri(fileUri + `?${Date.now()}`);
          }, 50);

          const compressed = await ImageManipulator.manipulateAsync(
            fileUri,
            [{ resize: { width: 600 } }],
            {
              compress: 0.4,
              format: ImageManipulator.SaveFormat.JPEG,
              base64: true,
            }
          );

          const compressedBase64 = compressed.base64;

          setStatus('Detecting face...');
          //const result = await detectFace(compressedBase64);

          //const faceId = await detectFace(compressedBase64);
          const faceId = await detectFace(fileUri);

          const result = await identifyFace(faceId);

          if (!result.matched) {
            throw new Error("Face not matched");
          }

          //Alert.alert("search result is", faceId); 

          if (!location) {
            throw new Error("Location not available. Try again.");
          }

          setStatus('Saving attendance...');

          await saveAttendance(result.personId, punchType, location, result.confidence, compressedBase64);

         
          // Reset states
          setImageUri(null);
          setStatus("");
          setPunchType(null); 

          setAlert({
            visible: true,
            title: "Success",
            message: `Punch ${punchType} successful`,
            type: "success",
          }); 
         

          setTimeout(() => {
            navigation.reset({
                        index: 0,
                        routes: [{ name: 'Home' }],
                      });
          }, 2000);
    
      } catch (err) {
        setAlert({
          visible: true,
          title: "Error",
          message: err.message,
          type: "error",
        });
        setStatus("");
      } finally {
        setIsProcessing(false);
        setLoading(false);
      }     
  };

  return (
      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', gap: 6}}>           
              {/* <Text style={styles.user}>{username}</Text> */}
            </View>
            <Text style={styles.time}>{currentTime.toLocaleTimeString()} </Text>
            <Text style={styles.date}>{currentTime.toDateString()}</Text>              
          </View>

        <View style={styles.infoCard}>
          <View style={[styles.iconBox, { backgroundColor: '#fff1f2' }]}>
            <MaterialCommunityIcons name="navigation-variant" size={22} color="#e11d48" />
          </View>
          <View style={styles.cardTextContent}>
            <Text style={styles.label}>YOUR CURRENT POSITION</Text>
            {location ? (
              <>
                <Text style={styles.valueText}>Geolocated Point</Text>
                <Text style={styles.coordsText}>
                  {location.latitude}, {location.longitude}
                </Text>
              </>
            ) : (
              <Text style={styles.placeholderText}>Location not yet acquired</Text>
            )}
          </View>
        </View>
    
    
         
      {distance !== null && (
        <View style={[styles.statusCard, distance <= masterLocation.allowedRadius ? styles.statusValid : styles.statusInvalid]}>
          <View style={styles.statusHeader}>
            <MaterialCommunityIcons 
              name={distance <= masterLocation.allowedRadius ? "check-circle" : "alert-circle"} 
              size={24} 
              color={distance <= masterLocation.allowedRadius ? "#10b981" : "#ef4444"} 
            />
            <Text style={styles.statusTitle}>Distance from store</Text>
          </View>
          
          <View style={styles.distanceDisplay}>
            <Text style={[styles.distanceLarge, { color: distance <= masterLocation.allowedRadius ? "#10b981" : "#ef4444" }]}>
              
              {typeof distance === "number" && !isNaN(distance) && (
          <Text>{distance.toFixed(1)} meters</Text>            
        )}
            </Text>
            
          </View>

          <Text style={styles.radiusLimit}>
            Allowed Radius: {masterLocation.allowedRadius} m
          </Text>

          <View style={[styles.statusBadge, { backgroundColor: distance <= masterLocation.allowedRadius ? "#10b981" : "#ef4444" }]}>
            <Text style={styles.statusBadgeText}>
              {distance <= masterLocation.allowedRadius ? "INSIDE AUTHORIZED RANGE" : "OUTSIDE STORE RANGE"}
            </Text>
          </View>
        </View>
      )}


        

        <View style={styles.card}>
        {imageUri ? <Image source={{ uri: imageUri }} style={styles.image} /> : <Text>No image captured</Text>}
        </View>
        
          {/* {loading && <ActivityIndicator size="large" />} */}
          {status && <Text style={styles.status}>{status}</Text>}

        <View style={styles.modalActions}>
          <Pressable style={[styles.button, loading && {opacity:0.5}]} disabled={loading} onPress={() => handlePunch('IN')}>
              <Ionicons name="log-in-outline" size={34} color="#bbf7d0"  style={styles.iconbutton} />
              <Text style={styles.buttonText}>PUNCH IN</Text>
          </Pressable>
  
          <Pressable style={[styles.button2, loading && {opacity:0.5}]} disabled={loading} onPress={() => handlePunch('OUT')}>
              <Ionicons name="log-out-outline" size={34} color="#fecaca"  style={styles.iconbutton} />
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
     {loading && (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#ffffff" />
        <Text style={{ color: "#ffffff", marginTop: 10 }}>
          Processing...
        </Text>
      </View>
    )}
      </View>
    
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5", padding:  10},
  header: { marginBottom: 12, backgroundColor: '#ffffff', justifyContent: 'center', alignItems: 'center', padding: 12, borderRadius: 12,  elevation: 2, },
  user: { fontSize: 13, fontWeight: '500', marginBottom: 2, color: '#929292' },
  time: { fontSize: 36, fontWeight: '800', color: '#333', textTransform: 'uppercase' },
  date: { fontSize: 14, fontWeight: '500', color: '#64748b' },
   infoCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    borderWidth: 1,
    borderColor: "#f1f5f9",
    elevation: 2,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  cardTextContent: {
    flex: 1,
  },
  label: {
    fontSize: 10,
    fontWeight: "700",
    color: "#94a3b8",
    letterSpacing: 0.5,
  },
  valueText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#334155",
  },
  coordsText: {
    fontSize: 12,
    color: "#64748b",
    fontFamily: "monospace",
    marginTop: 2,
  },
  statusCard: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 12,
    alignItems: "center",
    marginBottom: 12,
    borderWidth: 2,
    elevation: 3,
  },
  statusValid: {
    borderColor: "#d1fae5",
  },
  statusInvalid: {
    borderColor: "#fee2e2",
  },
  statusHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#64748b",
    marginLeft: 8,
  },
  distanceDisplay: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  distanceLarge: {
    fontSize: 18,
    fontWeight: "600",
  },
  distanceUnit: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748b",
    marginLeft: 6,
  },
  radiusLimit: {
    fontSize: 14,
    color: "#94a3b8",
    marginTop: 4,
  },
  statusBadge: {
    marginTop: 10,
    width: "100%",
    paddingVertical: 6,
    //paddingHorizontal: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  statusBadgeText: {
    color: "white",
    fontWeight: "600",
    fontSize: 14,
  },
  card: { width: '100%',  marginBottom: 6,  justifyContent: 'center', alignItems: 'center', padding: 20 },
  cardTitle: { fontWeight: 'bold', marginBottom: 5, fontSize: 16 },
  cardSubTitle: { fontWeight: '500', fontSize: 14 },
  image: { width: 80, height: 140, borderRadius: 6 },
  status: { marginTop: 10, textAlign: 'center', fontWeight: '500' },
  modalActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, gap: 8, marginBottom: 60 },
  buttonText: { color: '#6b6b6b', fontWeight: '500', fontSize: 14 },
  button: { flex: 1, backgroundColor: '#bbf7d0', padding: 0, borderRadius: 30, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 3, borderWidth: 1, borderColor: '#6b6b6b' },
  button2: { flex: 1, backgroundColor: '#fecaca', padding: 0, borderRadius: 30, flexDirection: 'row', alignItems: 'center', gap: 4, elevation: 3, borderWidth: 1, borderColor: '#6b6b6b' }, 
  iconbutton: { backgroundColor: '#6b6b6b', padding: 10, borderRadius: 50, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  statusBox: {    position: "absolute", bottom: 40, alignSelf: "center", backgroundColor: "rgba(0,0,0,0.8)", padding: 12, borderRadius: 20 },
  statusText: { color: "white", fontWeight: "600" },
  distanceTitle: { fontSize: 16, fontWeight: "500" },
  distanceValue: { fontSize: 18, fontWeight: "500" },
  distanceSub: { fontSize: 14, color: "#64748b" },
  badge: { marginTop: 10, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  timeContainer: { flexDirection: "row", alignItems: "flex-start", justifyContent: "center" },
  period: { fontSize: 11, fontWeight: "700", color: "#666", marginLeft: 3, marginTop: 2 },
  locationRow: {  flexDirection: 'row',  justifyContent: 'space-between',  alignItems: 'center',  marginTop: 8 },
  column: {  flex: 1,  alignItems: 'center' },
  valueText: {  fontSize: 14,  fontWeight: '500',  marginTop: 4 },
  loaderContainer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", alignItems: "center", zIndex: 999 },
});