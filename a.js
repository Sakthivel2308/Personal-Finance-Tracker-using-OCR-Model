
let chart, balanceChart;
let filterType = "all";

// ---------- DOM ----------
const authOverlay = document.getElementById("auth");
const showLoginBtn = document.getElementById("showLogin");
const showSignupBtn = document.getElementById("showSignup");
const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");
const loginUsernameEl = document.getElementById("loginUsername");
const loginPasswordEl = document.getElementById("loginPassword");
const signupUsernameEl = document.getElementById("signupUsername");
const signupPasswordEl = document.getElementById("signupPassword");
const welcomeUserEl = document.getElementById("welcomeUser");
const logoutBtn = document.getElementById("logoutBtn");

const incomeEl = document.getElementById("income");
const expenseEl = document.getElementById("expense");
const balanceEl = document.getElementById("balance");
const descEl = document.getElementById("desc");
const amountEl = document.getElementById("amount");
const typeEl = document.getElementById("type");
const addBtn = document.getElementById("addBtn");
const transactionsEl = document.getElementById("transactions");

const scanBtn = document.getElementById("scanBtn");
const scannerModal = document.getElementById("scannerModal");
const closeScanner = document.getElementById("closeScanner");
const camera = document.getElementById("camera");
const canvas = document.getElementById("canvas");
const captureBtn = document.getElementById("captureBtn");
const retakeBtn = document.getElementById("retakeBtn");
const processBtn = document.getElementById("processBtn");
const scannerPreview = document.getElementById("scannerPreview");
const previewImg = document.getElementById("previewImg");
const extractedText = document.getElementById("extractedText");
const scannedAmount = document.getElementById("scannedAmount");
const scannedDesc = document.getElementById("scannedDesc");
const addScannedBtn = document.getElementById("addScannedBtn");
const toastEl = document.getElementById("toast");

const useCameraBtn = document.getElementById("useCameraBtn");
const uploadFileBtn = document.getElementById("uploadFileBtn");
const cameraSection = document.getElementById("cameraSection");
const uploadSection = document.getElementById("uploadSection");
const fileInput = document.getElementById("fileInput");
const uploadZone = document.getElementById("uploadZone");
const processUploadBtn = document.getElementById("processUploadBtn");
const viewImagesBtn = document.getElementById("viewImagesBtn");
const galleryModal = document.getElementById("galleryModal");
const closeGallery = document.getElementById("closeGallery");
const galleryGrid = document.getElementById("galleryGrid");
const galleryEmpty = document.getElementById("galleryEmpty");

// ---------- State ----------
let transactions = [];
let stream = null;
let capturedImage = null;
let uploadedImage = null;
let cropper = null;
let currentOriginalImage = null; // Store original image before cropping
let currentImageType = null; // 'capture' or 'upload'

// ---------- Auth helpers ----------
function getUsers() {
  try { return JSON.parse(localStorage.getItem("users")) || {}; }
  catch { return {}; }
}
function setUsers(obj) {
  localStorage.setItem("users", JSON.stringify(obj));
}
function getCurrentUser() {
  return localStorage.getItem("currentUser") || null;
}
function setCurrentUser(username) {
  if (username) localStorage.setItem("currentUser", username);
  else localStorage.removeItem("currentUser");
}
function storageKeyForTransactions(username) {
  return `transactions:${username}`;
}
function loadTransactionsForUser(username) {
  if (!username) return [];
  try { return JSON.parse(localStorage.getItem(storageKeyForTransactions(username))) || []; }
  catch { return []; }
}
function saveTransactionsForUser(username, txns) {
  if (!username) return;
  localStorage.setItem(storageKeyForTransactions(username), JSON.stringify(txns));
}

// ---------- Image Storage Functions ----------
function storageKeyForImages(username) {
  return `billImages:${username}`;
}

function getStoredImages(username) {
  if (!username) return [];
  try {
    return JSON.parse(localStorage.getItem(storageKeyForImages(username))) || [];
  } catch {
    return [];
  }
}

function saveStoredImages(username, images) {
  if (!username) return;
  try {
    // Limit to last 50 images to prevent storage issues
    const limited = images.slice(-50);
    localStorage.setItem(storageKeyForImages(username), JSON.stringify(limited));
  } catch (err) {
    console.error("Error saving images:", err);
    showToast("Error saving image. Storage may be full.");
  }
}

