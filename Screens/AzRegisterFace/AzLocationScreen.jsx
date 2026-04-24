import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Alert, ScrollView } from "react-native";
import * as Location from "expo-location";
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { API_URL } from "@env";
import AsyncStorage from '@react-native-async-storage/async-storage';

// const masterLocation = {
//   latitude: 28.6139,
//   longitude: 77.2090,
//   allowedRadius: 500000000, // real radius now
// };

export default function AzLocationScreen({ navigation }) {
      
  const [loading, setLoading] = useState(false);
  const [distance, setDistance] = useState(null); 
  const [masterLocation, setMasterLocation] = useState({});
  const [currentLocation, setCurrentLocation] = useState(null);
  const [isLocationValid, setIsLocationValid] = useState(false);
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: '' });

  /* ✅ LOAD USER ONCE */
  useEffect(() => {
    fetchMasterLocation();
  }, []); 

  const fetchMasterLocation = async () => {
    try {
      const loggedUser = await AsyncStorage.getItem('username');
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
        apiId: '67',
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

      //console.log("Master Location",  JSON.stringify(data));
      const output = data?.output?.[0];

      if (!output) throw new Error('No office location found');

      setMasterLocation({
        latitude: parseFloat(output.LATITUDE),
        longitude: parseFloat(output.LONGITUDE),
        employeeId: parseFloat(output.EMPLOYEE_ID),
        empName: parseFloat(output.EMP_NAME),
        storeCd: parseFloat(output.STORE_CD),
        serverTime: parseFloat(output.SERVER_TIME),
        //allowedRadius: parseFloat(output.DIST_MTRS) || 50,
        allowedRadius: parseFloat(output.DIST_MTRSS) || 50000000,
        faceRegistered: output.FACE_DATA_FLAG === 'Y',
        faceToken: output.FACE_TOKEN || null,
        storeName: output.STORE_NAME || "Head Office",
        faceSetToken: output.FACESET_TOKEN,
        //persistedfacecount: output.PERSISTED_FACE_COUNT,
        personId: output.PERSON_ID_AZURE,
        personGroupId: output.PERSON_GROUP_ID_AZURE,
      });      

    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const getDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371000;
    const toRad = (v) => (v * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const checkLocation = async () => {
    try {
      setLoading(true);

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") throw new Error("Permission denied");

      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });

      setCurrentLocation({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude
      });

      if (!masterLocation) {
      Alert.alert("Please wait", "Fetching office location...");
      return;
      }

      const d = getDistance(
        masterLocation.latitude,
        masterLocation.longitude,
        loc.coords.latitude,
        loc.coords.longitude
      );

      setDistance(d);

      //console.log("Allowed radius",  masterLocation.allowedRadius,);

      if (d > masterLocation.allowedRadius) {
        setIsLocationValid(false);
        throw new Error("You are outside office range");
      }

      setIsLocationValid(true);
      Alert.alert("Success", "Location verified. You can proceed.");

    } catch (e) {
      setIsLocationValid(false);
      Alert.alert("Location Error", e.message);
    } finally {
      setLoading(false);
    }
  };

  const goNext = () => {
    if (!isLocationValid) {
      Alert.alert("Verify Location First", "Please verify your location before proceeding.");
      return;
    }

    //navigation.navigate("CreateFaceset", { coords: currentLocation, masterloc: masterLocation });
    navigation.navigate("AzzureCapture", { coords: currentLocation, masterloc: masterLocation });
  };

  return (
      <View style={styles.container}>   
       <ScrollView contentContainerStyle={styles.scrollContent}>  
  
      {/* Step Indicator */}
          <View style={styles.stepContainer}>
            <View style={styles.stepBadge}>
              <Text style={styles.stepBadgeText}>STEP 1 OF 2</Text>
            </View>
            <Text style={styles.mainTitle}>Verify Your Location</Text>
            <Text style={styles.subTitle}>We need to confirm you are at the correct store site.</Text>
          </View>
  
          {/* Store Location Card */}
          {masterLocation.latitude && (
            <View style={styles.infoCard}>
              <View style={[styles.iconBox, { backgroundColor: '#eef2ff' }]}>
                <MaterialCommunityIcons name="store-marker" size={22} color="#4f46e5" />
              </View>
              <View style={styles.cardTextContent}>
                <Text style={styles.label}>STORE LOCATION</Text>
                <Text style={styles.valueText}>{masterLocation.storeName}</Text>
                <Text style={styles.coordsText}>
                  {masterLocation.latitude.toFixed(6)}, {masterLocation.longitude.toFixed(6)}
                </Text>
              </View>
            </View>
          )}
  
       {/* Current Location Card */}
          <View style={styles.infoCard}>
            <View style={[styles.iconBox, { backgroundColor: '#fff1f2' }]}>
              <MaterialCommunityIcons name="navigation-variant" size={22} color="#e11d48" />
            </View>
            <View style={styles.cardTextContent}>
              <Text style={styles.label}>YOUR CURRENT POSITION</Text>
              {currentLocation ? (
                <>
                  <Text style={styles.valueText}>Geolocated Point</Text>
                  <Text style={styles.coordsText}>
                    {currentLocation.latitude}, {currentLocation.longitude}
                  </Text>
                </>
              ) : (
                <Text style={styles.placeholderText}>Location not yet acquired</Text>
              )}
            </View>
          </View>
  
     
  
       {/* Action Buttons */}
          <View style={styles.buttonGroup}>
            <Pressable 
              style={({ pressed }) => [styles.primaryBtn, styles.secondaryBtn, pressed && styles.btnPressed]} 
              onPress={checkLocation} 
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <>
                  <Ionicons name="refresh" size={18} color="white" />
                  <Text style={styles.btnText}>CHECK & VERIFY LOCATION</Text>
                </>
              )}
            </Pressable>
  
            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn, 
                { backgroundColor: isLocationValid ? "#10b981" : "#cbd5e1" },
                pressed && isLocationValid && styles.btnPressed
              ]}
              onPress={goNext}
              disabled={!isLocationValid}
            >
              <Text style={styles.btnText}>REGISTER YOUR FACE</Text>
              <Ionicons name="arrow-forward" size={18} color="white" />
            </Pressable>
          </View>
  
  
  
          </ScrollView>
      </View>
    );
  }
  
  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "#f8fafc",
      //marginBottom: 60
    },
    
    scrollContent: {
      padding: 20,
      paddingBottom: 60,
    },
    stepContainer: {
      alignItems: "center",
      marginBottom: 24,
    },
    stepBadge: {
      backgroundColor: "#e0e7ff",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
    },
    stepBadgeText: {
      color: "#4338ca",
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1,
    },
    mainTitle: {
      fontSize: 20,
      fontWeight: "700",
      color: "#1e293b",
      marginTop: 8,
    },
    subTitle: {
      fontSize: 14,
      color: "#64748b",
      textAlign: "center",
      marginTop: 4,
    },
    infoCard: {
      backgroundColor: "white",
      borderRadius: 16,
      padding: 16,
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 16,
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
    placeholderText: {
      fontSize: 14,
      color: "#94a3b8",
      fontStyle: "italic",
    },
    statusCard: {
      backgroundColor: "white",
      borderRadius: 20,
      padding: 24,
      alignItems: "center",
      marginBottom: 24,
      borderWidth: 2,
      elevation: 4,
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
      marginBottom: 12,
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
      marginTop: 20,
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
    buttonGroup: {
      gap: 12,
    },
    primaryBtn: {
      height: 42,
      paddingHorizontal: 12,
      borderRadius: 16,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      elevation: 3,
      gap: 8,
    },
    secondaryBtn: {
      backgroundColor: "#334155",
    },
    btnText: {
      color: "white",
      fontWeight: "700",
      fontSize: 16,
    },
    btnPressed: {
      opacity: 0.9,
      transform: [{ scale: 0.98 }],
    },
    //container: { flex: 1, alignItems: "center", padding: 10, marginBottom: 60 },
    title: { fontSize: 18, marginBottom: 10 },
    btn: {  paddingVertical: 12, paddingHorizontal: 30, borderRadius: 30, elevate: 3 },
    card: { width: '90%', backgroundColor: '#ffffff', padding: 15, borderRadius: 12, marginBottom: 15, elevation: 2, alignItems: "center" },
    cardTitle: { fontWeight: 'bold', marginBottom: 5, fontSize: 16 },
    cardSubTitle: { fontWeight: '500', fontSize: 14 },
    distanceCard: { width: "90%", backgroundColor: "#ffffff", padding: 18, borderRadius: 14, marginBottom: 15, elevation: 3, alignItems: "center" },
    distanceTitle: { fontSize: 16, fontWeight: "500", marginBottom: 5 },
    distanceValue: { fontSize: 18, fontWeight: "500" },
    distanceSub: { fontSize: 15,  marginTop: 4,  color: "#64748b" },
    badge: { marginTop: 10,  paddingHorizontal: 22, paddingVertical: 5, borderRadius: 20 },
  });

