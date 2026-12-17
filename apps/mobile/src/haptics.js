import * as Haptics from 'expo-haptics';

export async function hapticOpenBox(reducedMotion = false) {
  if (reducedMotion) return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Haptics optional on unsupported devices.
  }
}

export async function hapticMicStart(reducedMotion = false) {
  if (reducedMotion) return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch {
    // Ignore unsupported haptic error.
  }
}

export async function hapticSuccess(reducedMotion = false) {
  if (reducedMotion) return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Ignore unsupported haptic error.
  }
}

export async function hapticNotice(reducedMotion = false) {
  if (reducedMotion) return;
  try {
    await Haptics.selectionAsync();
  } catch {
    // Ignore unsupported haptic error.
  }
}