function saveBillImage(originalImage, croppedImage, imageType, extractedAmount = null) {
  const user = getCurrentUser();
  if (!user) return null;
  
  // Only save if amount is extracted (not null)
  if (!extractedAmount) {
    return null;
  }

  const now = new Date();
  const timestamp = now.toISOString();
  const dateTime = now.toLocaleString('en-IN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  const images = getStoredImages(user);
  const imageId = Date.now().toString();
  const newImage = {
    id: imageId,
    originalImage: originalImage,
    croppedImage: croppedImage,
    imageType: imageType, // 'capture' or 'upload'
    timestamp: timestamp,
    dateTime: dateTime,
    extractedAmount: extractedAmount,
    date: now.toLocaleDateString('en-IN')
  };

  images.push(newImage);
  saveStoredImages(user, images);
  
  // Return image ID so it can be linked to transaction
  return imageId;
}

function showAuth(show) {
  const appEl = document.querySelector(".app");
  if (show) {
    authOverlay.classList.remove("hidden");
    if (appEl) appEl.classList.add("hidden");
  } else {
    authOverlay.classList.add("hidden");
    if (appEl) appEl.classList.remove("hidden");
  }
}
function setSessionUI(username) {
  if (username) {
    welcomeUserEl.textContent = `Hello, ${username}`;
    logoutBtn.classList.remove("hidden");
  } else {
    welcomeUserEl.textContent = "";
    logoutBtn.classList.add("hidden");
  }
}

// ---------- Login / Signup wiring ----------
function switchTab(to) {
  if (to === "login") {
    showLoginBtn.classList.add("active");
    showSignupBtn.classList.remove("active");
    loginForm.classList.remove("hidden");
    signupForm.classList.add("hidden");
  } else {
    showLoginBtn.classList.remove("active");
    showSignupBtn.classList.add("active");
    loginForm.classList.add("hidden");
    signupForm.classList.remove("hidden");
  }
}
showLoginBtn.addEventListener("click", () => switchTab("login"));
showSignupBtn.addEventListener("click", () => switchTab("signup"));

signupForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const username = signupUsernameEl.value.trim();
  const password = signupPasswordEl.value;
  if (!username || !password) return alert("Enter username and password");
  const users = getUsers();
  if (users[username]) return alert("Username already exists");
  users[username] = { password };
  setUsers(users);
  setCurrentUser(username);
  transactions = loadTransactionsForUser(username);
  setSessionUI(username);
  showAuth(false);
  updateUI();
});

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const username = loginUsernameEl.value.trim();
  const password = loginPasswordEl.value;
  const users = getUsers();
  if (!users[username] || users[username].password !== password) return alert("Invalid credentials");
  setCurrentUser(username);
  transactions = loadTransactionsForUser(username);
  setSessionUI(username);
  showAuth(false);
  updateUI();
});

logoutBtn.addEventListener("click", () => {
  const user = getCurrentUser();
  saveTransactionsForUser(user, transactions);
  setCurrentUser(null);
  transactions = [];
  setSessionUI(null);
  showAuth(true);
  switchTab("login");
});

