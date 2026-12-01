import LottieView, {AnimationObject} from 'lottie-react-native';
import {StyleSheet} from 'react-native';
import {WEATHER_ANIMATIONS} from '../animations';
import {WeatherKind} from '../types';

type Props = {
  kind: WeatherKind;
  size?: number;
};

export function WeatherGlyph({kind, size = 180}: Props) {
  return (
    <LottieView
      key={kind}
      source={WEATHER_ANIMATIONS[kind] as AnimationObject}
      autoPlay
      loop
      style={[styles.animation, {width: size, height: size}]}
    />
  );
}

const styles = StyleSheet.create({
  animation: {
    backgroundColor: 'transparent',
  },
});
