// Content script ready signal
console.log('🚀 Teams Task Sender content script loaded and ready');

// Hàm tìm kiếm input box với nhiều selectors khác nhau
function findTeamsInputBox() {
  const selectors = [
    // Selector chính xác từ Teams (mới nhất)
    '[data-tid="ckeditor"][contenteditable="true"]',
    'div[data-tid="ckeditor"][contenteditable="true"]',
    '[data-tid="ckeditor"]',
    // Selectors cho Teams web mới
    '[data-tid="ckeditor-replyConversation"] div[contenteditable="true"]',
    '[data-tid="ckeditor-replyConversation"] [contenteditable="true"]',
    '[data-tid="ckeditor-replyConversation"]',
    // Selectors cho Teams v2
    '[data-tid="ckeditor"] div[contenteditable="true"]',
    '[data-tid="ckeditor"] [contenteditable="true"]',
    // Selectors chung
    '[contenteditable="true"]',
    'div[contenteditable="true"]',
    // Selectors cho input box
    'input[type="text"]',
    'textarea',
    // Selectors cho Teams chat
    '[data-tid="chat-input"]',
    '[data-tid="message-input"]',
    '[data-tid="reply-input"]'
  ];

  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) {
      console.log('Found input box with selector:', selector);
      console.log('Element details:', {
        tagName: element.tagName,
        className: element.className,
        dataTid: element.getAttribute('data-tid'),
        contenteditable: element.getAttribute('contenteditable'),
        placeholder: element.getAttribute('placeholder'),
        ariaLabel: element.getAttribute('aria-label')
      });
      return element;
    }
  }
  return null;
}

// Phương pháp mới: Keyboard simulation thực tế
function insertTextViaRealKeyboard(element, text) {
  return new Promise((resolve) => {
    try {
      console.log('⌨️ Starting real keyboard simulation...');
      
      // Focus element trước
      element.focus();
      
      // Đợi một chút để đảm bảo focus
      setTimeout(() => {
        let currentIndex = 0;
        
        function typeNextChar() {
          if (currentIndex >= text.length) {
            console.log('✅ Keyboard simulation completed');
            resolve(true);
    return;
  }

          const char = text[currentIndex];
          console.log(`⌨️ Typing character ${currentIndex + 1}/${text.length}: "${char}"`);
          
          // Tạo keyboard events thực tế
          const keyDownEvent = new KeyboardEvent('keydown', {
            key: char,
            code: `Key${char.toUpperCase()}`,
            keyCode: char.charCodeAt(0),
            which: char.charCodeAt(0),
            bubbles: true,
            cancelable: true,
            composed: true
          });
          
          const keyPressEvent = new KeyboardEvent('keypress', {
            key: char,
            code: `Key${char.toUpperCase()}`,
            keyCode: char.charCodeAt(0),
            which: char.charCodeAt(0),
            bubbles: true,
            cancelable: true,
            composed: true
          });
          
          const keyUpEvent = new KeyboardEvent('keyup', {
            key: char,
            code: `Key${char.toUpperCase()}`,
            keyCode: char.charCodeAt(0),
            which: char.charCodeAt(0),
            bubbles: true,
            cancelable: true,
            composed: true
          });
          
          // Dispatch events
          element.dispatchEvent(keyDownEvent);
          element.dispatchEvent(keyPressEvent);
          
          // Tạo input event
          const inputEvent = new InputEvent('input', {
            data: char,
            bubbles: true,
            cancelable: true,
            composed: true
          });
          element.dispatchEvent(inputEvent);
          
          element.dispatchEvent(keyUpEvent);
          
          currentIndex++;
          
          // Đợi một chút trước khi gõ ký tự tiếp theo
          setTimeout(typeNextChar, 50);
        }
        
        // Bắt đầu typing
        typeNextChar();
        
      }, 100);
      
    } catch (error) {
      console.log('❌ Real keyboard simulation error:', error);
      resolve(false);
    }
  });
}

// Phương pháp mới: Sử dụng clipboard với delay
function insertTextViaClipboardWithDelay(element, text) {
  return new Promise((resolve) => {
    try {
      console.log('📋 Starting clipboard with delay...');
      
      // Focus element
      element.focus();
      
      setTimeout(() => {
        navigator.clipboard.writeText(text).then(() => {
          console.log('📋 Text copied to clipboard');
          
          setTimeout(() => {
            // Thử paste
            document.execCommand('paste');
            console.log('📋 Paste command executed');
            
            setTimeout(() => {
              const hasText = element.textContent.includes(text.substring(0, 10));
              console.log('📋 Clipboard result:', hasText);
              resolve(hasText);
            }, 500);
            
          }, 200);
          
        }).catch((error) => {
          console.log('❌ Clipboard error:', error);
          resolve(false);
        });
        
      }, 300);
      
    } catch (error) {
      console.log('❌ Clipboard with delay error:', error);
      resolve(false);
    }
  });
}

