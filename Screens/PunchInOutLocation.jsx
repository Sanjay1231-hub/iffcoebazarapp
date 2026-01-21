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
import { Ionicons } from '@expo/vector-icons';

import AlertWithIcon from '../Component/AlertWithIcon';

const FACE_API = {
  key: 'RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_',
  secret: 'LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP',
  detect: 'https://api-us.faceplusplus.com/facepp/v3/detect',
  compare: 'https://api-us.faceplusplus.com/facepp/v3/compare',
};

const MAX_FILE_SIZE = 2 * 1024 * 1024;

const API_BASE_URL = process.env.API_URL || 'https://ebazarapi.iffco.in/API';

export default function PunchInOutLocation() {
  /* -------------------- STATE -------------------- */
  const [location, setLocation] = useState(null);
  const [distance, setDistance] = useState(null);

  const [employeeImage, setEmployeeImage] = useState(null);
  const [capturedImage, setCapturedImage] = useState(null);

  const [registeredFace, setRegisteredFace] = useState(null);
  const [capturedFace, setCapturedFace] = useState(null);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const [locationsList, setLocationsList] = useState([]);

  const [alert, setAlert] = useState({
    visible: false,
    title: '',
    message: '',
    type: '',
  });

  /* -------------------- INIT -------------------- */
  useEffect(() => {
    loadSavedLocations();
    loadEmployeeImage();
  }, []);

  /* -------------------- IMAGE -------------------- */
  const loadEmployeeImage = async () => {
    try {
      const loggedInUser = await AsyncStorage.getItem('username');
      if (!loggedInUser) {
                Alert.alert('Error', 'No user found. Login again');
                return;
              };

      const postData = {
          token: 'IEBL0001',
          apiId: '4',
          inApiParameters: [
            { label: 'P_PERSONAL_NO', value: loggedInUser },
          ],
        };

        const response = await fetch(API_BASE_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(postData),
        });

      const result = await response.json();
      const photo = result?.output?.[0]?.EMP_PHOTO;

      if (photo) {
        setEmployeeImage(photo);
        detectFace(photo);
      }
    } catch {
      Alert.alert('Error', 'Failed to load employee image');
    }
  };

  const loadSavedLocations = async () => {
  try {
    const stored = await AsyncStorage.getItem('locations');
    if (stored) {
      setLocationsList(JSON.parse(stored));
    }
  } catch (e) {
    console.log('Failed to load locations');
  }
};

  const handleCamera = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) {
      setAlert({
        visible: true,
        title: 'Permission Required',
        message: 'Camera access is required',
        type: 'warning',
      });
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      quality: 0.6,
      allowsEditing: true,
    });

    if (result.canceled) return;

    const uri = result.assets[0].uri;
    setCapturedImage(uri);
    processCapturedImage(uri);
  };

  /* -------------------- FACE API -------------------- */
  const detectFace = async (base64) => {
    const formData = new FormData();
    formData.append('api_key', FACE_API.key);
    formData.append('api_secret', FACE_API.secret);
    formData.append('image_base64', base64);

    const res = await fetch(FACE_API.detect, { method: 'POST', body: formData });
    const data = await res.json();

    if (data.face_num > 0) {
      setRegisteredFace(data.faces[0]);
    }
  };

  const processCapturedImage = async (uri) => {
    const info = await FileSystem.getInfoAsync(uri, { size: true });
    if (!info.exists || info.size > MAX_FILE_SIZE) {
      Alert.alert('Error', 'Image must be under 2MB');
      return;
    }

    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const formData = new FormData();
    formData.append('api_key', FACE_API.key);
    formData.append('api_secret', FACE_API.secret);
    formData.append('image_base64', base64);

    const res = await fetch(FACE_API.detect, { method: 'POST', body: formData });
    const data = await res.json();

    if (data.face_num > 0) {
      setCapturedFace(data.faces[0]);
      compareFaces(data.faces[0].face_token);
    }
  };

  const compareFaces = async (capturedToken) => {
    if (!registeredFace) return;

    const formData = new FormData();
    formData.append('api_key', FACE_API.key);
    formData.append('api_secret', FACE_API.secret);
    formData.append('face_token1', registeredFace.face_token);
    formData.append('face_token2', capturedToken);

    const res = await fetch(FACE_API.compare, {
      method: 'POST',
      body: formData,
    });

    const data = await res.json();
    setMessage(
      data.confidence > 80
        ? `Face matched (${data.confidence}%)`
        : `Face mismatch (${data.confidence}%)`
    );
  };

  /* -------------------- LOCATION -------------------- */
  const punch = async (flag) => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission denied');
      return;
    }

    const { coords } = await Location.getCurrentPositionAsync({});
    const newLocation = {
      latitude: coords.latitude,
      longitude: coords.longitude,
      time: new Date().toISOString(),
      type: flag, // I / O
    };

    setLocation(coords);

    const user = await AsyncStorage.getItem('username');
    const office = await AsyncStorage.getItem('officeCode');

    const res = await fetch('https://mappws.iffco.coop/ebazarapi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: '8548528525568856',
        serviceID: '6062',
        inParameters: [
          { label: 'P_LAT2', value: `${coords.latitude}` },
          { label: 'P_LON2', value: `${coords.longitude}` },
          { label: 'P_FLAG', value: flag },
          { label: 'P_PERSONAL_NO', value: user },
          { label: 'P_FSC_CD', value: office },
        ],
      }),
    });

    const data = await res.json();
    setDistance(data.distance);
    Alert.alert('Success', data.Msg);

     // ✅ SAFE STATE + STORAGE UPDATE
    setLocationsList((prev) => {
      const updated = [...prev, newLocation];
      AsyncStorage.setItem('locations', JSON.stringify(updated));
      return updated;
    });
  };

  /* -------------------- UI -------------------- */
  return (
    <ScrollView style={styles.container}>
      <View style={styles.card}>
        {employeeImage && (
          <Image
            source={{ uri: `data:image/jpeg;base64,${employeeImage}` }}
            style={styles.image}
          />
        )}

        {capturedImage && (
          <Image source={{ uri: capturedImage }} style={styles.image} />
        )}

        <Pressable style={styles.cameraBtn} onPress={handleCamera}>
          <Ionicons name="camera" size={36} color="#fff" />
          <Text>Take Photo</Text>
        </Pressable>

        {loading && <ActivityIndicator />}
        {message && <Text>{message}</Text>}

        <View style={styles.row}>
          <Pressable style={styles.btn} onPress={() => punch('I')}>
            <Text>Punch In</Text>
          </Pressable>

          <Pressable style={styles.btn} onPress={() => punch('O')}>
            <Text>Punch Out</Text>
          </Pressable>
        </View>

        {location && (
          <Text>
            Lat: {location.latitude} | Lng: {location.longitude} | Distance:{' '}
            {distance}
          </Text>
        )}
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

/* -------------------- STYLES -------------------- */
const styles = StyleSheet.create({
  container: { flex: 1, padding: 10 },
  card: { backgroundColor: '#fff', padding: 10, borderRadius: 8 },
  image: { width: 180, height: 220, borderRadius: 8, marginBottom: 10 },
  cameraBtn: { alignItems: 'center', marginVertical: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  btn: { backgroundColor: '#faae3c', padding: 12, borderRadius: 30, width: '48%' },
});
