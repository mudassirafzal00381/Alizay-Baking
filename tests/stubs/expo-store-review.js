export const control = { asked: 0, available: true };
export const hasAction = async () => control.available;
export const requestReview = async () => { control.asked += 1; };
