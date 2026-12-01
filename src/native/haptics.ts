import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

let enabled = true;
export function setHapticsEnabled(v: boolean) {
  enabled = v;
}
const native = Capacitor.isNativePlatform();

export function tap() {
  if (enabled && native) Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
}
export function success() {
  if (enabled && native) Haptics.notification({ type: NotificationType.Success }).catch(() => undefined);
}
export function warning() {
  if (enabled && native) Haptics.notification({ type: NotificationType.Warning }).catch(() => undefined);
}
