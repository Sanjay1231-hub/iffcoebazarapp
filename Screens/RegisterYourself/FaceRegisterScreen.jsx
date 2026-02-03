import React, { useState } from "react";
import { View, Text, Pressable, Image, ActivityIndicator, Alert, StyleSheet } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";

export default function FaceRegisterScreen({ route }) {
     const navigation = useNavigation();
  const { coords } = route.params; // 👈 location from step 1
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(false);

  const captureImage = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) return;

    const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!result.canceled) setImageUri(result.assets[0].uri);
  };

  const registerFace = async () => {
    try {
      setLoading(true);

      // 👇 your detectFace() here
      // const token = await detectFace(imageUri);

      // 👇 your API call
      // await registerFace(token, coords);

      Alert.alert("Success", "Face Registered Successfully");

    } catch (e) {
      Alert.alert("Error", e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <View style={styles.header}>
  <Pressable onPress={() => navigation.goBack()}>
    <Ionicons name="arrow-back" size={28} color="#000" />
  </Pressable>
  <Text style={styles.headerTitle}>Register Face</Text>
</View>
      <Text>Step 2: Register Face</Text>

      <Pressable onPress={captureImage}>
        <Text>Capture Face</Text>
      </Pressable>

      {imageUri && <Image source={{ uri: imageUri }} style={{ width: 200, height: 200 }} />}

      <Pressable onPress={registerFace}>
        <Text>REGISTER FACE</Text>
      </Pressable>

      {loading && <ActivityIndicator />}
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", padding: 10, marginBottom: 60  },
  title: { fontSize: 20, marginBottom: 20 },
  btn: { backgroundColor: "#0f172a", paddingVertical: 6, paddingHorizontal: 15, borderRadius: 30 },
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
header: {
  flexDirection: 'row',
  alignItems: 'center',
  paddingTop: 50,
  paddingHorizontal: 15,
  marginBottom: 20
},
headerTitle: {
  fontSize: 18,
  fontWeight: 'bold',
  marginLeft: 15
},
});