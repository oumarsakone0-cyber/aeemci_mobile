import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

export default function BibliothequeScreen() {
  const url='https://sogetrag.com/api/bibliotheque.php'
  const [data,setData]=useState<any[]|null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const handleBibliothequeData = (data: any) => {
    console.log('Bibliotheque data:', data);
    setData(data);
  };
  
  useEffect(() => {
  const fetchData = async () => {
    try {
      const randomValue = Math.random();
      const response = await fetch(`${url}?action=books&_=${randomValue}`);
      const data = await response.json();

      console.log("Réponse API :", data);

      if (data.success) {
        setData(data.data);
      } else {
        console.error("Failed to load bibliotheque data");
      }
    } catch (error) {
      console.error("Error fetching bibliotheque data:", error);
    }
  };

  fetchData();
}, []);


  

  
  return (
    <ScrollView>
      <View style={styles.container}>
      <Text style={styles.title}>Bibliotheque AEEMCI</Text>
    </View>
     <View style={styles.container}>

        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder='rechercher un livre'
          style={styles.input}>
          
        </TextInput>
     </View>
      <View style={styles.container}>
        {data ? (
          <View >
            {data
              .filter((item) =>
                item.titre.toLowerCase().includes(searchQuery.toLowerCase() )
              )
              .map((item) => (
                <View key={item.id} style={{ marginBottom: 16 }}>
                  <Text style={{ fontSize: 16, fontWeight: 'bold' }}>{item.titre}</Text>
                  <Text>Auteur: {item.author}</Text>
                  <Text>Année: {item.year}</Text>
                </View>
              ))}
          </View>
        ) : (
          <Text>Loading bibliotheque data...</Text>
        )}
     </View>
    </ScrollView>
    
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ecf0f1',
    padding: 16,
  },
  title:{
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
    backgroundColor: '#18d12aff',
    color: 'white',
    padding: 10,
    borderRadius: 8,
    justifyContent: 'space-around',
    textAlign: 'center',
  },
  input:{
    height: 40,
    borderColor: 'gray',
    borderWidth: 1,
    paddingHorizontal: 8,
    width: '100%',
    marginTop: 16,
  },
});