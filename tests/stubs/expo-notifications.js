// The phone's side of notifications; tests change `phone`
export const phone = {};
export const resetPhone = () => Object.assign(phone, { status: 'undetermined', canAskAgain: true, answer: 'granted', asked: 0, channels: [], handler: null, lastTap: null, tapListeners: [] });
resetPhone();
export const AndroidImportance = { MAX: 5, DEFAULT: 3 };
export const setNotificationHandler = (handler) => { phone.handler = handler; };
export const setNotificationChannelAsync = async (id) => { phone.channels.push(id); };
export const getPermissionsAsync = async () => ({ status: phone.status, canAskAgain: phone.canAskAgain });
export const requestPermissionsAsync = async () => { phone.asked += 1; phone.status = phone.answer; return { status: phone.status, canAskAgain: phone.canAskAgain }; };
export const getExpoPushTokenAsync = async () => ({ data: 'ExponentPushToken[test]' });
export const getLastNotificationResponse = () => phone.lastTap;
export const clearLastNotificationResponse = () => { phone.lastTap = null; };
export const addNotificationResponseReceivedListener = (listener) => { phone.tapListeners.push(listener); return { remove() {} }; };
