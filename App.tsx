import {SafeAreaProvider} from 'react-native-safe-area-context';
import {WeatherScreen} from './src/screens/WeatherScreen';

function App() {
  return (
    <SafeAreaProvider>
      <WeatherScreen />
    </SafeAreaProvider>
  );
}

export default App;