// ---------- Charts ----------
function renderCharts(income, expense) {
  const financeCanvas = document.getElementById("financeChart");
  const balanceCanvas = document.getElementById("balanceChart");

  if (chart) chart.destroy();
  if (balanceChart) balanceChart.destroy();

  // Professional Doughnut chart with gradients and center text
  const ctx = financeCanvas.getContext('2d');
  const incomeGradient = ctx.createLinearGradient(0, 0, 0, 400);
  incomeGradient.addColorStop(0, '#10B981');
  incomeGradient.addColorStop(1, '#059669');
  
  const expenseGradient = ctx.createLinearGradient(0, 0, 0, 400);
  expenseGradient.addColorStop(0, '#EF4444');
  expenseGradient.addColorStop(1, '#DC2626');

  const netBalance = income - expense;

  chart = new Chart(financeCanvas, {
    type: "doughnut",
    data: {
      labels: ["Income", "Expenses"],
      datasets: [{
        data: [income, expense],
        backgroundColor: [incomeGradient, expenseGradient],
        borderColor: "#ffffff",
        borderWidth: 3,
        hoverBorderWidth: 5,
        hoverOffset: 10
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { 
          position: "bottom",
          labels: {
            padding: 20,
            font: {
              family: "'Inter', sans-serif",
              size: 14,
              weight: '600'
            },
            usePointStyle: true,
            pointStyle: 'circle',
            color: '#374151'
          }
        },
        tooltip: {
          backgroundColor: 'rgba(0, 0, 0, 0.85)',
          padding: 14,
          titleFont: {
            family: "'Inter', sans-serif",
            size: 14,
            weight: '600'
          },
          bodyFont: {
            family: "'Inter', sans-serif",
            size: 13
          },
          callbacks: {
            label: function(context) {
              const label = context.label || '';
              const value = context.parsed || 0;
              const total = context.dataset.data.reduce((a, b) => a + b, 0);
              const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
              return `${label}: ₹${value.toLocaleString()} (${percentage}%)`;
            }
          },
          displayColors: true,
          boxPadding: 8,
          cornerRadius: 8,
          borderColor: 'rgba(255, 255, 255, 0.1)',
          borderWidth: 1
        }
      },
      animation: {
        animateRotate: true,
        animateScale: true,
        duration: 1500,
        easing: 'easeOutQuart'
      },
      cutout: '65%',
      onHover: (event, activeElements) => {
        financeCanvas.style.cursor = activeElements.length > 0 ? 'pointer' : 'default';
      }
    },
    plugins: [{
      id: 'centerText',
      beforeDraw: function(chart) {
        const ctx = chart.ctx;
        const centerX = chart.chartArea.left + (chart.chartArea.right - chart.chartArea.left) / 2;
        const centerY = chart.chartArea.top + (chart.chartArea.bottom - chart.chartArea.top) / 2;
        
        ctx.save();
        ctx.font = 'bold 16px Inter, sans-serif';
        ctx.fillStyle = '#6B7280';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Net Balance', centerX, centerY - 15);
        
        ctx.font = 'bold 24px Inter, sans-serif';
        ctx.fillStyle = netBalance >= 0 ? '#10B981' : '#EF4444';
        ctx.fillText(`₹${Math.abs(netBalance).toLocaleString()}`, centerX, centerY + 10);
        ctx.restore();
      }
    }]
  });

  // Professional Balance history line chart
  const history = calculateBalanceHistory();
  const balanceGradient = balanceCanvas.getContext('2d').createLinearGradient(0, 0, 0, 400);
  balanceGradient.addColorStop(0, 'rgba(59, 130, 246, 0.3)');
  balanceGradient.addColorStop(0.5, 'rgba(59, 130, 246, 0.15)');
  balanceGradient.addColorStop(1, 'rgba(59, 130, 246, 0.05)');

  balanceChart = new Chart(balanceCanvas, {
    type: "line",
    data: {
      labels: history.dates.length ? history.dates : ['No Data'],
      datasets: [{
        label: "Balance",
        data: history.balances.length ? history.balances : [0],
        borderColor: "#3B82F6",
        backgroundColor: balanceGradient,
        fill: true,
        tension: 0.4,
        borderWidth: 3,
        pointRadius: 5,
        pointHoverRadius: 8,
        pointBackgroundColor: '#ffffff',
        pointBorderColor: '#3B82F6',
        pointBorderWidth: 2,
        pointHoverBackgroundColor: '#3B82F6',
        pointHoverBorderColor: '#ffffff',
        pointHoverBorderWidth: 3,
        cubicInterpolationMode: 'monotone'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      interaction: {
        intersect: false,
        mode: 'index'
      },
      plugins: {
        legend: { 
          display: false 
        },
        tooltip: {
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          padding: 12,
          titleFont: {
            family: "'Inter', sans-serif",
            size: 14,
            weight: '600'
          },
          bodyFont: {
            family: "'Inter', sans-serif",
            size: 13
          },
          callbacks: {
            label: function(context) {
              return `Balance: ₹${context.parsed.y.toLocaleString()}`;
            }
          },
          displayColors: false,
          boxPadding: 6,
          cornerRadius: 8
        }
      },
      scales: {
        x: { 
          display: true,
          grid: {
            display: true,
            color: 'rgba(0, 0, 0, 0.05)',
            drawBorder: false
          },
          ticks: {
            font: {
              family: "'Inter', sans-serif",
              size: 11
            },
            color: '#6B7280'
          }
        },
        y: { 
          display: true,
          title: { 
            display: true, 
            text: "Amount (₹)",
            font: {
              family: "'Inter', sans-serif",
              size: 12,
              weight: '600'
            },
            color: '#374151',
            padding: { top: 10, bottom: 10 }
          },
          grid: {
            display: true,
            color: 'rgba(0, 0, 0, 0.05)',
            drawBorder: false
          },
          ticks: {
            font: {
              family: "'Inter', sans-serif",
              size: 11
            },
            color: '#6B7280',
            callback: function(value) {
              return '₹' + value.toLocaleString();
            }
          },
          beginAtZero: true
        }
      },
      animation: {
        duration: 2000,
        easing: 'easeOutQuart'
      },
      elements: {
        point: {
          hoverBorderWidth: 3
        }
      }
    }
  });
}

function calculateBalanceHistory() {
  let running = 0;
  const dates = [], balances = [];
  transactions.forEach((t) => {
    running += (t.type === "income") ? t.amount : -t.amount;
    dates.push(t.date);
    balances.push(running);
  });
  return { dates, balances };
}

// ---------- UI and transactions ----------
function updateUI() {
  // totals
  let income = 0, expense = 0;
  transactions.forEach((t) => {
    if (t.type === "income") income += t.amount;
    else expense += t.amount;
  });

  incomeEl.textContent = `₹${income}`;
  expenseEl.textContent = `₹${expense}`;
  balanceEl.textContent = `₹${income - expense}`;

  // table (respect filter)
  transactionsEl.innerHTML = "";
  transactions.forEach((t, i) => {
    // filter check
    if (filterType === "income" && t.type !== "income") return;
    if (filterType === "expense" && t.type !== "expense") return;

    const row = document.createElement("tr");
    const sign = t.type === "income" ? "+" : "-";
    
    // Create separate columns for each action
    const editButton = `<button class="edit" onclick="editTransaction(${i})">Edit</button>`;
    const deleteButton = `<button class="delete" onclick="deleteTransaction(${i})">Delete</button>`;
    
    // View Image button - only show if transaction has linked image
    const viewImageButton = t.imageId 
      ? `<button class="view-image" onclick="viewTransactionImage('${t.imageId}')" title="View Bill Image">🖼️ View</button>`
      : `<span class="no-image">-</span>`;
    
    row.innerHTML = `
      <td>${t.date}</td>
      <td>${t.desc}</td>
      <td>${t.type}</td>
      <td>${sign}₹${t.amount}</td>
      <td class="action-cell">${editButton}</td>
      <td class="action-cell">${deleteButton}</td>
      <td class="action-cell">${viewImageButton}</td>
    `;
    transactionsEl.appendChild(row);
  });

  // persist & charts
  const user = getCurrentUser();
  saveTransactionsForUser(user, transactions);
  renderCharts(income, expense);
}

addBtn.addEventListener("click", () => {
  const desc = descEl.value.trim();
  const amount = parseFloat(amountEl.value);
  const type = typeEl.value;
  if (!desc || isNaN(amount) || amount <= 0) {
    alert("Enter valid description and amount");
    return;
  }
  transactions.push({
    desc,
    amount,
    type,
    date: new Date().toLocaleDateString()
  });
  descEl.value = "";
  amountEl.value = "";
  updateUI();
});

function deleteTransaction(index) {
  const transaction = transactions[index];
  
  // If transaction has a linked image, delete it too
  if (transaction && transaction.imageId) {
    const user = getCurrentUser();
    if (user) {
      const images = getStoredImages(user);
      const filtered = images.filter(img => img.id !== transaction.imageId);
      saveStoredImages(user, filtered);
    }
  }
  
  transactions.splice(index, 1);
  updateUI();
  showToast("Transaction and associated image deleted!");
}

function editTransaction(index) {
  const t = transactions[index];
  descEl.value = t.desc;
  amountEl.value = t.amount;
  typeEl.value = t.type;
  deleteTransaction(index);
}

// filtering + reset
function filterTransactions(type) {
  filterType = type;
  updateUI();
}
function resetData() {
  if (confirm("Clear all transactions?")) {
    transactions = [];
    updateUI();
  }
}

// ---------- Camera & capture ----------
async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    camera.srcObject = stream;
    camera.play();
  } catch (err) {
    console.error("Camera error:", err);
    alert("Cannot access camera. Check permissions.");
  }
}

function stopCamera() {
  if (stream) {
    stream.getTracks().forEach(t => t.stop());
    stream = null;
  }
}

function captureImage() {
  if (!camera.videoWidth || !camera.videoHeight) {
    alert("Camera not ready yet.");
    return;
  }
  const ctx = canvas.getContext("2d");
  canvas.width = camera.videoWidth;
  canvas.height = camera.videoHeight;
  ctx.drawImage(camera, 0, 0, canvas.width, canvas.height);
  capturedImage = canvas.toDataURL("image/jpeg");
  
  // Store original captured image
  currentOriginalImage = capturedImage;
  currentImageType = 'capture';

  previewImg.src = capturedImage;
  initCropper(previewImg);

  camera.style.display = "none";
  scannerPreview.classList.remove("hidden");
  captureBtn.classList.add("hidden");
  retakeBtn.classList.remove("hidden");
  processBtn.classList.remove("hidden");
}

function retakeImage() {
  camera.style.display = "block";
  scannerPreview.classList.add("hidden");
  captureBtn.classList.remove("hidden");
  retakeBtn.classList.add("hidden");
  processBtn.classList.add("hidden");
  capturedImage = null;
  currentOriginalImage = null;
  currentImageType = null;
  if (cropper) { cropper.destroy(); cropper = null; }
}

// ---------- Cropper (smaller default box, centered) ----------
function initCropper(img) {
  if (cropper) cropper.destroy();
  cropper = new Cropper(img, {
    viewMode: 1,
    aspectRatio: NaN,           // allow free aspect ratio; change to number for fixed ratio
    autoCropArea: 0.25,        // smaller initial crop
    movable: true,
    zoomable: true,
    responsive: true,
    background: false,
    ready() {
      try {
        const container = cropper.getContainerData();
        const w = container.width * 0.6;
        const h = container.height * 0.18;
        cropper.setCropBoxData({
          left: (container.width - w) / 2,
          top: (container.height - h) / 2,
          width: w,
          height: h
        });
      } catch (e) {
        // ignore
      }
    }
  });
}

// ---------- OCR pipeline ----------
async function processCroppedImage(imageDataUrl) {
  // Convert dataURL to blob for Tesseract
  const res = await fetch(imageDataUrl);
  const blob = await res.blob();
  const { data } = await Tesseract.recognize(blob, 'eng', {
    logger: m => console.log("tesseract:", m)
  });
  return data?.text || "";
}

// Store the current image ID for linking to transaction
let currentImageId = null;

async function processImageFromCropper() {
  if (!cropper) return showToast("Please crop the area first.");
  if (!currentOriginalImage) return showToast("No original image found.");
  
  processBtn.disabled = true;
  processBtn.textContent = "Processing...";
  try {
    const croppedCanvas = cropper.getCroppedCanvas({ maxWidth: 2000, maxHeight: 2000 });
    const croppedDataUrl = croppedCanvas.toDataURL("image/jpeg");
    const text = await processCroppedImage(croppedDataUrl);
    extractedText.textContent = text || "No text recognized";

    // extract amount
    const amount = extractAmountFromText(text);
    
    // Only save image if amount is successfully extracted
    if (amount) {
      // Save both original and cropped images with metadata
      // Store the returned image ID for linking to transaction
      currentImageId = saveBillImage(currentOriginalImage, croppedDataUrl, currentImageType, amount);
      scannedAmount.value = amount.toFixed(2);
      showToast(`Detected: ₹${amount} - Image saved!`);
      // auto add
      addScannedExpense();
    } else {
      // Don't save image if no amount detected
      currentImageId = null;
      showToast("Couldn't detect a valid amount. Image not saved. Try a different crop.");
    }
  } catch (err) {
    console.error("OCR error:", err);
    showToast("Error processing image.");
    currentImageId = null;
  } finally {
    processBtn.disabled = false;
    processBtn.textContent = "🔍 Extract Amount";
  }
}

// ---------- Upload handling ----------
uploadZone.addEventListener("click", () => fileInput.click());
uploadZone.addEventListener("dragover", (e) => { e.preventDefault(); uploadZone.classList.add('dragover'); });
uploadZone.addEventListener("dragleave", () => uploadZone.classList.remove('dragover'));
uploadZone.addEventListener("drop", (e) => {
  e.preventDefault();
  uploadZone.classList.remove('dragover');
  if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
    handleFile(e.dataTransfer.files[0]);
  }
});

