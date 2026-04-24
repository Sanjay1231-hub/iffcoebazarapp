import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ImageBackground, Platform, Image, ActivityIndicator, TextInput,  KeyboardAvoidingView,
  ScrollView, TouchableWithoutFeedback,  Keyboard } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { API_URL } from "@env";
import LoginUserType from '../Component/LoginUserType';
import { Ionicons  } from '@expo/vector-icons';
import AlertWithIcon from '../Component/AlertWithIcon';
//import { API_TOKEN } from '../.env';
//import { authorizeDeviceForEmployee } from '../Component/authorizeDeviceForEmployee';


const API_TOKEN = 'IEBL0001'; // Move to environment variable in production

const LoginPage = ({ onLogin }) => {
  const [selectedValue, setSelectedValue] = useState('IEBL');
  const [otpLoading, setOtpLoading] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);
  const [mobileNumber, setMobileNumber] = useState('');
  const [otp, setOtp] = useState(''); // State to store OTP input by the user
  const [otpSent, setOtpSent] = useState(false); // State to check if OTP was sent
  const [frBAPassword, setFrBAPassword] = useState(false); // State to check if OTP was sent
  const [loginPassword, setLoginPassword] = useState(''); // State to check if OTP was sent
  const [resendLoading, setResendLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [showPassword, setShowPassword] = useState(false);  
  const [alert, setAlert] = useState({ visible: false, title: "", message: "", type: "" });
  const [checkingSession, setCheckingSession] = useState(true); // 🔹 session check state

  useEffect(() => {
  const checkSession = async () => {
    try {
      const savedUsername = await AsyncStorage.getItem('empPno');
      const savedUserType = await AsyncStorage.getItem('userType');

      if (savedUsername && savedUserType) {
        onLogin(savedUserType);
        return;
      }
    } catch (err) {
      setAlert({
        visible: true,
        title: 'Session Error',
        message: 'Failed to check session.',
        type: 'error'
      });
    } finally {
      setCheckingSession(false);
    }
  };

  checkSession();
}, []);


  // useEffect(() => {
  //   const checkSession = async () => {
  //     try {
  //       const savedUsername = await AsyncStorage.getItem('username');
  //       const savedUserType = await AsyncStorage.getItem('userType');

  //       if (savedUsername && savedUserType) {
  //         if (savedUserType === 'IEBL' || savedUserType === 'OTHERS') {
  //           onLogin();
  //         }
  //         else {
  //            onLogin();
  //         }
  //         return;
  //       }
  //     } catch (err) {
  //       setAlert({ visible: true, title: 'Session Error', message: 'Failed to check session. Please try again.', type: 'error' });
  //     } finally {
  //       setCheckingSession(false);
  //     }
  //   };
  //   checkSession();
  // }, []);

  // Resend OTP timer
  useEffect(() => {
    let timer;
    if (resendTimer > 0) {
      timer = setInterval(() => {
        setResendTimer(prevTime => {
          if (prevTime <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendTimer]);


  const EmployeeTypeChange = (value) => {
    setSelectedValue(value);
    // reset relevant states
    setOtpSent(false);
    setFrBAPassword(false);
    setOtp('');
    setMobileNumber('');
    setLoginPassword('');

  };


  // OTP send function
  const handleSendOtp = async () => {
    if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
      setAlert({ visible: true, title: "Invalid Mobile Number", message: 'Please enter a valid 10-digit mobile number.', type: "warning" });
      return;
    }

    setOtpLoading(true);
    //setPwdLoading(true);
      const postData = {
        token: API_TOKEN,
        apiId: "64",
        inApiParameters: [{ label: "P_MOBILE_NO", value: mobileNumber }]
      };
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ReactNativeApp/1.0',
          'Accept': 'application/json',
        },
        body: JSON.stringify(postData),
      });

      const responseText = await response.text();

      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }

      //const responseText = await response.text();
      //console.log("OTP API RAW:", responseText)
      let result;
      try {
        result = JSON.parse(responseText);
      } catch (parseError) {
        setAlert({
          visible: true,
          title: "Error",
          message: "Failed to parse server response.",
          type: "error",
        });
        return;
      }

      if (!result.output) {
        setAlert({
          visible: true,
          title: "Error",
          message: "Invalid server response format.",
          type: "error",
        });
        return;
      }

      const userData = result.output;

      if (userData.OUT_PARAM_1 === "FAIL" || userData.OUT_PARAM_1 === "0") {
        setAlert({
          visible: true,
          title: "Invalid",
          message: userData.OUT_PARAM_2 || "OTP failed.",
          type: "warning",
        });
        return;
      }
      if (userData.OUT_PARAM_1 === "SUCCESS" || userData.OUT_PARAM_1 === "1") {
        setOtpSent(true);

        setAlert({
          visible: true,
          title: "OTP Sent",
          message: userData.OUT_PARAM_2,
          type: "success",
        });
        return;
      }

      setAlert({
        visible: true,
        title: "Error",
        message: "Unexpected response from the server!",
        type: "error",
      });

    } catch (error) {
      //console.error('Login error:', error);
      setAlert({ visible: true, title: "Error", message: error.message || 'Something went wrong. Please try again later.', type: "error" });

    } finally {
      // if (!setOtpSent) {
      //   setOtpLoading(false);
      // }
        setOtpLoading(false);
        //setPwdLoading(false);
    }
  };

  const handlePasswordLogin = async () => {
    if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
      setAlert({ visible: true, title: "Invalid Mobile Number", message: 'Please enter a valid 10-digit mobile number.', type: "warning" });
      return;
    }

    setFrBAPassword(true);
  };

  const handleResendOtp = async () => {
    if (resendTimer > 0) {
     setAlert({ visible: true, title: 'Wait', message: `Please wait for ${resendTimer} seconds before resending OTP.`, type: 'warning' });
      return;
    }
    setResendLoading(true);
    await handleSendOtp();
    setResendLoading(false);
  };

 const handleSubmitOtpPass = async () => {     
    // 🔹 Determine login type
    const isOtpLogin = otpSent && !frBAPassword;
    const isPasswordLogin = frBAPassword;

    // 🔹 Validation based on login type
    if (isOtpLogin) {
      if (!otp || otp.length !== 4) {
        setAlert({
          visible: true,
          title: "Invalid OTP",
          message: "Please enter valid 4 digit OTP.",
          type: "warning"
        });
        return;
      }
    }

    if (isPasswordLogin) {
      if (!loginPassword) {
        setAlert({
          visible: true,
          title: "Invalid Password",
          message: "Please enter your password.",
          type: "warning"
        });
        return;
      }
    }

    const loginType = isOtpLogin ? "ATT_OTP" : "ATT_PASS";
    const loginValue = isOtpLogin ? otp : loginPassword;

    setOtpLoading(true);
    setPwdLoading(true);
    try {
      const postData = {
        token: API_TOKEN,
        apiId: "65",
        inApiParameters: [
          { label: "P_MOBILE_NO", value: mobileNumber },
          { label: "P_LOGIN_TYPE", value: loginType },   // 🔥 dynamic
          { label: "P_OTP_PASS", value: loginValue },    // 🔥 dynamic
        ]
      };

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ReactNativeApp/1.0',
          'Accept': 'application/json',
        },
        body: JSON.stringify(postData),
      });

      if (!response.ok) {
        throw new Error('Failed to verify OTP, please try again.');
      }

      const responseText = await response.text();
      let loginData;
      try {
        loginData = JSON.parse(responseText);
      } catch (parseError) {
        //console.error('Error parsing the server response:', parseError);
        setAlert({ visible: true, title: "Error", message: "Failed to parse server response.", type: "error" });
        return;
      }

      const frenchiseData = loginData.output;
      //console.log('OTP verification response:', frenchiseData);

      if (Array.isArray(frenchiseData) && frenchiseData.length > 0) {
        const user = frenchiseData[0];
        // ❌ OTP Failed Case
        if (user.P_RESULT === "FAIL") {
          setAlert({
            visible: true,
            title: "OTP Failed",
            message: user.P_RESULT_2 || "Invalid or expired OTP.",
            type: "warning"
          });
          return;
        }

        if (!user.PERSONAL_NO) {
          throw new Error("Login data missing.");
        }

        // If PERSONAL_NO exists → Login Success
        if (user.PERSONAL_NO) { 
          await AsyncStorage.multiSet([
          ['username', String(user.PERSONAL_NO ?? '')],
          ['empPno', String(user.PERSONAL_NO ?? '')],
          ['empname', String(user.O_USER_NAME ?? '')],
          ['officeCode', String(user.O_FSC_CD ?? '')],
          ['departmentName', String(user.O_DEPT_N ?? '')],
          ['stateCd', String(user.O_STATE_ ?? '')],
          ['mobilleNo', String(user.O_MOBILE ?? '')],
          ['userEmail', String(user.O_EMAIL ?? '')],
          ['userOfficeEmail', String(user.OFFICE_EMAIL_ID ?? '')],
          ['empGrade', String(user.O_GRADE_ ?? '')],
          ['storeUnit', String(user.O_UNIT_N ?? '')],
          ['userDesig', String(user.O_USER_D ?? '')],
          ['empRole', String(user.O_EMP_RO ?? '')],
          ['empStateName', String(user.STATE_NAME ?? '')],
          ['empStoreName', String(user.STORE_NAME ?? '')],
          ['empAccountNo', String(user.ACCOUNT_NO ?? '')],
          ['empBankName', String(user.BANK_NAME ?? '')],
          ['empBankIFSC', String(user.IFSC_CODE ?? '')],
          ['empBloodGroup', String(user.BLOOD_GROUP ?? '')],
          ['serverTime', String(user.SERVER_TIME ?? '')],
          ['userType', selectedValue],
        ]);

          setOtp('');
          onLogin();
          return;
        }
      }
     
      setAlert({
        visible: true,
        title: "Invalid OTP",
        message: "OTP verification failed.",
        type: "warning"
      });
    } catch (error) {
      setAlert({ visible: true, title: "Error", message: error.message || 'Something went wrong. Please try again later.', type: "error" });

    } finally {
      setOtpLoading(false);
      setPwdLoading(false);
    }
  };

  if (checkingSession) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
        <ActivityIndicator size="large" color="#faa11d" />
        <Text style={{ marginTop: 10 }}>Checking session...</Text>
      </View>
    );
  }

  const handleBackToMobile = () => {
    setOtpSent(false);
    setFrBAPassword(false);
    setOtp('');
    setLoginPassword('');
    setResendTimer(0);
    setOtpLoading(false);
    setPwdLoading(false);
    setAlert({ visible: false, title: '', message: '', type: '' });
  };

  return (
  <ImageBackground
    source={require('../assets/LoginBG02.png')}
    style={{ flex: 1 }}
  >
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled"
        >
           <View style={styles.container}>
            <View style={styles.ImageContainer}>
              <Image
                style={styles.image}
                source={require('../assets/iffco-logo.png')}
              />
              <Text style={styles.title}>Welcome To</Text>
              <Text style={styles.title1}>IeBL Attendance</Text>
            </View>

            <View style={{ marginBottom: 10, width: '100%' }}>
              <LoginUserType selectedValue={selectedValue} onValueChange={EmployeeTypeChange} />
            </View>

            {(selectedValue === 'IEBL' || selectedValue === 'OTHERS') && !otpSent && !frBAPassword &&(
            <>
            <View style={styles.mobileInputContainer}>
              <Ionicons name="call-outline" size={20} color="#a3a3a3" style={styles.icon} />
              <TextInput
                style={styles.inputWithIcon}
                placeholder="Mobile Number"
                keyboardType="phone-pad"
                maxLength={10}
                value={mobileNumber}
                //onChangeText={(text) => setMobileNumber(text)}
                onChangeText={(text) => setMobileNumber(text.replace(/[^0-9]/g, ''))}
                placeholderTextColor="#a3a3a3"
              />
            </View>

            <View style={styles.rowButtonsContainer}>
              <TouchableOpacity
                style={[styles.rowButton, { flex: 0.4, marginRight: 5 }]}
                onPress={handleSendOtp}
                disabled={otpLoading || mobileNumber.length !== 10}
              >
                {otpLoading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.loginButtonText}>Send OTP</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.rowButton, { flex: 0.6, marginLeft: 1 }]}
                onPress={handlePasswordLogin}
                disabled={pwdLoading || mobileNumber.length !== 10}
              >
                {pwdLoading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.loginButtonText}>Enter Password</Text>
                )}
              </TouchableOpacity>
            </View>

            {/* Resend OTP button */}
            {otpSent && resendTimer === 0 && (
              <TouchableOpacity
                style={styles.resendButton}
                onPress={handleResendOtp}
                //disabled={resendLoading}
                disabled={resendLoading || mobileNumber.length !== 10}
              >
                {resendLoading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.resendButtonText}>Resend OTP</Text>
                )}
              </TouchableOpacity>
            )}

            {otpSent && resendTimer > 0 && (
              <Text style={styles.timerText}>Wait for {resendTimer} seconds to resend OTP</Text>
            )}
          </>
        )}

        
        {(selectedValue === 'IEBL' || selectedValue === 'OTHERS') && otpSent && (
          <>
            <TextInput
              style={styles.input}
              placeholder="Enter OTP"
              keyboardType="numeric"
              maxLength={4}
              value={otp}
              onChangeText={(text) => setOtp(text)} // Updating OTP state
              placeholderTextColor="#a3a3a3"
            />

            {/* Verify OTP Button */}
            <TouchableOpacity
              style={styles.loginButton}
              onPress={handleSubmitOtpPass}
              disabled={otpLoading || mobileNumber.length !== 10}
            >
              {otpLoading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.loginButtonText}>Verify OTP</Text>
              )}
            </TouchableOpacity>

            {/* Reload OTP Button */}
            <TouchableOpacity
              //style={styles.resendButton}
              onPress={handleResendOtp} // Call your OTP resend function
              disabled={otpLoading || mobileNumber.length !== 10}
            >
              <Text style={styles.reloadButtonText}>Resend OTP</Text>
            </TouchableOpacity>
          </>
        )}

         {(selectedValue === 'IEBL' || selectedValue === 'OTHERS') && frBAPassword && (
          <>


             <View style={styles.passinputContainer}>
                <Ionicons name="lock-closed-outline" size={20} color="#555" style={styles.passicon} />

                <TextInput
                  style={styles.passinput}
                  placeholder="Enter Password"
                  placeholderTextColor="#a3a3a3"
                  secureTextEntry={!showPassword}
                  value={loginPassword}
                  onChangeText={(text) => setLoginPassword(text)}
                />

                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  <Ionicons
                    name={showPassword ? "eye-outline" : "eye-off-outline"}
                    size={20}
                    color="#555"
                    style={styles.passicon}
                  />
                </TouchableOpacity>
              </View>

            <TouchableOpacity
              style={styles.loginButton}
              //onPress={handleLoginWithPassword}
              onPress={handleSubmitOtpPass}
              disabled={otpLoading}
            >
              {otpLoading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.loginButtonText}>Login with Password</Text>
              )}
            </TouchableOpacity>
          </>
        )}


        {((selectedValue === 'IEBL' || selectedValue === 'OTHERS') && (otpSent || frBAPassword)) && (
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBackToMobile}
          >
            <Ionicons name="arrow-back" size={18} color="#f7fbff" />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>
        )}


            {/* Reusable Custom Alert */}
            <AlertWithIcon
              visible={alert.visible}
              title={alert.title}
              message={alert.message}
              type={alert.type}
              onClose={() => setAlert({ ...alert, visible: false })}
            />
          </View>
          
          <View style={styles.versioncontainer}>
            <Text style={styles.versionText}>App Version: {Constants.expoConfig.version}</Text>
          </View>
        </ScrollView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  </ImageBackground>
);


};

