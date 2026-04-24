import { setStatusBarTranslucent, setStatusBarStyle } from 'expo-status-bar';
import 'react-native-gesture-handler';
import { AppState, TouchableWithoutFeedback, Keyboard, TouchableOpacity, Platform, View, Text, StatusBar, Button, Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import React, { useState, useCallback, useEffect, useRef } from 'react';
import Constants from 'expo-constants';
import { API_URL } from "@env";
import AppNavigator from './AppNavigator';
import LoginPage from './Screens/LoginPage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AlertWithIcon from './Component/AlertWithIcon';
import CheckAppUpdate from './Component/CheckAppUpdate';

const AUTO_LOGOUT_TIME = 40 * 60 * 1000; // 40 minutes
const TOKEN_STORAGE_KEY = 'ExponentPushToken[p1hZtFJkkse7DWBFkO_9rI]';
//const LOGIN_SENT_KEY = 'LOGIN_DETAILS_SENT';


// --- Safe native module imports ---
let NotificationsModule, DeviceModule;
try {
  NotificationsModule = require('expo-notifications');
  DeviceModule = require('expo-device');
} catch (e) {
  NotificationsModule = null;
  DeviceModule = null;
}

const App = () => { 
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userType, setUserType] = useState(null);
  const [expoPushToken, setExpoPushToken] = useState(null);
  //const [expoPushToken, setExpoPushToken] = useState('ExponentPushToken[p1hZtFJkkse7DWBFkO_8rI]');// expo update notification token

  const logoutTimer = useRef(null);
  const appState = useRef(AppState.currentState);
    const [alert, setAlert] = useState({ visible: false, title: "", message: "", type: "" });


  const handleLogout = useCallback(async () => {
    try {
      await AsyncStorage.clear(); // Clears all data from AsyncStorage
      //console.log('AsyncStorage cleared. User logged out.');  
      setIsLoggedIn(false);
      setUserType(null); 
  
    } catch (error) {
      //console.error('Error during logout:', error);
      //Alert.alert('Logout Failed', 'Something went wrong while logging out.');
    }
  }, []);

  // Function to reset logout timer
  const resetTimer = useCallback(() => {
    if (logoutTimer.current) clearTimeout(logoutTimer.current);
    logoutTimer.current = setTimeout(handleLogout, AUTO_LOGOUT_TIME);
    //console.log('Timer reset'); // Debugging log
  }, [handleLogout]);

  // Function to handle login
  const handleLogin = useCallback(async (type) => {
      // Store logged-in username and user type
    const storedUsername = await AsyncStorage.getItem('username');
    if (!storedUsername) return; // Make sure username exists
   
    setUserType(type);
    setIsLoggedIn(true);
    resetTimer(); // Reset the logout timer on login

    // Save token only after login is confirmed
    // Alert.alert("expo token while saving", expoPushToken);
    if (expoPushToken) {
      await saveTokenToBackend(expoPushToken);
    }

    await saveLoginDetailsToBackend();



  }, [expoPushToken, resetTimer]);

  
  useEffect(() => {
    if (Platform.OS === 'android') {
      setStatusBarTranslucent(true);
    }
    setStatusBarStyle('dark');
  }, []);

  // Detect app going to background & logout
  useEffect(() => {
    const handleAppStateChange = (nextAppState) => {
      if (appState.current.match(/active/) && nextAppState === 'background') {
        //console.log('App went to background.');
        logoutTimer.current = setTimeout(() => {
          if (AppState.currentState === 'background') {
            //console.log('Logging out due to background state.');
            handleLogout();
          }
        }, 60000); // 60 seconds delay before logout
      } else if (nextAppState === 'active') {
        //console.log('App came back to foreground. Resetting timer.');
        if (logoutTimer.current) clearTimeout(logoutTimer.current);
        resetTimer();
      }
      appState.current = nextAppState;
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
      if (logoutTimer.current) clearTimeout(logoutTimer.current);
    };
  }, [handleLogout, resetTimer]);

  

  // put this near the top of your file (only once)
// ensure NotificationsModule exists before calling this
if (NotificationsModule) {
  NotificationsModule.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

useEffect(() => {
  let notifListener = null;
  let responseListener = null;
  // guard to avoid scheduling -> receive -> schedule infinite loop
  const foregroundNotificationGuard = { showing: false };

  const registerPush = async () => {
    if (!NotificationsModule || !DeviceModule || !DeviceModule.isDevice) {
      //console.log('Push notifications skipped in Expo Go or simulator');
      return;
    }

    try {
      // ask permission
      const { status: existingStatus } = await NotificationsModule.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await NotificationsModule.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== 'granted') {
        //console.log('Push permission not granted');
        return;
      }

      // get token
      const token = (await NotificationsModule.getExpoPushTokenAsync()).data;      
      //console.log('Expo Push Token:', token);
      setExpoPushToken(token);
      //await saveTokenToBackend(token);

      // Android channel
       if (Platform.OS === 'android') {
          // Notifications.setNotificationChannelAsync('default', {
          //   name: 'Default',
          //   importance: Notifications.AndroidImportance.MAX,
          //   sound: 'default', // 👈 ensures sound plays
          //   vibrationPattern: [0, 250, 250, 250],
          //   lightColor: '#FF231F7C',
          // });


/////// code changed on 29/01/2026

          NotificationsModule.setNotificationChannelAsync('default', {
            name: 'Default',
            importance: NotificationsModule.AndroidImportance.MAX,
            sound: 'default',
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#FF231F7C',
          });
        }

      // foreground: show a system notification (but avoid loop)
      notifListener = NotificationsModule.addNotificationReceivedListener(async (notif) => {
        try {
          //console.log('Received notification (foreground):', notif);

          // if we just scheduled a local notification, skip to avoid loop
          if (foregroundNotificationGuard.showing) {
            // reset the guard and skip
            foregroundNotificationGuard.showing = false;
            return;
          }

          // set guard so the immediate local notification we schedule does not re-enter this block
          foregroundNotificationGuard.showing = true;

          // schedule a local notification to present immediately (replacement for presentNotificationAsync)
          await NotificationsModule.scheduleNotificationAsync({
            content: {
              title: notif.request.content.title ?? 'Notification',
              body: notif.request.content.body ?? '',
              data: notif.request.content.data ?? {},
            },
            trigger: null, // present immediately
          });
        } catch (err) {
          //console.warn('Error while presenting foreground notification', err);
          // make sure guard is reset to avoid blocking future notifications
          foregroundNotificationGuard.showing = false;
        }
      });

      // tap on notification: handle navigation
     responseListener = NotificationsModule.addNotificationResponseReceivedListener((response) => {
        try {
          //console.log('User tapped notification:', response);

          const screen = response.notification.request.content.data?.screen;

          if (screen && AppNavigator.navigationRef?.current) {
            AppNavigator.navigationRef.current.navigate(screen);
          }
        } catch (navErr) {
          //console.warn('Navigation on notification tap failed', navErr);
        }
      });

    } catch (e) {
      //console.warn('registerPush error', e);
    }
  };

  registerPush();

  // cleanup
  return () => {
    try {
      if (notifListener?.remove) notifListener.remove();
      else if (notifListener) NotificationsModule.removeNotificationSubscription(notifListener);
    } catch (e) {}
    try {
      if (responseListener?.remove) responseListener.remove();
      else if (responseListener) NotificationsModule.removeNotificationSubscription(responseListener);
    } catch (e) {}
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, []);

  useEffect(() => {
    const restoreSessionAndSyncToken = async () => {
      const storedUser = await AsyncStorage.getItem('username');

      //Alert.alert("expotoken is", expoPushToken);

      if (storedUser && expoPushToken) {
        setIsLoggedIn(true);
        await saveTokenToBackend(expoPushToken);
      }
    };

    restoreSessionAndSyncToken();
  }, [expoPushToken]);


  const saveTokenToBackend = async (token) => {
    
    if (!token) return;

    // const loggedUser = await AsyncStorage.getItem('username');
    // if (!loggedUser) {
    //   setTimeout(() => saveTokenToBackend(token), 2000);
    //   return;
    // }
     const appId = Constants.expoConfig.android?.package;

    const loggedUser = await AsyncStorage.getItem('username');
    if (!loggedUser) return;

    try {
      //const lastToken = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
      //if (lastToken === token) return; // Already sent

      const payload = {
        inApiParameters: [
          { label: 'P_PERSONAL_NO', value: loggedUser },
          { label: 'P_DEVICE_TOKEN', value: token },
          { label: 'P_DEVICE_TYPE', value: Platform.OS === 'android' ? 'ANDROID' : 'IOS' },
          { label: 'P_APP_CD', value: appId },
        ],
        apiId: '50',
        token: 'IEBL0001',
      };     

      // Alert.alert("Save Expo token payload:", JSON.stringify(payload));

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ReactNativeApp/1.0',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) throw new Error(`Server returned: ${response.status}`);
      //  const text = await response.text();
      //           let result;
      //           try {
      //               result = JSON.parse(text);
      //           } catch {
      //               throw new Error("Invalid JSON in server response");
      //           }

      //            // ✅ Oracle OUT_PARAM_1 handling
      //           const out = result.output?.OUT_PARAM_1;
      //           if (out) {
      //               const outVal = out.toString().trim();

      //               if (/ORA-\d+/i.test(outVal) || outVal.toUpperCase().includes("ERROR")) {
      //               // 🚨 stop immediately if Oracle error
      //               setAlert({
      //                   visible: true,
      //                   title: "Error",
      //                   message: outVal,
      //                   type: "error",
      //               });
      //               return;
      //               }
      //           } else {
      //               throw new Error("Unexpected server response");
      //           }

      await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch (error) {
      //console.log('Error saving token:', error);
    }
  };

  const saveLoginDetailsToBackend = async () => {
    try {
        // 🔹 Get required values     
      const personalNo = await AsyncStorage.getItem('username');
       if (!personalNo) {
        setAlert({
          visible: true,
          title: "Session Expired",
          message: "Please login again",
          type: "error"
        });
        return;
      }
      const storeCode = await AsyncStorage.getItem('officeCode');
      const mobileNo = await AsyncStorage.getItem('mobilleNo');

      if (!storeCode || !personalNo) return;     

        // // Prevent duplicate API call
      // const alreadySent = await AsyncStorage.getItem(LOGIN_SENT_KEY);
      // if (alreadySent === 'YES') return;

      const appVersion = Constants.expoConfig?.version ?? '1.0.0';
      const appId = Constants.expoConfig.android?.package;
      const appVersionCode = Constants.expoConfig?.android?.versionCode?.toString() ?? '1';

      const payload = {
        apiId: '55',
        token: 'IEBL0001',
        inApiParameters: [
          { label: 'P_STORE_CD', value: storeCode },
          { label: 'P_NO', value: personalNo },
          { label: 'P_PLATFORM', value: Platform.OS.toUpperCase() },
          { label: 'P_MOBILE_NO', value: mobileNo || '' },
          { label: 'P_APP_VERSION', value: appVersion },
          { label: 'P_APP_VERSION_CD', value: appVersionCode },
          //{ label: 'P_APP_CD', value: "EBAPP03" },
          { label: 'P_APP_CD', value: appId },
          { label: 'P_STATUS', value: "S" },
          { label: 'P_LOGIN_LOG', value: "Login Successfully" },
        ],
      };

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

       // //  Mark as sent
      // await AsyncStorage.setItem(LOGIN_SENT_KEY, 'YES');
      //console.log('Token successfully saved:', token);
    } catch (error) {
      // keep silent in production
      if (__DEV__) {
        console.log('Login save error:', error);
      }
    }
  };




  return (
    
    <SafeAreaProvider>
      <TouchableWithoutFeedback onPress={() => { Keyboard.dismiss(); resetTimer(); }}>
        <View style={{ flex: 1 }}>
          {!isLoggedIn ? (
            <LoginPage onLogin={handleLogin} />
          ) : (
            <TouchableOpacity activeOpacity={1} style={{ flex: 1 }} onPress={resetTimer}>
              <AppNavigator onLogout={handleLogout} userType={userType} />
            </TouchableOpacity>
          )}
      
          {/* <CheckAppUpdate /> */}

          <AlertWithIcon
            visible={alert.visible}
            title={alert.title}
            message={alert.message}
            type={alert.type}
            onClose={() => setAlert({ ...alert, visible: false })}
          />
        </View>
      </TouchableWithoutFeedback>
    </SafeAreaProvider>

  );
};

export default App;