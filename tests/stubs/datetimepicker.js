import { Text, TouchableOpacity } from 'react-native';
export default function DateTimePicker({ onChange }) {
  const tomorrow = new Date(Date.now() + 86400000);
  return (
    <TouchableOpacity testID="date-picker" onPress={() => onChange({ type: 'set' }, tomorrow)}>
      <Text>Pick tomorrow</Text>
    </TouchableOpacity>
  );
}
