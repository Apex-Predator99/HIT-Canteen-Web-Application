/* =========================================
   SECURITY VERIFICATION CONTROLLER
   HIT CANTEEN SYSTEM
   SERVER-VALIDATED VERSION (NO EXPIRY)
   ========================================= */

document.addEventListener("DOMContentLoaded", () => {

    /* ================= ACCESS CONTROL ================= */
    if (sessionStorage.getItem("SECURITY_AUTH") !== "true") {
        window.location.href = "security-login.html";
        return;
    }

    /* ================= ELEMENTS ================= */
    const verifyHeader   = document.getElementById("verifyHeader");
    const logoutBtn      = document.getElementById("logoutBtn");
    const scanBtn        = document.getElementById("scanBtn");
    const manualBtn      = document.getElementById("manualBtn");
    const resultStatus   = document.getElementById("resultStatus");
    const resultDetails  = document.getElementById("resultDetails");
    const scannerOverlay = document.getElementById("scanner-overlay");
    const qrVideo        = document.getElementById("qr-video");

    let qrScanner = null;
    let resetTimer = null;

    /* =========================================
       🔊 AUDIO SYSTEM
       ========================================= */

    const audioContext = new (window.AudioContext || window.webkitAudioContext)();

    function beep(freq, duration, volume = 0.6) {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.type = "sine";
        oscillator.frequency.value = freq;

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        gain.gain.setValueAtTime(volume, audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(
            0.001,
            audioContext.currentTime + duration
        );

        oscillator.start();
        oscillator.stop(audioContext.currentTime + duration);
    }

    function playApprovedSound() {
        if (audioContext.state === "suspended") audioContext.resume();
        beep(1200, 0.12);
        setTimeout(() => beep(1400, 0.12), 180);
    }

    function playDeniedSound() {
        if (audioContext.state === "suspended") audioContext.resume();
        beep(250, 0.6, 0.8);
    }

    /* ================= UI STATE MANAGEMENT ================= */
    const BASE_HEADER_CLASS = "sticky top-0 z-50 bg-navy-900/90 backdrop-blur-md border-b-2 shadow-sm transition-colors duration-300";
    const BASE_STATUS_CLASS = "w-full py-4 text-center rounded-xl font-bold uppercase tracking-widest border-2 mb-6 flex items-center justify-center gap-2 transition-all duration-300 shadow-inner";

    function setHeaderState(state) {
        // Reset old states
        verifyHeader.className = BASE_HEADER_CLASS;
        resultStatus.className = BASE_STATUS_CLASS;

        if (state === "approved") {
            playApprovedSound();
            verifyHeader.classList.add("border-green-500", "shadow-green-500/20");
            resultStatus.classList.add("bg-green-500/10", "border-green-500", "text-green-400");
        } else if (state === "denied") {
            playDeniedSound();
            verifyHeader.classList.add("border-red-500", "shadow-red-500/20");
            resultStatus.classList.add("bg-red-500/10", "border-red-500", "text-red-400");
        } else {
            verifyHeader.classList.add("border-shield-500/50");
            resultStatus.classList.add("bg-slate-900", "border-slate-700", "text-slate-400");
        }

        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
            verifyHeader.className = BASE_HEADER_CLASS + " border-shield-500/50";
            resultStatus.className = BASE_STATUS_CLASS + " bg-slate-900 border-slate-700 text-slate-400";
            resultStatus.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Awaiting Scan...';
        }, 5000);
    }

    /* ================= LOGOUT ================= */
    logoutBtn.addEventListener("click", () => {
        sessionStorage.clear();
        window.location.href = "security-login.html";
    });

    /* ================= QR SCANNING ================= */
    scanBtn.addEventListener("click", () => startScanner());

    function startScanner() {
        if (qrScanner) return;

        // Visual setup
        qrVideo.innerHTML = ""; // clear offline text
        scannerOverlay.classList.remove("hidden");
        scanBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Scanner Active';
        scanBtn.classList.add("opacity-50", "cursor-not-allowed");

        qrScanner = new Html5Qrcode("qr-video");

        qrScanner.start(
            { facingMode: "environment" },
            { fps: 10, qrbox: 250 },
            onScanSuccess
        ).catch(err => {
            alert("Camera error: " + err);
            stopScannerUI();
        });
    }

    function stopScannerUI() {
        scannerOverlay.classList.add("hidden");
        scanBtn.innerHTML = '<i class="fas fa-qrcode"></i> Initiate Scan';
        scanBtn.classList.remove("opacity-50", "cursor-not-allowed");
    }

    function onScanSuccess(decodedText) {
        qrScanner.stop().then(() => {
            qrScanner.clear();
            qrScanner = null;
            stopScannerUI();
            
            // Re-add offline text block
            qrVideo.innerHTML = '<span class="text-slate-500 font-mono text-sm uppercase tracking-widest"><i class="fas fa-camera mb-2 block mx-auto text-2xl"></i>Camera Offline</span>';

            verifyFromQR(decodedText);
        });
    }

    async function verifyFromQR(qrData) {
        try {
            const parts = qrData.split("|");

            if (parts.length !== 5 || parts[0] !== "HIT") {
                throw new Error("Invalid QR code format. Not recognized by system.");
            }

            const orderNumber = parts[1];
            const studentId   = parts[2];

            resultStatus.innerHTML = '<i class="fas fa-cog fa-spin"></i> Validating...';
            await verifyWithServer(orderNumber, studentId);

        } catch (err) {
            showDenied(err.message);
        }
    }

    /* ================= MANUAL ENTRY ================= */
    manualBtn.addEventListener("click", async () => {
        const orderNumber = prompt("Enter Order Number:");
        if (!orderNumber) return;

        const studentId = prompt("Enter Student Registration Number:");
        if (!studentId) return;

        resultStatus.innerHTML = '<i class="fas fa-cog fa-spin"></i> Validating Override...';
        await verifyWithServer(orderNumber.trim(), studentId.trim());
    });

    /* ================= SERVER VERIFICATION ================= */
    async function verifyWithServer(orderNumber, studentId) {
        try {
            const res = await fetch("/api/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ orderNumber, studentId })
            });

            const data = await res.json();

            if (data.success) {
                setHeaderState("approved");

                const mealsList = data.order.meals
                    .map(m => `<span class="text-brand-400 font-bold">${m.name}</span> <span class="text-xs bg-slate-800 px-1 rounded border border-slate-700">x${m.quantity}</span>`)
                    .join(", ");

                resultStatus.innerHTML = '✅ ACCESS GRANTED';

                resultDetails.innerHTML = `
                    <li class="flex justify-between border-b border-slate-700 pb-2"><span class="text-slate-500">USER</span> <span class="font-bold text-white text-right">${data.order.studentName}</span></li>
                    <li class="flex justify-between border-b border-slate-700 pb-2"><span class="text-slate-500">ID#</span> <span class="font-bold text-emerald-400 tracking-widest">${data.order.studentId}</span></li>
                    <li class="flex justify-between border-b border-slate-700 pb-2"><span class="text-slate-500">ORDER</span> <span class="font-bold text-white uppercase">${orderNumber}</span></li>
                    <li class="flex justify-between border-b border-slate-700 pb-2"><span class="text-slate-500">ITEMS</span> <span class="text-right">${mealsList}</span></li>
                    <li class="flex justify-between"><span class="text-slate-500">TIME</span> <span class="font-bold text-white">${new Date(data.order.timestamp).toLocaleTimeString()}</span></li>
                `;

            } else {
                showDenied(data.message || "Order verification failed.");
            }

        } catch (error) {
            showDenied("Server Error: Cannot connect to verification database.");
        }
    }

    function showDenied(message) {
        setHeaderState("denied");

        resultStatus.innerHTML = '❌ ACCESS DENIED';

        resultDetails.innerHTML = `
            <li class="flex justify-between border-b border-slate-700 pb-2"><span class="text-slate-500">REASON</span> <span class="font-bold text-red-500 text-right">${message}</span></li>
            <li class="flex justify-between border-b border-slate-700 pb-2"><span class="text-slate-500">ACTION</span> <span class="font-bold text-white text-right">Escalate to Supervisor</span></li>
        `;
    }

});