const styles = StyleSheet.create({
  backgroundImage: { flex: 1, resizeMode: 'cover', justifyContent: 'center', alignItems: 'center' },
  ImageContainer: { alignItems: 'center', justifyContent: 'center'  },

  reloadButtonText: { color: '#ffffff', fontSize: 14, letterSpacing: 0.3, fontWeight: '400', paddingVertical: 8  },

  image: { width: 100, height: 40, resizeMode: 'contain' },
  container: { width: '75%', backgroundColor: 'rgba(0, 0, 0, 0.10)', paddingVertical: 20, paddingHorizontal: 20,borderRadius: 12, alignItems: 'center', alignSelf: 'center', marginBottom: 55, minHeight: 300 },
  versioncontainer: { position: 'absolute', bottom: 4, alignSelf: 'center'  },
  versionText: { fontSize: 13, letterSpacing: 0.25, color: '#fff' },
  title: { fontSize: 36, letterSpacing: 0.3,  color: '#faa11d', fontWeight: '700', textShadowColor: '#838383ff', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4, textAlign: 'center'  },
  title1: { fontSize: 30, letterSpacing: 0.2, color: '#ffffff', fontWeight: '700', textShadowColor: '#696969ff', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 6, textAlign: 'center', marginBottom: 40  },
  input: { width: '100%', height: 40, backgroundColor: '#fff', borderRadius: 4, paddingHorizontal: 10, marginBottom: 10, shadowColor: '#000', color: '#000000', backgroundColor: '#FFFFFF', shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.3,  shadowRadius: 4, elevation: 5,  fontFamily: 'sans-serif', },

  mobileInputContainer: { flexDirection: 'row', alignItems: 'center',  marginBottom: 10, borderRadius: 4, backgroundColor: '#fff', height: 40, width: '100%',
        paddingHorizontal: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.3, shadowRadius: 4,  elevation: 5 },

  icon: { marginRight: 10  },
  inputWithIcon: { width: '100%', height: 40 },
  loginButton: {
    width: '100%',
    minHeight: 40,
    lineHeight: 22,
    backgroundColor: '#faa11d',
    borderRadius: 5,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    paddingBottom: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    letterSpacing: 0.3,
  },
  // Add styles for the resend OTP button and timer text
  resendButton: {
    width: '100%',
    height: 40,
    backgroundColor: '#8b8b8c',
    padding: 8,
    borderRadius: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  resendButtonText: {
    color: '#ffffff',
    textAlign: 'center',
    fontSize: 16,
    letterSpacing: 0.3,
    fontFamily: 'sans-serif',
  },
  timerText: {
    color: '#fff',
    textAlign: 'center',
  },
  rowButtonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },

  rowButton: {
    flex: 1,
    height: 40,
    backgroundColor: '#faa11d',
    borderRadius: 5,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    paddingBottom: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
   passinputContainer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',      // centers icon & input vertically
    backgroundColor: '#fff',
    borderRadius: 5,
    paddingHorizontal: 10,
    marginBottom: 10,
    height: 40,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  passicon: {
    marginRight: 8,
    color: '#a3a3a3'
  },
  passinput: {
   flex: 1,                   // take full available width
    height: '100%',
    color: '#000',
    fontFamily: 'sans-serif',
    paddingVertical: 0,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    //marginBottom: 12,
    paddingVertical: 4,
  },
  backButtonText: {
    marginLeft: 6,
    fontSize: 15,
    color: '#fdfeff',
    fontWeight: '600',
  },

});

export default LoginPage;