// Phương pháp mới: Sử dụng execCommand với focus management
function insertTextViaExecCommandWithFocus(element, text) {
  return new Promise((resolve) => {
    try {
      console.log('🎯 Starting execCommand with focus management...');
      
      // Xóa placeholder trước
      const placeholder = element.querySelector('.ck-placeholder');
      if (placeholder) {
        placeholder.remove();
      }
      
      // Focus và đợi
      element.focus();
      
      setTimeout(() => {
        // Thử insertText
        const success = document.execCommand('insertText', false, text);
        console.log('🎯 ExecCommand result:', success);
        
        setTimeout(() => {
          const hasText = element.textContent.includes(text.substring(0, 10));
          console.log('🎯 ExecCommand final result:', hasText);
          resolve(hasText);
        }, 500);
        
      }, 200);
      
    } catch (error) {
      console.log('❌ ExecCommand with focus error:', error);
      resolve(false);
    }
  });
}

// Phương pháp mới: Xử lý CKEditor với retry mechanism
function insertTextViaCKEditorWithRetry(element, text) {
  return new Promise((resolve) => {
    let attempts = 0;
    const maxAttempts = 5;
    
    function attemptInsert() {
      attempts++;
      console.log(`🔄 Attempt ${attempts}/${maxAttempts} to insert text...`);
      
      try {
        // Xóa placeholder trước
        const placeholder = element.querySelector('.ck-placeholder');
        if (placeholder) {
          placeholder.remove();
        }
        
        // Xóa tất cả nội dung hiện tại
        element.innerHTML = '';
        
        // Tạo paragraph element cho text
        const p = document.createElement('p');
        p.textContent = text;
        element.appendChild(p);
        
        // Focus và trigger events
        element.focus();
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
        element.dispatchEvent(new Event('keyup', { bubbles: true }));
        
        // Kiểm tra sau 500ms
        setTimeout(() => {
          const hasText = element.textContent.includes(text.substring(0, 10));
          console.log(`📊 Attempt ${attempts} result:`, hasText);
          console.log('Current textContent:', element.textContent);
          
          if (hasText) {
            console.log('✅ Text inserted successfully on attempt', attempts);
            resolve(true);
          } else if (attempts < maxAttempts) {
            console.log('❌ Text was cleared, retrying...');
            setTimeout(attemptInsert, 1000);
          } else {
            console.log('❌ All attempts failed');
            resolve(false);
          }
        }, 500);
        
      } catch (error) {
        console.log('❌ Error in attempt', attempts, ':', error);
        if (attempts < maxAttempts) {
          setTimeout(attemptInsert, 1000);
        } else {
          resolve(false);
        }
      }
    }
    
    attemptInsert();
  });
}

// Phương pháp mới: Sử dụng MutationObserver để ngăn text bị xóa
function insertTextWithProtection(element, text) {
  return new Promise((resolve) => {
    let observer;
    let protectionTimeout;
    
    try {
      // Tạo observer để theo dõi và bảo vệ text
      observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          if (mutation.type === 'childList') {
            const currentText = element.textContent;
            if (!currentText.includes(text.substring(0, 10))) {
              console.log('🛡️ Text was cleared, restoring...');
              
              // Xóa placeholder nếu có
              const placeholder = element.querySelector('.ck-placeholder');
              if (placeholder) {
                placeholder.remove();
              }
              
              // Khôi phục text
              element.innerHTML = `<p>${text}</p>`;
              element.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }
        }
      });
      
      // Bắt đầu observe
      observer.observe(element, {
        childList: true,
        subtree: true
      });
      
      // Xóa placeholder và thêm text
      const placeholder = element.querySelector('.ck-placeholder');
      if (placeholder) {
        placeholder.remove();
      }
      
      element.innerHTML = `<p>${text}</p>`;
      element.focus();
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      
      // Bảo vệ trong 5 giây
      protectionTimeout = setTimeout(() => {
        observer.disconnect();
        const hasText = element.textContent.includes(text.substring(0, 10));
        console.log('🛡️ Protection ended, final check:', hasText);
        resolve(hasText);
      }, 5000);
      
    } catch (error) {
      if (observer) observer.disconnect();
      if (protectionTimeout) clearTimeout(protectionTimeout);
      console.log('❌ Protection method error:', error);
      resolve(false);
    }
  });
}