fileInput.addEventListener("change", (e) => {
  if (e.target.files && e.target.files[0]) {
    handleFile(e.target.files[0]);
  } else {
    // Reset if no file selected
    if (fileInput) fileInput.value = "";
  }
});

function handleFile(file) {
  if (!file.type.startsWith("image/")) {
    showToast("Please select an image file");
    // Reset file input even if invalid
    if (fileInput) fileInput.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = (ev) => {
    uploadedImage = ev.target.result;
    
    // Store original uploaded image
    currentOriginalImage = uploadedImage;
    currentImageType = 'upload';
    
    previewImg.src = uploadedImage;
    initCropper(previewImg);
    scannerPreview.classList.remove("hidden");
    processUploadBtn.classList.remove("hidden");
    // hide camera if visible
    camera.style.display = "none";
    captureBtn.classList.add("hidden");
  };
  reader.onerror = () => {
    showToast("Error reading file");
    if (fileInput) fileInput.value = "";
  };
  reader.readAsDataURL(file);
}

processUploadBtn.addEventListener("click", async () => {
  await processImageFromCropper();
});

// ---------- Extract amount logic ----------
function extractAmountFromText(text) {
  if (!text) return null;
  // normalize text
  let cleaned = text.replace(/[^\x00-\x7F₹Rs\.\d,\n]/g, " ");
  cleaned = cleaned.replace(/Rs\.?/gi, "₹").replace(/INR/gi, "₹");

  const lines = cleaned.split("\n").map(l => l.trim()).filter(l => l.length > 0);
  const keywords = /(total|amount|grand|net|payable|paid|balance|due|bill|final|total amount)/i;
  const amountRegex = /(?:₹|\b)(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/g;

  const candidates = [];

  // Priority: lines with keywords, bottom-up
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (keywords.test(line)) {
      const matches = [...line.matchAll(amountRegex)];
      for (const m of matches) {
        const val = parseFloat(m[1].replace(/,/g, ""));
        if (isFinite(val) && val > 0 && val < 100000000) candidates.push(val);
      }
      if (candidates.length) return Math.max(...candidates);
    }
  }

  // fallback: last few lines
  const tail = lines.slice(-6);
  for (const line of tail) {
    const matches = [...line.matchAll(amountRegex)];
    for (const m of matches) {
      const val = parseFloat(m[1].replace(/,/g, ""));
      if (isFinite(val) && val > 0 && val < 100000000) candidates.push(val);
    }
  }
  if (candidates.length) return Math.max(...candidates);

  // final fallback: largest number in text
  const allNums = [...cleaned.matchAll(/\d+(?:\.\d{1,2})?/g)].map(m => parseFloat(m[0])).filter(v => isFinite(v) && v > 0 && v < 100000000);
  if (allNums.length) return Math.max(...allNums);

  return null;
}

// ---------- Add scanned expense ----------
function addScannedExpense() {
  const amt = parseFloat(scannedAmount.value);
  const desc = scannedDesc.value.trim() || "Scanned Bill";
  if (!amt || amt <= 0) {
    showToast("Invalid amount to add");
    return;
  }
  
  // Create transaction with linked image ID if available
  const transaction = {
    desc,
    amount: amt,
    type: "expense",
    date: new Date().toLocaleDateString(),
    imageId: currentImageId || null // Link the stored image to this transaction
  };
  
  transactions.push(transaction);
  currentImageId = null; // Reset after linking
  updateUI();
  closeScannerModal();
  showToast("Expense added successfully!");
}

// ---------- Toast notification ----------
function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.remove("hidden");
  setTimeout(() => {
    toastEl.classList.add("hidden");
  }, 3000);
}

