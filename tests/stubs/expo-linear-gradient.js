import { View } from 'react-native';
// A real background, so that the crawler knows that it cannot measure the letters on it
export const LinearGradient = ({ colors, start, end, locations, style, ...props }) => <View {...props} style={[style, { backgroundImage: `linear-gradient(${colors.join()})` }]} />;