// Phương pháp mới: Xử lý CKEditor trực tiếp
function insertTextViaCKEditorDirect(element, text) {
  try {
    // Tìm CKEditor instance
    const ckEditorContainer = element.closest('[data-tid="ckeditor"]');
    if (!ckEditorContainer) {
      console.log('❌ CKEditor container not found');
      return false;
    }

    // Tìm tất cả các elements con có thể chứa text
    const textElements = ckEditorContainer.querySelectorAll('p, div, span');
    console.log('Found text elements:', textElements.length);

    // Thử xóa placeholder và thêm text
    element.innerHTML = '';
    
    // Tạo paragraph element cho text
    const p = document.createElement('p');
    p.textContent = text;
    element.appendChild(p);
    
    // Focus và trigger events
    element.focus();
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    
    console.log('✅ Text inserted via CKEditor direct method');
    console.log('Current innerHTML:', element.innerHTML);
    console.log('Current textContent:', element.textContent);
    
    return true;
  } catch (error) {
    console.log('❌ CKEditor direct method error:', error);
    return false;
  }
}

// Phương pháp mới: Sử dụng MutationObserver để theo dõi thay đổi
function insertTextWithObserver(element, text) {
  return new Promise((resolve) => {
    let observer;
    
    try {
      // Tạo observer để theo dõi thay đổi
      observer = new MutationObserver((mutations) => {
        console.log('DOM changed:', mutations.length, 'mutations');
        for (const mutation of mutations) {
          if (mutation.type === 'childList' || mutation.type === 'characterData') {
            console.log('Content changed:', mutation.target.textContent);
          }
        }
      });
      
      // Bắt đầu observe
      observer.observe(element, {
        childList: true,
        characterData: true,
        subtree: true
      });
      
      // Thử nhập text
      element.focus();
      element.innerHTML = `<p>${text}</p>`;
      
      // Trigger events
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      element.dispatchEvent(new Event('keyup', { bubbles: true }));
      
      // Kiểm tra sau 1 giây
      setTimeout(() => {
        observer.disconnect();
        const hasText = element.textContent.includes(text.substring(0, 10));
        console.log('Text check result:', hasText);
        console.log('Final textContent:', element.textContent);
        resolve(hasText);
      }, 1000);
      
    } catch (error) {
      if (observer) observer.disconnect();
      console.log('❌ Observer method error:', error);
      resolve(false);
    }
  });
}

// Phương pháp 1: Sử dụng clipboard API
function insertTextViaClipboard(element, text) {
  return new Promise((resolve, reject) => {
    navigator.clipboard.writeText(text).then(() => {
      element.focus();
      document.execCommand('paste');
      console.log('✅ Text inserted via clipboard');
      resolve(true);
    }).catch((error) => {
      console.log('❌ Clipboard method failed:', error);
      reject(error);
    });
  });
}

// Phương pháp 2: Sử dụng execCommand
function insertTextViaExecCommand(element, text) {
  try {
    element.focus();
    const success = document.execCommand('insertText', false, text);
    if (success) {
      console.log('✅ Text inserted via execCommand');
      return true;
    } else {
      console.log('❌ execCommand failed');
      return false;
    }
  } catch (error) {
    console.log('❌ execCommand error:', error);
    return false;
  }
}

// Phương pháp 3: Sử dụng textContent
function insertTextViaTextContent(element, text) {
  try {
    element.focus();
    element.textContent = text;
    console.log('✅ Text inserted via textContent');
    return true;
  } catch (error) {
    console.log('❌ textContent error:', error);
    return false;
  }
}

// Phương pháp 4: Sử dụng innerHTML
function insertTextViaInnerHTML(element, text) {
  try {
    element.focus();
    element.innerHTML = text.replace(/\n/g, '<br>');
    console.log('✅ Text inserted via innerHTML');
    return true;
  } catch (error) {
    console.log('❌ innerHTML error:', error);
    return false;
  }
}

// Phương pháp 5: Sử dụng CKEditor API (nếu có)
function insertTextViaCKEditor(element, text) {
  try {
    // Tìm CKEditor instance
    const ckEditor = element.closest('[data-tid="ckeditor"]');
    if (ckEditor && window.CKEDITOR) {
      const editor = window.CKEDITOR.instances[ckEditor.id];
      if (editor) {
        editor.setData(text);
        console.log('✅ Text inserted via CKEditor API');
        return true;
      }
    }
    return false;
  } catch (error) {
    console.log('❌ CKEditor API error:', error);
    return false;
  }
}

