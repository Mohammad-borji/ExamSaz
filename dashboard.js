
import { createClient } from
    "https://esm.sh/@supabase/supabase-js@2";

// ======================================
// 1. Supabase Configuration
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
// 2. Session Configuration
// ======================================

const ADMIN_SESSION_KEY = "adminSession";

// ======================================
// 3. DOM Elements
// ======================================

const dashboardStatus =
    document.getElementById("dashboardStatus");

const dashboardContent =
    document.getElementById("dashboardContent");

const examOverview =
    document.getElementById("examOverview");

const createExamForm =
    document.getElementById("createExamForm");

const createExamButton =
    document.getElementById("createExamButton");

const createExamStatus =
    document.getElementById("createExamStatus");

const examStartTime =
    document.getElementById("examStartTime");

const questionsContainer =
    document.getElementById("questionsContainer");

const addQuestionButton =
document.getElementById("addQuestionButton");

const participantsSection =
    document.getElementById("participantsSection");

const participantsList =
    document.getElementById("participantsList");

const participantsCount =
    document.getElementById("participantsCount");

    const allExamsList =
    document.getElementById("allExamsList");

const allExamsStatus =
    document.getElementById("allExamsStatus");

const refreshExamsButton =
    document.getElementById("refreshExamsButton");

// ======================================
// 4. Helpers
// ======================================

function showStatus(message) {
    dashboardStatus.textContent = message;
}

function redirectToLogin() {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    window.location.replace("admin.html");
}

