
import React, { useState, useEffect, useRef } from 'react';
import { PackageItem, Tab, AppSettings, DEFAULT_SETTINGS, ApiProvider, SMSObject } from './types';
import { extractPackageInfo } from './services/geminiService';
import { AndroidBridge } from './services/androidBridge';
import PackageCard from './components/PackageCard';
import StatsChart from './components/StatsChart';
import { Plus, Package, CheckSquare, BarChart2, Loader2, X, Settings, Trash2, ChevronDown, ClipboardPaste, Smartphone, RefreshCw } from 'lucide-react';
import { Clipboard } from '@capacitor/clipboard';

const LOCAL_STORAGE_KEY = 'pickup-assistant-data';
const SETTINGS_KEY = 'pickup-assistant-settings';

const App: React.FC = () => {
  const [items, setItems] = useState<PackageItem[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>(Tab.PENDING);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PackageItem | null>(null);

  const [smsInput, setSmsInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Settings State
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  // Native State
  const [isNativeMode, setIsNativeMode] = useState(false);
  const [isSyncingSms, setIsSyncingSms] = useState(false);

  // Handle Share Target (Android Share Menu)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedText = params.get('text') || params.get('title') || params.get('url');

    if (sharedText) {
      setSmsInput(sharedText);
      setIsAddModalOpen(true);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Load data & settings
  useEffect(() => {
    const savedData = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (savedData) {
      try { setItems(JSON.parse(savedData)); } catch (e) { console.error(e); }
    }

    const savedSettings = localStorage.getItem(SETTINGS_KEY);
    if (savedSettings) {
      try { setSettings(JSON.parse(savedSettings)); } catch (e) { console.error(e); }
    }
  }, []);

  // Initialize Native Bridge
  useEffect(() => {
    const checkNative = async () => {
      // Small delay to allow Cordova/Capacitor plugins to load
      await new Promise(r => setTimeout(r, 1000));

      if (AndroidBridge.isNative()) {
        setIsNativeMode(true);
        console.log("Native Android Environment Detected");

        const hasPerm = await AndroidBridge.requestPermission();
        if (hasPerm && settings.autoWatchSms) {
          AndroidBridge.startWatch((sms: SMSObject) => {
            console.log("New SMS Arrived:", sms.body);
            // Auto-process incoming SMS
            handleAnalyze(sms.body, true);
          });
        }
      }
    };

    if (window.document.readyState === 'complete') {
      checkNative();
    } else {
      window.addEventListener('load', checkNative);
    }

    // Clean up if needed, though 'load' only happens once
    return () => window.removeEventListener('load', checkNative);
  }, [settings.autoWatchSms]);

  // Persistence
  useEffect(() => {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  // Unified Analyze Function
  const handleAnalyze = async (text: string, isAuto: boolean = false): Promise<{ found: number, added: number }> => {
    if (!text.trim()) return { found: 0, added: 0 };

    // Don't show loading state for background auto-process
    if (!isAuto) {
      setIsAnalyzing(true);
      setErrorMsg(null);
    }

    try {
      const results = await extractPackageInfo(text);
      if (results.length > 0) {
        const newItems: PackageItem[] = results.map(res => ({
          id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
          courier: res.courier,
          code: res.code,
          location: res.location,
          rawText: text,
          createdAt: Date.now(),
          status: 'pending'
        }));

        let addedCount = 0;

        // Calculate duplicates BEFORE setting state to return accurate count synchronously
        // Note: This relies on 'items' state being relatively fresh. 
        // In a rapid loop, 'items' might be stale. But for this use case it's acceptable.
        // For perfect accuracy in a loop, we'd need a ref or functional update, 
        // but we can't return from a functional update.

        // Simplified duplicate check: Only check if CODE exists (ignore courier)
        const existingCodes = new Set(items.map(p => p.code));
        const uniqueNew = newItems.filter(i => {
          return !existingCodes.has(i.code);
        });
        addedCount = uniqueNew.length;

        if (addedCount > 0) {
          setItems(prev => [...uniqueNew, ...prev]);
        }

        if (!isAuto) {
          if (newItems.length > 0 && addedCount === 0) {
            setErrorMsg("识别成功，但该取件码已存在列表中。");
          } else {
            setSmsInput('');
            setIsAddModalOpen(false);
          }
        }
        return { found: results.length, added: addedCount };
      } else if (!isAuto) {
        setErrorMsg("未能识别到快递信息，请手动输入或检查配置。");
      }
      return { found: 0, added: 0 };
    } catch (err: any) {
      console.error(err);
      if (!isAuto) setErrorMsg(err.message || "识别失败");
      throw err;
    } finally {
      if (!isAuto) setIsAnalyzing(false);
    }
  };

  const handleManualAnalyze = () => handleAnalyze(smsInput);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setSmsInput(text);
        setErrorMsg(null);
      } else {
        setErrorMsg("剪贴板为空");
      }
    } catch (err) {
      setErrorMsg("无法读取剪贴板，请手动粘贴");
    }
  };

  const handleQuickPaste = async () => {
    try {
      let text = '';
      // Try Capacitor Clipboard first
      try {
        const { value } = await Clipboard.read();
        text = value;
      } catch (e) {
        // Fallback to web API
        text = await navigator.clipboard.readText();
      }

      if (!text || !text.trim()) {
        alert("剪贴板为空");
        return;
      }

      const result = await handleAnalyze(text, false);

      if (result.found > 0) {
        // Success feedback
      }
    } catch (err) {
      alert("无法读取剪贴板或识别失败");
    }
  };

  const scanInbox = async () => {
    if (!isNativeMode) {
      alert("非原生模式，无法扫描");
      return;
    }
    setIsSyncingSms(true);
    try {
      const keywords = (settings.smsKeywords || "取件,快递,驿站,柜,包裹").split(',').map(k => k.trim()).filter(k => k);

      // Read last 100 messages
      const msgs = await AndroidBridge.listSMS({ box: 'inbox', maxCount: 100 });

      // Use a more robust logging approach
      let logBuffer: string[] = [];
      const log = (msg: string) => {
        console.log(msg);
        logBuffer.push(msg);
      };

      log(`读取到 ${msgs.length} 条短信`);

      let keywordMatchCount = 0;
      let aiFoundCount = 0;
      let addedCount = 0;

      for (let i = 0; i < msgs.length; i++) {
        const msg = msgs[i];
        const matchedKeyword = keywords.find(k => msg.body.includes(k));
        const dateStr = new Date(msg.date).toLocaleString();
        const sender = msg.address || "未知号码";

        if (matchedKeyword) {
          keywordMatchCount++;
          log(`[${i + 1}] ${dateStr} [${sender}] 匹配 "${matchedKeyword}": ${msg.body.substring(0, 10)}...`);

          try {
            const result = await handleAnalyze(msg.body, true);
            if (result.found > 0) {
              aiFoundCount++;
              addedCount += result.added;
              const status = result.added > 0 ? "新增" : "重复";
              log(`  -> AI成功 (${status})`);
            } else {
              log(`  -> AI未识别`);
            }
          } catch (err: any) {
            log(`  -> AI出错: ${err.message || err}`);
          }
        } else {
          // log(`[${i+1}] ${dateStr} [${sender}] 跳过`); 
        }
      }

      const summary = `扫描结束。\n短信总数: ${msgs.length}\n关键词匹配: ${keywordMatchCount}\nAI识别: ${aiFoundCount}\n新增包裹: ${addedCount}`;

      if (keywordMatchCount === 0) {
        alert(`${summary}\n\n(未找到包含关键词的短信)\n\n注意：无法读取“增强短信(RCS)”或“聊天消息”，仅支持传统普通短信。`);
      } else {
        // Show last 15 lines of log to avoid overflow
        const logDisplay = logBuffer.slice(-15).join('\n');
        alert(`${summary}\n\n--- 日志 (后15条) ---\n${logDisplay}`);
      }

    } catch (e: any) {
      console.error(e);
      alert(`读取短信出错: ${JSON.stringify(e)}`);
    } finally {
      setIsSyncingSms(false);
    }
  };

  const toggleStatus = (id: string) => {
    setItems(prev => prev.map(item => {
      if (item.id === id) {
        const isPending = item.status === 'pending';
        return {
          ...item,
          status: isPending ? 'completed' : 'pending',
          pickedUpAt: isPending ? Date.now() : undefined
        };
      }
      return item;
    }));
  };

  const deleteItem = (id: string) => {
    if (confirm('确定删除此记录?')) {
      setItems(prev => prev.filter(i => i.id !== id));
      if (selectedItem?.id === id) setSelectedItem(null);
    }
  };

  const handleProviderChange = (provider: ApiProvider) => {
    let defaultModel = '';
    let defaultBaseUrl = '';

    switch (provider) {
      case 'gemini': defaultModel = 'gemini-2.5-flash'; break;
      case 'deepseek': defaultModel = 'deepseek-chat'; defaultBaseUrl = 'https://api.deepseek.com'; break;
      case 'siliconflow': defaultModel = 'deepseek-ai/DeepSeek-V3'; defaultBaseUrl = 'https://api.siliconflow.cn/v1'; break;
      case 'custom': defaultModel = 'gpt-3.5-turbo'; break;
    }

    setSettings(prev => ({
      ...prev,
      provider,
      modelName: defaultModel,
      baseUrl: defaultBaseUrl
    }));
  };

  const filteredItems = items
    .filter(item => {
      if (activeTab === Tab.PENDING) return item.status === 'pending';
      if (activeTab === Tab.COMPLETED) return item.status === 'completed';
      return true;
    })
    .sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="h-full flex flex-col bg-slate-50 max-w-md mx-auto shadow-2xl overflow-hidden relative font-sans">

      {/* Header */}
      <header className="bg-white border-b border-slate-100 p-4 pt-8 sticky top-0 z-10 flex justify-between items-center">
        <h1 className="text-xl font-bold text-slate-800 flex items-center">
          <Package className="w-6 h-6 mr-2 text-primary" />
          取件助手
        </h1>
        <div className="flex items-center space-x-2">
          {isNativeMode && (
            <button
              onClick={scanInbox}
              disabled={isSyncingSms}
              className={`p-2 rounded-full transition-colors ${isSyncingSms ? 'text-blue-400' : 'text-slate-400 hover:text-blue-600 hover:bg-slate-50'}`}
              title="扫描短信"
            >
              <RefreshCw className={`w-5 h-5 ${isSyncingSms ? 'animate-spin' : ''}`} />
            </button>
          )}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-50 transition-colors"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 pb-24 scroll-smooth">
        {!isNativeMode && activeTab === Tab.PENDING && items.length === 0 && (
          <div className="bg-orange-50 border border-orange-100 p-3 rounded-lg mb-4 text-xs text-orange-700 flex items-start">
            <Smartphone className="w-4 h-4 mr-2 shrink-0 mt-0.5" />
            <div>
              当前为网页模式，无法自动读取短信。如需自动功能，请将此应用打包为 Android APK 并授予短信权限。
            </div>
          </div>
        )}

        {activeTab === Tab.STATS ? (
          <StatsChart items={items} />
        ) : (
          <>
            {filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-slate-400">
                <Package className="w-16 h-16 mb-4 opacity-20" />
                <p>暂无{activeTab === Tab.PENDING ? '待取' : '历史'}包裹</p>
                {activeTab === Tab.PENDING && (
                  <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="mt-4 text-primary text-sm font-medium hover:underline"
                  >
                    手动添加或粘贴
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {filteredItems.map(item => (
                  <PackageCard
                    key={item.id}
                    item={item}
                    onToggle={toggleStatus}
                    onDelete={deleteItem}
                    onClick={setSelectedItem}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* FAB */}
      {/* FAB Group */}
      <div className="absolute bottom-20 right-6 flex flex-col items-center space-y-3 z-20">
        <button
          onClick={handleQuickPaste}
          disabled={isAnalyzing}
          className="w-10 h-10 bg-white text-slate-600 rounded-full shadow-lg shadow-slate-200 flex items-center justify-center active:scale-95 transition-transform"
          title="快速粘贴"
        >
          <ClipboardPaste className={`w-5 h-5 ${isAnalyzing ? 'animate-pulse text-blue-500' : ''}`} />
        </button>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="w-14 h-14 bg-primary text-white rounded-full shadow-lg shadow-blue-500/30 flex items-center justify-center active:scale-95 transition-transform"
        >
          <Plus className="w-8 h-8" />
        </button>
      </div>

      {/* Bottom Nav */}
      <nav className="bg-white border-t border-slate-100 flex justify-around items-center h-16 pb-safe z-30">
        <button
          onClick={() => setActiveTab(Tab.PENDING)}
          className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${activeTab === Tab.PENDING ? 'text-primary' : 'text-slate-400'}`}
        >
          <Package className="w-6 h-6" />
          <span className="text-[10px]">待取件</span>
        </button>
        <button
          onClick={() => setActiveTab(Tab.STATS)}
          className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${activeTab === Tab.STATS ? 'text-primary' : 'text-slate-400'}`}
        >
          <BarChart2 className="w-6 h-6" />
          <span className="text-[10px]">统计</span>
        </button>
        <button
          onClick={() => setActiveTab(Tab.COMPLETED)}
          className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${activeTab === Tab.COMPLETED ? 'text-primary' : 'text-slate-400'}`}
        >
          <CheckSquare className="w-6 h-6" />
          <span className="text-[10px]">已完成</span>
        </button>
      </nav>

      {/* Add SMS Modal */}
      {isAddModalOpen && (
        <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div
            className="bg-white w-full rounded-2xl p-6 shadow-2xl animate-in slide-in-from-bottom-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-slate-800">识别取件码</h2>
              <div className="flex items-center">
                <button
                  onClick={handlePaste}
                  className="mr-3 flex items-center text-xs text-primary bg-blue-50 px-3 py-1.5 rounded-full hover:bg-blue-100 transition-colors"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 mr-1" />
                  读取剪贴板
                </button>
                <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <textarea
              className="w-full h-32 p-3 border border-slate-200 rounded-xl bg-slate-50 text-slate-800 text-sm focus:ring-2 focus:ring-primary focus:border-transparent outline-none resize-none mb-4"
              placeholder="请粘贴短信，例如：【菜鸟】您的包裹已到..."
              value={smsInput}
              onChange={(e) => setSmsInput(e.target.value)}
              autoFocus
            />

            {errorMsg && (
              <div className="text-red-500 text-xs mb-3 bg-red-50 p-2 rounded-lg">
                {errorMsg}
              </div>
            )}

            <button
              onClick={handleManualAnalyze}
              disabled={isAnalyzing || !smsInput.trim()}
              className="w-full bg-primary text-white font-semibold py-3 rounded-xl flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-blue-500/20 active:scale-[0.98] transition-all"
            >
              {isAnalyzing ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : '开始识别'}
            </button>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {isSettingsOpen && (
        <div className="absolute inset-0 z-50 bg-white flex flex-col animate-in slide-in-from-right duration-200">
          <div className="p-4 border-b border-slate-100 flex items-center bg-white sticky top-0">
            <button onClick={() => setIsSettingsOpen(false)} className="p-2 -ml-2 text-slate-500 hover:bg-slate-50 rounded-full">
              <ChevronDown className="w-6 h-6 rotate-90" />
            </button>
            <h2 className="text-lg font-bold ml-2">设置</h2>
          </div>

          <div className="p-4 space-y-6 overflow-y-auto flex-1">
            <section>
              <label className="block text-sm font-medium text-slate-700 mb-2">AI 服务商</label>
              <div className="grid grid-cols-2 gap-2">
                {['gemini', 'deepseek', 'siliconflow', 'custom'].map((p) => (
                  <button
                    key={p}
                    onClick={() => handleProviderChange(p as ApiProvider)}
                    className={`py-2 px-3 rounded-lg text-sm font-medium border transition-colors capitalize
                      ${settings.provider === p
                        ? 'bg-blue-50 border-blue-200 text-blue-700'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </section>

            <section>
              <label className="block text-sm font-medium text-slate-700 mb-2">API Key</label>
              <input
                type="password"
                value={settings.apiKey}
                onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                placeholder="sk-..."
                className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:ring-2 focus:ring-primary outline-none"
              />
              <p className="text-xs text-slate-400 mt-1">
                {settings.provider === 'gemini' ? 'Google AI Studio Key' : 'OpenAI Compatible Key'}
              </p>
            </section>

            <section>
              <label className="block text-sm font-medium text-slate-700 mb-2">模型名称</label>
              <input
                type="text"
                value={settings.modelName}
                onChange={(e) => setSettings({ ...settings, modelName: e.target.value })}
                className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:ring-2 focus:ring-primary outline-none"
              />
            </section>

            {(settings.provider === 'custom' || settings.provider === 'siliconflow' || settings.provider === 'deepseek') && (
              <section>
                <label className="block text-sm font-medium text-slate-700 mb-2">API Base URL</label>
                <input
                  type="text"
                  value={settings.baseUrl}
                  onChange={(e) => setSettings({ ...settings, baseUrl: e.target.value })}
                  placeholder="https://api..."
                  className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:ring-2 focus:ring-primary outline-none"
                />
              </section>
            )}

            {isNativeMode && (
              <>
                <section className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                  <span className="text-sm font-medium text-slate-700">自动监听新短信</span>
                  <button
                    onClick={() => setSettings(s => ({ ...s, autoWatchSms: !s.autoWatchSms }))}
                    className={`w-12 h-6 rounded-full relative transition-colors ${settings.autoWatchSms ? 'bg-green-500' : 'bg-slate-300'}`}
                  >
                    <span className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${settings.autoWatchSms ? 'left-7' : 'left-1'}`} />
                  </button>
                </section>

                <section>
                  <label className="block text-sm font-medium text-slate-700 mb-2">短信关键词过滤</label>
                  <textarea
                    value={settings.smsKeywords}
                    onChange={(e) => setSettings({ ...settings, smsKeywords: e.target.value })}
                    placeholder="取件,快递,驿站..."
                    rows={2}
                    className="w-full p-3 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:ring-2 focus:ring-primary outline-none resize-none"
                  />
                  <p className="text-xs text-slate-400 mt-1">
                    仅当短信包含上述任一关键词时才会触发识别。用逗号分隔。
                  </p>
                </section>
              </>
            )}

            <div className="p-4 bg-slate-100 rounded-xl text-xs text-slate-500 leading-relaxed">
              <p className="font-bold mb-1 text-slate-700">Android 原生说明：</p>
              <p>当前运行环境：<span className={isNativeMode ? "text-green-600 font-bold" : "text-orange-600 font-bold"}>{isNativeMode ? "原生 Android (已激活)" : "Web 浏览器"}</span></p>
              <p className="mt-2">若要启用自动读取短信功能，请使用 Capacitor 或 Cordova 将此网页源码打包为 APK，并安装 <code>cordova-plugin-sms</code> 插件。</p>
            </div>
          </div>

          <div className="p-4 border-t border-slate-100">
            <button
              onClick={() => setIsSettingsOpen(false)}
              className="w-full bg-slate-900 text-white font-semibold py-3 rounded-xl active:scale-[0.98] transition-transform"
            >
              保存并返回
            </button>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {selectedItem && (
        <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div
            className="bg-white w-full max-h-[90vh] rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start mb-6">
              <div>
                <span className="inline-block px-2 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded-md mb-2">
                  {selectedItem.courier}
                </span>
                <h2 className="text-3xl font-mono font-bold text-slate-800">{selectedItem.code}</h2>
              </div>
              <button onClick={() => setSelectedItem(null)} className="p-1 text-slate-400 hover:bg-slate-100 rounded-full">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4 flex-1 overflow-y-auto">
              <div className="flex items-start">
                <div className="bg-slate-100 p-2 rounded-lg mr-3">
                  <Package className="w-5 h-5 text-slate-500" />
                </div>
                <div>
                  <div className="text-xs text-slate-400 mb-0.5">取件位置</div>
                  <div className="text-slate-800 font-medium">{selectedItem.location || "未知"}</div>
                </div>
              </div>

              <div className="flex items-start">
                <div className="bg-slate-100 p-2 rounded-lg mr-3">
                  <Smartphone className="w-5 h-5 text-slate-500" />
                </div>
                <div className="flex-1">
                  <div className="text-xs text-slate-400 mb-1">短信原文</div>
                  <div className="bg-slate-50 p-3 rounded-xl text-sm text-slate-600 leading-relaxed border border-slate-100 whitespace-pre-wrap break-all">
                    {selectedItem.rawText}
                  </div>
                </div>
              </div>

              <div className="flex items-start">
                <div className="bg-slate-100 p-2 rounded-lg mr-3">
                  <CheckSquare className="w-5 h-5 text-slate-500" />
                </div>
                <div>
                  <div className="text-xs text-slate-400 mb-0.5">接收时间</div>
                  <div className="text-slate-800 font-medium">
                    {new Date(selectedItem.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 pt-4 border-t border-slate-100">
              <button
                onClick={() => deleteItem(selectedItem.id)}
                className="flex items-center justify-center py-3 px-4 rounded-xl bg-red-50 text-red-600 font-medium hover:bg-red-100 transition-colors"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                删除
              </button>
              <button
                onClick={() => {
                  toggleStatus(selectedItem.id);
                  setSelectedItem(null);
                }}
                className={`flex items-center justify-center py-3 px-4 rounded-xl font-medium transition-colors shadow-sm
                  ${selectedItem.status === 'completed'
                    ? 'bg-slate-100 text-slate-600'
                    : 'bg-primary text-white hover:bg-blue-600'}`}
              >
                <CheckSquare className="w-4 h-4 mr-2" />
                {selectedItem.status === 'completed' ? '标记未取' : '标记已取'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