// Phương pháp 6: Sử dụng keyboard events
function insertTextViaKeyboard(element, text) {
  try {
    element.focus();
    
    // Simulate typing
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const keyEvent = new KeyboardEvent('keydown', {
        key: char,
        code: `Key${char.toUpperCase()}`,
        bubbles: true
      });
      element.dispatchEvent(keyEvent);
      
      const inputEvent = new InputEvent('input', {
        data: char,
        bubbles: true
      });
      element.dispatchEvent(inputEvent);
    }
    
    console.log('✅ Text inserted via keyboard simulation');
    return true;
  } catch (error) {
    console.log('❌ Keyboard simulation error:', error);
    return false;
  }
}

// Phương pháp mới: Sử dụng Selection API để insert text tại cursor
function insertTextViaSelectionAPI(element, text) {
  return new Promise((resolve) => {
    try {
      console.log('🎯 Starting Selection API method...');
      
      // Focus element
      element.focus();
      
      setTimeout(() => {
        // Xóa placeholder nếu có
        const placeholder = element.querySelector('.ck-placeholder');
        if (placeholder) {
          placeholder.remove();
        }
        
        // Tạo selection tại cuối element
        const range = document.createRange();
        const selection = window.getSelection();
        
        // Đặt cursor tại cuối
        range.selectNodeContents(element);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
        
        // Insert text tại cursor
        const success = document.execCommand('insertText', false, text);
        console.log('🎯 Selection API execCommand result:', success);
        
        // Trigger events
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
        element.dispatchEvent(new Event('keyup', { bubbles: true }));
        
        setTimeout(() => {
          const hasText = element.textContent.includes(text.substring(0, 10));
          console.log('🎯 Selection API final result:', hasText);
          console.log('Final textContent:', element.textContent);
          resolve(hasText);
        }, 500);
        
      }, 200);
      
    } catch (error) {
      console.log('❌ Selection API error:', error);
      resolve(false);
    }
  });
}

// Phương pháp mới: Sử dụng DataTransfer API để simulate paste
function insertTextViaDataTransfer(element, text) {
  return new Promise((resolve) => {
    try {
      console.log('📋 Starting DataTransfer method...');
      
      // Focus element
      element.focus();
      
      setTimeout(() => {
        // Xóa placeholder nếu có
        const placeholder = element.querySelector('.ck-placeholder');
        if (placeholder) {
          placeholder.remove();
        }
        
        // Tạo paste event với DataTransfer
        const dataTransfer = new DataTransfer();
        dataTransfer.setData('text/plain', text);
        
        const pasteEvent = new ClipboardEvent('paste', {
          clipboardData: dataTransfer,
          bubbles: true,
          cancelable: true
        });
        
        element.dispatchEvent(pasteEvent);
        console.log('📋 Paste event dispatched');
        
        setTimeout(() => {
          const hasText = element.textContent.includes(text.substring(0, 10));
          console.log('📋 DataTransfer final result:', hasText);
          console.log('Final textContent:', element.textContent);
          resolve(hasText);
        }, 500);
        
      }, 200);
      
    } catch (error) {
      console.log('❌ DataTransfer error:', error);
      resolve(false);
    }
  });
}

// Phương pháp mới: Sử dụng Composition API để simulate IME input
function insertTextViaComposition(element, text) {
  return new Promise((resolve) => {
    try {
      console.log('⌨️ Starting Composition method...');
      
      // Focus element
      element.focus();
      
      setTimeout(() => {
        // Xóa placeholder nếu có
        const placeholder = element.querySelector('.ck-placeholder');
        if (placeholder) {
          placeholder.remove();
        }
        
        // Simulate composition events
        const compositionStartEvent = new CompositionEvent('compositionstart', {
          data: '',
          bubbles: true,
          cancelable: true
        });
        
        const compositionUpdateEvent = new CompositionEvent('compositionupdate', {
          data: text,
          bubbles: true,
          cancelable: true
        });
        
        const compositionEndEvent = new CompositionEvent('compositionend', {
          data: text,
          bubbles: true,
          cancelable: true
        });
        
        element.dispatchEvent(compositionStartEvent);
        element.dispatchEvent(compositionUpdateEvent);
        
        // Insert text
        element.textContent = text;
        
        element.dispatchEvent(compositionEndEvent);
        element.dispatchEvent(new Event('input', { bubbles: true }));
        
        console.log('⌨️ Composition events dispatched');
        
        setTimeout(() => {
          const hasText = element.textContent.includes(text.substring(0, 10));
          console.log('⌨️ Composition final result:', hasText);
          console.log('Final textContent:', element.textContent);
          resolve(hasText);
        }, 500);
        
      }, 200);
      
    } catch (error) {
      console.log('❌ Composition error:', error);
      resolve(false);
    }
  });
}

