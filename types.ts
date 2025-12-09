
export interface PackageItem {
  id: string;
  courier: string; // e.g., 顺丰, 菜鸟
  code: string;    // e.g., 8-203, A123
  location: string; // e.g., 小区东门柜机
  rawText: string;
  createdAt: number;
  pickedUpAt?: number;
  status: 'pending' | 'completed';
}

export interface ExtractedData {
  courier: string;
  code: string;
  location: string;
}

export enum Tab {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  STATS = 'STATS'
}

export type ApiProvider = 'gemini' | 'deepseek' | 'siliconflow' | 'custom';

export interface AppSettings {
  provider: ApiProvider;
  apiKey: string;
  modelName: string;
  baseUrl?: string;
  autoWatchSms: boolean; // New setting for native behavior
  smsKeywords: string; // Comma separated keywords
}

export const DEFAULT_SETTINGS: AppSettings = {
  provider: 'gemini',
  apiKey: '',
  modelName: 'gemini-2.5-flash',
  autoWatchSms: true,
  smsKeywords: "取件,快递,驿站,柜,包裹", // Default keywords
};


// Interface for the Cordova/Capacitor SMS Plugin Object
export interface SMSFilter {
  box: 'inbox' | 'sent' | 'draft' | 'outbox' | 'failed' | 'queued';
  read?: 0 | 1; // 0 for unread
  indexFrom?: number;
  maxCount?: number;
}

export interface SMSObject {
  address: string;
  body: string;
  date: number;
  read: 0 | 1;
}
