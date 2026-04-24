export default {
  expo: {    
    name: "IeBL Attendance",
    slug: "ebazarattendance",
    scheme: "exp+ebazarattendance",
    version: "1.0.1",
    owner: "ebazartesting",
    icon: "./assets/icon01.png",
    entryPoint: "./App.js",
    userInterfaceStyle: "light",   
    newArchEnabled: true, 
    // --- JavaScript Engine Configuration (Disabling Hermes) ---
    // This top-level setting applies to both platforms
    // and is crucial for EAS build to respect the change.
    jsEngine: "jsc", 
    hermes: false,
    
    // --- Splash Screen ---
    splash: {
      image: "./assets/splash.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff",
    },

    // --- Plugins ---
    plugins: [
      "./plugins/withHermesFix.js",
      "expo-dev-client",
      "expo-notifications",
      "expo-font",   
      "expo-secure-store",  
      // "expo-camera",
      // {
      //   "cameraPermission": "Allow IeBL Attendance to access your camera for face registration and attendance."
      // }     
    ], 

    // --- Updates and Runtime ---
    runtimeVersion: {
      policy: "appVersion"
    },
    updates: {
     // url: "https://u.expo.dev/bfc3c00c-a692-4938-88e2-d2bbe4aff7a6",
      url: "https://u.expo.dev/918841fb-b3b1-4edb-a2aa-2435c64c2688",
      enabled: true,
      checkAutomatically: "ON_LOAD",
      fallbackToCacheTimeout: 0,
    },

    // --- iOS Configuration ---
    ios: {
      usesAppleSignIn: true,
      supportsTablet: true,
      bundleIdentifier: "com.iffcoebazar.attendance",
      buildNumber: "1.0.1",
      infoPlist: {
        NSLocationWhenInUseUsageDescription: "We need your location to show nearby places",
        NSLocationAlwaysUsageDescription: "We need your location for continuous tracking",
        NSCameraUsageDescription: "Camera required for liveness verification",
        UIBackgroundModes: ["remote-notification"],
        NSMicrophoneUsageDescription: "This app needs access to your microphone for voice recognition.",
      },
    },

    // --- Android Configuration ---
    android: {
      // Build Settings
      compileSdkVersion: 35,
      targetSdkVersion: 35,
      minSdkVersion: 24,
      versionCode: 8,
      package: "com.iffcoebazar.attendance",
      // **NOTE:** You don't need to repeat jsEngine/hermes here since it's set at the top level, 
      // but keeping it for redundancy doesn't hurt.
      jsEngine: "jsc", // Redundant but explicit confirmation
      hermes: false,   // Redundant but explicit confirmation

     
      permissions: [
        "INTERNET",        
        "POST_NOTIFICATIONS",
        "VIBRATE",
        "CAMERA",      
        "ACCESS_FINE_LOCATION",
      ],
      blockedPermissions: [
        "android.permission.READ_MEDIA_IMAGES",
        "android.permission.READ_MEDIA_VIDEO",
        "android.permission.RECORD_AUDIO"
      ],
      hardwareAccelerated: true,

      webView: {
        geolocationEnabled: true
      },

      // Icons and Notifications
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff",
      },
      useNextNotificationsApi: true,
      googleServicesFile: "./google-services.json",
      notification: {
        icon: "./assets/notification-icon.png",
        color: "#008000",
        channelId: "default",
      },

      // Build Optimization
      enableProguardInReleaseBuilds: true,
      enableShrinkResourcesInReleaseBuilds: true,
      enableEdgeToEdge: true,
      allowBackup: false,
    },

    // --- Web Configuration ---
    web: {
      favicon: "./assets/favicon.png",
      bundler: "metro",
    },

    // --- Extra Configuration ---
    extra: {
      apiUrl: process.env.API_URL || 'https://ebazarapi.iffco.in/API',
      faceKey: process.env.FACE_KEY,
      faceSecret: process.env.FACE_SECRET,
      eas: {
        // projectId: "bfc3c00c-a692-4938-88e2-d2bbe4aff7a6"
        projectId: "918841fb-b3b1-4edb-a2aa-2435c64c2688"
      },
    //   {
    //     "faceset_token": "c10e52b9153811476f0560476d550037",
    //     "time_used": 157,
    //     "face_count": 0,
    //     "face_added": 0,
    //     "request_id": "1775557921,263c5f46-36c5-4e29-8fe1-5f144906fb89",
    //     "outer_id": "IFFCO_ATTENDANCE",
    //     "failure_detail": []
    // }
    },
    // --- Doctor Configuration ---
    doctor: {
      reactNativeDirectoryCheck: {
        listUnknownPackages: false
      }
    }
  }
};