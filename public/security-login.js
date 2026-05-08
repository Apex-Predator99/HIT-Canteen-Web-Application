/* ===============================
   SECURITY LOGIN CONTROLLER
   =============================== */

// Simple Toast Function
function showToast(message, type = 'error') {
    const container = document.getElementById('toast-container');
    if (!container) return alert(message);
    const toast = document.createElement('div');
    const isError = type === 'error';
    toast.className = `transform transition-all duration-300 translate-y-[-100%] opacity-0 px-4 py-3 rounded-xl shadow-lg border flex items-center gap-3 ${isError ? 'bg-red-500/10 border-red-500/50 text-red-200' : 'bg-green-500/10 border-green-500/50 text-green-200'}`;
    toast.innerHTML = `
        <i class="fas ${isError ? 'fa-exclamation-circle text-red-400' : 'fa-check-circle text-green-400'}"></i>
        <span class="text-sm font-medium">${message}</span>
    `;
    container.appendChild(toast);
    
    requestAnimationFrame(() => {
        toast.classList.remove('translate-y-[-100%]', 'opacity-0');
    });

    setTimeout(() => {
        toast.classList.add('opacity-0', 'scale-95');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

document.addEventListener("DOMContentLoaded", () => {

    const loginForm = document.getElementById("securityLoginForm");
    const securityIdInput = document.getElementById("securityId");
    const securityPinInput = document.getElementById("securityPin");
    const submitBtn = document.getElementById("submitBtn");

    if (!loginForm || !securityIdInput || !securityPinInput) return;

    // Prevent browser autofill residue
    securityIdInput.value = "";
    securityPinInput.value = "";

    // Ensure PIN field is ALWAYS clean on focus
    securityPinInput.addEventListener("focus", () => {
        securityPinInput.value = "";
    });

    loginForm.addEventListener("submit", (e) => {
        e.preventDefault();

        const securityId = securityIdInput.value.trim().toUpperCase();
        const securityPin = securityPinInput.value.trim();

        submitBtn.innerHTML = '<span class="loader-spinner border-l-white"></span> <span>Verifying...</span>';
        submitBtn.disabled = true;
        submitBtn.classList.add('opacity-75', 'cursor-not-allowed');

        /* ===============================
           TEMP MOCK AUTHENTICATION
           (Replace with backend later)
           =============================== */

        const VALID_SECURITY = {
            id: "SEC-001",
            pin: "123456"
        };

        // Simulate network request
        setTimeout(() => {
            if (
                securityId === VALID_SECURITY.id &&
                securityPin === VALID_SECURITY.pin
            ) {
                // DO NOT nuke everything — isolate security session
                sessionStorage.removeItem("ADMIN_AUTH");
                sessionStorage.removeItem("STUDENT_AUTH");

                sessionStorage.setItem("SECURITY_AUTH", "true");
                sessionStorage.setItem("SECURITY_ID", securityId);

                showToast('Login successful', 'success');
                setTimeout(() => {
                    window.location.href = "security-verify.html";
                }, 600);
            } else {
                showToast("Invalid Security ID or Access PIN", "error");

                securityPinInput.value = "";
                securityPinInput.focus();
                
                submitBtn.innerHTML = '<i class="fas fa-qrcode"></i> <span>Login</span>';
                submitBtn.disabled = false;
                submitBtn.classList.remove('opacity-75', 'cursor-not-allowed');
            }
        }, 800);
    });

});
