
import { createClient } from
    "https://esm.sh/@supabase/supabase-js@2";

// ======================================
// Supabase Configuration
// ======================================

const SUPABASE_URL =
    "https://dsazusepsysmigukbztk.supabase.co";

const SUPABASE_KEY =
    "sb_publishable_gdZtIl9_hGCfQmI9NDJoFQ_z3H-F8gN";

const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// ======================================
// DOM Elements
// ======================================

const loginForm = document.getElementById("adminLoginForm");
const passwordInput = document.getElementById("adminPassword");
const loginButton = document.getElementById("loginButton");
const loginStatus = document.getElementById("loginStatus");

// ======================================
// Session Configuration
// ======================================

const ADMIN_SESSION_KEY = "adminSession";

// ======================================
// Status Message
// ======================================

function showStatus(message, type = "") {
    loginStatus.textContent = message;
    loginStatus.className = type;
}

// ======================================
// Admin Login
// ======================================

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const password = passwordInput.value.trim();

    if (!password) {
        showStatus("لطفاً رمز عبور را وارد کنید.", "error");
        return;
    }

    loginButton.disabled = true;
    loginButton.textContent = "در حال بررسی...";
    showStatus("");

    try {
        const { data, error } = await supabase.functions.invoke(
            "admin-login-",
            {
                body: {
                    password
                }
            }
        );

        if (error) {
            throw error;
        }

        if (!data || !data.success) {
            showStatus(
                data?.message || "ورود ناموفق بود.",
                "error"
            );
            return;
        }

        // ذخیره نشست استاد در همین تب مرورگر
        sessionStorage.setItem(
            ADMIN_SESSION_KEY,
            JSON.stringify({
                token: data.adminToken,
                expiresAt: data.expiresAt
            })
        );

        showStatus("ورود موفقیت‌آمیز بود.", "success");

        // انتقال به پنل مدیریت
        window.location.href = "dashboard.html";

    } catch (error) {
        console.error("Admin login error:", error);

        showStatus(
            "ارتباط با سرور برقرار نشد. دوباره تلاش کنید.",
            "error"
        );

    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "ورود به پنل مدیریت";
    }
});
