import {
  deleteApiEventsPushSubscribe,
  getApiEventsPushKey,
  postApiEventsPushSubscribe,
} from "../../lib/api/sdk.gen";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

export async function registerPush(deviceId: string): Promise<boolean> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  if (Notification.permission !== "granted") return false;

  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    // A failed key fetch throws into the catch below, so it is never reported as
    // a working subscription — arming would otherwise claim push is on when
    // nothing was registered.
    const { data: keyData } = await getApiEventsPushKey({ throwOnError: true });
    const publicKey: string | undefined = keyData.publicKey;
    if (!publicKey) return false;

    const appKeyBytes = urlBase64ToUint8Array(publicKey);

    let sub = await reg.pushManager.getSubscription();
    if (sub) {
      // A subscription minted under a different (e.g. rotated) VAPID key
      // will never deliver, silently, with nothing visible client-side —
      // re-subscribe rather than trust a stale registration.
      const existingKey = sub.options.applicationServerKey;
      const existingBytes = existingKey ? new Uint8Array(existingKey) : null;
      const isSameKey =
        existingBytes !== null &&
        existingBytes.length === appKeyBytes.length &&
        existingBytes.every((byte, i) => byte === appKeyBytes[i]);
      if (!isSameKey) {
        await sub.unsubscribe();
        sub = null;
      }
    }
    sub ??= await reg.pushManager.subscribe({
      userVisibleOnly: true,
      // TS's DOM lib wants a Uint8Array<ArrayBuffer> specifically; the
      // @types/node global augmentation widens the inferred generic to
      // ArrayBufferLike (which includes SharedArrayBuffer), so a plain
      // Uint8Array from Uint8Array.from() no longer satisfies BufferSource
      // under strict mode. The value itself is exactly what the spec
      // expects at runtime.
      applicationServerKey: appKeyBytes as BufferSource,
    });

    const json = sub.toJSON();
    // A subscription the server did not store is not a working subscription,
    // so a failed save throws into the catch below.
    await postApiEventsPushSubscribe({
      body: {
        deviceId,
        endpoint: sub.endpoint,
        p256dh: json.keys?.p256dh ?? "",
        auth: json.keys?.auth ?? "",
        userAgent: navigator.userAgent,
        label: null,
      },
      throwOnError: true,
    });

    return true;
  } catch (error) {
    console.warn("Push registration failed", error);
    return false;
  }
}

export async function unregisterPush(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await sub.unsubscribe();
  await deleteApiEventsPushSubscribe({
    query: { endpoint: sub.endpoint },
    throwOnError: true,
  }).catch((error: unknown) => {
    console.warn("Could not remove the push subscription from the server", error);
  });
}