// Hàm tìm và click nút gửi
function findAndClickSendButton() {
  const sendButtonSelectors = [
    // Selectors cho nút gửi Teams
    '[data-tid="send-button"]',
    '[data-tid="sendButton"]',
    '[aria-label*="Send"]',
    '[aria-label*="Gửi"]',
    '[title*="Send"]',
    '[title*="Gửi"]',
    // Selectors cho icon gửi
    'button[data-tid*="send"]',
    'button[aria-label*="Send"]',
    'button[aria-label*="Gửi"]',
    // Selectors cho button với icon
    'button svg[data-icon-name*="Send"]',
    'button svg[data-icon-name*="send"]',
    // Selectors chung
    'button[type="submit"]',
    'input[type="submit"]',
    // Selectors cho Teams chat
    '[data-tid="chat-send-button"]',
    '[data-tid="message-send-button"]',
    // Selectors cho button với text
    'button:contains("Send")',
    'button:contains("Gửi")'
  ];

  for (const selector of sendButtonSelectors) {
    const button = document.querySelector(selector);
    if (button && button.offsetParent !== null) { // Kiểm tra button có visible không
      console.log('🎯 Found send button with selector:', selector);
      console.log('Button details:', {
        tagName: button.tagName,
        className: button.className,
        ariaLabel: button.getAttribute('aria-label'),
        title: button.getAttribute('title'),
        disabled: button.disabled
      });
      
      // Kiểm tra button có disabled không
      if (button.disabled) {
        console.log('⚠️ Send button is disabled, waiting...');
        // Đợi một chút rồi thử lại
        setTimeout(() => {
          if (!button.disabled) {
            console.log('✅ Send button is now enabled, clicking...');
            button.click();
            console.log('✅ Send button clicked!');
          } else {
            console.log('❌ Send button still disabled');
          }
        }, 1000);
      } else {
        console.log('✅ Send button is enabled, clicking...');
        button.click();
        console.log('✅ Send button clicked!');
      }
      return true;
    }
  }
  
  console.log('❌ No send button found');
  return false;
}

// Hàm gửi tin nhắn với Enter key
function sendMessageWithEnter(element) {
  try {
    console.log('⌨️ Sending message with Enter key...');
    
    // Focus element
    element.focus();
    
    // Tạo Enter key event
    const enterEvent = new KeyboardEvent('keydown', {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true,
      composed: true
    });
    
    element.dispatchEvent(enterEvent);
    console.log('✅ Enter key event dispatched');
    return true;
  } catch (error) {
    console.log('❌ Enter key error:', error);
    return false;
  }
}

// Hàm tìm kiếm người dùng trong danh sách
function findUserInContactList(userName) {
  console.log('🔍 Searching for user:', userName);
  
  // Tìm search box với selectors cụ thể cho Teams
  const searchSelectors = [
    // Selectors cho Teams search box
    '[data-tid="railHeaderFilterButton"]', // Filter button để mở search
    '[data-tid="search-box"]',
    '[data-tid="search-input"]',
    '[aria-label*="Search"]',
    '[aria-label*="Tìm kiếm"]',
    '[placeholder*="Search"]',
    '[placeholder*="Tìm kiếm"]',
    'input[type="search"]',
    'input[type="text"][placeholder*="Search"]',
    // Selectors cho Teams search
    '[data-tid="teams-search"]',
    '[data-tid="chat-search"]',
    // Selectors chung
    'input[type="text"]',
    'textarea'
  ];
  
  let searchBox = null;
  
  // Thử click vào filter button trước để mở search
  const filterButton = document.querySelector('[data-tid="railHeaderFilterButton"]');
  if (filterButton) {
    console.log('🔍 Clicking filter button to open search...');
    filterButton.click();
    
    // Đợi search box xuất hiện
    setTimeout(() => {
      for (const selector of searchSelectors) {
        searchBox = document.querySelector(selector);
        if (searchBox && searchBox.offsetParent !== null) {
          console.log('✅ Found search box with selector:', selector);
          break;
        }
      }
      
      if (searchBox) {
        performSearch(searchBox, userName);
      } else {
        console.log('❌ Search box not found after clicking filter');
      }
    }, 1000);
  } else {
    // Tìm search box trực tiếp
    for (const selector of searchSelectors) {
      searchBox = document.querySelector(selector);
      if (searchBox && searchBox.offsetParent !== null) {
        console.log('✅ Found search box with selector:', selector);
        break;
      }
    }
    
    if (searchBox) {
      performSearch(searchBox, userName);
    } else {
      console.log('❌ Search box not found');
      return false;
    }
  }
  
  return true;
}

