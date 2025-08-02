document.addEventListener('DOMContentLoaded', () => {
  const statusDiv = document.getElementById('status');
  
  // Global settings
  let settings = {
    autoCheck: true,
    autoSend: true,
    logging: true,
    checkInterval: 300000 // 5 minutes
  };
  
  // Load settings and TTS list on startup
  loadSettings();
  loadTTSList();
  loadStatus();
  
  // Initialize event listeners
  initializeEventListeners();
  
  function updateStatus(message, type = 'info') {
    statusDiv.textContent = message;
    statusDiv.className = type;
  }
  
  function disableButton(button) {
    button.disabled = true;
    button.textContent = '⏳ Đang xử lý...';
  }
  
  function enableButton(button, originalText) {
    button.disabled = false;
    button.textContent = originalText;
  }

  // Initialize all event listeners
  function initializeEventListeners() {
    // Tab switching
    document.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', (event) => {
        const tabName = event.target.getAttribute('data-tab');
        switchTab(tabName, event.target);
      });
    });

    // Settings options
    document.querySelectorAll('.settings-option').forEach(option => {
      option.addEventListener('click', (event) => {
        const setting = event.target.getAttribute('data-setting');
        const value = event.target.getAttribute('data-value');
        selectSetting(setting, value);
      });
    });

    // Buttons
    document.getElementById('addTTSBtn').addEventListener('click', addTTS);
    document.getElementById('refreshStatusBtn').addEventListener('click', refreshStatus);
    document.getElementById('refreshTasksBtn').addEventListener('click', refreshTasks);
    document.getElementById('manualCheckBtn').addEventListener('click', manualCheck);
    document.getElementById('checkBackgroundBtn').addEventListener('click', checkBackgroundStatus);
    document.getElementById('debugMonitoringBtn').addEventListener('click', debugMonitoring);
    document.getElementById('testSheetsBtn').addEventListener('click', testAllGoogleSheets);
    document.getElementById('testApiKeyBtn').addEventListener('click', testApiKey);
    document.getElementById('printTasksBtn').addEventListener('click', printAllTasks);
    document.getElementById('clearLogsBtn').addEventListener('click', clearLogs);
    document.getElementById('resetKnownTasksBtn').addEventListener('click', () => {
      // Reset known tasks for all TTS
      chrome.storage.local.get(['ttsList'], (result) => {
        const ttsList = result.ttsList || [];
        const updatedList = ttsList.map(t => ({
          ...t,
          knownTasks: [], // Reset known tasks
          lastTaskCount: 0
        }));
        
        chrome.storage.local.set({ ttsList: updatedList }, () => {
          updateStatus("🔄 Đã reset known tasks cho tất cả TTS", 'success');
        });
      });
    });

    // Log tab event listeners
    document.getElementById('refreshLogBtn').addEventListener('click', () => {
      displaySentTasksLog();
      updateStatus("🔄 Đã làm mới log", 'success');
    });

    document.getElementById('clearLogBtn').addEventListener('click', () => {
      if (confirm('Bạn có chắc chắn muốn xóa tất cả log task đã gửi?')) {
        clearSentTasksLog();
        displaySentTasksLog();
      }
    });

    document.getElementById('exportLogBtn').addEventListener('click', () => {
      getSentTasksLog().then(log => {
        if (log.length === 0) {
          updateStatus("❌ Không có log để xuất", 'error');
      return;
    }

        // Create CSV content
        let csvContent = 'TTS,Task,Description,Status,Date,Time\n';
        log.forEach(entry => {
          const task = entry.task.replace(/"/g, '""'); // Escape quotes
          const description = entry.description.replace(/"/g, '""'); // Escape quotes
          csvContent += `"${entry.ttsName}","${task}","${description}","${entry.status}","${entry.date}","${entry.time}"\n`;
        });
        
        // Create and download file
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `task_log_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        updateStatus("📤 Đã xuất log thành công", 'success');
      });
    });
    
    // Debug tab buttons
    document.getElementById('debugPrintTasksBtn').addEventListener('click', debugPrintTasks);
    document.getElementById('debugTestConnectionBtn').addEventListener('click', debugTestConnection);

    // Check interval change
    document.getElementById('checkInterval').addEventListener('change', (event) => {
      settings.checkInterval = parseInt(event.target.value);
      saveSettings();
    });
  }

  // Tab switching function
  function switchTab(tabName, clickedTab) {
    // Hide all tab contents
    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.remove('active');
    });
    
    // Remove active class from all tabs
    document.querySelectorAll('.tab').forEach(tab => {
      tab.classList.remove('active');
    });
    
    // Show selected tab content
    document.getElementById(tabName + '-tab').classList.add('active');
    
    // Add active class to clicked tab
    clickedTab.classList.add('active');
    
    // Load data for specific tabs
    if (tabName === 'status') {
      loadStatus();
    } else if (tabName === 'tts') {
      loadTTSList();
    } else if (tabName === 'tasks') {
      loadTasksInfo();
    } else if (tabName === 'log') {
      displaySentTasksLog();
    } else if (tabName === 'debug') {
      // Initialize debug tab
      const debugApiKeyInput = document.getElementById('debugApiKeyInput');
      const apiKeyInput = document.getElementById('apiKeyInput');
      if (debugApiKeyInput && apiKeyInput && apiKeyInput.value.trim()) {
        debugApiKeyInput.value = apiKeyInput.value.trim();
      }
    }
  }

  // Settings selection function
  function selectSetting(setting, value) {
    settings[setting] = value === 'enabled';
    saveSettings();
    updateSettingsUI();
  }

  // TTS Management functions
  function addTTS() {
    const name = document.getElementById('ttsName').value.trim();
    const sheetsUrl = document.getElementById('ttsSheetsUrl').value.trim();
    const sheetName = document.getElementById('ttsSheetName').value.trim() || 'Sheet1';
    const usePublicSheet = document.getElementById('usePublicSheet') ? document.getElementById('usePublicSheet').checked : false;

    if (!name || !sheetsUrl) {
      updateStatus("❌ Hãy nhập tên TTS và URL Google Sheets", 'error');
      return;
    }

    const spreadsheetId = extractSpreadsheetId(sheetsUrl);
    if (!spreadsheetId) {
      updateStatus("❌ URL Google Sheets không hợp lệ", 'error');
      return;
    }

    // Validate the Google Sheets connection before adding
    updateStatus("🔍 Đang kiểm tra kết nối Google Sheets...", 'info');
    
    validateGoogleSheets(spreadsheetId, sheetName, usePublicSheet)
      .then(() => {
        const newTTS = {
          id: Date.now().toString(),
          name: name,
          sheetsUrl: sheetsUrl,
          sheetName: sheetName,
          spreadsheetId: spreadsheetId,
          usePublicSheet: usePublicSheet,
          lastCheck: null,
          lastTaskCount: 0,
          knownTasks: [], // Initialize empty known tasks array
          createdAt: new Date().toISOString()
        };

        chrome.storage.local.get(['ttsList'], (result) => {
          const ttsList = result.ttsList || [];
          ttsList.push(newTTS);
          
          chrome.storage.local.set({ ttsList: ttsList }, () => {
            updateStatus(`✅ Đã thêm TTS: ${name} ${usePublicSheet ? '(Sheet công khai)' : ''}`, 'success');
            loadTTSList();
            
            // Clear form
            document.getElementById('ttsName').value = '';
            document.getElementById('ttsSheetsUrl').value = '';
            document.getElementById('ttsSheetName').value = 'Sheet1';
            if (document.getElementById('usePublicSheet')) {
              document.getElementById('usePublicSheet').checked = false;
            }
          });
        });
      })
      .catch(error => {
        updateStatus(`❌ Không thể kết nối Google Sheets: ${error.message}`, 'error');
      });
  }

  // Validate Google Sheets connection
  async function validateGoogleSheets(spreadsheetId, sheetName, usePublicSheet = false) {
    try {
      console.log(`🔍 Validating Google Sheets: ${spreadsheetId}, Sheet: ${sheetName}, Public: ${usePublicSheet}`);
      
      if (usePublicSheet) {
        return await validatePublicGoogleSheets(spreadsheetId, sheetName);
      }
      
      // Get API key from user input or use default
      const apiKeyInput = document.getElementById('apiKeyInput');
      const apiKey = apiKeyInput && apiKeyInput.value.trim() ? apiKeyInput.value.trim() : 'AIzaSyCtxEGJDvhpzMpVXO-3-irpAwcCGoiM-Ws';
      
      if (!apiKey || apiKey === 'AIzaSyCtxEGJDvhpzMpVXO-3-irpAwcCGoiM-Ws') {
        throw new Error('API key không hợp lệ. Vui lòng nhập API key hợp lệ vào ô "API Key" trong tab "Thủ công".');
      }
      
      const apiUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${sheetName}?key=${apiKey}`;
      console.log(`🌐 Validation URL: ${apiUrl}`);
      
      const response = await fetch(apiUrl);
      console.log(`📡 Validation response: ${response.status} ${response.statusText}`);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error(`❌ Validation failed: ${response.status} - ${errorText}`);
        
        // Parse error response for better messages
        let errorMessage = '';
        try {
          const errorData = JSON.parse(errorText);
          if (errorData.error) {
            if (errorData.error.code === 400 && errorData.error.message.includes('API key')) {
              errorMessage = `API key không hợp lệ. Vui lòng nhập API key hợp lệ vào ô "API Key" trong tab "Thủ công".`;
            } else if (errorData.error.code === 403) {
              errorMessage = `Không có quyền truy cập. Đảm bảo Google Sheets được chia sẻ công khai hoặc có quyền đọc.`;
            } else if (errorData.error.code === 404) {
              errorMessage = `Không tìm thấy Google Sheets. Kiểm tra lại URL.`;
            } else {
              errorMessage = `Lỗi ${errorData.error.code}: ${errorData.error.message}`;
            }
          } else {
            errorMessage = `Lỗi ${response.status}: ${response.statusText}`;
          }
        } catch (parseError) {
          // Fallback error messages
          if (response.status === 400) {
            errorMessage = `URL hoặc tên Sheet không đúng. Kiểm tra lại URL và tên Sheet.`;
          } else if (response.status === 403) {
            errorMessage = `Không có quyền truy cập. Đảm bảo Google Sheets được chia sẻ công khai hoặc có quyền đọc.`;
          } else if (response.status === 404) {
            errorMessage = `Không tìm thấy Google Sheets. Kiểm tra lại URL.`;
          } else {
            errorMessage = `Lỗi ${response.status}: ${response.statusText}`;
          }
        }
        
        throw new Error(errorMessage);
      }

      const data = await response.json();
      console.log(`✅ Validation successful: ${data.values?.length || 0} rows found`);
      
      if (!data.values || data.values.length < 1) {
        throw new Error(`Sheet "${sheetName}" không có dữ liệu. Đảm bảo có ít nhất 1 dòng header.`);
      }

      // Check if sheet has the expected format
      const headers = data.values[0];
      console.log(`📋 Headers found: ${headers.join(' | ')}`);
      
      if (headers.length < 2) {
        throw new Error(`Sheet cần có ít nhất 2 cột: TASK và DESCRIPTION. Hiện tại có ${headers.length} cột.`);
      }

      return true;
    } catch (error) {
      console.error(`❌ Validation error:`, error);
      throw error;
    }
  }

  function deleteTTS(ttsId) {
    chrome.storage.local.get(['ttsList'], (result) => {
      const ttsList = result.ttsList || [];
      const updatedList = ttsList.filter(tts => tts.id !== ttsId);
      
      chrome.storage.local.set({ ttsList: updatedList }, () => {
        updateStatus("✅ Đã xóa TTS", 'success');
        loadTTSList();
      });
    });
  }

  function editTTS(ttsId) {
    chrome.storage.local.get(['ttsList'], (result) => {
      const ttsList = result.ttsList || [];
      const tts = ttsList.find(t => t.id === ttsId);
      
      if (tts) {
        document.getElementById('ttsName').value = tts.name;
        document.getElementById('ttsSheetsUrl').value = tts.sheetsUrl;
        document.getElementById('ttsSheetName').value = tts.sheetName;
        
        // Set public sheet checkbox
        if (document.getElementById('usePublicSheet')) {
          document.getElementById('usePublicSheet').checked = tts.usePublicSheet || false;
        }
        
        // Remove old TTS and add updated one
        deleteTTS(ttsId);
        setTimeout(() => {
          addTTS();
        }, 100);
      }
    });
  }

  // Manual check function
  function manualCheck() {
    updateStatus("🔍 Đang kiểm tra task mới...", 'info');
    checkAllTTSForNewTasks();
  }

  // Check background script status
  function checkBackgroundStatus() {
    updateStatus("🔍 Đang kiểm tra trạng thái background script...", 'info');
    
    chrome.runtime.sendMessage({ action: 'getStatus' }, (response) => {
      if (chrome.runtime.lastError) {
        updateStatus(`❌ Lỗi kết nối background script: ${chrome.runtime.lastError.message}`, 'error');
        return;
      }
      
      if (response && response.success) {
        const status = response.status;
        const monitoringStatus = status.monitoringActive ? '✅ Đang hoạt động' : '❌ Đã tắt';
        const lastCheck = status.lastCheck ? new Date(status.lastCheck).toLocaleString('vi-VN') : 'Chưa có';
        
        updateStatus(`📊 Trạng thái Background Script:\n🔄 Monitoring: ${monitoringStatus}\n⏰ Lần check cuối: ${lastCheck}`, 'success');
      } else {
        updateStatus('❌ Không thể kết nối với background script', 'error');
      }
    });
  }

  // Debug monitoring function
  function debugMonitoring() {
    updateStatus("🐛 Đang debug monitoring...", 'info');
    
    chrome.runtime.sendMessage({ action: 'getMonitoringInfo' }, (response) => {
      if (chrome.runtime.lastError) {
        updateStatus(`❌ Lỗi kết nối background script: ${chrome.runtime.lastError.message}`, 'error');
        console.error('Debug monitoring error:', chrome.runtime.lastError);
        return;
      }
      
      if (response && response.success) {
        const status = response.status;
        const debugInfo = `
🐛 Debug Monitoring Info:
📊 Monitoring Active: ${status.monitoringActive ? '✅ Có' : '❌ Không'}
⚙️ Auto Check: ${status.autoCheck ? '✅ Bật' : '❌ Tắt'}
⏰ Check Interval: ${status.checkInterval}ms (${status.intervalMinutes} phút)
🕐 Last Check: ${status.lastCheck ? new Date(status.lastCheck).toLocaleString('vi-VN') : 'Chưa có'}
        `.trim();
        
        updateStatus(debugInfo, status.monitoringActive ? 'success' : 'warning');
        console.log('Debug monitoring info:', status);
      } else {
        updateStatus('❌ Background script không phản hồi', 'error');
      }
    });
  }

  // Clear logs function
  function clearLogs() {
    chrome.storage.local.remove(['taskLogs'], () => {
      updateStatus("🗑️ Đã xóa tất cả log", 'success');
    });
  }

  // Reset known tasks for a TTS (for testing)
  function resetKnownTasks(ttsId) {
    chrome.storage.local.get(['ttsList'], (result) => {
      const ttsList = result.ttsList || [];
      const updatedList = ttsList.map(t => {
        if (t.id === ttsId) {
        return {
            ...t,
            knownTasks: [], // Reset known tasks
            lastTaskCount: 0
          };
        }
        return t;
      });
      
      chrome.storage.local.set({ ttsList: updatedList }, () => {
        updateStatus("🔄 Đã reset known tasks cho TTS", 'success');
      });
    });
  }

  // Refresh status function
  function refreshStatus() {
    // Ensure background monitoring is active when refreshing status
    startBackgroundMonitoring();
    loadStatus();
    updateStatus("🔄 Đã làm mới trạng thái và đảm bảo monitoring hoạt động", 'success');
  }

  // Load tasks info
  function loadTasksInfo() {
    chrome.storage.local.get(['lastNewTasksFound', 'taskLogs'], (result) => {
      const lastNewTasksFound = result.lastNewTasksFound || { count: 0, timestamp: null, details: [] };
      const taskLogs = result.taskLogs || [];
      
      const tasksInfo = document.getElementById('tasksInfo');
      
      if (!lastNewTasksFound.timestamp) {
        tasksInfo.innerHTML = `
          <div class="status-item">❓ Chưa có thông tin task</div>
          <div class="status-item">Nhấn "🔍 Kiểm tra task mới" trong tab "Thủ công" để bắt đầu</div>
        `;
        return;
      }

      const lastCheck = new Date(lastNewTasksFound.timestamp);
      const now = new Date();
      const diffMs = now - lastCheck;
      const diffMins = Math.floor(diffMs / 60000);
      
      let timeAgo = '';
      if (diffMins < 1) {
        timeAgo = 'Vừa xong';
      } else if (diffMins < 60) {
        timeAgo = `${diffMins} phút trước`;
      } else {
        timeAgo = lastCheck.toLocaleString('vi-VN');
      }

      let tasksHtml = '';
      
      if (lastNewTasksFound.count > 0) {
        tasksHtml = `
          <div class="status-item">🆕 Tìm thấy ${lastNewTasksFound.count} task mới (${timeAgo})</div>
        `;
        
        lastNewTasksFound.details.forEach(detail => {
          tasksHtml += `
            <div class="status-item" style="margin-left: 15px; border-left: 2px solid #0078d4; padding-left: 10px;">
              👤 <strong>${detail.ttsName}</strong>: ${detail.taskCount} task mới
              <div style="font-size: 10px; color: #666; margin-top: 5px;">
                ${detail.tasks.map(task => `• ${task}`).join('<br>')}
              </div>
            </div>
          `;
        });
      } else {
        tasksHtml = `
          <div class="status-item">✅ Không có task mới (${timeAgo})</div>
        `;
      }

      // Add recent sent tasks
      const recentLogs = taskLogs.slice(-5).reverse(); // Last 5 sent tasks
      if (recentLogs.length > 0) {
        tasksHtml += `
          <div class="status-item" style="margin-top: 15px; border-top: 1px solid #ddd; padding-top: 10px;">
            📤 Task đã gửi gần đây:
          </div>
        `;
        
        recentLogs.forEach(log => {
          const logTime = new Date(log.timestamp);
          const timeDiff = Math.floor((now - logTime) / 60000);
          let timeStr = '';
          
          if (timeDiff < 1) {
            timeStr = 'Vừa xong';
          } else if (timeDiff < 60) {
            timeStr = `${timeDiff} phút trước`;
          } else {
            timeStr = logTime.toLocaleString('vi-VN');
          }
          
          tasksHtml += `
            <div class="status-item" style="margin-left: 15px; font-size: 10px;">
              ✅ ${log.taskName} → ${log.recipientName} (${timeStr})
            </div>
          `;
        });
      }

      tasksInfo.innerHTML = tasksHtml;
    });
  }

  // Refresh tasks function
  function refreshTasks() {
    loadTasksInfo();
  }

  // Load TTS list
  function loadTTSList() {
    chrome.storage.local.get(['ttsList'], (result) => {
      const ttsList = result.ttsList || [];
      const ttsListDiv = document.getElementById('ttsList');
      
      if (ttsList.length === 0) {
        ttsListDiv.innerHTML = '<div style="text-align: center; color: #666; padding: 20px;">Chưa có TTS nào được thêm</div>';
        return;
      }

      ttsListDiv.innerHTML = ttsList.map(tts => `
        <div class="tts-item">
          <div class="tts-name">${tts.name} ${tts.usePublicSheet ? '📋 (Sheet công khai)' : ''}</div>
          <div class="tts-url">${tts.sheetsUrl}</div>
          <div class="tts-actions">
            <button class="edit-btn" data-tts-id="${tts.id}">✏️ Sửa</button>
            <button class="delete-btn" data-tts-id="${tts.id}">❌ Xóa</button>
          </div>
        </div>
      `).join('');

      // Add event listeners to TTS action buttons
      ttsListDiv.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', (event) => {
          const ttsId = event.target.getAttribute('data-tts-id');
          editTTS(ttsId);
        });
      });

      ttsListDiv.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', (event) => {
          const ttsId = event.target.getAttribute('data-tts-id');
          deleteTTS(ttsId);
        });
      });
    });
  }

  // Load settings
  function loadSettings() {
    chrome.storage.local.get(['settings'], (result) => {
      if (result.settings) {
        settings = { ...settings, ...result.settings };
        console.log('📋 Loaded settings:', settings);
      } else {
        console.log('📋 No saved settings found, using defaults');
      }
      updateSettingsUI();
    });
  }

  // Save settings
  function saveSettings() {
    console.log('💾 Saving settings:', settings);
    chrome.storage.local.set({ settings: settings }, () => {
      if (chrome.runtime.lastError) {
        console.error('❌ Error saving settings:', chrome.runtime.lastError);
      } else {
        console.log('✅ Settings saved successfully');
        // Trigger background monitoring restart
        startBackgroundMonitoring();
      }
    });
  }

  // Update settings UI
  function updateSettingsUI() {
    // Update auto check
    document.querySelectorAll('[data-setting="autoCheck"]').forEach(option => {
      option.classList.remove('selected');
    });
    document.querySelector(`[data-setting="autoCheck"][data-value="${settings.autoCheck ? 'enabled' : 'disabled'}"]`).classList.add('selected');

    // Update auto send
    document.querySelectorAll('[data-setting="autoSend"]').forEach(option => {
      option.classList.remove('selected');
    });
    document.querySelector(`[data-setting="autoSend"][data-value="${settings.autoSend ? 'enabled' : 'disabled'}"]`).classList.add('selected');

    // Update logging
    document.querySelectorAll('[data-setting="logging"]').forEach(option => {
      option.classList.remove('selected');
    });
    document.querySelector(`[data-setting="logging"][data-value="${settings.logging ? 'enabled' : 'disabled'}"]`).classList.add('selected');

    // Update interval
    document.getElementById('checkInterval').value = settings.checkInterval;
  }

  // Load status
  function loadStatus() {
    // Ensure background monitoring is active when status is loaded
    startBackgroundMonitoring();
    
    chrome.storage.local.get(['ttsList', 'taskLogs', 'lastSystemCheck', 'lastNewTasksFound'], (result) => {
      const ttsList = result.ttsList || [];
      const taskLogs = result.taskLogs || [];
      const lastSystemCheck = result.lastSystemCheck || null;
      const lastNewTasksFound = result.lastNewTasksFound || { count: 0, timestamp: null, details: [] };

      const statusInfo = document.getElementById('statusInfo');
      
      const today = new Date().toDateString();
      const todayLogs = taskLogs.filter(log => new Date(log.timestamp).toDateString() === today);

      // Calculate time since last check
      let timeSinceLastCheck = 'Chưa có';
      if (lastSystemCheck) {
        const now = new Date();
        const lastCheck = new Date(lastSystemCheck);
        const diffMs = now - lastCheck;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMins / 60);
        
        if (diffMins < 1) {
          timeSinceLastCheck = 'Vừa xong';
        } else if (diffMins < 60) {
          timeSinceLastCheck = `${diffMins} phút trước`;
        } else if (diffHours < 24) {
          timeSinceLastCheck = `${diffHours} giờ trước`;
        } else {
          timeSinceLastCheck = new Date(lastSystemCheck).toLocaleString('vi-VN');
        }
      }

      // Status for new tasks
      let newTasksStatus = '❓ Chưa kiểm tra';
      if (lastNewTasksFound.timestamp) {
        const lastTaskCheck = new Date(lastNewTasksFound.timestamp);
        const now = new Date();
        const diffMs = now - lastTaskCheck;
        const diffMins = Math.floor(diffMs / 60000);
        
        if (diffMins < 5) { // Show recent results
          if (lastNewTasksFound.count > 0) {
            newTasksStatus = `🆕 Có ${lastNewTasksFound.count} task mới (${diffMins} phút trước)`;
          } else {
            newTasksStatus = `✅ Không có task mới (${diffMins} phút trước)`;
          }
        } else {
          newTasksStatus = `⏰ Lần check cuối: ${timeSinceLastCheck}`;
        }
      }

      statusInfo.innerHTML = `
        <div class="status-item">✅ Hệ thống: ${settings.autoCheck ? 'Đang hoạt động' : 'Đã tắt'}</div>
        <div class="status-item">👥 Tổng TTS: ${ttsList.length}</div>
        <div class="status-item">📤 Task đã gửi hôm nay: ${todayLogs.length}</div>
        <div class="status-item">🔍 Trạng thái task: ${newTasksStatus}</div>
        <div class="status-item">⏰ Lần check cuối: ${timeSinceLastCheck}</div>
        <div class="status-item">🔄 Tự động check: ${settings.autoCheck ? 'Bật' : 'Tắt'}</div>
        <div class="status-item">📝 Ghi log: ${settings.logging ? 'Bật' : 'Tắt'}</div>
        <div class="status-item">🚀 Auto-send: ${settings.autoSend ? 'Bật' : 'Tắt'}</div>
      `;
    });
  }

  // Extract spreadsheet ID from Google Sheets URL
  function extractSpreadsheetId(url) {
    const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : null;
  }

  // Check all TTS for new tasks
  async function checkAllTTSForNewTasks() {
    chrome.storage.local.get(['ttsList', 'settings'], async (result) => {
      const ttsList = result.ttsList || [];
      const settings = result.settings || {};
      
      if (ttsList.length === 0) {
        updateStatus("❌ Chưa có TTS nào được cấu hình", 'error');
        return;
      }

      let totalNewTasks = 0;
      let totalProcessed = 0;
      let newTasksDetails = [];
      let ttsWithNewTasks = [];

      // First pass: check all TTS for new tasks
      for (const tts of ttsList) {
        try {
          const newTasks = await checkTTSForNewTasks(tts);
          if (newTasks.length > 0) {
            totalNewTasks += newTasks.length;
            newTasksDetails.push({
              ttsName: tts.name,
              taskCount: newTasks.length,
              tasks: newTasks.map(t => t.task)
            });
            
            console.log(`🆕 Found ${newTasks.length} new tasks for ${tts.name}`);
            ttsWithNewTasks.push({ tts, newTasks });
          }
          totalProcessed++;
        } catch (error) {
          console.error(`Error checking TTS ${tts.name}:`, error);
        }
      }

      // Second pass: send tasks sequentially to avoid conflicts
      if (settings.autoSend && ttsWithNewTasks.length > 0) {
        console.log(`🚀 Auto-send enabled, sending tasks to ${ttsWithNewTasks.length} TTS sequentially`);
        updateStatus(`🚀 Đang gửi task cho ${ttsWithNewTasks.length} TTS...`, 'info');
        
        for (let i = 0; i < ttsWithNewTasks.length; i++) {
          const { tts, newTasks } = ttsWithNewTasks[i];
          console.log(`📤 Sending ${newTasks.length} tasks to ${tts.name} (${i + 1}/${ttsWithNewTasks.length})`);
          updateStatus(`📤 Đang gửi ${newTasks.length} task cho ${tts.name} (${i + 1}/${ttsWithNewTasks.length})...`, 'info');
          
          try {
            await sendTasksToTTS(tts, newTasks);
            console.log(`✅ Completed sending tasks to ${tts.name}`);
            updateStatus(`✅ Đã gửi xong task cho ${tts.name}`, 'success');
            
            // Wait a bit between different TTS to avoid conflicts
            if (i < ttsWithNewTasks.length - 1) {
              console.log(`⏳ Waiting 5 seconds before next TTS...`);
              updateStatus(`⏳ Đợi 5 giây trước khi gửi cho TTS tiếp theo...`, 'info');
              await new Promise(resolve => setTimeout(resolve, 5000));
            }
          } catch (error) {
            console.error(`❌ Error sending tasks to ${tts.name}:`, error);
            updateStatus(`❌ Lỗi gửi task cho ${tts.name}: ${error.message}`, 'error');
          }
        }
      } else if (ttsWithNewTasks.length > 0) {
        console.log(`⏸️ Auto-send disabled, skipping task sending for ${ttsWithNewTasks.length} TTS`);
        updateStatus(`⏸️ Auto-send tắt, bỏ qua việc gửi task cho ${ttsWithNewTasks.length} TTS`, 'info');
      }

      // Update last system check and new tasks info
      const now = new Date().toISOString();
      chrome.storage.local.set({ 
        lastSystemCheck: now,
        lastNewTasksFound: {
          count: totalNewTasks,
          timestamp: now,
          details: newTasksDetails
        }
      });

      if (totalNewTasks > 0) {
        updateStatus(`✅ Đã tìm thấy ${totalNewTasks} task mới cho ${totalProcessed} TTS`, 'success');
      } else {
        updateStatus(`ℹ️ Không có task mới cho ${totalProcessed} TTS`, 'info');
      }

      loadStatus();
    });
  }

  // Check specific TTS for new tasks
  async function checkTTSForNewTasks(tts) {
    try {
      console.log(`🔍 Checking TTS: ${tts.name}`);
      console.log(`📊 Spreadsheet ID: ${tts.spreadsheetId}`);
      console.log(`📋 Sheet Name: ${tts.sheetName}`);
      console.log(`📋 Using public sheet: ${tts.usePublicSheet ? 'Yes' : 'No'}`);
      
      // Get all current tasks using the unified getTasksFromSheet function
      const currentTasks = await getTasksFromSheet(tts);
      console.log(`✅ Total tasks found: ${currentTasks.length}`);

      // Get previously known tasks for this TTS
      const knownTasks = tts.knownTasks || [];
      console.log(`📋 Previously known tasks: ${knownTasks.length}`);

      // Create a map of known tasks for quick lookup
      const knownTaskMap = new Map();
      knownTasks.forEach(task => {
        // Use task name + description as unique identifier
        const key = `${task.task}|${task.description}`;
        knownTaskMap.set(key, task);
      });

      // Find new tasks by comparing with known tasks
      const newTasks = [];
      currentTasks.forEach(task => {
        const key = `${task.task}|${task.description}`;
        if (!knownTaskMap.has(key)) {
          newTasks.push(task);
          console.log(`🆕 New task detected: ${task.task}`);
        }
      });

      console.log(`🆕 New tasks found: ${newTasks.length}`);

      // Update TTS with new task count and known tasks
      chrome.storage.local.get(['ttsList'], (result) => {
        const ttsList = result.ttsList || [];
        const updatedList = ttsList.map(t => {
          if (t.id === tts.id) {
            return {
              ...t,
              lastCheck: new Date().toISOString(),
              lastTaskCount: currentTasks.length,
              knownTasks: currentTasks // Store all current tasks as known tasks
            };
          }
          return t;
        });
        
        chrome.storage.local.set({ ttsList: updatedList });
      });

      return newTasks;
    } catch (error) {
      console.error(`❌ Error checking TTS ${tts.name}:`, error);
      
      // Update status with specific error message
      updateStatus(`❌ Lỗi khi kiểm tra ${tts.name}: ${error.message}`, 'error');
      
      throw error;
    }
  }

  // Send tasks to specific TTS
  async function sendTasksToTTS(tts, tasks) {
    // First, try to find an existing Teams tab
    chrome.tabs.query({}, (allTabs) => {
      let teamsTab = null;
      
      // Look for existing Teams tab
      for (const tab of allTabs) {
        if (tab.url && (tab.url.includes('teams.microsoft.com') || 
                        tab.url.includes('teams.live.com') ||
                        tab.url.includes('teams.office.com') ||
                        tab.url.includes('teams.microsoft.com/v2/'))) {
          teamsTab = tab;
          break;
        }
      }
      
      if (teamsTab) {
        // Use existing Teams tab
        console.log(`✅ Found existing Teams tab, sending tasks to ${tts.name}`);
        sendTasksSequentially(teamsTab.id, tts, tasks, 0);
      } else {
        // Open new Teams tab
        console.log(`🔄 No Teams tab found, opening new Teams tab for ${tts.name}`);
        chrome.tabs.create({ 
          url: 'https://teams.microsoft.com',
          active: false // Open in background
        }, (newTab) => {
          if (chrome.runtime.lastError) {
            console.error('Error creating Teams tab:', chrome.runtime.lastError);
            updateStatus(`❌ Không thể mở tab Teams: ${chrome.runtime.lastError.message}`, 'error');
            return;
          }
          
          // Wait a bit for the page to load, then send tasks
          setTimeout(() => {
            sendTasksSequentially(newTab.id, tts, tasks, 0);
          }, 3000); // Wait 3 seconds for Teams to load
        });
      }
    });
  }

  // Send tasks sequentially
  function sendTasksSequentially(tabId, tts, tasks, currentIndex) {
    if (currentIndex >= tasks.length) {
      console.log(`✅ Completed sending ${tasks.length} tasks to ${tts.name}`);
      updateStatus(`✅ Đã gửi xong ${tasks.length} task cho ${tts.name}`, 'success');
      return;
    }
    
    console.log(`📤 Sending task ${currentIndex + 1}/${tasks.length} to ${tts.name}: ${tasks[currentIndex].task}`);

    const task = tasks[currentIndex];
    
    // Check if task was already sent
    if (settings.logging) {
      chrome.storage.local.get(['taskLogs'], (result) => {
        const logs = result.taskLogs || [];
        const alreadySent = logs.some(log => 
          log.taskName === task.task && log.recipientName === tts.name
        );
        
        if (alreadySent) {
          console.log(`⏭️ Skipping already sent task: ${task.task} → ${tts.name}`);
          sendTasksSequentially(tabId, tts, tasks, currentIndex + 1);
          return;
        }
        
        sendSingleTask(tabId, tts, task, () => {
          sendTasksSequentially(tabId, tts, tasks, currentIndex + 1);
        });
      });
    } else {
      sendSingleTask(tabId, tts, task, () => {
        sendTasksSequentially(tabId, tts, tasks, currentIndex + 1);
      });
    }
  }

  // Check if content script is ready
  function checkContentScriptReady(tabId) {
    return new Promise((resolve) => {
      chrome.tabs.sendMessage(tabId, { action: "ping" }, (response) => {
        if (chrome.runtime.lastError) {
          console.log('❌ Content script not ready:', chrome.runtime.lastError.message);
          resolve(false);
        } else if (response && response.success) {
          console.log('✅ Content script is ready');
          resolve(true);
        } else {
          console.log('❌ Content script responded but not ready');
          resolve(false);
        }
      });
    });
  }

  // Send single task
  function sendSingleTask(tabId, tts, task, callback) {
    const message = `🔔 *Task mới: ${task.task}*\n\n📝 Mô tả: ${task.description}\n`;
    let fullMessage = message;
    
    if (task.status) {
      fullMessage += `📊 Trạng thái: ${task.status}\n`;
    }
    if (task.comment) {
      fullMessage += `💬 Comment: ${task.comment}\n`;
    }
    fullMessage += `\n⏰ Thời gian làm việc: 30 phút\nVui lòng xác nhận nếu đã nhận task.`;

    // Function to attempt sending message with retry logic
    function attemptSendMessage(retryCount = 0) {
      chrome.tabs.sendMessage(tabId, {
        action: "sendMessage",
        message: fullMessage,
        userName: tts.name
      }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('Error sending message:', chrome.runtime.lastError);
          
          // If it's a connection error and we haven't retried too many times
          if (chrome.runtime.lastError.message.includes("Could not establish connection") && retryCount < 3) {
            console.log(`🔄 Retrying message send (attempt ${retryCount + 1}/3) for ${tts.name}`);
            
            // Wait a bit longer before retry
            setTimeout(() => {
              attemptSendMessage(retryCount + 1);
            }, 2000 * (retryCount + 1)); // Exponential backoff
            return;
          }
          
          // If all retries failed, try to inject content script manually
          if (retryCount >= 3) {
            console.log(`🔧 Attempting to inject content script manually for tab ${tabId}`);
          chrome.scripting.executeScript({
              target: { tabId: tabId },
              files: ['content.js']
            }, () => {
              if (chrome.runtime.lastError) {
                console.error('Failed to inject content script:', chrome.runtime.lastError);
              } else {
                console.log('✅ Content script injected, retrying message send');
                setTimeout(() => {
                  attemptSendMessage(0); // Reset retry count
                }, 1000);
                return;
              }
            });
          }
        } else if (response && response.success) {
          console.log(`✅ Sent task to ${tts.name}: ${task.task}`);
          
          // Log the sent task
          logSentTask(tts.name, task);
        }
        
        // Wait 2 seconds before next task
        setTimeout(callback, 2000);
      });
    }

    // Start the first attempt
    attemptSendMessage();
  }

  // Log task sent
  function logTaskSent(taskName, recipientName) {
    if (!settings.logging) return;
    
    const logEntry = {
      taskName: taskName,
      recipientName: recipientName,
      timestamp: new Date().toISOString(),
      date: new Date().toLocaleDateString('vi-VN'),
      time: new Date().toLocaleTimeString('vi-VN')
    };
    
    chrome.storage.local.get(['taskLogs'], (result) => {
      const logs = result.taskLogs || [];
      logs.push(logEntry);
      
      // Keep only last 1000 entries
      if (logs.length > 1000) {
        logs.splice(0, logs.length - 1000);
      }
      
      chrome.storage.local.set({ taskLogs: logs }, () => {
        console.log(`📝 Logged: ${taskName} → ${recipientName} at ${logEntry.time}`);
      });
    });
  }

  // Log system functions
  function logSentTask(ttsName, task, timestamp = new Date()) {
    const logEntry = {
      ttsName: ttsName,
      task: task.task,
      description: task.description,
      status: task.status,
      timestamp: timestamp.toISOString(),
      date: timestamp.toLocaleDateString('vi-VN'),
      time: timestamp.toLocaleTimeString('vi-VN')
    };

    chrome.storage.local.get(['sentTasksLog'], (result) => {
      const log = result.sentTasksLog || [];
      log.unshift(logEntry); // Add to beginning of array
      // Keep only last 1000 entries to prevent storage bloat
      if (log.length > 1000) {
        log.splice(1000);
      }
      chrome.storage.local.set({ sentTasksLog: log });
    });
  }

  function getSentTasksLog() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['sentTasksLog'], (result) => {
        resolve(result.sentTasksLog || []);
      });
    });
  }

  function clearSentTasksLog() {
    chrome.storage.local.set({ sentTasksLog: [] }, () => {
      updateStatus("🗑️ Đã xóa log task đã gửi", 'success');
    });
  }

  function displaySentTasksLog() {
    getSentTasksLog().then(log => {
      const logContainer = document.getElementById('sentTasksLogContainer');
      if (!logContainer) return;

      if (log.length === 0) {
        logContainer.innerHTML = '<p class="text-muted">📝 Chưa có task nào được gửi</p>';
        return;
      }

      let html = '<div class="log-header">';
      html += '<h4>📋 Danh sách task đã gửi</h4>';
      html += `<p class="text-muted">Tổng cộng: ${log.length} task</p>`;
      html += '</div>';

      // Group by date
      const groupedByDate = {};
      log.forEach(entry => {
        const date = entry.date;
        if (!groupedByDate[date]) {
          groupedByDate[date] = [];
        }
        groupedByDate[date].push(entry);
      });

      Object.keys(groupedByDate).sort((a, b) => new Date(b) - new Date(a)).forEach(date => {
        html += `<div class="log-date-group">`;
        html += `<h5>📅 ${date}</h5>`;
        
        groupedByDate[date].forEach(entry => {
          html += `<div class="log-entry">`;
          html += `<div class="log-entry-header">`;
          html += `<span class="log-time">🕐 ${entry.time}</span>`;
          html += `<span class="log-tts">👤 ${entry.ttsName}</span>`;
          html += `<span class="log-status status-${entry.status.toLowerCase()}">${entry.status}</span>`;
          html += `</div>`;
          html += `<div class="log-task-title">📝 ${entry.task}</div>`;
          if (entry.description) {
            html += `<div class="log-task-desc">📄 ${entry.description.substring(0, 100)}${entry.description.length > 100 ? '...' : ''}</div>`;
          }
          html += `</div>`;
        });
        
        html += `</div>`;
      });

      logContainer.innerHTML = html;
    });
  }

  // Start background monitoring
  function startBackgroundMonitoring() {
    // Send message to background script to start monitoring
    chrome.runtime.sendMessage({ action: 'startMonitoring' }, (response) => {
      if (response && response.success) {
        console.log('✅ Background monitoring started');
      } else {
        console.error('❌ Failed to start background monitoring');
      }
    });
  }

  // Initialize background monitoring
  startBackgroundMonitoring();
  
  // Also ensure monitoring is started when popup opens
  setTimeout(() => {
    console.log('🔄 Ensuring background monitoring is active...');
    startBackgroundMonitoring();
  }, 1000);
  
  // Also start monitoring when settings change
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && changes.settings) {
      console.log('Settings changed, restarting background monitoring...');
      startBackgroundMonitoring();
    }
  });

  // Test all Google Sheets connections
  function testAllGoogleSheets() {
    updateStatus("🧪 Đang test tất cả Google Sheets...", 'info');
    
    chrome.storage.local.get(['ttsList'], async (result) => {
      const ttsList = result.ttsList || [];
      
      if (ttsList.length === 0) {
        updateStatus("❌ Chưa có TTS nào được cấu hình", 'error');
        return;
      }

      let testResults = [];
      
      for (const tts of ttsList) {
        try {
          console.log(`🧪 Testing TTS: ${tts.name}`);
          await validateGoogleSheets(tts.spreadsheetId, tts.sheetName);
          testResults.push(`✅ ${tts.name}: OK`);
        } catch (error) {
          console.error(`❌ Test failed for ${tts.name}:`, error);
          testResults.push(`❌ ${tts.name}: ${error.message}`);
        }
      }

      const resultText = testResults.join('\n');
      updateStatus(`🧪 Kết quả test:\n${resultText}`, testResults.some(r => r.includes('❌')) ? 'error' : 'success');
    });
  }

  // Test API Key function
  function testApiKey() {
    updateStatus("🔑 Đang test API Key...", 'info');
    
    // Get API key from user input
    const apiKeyInput = document.getElementById('apiKeyInput');
    const apiKey = apiKeyInput ? apiKeyInput.value.trim() : '';
    
    if (!apiKey) {
      updateStatus("❌ Vui lòng nhập API Key vào ô input trước khi test.", 'error');
      showDebugInfo("❌ Không có API Key được nhập");
      return;
    }
    
    // Validate API Key format
    if (!apiKey.startsWith('AIzaSy') || apiKey.length !== 39) {
      updateStatus("❌ API Key không đúng format. Phải bắt đầu bằng 'AIzaSy' và có 39 ký tự.", 'error');
      showDebugInfo(`❌ API Key format không đúng: ${apiKey.substring(0, 10)}... (${apiKey.length} ký tự)`);
      return;
    }
    
    // Use the actual Google Sheets URL from the user's data
    const testSpreadsheetId = '12_JpHT9HcjfEANaJm7kb8fuPUNsYIKD_t8-UDAtgUf4';
    const testSheetName = 'Sheet1';
    
    const testUrl = `https://sheets.googleapis.com/v4/spreadsheets/${testSpreadsheetId}/values/${testSheetName}?key=${apiKey}`;
    console.log(`🌐 Testing API Key with URL: ${testUrl}`);
    showDebugInfo(`🔍 Testing API Key...\nURL: ${testUrl}`);

    fetch(testUrl)
      .then(response => {
        console.log(`📡 API Key test response: ${response.status} ${response.statusText}`);
        showDebugInfo(`📡 Response: ${response.status} ${response.statusText}`);
        
        if (!response.ok) {
          return response.text().then(text => { 
            console.error(`❌ API Key test failed: ${text}`);
            showDebugInfo(`❌ Error: ${text}`);
            throw new Error(`HTTP error ${response.status}: ${response.statusText}\n${text}`); 
          });
        }
        return response.json();
      })
      .then(data => {
        console.log(`✅ API Key test successful! Data received:`, data);
        showDebugInfo(`✅ Success! Found ${data.values?.length || 0} rows of data`);
        updateStatus(`✅ API Key hoạt động tốt! Đã nhận được ${data.values?.length || 0} dòng dữ liệu.`, 'success');
      })
      .catch(error => {
        console.error(`❌ API Key test failed:`, error);
        showDebugInfo(`❌ Failed: ${error.message}`);
        updateStatus(`❌ API Key test thất bại: ${error.message}`, 'error');
      });
  }

  // Print all tasks function
  async function printAllTasks() {
    updateStatus("📋 Đang in ra tất cả task...", 'info');
    
    chrome.storage.local.get(['ttsList'], async (result) => {
      const ttsList = result.ttsList || [];
      
      if (ttsList.length === 0) {
        updateStatus("❌ Chưa có TTS nào được cấu hình", 'error');
        return;
      }

      let allTasksInfo = [];
      
      for (const tts of ttsList) {
        try {
          console.log(`📋 Printing tasks for TTS: ${tts.name}`);
          const tasks = await getTasksFromSheet(tts);
          allTasksInfo.push({
            ttsName: tts.name,
            tasks: tasks,
            totalTasks: tasks.length
          });
        } catch (error) {
          console.error(`❌ Error printing tasks for ${tts.name}:`, error);
          allTasksInfo.push({
            ttsName: tts.name,
            error: error.message,
            tasks: []
          });
        }
      }

      // Display results
      let resultText = `📋 Kết quả in task:\n\n`;
      allTasksInfo.forEach(info => {
        if (info.error) {
          resultText += `❌ ${info.ttsName}: ${info.error}\n`;
        } else {
          resultText += `✅ ${info.ttsName}: ${info.totalTasks} task\n`;
          info.tasks.forEach((task, index) => {
            resultText += `  ${index + 1}. ${task.task} - ${task.description}\n`;
          });
        }
        resultText += `\n`;
      });

      updateStatus(resultText, 'info');
    });
  }

  // Get tasks from sheet (without updating lastTaskCount)
  async function getTasksFromSheet(tts) {
    try {
      console.log(`📋 Getting tasks from sheet: ${tts.name}`);
      
      // Check if we should use public sheet method
      const usePublicSheet = tts.usePublicSheet || false;
      
      if (usePublicSheet) {
        return await getTasksFromPublicSheet(tts);
      }
      
      // Get API key from user input or use default
      const apiKeyInput = document.getElementById('apiKeyInput');
      const apiKey = apiKeyInput && apiKeyInput.value.trim() ? apiKeyInput.value.trim() : 'AIzaSyCtxEGJDvhpzMpVXO-3-irpAwcCGoiM-Ws';
      
      if (!apiKey || apiKey === 'AIzaSyCtxEGJDvhpzMpVXO-3-irpAwcCGoiM-Ws') {
        throw new Error('API key không hợp lệ. Vui lòng nhập API key hợp lệ vào ô "API Key" trong tab "Thủ công".');
      }
      
      const apiUrl = `https://sheets.googleapis.com/v4/spreadsheets/${tts.spreadsheetId}/values/${tts.sheetName}?key=${apiKey}`;
      console.log(`🌐 API URL: ${apiUrl}`);
      
      const response = await fetch(apiUrl);
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const data = await response.json();
      
      if (!data.values || data.values.length < 2) {
        return [];
      }

      // Process tasks (Format: TASK, DESCRIPTION, STATUS, COMMENT)
      const tasks = data.values.slice(1).map((row, index) => {
        const [task, description, status, comment] = row.map(item => (item || '').trim());
        return {
          task: task || '',
          description: description || '',
          status: status || '',
          comment: comment || ''
        };
      }).filter(t => t.task && t.task.length > 0); // Accept any task with content

      console.log(`📋 Found ${tasks.length} tasks for ${tts.name}`);
      return tasks;
    } catch (error) {
      console.error(`❌ Error getting tasks for ${tts.name}:`, error);
      throw error;
    }
  }

  // New function to read public Google Sheets without API key
  async function getTasksFromPublicSheet(tts) {
    try {
      console.log(`📋 Getting tasks from public sheet: ${tts.name}`);
      
      // Convert Google Sheets URL to CSV export URL
      const spreadsheetId = tts.spreadsheetId;
      const sheetName = encodeURIComponent(tts.sheetName);
      const csvUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${sheetName}`;
      
      console.log(`🌐 CSV URL: ${csvUrl}`);
      
      const response = await fetch(csvUrl);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const csvText = await response.text();
      console.log(`📄 CSV data received: ${csvText.length} characters`);
      
      // Parse CSV data
      const rows = parseCSV(csvText);
      
      if (rows.length < 2) {
        return [];
      }

      // Process tasks (Format: TASK, DESCRIPTION, STATUS, COMMENT)
      const tasks = rows.slice(1).map((row, index) => {
        const [task, description, status, comment] = row.map(item => (item || '').trim());
        return {
          task: task || '',
          description: description || '',
          status: status || '',
          comment: comment || ''
        };
      }).filter(t => t.task && t.task.length > 0); // Accept any task with content

      console.log(`📋 Found ${tasks.length} tasks for ${tts.name}`);
      return tasks;
    } catch (error) {
      console.error(`❌ Error getting tasks from public sheet for ${tts.name}:`, error);
      throw error;
    }
  }

  // Simple CSV parser
  function parseCSV(csvText) {
    const rows = [];
    let currentRow = [];
    let currentField = '';
    let inQuotes = false;
    let i = 0;
    
    while (i < csvText.length) {
      const char = csvText[i];
      const nextChar = csvText[i + 1];
      
      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          // Escaped quote
          currentField += '"';
          i += 2;
        } else {
          // Toggle quote state
          inQuotes = !inQuotes;
          i++;
        }
      } else if (char === ',' && !inQuotes) {
        // End of field
        currentRow.push(currentField.trim());
        currentField = '';
        i++;
      } else if (char === '\n' && !inQuotes) {
        // End of row
        currentRow.push(currentField.trim());
        if (currentRow.length > 0 && currentRow.some(cell => cell.trim() !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
        i++;
      } else {
        // Regular character
        currentField += char;
        i++;
      }
    }
    
    // Handle the last field and row
    if (currentField.trim() !== '') {
      currentRow.push(currentField.trim());
    }
    if (currentRow.length > 0 && currentRow.some(cell => cell.trim() !== '')) {
      rows.push(currentRow);
    }
    
    return rows;
  }

  // Updated function to validate public Google Sheets
  async function validatePublicGoogleSheets(spreadsheetId, sheetName) {
    try {
      console.log(`🔍 Validating public Google Sheets: ${spreadsheetId}, Sheet: ${sheetName}`);
      
      const sheetNameEncoded = encodeURIComponent(sheetName);
      const csvUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${sheetNameEncoded}`;
      console.log(`🌐 Validation URL: ${csvUrl}`);
      
      const response = await fetch(csvUrl);
      console.log(`📡 Validation response: ${response.status} ${response.statusText}`);
      
      if (!response.ok) {
        let errorMessage = '';
        if (response.status === 403) {
          errorMessage = `Sheet không được chia sẻ công khai. Vui lòng chia sẻ Sheet với quyền "Anyone with the link can view".`;
        } else if (response.status === 404) {
          errorMessage = `Không tìm thấy Google Sheets. Kiểm tra lại URL.`;
        } else {
          errorMessage = `Lỗi ${response.status}: ${response.statusText}`;
        }
        throw new Error(errorMessage);
      }

      const csvText = await response.text();
      const rows = parseCSV(csvText);
      
      console.log(`✅ Validation successful: ${rows.length} rows found`);
      
      if (rows.length < 1) {
        throw new Error(`Sheet "${sheetName}" không có dữ liệu. Đảm bảo có ít nhất 1 dòng header.`);
      }

      // Check if sheet has the expected format
      const headers = rows[0];
      console.log(`📋 Headers found: ${headers.join(' | ')}`);
      
      if (headers.length < 2) {
        throw new Error(`Sheet cần có ít nhất 2 cột: TASK và DESCRIPTION. Hiện tại có ${headers.length} cột.`);
      }

      return true;
    } catch (error) {
      console.error(`❌ Validation error:`, error);
      throw error;
    }
  }

  // Debug print tasks function
  async function debugPrintTasks() {
    const debugResults = document.getElementById('debugResults');
    debugResults.innerHTML = '<div class="status-item">🔄 Đang in ra task...</div>';
    
    // Try to get API key from debug input first, then fall back to main input
    let apiKey = document.getElementById('debugApiKeyInput').value.trim();
    if (!apiKey) {
      apiKey = document.getElementById('apiKeyInput').value.trim();
    }
    const spreadsheetId = document.getElementById('debugSpreadsheetId').value.trim();
    const sheetName = document.getElementById('debugSheetName').value.trim() || 'Sheet1';
    const usePublicSheet = document.getElementById('debugUsePublicSheet') ? document.getElementById('debugUsePublicSheet').checked : false;
    
    if (!spreadsheetId) {
      debugResults.innerHTML = '<div class="status-item">❌ Vui lòng nhập Spreadsheet ID</div>';
      return;
    }
    
    if (!usePublicSheet && !apiKey) {
      debugResults.innerHTML = '<div class="status-item">❌ Vui lòng nhập API Key hoặc chọn "Sheet công khai"</div>';
      return;
    }
    
    try {
      if (usePublicSheet) {
        // Use public sheet method
        const sheetNameEncoded = encodeURIComponent(sheetName);
        const csvUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${sheetNameEncoded}`;
        console.log(`🐛 Debug public sheet URL: ${csvUrl}`);
        
        const response = await fetch(csvUrl);
        
        if (!response.ok) {
          let errorMessage = '';
          if (response.status === 403) {
            errorMessage = 'Sheet không được chia sẻ công khai. Vui lòng chia sẻ Sheet với quyền "Anyone with the link can view"';
          } else if (response.status === 404) {
            errorMessage = 'Không tìm thấy Google Sheets. Kiểm tra lại Spreadsheet ID';
          } else {
            errorMessage = `Lỗi ${response.status}: ${response.statusText}`;
          }
          debugResults.innerHTML = `<div class="status-item">❌ ${errorMessage}</div>`;
          return;
        }

        const csvText = await response.text();
        const rows = parseCSV(csvText);
        
        if (rows.length < 2) {
          debugResults.innerHTML = '<div class="status-item">⚠️ Không có dữ liệu hoặc dữ liệu không đủ</div>';
          return;
        }

        // Process and display tasks
        const headers = rows[0];
        const tasks = rows.slice(1).map((row, index) => {
          const [task, description, status, comment] = row.map(item => (item || '').trim());
          return {
            row: index + 1,
            task: task || '',
            description: description || '',
            status: status || '',
            comment: comment || ''
          };
        }).filter(t => t.task && t.task.length > 0); // Accept any task with content

        let resultHtml = `
          <div class="status-item">✅ Kết nối Sheet công khai thành công!</div>
          <div class="status-item">📊 Tổng số dòng: ${rows.length}</div>
          <div class="status-item">📋 Headers: ${headers.join(' | ')}</div>
          <div class="status-item">✅ Task hợp lệ: ${tasks.length}</div>
          <div style="margin-top: 10px; border-top: 1px solid #ddd; padding-top: 10px;">
            <strong>📋 Chi tiết các task:</strong>
          </div>
        `;
        
        tasks.forEach((task, index) => {
          resultHtml += `
            <div class="status-item" style="margin-left: 15px; border-left: 2px solid #0078d4; padding-left: 10px;">
              <strong>Task ${index + 1} (Dòng ${task.row}):</strong><br>
              📝 <strong>Task:</strong> ${task.task}<br>
              📄 <strong>Mô tả:</strong> ${task.description}<br>
              ${task.status ? `📊 <strong>Trạng thái:</strong> ${task.status}<br>` : ''}
              ${task.comment ? `💬 <strong>Comment:</strong> ${task.comment}<br>` : ''}
            </div>
          `;
        });
        
        debugResults.innerHTML = resultHtml;
      } else {
        // Use API key method
        const apiUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${sheetName}?key=${apiKey}`;
        console.log(`🐛 Debug API URL: ${apiUrl}`);
        
        const response = await fetch(apiUrl);
        
        if (!response.ok) {
          const errorText = await response.text();
          debugResults.innerHTML = `<div class="status-item">❌ Lỗi HTTP ${response.status}: ${errorText}</div>`;
          return;
        }

        const data = await response.json();
        
        if (!data.values || data.values.length < 2) {
          debugResults.innerHTML = '<div class="status-item">⚠️ Không có dữ liệu hoặc dữ liệu không đủ</div>';
          return;
        }

        // Process and display tasks
        const headers = data.values[0];
        const tasks = data.values.slice(1).map((row, index) => {
          const [task, description, status, comment] = row.map(item => (item || '').trim());
          return {
            row: index + 1,
            task: task || '',
            description: description || '',
            status: status || '',
            comment: comment || ''
          };
        }).filter(t => t.task && t.task.length > 0); // Accept any task with content

        let resultHtml = `
          <div class="status-item">✅ Kết nối API thành công!</div>
          <div class="status-item">📊 Tổng số dòng: ${data.values.length}</div>
          <div class="status-item">📋 Headers: ${headers.join(' | ')}</div>
          <div class="status-item">✅ Task hợp lệ: ${tasks.length}</div>
          <div style="margin-top: 10px; border-top: 1px solid #ddd; padding-top: 10px;">
            <strong>📋 Chi tiết các task:</strong>
          </div>
        `;
        
        tasks.forEach((task, index) => {
          resultHtml += `
            <div class="status-item" style="margin-left: 15px; border-left: 2px solid #0078d4; padding-left: 10px;">
              <strong>Task ${index + 1} (Dòng ${task.row}):</strong><br>
              📝 <strong>Task:</strong> ${task.task}<br>
              📄 <strong>Mô tả:</strong> ${task.description}<br>
              ${task.status ? `📊 <strong>Trạng thái:</strong> ${task.status}<br>` : ''}
              ${task.comment ? `💬 <strong>Comment:</strong> ${task.comment}<br>` : ''}
            </div>
          `;
        });
        
        debugResults.innerHTML = resultHtml;
      }
      
    } catch (error) {
      console.error('Debug print tasks error:', error);
      debugResults.innerHTML = `<div class="status-item">❌ Lỗi: ${error.message}</div>`;
    }
  }

  // Debug test connection function
  async function debugTestConnection() {
    const debugResults = document.getElementById('debugResults');
    debugResults.innerHTML = '<div class="status-item">🔄 Đang test kết nối...</div>';
    
    // Try to get API key from debug input first, then fall back to main input
    let apiKey = document.getElementById('debugApiKeyInput').value.trim();
    if (!apiKey) {
      apiKey = document.getElementById('apiKeyInput').value.trim();
    }
    const spreadsheetId = document.getElementById('debugSpreadsheetId').value.trim();
    const sheetName = document.getElementById('debugSheetName').value.trim() || 'Sheet1';
    const usePublicSheet = document.getElementById('debugUsePublicSheet') ? document.getElementById('debugUsePublicSheet').checked : false;
    
    if (!spreadsheetId) {
      debugResults.innerHTML = '<div class="status-item">❌ Vui lòng nhập Spreadsheet ID</div>';
      return;
    }
    
    if (!usePublicSheet && !apiKey) {
      debugResults.innerHTML = '<div class="status-item">❌ Vui lòng nhập API Key hoặc chọn "Sheet công khai"</div>';
      return;
    }
    
    try {
      if (usePublicSheet) {
        // Test public sheet
        const sheetNameEncoded = encodeURIComponent(sheetName);
        const csvUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${sheetNameEncoded}`;
        console.log(`🐛 Debug public sheet test URL: ${csvUrl}`);
        
        const response = await fetch(csvUrl);
        
        if (!response.ok) {
          let errorMessage = '';
          if (response.status === 403) {
            errorMessage = 'Sheet không được chia sẻ công khai. Vui lòng chia sẻ Sheet với quyền "Anyone with the link can view"';
          } else if (response.status === 404) {
            errorMessage = 'Không tìm thấy Google Sheets. Kiểm tra lại Spreadsheet ID';
          } else {
            errorMessage = `Lỗi ${response.status}: ${response.statusText}`;
          }
          
          debugResults.innerHTML = `<div class="status-item">❌ ${errorMessage}</div>`;
          return;
        }

        const csvText = await response.text();
        const rows = parseCSV(csvText);
        
        let resultHtml = `
          <div class="status-item">✅ Kết nối Sheet công khai thành công!</div>
          <div class="status-item">📊 Response status: ${response.status}</div>
          <div class="status-item">📋 Tổng số dòng: ${rows.length}</div>
        `;
        
        if (rows.length > 0) {
          resultHtml += `<div class="status-item">📋 Headers: ${rows[0].join(' | ')}</div>`;
        }
        
        debugResults.innerHTML = resultHtml;
      } else {
        // Test with API key
        const apiUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${sheetName}?key=${apiKey}`;
        console.log(`🐛 Debug API test URL: ${apiUrl}`);
        
        const response = await fetch(apiUrl);
        
        if (!response.ok) {
          const errorText = await response.text();
          let errorMessage = '';
          
          try {
            const errorData = JSON.parse(errorText);
            if (errorData.error) {
              if (errorData.error.code === 400 && errorData.error.message.includes('API key')) {
                errorMessage = 'API key không hợp lệ';
              } else if (errorData.error.code === 403) {
                errorMessage = 'Không có quyền truy cập. Đảm bảo Google Sheets được chia sẻ công khai';
              } else if (errorData.error.code === 404) {
                errorMessage = 'Không tìm thấy Google Sheets. Kiểm tra lại Spreadsheet ID';
              } else {
                errorMessage = `Lỗi ${errorData.error.code}: ${errorData.error.message}`;
              }
            } else {
              errorMessage = `Lỗi ${response.status}: ${response.statusText}`;
            }
          } catch (parseError) {
            errorMessage = `Lỗi ${response.status}: ${errorText}`;
          }
          
          debugResults.innerHTML = `<div class="status-item">❌ ${errorMessage}</div>`;
          return;
        }

        const data = await response.json();
        
        let resultHtml = `
          <div class="status-item">✅ Kết nối API thành công!</div>
          <div class="status-item">📊 Response status: ${response.status}</div>
          <div class="status-item">📋 Tổng số dòng: ${data.values?.length || 0}</div>
        `;
        
        if (data.values && data.values.length > 0) {
          resultHtml += `<div class="status-item">📋 Headers: ${data.values[0].join(' | ')}</div>`;
        }
        
        debugResults.innerHTML = resultHtml;
      }
      
    } catch (error) {
      console.error('Debug test connection error:', error);
      debugResults.innerHTML = `<div class="status-item">❌ Lỗi kết nối: ${error.message}</div>`;
    }
  }
  
  // Show debug info
  function showDebugInfo(message) {
    const debugInfo = document.getElementById('debugInfo');
    const debugContent = document.getElementById('debugContent');
    
    if (debugInfo && debugContent) {
      debugInfo.style.display = 'block';
      debugContent.innerHTML = message;
    }
  }
  
  // Check API key validity
  async function checkApiKeyValidity(apiKey) {
    if (!apiKey || apiKey === 'AIzaSyCtxEGJDvhpzMpVXO-3-irpAwcCGoiM-Ws') {
      return { valid: false, message: 'API key không hợp lệ hoặc chưa được nhập' };
    }
    
    try {
      // Test with a known working spreadsheet
      const testSpreadsheetId = '12_JpHT9HcjfEANaJm7kb8fuPUNsYIKD_t8-UDAtgUf4';
      const testSheetName = 'Sheet1';
      const apiUrl = `https://sheets.googleapis.com/v4/spreadsheets/${testSpreadsheetId}/values/${testSheetName}?key=${apiKey}`;
      
      const response = await fetch(apiUrl);
      
      if (!response.ok) {
        const errorText = await response.text();
        try {
          const errorData = JSON.parse(errorText);
          if (errorData.error && errorData.error.code === 400 && errorData.error.message.includes('API key')) {
            return { valid: false, message: 'API key không hợp lệ' };
          }
        } catch (parseError) {
          // Ignore parse errors
        }
        return { valid: false, message: `Lỗi HTTP ${response.status}` };
      }
      
      return { valid: true, message: 'API key hợp lệ' };
    } catch (error) {
      return { valid: false, message: `Lỗi kết nối: ${error.message}` };
    }
  }
  
  // Add event listener for API Key input to show debug info and warning
  document.addEventListener('DOMContentLoaded', () => {
    const apiKeyInput = document.getElementById('apiKeyInput');
    const apiKeyWarning = document.getElementById('apiKeyWarning');
    
    // Add event listener for copy API key button
    const copyApiKeyBtn = document.getElementById('copyApiKeyBtn');
    if (copyApiKeyBtn) {
      copyApiKeyBtn.addEventListener('click', () => {
        const mainApiKeyInput = document.getElementById('apiKeyInput');
        const debugApiKeyInput = document.getElementById('debugApiKeyInput');
        
        if (mainApiKeyInput && debugApiKeyInput && mainApiKeyInput.value.trim()) {
          debugApiKeyInput.value = mainApiKeyInput.value.trim();
          updateStatus("✅ Đã copy API Key từ tab 'Thủ công' sang tab 'Debug'", 'success');
        } else {
          updateStatus("❌ Không có API Key trong tab 'Thủ công' để copy", 'error');
        }
      });
    }
    
    if (apiKeyInput) {
      apiKeyInput.addEventListener('input', (event) => {
        const apiKey = event.target.value.trim();
        
        // Show/hide warning message
        if (apiKeyWarning) {
          if (!apiKey || apiKey === 'AIzaSyCtxEGJDvhpzMpVXO-3-irpAwcCGoiM-Ws') {
            apiKeyWarning.style.display = 'block';
          } else {
            apiKeyWarning.style.display = 'none';
          }
        }
        
        if (apiKey) {
          if (apiKey.startsWith('AIzaSy') && apiKey.length === 39) {
            showDebugInfo(`✅ API Key format OK: ${apiKey.substring(0, 10)}...`);
          } else {
            showDebugInfo(`⚠️ API Key format: ${apiKey.substring(0, 10)}... (${apiKey.length} chars)`);
          }
        } else {
          document.getElementById('debugInfo').style.display = 'none';
        }
      });
      
      // Check initial state
      const initialApiKey = apiKeyInput.value.trim();
      if (apiKeyWarning && (!initialApiKey || initialApiKey === 'AIzaSyCtxEGJDvhpzMpVXO-3-irpAwcCGoiM-Ws')) {
        apiKeyWarning.style.display = 'block';
      }
      
      // Show initial API key status
      if (!initialApiKey || initialApiKey === 'AIzaSyCtxEGJDvhpzMpVXO-3-irpAwcCGoiM-Ws') {
        updateStatus("⚠️ Vui lòng nhập Google Sheets API Key hợp lệ để sử dụng tính năng đọc task", 'warning');
      } else {
        // Check API key validity
        checkApiKeyValidity(initialApiKey).then(result => {
          if (result.valid) {
            updateStatus("✅ API Key hợp lệ và đã được cấu hình", 'success');
          } else {
            updateStatus(`⚠️ API Key có vấn đề: ${result.message}`, 'warning');
          }
        });
      }
    }
  });
});