// ---------- Scanner modal functions ----------
function openScannerModal() {
  scannerModal.style.display = "block";
  
  // Reset file input first to ensure it works on subsequent opens
  if (fileInput) {
    fileInput.value = "";
  }
  
  // Reset upload zone
  if (uploadZone) {
    uploadZone.classList.remove('dragover');
  }
  
  resetScannerState();
  switchToCamera();
}

function closeScannerModal() {
  scannerModal.style.display = "none";
  stopCamera();
  
  // Ensure file input is reset when closing
  if (fileInput) {
    fileInput.value = "";
  }
  
  // Reset upload zone
  if (uploadZone) {
    uploadZone.classList.remove('dragover');
  }
  
  resetScannerState();
}

function resetScannerState() {
  camera.style.display = "block";
  scannerPreview.classList.add("hidden");
  captureBtn.classList.remove("hidden");
  retakeBtn.classList.add("hidden");
  processBtn.classList.add("hidden");
  processUploadBtn.classList.remove("hidden");
  processUploadBtn.classList.add("hidden");
  capturedImage = null;
  uploadedImage = null;
  currentOriginalImage = null;
  currentImageType = null;
  currentImageId = null; // Reset image ID
  scannedAmount.value = "";
  scannedDesc.value = "";
  extractedText.textContent = "";
  
  // Reset file input - this is crucial for allowing re-uploads
  if (fileInput) {
    fileInput.value = "";
  }
  
  // Reset upload zone visual state
  if (uploadZone) {
    uploadZone.classList.remove('dragover');
  }
  
  // Clear preview image
  if (previewImg) {
    previewImg.src = "";
  }
  
  if (cropper) {
    cropper.destroy();
    cropper = null;
  }
}