function performSearch(searchBox, userName) {
  // Focus và nhập tên người dùng
  searchBox.focus();
  searchBox.value = userName;
  searchBox.dispatchEvent(new Event('input', { bubbles: true }));
  searchBox.dispatchEvent(new Event('change', { bubbles: true }));
  searchBox.dispatchEvent(new Event('keyup', { bubbles: true }));
  
  console.log('✅ Search term entered:', userName);
  
  // Đợi kết quả search
  setTimeout(() => {
    // Tìm kết quả search với selectors cụ thể cho Teams
    const resultSelectors = [
      '[data-tid="search-result"]',
      '[data-tid="contact-item"]',
      '[data-tid="user-item"]',
      '[data-tid="chat-list-item"]', // Chat list items trong search
      '[role="listitem"]',
      '.contact-item',
      '.user-item',
      '.search-result'
    ];
    
    let foundUser = false;
    
    for (const selector of resultSelectors) {
      const results = document.querySelectorAll(selector);
      console.log(`🔍 Found ${results.length} results with selector: ${selector}`);
      
      for (const result of results) {
        // Kiểm tra title attribute trước
        const titleElement = result.querySelector('[data-tid="chat-list-item-title"]');
        if (titleElement) {
          const title = titleElement.getAttribute('title') || titleElement.getAttribute('aria-label') || titleElement.textContent;
          if (title && title.toLowerCase().includes(userName.toLowerCase())) {
            console.log('✅ Found user in search results by title:', title);
            result.click();
            console.log('✅ Clicked on user to open chat');
            foundUser = true;
            break;
          }
        }
        
        // Kiểm tra text content
        const text = result.textContent.toLowerCase();
        if (text.includes(userName.toLowerCase())) {
          console.log('✅ Found user in search results by text:', result.textContent);
          result.click();
          console.log('✅ Clicked on user to open chat');
          foundUser = true;
          break;
        }
      }
      if (foundUser) break;
    }
    
    if (!foundUser) {
      console.log('❌ User not found in search results');
    }
  }, 2000);
}

// Hàm mở chat với người dùng
function openChatWithUser(userName) {
  return new Promise((resolve) => {
    console.log('💬 Opening chat with user:', userName);
    
    // Thử tìm kiếm người dùng
    const searchSuccess = findUserInContactList(userName);
    
    if (searchSuccess) {
      // Đợi chat mở với thời gian dài hơn
      setTimeout(() => {
        // Kiểm tra xem chat đã mở chưa
        const chatSelectors = [
          '[data-tid="chat-input"]',
          '[data-tid="message-input"]',
          '[data-tid="ckeditor"]',
          '[contenteditable="true"]'
        ];
        
        let chatOpened = false;
        
        for (const selector of chatSelectors) {
          const element = document.querySelector(selector);
          if (element && element.offsetParent !== null) {
            console.log('✅ Chat opened successfully');
            chatOpened = true;
            break;
          }
        }
        
        if (chatOpened) {
          resolve(true);
        } else {
          console.log('❌ Chat not opened, trying alternative method');
          // Thử tìm kiếm trong danh sách chat hiện tại
          const foundInCurrentChats = findUserInCurrentChats(userName);
          if (foundInCurrentChats) {
            setTimeout(() => {
              resolve(true);
            }, 1000);
          } else {
            resolve(false);
          }
        }
      }, 4000); // Tăng thời gian chờ
    } else {
      console.log('❌ Failed to search for user');
      resolve(false);
    }
  });
}