//   return (
//     <View style={styles.container}>   

//          <ScrollView contentContainerStyle={styles.scrollContent}> 


       
     
//     <Text style={styles.cardTitle}>Step 1: Verify Your Location</Text>
     
//     {masterLocation.latitude && (
//     <View style={styles.card}>
//         <Text style={styles.cardTitle}><Ionicons name="storefront-outline" size={24} color="blue" />  Your Store Location</Text>
//         <View style={{ flexDirection: 'row'}}>
//             <Text style={styles.cardSubTitle}>StoreName: </Text>
//             <Text>{masterLocation.storeName}</Text>
//         </View>
//         <View style={{ flexDirection: 'row'}}>
//             <Text style={styles.cardSubTitle}>Latitude: </Text>
//             <Text>{masterLocation.latitude}</Text>
//         </View>
//         <View style={{ flexDirection: 'row'}}>
//             <Text style={styles.cardSubTitle}>longitude: </Text>
//             <Text>{masterLocation.longitude}</Text>
//         </View>
//         {/* <View style={{ flexDirection: 'row'}}>
//             <Text style={styles.cardSubTitle}>Allowed Radius: </Text>
//             <Text>{masterLocation.allowedRadius}</Text>
//         </View> */}
      
//     </View>
//     )}

//     {/* CURRENT LOCATION */}
//     {currentLocation && (
//     <View style={styles.card}>
//         <Text style={styles.cardTitle}>📍 Your Current Location</Text>
//         <Text>Latitude: {currentLocation.latitude}</Text>
//         <Text>Longitude: {currentLocation.longitude}</Text>
//     </View>
//     )}
//     {/* DISTANCE FROM STORE */}
//     {distance !== null && (
//       <View style={styles.distanceCard}>
//         <Text style={styles.distanceTitle}>📏 Distance From Store</Text>

