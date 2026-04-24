import * as Application from "expo-application";
import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";

const INSTALL_ID_KEY = "IEBL_INSTALL_ID";

function generateInstallId() {
  return `dev_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export async function getOrCreateInstallId() {
  let installId = await SecureStore.getItemAsync(INSTALL_ID_KEY);

  if (!installId) {
    installId = generateInstallId();
    await SecureStore.setItemAsync(INSTALL_ID_KEY, installId);
  }

  return installId;
}

export async function getDevicePayload() {
  const installId = await getOrCreateInstallId();

  return {
    installId,
    androidId: Application.getAndroidId || "",
    applicationId: Application.applicationId || "",
    deviceName: Device.deviceName || "",
    brand: Device.brand || "",
    manufacturer: Device.manufacturer || "",
    modelName: Device.modelName || "",
    osName: Device.osName || "",
    osVersion: Device.osVersion || "",
    platformApiLevel: Device.platformApiLevel
      ? String(Device.platformApiLevel)
      : "",
    isDevice: Device.isDevice ? "Y" : "N",
  };
}