function switchToCamera() {
  useCameraBtn.classList.add("active");
  uploadFileBtn.classList.remove("active");
  cameraSection.classList.remove("hidden");
  uploadSection.classList.add("hidden");
  resetScannerState();
  startCamera();
}

function switchToUpload() {
  useCameraBtn.classList.remove("active");
  uploadFileBtn.classList.add("active");
  cameraSection.classList.add("hidden");
  uploadSection.classList.remove("hidden");
  stopCamera();
  resetScannerState();
}

// ---------- Initialize on page load ----------
document.addEventListener("DOMContentLoaded", () => {
  const currentUser = getCurrentUser();
  if (currentUser) {
    // User is already logged in
    transactions = loadTransactionsForUser(currentUser);
    setSessionUI(currentUser);
    showAuth(false);
    updateUI();
  } else {
    // Show login page
    showAuth(true);
  }
});

// ---------- Gallery Functions ----------
function openGallery() {
  galleryModal.style.display = "block";
  loadGalleryImages();
}

function closeGalleryModal() {
  galleryModal.style.display = "none";
}

function loadGalleryImages() {
  const user = getCurrentUser();
  if (!user) {
    galleryEmpty.classList.remove("hidden");
    galleryGrid.innerHTML = "";
    return;
  }

  const images = getStoredImages(user);
  
  if (images.length === 0) {
    galleryEmpty.classList.remove("hidden");
    galleryGrid.innerHTML = "";
    return;
  }

  galleryEmpty.classList.add("hidden");
  galleryGrid.innerHTML = "";

  // Sort by timestamp (newest first)
  const sortedImages = [...images].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  sortedImages.forEach((img, index) => {
    const card = document.createElement("div");
    card.className = "gallery-card";
    
    const imageTypeIcon = img.imageType === 'capture' ? '📷' : '📁';
    const amountText = img.extractedAmount ? `₹${parseFloat(img.extractedAmount).toFixed(2)}` : 'N/A';
    
    card.innerHTML = `
      <div class="gallery-card-header">
        <span class="gallery-type">${imageTypeIcon} ${img.imageType === 'capture' ? 'Camera' : 'Upload'}</span>
        <button class="gallery-delete" onclick="deleteStoredImage('${img.id}')" title="Delete">🗑️</button>
      </div>
      <div class="gallery-image-container">
        <img src="${img.croppedImage}" alt="Bill" class="gallery-thumb" onclick="viewFullImage('${img.id}')">
        <div class="gallery-overlay">
          <button class="gallery-view-btn" onclick="viewFullImage('${img.id}')">👁️ View</button>
        </div>
      </div>
      <div class="gallery-card-info">
        <div class="gallery-info-row">
          <span class="gallery-label">Amount:</span>
          <span class="gallery-value">${amountText}</span>
        </div>
        <div class="gallery-info-row">
          <span class="gallery-label">Date:</span>
          <span class="gallery-value">${img.date}</span>
        </div>
        <div class="gallery-info-row">
          <span class="gallery-label">Time:</span>
          <span class="gallery-value">${img.dateTime.split(', ')[1] || ''}</span>
        </div>
      </div>
    `;
    galleryGrid.appendChild(card);
  });
}

