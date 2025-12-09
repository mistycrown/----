
import { SMSFilter, SMSObject } from "../types";

// This service acts as a bridge to native Android functionality.
// It relies on 'cordova-plugin-sms' or a compatible Capacitor plugin being present in the window object.
// When you package this app with Capacitor/Cordova, this service will activate.

const WIN = window as any;

export const AndroidBridge = {
  // Check if we are running in a native shell with SMS capabilities
  isNative: (): boolean => {
    return !!(WIN.SMS || (WIN.cordova && WIN.cordova.plugins && WIN.cordova.plugins.SMS));
  },

  requestPermission: async (): Promise<boolean> => {
    if (!AndroidBridge.isNative()) return false;

    return new Promise((resolve) => {
      const sms = WIN.SMS || WIN.cordova.plugins.SMS;
      sms.hasPermission((has: boolean) => {
        if (has) {
          resolve(true);
        } else {
          sms.requestPermission(() => resolve(true), () => resolve(false));
        }
      });
    });
  },

  // Read list of SMS from inbox
  listSMS: async (filter: SMSFilter): Promise<SMSObject[]> => {
    if (!AndroidBridge.isNative()) {
      console.warn("Not in native environment, cannot list SMS");
      return [];
    }

    return new Promise((resolve, reject) => {
      const sms = WIN.SMS || WIN.cordova.plugins.SMS;
      // Try with a minimal filter first. Some devices/plugin versions fail with complex filters.
      // We'll just ask for 'inbox' and handle filtering in JS if needed, 
      // though the plugin should handle 'maxCount'.
      const safeFilter = {
        box: '', // Try empty box to read ALL messages (bypass type=1 filter if possible)
        indexFrom: 0,
        maxCount: filter.maxCount || 100, // Increase default to 100 to catch more messages
      };

      console.log("Requesting SMS with filter:", safeFilter);

      sms.listSMS(
        safeFilter,
        (data: SMSObject[]) => {
          console.log("SMS Plugin returned:", data);
          if (Array.isArray(data)) {
            resolve(data);
          } else {
            // Some versions might return a JSON string?
            try {
              resolve(JSON.parse(data as any));
            } catch (e) {
              console.warn("Could not parse SMS data", data);
              resolve([]);
            }
          }
        },
        (err: any) => {
          console.error("SMS Plugin Error:", err);
          reject(err);
        }
      );
    });
  },

  // Start listening for incoming SMS
  startWatch: (onSmsArrive: (sms: SMSObject) => void) => {
    if (!AndroidBridge.isNative()) return;

    const sms = WIN.SMS || WIN.cordova.plugins.SMS;

    // Enable interception
    sms.startWatch(
      () => {
        console.log("SMS Watcher started");
        document.addEventListener('onSMSArrive', (e: any) => {
          const smsData = e.data; // Structure depends on plugin version
          if (smsData) {
            onSmsArrive(smsData);
          }
        });
      },
      (err: any) => console.error("Failed to start SMS watch", err)
    );
  }
};
