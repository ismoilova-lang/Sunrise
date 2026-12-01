import {useState} from 'react';
import {Image, LayoutChangeEvent, Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import forest from '../assets/forest-mist.jpg';

type Props = {
  visible: boolean;
  title: string;
  body: string;
  onRetry: () => void;
  onClose: () => void;
};

export function NoticeCard({visible, title, body, onRetry, onClose}: Props) {
  const [frame, setFrame] = useState({width: 0, height: 0});

  const onFrame = (event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    if (width !== frame.width || height !== frame.height) {
      setFrame({width, height});
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}>
      <View style={styles.backdrop} onLayout={onFrame}>
        <Image source={forest} resizeMode="cover" style={[styles.photo, frame]} />
        <View style={[styles.shade, frame]} />
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          <Pressable style={styles.primary} onPress={onRetry}>
            <Text style={styles.primaryText}>Повторить</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={onClose}>
            <Text style={styles.secondaryText}>Закрыть</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
    overflow: 'hidden',
  },
  photo: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  shade: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: 'rgba(8, 16, 12, 0.28)',
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 18,
    zIndex: 1,
  },
  title: {
    color: '#1A1A1A',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  body: {
    color: '#3C3C3C',
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 20,
  },
  primary: {
    backgroundColor: '#1A1A1A',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondary: {
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E4E6EA',
    paddingVertical: 13,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  secondaryText: {
    color: '#1A1A1A',
    fontSize: 16,
    fontWeight: '600',
  },
});
