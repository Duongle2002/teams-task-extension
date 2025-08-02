// Background service worker for Teams Task Sender
let monitoringInterval = null;

// Initialize background monitoring
chrome.runtime.onStartup.addListener(() => {
  console.log('🚀 Teams Task Sender started');
  startBackgroundMonitoring();
});

chrome.runtime.onInstalled.addListener(() => {
  console.log('🚀 Teams Task Sender installed');
  startBackgroundMonitoring();
});

// Parse CSV data with proper handling of quoted fields and multi-line cells
function parseCSV(csvText) {
  const rows = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;
  let i = 0;

  while (i < csvText.length) {
    const char = csvText[i];
    
    if (char === '"') {
      if (inQuotes && csvText[i + 1] === '"') {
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
      if (currentRow.some(field => field.length > 0)) {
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

  // Handle last field and row
  if (currentField.trim().length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some(field => field.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

// Get tasks from public Google Sheet
async function getTasksFromPublicSheet(tts) {
  try {
    const csvUrl = `https://docs.google.com/spreadsheets/d/${tts.spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tts.sheetName)}`;
    
    const response = await fetch(csvUrl);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const csvText = await response.text();
    const rows = parseCSV(csvText);

    if (rows.length < 2) {
      return [];
    }

    // Process tasks (Format: TASK, DESCRIPTION, STATUS, COMMENT)
    const tasks = rows.slice(1).map(row => {
      const [task, description, status, comment] = row.map(item => (item || '').trim());
      return {
        task: task || '',
        description: description || '',
        status: status || '',
        comment: comment || ''
      };
    }).filter(t => t.task && t.task.length > 0); // Accept any task with content

    return tasks;
  } catch (error) {
    console.error('Error fetching from public sheet:', error);
    throw error;
  }
}

// Get tasks from Google Sheet (API key method)
async function getTasksFromSheetAPI(tts) {
  try {
    const apiUrl = `https://sheets.googleapis.com/v4/spreadsheets/${tts.spreadsheetId}/values/${tts.sheetName}?key=AIzaSyBxGu08HQ657ZpWXcsc7D0azG0S65HjqJQ`;
    
    const response = await fetch(apiUrl);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    
    if (!data.values || data.values.length < 2) {
      return [];
    }

    // Process tasks (Format: TASK, DESCRIPTION, STATUS, COMMENT)
    const tasks = data.values.slice(1).map(row => {
      const [task, description, status, comment] = row.map(item => (item || '').trim());
      return {
        task: task || '',
        description: description || '',
        status: status || '',
        comment: comment || ''
      };
    }).filter(t => t.task && t.task.length > 0); // Accept any task with content

    return tasks;
  } catch (error) {
    console.error('Error fetching from sheet API:', error);
    throw error;
  }
}

// Get tasks from sheet (dispatcher function)
async function getTasksFromSheet(tts) {
  if (tts.usePublicSheet) {
    return await getTasksFromPublicSheet(tts);
  } else {
    return await getTasksFromSheetAPI(tts);
  }
}

// Start background monitoring
function startBackgroundMonitoring() {
  // Clear existing interval
  if (monitoringInterval) {
    clearInterval(monitoringInterval);
    monitoringInterval = null;
    console.log('🔄 Cleared existing monitoring interval');
  }

  // Load settings and start monitoring
  chrome.storage.local.get(['settings'], (result) => {
    const settings = result.settings || {
      autoCheck: true,
      autoSend: true,
      logging: true,
      checkInterval: 300000 // 5 minutes
    };

    console.log(`⚙️ Settings loaded: autoCheck=${settings.autoCheck}, checkInterval=${settings.checkInterval}ms`);

    if (settings.autoCheck) {
      console.log(`🔄 Starting background monitoring with interval: ${settings.checkInterval}ms (${Math.round(settings.checkInterval/60000)} minutes)`);
      monitoringInterval = setInterval(() => {
        console.log('⏰ Background check triggered by interval');
        checkForNewTasks();
      }, settings.checkInterval);
      
      // Also trigger an immediate check
      console.log('🚀 Triggering immediate check...');
      checkForNewTasks();
    } else {
      console.log('⏸️ Auto-check is disabled, monitoring not started');
    }
  });
}

// Check for new tasks
async function checkForNewTasks() {
  try {
    console.log('🔍 Background check for new tasks...');
    
    chrome.storage.local.get(['ttsList', 'settings'], async (result) => {
      const ttsList = result.ttsList || [];
      const settings = result.settings || {};
      
      if (ttsList.length === 0) {
        console.log('ℹ️ No TTS configured');
        return;
      }

      console.log(`📊 Checking ${ttsList.length} TTS for new tasks...`);
      let totalNewTasks = 0;
      let totalProcessed = 0;
      let newTasksDetails = [];
      let ttsWithNewTasks = [];

      // First pass: check all TTS for new tasks
      for (const tts of ttsList) {
        try {
          console.log(`🔍 Checking TTS: ${tts.name}`);
          const newTasks = await checkTTSForNewTasks(tts);
          
                  if (newTasks.length > 0) {
          totalNewTasks += newTasks.length;
          newTasksDetails.push({
            ttsName: tts.name,
            taskCount: newTasks.length,
            tasks: newTasks.map(t => t.task)
          });
          
          console.log(`🆕 Found ${newTasks.length} new tasks for ${tts.name} - Will send immediately!`);
          ttsWithNewTasks.push({ tts, newTasks });
        } else {
          console.log(`ℹ️ No new tasks for ${tts.name}`);
        }
          totalProcessed++;
        } catch (error) {
          console.error(`❌ Error checking TTS ${tts.name}:`, error);
        }
      }

      // Second pass: send tasks immediately when found
      if (settings.autoSend && ttsWithNewTasks.length > 0) {
        console.log(`🚀 Auto-send enabled, sending ${totalNewTasks} tasks to ${ttsWithNewTasks.length} TTS immediately`);
        
        // Send tasks immediately for each TTS
        for (let i = 0; i < ttsWithNewTasks.length; i++) {
          const { tts, newTasks } = ttsWithNewTasks[i];
          console.log(`📤 Sending ${newTasks.length} tasks to ${tts.name} immediately (${i + 1}/${ttsWithNewTasks.length})`);
          
          try {
            // Send tasks immediately without waiting
            await sendTasksToTTS(tts, newTasks);
            console.log(`✅ Completed sending tasks to ${tts.name}`);
            
            // Minimal delay between different TTS to avoid conflicts (reduced from 5s to 2s)
            if (i < ttsWithNewTasks.length - 1) {
              console.log(`⏳ Waiting 2 seconds before next TTS...`);
              await new Promise(resolve => setTimeout(resolve, 2000));
            }
          } catch (error) {
            console.error(`❌ Error sending tasks to ${tts.name}:`, error);
          }
        }
        
        console.log(`✅ All tasks sent immediately to ${ttsWithNewTasks.length} TTS`);
      } else if (ttsWithNewTasks.length > 0) {
        console.log(`⏸️ Auto-send disabled, skipping task sending for ${ttsWithNewTasks.length} TTS`);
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
        console.log(`✅ Found ${totalNewTasks} new tasks for ${totalProcessed} TTS`);
        console.log(`📋 New tasks details:`, newTasksDetails);
        console.log(`🚀 All tasks will be sent immediately to TTS!`);
      } else {
        console.log(`ℹ️ No new tasks found for ${totalProcessed} TTS`);
      }
    });
  } catch (error) {
    console.error('❌ Error in background check:', error);
  }
}

// Check specific TTS for new tasks
async function checkTTSForNewTasks(tts) {
  try {
    const currentTasks = await getTasksFromSheet(tts);
    
    // Get previously known tasks for this TTS
    const knownTasks = tts.knownTasks || [];
    console.log(`📋 Previously known tasks for ${tts.name}: ${knownTasks.length}`);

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
        console.log(`🆕 New task detected for ${tts.name}: ${task.task}`);
      }
    });

    console.log(`🆕 New tasks found for ${tts.name}: ${newTasks.length}`);
    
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
    console.error(`Error checking TTS ${tts.name}:`, error);
    throw error;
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

async function sendTasksToTTS(tts, tasks) {
  return new Promise((resolve) => {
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
        sendTasksSequentially(teamsTab.id, tts, tasks, 0, resolve);
      } else {
        // Open new Teams tab
        console.log(`🔄 No Teams tab found, opening new Teams tab for ${tts.name}`);
        chrome.tabs.create({ 
          url: 'https://teams.microsoft.com',
          active: false // Open in background
        }, (newTab) => {
          if (chrome.runtime.lastError) {
            console.error('Error creating Teams tab:', chrome.runtime.lastError);
            resolve();
            return;
          }
          
                  // Wait minimal time for the page to load, then send tasks immediately
        setTimeout(() => {
          console.log(`🚀 Teams tab ready, sending tasks immediately to ${tts.name}`);
          sendTasksSequentially(newTab.id, tts, tasks, 0, resolve);
        }, 2000); // Reduced wait time from 3s to 2s for faster response
        });
      }
    });
  });
}

// Send tasks sequentially
function sendTasksSequentially(tabId, tts, tasks, currentIndex, callback) {
  if (currentIndex >= tasks.length) {
    console.log(`✅ Completed sending ${tasks.length} tasks to ${tts.name}`);
    callback();
    return;
  }

  console.log(`📤 Sending task ${currentIndex + 1}/${tasks.length} to ${tts.name}: ${tasks[currentIndex].task}`);

  const task = tasks[currentIndex];
  
  sendSingleTask(tabId, tts, task, () => {
    sendTasksSequentially(tabId, tts, tasks, currentIndex + 1, callback);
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
        
        // Log the sent task with full information
        logSentTask(tts.name, task);
      }
      
      // Wait minimal time before next task for faster sending
      setTimeout(callback, 1000); // Reduced from 2s to 1s for faster task sending
    });
  }

  // Start the first attempt
  attemptSendMessage();
}

// Log task sent
function logTaskSent(taskName, recipientName) {
  chrome.storage.local.get(['sentTasksLog', 'settings'], (result) => {
    const log = result.sentTasksLog || [];
    const settings = result.settings || {};
    
    if (settings.logging === false) return;
    
    const logEntry = {
      ttsName: recipientName,
      task: taskName,
      description: '', // Will be filled by the calling function
      status: '',
      timestamp: new Date().toISOString(),
      date: new Date().toLocaleDateString('vi-VN'),
      time: new Date().toLocaleTimeString('vi-VN')
    };
    
    log.unshift(logEntry); // Add to beginning of array
    // Keep only last 1000 entries to prevent storage bloat
    if (log.length > 1000) {
      log.splice(1000);
    }
    
    chrome.storage.local.set({ sentTasksLog: log }, () => {
      console.log(`📝 Logged: ${taskName} → ${recipientName} at ${logEntry.time}`);
    });
  });
}

// Log sent task with full information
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

// Handle messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // If this is the first message after startup, ensure monitoring is active
  if (!monitoringInterval) {
    console.log('🔄 No monitoring interval found, starting background monitoring...');
    startBackgroundMonitoring();
  }
  
  console.log(`📨 Received message from popup: ${request.action}`);
  
  if (request.action === 'startMonitoring') {
    console.log('🚀 Starting background monitoring...');
    startBackgroundMonitoring();
    sendResponse({ success: true });
  } else if (request.action === 'stopMonitoring') {
    console.log('⏹️ Stopping background monitoring...');
    if (monitoringInterval) {
      clearInterval(monitoringInterval);
      monitoringInterval = null;
    }
    sendResponse({ success: true });
  } else if (request.action === 'checkForNewTasks') {
    console.log('🔍 Manual check requested from popup');
    checkForNewTasks();
    sendResponse({ success: true });
  } else if (request.action === 'getStatus') {
    console.log('📊 Status requested from popup');
    const status = {
      monitoringActive: monitoringInterval !== null,
      lastCheck: new Date().toISOString(),
      intervalId: monitoringInterval ? 'active' : 'null'
    };
    sendResponse({ success: true, status });
  } else if (request.action === 'getMonitoringInfo') {
    console.log('📊 Monitoring info requested from popup');
    chrome.storage.local.get(['settings'], (result) => {
      const settings = result.settings || {};
      const status = {
        monitoringActive: monitoringInterval !== null,
        autoCheck: settings.autoCheck || false,
        checkInterval: settings.checkInterval || 300000,
        intervalMinutes: Math.round((settings.checkInterval || 300000) / 60000),
        lastCheck: new Date().toISOString()
      };
      sendResponse({ success: true, status });
    });
    return true; // Keep message channel open for async response
  }
  return true;
});

// Handle storage changes
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.settings) {
    console.log('⚙️ Settings changed, restarting monitoring...');
    console.log('📊 Changed settings:', changes.settings);
    
    // Small delay to ensure settings are fully updated
    setTimeout(() => {
      startBackgroundMonitoring();
    }, 100);
  }
});