function viewFullImage(imageId) {
  const user = getCurrentUser();
  if (!user) return;
  
  const images = getStoredImages(user);
  const image = images.find(img => img.id === imageId);
  if (!image) {
    showToast("Image not found. It may have been deleted.");
    return;
  }

  // Create full image view modal
  const fullViewModal = document.createElement("div");
  fullViewModal.className = "full-image-modal";
  fullViewModal.innerHTML = `
    <div class="full-image-content">
      <div class="full-image-header">
        <h3>Bill Image - ${image.dateTime}</h3>
        <button class="close-full-image" onclick="this.closest('.full-image-modal').remove()">&times;</button>
      </div>
      <div class="full-image-body">
        <div class="image-tabs">
          <button class="image-tab active" onclick="switchImageTab(this, 'original')">Original</button>
          <button class="image-tab" onclick="switchImageTab(this, 'cropped')">Cropped</button>
        </div>
        <div class="full-image-container">
          <img id="fullImageView" src="${image.originalImage}" alt="Bill">
        </div>
        <div class="full-image-info">
          <p><strong>Type:</strong> ${image.imageType === 'capture' ? '📷 Camera Capture' : '📁 File Upload'}</p>
          <p><strong>Date & Time:</strong> ${image.dateTime}</p>
          <p><strong>Extracted Amount:</strong> ${image.extractedAmount ? '₹' + parseFloat(image.extractedAmount).toFixed(2) : 'Not detected'}</p>
        </div>
      </div>
    </div>
  `;
  
  document.body.appendChild(fullViewModal);
  
  // Add tab switching functionality
  window.switchImageTab = function(btn, type) {
    const modal = btn.closest('.full-image-modal');
    const img = modal.querySelector('#fullImageView');
    const tabs = modal.querySelectorAll('.image-tab');
    tabs.forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    img.src = type === 'original' ? image.originalImage : image.croppedImage;
  };
  
  // Close on outside click
  fullViewModal.addEventListener("click", (e) => {
    if (e.target === fullViewModal) {
      fullViewModal.remove();
    }
  });
}