// Hàm tìm kiếm người dùng trong danh sách chat hiện tại
function findUserInCurrentChats(userName) {
  console.log('🔍 Searching for user in current chats:', userName);
  
  // Selectors dựa trên HTML structure thực tế của Teams
  const chatListSelectors = [
    '[data-tid="chat-list-layout"]',
    '[role="tree"]',
    '[data-tid="chat-list"]',
    '[data-tid="conversation-list"]',
    '[role="list"]',
    '.chat-list',
    '.conversation-list'
  ];
  
  for (const selector of chatListSelectors) {
    const chatList = document.querySelector(selector);
    if (chatList) {
      console.log('✅ Found chat list with selector:', selector);
      
      // Tìm kiếm các chat items với selectors cụ thể từ HTML
      const chatItemSelectors = [
        // Selector chính xác từ HTML: chat list items
        '[data-tid="chat-list-item"]',
        // Selector cho title spans
        '[data-tid="chat-list-item-title"]',
        // Selector cho role="treeitem"
        '[role="treeitem"]',
        // Selectors chung
        '.chat-item',
        '.conversation-item',
        '[role="listitem"]'
      ];
      
      for (const itemSelector of chatItemSelectors) {
        const chatItems = chatList.querySelectorAll(itemSelector);
        console.log(`🔍 Found ${chatItems.length} items with selector: ${itemSelector}`);
        
        for (const item of chatItems) {
          // Tìm kiếm title attribute trước (chính xác nhất)
          const titleElement = item.querySelector('[data-tid="chat-list-item-title"]');
          if (titleElement) {
            const title = titleElement.getAttribute('title') || titleElement.getAttribute('aria-label') || titleElement.textContent;
            console.log('🔍 Checking title:', title);
            
            if (title && title.toLowerCase().includes(userName.toLowerCase())) {
              console.log('✅ Found user by title:', title);
              
              // Click vào chat để mở
              item.click();
              console.log('✅ Clicked on chat to open');
              return true;
            }
          }
          
          // Nếu không tìm thấy title, kiểm tra text content
          const text = item.textContent.toLowerCase();
          if (text.includes(userName.toLowerCase())) {
            console.log('✅ Found user by text content:', item.textContent);
            
            // Click vào chat để mở
            item.click();
            console.log('✅ Clicked on chat to open');
            return true;
          }
        }
      }
    }
  }
  
  console.log('❌ User not found in current chats');
  return false;
}

// Hàm mở chat với người dùng (tổng hợp)
async function openChatWithUserComprehensive(userName) {
  console.log('🚀 Comprehensive chat opening for user:', userName);
  
  // Thử tìm trong danh sách chat hiện tại trước
  const foundInCurrentChats = findUserInCurrentChats(userName);
  
  if (foundInCurrentChats) {
    console.log('✅ User found in current chats');
    return true;
  }
  
  // Nếu không tìm thấy, thử tìm kiếm
  console.log('🔍 User not in current chats, searching...');
  return await openChatWithUser(userName);
}

// Hàm nhập text với tất cả các phương pháp
async function insertText(element, text) {
  console.log('🔍 Trying to insert text:', text);
  console.log('📝 Target element:', element);
  
  // Thử tất cả các phương pháp
  const methods = [
    { name: 'Selection API', func: () => insertTextViaSelectionAPI(element, text) },
    { name: 'DataTransfer', func: () => insertTextViaDataTransfer(element, text) },
    { name: 'Composition', func: () => insertTextViaComposition(element, text) },
    { name: 'Real Keyboard', func: () => insertTextViaRealKeyboard(element, text) },
    { name: 'Clipboard with Delay', func: () => insertTextViaClipboardWithDelay(element, text) },
    { name: 'ExecCommand with Focus', func: () => insertTextViaExecCommandWithFocus(element, text) },
    { name: 'CKEditor with Retry', func: () => insertTextViaCKEditorWithRetry(element, text) },
    { name: 'Text Protection', func: () => insertTextWithProtection(element, text) },
    { name: 'CKEditor Direct', func: () => insertTextViaCKEditorDirect(element, text) },
    { name: 'Observer Method', func: () => insertTextWithObserver(element, text) },
    { name: 'CKEditor API', func: () => insertTextViaCKEditor(element, text) },
    { name: 'Clipboard', func: () => insertTextViaClipboard(element, text) },
    { name: 'ExecCommand', func: () => insertTextViaExecCommand(element, text) },
    { name: 'TextContent', func: () => insertTextViaTextContent(element, text) },
    { name: 'InnerHTML', func: () => insertTextViaInnerHTML(element, text) },
    { name: 'Keyboard', func: () => insertTextViaKeyboard(element, text) }
  ];
  
  for (const method of methods) {
    try {
      console.log(`🔄 Trying ${method.name}...`);
      const result = await method.func();
      if (result) {
        console.log(`✅ ${method.name} succeeded!`);
        
        // Kiểm tra kết quả thực tế
        setTimeout(() => {
          console.log('📊 Final check - textContent:', element.textContent);
          console.log('📊 Final check - innerHTML:', element.innerHTML);
        }, 500);
        
        // Trigger events để Teams nhận biết
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
        element.dispatchEvent(new Event('keyup', { bubbles: true }));
        
        return true;
      }
    } catch (error) {
      console.log(`❌ ${method.name} failed:`, error);
    }
  }
  
  console.log('❌ All methods failed');
  return false;
}

