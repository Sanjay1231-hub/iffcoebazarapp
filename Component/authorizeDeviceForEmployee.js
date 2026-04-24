import { getDevicePayload } from "./deviceAuth";

export async function authorizeDeviceForEmployee(employeeId) {
  const device = await getDevicePayload();

  const payload = {
    token: "IEBL0001",
    apiId: "90",
    inApiParameters: [
      { label: "P_EMPLOYEE_ID", value: String(employeeId) },
      { label: "P_INSTALL_ID", value: device.installId },
      { label: "P_ANDROID_ID", value: device.androidId },
      { label: "P_APPLICATION_ID", value: device.applicationId },
      { label: "P_DEVICE_NAME", value: device.deviceName },
      { label: "P_BRAND", value: device.brand },
      { label: "P_MANUFACTURER", value: device.manufacturer },
      { label: "P_MODEL_NAME", value: device.modelName },
      { label: "P_OS_NAME", value: device.osName },
      { label: "P_OS_VERSION", value: device.osVersion },
      { label: "P_PLATFORM_API_LEVEL", value: device.platformApiLevel },
      { label: "P_IS_DEVICE", value: device.isDevice },
    ],
  };

  const res = await fetch("https://ebazarapi.iffco.in/API", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "ReactNativeApp/1.0",
    },
    body: JSON.stringify(payload),
  });

  const text = await res.text();

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON from device authorization API");
  }

  if (!res.ok) {
    throw new Error("Device authorization API failed");
  }

  const out1 = data?.output?.OUT_PARAM_1?.toString().trim(); // status
  const out2 = data?.output?.OUT_PARAM_2?.toString().trim(); // message

  if (!out1) {
    throw new Error("Invalid device authorization response");
  }

  if (/ORA-\d+/i.test(out1) || out1.toUpperCase().includes("ERROR")) {
    throw new Error(out1);
  }

  return {
    status: out1,
    message: out2 || "",
    raw: data,
  };
}