import { getApps, initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, updateDoc, doc, serverTimestamp, setDoc, query, collection, where, getDocs, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
(function polyfill() {
  const relList = document.createElement("link").relList;
  if (relList && relList.supports && relList.supports("modulepreload")) {
    return;
  }
  for (const link of document.querySelectorAll('link[rel="modulepreload"]')) {
    processPreload(link);
  }
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type !== "childList") {
        continue;
      }
      for (const node of mutation.addedNodes) {
        if (node.tagName === "LINK" && node.rel === "modulepreload")
          processPreload(node);
      }
    }
  }).observe(document, { childList: true, subtree: true });
  function getFetchOpts(link) {
    const fetchOpts = {};
    if (link.integrity) fetchOpts.integrity = link.integrity;
    if (link.referrerPolicy) fetchOpts.referrerPolicy = link.referrerPolicy;
    if (link.crossOrigin === "use-credentials")
      fetchOpts.credentials = "include";
    else if (link.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
    else fetchOpts.credentials = "same-origin";
    return fetchOpts;
  }
  function processPreload(link) {
    if (link.ep)
      return;
    link.ep = true;
    const fetchOpts = getFetchOpts(link);
    fetch(link.href, fetchOpts);
  }
})();
const firebaseConfig = {
  apiKey: "AIzaSyB_EhCbWr2cNcGmSjMlLMUR5-Xs6q1YFEY",
  authDomain: "web23-51c9b.firebaseapp.com",
  projectId: "web23-51c9b",
  storageBucket: "web23-51c9b.firebasestorage.app",
  messagingSenderId: "87640913357",
  appId: "1:87640913357:web:eb80309663b79434a7c084"
};
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const db = getFirestore(app);
const ADMIN_PASSCODE = "005545";
let adminUnlocked = false;
const LOTTERY_CATEGORIES = [
  {
    id: "cat-standard",
    name: "Standard Ticket",
    price: 500,
    prefix: "SL",
    available: 150,
    bannerClass: "banner-standard",
    badge: "WINWIN LOTTERY • VL SERIES",
    prizes: ["₹25 CRORE", "₹12 CRORE", "₹5 CRORE"]
  },
  {
    id: "cat-bumper",
    name: "Bumper Lottery",
    price: 149,
    prefix: "KC",
    available: 98,
    bannerClass: "banner-bumper",
    badge: "GOVERNMENT BUMPER LOTTERY",
    prizes: ["₹75 LAKH", "₹25 CRORE", "₹10 CRORE"]
  },
  {
    id: "cat-basic",
    name: "Basic Ticket Minimum 5 Ticket",
    price: 40,
    prefix: "KL",
    available: 150,
    bannerClass: "banner-basic",
    badge: "WINWIN • KL SERIES",
    prizes: ["₹75 LAKH", "₹25 LAKH", "₹12 LAKH"]
  },
  {
    id: "cat-premium",
    name: "Premium Ticket",
    price: 200,
    prefix: "PL",
    available: 96,
    bannerClass: "banner-premium",
    badge: "PREMIUM DRAW • PL SERIES",
    prizes: ["₹10 CRORE", "₹5 CRORE", "₹1 CRORE"]
  },
  {
    id: "cat-damaka",
    name: "DAMAKA Ticket",
    price: 999,
    prefix: "VL",
    available: 150,
    bannerClass: "banner-damaka",
    badge: "DAMAKA SPECIAL • VL SERIES",
    prizes: ["₹25 CRORE", "₹12 CRORE", "₹5 CRORE"]
  }
];
const selectedTickets = /* @__PURE__ */ new Map();
let activeBookingId = null;
let bookingSubmitting = false;
function isElement(val) {
  return Boolean(val && typeof val === "object" && val.classList);
}
function makeTicketCode(prefix, index) {
  if (prefix === "VL" && index === 11) return "VL956026";
  const num = (index * 19417 + prefix.charCodeAt(0) * 1331 + prefix.charCodeAt(1) * 733) % 899999 + 1e5;
  return `${prefix}${num}`;
}
function getTicketTotals() {
  const codes = Array.from(selectedTickets.keys());
  let total = 0;
  selectedTickets.forEach((entry) => {
    const val = typeof entry === "object" && entry !== null ? Number(entry.price) : Number(entry);
    total += Number.isFinite(val) ? val : 0;
  });
  return { codes, count: codes.length, total };
}
function renderQrCode() {
  const svg = document.getElementById("qrSvg");
  if (!svg) return;
  const size = 21;
  let rects = '<rect width="21" height="21" fill="#ffffff"/>';
  const drawFinder = (ox, oy) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        if (border || center) {
          rects += `<rect x="${ox + c}" y="${oy + r}" width="1" height="1" fill="#111827"/>`;
        }
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(14, 0);
  drawFinder(0, 14);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= 13;
      const inBottomLeft = r >= 13 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      const fill = (r * 17 + c * 31 + r * c * 7) % 3 === 0;
      if (fill) rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#111827"/>`;
    }
  }
  svg.innerHTML = rects;
}
function renderTickets() {
  const container = document.getElementById("ticketCategoriesContainer");
  if (!container) return;
  container.innerHTML = "";
  LOTTERY_CATEGORIES.forEach((cat) => {
    const section = document.createElement("section");
    section.id = cat.id;
    section.className = "scroll-mt-16";
    const buttons = [];
    for (let i = 0; i < 24; i++) {
      const code = makeTicketCode(cat.prefix, i);
      const isSelected = selectedTickets.has(code);
      const safeName = String(cat.name).replace(/'/g, "\\'");
      buttons.push(
        `<button type="button" data-code="${code}" class="ticket-btn ${isSelected ? "selected active" : ""}" onclick="toggleTicket('${code}', ${cat.price}, '${safeName}', this)">${code}</button>`
      );
    }
    section.innerHTML = `
      <div class="${cat.bannerClass} rounded-2xl p-3.5 text-white shadow-md mb-3 relative overflow-hidden">
        <div class="flex items-center justify-between text-[10px] font-extrabold tracking-wider opacity-95 mb-2">
          <span class="bg-black/25 px-2 py-0.5 rounded">${cat.badge}</span>
          <span class="bg-white/25 px-2 py-0.5 rounded">₹${cat.price}/-</span>
        </div>
        <div class="grid grid-cols-3 gap-2 text-center">
          <div class="bg-black/20 rounded-xl py-2 px-1">
            <div class="text-[9px] font-semibold uppercase opacity-80">1st Prize</div>
            <div class="text-xs font-black text-yellow-200 mt-0.5">${cat.prizes[0]}</div>
          </div>
          <div class="bg-black/20 rounded-xl py-2 px-1">
            <div class="text-[9px] font-semibold uppercase opacity-80">2nd Prize</div>
            <div class="text-xs font-black text-white mt-0.5">${cat.prizes[1]}</div>
          </div>
          <div class="bg-black/20 rounded-xl py-2 px-1">
            <div class="text-[9px] font-semibold uppercase opacity-80">3rd Prize</div>
            <div class="text-xs font-black text-yellow-100 mt-0.5">${cat.prizes[2]}</div>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-between mb-1">
        <div class="flex items-center gap-1.5">
          <svg class="w-4 h-4 text-slate-800" viewBox="0 0 24 24" fill="currentColor">
            <path d="M22 10V6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v4c1.1 0 2 .9 2 2s-.9 2-2 2v4c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2v-4c-1.1 0-2-.9-2-2s.9-2 2-2z"/>
          </svg>
          <h3 class="text-sm font-extrabold text-slate-900">${cat.name}</h3>
        </div>
        <span class="bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-sm">₹${cat.price}</span>
      </div>
      <div class="text-[11px] font-medium text-slate-500 mb-3">${cat.available} tickets available</div>

      <div class="grid grid-cols-3 gap-2">
        ${buttons.join("")}
      </div>
    `;
    container.appendChild(section);
  });
  updateSelectionBar();
}
function toggleTicket(code, price, categoryOrBtn, maybeBtn) {
  const numericPrice = Number(price) || 0;
  const categoryName = typeof categoryOrBtn === "string" ? categoryOrBtn : "Lottery Ticket";
  const btn = isElement(maybeBtn) ? maybeBtn : isElement(categoryOrBtn) ? categoryOrBtn : document.querySelector(`[data-code="${code}"]`);
  if (selectedTickets.has(code)) {
    selectedTickets.delete(code);
    if (btn) btn.classList.remove("active", "selected");
  } else {
    selectedTickets.set(code, { price: numericPrice, categoryName });
    if (btn) btn.classList.add("active", "selected");
  }
  updateSelectionBar();
}
function updateSelectionBar() {
  const { codes, count, total } = getTicketTotals();
  const countEl = document.getElementById("selectedCount");
  const subEl = document.getElementById("liveSubtotal");
  if (countEl) countEl.textContent = count;
  if (subEl) subEl.textContent = total;
  const barText = document.getElementById("confirmBarText");
  if (barText) {
    barText.textContent = count > 0 ? `Confirm Selected Tickets (${count})` : "Confirm Selected Tickets";
  }
  const badge = document.getElementById("headerCartBadge");
  if (badge) {
    if (count > 0) {
      badge.textContent = count;
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  }
  const modalTickets = document.getElementById("confirmModalTickets");
  if (modalTickets) {
    modalTickets.textContent = codes.join(", ");
  }
}
function showPage(pageId) {
  const viewMap = {
    homePage: "homeView",
    ticketsPage: "ticketsView",
    checkoutPage: "checkoutView",
    paymentPage: "paymentView"
  };
  const targetId = viewMap[pageId] || pageId;
  document.querySelectorAll(".view-section").forEach((page) => {
    page.classList.remove("active");
  });
  const target = document.getElementById(targetId);
  if (target) {
    target.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else {
    console.error("Page not found:", targetId);
  }
  const homeIcons = document.getElementById("headerHomeIcons");
  const cartIcon = document.getElementById("headerCartIcon");
  if (homeIcons && cartIcon) {
    if (targetId === "homeView") {
      homeIcons.classList.remove("hidden");
      homeIcons.classList.add("flex");
      cartIcon.classList.add("hidden");
      cartIcon.classList.remove("flex");
    } else {
      homeIcons.classList.add("hidden");
      homeIcons.classList.remove("flex");
      cartIcon.classList.remove("hidden");
      cartIcon.classList.add("flex");
    }
  }
}
function handleCartClick() {
  if (selectedTickets.size > 0) {
    openModal("confirmModal");
  } else {
    showPage("ticketsView");
  }
}
function scrollToSection(id) {
  showPage("homePage");
  setTimeout(() => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }, 80);
}
function goToCheckout() {
  const { codes, count, total } = getTicketTotals();
  if (count === 0) {
    alert("Please select at least one ticket.");
    return;
  }
  const listEl = document.getElementById("checkoutTicketsList");
  const badgesEl = document.getElementById("checkoutTicketBadges");
  const countEl = document.getElementById("checkoutTotalCount");
  const totalEl = document.getElementById("checkoutTotalAmount");
  if (listEl) listEl.textContent = codes.join(", ");
  if (badgesEl) {
    badgesEl.innerHTML = codes.map(
      (c) => `<span class="bg-blue-700 text-white text-xs font-bold px-3 py-1 rounded-full">${c}</span>`
    ).join("");
  }
  if (countEl) countEl.textContent = count;
  if (totalEl) totalEl.textContent = total.toFixed(2);
  showPage("checkoutPage");
}
async function saveBookingDoc(booking) {
  const bookingId = String(booking.bookingId || "").trim().toUpperCase();
  await setDoc(doc(db, "bookings", bookingId), {
    ...booking,
    bookingId,
    createdAt: serverTimestamp()
  });
  return bookingId;
}
function displayPaymentDetails(record) {
  const payName = document.getElementById("payName");
  const payPhone = document.getElementById("payPhone");
  const payState = document.getElementById("payState");
  const payPin = document.getElementById("payPin");
  const payBookingId = document.getElementById("payBookingId");
  const payTicketBadges = document.getElementById("payTicketBadges");
  const payTotalAmount = document.getElementById("payTotalAmount");
  if (payName) payName.textContent = record.name;
  if (payPhone) payPhone.textContent = record.phone;
  if (payState) payState.textContent = record.region;
  if (payPin) payPin.textContent = record.pin;
  if (payBookingId) payBookingId.textContent = record.bookingId;
  if (payTotalAmount) payTotalAmount.textContent = `₹${Number(record.total).toFixed(2)}`;
  if (payTicketBadges) {
    payTicketBadges.innerHTML = "";
    record.tickets.forEach((ticket) => {
      const badge = document.createElement("span");
      badge.className = "bg-blue-700 text-white text-xs font-bold px-3 py-1 rounded-full";
      badge.textContent = ticket;
      payTicketBadges.appendChild(badge);
    });
  }
  const statusEl = document.getElementById("paymentStatusBanner");
  const statusText = document.getElementById("paymentStatusText");
  if (statusEl) statusEl.textContent = "Status: Payment Pending";
  if (statusText) statusText.textContent = "Payment Pending";
}
async function submitBooking(e) {
  var _a, _b, _c, _d, _e;
  if (e && typeof e.preventDefault === "function") e.preventDefault();
  if (bookingSubmitting) return;
  const name = (((_a = document.getElementById("custName")) == null ? void 0 : _a.value) || "").trim();
  const phone = (((_b = document.getElementById("custPhone")) == null ? void 0 : _b.value) || "").trim();
  const region = (((_c = document.getElementById("custState")) == null ? void 0 : _c.value) || ((_d = document.getElementById("custRegion")) == null ? void 0 : _d.value) || "").trim();
  const pin = (((_e = document.getElementById("custPin")) == null ? void 0 : _e.value) || "").trim();
  const { codes, total } = getTicketTotals();
  if (!name || !phone || !region || !pin) {
    alert("Please fill in all required information.");
    return;
  }
  if (!/^[0-9]{10}$/.test(phone)) {
    alert("Please enter a valid 10 digit mobile number.");
    return;
  }
  if (!/^[0-9]{6}$/.test(pin)) {
    alert("Please enter a valid 6 digit Pin Code.");
    return;
  }
  if (codes.length === 0) {
    alert("Please select at least one ticket.");
    showPage("ticketsPage");
    return;
  }
  const bookingId = "KL" + Date.now().toString().slice(-8);
  const record = {
    bookingId,
    name,
    phone,
    region,
    pin,
    tickets: codes,
    total,
    txnRef: "",
    status: "Payment Pending",
    displayTime: (/* @__PURE__ */ new Date()).toLocaleString()
  };
  bookingSubmitting = true;
  const submitButton = document.querySelector('#bookingForm button[type="submit"]');
  try {
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Saving Booking...";
    }
    await saveBookingDoc(record);
    activeBookingId = bookingId;
    displayPaymentDetails(record);
    showPage("paymentView");
    alert(`Booking Successful!

Booking ID: ${bookingId}
Status: Payment Pending`);
  } catch (err) {
    console.error("Firestore save error:", err);
    alert(`Booking could not be saved.

Error: ${err.message || err}`);
  } finally {
    bookingSubmitting = false;
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = "Book Now";
    }
  }
}
async function confirmReference() {
  var _a;
  const ref = (((_a = document.getElementById("txnRef")) == null ? void 0 : _a.value) || "").trim();
  const proof = document.getElementById("paymentProof");
  if (!ref && (!proof || !proof.files || !proof.files.length)) {
    alert("Please enter a transaction reference ID or upload a screenshot.");
    return;
  }
  if (!activeBookingId) {
    alert("Booking ID not found. Please create a booking first.");
    return;
  }
  try {
    await updateDoc(doc(db, "bookings", activeBookingId), {
      txnRef: ref || "Screenshot Selected",
      status: "Under Verification",
      updatedAt: serverTimestamp()
    });
    const statusEl = document.getElementById("paymentStatusBanner");
    const statusText = document.getElementById("paymentStatusText");
    if (statusEl) statusEl.textContent = "Status: Reference Submitted - Under Verification";
    if (statusText) statusText.textContent = "Under Verification";
    alert("Payment reference submitted successfully.");
  } catch (err) {
    console.error("Firestore update error:", err);
    alert("Could not update payment reference in database.");
  }
}
async function saveAdminLotteryResult(event) {
  var _a, _b, _c, _d, _e, _f;
  if (event && typeof event.preventDefault === "function") event.preventDefault();
  const ticketNo = (((_a = document.getElementById("adminTicketNo")) == null ? void 0 : _a.value) || "").trim().toUpperCase();
  const phone = (((_b = document.getElementById("adminMobileNo")) == null ? void 0 : _b.value) || "").trim();
  const winnerName = (((_c = document.getElementById("adminWinnerName")) == null ? void 0 : _c.value) || "").trim();
  const lotteryName = (((_d = document.getElementById("adminLotteryName")) == null ? void 0 : _d.value) || "").trim();
  const status = ((_e = document.getElementById("adminResultStatus")) == null ? void 0 : _e.value) || "PENDING";
  const prizeAmount = (((_f = document.getElementById("adminPrizeAmount")) == null ? void 0 : _f.value) || "").trim();
  const msgEl = document.getElementById("adminResultMsg");
  if (!ticketNo || !/^[0-9]{10}$/.test(phone) || !lotteryName) {
    if (msgEl) msgEl.textContent = "Please enter valid Ticket Number, 10-digit Mobile Number, and Lottery Name.";
    return;
  }
  try {
    await setDoc(doc(db, "lotteryResults", ticketNo), {
      ticketNo,
      phone,
      winnerName,
      lotteryName,
      status,
      prizeAmount,
      updatedAt: serverTimestamp()
    });
    if (msgEl) msgEl.textContent = `Saved: ${ticketNo} (${phone}) - ${status}`;
  } catch (err) {
    console.error("Admin result save error:", err);
    if (msgEl) msgEl.textContent = "Error saving result. Check Firestore Rules.";
  }
}
async function checkTicketResult() {
  var _a, _b;
  const ticketNo = (((_a = document.getElementById("trackTicketInput")) == null ? void 0 : _a.value) || "").trim().toUpperCase();
  const phone = (((_b = document.getElementById("trackPhoneInput")) == null ? void 0 : _b.value) || "").trim();
  const box = document.getElementById("trackResult");
  if (!box) return;
  if (!ticketNo || !/^[0-9]{10}$/.test(phone)) {
    box.innerHTML = `
      <div class="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 text-center font-semibold">
        Result not found. Please enter a valid Ticket Number and 10-digit Mobile Number.
      </div>
    `;
    return;
  }
  box.innerHTML = `<div class="text-xs text-slate-500 text-center py-2">Checking result...</div>`;
  let matchedBooking = null;
  let resultData = null;
  try {
    const q = query(collection(db, "bookings"), where("phone", "==", phone));
    const snap = await getDocs(q);
    snap.forEach((d) => {
      const data = d.data();
      const tickets = Array.isArray(data.tickets) ? data.tickets.map((t) => String(t).toUpperCase()) : [];
      if (tickets.includes(ticketNo) || String(data.bookingId || "").toUpperCase() === ticketNo) {
        matchedBooking = data;
      }
    });
  } catch (err) {
    console.warn("Bookings lookup warning:", (err == null ? void 0 : err.code) || (err == null ? void 0 : err.message) || err);
  }
  try {
    const resultSnap = await getDoc(doc(db, "lotteryResults", ticketNo));
    if (resultSnap.exists()) {
      const data = resultSnap.data();
      if (String(data.phone || "").trim() === phone) {
        resultData = data;
      }
    }
  } catch (err) {
    console.warn("Lottery result lookup warning:", (err == null ? void 0 : err.code) || (err == null ? void 0 : err.message) || err);
  }
  if (!resultData) {
    box.innerHTML = `
      <div class="p-3.5 bg-slate-100 border border-slate-300 rounded-xl text-xs text-slate-700 text-center font-semibold">
        Result not found
      </div>
    `;
    return;
  }
  const displayName = resultData.winnerName || (matchedBooking == null ? void 0 : matchedBooking.name) || "Valued Customer";
  const lotteryName = resultData.lotteryName || "Kerala Lottery";
  const winStatus = resultData.status || "PENDING";
  const prizeAmount = resultData.prizeAmount || "";
  if (winStatus === "WON") {
    box.innerHTML = `
      <div class="winner-card-glow rounded-2xl p-5 text-white text-center bg-gradient-to-br from-emerald-500 via-green-600 to-teal-700 border border-emerald-300">
        <div class="text-3xl mb-1">🎉🏆🎉</div>
        <div class="text-xl font-black tracking-wide uppercase">Congratulations!</div>
        <div class="text-xs text-emerald-100 mt-0.5 font-semibold">You Are a Lucky Winner!</div>

        <div class="mt-4 bg-white/15 backdrop-blur rounded-xl p-3 text-left text-xs space-y-1.5">
          <div class="flex justify-between gap-2">
            <span class="text-emerald-100">Name:</span>
            <span class="font-extrabold text-white">${displayName}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-emerald-100">Lottery Number:</span>
            <span class="font-extrabold text-yellow-200">${ticketNo}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-emerald-100">Mobile:</span>
            <span class="font-bold text-white">${phone}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-emerald-100">Lottery:</span>
            <span class="font-bold text-white">${lotteryName}</span>
          </div>
          <div class="flex justify-between gap-2 pt-1 border-t border-white/20">
            <span class="text-emerald-100">Winning Amount:</span>
            <span class="font-black text-base text-yellow-300">${prizeAmount || "Winner"}</span>
          </div>
        </div>
      </div>
    `;
    return;
  }
  const isNotWon = winStatus === "NOT_WON";
  const cardStyle = isNotWon ? "bg-rose-50 border-rose-200 text-rose-900" : "bg-amber-50 border-amber-200 text-amber-900";
  const badgeStyle = isNotWon ? "bg-rose-200 text-rose-800" : "bg-amber-200 text-amber-800";
  box.innerHTML = `
    <div class="p-4 border rounded-2xl text-xs space-y-1.5 ${cardStyle}">
      <div class="flex items-center justify-between mb-1">
        <span class="font-extrabold text-sm">${ticketNo}</span>
        <span class="px-2.5 py-0.5 rounded-full font-bold text-[10px] ${badgeStyle}">${winStatus}</span>
      </div>
      <div><span class="font-bold">Name:</span> ${displayName}</div>
      <div><span class="font-bold">Mobile:</span> ${phone}</div>
      <div><span class="font-bold">Lottery:</span> ${lotteryName}</div>
      ${matchedBooking ? `<div><span class="font-bold">Booking Status:</span> ${matchedBooking.status || "Payment Pending"}</div>` : ""}
    </div>
  `;
}
function openAdminGate() {
  const errEl = document.getElementById("adminAuthError");
  const inputEl = document.getElementById("adminPasswordInput");
  if (errEl) errEl.textContent = "";
  if (inputEl) inputEl.value = "";
  if (adminUnlocked) {
    openModal("adminResultModal");
    return;
  }
  openModal("adminAuthModal");
}
function verifyAdminPassword(event) {
  if (event && typeof event.preventDefault === "function") event.preventDefault();
  const inputEl = document.getElementById("adminPasswordInput");
  const errEl = document.getElementById("adminAuthError");
  const entered = ((inputEl == null ? void 0 : inputEl.value) || "").trim();
  if (entered === ADMIN_PASSCODE) {
    adminUnlocked = true;
    if (errEl) errEl.textContent = "";
    closeModal("adminAuthModal");
    openModal("adminResultModal");
  } else if (errEl) {
    errEl.textContent = "Incorrect password.";
  }
}
function openModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.add("open");
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.remove("open");
}
function closeModalOnBackdrop(e, id) {
  if (e && e.target && e.target.id === id) {
    closeModal(id);
  }
}
window.selectedTickets = selectedTickets;
window.showPage = showPage;
window.navigateTo = showPage;
window.handleCartClick = handleCartClick;
window.scrollToSection = scrollToSection;
window.toggleTicket = toggleTicket;
window.goToCheckout = goToCheckout;
window.submitBooking = submitBooking;
window.submitBookingForm = submitBooking;
window.confirmReference = confirmReference;
window.openAdminGate = openAdminGate;
window.verifyAdminPassword = verifyAdminPassword;
window.saveAdminLotteryResult = saveAdminLotteryResult;
window.checkTicketResult = checkTicketResult;
window.lookupBooking = checkTicketResult;
window.openModal = openModal;
window.closeModal = closeModal;
window.closeModalOnBackdrop = closeModalOnBackdrop;
function initApp() {
  renderTickets();
  renderQrCode();
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}