// Hàm chính để nhập tin nhắn (cập nhật)
async function insertTeamsMessage(message, userName = null) {
  // Nếu có userName, thử mở chat trước
  if (userName) {
    console.log('👤 Attempting to open chat with user:', userName);
    const chatOpened = await openChatWithUserComprehensive(userName);
    
    if (!chatOpened) {
      console.log('⚠️ Could not open chat with user, proceeding with current chat');
    } else {
      // Đợi một chút để chat load xong
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  
  const inputBox = findTeamsInputBox();
  
  if (!inputBox) {
    console.error('Không tìm thấy input box trong Teams');
    alert('Không tìm thấy ô nhập tin nhắn trong Teams. Vui lòng đảm bảo bạn đang ở trang chat.');
    return false;
  }

  console.log('🎯 Found input box, attempting to insert message...');
  const success = await insertText(inputBox, message);
  
  if (success) {
    console.log('✅ Tin nhắn đã được nhập vào ô input. Bạn có thể nhấn Enter hoặc click nút gửi để gửi tin nhắn.');
    
    // Thử tự động gửi tin nhắn
    console.log('🚀 Attempting to auto-send message...');
    
    // Đợi một chút để đảm bảo text đã được nhập
    setTimeout(() => {
      // Thử gửi bằng Enter key trước
      const enterSuccess = sendMessageWithEnter(inputBox);
      
      if (!enterSuccess) {
        // Nếu Enter không thành công, thử click nút gửi
        setTimeout(() => {
          const buttonSuccess = findAndClickSendButton();
          if (buttonSuccess) {
            console.log('✅ Message sent successfully via send button!');
          } else {
            console.log('⚠️ Auto-send failed. Please manually press Enter or click send button.');
          }
        }, 500);
      } else {
        console.log('✅ Message sent successfully via Enter key!');
    }
  }, 1000);
    
  } else {
    console.log('❌ Không thể nhập tin nhắn');
  }
  
  return success;
}

// Lắng nghe message từ popup (cập nhật)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('📨 Received message in content script:', request);
  
  if (request.action === "ping") {
    // Respond to ping messages to check if content script is ready
    console.log('🏓 Responding to ping');
    sendResponse({ success: true, message: 'Content script is ready' });
    return true;
  }
  
  if (request.action === "sendMessage" && request.message) {
    const userName = request.userName || null;
    
    console.log(`📨 Processing message for user: ${userName || 'current chat'}`);
    
    // Ensure we always send a response, even if there's an error
    try {
      insertTeamsMessage(request.message, userName).then(success => {
        console.log(`📤 Message processing result: ${success ? 'SUCCESS' : 'FAILED'}`);
        sendResponse({ 
          success,
          userName: userName,
          message: request.message
        });
      }).catch(error => {
        console.error('❌ Error processing message:', error);
        sendResponse({ 
          success: false,
          error: error.message,
          userName: userName,
          message: request.message
        });
      });
    } catch (error) {
      console.error('❌ Error in message listener:', error);
      sendResponse({ 
        success: false,
        error: error.message,
        userName: userName,
        message: request.message
      });
    }
    
    return true; // Keep message channel open for async response
  } else {
    // Respond to any other message types
    console.log('📨 Received unknown message type:', request);
    sendResponse({ success: false, error: 'Unknown message type' });
    return false;
  }
});

// Auto-detect khi có task data (cập nhật cho bulk messaging)
chrome.storage.local.get("tasks", ({ tasks }) => {
  if (!tasks || tasks.length === 0) return;

  console.log(`🔍 Found ${tasks.length} tasks in storage for auto-processing`);
  
  // Chỉ xử lý nếu có 1 task (không phải bulk)
  if (tasks.length === 1) {
    const task = tasks[0];
    const msg = `🔔 *Bạn có một task mới:*\n\n📝 Công việc: ${task.task}\n⏰ Deadline: ${task.dueDate}\nVui lòng xác nhận nếu đã nhận.`;

    // Thử nhập tin nhắn sau khi trang load xong
    setTimeout(() => {
      insertTeamsMessage(msg, task.displayName);
    }, 2000);
  } else {
    console.log(`📋 Bulk messaging detected with ${tasks.length} tasks. Use popup to start bulk sending.`);
  }
});
