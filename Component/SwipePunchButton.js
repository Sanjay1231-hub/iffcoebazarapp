import React, { useRef } from "react";
import { View, Text, StyleSheet, Animated, PanResponder } from "react-native";

const SwipePunchButton = ({ onSwipeSuccess, title }) => {

  const pan = useRef(new Animated.ValueXY()).current;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: () => true,

      onPanResponderMove: (evt, gesture) => {
        if (gesture.dx > 0 && gesture.dx <= 250) {
          pan.x.setValue(gesture.dx);
        }
      },

      onPanResponderRelease: (evt, gesture) => {

        if (gesture.dx > 200) {

          Animated.timing(pan.x, {
            toValue: 250,
            duration: 200,
            useNativeDriver: false,
          }).start(() => {
            onSwipeSuccess();
            pan.setValue({ x: 0, y: 0 });
          });

        } else {

          Animated.spring(pan.x, {
            toValue: 0,
            useNativeDriver: false,
          }).start();

        }

      },
    })
  ).current;

  return (
    <View style={styles.container}>

      <Text style={styles.text}>{title}</Text>

      <Animated.View
        {...panResponder.panHandlers}
        style={[styles.swipeButton, { transform: [{ translateX: pan.x }] }]}
      >
        <Text style={styles.arrow}>➜</Text>
      </Animated.View>

    </View>
  );
};

export default SwipePunchButton;

const styles = StyleSheet.create({

  container: {
    width: "90%",
    height: 60,
    backgroundColor: "#E5E7EB",
    borderRadius: 40,
    justifyContent: "center",
    alignSelf: "center",
    overflow: "hidden",
    elevation: 3,
  },

  text: {
    position: "absolute",
    alignSelf: "center",
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },

  swipeButton: {
    width: 60,
    height: 60,
    backgroundColor: "#16A34A",
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
     elevation: 3,
  },

  arrow: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "bold",
  },

});