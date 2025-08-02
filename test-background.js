// Test script để kiểm tra background script
console.log('🧪 Testing background script...');

// Test 1: Kiểm tra background script có chạy không
chrome.runtime.sendMessage({ action: 'getStatus' }, (response) => {
  console.log('📊 Background status response:', response);
  
  if (chrome.runtime.lastError) {
    console.error('❌ Background script error:', chrome.runtime.lastError);
  } else if (response && response.success) {
    console.log('✅ Background script is working');
    console.log('📋 Status:', response.status);
  } else {
    console.log('❌ Background script not responding properly');
  }
});

// Test 2: Kiểm tra storage
chrome.storage.local.get(['settings', 'ttsList'], (result) => {
  console.log('📦 Storage data:', result);
  
  const settings = result.settings || {};
  const ttsList = result.ttsList || [];
  
  console.log('⚙️ Settings:', settings);
  console.log('👥 TTS List:', ttsList);
  
  if (ttsList.length === 0) {
    console.log('⚠️ No TTS configured');
  } else {
    console.log(`✅ Found ${ttsList.length} TTS configured`);
  }
});

// Test 3: Manual check
setTimeout(() => {
  console.log('🔍 Triggering manual check...');
  chrome.runtime.sendMessage({ action: 'checkForNewTasks' }, (response) => {
    console.log('📤 Manual check response:', response);
  });
}, 2000); 