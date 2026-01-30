import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  ActivityIndicator,
  Modal,
  ScrollView,
} from "react-native";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";

/* ================= MASTER OFFICE LOCATION ================= */
const MASTER_LOCATION = {
  latitude: 28.6139,
  longitude: 77.2090,
  allowedRadius: 50, // meters
};

const FACE_API = {
  KEY: "YOUR_API_KEY",
  SECRET: "YOUR_API_SECRET",
  DETECT_URL: "https://api-us.faceplusplus.com/facepp/v3/detect",
};

export default function PunchScreen() {
  const [username, setUsername] = useState("User");
  const [currentTime, setCurrentTime] = useState(new Date());
  const [distance, setDistance] = useState(0);
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [alert, setAlert] = useState({
    visible: false,
    title: "",
    message: "",
    type: "success",
  });

  /* ============ CLOCK ============ */
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    loadUser();
    return () => clearInterval(timer);
  }, []);

  const loadUser = async () => {
    const empName = await AsyncStorage.getItem("empname");
    if (empName) setUsername(empName);
  };

  /* ============ DISTANCE CALCULATION ============ */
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

  /* ============ LOCATION ============ */
  const getLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") throw new Error("Location permission denied");

    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    return loc.coords;
  };

  /* ============ PUNCH ACTION ============ */
  const handlePunch = async (type) => {
    setLoading(true);
    setStatus("📍 Getting Location...");

    try {
      const coords = await getLocation();

    //   const d = getDistance(
    //     MASTER_LOCATION.latitude,
    //     MASTER_LOCATION.longitude,
    //     coords.latitude,
    //     coords.longitude
    //   );

/// only for tesing
      const d = getDistance(
        MASTER_LOCATION.latitude,
        MASTER_LOCATION.longitude,
        28.6139,
        77.2090
      );

 



      setDistance(d);

      if (d > MASTER_LOCATION.allowedRadius) {
        throw new Error(`Out of range. Distance: ${Math.round(d)}m`);
      }

      setStatus("👤 Face Check...");
      await new Promise((r) => setTimeout(r, 1500));

      // Dummy face image
      setImageUri(
        `https://api.dicebear.com/7.x/avataaars/png?seed=${username}`
      );

      setStatus("☁️ Syncing...");
      await new Promise((r) => setTimeout(r, 1000));

      setAlert({
        visible: true,
        title: "Success",
        message: `Punch ${type} recorded successfully.`,
        type: "success",
      });
    } catch (e) {
      setAlert({
        visible: true,
        title: "Failed",
        message: e.message,
        type: "error",
      });
    } finally {
      setLoading(false);
      setStatus("");
    }
  };

  /* ================= UI ================= */
  return (
   <ScrollView
           style={styles.container}
           contentContainerStyle={{ paddingBottom: 120, flexGrow: 1 }}
           showsVerticalScrollIndicator={false}
         >
      <View style={styles.card}>
        <Text style={styles.date}>
          {currentTime.toDateString()}
        </Text>
        <Text style={styles.title}>Hello, {username}</Text>
        <Text style={styles.time}>
          {currentTime.toLocaleTimeString()}
        </Text>

        {/* Distance Card */}
        <View style={styles.statusCard}>
          <Text style={styles.label}>Office Distance</Text>
          <Text style={styles.distance}>
            {distance.toFixed(1)} m
          </Text>
          <View
            style={[
              styles.badge,
              distance <= MASTER_LOCATION.allowedRadius
                ? styles.inRange
                : styles.outRange,
            ]}
          >
            <Text style={styles.badgeText}>
              {distance <= MASTER_LOCATION.allowedRadius
                ? "IN RANGE"
                : "OUT OF RANGE"}
            </Text>
          </View>
        </View>

        {/* Camera */}
        <View style={styles.cameraBox}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.image} />
          ) : (
            <Ionicons name="camera-outline" size={50} color="#94a3b8" />
          )}
        </View>

        {/* Buttons */}
        <View style={styles.buttonRow}>
          <Pressable
            style={[styles.btn, styles.inBtn]}
            onPress={() => handlePunch("IN")}
          >
            <MaterialIcons name="login" size={24} color="#fff" />
            <Text style={styles.btnText}>PUNCH IN</Text>
          </Pressable>

          <Pressable
            style={[styles.btn, styles.outBtn]}
            onPress={() => handlePunch("OUT")}
          >
            <MaterialIcons name="logout" size={24} color="#fff" />
            <Text style={styles.btnText}>PUNCH OUT</Text>
          </Pressable>
        </View>
      </View>

      {/* Loader */}
      {loading && (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#4f46e5" />
          <Text style={styles.loaderText}>{status}</Text>
        </View>
      )}

      {/* Alert Modal */}
      <Modal visible={alert.visible} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <Ionicons
              name={alert.type === "success" ? "checkmark-circle" : "close-circle"}
              size={50}
              color={alert.type === "success" ? "#10b981" : "#ef4444"}
            />
            <Text style={styles.modalTitle}>{alert.title}</Text>
            <Text style={styles.modalMsg}>{alert.message}</Text>
            <Pressable
              style={styles.modalBtn}
              onPress={() => setAlert({ ...alert, visible: false })}
            >
              <Text style={{ color: "#fff", fontWeight: "bold" }}>OK</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: "#f8fafc" },
  card: { alignItems: "center" },
  date: { color: "#94a3b8" },
  title: { fontSize: 16, fontWeight: "500", color: "#1c59ffff", marginBottom: 10, },
  time: { fontSize: 34, marginBottom: 20 },
  statusCard: {
    width: "100%",
    backgroundColor: "#707070ff",
    padding: 20,
    borderRadius: 20,
    alignItems: "center",
  },
  label: { color: "#cfcfcfff", fontSize: 16, },
  distance: { fontSize: 18, color: "#fff", fontWeight: "500" },
  badge: { marginTop: 10, padding: 6, borderRadius: 20 },
  inRange: { backgroundColor: "#34d399", paddingHorizontal: 14 },
  outRange: { backgroundColor: "#fb923c", paddingHorizontal: 14 },
  badgeText: { fontWeight: "500", color: "#333" },
  cameraBox: {
    marginVertical: 20,
    height: 200,
    width: "100%",
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#e2e8f0",
    justifyContent: "center",
    alignItems: "center",
},
  image: { width: "100%", height: "100%", borderRadius: 20 },
  buttonRow: { flexDirection: "row", gap: 15,  justifyContent: 'center',
    alignItems: 'center', },
  btn: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 30,
    gap: 15,
    elevation: 5,
  },
  inBtn: { backgroundColor: "#eba000ff" },
  outBtn: { backgroundColor: "#00c076ff" },
  btnText: { color: "#fff", fontWeight: "bold", marginTop: 5 },
  loader: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(255,255,255,0.8)",
    justifyContent: "center",
    alignItems: "center",
  },
  loaderText: { marginTop: 10, fontWeight: "bold" },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modal: {
    backgroundColor: "#fff",
    padding: 30,
    borderRadius: 20,
    alignItems: "center",
    width: "80%",
  },
  modalTitle: { fontSize: 20, fontWeight: "bold", marginVertical: 10 },
  modalMsg: { textAlign: "center", marginBottom: 15 },
  modalBtn: {
    backgroundColor: "#0f172a",
    padding: 10,
    borderRadius: 10,
    width: "100%",
    alignItems: "center",
  },
});