// Function to view image from transaction table
function viewTransactionImage(imageId) {
  viewFullImage(imageId);
}

function deleteStoredImage(imageId) {
  if (!confirm("Are you sure you want to delete this image?")) return;
  
  const user = getCurrentUser();
  if (!user) return;
  
  const images = getStoredImages(user);
  const filtered = images.filter(img => img.id !== imageId);
  saveStoredImages(user, filtered);
  loadGalleryImages();
  showToast("Image deleted successfully!");
}

// ---------- Scanner event handlers ----------
scanBtn.addEventListener("click", openScannerModal);
closeScanner.addEventListener("click", closeScannerModal);
useCameraBtn.addEventListener("click", switchToCamera);
uploadFileBtn.addEventListener("click", switchToUpload);
captureBtn.addEventListener("click", captureImage);
retakeBtn.addEventListener("click", retakeImage);
processBtn.addEventListener("click", () => processImageFromCropper());
addScannedBtn.addEventListener("click", addScannedExpense);
viewImagesBtn.addEventListener("click", openGallery);
closeGallery.addEventListener("click", closeGalleryModal);

// Close modal when clicking outside
scannerModal.addEventListener("click", (e) => {
  if (e.target === scannerModal) {
    closeScannerModal();
  }
});

galleryModal.addEventListener("click", (e) => {
  if (e.target === galleryModal) {
    closeGalleryModal();
  }
});
