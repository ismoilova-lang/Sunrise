import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ChatApp } from './src/chat/ChatApp';

function App() {
  return (
    <SafeAreaProvider>
      <ChatApp />
    </SafeAreaProvider>
  );
}

export default App;
