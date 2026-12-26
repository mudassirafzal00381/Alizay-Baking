export const control = { result: { canceled: true, assets: null } };
const granted = async () => ({ status: 'granted' });
export const requestMediaLibraryPermissionsAsync = granted;
export const requestCameraPermissionsAsync = granted;
export const launchImageLibraryAsync = async () => control.result;
export const launchCameraAsync = async () => control.result;
