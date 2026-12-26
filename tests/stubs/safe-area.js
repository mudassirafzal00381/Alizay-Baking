import { View } from 'react-native';
export const SafeAreaView = ({ edges, ...props }) => <View {...props} />;
export const SafeAreaProvider = ({ children }) => children;
export const useSafeAreaInsets = () => ({ top: 0, bottom: 0, left: 0, right: 0 });
