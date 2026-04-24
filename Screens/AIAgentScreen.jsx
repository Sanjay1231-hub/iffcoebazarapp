import React, { useState } from "react";
import { View, TextInput, Button, Text, StyleSheet, FlatList } from "react-native";
//import axios from "axios";

export default function AIAgentScreen() {
  const [input, setInput] = useState("");
  const [tasks, setTasks] = useState([]);

  const handleSubmit = async () => {
    try {
      // const res = await axios.post("http://YOUR_IP:5000/api/ai/schedule", {
      //   text: input
      // });
      const postData = {
        token: 'IEBL0001',
        apiId: '59',
        inApiParameters: [{ label: 'P_EMPLOYEE_ID', value: loggedUser }]
      };

      const res = await fetch(API_URL, {
              method: 'POST',
               headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'ReactNativeApp/1.0',
                'Accept': 'application/json',
              },
              body: JSON.stringify(postData)
            });

      setTasks(prev => [res.data, ...prev]);
      setInput("");
    } catch (err) {
      console.log(err);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>AI Scheduler</Text>

      <TextInput
        style={styles.input}
        placeholder="Type: Schedule meeting tomorrow 3 PM"
        value={input}
        onChangeText={setInput}
      />

      <Button title="Submit" onPress={handleSubmit} />

      <FlatList
        data={tasks}
        keyExtractor={(item, index) => index.toString()}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text>{item.title}</Text>
            <Text>{item.datetime}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  title: { fontSize: 20, fontWeight: "bold", marginBottom: 10 },
  input: {
    borderWidth: 1,
    padding: 10,
    marginBottom: 10,
    borderRadius: 8
  },
  card: {
    padding: 10,
    backgroundColor: "#eee",
    marginTop: 10,
    borderRadius: 8
  }
});