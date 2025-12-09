---
description: 在安卓设备上调试应用
---

# 在安卓设备上调试取件助手

这个工作流程将指导你如何在安卓手机上运行和调试应用。

## 步骤 1：启动开发服务器

首先启动 Vite 开发服务器：

// turbo
```bash
npm run dev
```

服务器将在端口 3000 上运行，并监听所有网络接口（0.0.0.0）。

## 步骤 2：获取电脑的局域网 IP 地址

运行以下命令查看你的 IP 地址：

// turbo
```bash
ipconfig
```

查找输出中的 "无线局域网适配器 WLAN" 或 "以太网适配器" 部分，找到 IPv4 地址。

例如：`192.168.1.100`

## 步骤 3：在手机上访问应用

1. 确保你的手机和电脑连接到**同一个 WiFi 网络**
2. 在手机浏览器（推荐使用 Chrome）中输入：`http://你的IP地址:3000`
   - 例如：`http://192.168.1.100:3000`

## 步骤 4：使用调试工具

### 选项 A：使用 Eruda（推荐用于快速调试）

页面加载后，你会在右下角看到一个绿色的悬浮按钮：

1. 点击这个按钮打开 Eruda 调试面板
2. 使用以下标签页：
   - **Console**：查看日志输出和错误
   - **Network**：监控网络请求
   - **Elements**：检查 DOM 结构
   - **Resources**：查看 LocalStorage 数据

### 选项 B：使用 Chrome 远程调试（推荐用于深度调试）

1. **在手机上开启 USB 调试**：
   - 进入"设置" → "关于手机"
   - 连续点击"版本号" 7 次，开启开发者选项
   - 返回设置 → "开发者选项" → 开启"USB 调试"

2. **连接手机到电脑**：
   - 使用 USB 线连接
   - 在手机上允许 USB 调试授权

3. **在电脑 Chrome 中访问**：
   - 打开 Chrome 浏览器
   - 地址栏输入：`chrome://inspect`
   - 找到你的设备和应用页面
   - 点击 "Inspect" 打开 DevTools

4. **使用 DevTools**：
   - Console：查看日志
   - Elements：检查元素
   - Network：监控网络请求
   - Application：查看 PWA 配置和存储

## 故障排除

### 手机无法访问电脑上的应用

**可能原因 1**：手机和电脑不在同一网络
- 解决方案：确保两者连接到同一个 WiFi

**可能原因 2**：Windows 防火墙阻止了端口 3000
- 解决方案：运行以下命令允许端口：
  ```powershell
  netsh advfirewall firewall add rule name="Vite Dev Server" dir=in action=allow protocol=TCP localport=3000
  ```

### 应用显示空白或报错

1. 打开 Eruda 或 Chrome 远程调试
2. 查看 Console 标签页的错误信息
3. 检查 Network 标签页是否有请求失败
4. 确认 `.env.local` 中的 API 密钥配置正确

## 额外资源

详细的调试指南请参考：`调试指南.md`