//         <Text
//           style={[
//             styles.distanceValue,
//             {
//               color:
//                 distance <= masterLocation.allowedRadius
//                   ? "#16a34a"
//                   : "#dc2626",
//             },
//           ]}
//         >
//           {typeof distance === "number" && !isNaN(distance) && (
//       <Text>{distance.toFixed(1)} meters</Text>
//     )}
//         </Text>

//         <Text style={styles.distanceSub}>
//           Allowed Radius: {masterLocation.allowedRadius} m
//         </Text>

//         <View
//           style={[
//             styles.badge,
//             {
//               backgroundColor:
//                 distance <= masterLocation.allowedRadius
//                   ? "#bbf7d0"
//                   : "#fecaca",
//             },
//           ]}
//         >
//           <Text style={{ fontWeight: "bold" }}>
//             {distance <= masterLocation.allowedRadius
//               ? "INSIDE STORE RANGE"
//               : "OUTSIDE STORE RANGE"}
//           </Text>
//         </View>
//       </View>
//     )}
//     <Pressable style={[styles.btn, { backgroundColor: "#4d4d4d" }]} onPress={checkLocation} disabled={loading}>
//       <Text style={{ color: "#ffffff" }}>CHECK & VERIFY LOCATION</Text>
//     </Pressable>

//     <Pressable
//       style={[
//           styles.btn,
//           {
//           backgroundColor: isLocationValid ? "#20aa20" : "#bbbbbb",
//           marginTop: 15
//           }
//       ]}
//       onPress={goNext}
//       disabled={!isLocationValid}
//     >
//     <Text style={{ color: "#f8f8f8" }}>NEXT STEP → REGISTER YOUR FACE</Text>
//     </Pressable>
//       {loading && <ActivityIndicator size="large" />}

//         </ScrollView>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: "#f8fafc",
//     //marginBottom: 60
//   },
//    scrollContent: {
//     padding: 20,
//     paddingBottom: 60,
//   },
//   title: { fontSize: 18, marginBottom: 10 },
//   btn: {  paddingVertical: 12, paddingHorizontal: 30, borderRadius: 30, elevate: 3 },
//   card: { width: '90%', backgroundColor: '#f1f5f9', padding: 15, borderRadius: 12, marginBottom: 15, elevation: 2, alignItems: "center" },
//   cardTitle: { fontWeight: 'bold', marginBottom: 5, fontSize: 16 },
//   cardSubTitle: { fontWeight: '500', fontSize: 14 },
//   distanceCard: { width: "90%", backgroundColor: "#ffffff", padding: 18, borderRadius: 14, marginBottom: 15, elevation: 3, alignItems: "center" },
//   distanceTitle: { fontSize: 16, fontWeight: "500", marginBottom: 5 },
//   distanceValue: { fontSize: 18, fontWeight: "500" },
//   distanceSub: { fontSize: 15,  marginTop: 4,  color: "#64748b" },
//   badge: { marginTop: 10,  paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
// });