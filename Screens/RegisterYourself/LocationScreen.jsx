import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Alert } from "react-native";
import * as Location from "expo-location";
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from "@env";
import AsyncStorage from '@react-native-async-storage/async-storage';

// const masterLocation = {
//   latitude: 28.6139,
//   longitude: 77.2090,
//   allowedRadius: 500000000, // real radius now
// };

export default function LocationScreen({ navigation }) {
      
  const [loading, setLoading] = useState(false);
  const [distance, setDistance] = useState(0); 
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

      setMasterLocation({
        latitude: parseFloat(output.LATITUDE),
        longitude: parseFloat(output.LONGITUDE),
        allowedRadius: parseFloat(output.DIST_MTRS) || 50,
        //allowedRadius: parseFloat(output.DIST_MTRSS) || 50000000,
        faceRegistered: output.FACE_DATA_FLAG === 'Y',
        faceToken: output.FACE_TOKEN || null,
        storeName: output.STORE_NAME,
        faceSetToken: output.FACESET_TOKEN,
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

    navigation.navigate("FaceRegisterScreen", { coords: currentLocation, masterloc: masterLocation });
  };

  return (
    <View style={styles.container}>   
     
    <Text style={styles.cardTitle}>Step 1: Verify Your Location</Text>
     
    {masterLocation.latitude && (
    <View style={styles.card}>
        <Text style={styles.cardTitle}><Ionicons name="storefront-outline" size={24} color="blue" />  Your Store Location</Text>
        <View style={{ flexDirection: 'row'}}>
            <Text style={styles.cardSubTitle}>StoreName: </Text>
            <Text>{masterLocation.storeName}</Text>
        </View>
        <View style={{ flexDirection: 'row'}}>
            <Text style={styles.cardSubTitle}>Latitude: </Text>
            <Text>{masterLocation.latitude}</Text>
        </View>
        <View style={{ flexDirection: 'row'}}>
            <Text style={styles.cardSubTitle}>longitude: </Text>
            <Text>{masterLocation.longitude}</Text>
        </View>
        {/* <View style={{ flexDirection: 'row'}}>
            <Text style={styles.cardSubTitle}>Allowed Radius: </Text>
            <Text>{masterLocation.allowedRadius}</Text>
        </View> */}
      
    </View>
    )}

    {/* CURRENT LOCATION */}
    {currentLocation && (
    <View style={styles.card}>
        <Text style={styles.cardTitle}>📍 Your Current Location</Text>
        <Text>Latitude: {currentLocation.latitude}</Text>
        <Text>Longitude: {currentLocation.longitude}</Text>
    </View>
    )}
    {/* DISTANCE FROM STORE */}
    {distance !== null && (
      <View style={styles.distanceCard}>
        <Text style={styles.distanceTitle}>📏 Distance From Store</Text>

        <Text
          style={[
            styles.distanceValue,
            {
              color:
                distance <= masterLocation.allowedRadius
                  ? "#16a34a"
                  : "#dc2626",
            },
          ]}
        >
          {typeof distance === "number" && !isNaN(distance) && (
      <Text>{distance.toFixed(1)} meters</Text>
    )}
        </Text>

        <Text style={styles.distanceSub}>
          Allowed Radius: {masterLocation.allowedRadius} m
        </Text>

        <View
          style={[
            styles.badge,
            {
              backgroundColor:
                distance <= masterLocation.allowedRadius
                  ? "#bbf7d0"
                  : "#fecaca",
            },
          ]}
        >
          <Text style={{ fontWeight: "bold" }}>
            {distance <= masterLocation.allowedRadius
              ? "INSIDE STORE RANGE"
              : "OUTSIDE STORE RANGE"}
          </Text>
        </View>
      </View>
    )}
    <Pressable style={[styles.btn, { backgroundColor: "#4d4d4d" }]} onPress={checkLocation} disabled={loading}>
      <Text style={{ color: "#ffffff" }}>CHECK & VERIFY LOCATION</Text>
    </Pressable>

    <Pressable
      style={[
          styles.btn,
          {
          backgroundColor: isLocationValid ? "#20aa20" : "#bbbbbb",
          marginTop: 15
          }
      ]}
      onPress={goNext}
      disabled={!isLocationValid}
    >
    <Text style={{ color: "#f8f8f8" }}>NEXT STEP → REGISTER YOUR FACE</Text>
    </Pressable>
      {loading && <ActivityIndicator size="large" />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", padding: 10, marginBottom: 60 },
  title: { fontSize: 18, marginBottom: 10 },
  btn: {  paddingVertical: 12, paddingHorizontal: 30, borderRadius: 30, elevate: 3 },
  card: { width: '90%', backgroundColor: '#f1f5f9', padding: 15, borderRadius: 12, marginBottom: 15, elevation: 2, alignItems: "center" },
  cardTitle: { fontWeight: 'bold', marginBottom: 5, fontSize: 16 },
  cardSubTitle: { fontWeight: '500', fontSize: 14 },
  distanceCard: { width: "90%", backgroundColor: "#ffffff", padding: 18, borderRadius: 14, marginBottom: 15, elevation: 3, alignItems: "center" },
  distanceTitle: { fontSize: 16, fontWeight: "500", marginBottom: 5 },
  distanceValue: { fontSize: 18, fontWeight: "500" },
  distanceSub: { fontSize: 15,  marginTop: 4,  color: "#64748b" },
  badge: { marginTop: 10,  paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
});