function getAdminSession() {
    try {
        const savedSession =
            sessionStorage.getItem(ADMIN_SESSION_KEY);

        if (!savedSession) return null;

        const session = JSON.parse(savedSession);

        if (
            !session.token ||
            !session.expiresAt ||
            new Date(session.expiresAt).getTime() <= Date.now()
        ) {
            return null;
        }

        return session;

    } catch {
        return null;
    }
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// ======================================
// 5. Set Minimum Start Time
// ======================================

function setMinimumStartTime() {

    const now = new Date();

    now.setMinutes(now.getMinutes() + 1);

    const localDate = new Date(
        now.getTime() - now.getTimezoneOffset() * 60000
    );

    examStartTime.min =
        localDate.toISOString().slice(0, 16);
}

setMinimumStartTime();

// ======================================}

// ======================================
// 6. Question Builder
// ======================================

let questionCounter = 0;

function addQuestion() {
    questionCounter++;

    const questionCard = document.createElement("div");
    questionCard.className = "question-card";
    questionCard.dataset.questionId = questionCounter;

    questionCard.innerHTML = `
        <div class="question-card-header">
            <h3>سؤال ${questionCounter}</h3>

            <button
                type="button"
                class="remove-question-button"
            >
                حذف سؤال
            </button>
        </div>

        <div class="form-group">
            <label>متن سؤال</label>

            <textarea
                class="question-text"
                placeholder="متن سؤال را وارد کنید..."
                rows="4"
                maxlength="10000"
                required
            ></textarea>
        </div>

        <div class="form-group">
            <label>نمره سؤال</label>

            <input
                type="number"
                class="question-score"
                min="0"
                max="999.99"
                step="0.01"
                value="1"
                required
            >
        </div>
    `;

    questionsContainer.appendChild(questionCard);
    updateQuestionNumbers();
}

function updateQuestionNumbers() {
    const cards =
        questionsContainer.querySelectorAll(".question-card");

    cards.forEach((card, index) => {
        card.querySelector("h3").textContent =
            `سؤال ${index + 1}`;
    });
}

function resetQuestions() {
    questionsContainer.innerHTML = "";
    questionCounter = 0;
    addQuestion();
}

// Add first question
addQuestion();

// Add new question
addQuestionButton.addEventListener("click", addQuestion);

// Remove question
questionsContainer.addEventListener("click", event => {
    const removeButton =
        event.target.closest(".remove-question-button");

    if (!removeButton) return;

    const cards =
        questionsContainer.querySelectorAll(".question-card");

    if (cards.length <= 1) {
        createExamStatus.textContent =
            "آزمون باید حداقل یک سؤال داشته باشد.";
        return;
    }

    removeButton.closest(".question-card").remove();

    updateQuestionNumbers();
    createExamStatus.textContent = "";
});


// ======================================
// 7. Check Admin Session
// ======================================

async function checkAdminSession(session) {
    const { data, error } =
        await supabase.functions.invoke(
            "admin-check",
            {
                body: {
                    adminToken: session.token
                }
            }
        );

    if (error) throw error;

    if (!data?.success) {
        redirectToLogin();
        return false;
    }

    return true;
}


// ======================================
// 7.2 View Participant Answers
// ======================================

function closeAnswersModal() {
    document.getElementById("answersModalOverlay")?.remove();
}


function showParticipantAnswers(participant, questions) {
    closeAnswersModal();

    const overlay = document.createElement("div");
    overlay.id = "answersModalOverlay";
    overlay.className = "answers-modal-overlay";

    const fullName = escapeHTML(
        `${participant.first_name || ""} ${participant.last_name || ""}`.trim()
    );

    const safeNumber = (value) => {
        const number = Number(value);
        return Number.isFinite(number) && number >= 0
            ? Math.floor(number)
            : 0;
    };

    const questionsHTML = questions.length
        ? questions.map((question, index) => {
            const answer = String(question.answer_text ?? "").trim();

            // اطلاعات فعالیت این سؤال
            const activity = question.activity_summary || {};

            const typing = safeNumber(activity.typing_sessions);
            const paste = safeNumber(activity.paste_count);
            const cut = safeNumber(activity.cut_count);
            const deleted = safeNumber(activity.delete_count);

            const lastActivity = activity.last_activity_at
                ? new Date(activity.last_activity_at)
                : null;

            const lastActivityText =
                lastActivity && !Number.isNaN(lastActivity.getTime())
                    ? lastActivity.toLocaleString("fa-IR")
                    : "اطلاعاتی ثبت نشده";

            return `
                <article class="answer-question">

                    <h3>
                        سؤال ${Number(question.order_number) || index + 1}:
                        ${escapeHTML(question.question_text)}
                    </h3>

                    <p>
                        ${answer
                            ? escapeHTML(answer)
                            : "این سؤال پاسخ داده نشده است."
                        }
                    </p>

                    <p>
                        نمره سؤال: ${escapeHTML(question.score)}
                    </p>

                    <div class="activity-summary">

                        <h4>گزارش فعالیت دانشجو</h4>

                        <div class="activity-grid">

                            <div class="activity-item">
                                <span>واحد تایپ</span>
                                <strong>${typing}</strong>
                            </div>

                            <div class="activity-item">
                                <span>Paste</span>
                                <strong>${paste}</strong>
                            </div>

                            <div class="activity-item">
                                <span>Cut</span>
                                <strong>${cut}</strong>
                            </div>

                            <div class="activity-item">
                                <span>Delete</span>
                                <strong>${deleted}</strong>
                            </div>

                        </div>

                        <p class="activity-last-time">
                            آخرین فعالیت:
                            ${escapeHTML(lastActivityText)}
                        </p>

                    </div>

                </article>
            `;
        }).join("")
        : "<p>برای این آزمون سؤالی ثبت نشده است.</p>";

    overlay.innerHTML = `
        <section class="answers-modal">

            <div class="answers-modal-header">
                <h2>پاسخ‌های شرکت‌کننده</h2>

                <button
                    type="button"
                    class="answers-modal-close"
                >
                    بستن
                </button>
            </div>

            <p>نام: ${fullName}</p>

            <div class="answers-modal-content">
                ${questionsHTML}
            </div>

        </section>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector(".answers-modal-close")
        .addEventListener("click", closeAnswersModal);

    overlay.addEventListener("click", event => {
        if (event.target === overlay) {
            closeAnswersModal();
        }
    });
}



// ======================================
// 7.3 Load Participant Answers
// ======================================

async function loadParticipantAnswers(submissionId) {
    const session = getAdminSession();

    if (!session) {
        redirectToLogin();
        return;
    }

    closeAnswersModal();

    const overlay = document.createElement("div");
    overlay.id = "answersModalOverlay";
    overlay.className = "answers-modal-overlay";

    overlay.innerHTML = `
        <section class="answers-modal">
            <p>در حال دریافت پاسخ‌ها...</p>
        </section>
    `;

    document.body.appendChild(overlay);

    try {
        const { data, error } =
            await supabase.functions.invoke(
                "admin-participant-answers",
                {
                    body: {
                        adminToken: session.token,
                        submissionId
                    }
                }
            );

        if (error) throw error;

        if (!data?.success) {
            throw new Error(
                data?.error || "دریافت پاسخ‌ها ناموفق بود."
            );
        }

        showParticipantAnswers(
            data.participant,
            data.questions || []
        );

    } catch (error) {
        console.error(
            "Load participant answers error:",
            error
        );

        overlay.innerHTML = `
            <section class="answers-modal">
                <h2>خطا در دریافت پاسخ‌ها</h2>

                <p>${escapeHTML(error.message)}</p>

                <button
                    type="button"
                    class="answers-modal-close"
                >
                    بستن
                </button>
            </section>
        `;

        overlay.querySelector(".answers-modal-close")
            .addEventListener("click", closeAnswersModal);
    }
}


// ======================================
// 7.4 Participant Answers Click Event
// ======================================

if (participantsList) {
    participantsList.addEventListener("click", async event => {
        const button =
            event.target.closest(".view-answers-button");

        if (!button || button.disabled) return;

        const submissionId =
            button.dataset.submissionId;

        if (!submissionId) return;

        button.disabled = true;

        const originalText = button.textContent;

        button.textContent = "در حال دریافت...";

        try {
            await loadParticipantAnswers(submissionId);
        } finally {
            button.disabled = false;
            button.textContent = originalText;
        }
    });
}



// ======================================
// 8. Load Dashboard
// ======================================

async function loadDashboard() {

    const session = getAdminSession();

    if (!session) {
        redirectToLogin();
        return;
    }

    showStatus("در حال دریافت اطلاعات...");

    try {

        const isValid =
            await checkAdminSession(session);

        if (!isValid) return;

        const { data, error } =
            await supabase.functions.invoke(
                "admin-dashboard",
                {
                    body: {
                        adminToken: session.token
                    }
                }
            );

        if (error) throw error;

        if (!data?.success) {
            throw new Error(
                data?.message || "خطا در دریافت اطلاعات"
            );
        }

        renderDashboard(data);
        if (data.exam?.id) {
    await loadParticipants(data.exam.id);
} else if (participantsSection) {
    participantsSection.hidden = true;
}

    } catch (error) {

        console.error("Dashboard error:", error);

        showStatus(
            "دریافت اطلاعات ناموفق بود. صفحه را دوباره بارگذاری کنید."
        );
    }
}

// ======================================
// 9. Render Dashboard
// ======================================


function renderDashboard(data)

{

    const { exam, statistics } = data;

    if (!exam) {

        examOverview.innerHTML = `
            <div class="empty-state">
                <h2>هنوز آزمونی ساخته نشده است</h2>
                <p>برای شروع، اولین آزمون خود را ایجاد کنید.</p>
            </div>
        `;

        dashboardContent.hidden = false;

        showStatus("وضعیت پنل مدیریت");

        return;
    }

    const isActive = exam.is_active;

    examOverview.innerHTML = `

        <section class="exam-overview">

            <div class="section-heading">

                <h2>اطلاعات آزمون</h2>

                <span class="status-badge ${isActive ? "active" : "inactive"}">
                    ${isActive ? "فعال" : "غیرفعال"}
                </span>

            </div>

            <h3>${escapeHTML(exam.title)}</h3>

            <div class="exam-details">

                <div>
                    <span>مدت آزمون</span>
                    <strong>
                        ${Number(exam.duration_minutes)} دقیقه
                    </strong>
                </div>

                <div>
                    <span>تعداد سؤالات</span>
                    <strong>${statistics.questionCount}</strong>
                </div>

            </div>

            <div class="exam-actions">

                <button
                    type="button"
                    id="toggleExamButton"
                    data-exam-id="${escapeHTML(exam.id)}"
                    data-next-state="${!isActive}"
                >
                    ${isActive ? "غیرفعال‌سازی آزمون" : "فعال‌سازی آزمون"}
                </button>

            </div>

        </section>

        <section class="statistics-section">

            <h2>آمار شرکت‌کنندگان</h2>

            <div class="dashboard-cards">

                <div class="dashboard-card">
                    <h3>کل شرکت‌کنندگان</h3>
                    <p>${statistics.participantCount}</p>
                </div>

                <div class="dashboard-card">
                    <h3>تحویل داده‌شده</h3>
                    <p>${statistics.submittedCount}</p>
                </div>

                <div class="dashboard-card">
                    <h3>در حال انجام</h3>
                    <p>${statistics.inProgressCount}</p>
                </div>

            </div>

        </section>
    `;

    dashboardContent.hidden = false;

    showStatus("اطلاعات آزمون با موفقیت دریافت شد.");

    
}





// ======================================
// 10. Read Questions
// ======================================

function getQuestionsFromForm() {

    const cards =
        questionsContainer.querySelectorAll(".question-card");

    const questions = [];

    for (const [index, card] of [...cards].entries()) {

        const questionText =
            card.querySelector(".question-text").value.trim();

        const score =
            Number(card.querySelector(".question-score").value);

        if (!questionText) {
            throw new Error(
                `متن سؤال ${index + 1} را وارد کنید.`
            );
        }

        if (
            !Number.isFinite(score) ||
            score < 0 ||
            score > 999.99
        ) {
            throw new Error(
                `نمره سؤال ${index + 1} معتبر نیست.`
            );
        }

        questions.push({
            questionText,
            score,
            orderNumber: index + 1
        });
    }

    return questions;
}

// ======================================
// 11. Save Questions
// ======================================

async function saveQuestions(adminToken, examId, questions) {

    for (const question of questions) {

        const { data, error } =
            await supabase.functions.invoke(
                "admin-create-question",
                {
                    body: {
                        adminToken,
                        examId,
                        questionText: question.questionText,
                        orderNumber: question.orderNumber,
                        score: question.score
                    }
                }
            );

        if (error) throw error;

        if (!data?.success) {
            throw new Error(
                data?.message ||
                `ثبت سؤال ${question.orderNumber} ناموفق بود.`
            );
        }
    }
}


//-------------------------------


examOverview.addEventListener("click", async (event) => {

    const button = event.target.closest("#toggleExamButton");

    if (!button) return;

    const session = getAdminSession();

    if (!session) {
        redirectToLogin();
        return;
    }

    const examId = button.dataset.examId;

    const nextState = button.dataset.nextState === "true";

    const confirmation = confirm(
        nextState
            ? "آیا از فعال‌سازی این آزمون مطمئن هستید؟"
            : "آیا از غیرفعال‌سازی این آزمون مطمئن هستید؟"
    );

    if (!confirmation) return;

    button.disabled = true;
    button.textContent = "در حال تغییر وضعیت...";

    try {

        const { data, error } =
            await supabase.functions.invoke(
                "admin-toggle-exam",
                {
                    body: {
                        adminToken: session.token,
                        examId,
                        isActive: nextState
                    }
                }
            );

        if (error) throw error;

        if (!data?.success) {
            throw new Error(
                data?.message || "تغییر وضعیت آزمون ناموفق بود."
            );
        }

        alert(data.message);

        await loadDashboard();

    } catch (error) {

        console.error("Toggle exam error:", error);

        alert(error.message || "خطا در تغییر وضعیت آزمون.");

        button.disabled = false;
        button.textContent = nextState
            ? "فعال‌سازی آزمون"
            : "غیرفعال‌سازی آزمون";
    }

});


// ======================================
// 12. Create Exam + Questions
// ======================================

createExamForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const session = getAdminSession();

    if (!session) {
        redirectToLogin();
        return;
    }

    const title =
        document.getElementById("examTitle").value.trim();

    const startValue = examStartTime.value;

    const duration =
        Number(document.getElementById("examDuration").value);

    if (!startValue || Number.isNaN(new Date(startValue).getTime())) {
        createExamStatus.textContent =
            "زمان شروع آزمون معتبر نیست.";
        return;
    }

    const startDate = new Date(startValue);

    if (startDate.getTime() <= Date.now()) {
        createExamStatus.textContent =
            "زمان شروع باید در آینده باشد.";
        return;
    }

    let questions;

    try {

        questions = getQuestionsFromForm();

    } catch (error) {

        createExamStatus.textContent = error.message;
        return;
    }

    createExamButton.disabled = true;
    addQuestionButton.disabled = true;

    createExamButton.textContent =
        "در حال ایجاد آزمون و سؤالات...";

    createExamStatus.textContent = "";

    try {

        // 1. Create Exam

        const { data, error } =
            await supabase.functions.invoke(
                "admin-create-exam",
                {
                    body: {
                        adminToken: session.token,
                        title,
                        startTime: startDate.toISOString(),
                        durationMinutes: duration
                    }
                }
            );

        if (error) throw error;

        if (!data?.success || !data?.exam?.id) {
            throw new Error(
                data?.message || "ساخت آزمون ناموفق بود."
            );
        }

        const examId = data.exam.id;

        // 2. Save Questions

        try {

            await saveQuestions(
                session.token,
                examId,
                questions
            );

        } catch (questionError) {

            console.error(
                "Save questions error:",
                questionError
            );

            throw new Error(
                `آزمون ساخته شد، اما ثبت همه سؤال‌ها موفق نبود. شناسه آزمون: ${examId}. ${questionError.message}`
            );
        }

        // 3. Success

        createExamStatus.textContent =
            `آزمون و ${questions.length} سؤال با موفقیت ثبت شدند.`;

        createExamForm.reset();

        resetQuestions();

        setMinimumStartTime();

        await loadDashboard();

    } catch (error) {

        console.error("Create exam error:", error);

        createExamStatus.textContent =
            error.message || "خطا در ایجاد آزمون.";

    } finally {

        createExamButton.disabled = false;
        addQuestionButton.disabled = false;

        createExamButton.textContent =
            "ایجاد آزمون و ذخیره سؤالات";
    }

});

// ======================================
// 13. Start Dashboard
// ======================================

loadDashboard();





// دریافت شرکت‌کنندگان آزمون
async function loadParticipants(examId) {
    if (!participantsSection || !participantsList) return;

    const session = getAdminSession();
    console.log("Participants session exists:", !!session);
console.log("Participants token exists:", !!session?.token);
console.log("Participants token length:", session?.token?.length);

    if (!session || !session.token) {
        redirectToLogin();
        return;
    }

    participantsSection.hidden = false;
    participantsList.innerHTML = "<p>در حال دریافت شرکت‌کنندگان...</p>";

    try {
        const { data, error } = await supabase.functions.invoke(
            "admin-participants",
            {
                body: {
                    adminToken: session.token,
                    examId: examId
                }
            }
        );

        if (error) {
            throw error;
        }

        if (!data || !data.success) {
            throw new Error(
                data?.error || "دریافت شرکت‌کنندگان ناموفق بود."
            );
        }

        const participants = data.participants || [];

        participantsCount.textContent = `${participants.length} نفر`;

        if (participants.length === 0) {
            participantsList.innerHTML = `
                <div class="empty-participants">
                    هنوز کسی در این آزمون شرکت نکرده است.
                </div>
            `;
            return;
        }

        participantsList.innerHTML = participants.map((participant, index) => {
            const fullName = escapeHTML(
                `${participant.first_name} ${participant.last_name}`
            );

            const statusText =
                participant.status === "submitted"
                    ? "تحویل داده"
                    : "در حال پاسخ‌گویی";

            const statusClass =
                participant.status === "submitted"
                    ? "submitted"
                    : "in-progress";

            const startedAt = participant.started_at
                ? new Date(participant.started_at).toLocaleString("fa-IR")
                : "نامشخص";

            const submittedAt = participant.submitted_at
                ? new Date(participant.submitted_at).toLocaleString("fa-IR")
                : "هنوز تحویل نداده";

            return `
                <div class="participant-card">
                    <div class="participant-info">
                        <span class="participant-number">${index + 1}</span>

                        <div>
                            <h3>${fullName}</h3>
                            <p>شروع: ${startedAt}</p>
                            <p>تحویل: ${submittedAt}</p>
                        </div>
                    </div>

                    <div class="participant-actions">
                        <span class="participant-status ${statusClass}">
                            ${statusText}
                        </span>

                       <button
    type="button"
    class="view-answers-button"
    data-submission-id="${escapeHTML(participant.id)}"
>
    مشاهده پاسخ‌ها
</button>
                    </div>
                </div>
            `;
        }).join("");

    } catch (error) {
        console.error("Load participants error:", error);

        participantsList.innerHTML = `
            <p class="error-message">
                دریافت شرکت‌کنندگان با خطا مواجه شد.
                ${escapeHTML(error.message || "")}
            </p>
        `;
    }
}


/* ======================================
   9. All Exams Management
====================================== */

async function loadAllExams() {
    const session = getAdminSession();
    console.log("All exams session exists:", !!session);
console.log("All exams token exists:", !!session?.token);
console.log("All exams token length:", session?.token?.length);

    if (!session) {
        redirectToLogin();
        return;
    }

    allExamsStatus.textContent =
        "در حال دریافت آزمون‌ها...";

    allExamsList.innerHTML = "";

    try {
        const { data, error } =
            await supabase.functions.invoke(
                "admin-exams-list",
                {
                    body: {
                        adminToken: session.token
                    }
                }
            );

        if (error) throw error;

        if (!data?.success) {
            throw new Error(
                data?.error || "دریافت آزمون‌ها ناموفق بود."
            );
        }

        const exams = data.exams || [];

        if (exams.length === 0) {
            allExamsStatus.textContent =
                "هنوز هیچ آزمونی ساخته نشده است.";
            return;
        }

        allExamsStatus.textContent =
            `${exams.length} آزمون ثبت شده است.`;

        allExamsList.innerHTML = exams.map(exam => `
            <article class="exam-item-card">

                <h3>${escapeHTML(exam.title)}</h3>

                <span class="exam-item-status ${
                    exam.is_active ? "active" : "inactive"
                }">
                    ${exam.is_active ? "فعال" : "غیرفعال"}
                </span>

                <div class="exam-item-meta">

                    <div>
                        <span>تعداد سؤالات</span>
                        <strong>${exam.questionCount}</strong>
                    </div>

                    <div>
                        <span>شرکت‌کنندگان</span>
                        <strong>${exam.participantCount}</strong>
                    </div>

                    <div>
                        <span>تحویل داده‌شده</span>
                        <strong>${exam.submittedCount}</strong>
                    </div>

                    <div>
                        <span>در حال انجام</span>
                        <strong>${exam.inProgressCount}</strong>
                    </div>

                </div>

                <div class="exam-item-actions">

                    <button
                        type="button"
                        class="view-exam-participants"
                        data-exam-id="${escapeHTML(exam.id)}"
                    >
                        مشاهده شرکت‌کنندگان
                    </button>

                    <button
                        type="button"
                        class="export-exam-button"
                        data-exam-id="${escapeHTML(exam.id)}"
                    >
                        دانلود خروجی MD
                    </button>

                </div>

            </article>
        `).join("");

    } catch (error) {
    console.error("Load all exams error:", error);

    if (error.context) {
        const responseText = await error.context.clone().text();

        console.error("Server response:", responseText);
    }

    allExamsStatus.textContent =
        "خطا در دریافت آزمون‌ها. کنسول را بررسی کنید.";
}
}


// Refresh exams button
refreshExamsButton.addEventListener(
    "click",
    loadAllExams
);

// ======================================
// View Participants Of Selected Exam
// ======================================

allExamsList.addEventListener("click", async (event) => {

    const button = event.target.closest(
        ".view-exam-participants"
    );

    if (!button) return;

    const examId = button.dataset.examId;

    if (!examId) return;

    await loadParticipants(examId);

    // رفتن به بخش شرکت‌کنندگان
    participantsSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

});



// ======================================
// Export Exam As Markdown
// ======================================

async function exportExamAsMarkdown(examId, button) {

    const session = getAdminSession();

    if (!session || !session.token) {
        redirectToLogin();
        return;
    }

    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "در حال آماده‌سازی...";

    try {

        // دریافت اطلاعات کامل آزمون
        const { data, error } =
            await supabase.functions.invoke(
                "admin-exam-export",
                {
                    body: {
                        adminToken: session.token,
                        examId: examId
                    }
                }
            );

        if (error) throw error;

        if (!data || !data.success) {
            throw new Error(
                data?.error || "دریافت اطلاعات آزمون ناموفق بود."
            );
        }

        const exam = data.exam;
        const questions = data.questions || [];
        const participants = data.participants || [];
        const answers = data.answers || [];

        // ======================================
        // Map Answers
        // ======================================

        const answersMap = new Map();

        answers.forEach(answer => {

            const key =
                `${answer.submission_id}_${answer.question_id}`;

            answersMap.set(
                key,
                answer.answer_text ?? ""
            );

        });

        // ======================================
        // Build Markdown
        // ======================================

        let markdown = "";

        markdown += `# آزمون: ${exam.title}\n\n`;

        markdown += `تعداد سؤالات: ${questions.length}\n`;
        markdown += `تعداد شرکت‌کنندگان: ${participants.length}\n\n`;

        markdown += "---\n\n";

        if (participants.length === 0) {

            markdown += "هنوز کسی در این آزمون شرکت نکرده است.\n";

        } else {

            participants.forEach((participant, participantIndex) => {

                const fullName =
                    `${participant.first_name} ${participant.last_name}`;

                markdown += `## نام: ${fullName}\n\n`;

                questions.forEach(question => {

                    const key =
                        `${participant.id}_${question.id}`;

                    const answerText =
                        answersMap.get(key) ?? "";

                    markdown +=
                        `### سؤال ${question.order_number}\n\n`;

                    markdown +=
                        `**متن سؤال:**\n\n${question.question_text}\n\n`;

                    markdown +=
                        `**پاسخ شرکت‌کننده:**\n\n`;

                    markdown +=
                        `${answerText}\n\n`;

                    markdown += "---\n\n";

                });

                if (participantIndex < participants.length - 1) {
                    markdown +=
                        "\n-------------------------------------------------------------------\n\n";
                }

            });

        }

        // ======================================
        // Download Markdown File
        // ======================================

        const blob = new Blob(
            ["\uFEFF" + markdown],
            {
                type: "text/markdown;charset=utf-8"
            }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        const safeTitle = (exam.title || "exam")
            .replace(/[\\/:*?"<>|]/g, "-")
            .trim();

        link.href = url;
        link.download = `${safeTitle}.md`;

        document.body.appendChild(link);

        link.click();

        document.body.removeChild(link);

        URL.revokeObjectURL(url);

        button.textContent = "دانلود شد";

        setTimeout(() => {
            button.textContent = originalText;
            button.disabled = false;
        }, 2000);

    } catch (error) {

        console.error("Export exam error:", error);

        if (error.context) {
            try {
                console.error(
                    "Server response:",
                    await error.context.clone().text()
                );
            } catch (_) {}
        }

        alert(
            error.message || "دانلود خروجی آزمون ناموفق بود."
        );

        button.textContent = originalText;
        button.disabled = false;
    }

}

// ======================================
// Export Button Click Event
// ======================================

allExamsList.addEventListener("click", async (event) => {

    const button = event.target.closest(
        ".export-exam-button"
    );

    if (!button) return;

    const examId = button.dataset.examId;

    if (!examId) return;

    await exportExamAsMarkdown(examId, button);

});





