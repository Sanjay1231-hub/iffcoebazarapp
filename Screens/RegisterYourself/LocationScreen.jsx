import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Alert } from "react-native";
import * as Location from "expo-location";
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const masterLocation = {
  latitude: 28.6139,
  longitude: 77.2090,
  allowedRadius: 50000000, // real radius now
};

export default function LocationScreen({ navigation }) {
      
  const [loading, setLoading] = useState(false);
   const [distance, setDistance] = useState(0);
  const [username, setUsername] = useState('User');
const [currentTime, setCurrentTime] = useState(new Date());
  const [allowedRadius, setAllowedRadius] = useState(50);
  const [masterLocation, setMasterLocation] = useState({});
  //const [masterLocation, setMasterLocation] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);
const [isLocationValid, setIsLocationValid] = useState(false);
 const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: '' });

/* ✅ LOAD USER ONCE */
useEffect(() => {
  loadUser();
  //fetchMasterLocation();
}, []);

const loadUser = async () => {
  const user = await AsyncStorage.getItem('empname');
  setUsername(user || 'User');

  const storedTime = await AsyncStorage.getItem('serverTime');
  if (storedTime) {
    setCurrentTime(new Date(storedTime));
  }
};

  const fetchMasterLocation = async () => {
    try {
      const loggedUser = await AsyncStorage.getItem('username');
      if (!loggedUser) throw new Error('Username not found');

      const postData = {
        token: 'IEBL0001',
        apiId: '59',
        inApiParameters: [{ label: 'P_EMPLOYEE_ID', value: loggedUser }]
      };

      const res = await fetch('https://ebazarapi.iffco.in/API', {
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
        faceRegistered: output.FACE_DATA_FLAG === 'Y',
        faceToken: output.FACE_TOKEN || null,
        storeName: output.STORE_NAME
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

  navigation.navigate("FaceRegisterScreen", { coords: currentLocation });
};

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Step 1: Verify Your Location</Text>
      {/* {distance !== null && (
        <Text style={{
            marginVertical: 10,
            fontWeight: 'bold',
            color: isLocationValid ? 'green' : 'red'
        }}>
            {isLocationValid ? "LOCATION VERIFIED" : "OUTSIDE OFFICE RANGE"}
        </Text>
        )} */}
      {/* MASTER LOCATION */}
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
        <View style={{ flexDirection: 'row'}}>
            <Text style={styles.cardSubTitle}>Allowed Radius: </Text>
            <Text>{masterLocation.allowedRadius}</Text>
        </View>
      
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
      <Pressable style={[styles.btn, { backgroundColor: "#0f172a" }]} onPress={checkLocation}>
    <Text style={{ color: "#fff" }}>CHECK & VERIFY LOCATION</Text>
    </Pressable>

    <Pressable
    style={[
        styles.btn,
        {
        backgroundColor: isLocationValid ? "#16a34a" : "#94a3b8",
        marginTop: 15
        }
    ]}
    onPress={goNext}
    disabled={!isLocationValid}
    >
    <Text style={{ color: "#fff" }}>NEXT STEP → REGISTER FACE</Text>
    </Pressable>
      {loading && <ActivityIndicator size="large" />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", padding: 10, marginBottom: 60 },
  title: { fontSize: 20, marginBottom: 20 },
btn: { backgroundColor: "#1254ec", paddingVertical: 12, paddingHorizontal: 20, borderRadius: 30 },
  card: {
  width: '90%',
  backgroundColor: '#f1f5f9',
  padding: 15,
  borderRadius: 12,
  marginBottom: 15,
  elevation: 2
},
cardTitle: {
  fontWeight: 'bold',
  marginBottom: 5,
  fontSize: 16
},
cardSubTitle: {
  fontWeight: '500',
  fontSize: 14
},
distanceCard: {
  width: "90%",
  backgroundColor: "#ffffff",
  padding: 18,
  borderRadius: 14,
  marginBottom: 15,
  elevation: 3,
  alignItems: "center",
},

distanceTitle: {
  fontSize: 16,
  fontWeight: "500",
  marginBottom: 5,
},

distanceValue: {
  fontSize: 18,
  fontWeight: "500",
},

distanceSub: {
    fontSize: 15,
  marginTop: 4,
  color: "#64748b",
},

badge: {
  marginTop: 10,
  paddingHorizontal: 12,
  paddingVertical: 5,
  borderRadius: 20,
},
});