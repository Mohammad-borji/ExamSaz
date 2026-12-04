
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
// 2. DOM Elements
// ======================================

const loginSection = document.getElementById("loginSection");
const examSection = document.getElementById("examSection");
const studentForm = document.getElementById("studentForm");
const statusElement = document.getElementById("status");

const firstNameInput = document.getElementById("firstName");
const lastNameInput = document.getElementById("lastName");

const examTitleElement = document.getElementById("examTitle");
const studentInfoElement = document.getElementById("studentInfo");

const questionsContainer = document.getElementById("questionsContainer");

const timerElement = document.getElementById("timer");
const timerStatusElement = document.getElementById("timerStatus");

const submitButton = document.getElementById("submitExam");

// ======================================
// 3. Application State
// ======================================

const SESSION_KEY = "examData";

let timerInterval = null;
let examLocked = false;
let finalizing = false;

const saveTimers = new Map();
const lastSavedValues = new Map();
const latestAnswerValues = new Map();
const savePromises = new Map();




// ======================================
// Activity Tracking
// ======================================

const activityCounters = new Map();
const typingTimers = new Map();
const typingCharacters = new Map();
const typingActive = new Set();

function getActivityCounter(questionId) {
    if (!activityCounters.has(questionId)) {
        activityCounters.set(questionId, {
            typing_sessions: 0,
            paste_count: 0,
            cut_count: 0,
            delete_count: 0
        });
    }

    return activityCounters.get(questionId);
}

function addActivity(questionId, type) {
    const counter = getActivityCounter(questionId);
    counter[type]++;
}

function trackTyping(questionId, characterCount = 1) {
    const counter = getActivityCounter(questionId);

    const previousCount = typingCharacters.get(questionId) || 0;

    const totalCount = previousCount + characterCount;

    const newTypingUnits = Math.floor(totalCount / 2);

    const previousTypingUnits = Math.floor(previousCount / 2);

    counter.typing_sessions += newTypingUnits - previousTypingUnits;

    typingCharacters.set(questionId, totalCount);

    const oldTimer = typingTimers.get(questionId);

    if (oldTimer) {
        clearTimeout(oldTimer);
    }

    const timer = setTimeout(() => {
        typingTimers.delete(questionId);
        typingCharacters.delete(questionId);
    }, 2000);

    typingTimers.set(questionId, timer);
}

function getActivitySnapshot(questionId) {
    const counter = getActivityCounter(questionId);

    return { ...counter };
}

function acknowledgeActivity(questionId, snapshot) {
    const counter = getActivityCounter(questionId);

    Object.keys(snapshot).forEach(key => {
        counter[key] = Math.max(
            0,
            counter[key] - snapshot[key]
        );
    });
}

// ======================================
// 4. Utility Functions
// ======================================

function showStatus(message, type = "info") {
    statusElement.textContent = message;
    statusElement.dataset.type = type;
}

function getQuestionTextarea(questionId) {
    return [...document.querySelectorAll(".sql-answer")]
        .find(input => input.dataset.questionId === questionId);
}

function getSaveStatus(questionId) {
    return document.getElementById(
        `save-status-${questionId}`
    );
}

function setSaveStatus(questionId, message) {
    const element = getSaveStatus(questionId);

    if (element) {
        element.textContent = message;
    }
}

function clearSaveTimer(questionId) {
    const timer = saveTimers.get(questionId);

    if (timer) {
        clearTimeout(timer);
        saveTimers.delete(questionId);
    }
}

// ======================================
// 5. Render Questions
// ======================================

function renderQuestions(questions) {
    questionsContainer.innerHTML = "";

    questions.forEach((question, index) => {
        const card = document.createElement("div");
        card.className = "question-card";

        const title = document.createElement("h3");
        title.textContent = `سؤال ${index + 1}`;

        const score = document.createElement("p");
        score.textContent = `نمره: ${question.score}`;

        const description = document.createElement("p");
        description.textContent = question.question_text;

        const textarea = document.createElement("textarea");
        textarea.className = "sql-answer";
        textarea.dataset.questionId = question.id;
        textarea.placeholder = "پاسخ SQL خود را بنویسید...";
        textarea.rows = 8;

        const saveStatus = document.createElement("p");
        saveStatus.className = "save-status";
        saveStatus.id = `save-status-${question.id}`;
        saveStatus.textContent = "هنوز تغییری ایجاد نشده است.";

       // تایپ و حذف متن
let pastePending = false;
let previousText = textarea.value;

let pasteTimer = null;

// تشخیص Paste
textarea.addEventListener("paste", () => {
    pastePending = true;

    addActivity(question.id, "paste_count");

    clearTimeout(pasteTimer);

    pasteTimer = setTimeout(() => {
        pastePending = false;
    }, 500);
});

// تشخیص Cut
textarea.addEventListener("cut", () => {
    addActivity(question.id, "cut_count");
});

// تشخیص تغییرات متن
textarea.addEventListener("input", (event) => {
    const questionId = question.id;
    const inputType = event.inputType || "";

    const currentText = textarea.value;

    const isPaste =
        pastePending ||
        inputType === "insertFromPaste" ||
        inputType === "insertFromDrop" ||
        inputType === "insertFromYank";

    const isDelete = inputType.startsWith("delete");

    // اگر Paste بوده، آن را تایپ معمولی حساب نکن
    if (!isDelete && !isPaste) {
        const addedCharacters = Math.max(
            0,
            currentText.length - previousText.length
        );

        if (addedCharacters > 0) {
            trackTyping(questionId, addedCharacters);
        }
    }

    // تشخیص حذف
    if (
        isDelete &&
        inputType !== "deleteByCut"
    ) {
        addActivity(questionId, "delete_count");
    }

    previousText = currentText;

    scheduleAnswerSave(textarea);
});

// ذخیره هنگام خروج از textarea
textarea.addEventListener("blur", () => {
    clearSaveTimer(question.id);
    saveAnswer(textarea);
});

        card.append(
            title,
            score,
            description,
            textarea,
            saveStatus
        );

        questionsContainer.appendChild(card);
    });
}

// ======================================
// 6. Save Session
// ======================================

function saveSession(data, firstName, lastName) {
    const sessionData = {
        firstName,
        lastName,
        submissionId: data.submissionId,
        sessionToken: data.sessionToken,
        exam: data.exam,
        questions: data.questions
    };

    sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify(sessionData)
    );

    return sessionData;
}

// ======================================
// 7. Lock Exam
// ======================================

function lockExam(message = "آزمون ثبت نهایی شد.") {
    if (examLocked) return;

    examLocked = true;

    document.querySelectorAll(".sql-answer").forEach(textarea => {
        textarea.disabled = true;
    });

    document.querySelectorAll(".save-status").forEach(element => {
        element.textContent = message;
    });

    saveTimers.forEach(timer => clearTimeout(timer));
    saveTimers.clear();

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "آزمون ثبت شده است";
    }

    timerElement.textContent = "00:00";
    timerStatusElement.textContent = message;
}

// ======================================
// 8. Timer
// ======================================

function startTimer(expiresAt) {
    if (timerInterval) {
        clearInterval(timerInterval);
    }

    examLocked = false;

    const expirationTime = new Date(expiresAt).getTime();

    function updateTimer() {
        const remainingMilliseconds =
            expirationTime - Date.now();

        const remainingSeconds = Math.max(
            0,
            Math.ceil(remainingMilliseconds / 1000)
        );

        if (remainingSeconds <= 0) {
            timerElement.textContent = "00:00";

            clearInterval(timerInterval);

            // ثبت نهایی خودکار پس از پایان زمان
            submitFinalExam(true);

            return;
        }

        const minutes = Math.floor(remainingSeconds / 60);
        const seconds = remainingSeconds % 60;

        timerElement.textContent =
            `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

        timerStatusElement.textContent =
            remainingSeconds <= 60
                ? "کمتر از یک دقیقه باقی مانده است!"
                : "";
    }

    updateTimer();

    timerInterval = setInterval(updateTimer, 1000);
}

// ======================================
// 9. Autosave - Debounce
// ======================================

function scheduleAnswerSave(textarea) {
    if (examLocked || finalizing) return;

    const questionId = textarea.dataset.questionId;

    latestAnswerValues.set(
        questionId,
        textarea.value
    );

    clearSaveTimer(questionId);

    setSaveStatus(
        questionId,
        "تغییرات ذخیره نشده است..."
    );

    const timer = setTimeout(() => {
        saveAnswer(textarea);
    }, 1000);

    saveTimers.set(questionId, timer);
}

// ======================================
// 10. Save Answer
// ======================================

async function saveAnswer(textarea) {
    if (examLocked) return false;

    const questionId = textarea.dataset.questionId;

    const sessionData = JSON.parse(
        sessionStorage.getItem(SESSION_KEY) || "null"
    );

    if (!sessionData) return false;

    clearSaveTimer(questionId);

    latestAnswerValues.set(
        questionId,
        textarea.value
    );

    // اگر درخواست قبلی هنوز در حال اجراست،
    // همان درخواست مقدار جدید را هم ذخیره خواهد کرد.
    if (savePromises.has(questionId)) {
        return savePromises.get(questionId);
    }

    const saveTask = (async () => {
        while (!examLocked) {
            const currentValue =
                latestAnswerValues.get(questionId) ?? "";

            const savedValue =
                lastSavedValues.get(questionId);

            const activitySnapshot = getActivitySnapshot(questionId);

const hasPendingActivity = Object.values(activitySnapshot)
    .some(value => value > 0);

if (currentValue === savedValue && !hasPendingActivity) {
    return true;
}

            setSaveStatus(
                questionId,
                "در حال ذخیره..."
            );

            // تهیه آمار فعالیت‌های ثبت‌نشده


const { data, error } =
    await supabase.functions.invoke(
        "save-answer",
        {
            body: {
                submissionId: sessionData.submissionId,
                sessionToken: sessionData.sessionToken,
                questionId,
                answerText: currentValue,
                activity: activitySnapshot
            }
        }
    );

            if (error || !data?.success) {
                console.error(
                    "Save answer error:",
                    error || data
                );

                setSaveStatus(
                    questionId,
                    data?.error || "خطا در ذخیره پاسخ!"
                );

                return false;
            }

            // فعالیت‌های ارسال‌شده دیگر نیاز به ارسال مجدد ندارند.
if (data.activityLogged) {
    acknowledgeActivity(questionId, activitySnapshot);
}

// ثبت مقدار ذخیره‌شده برای جلوگیری از ذخیره تکراری
lastSavedValues.set(questionId, currentValue);

if (latestAnswerValues.get(questionId) === currentValue) {
    setSaveStatus(questionId, "ذخیره شد ✓");
}
        }

        return false;
    })();

    savePromises.set(questionId, saveTask);

    try {
        return await saveTask;
    } finally {
        savePromises.delete(questionId);
    }
}

// ======================================
// 11. Flush Pending Answers
// ======================================

async function flushPendingAnswers() {
    const textareas = [
        ...document.querySelectorAll(".sql-answer")
    ];

    // لغو تایمرهای Debounce
    saveTimers.forEach(timer => clearTimeout(timer));
    saveTimers.clear();

    // ثبت آخرین مقدار تمام کادرها
    textareas.forEach(textarea => {
        latestAnswerValues.set(
            textarea.dataset.questionId,
            textarea.value
        );
    });

    // ارسال تمام پاسخ‌هایی که هنوز ذخیره نشده‌اند
    const results = await Promise.all(
        textareas.map(textarea => saveAnswer(textarea))
    );

    return results.every(result => result === true);
}

// ======================================
// 12. Load Saved Answers
// ======================================

async function loadSavedAnswers(sessionData) {
    document.querySelectorAll(".sql-answer").forEach(textarea => {
        textarea.disabled = true;
    });

    document.querySelectorAll(".save-status").forEach(element => {
        element.textContent = "در حال دریافت پاسخ‌های قبلی...";
    });

    const { data, error } =
        await supabase.functions.invoke(
            "get-answers",
            {
                body: {
                    submissionId: sessionData.submissionId,
                    sessionToken: sessionData.sessionToken
                }
            }
        );

    if (error || !data?.success) {
        console.error(
            "Load answers error:",
            error || data
        );

        document.querySelectorAll(".save-status").forEach(element => {
            element.textContent =
                "دریافت پاسخ‌های قبلی ناموفق بود.";
        });

        document.querySelectorAll(".sql-answer").forEach(textarea => {
            textarea.disabled = examLocked;
        });

        return;
    }

    // بازیابی پاسخ‌های ذخیره‌شده
    data.answers.forEach(answer => {
        const textarea = getQuestionTextarea(
            answer.question_id
        );

        if (!textarea) return;

        textarea.value = answer.answer_text;

        lastSavedValues.set(
            answer.question_id,
            answer.answer_text
        );

        latestAnswerValues.set(
            answer.question_id,
            answer.answer_text
        );

        setSaveStatus(
            answer.question_id,
            "پاسخ قبلی بازیابی شد ✓"
        );
    });

    // اگر آزمون قبلاً ثبت نهایی شده باشد
    if (data.status === "submitted") {
        if (timerInterval) {
            clearInterval(timerInterval);
        }

        lockExam("این آزمون قبلاً ثبت نهایی شده است.");
        return;
    }

    // فعال‌سازی ورودی‌ها در صورت باقی بودن زمان
    document.querySelectorAll(".sql-answer").forEach(textarea => {
        textarea.disabled = examLocked;
    });

    if (!examLocked && submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = "ثبت نهایی آزمون";
    }
}

// ======================================
// 13. Final Submit
// ======================================

async function submitFinalExam(automatic = false) {
    if (finalizing || examLocked) return;

    // تأیید دانشجو در ثبت دستی
    if (!automatic) {
        const confirmed = confirm(
            "آیا از ثبت نهایی آزمون مطمئن هستید؟ پس از ثبت، امکان ویرایش پاسخ‌ها وجود ندارد."
        );

        if (!confirmed) return;
    }

    finalizing = true;

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "در حال ثبت آزمون...";
    }

    // در ثبت دستی، ابتدا پاسخ‌های باقی‌مانده ذخیره می‌شوند.
    // در پایان زمان، دیگر ذخیره جدید امکان‌پذیر نیست.
    if (!automatic) {
        const allAnswersSaved = await flushPendingAnswers();

        if (!allAnswersSaved) {
            finalizing = false;

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "تلاش مجدد برای ثبت نهایی";
            }

            alert(
                "برخی پاسخ‌ها ذخیره نشدند. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید."
            );

            return;
        }
    }

    const sessionData = JSON.parse(
        sessionStorage.getItem(SESSION_KEY) || "null"
    );

    if (!sessionData) {
        finalizing = false;

        if (submitButton) {
            submitButton.disabled = false;
        }

        alert("اطلاعات نشست آزمون پیدا نشد.");

        return;
    }

    try {
        const { data, error } =
            await supabase.functions.invoke(
                "submit-exam",
                {
                    body: {
                        submissionId: sessionData.submissionId,
                        sessionToken: sessionData.sessionToken
                    }
                }
            );

        if (error || !data?.success) {
            throw new Error(
                data?.error || error?.message || "ثبت آزمون ناموفق بود."
            );
        }

        if (timerInterval) {
            clearInterval(timerInterval);
        }

        lockExam(
            automatic
                ? "زمان آزمون به پایان رسید و آزمون ثبت شد."
                : "آزمون با موفقیت ثبت نهایی شد."
        );

        alert(
            automatic
                ? "زمان آزمون به پایان رسید. پاسخ‌های ذخیره‌شده ثبت نهایی شدند."
                : "آزمون شما با موفقیت ثبت نهایی شد."
        );

    } catch (error) {
        console.error(
            "Submit exam error:",
            error
        );

        if (automatic) {
            // در پایان زمان، ورودی‌ها همچنان قفل می‌مانند.
            lockExam(
                "زمان آزمون تمام شده است؛ ثبت نهایی با خطا مواجه شد. با استاد تماس بگیرید."
            );
        } else {
            finalizing = false;

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "تلاش مجدد برای ثبت نهایی";
            }

            alert(
                error.message || "ثبت نهایی آزمون ناموفق بود."
            );
        }
    }
}

// ======================================
// 14. Show Exam
// ======================================

async function showExam(sessionData) {
    examLocked = false;
    finalizing = false;

    lastSavedValues.clear();
    latestAnswerValues.clear();
    saveTimers.clear();
    savePromises.clear();

    examTitleElement.textContent =
        sessionData.exam.title;

    studentInfoElement.textContent =
        `${sessionData.firstName} ${sessionData.lastName}`;

    renderQuestions(sessionData.questions);

    loginSection.style.display = "none";
    examSection.style.display = "block";

    startTimer(sessionData.exam.expiresAt);

    await loadSavedAnswers(sessionData);
}

// ======================================
// 15. Restore Session
// ======================================

async function restoreSession() {
    const savedSession = sessionStorage.getItem(SESSION_KEY);

    if (!savedSession) return;

    try {
        const sessionData = JSON.parse(savedSession);

        if (
            !sessionData.submissionId ||
            !sessionData.sessionToken ||
            !sessionData.exam ||
            !sessionData.exam.expiresAt ||
            !Array.isArray(sessionData.questions)
        ) {
            throw new Error("Invalid session data");
        }

        await showExam(sessionData);

    } catch (error) {
        console.error(
            "Restore session error:",
            error
        );

        showStatus(
            "بازیابی نشست آزمون ناموفق بود. دوباره وارد شوید.",
            "error"
        );
    }
}

// ======================================
// 16. Start Exam
// ======================================

studentForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const firstName = firstNameInput.value.trim();
    const lastName = lastNameInput.value.trim();

    if (
        firstName.length < 2 ||
        lastName.length < 2
    ) {
        showStatus(
            "نام و نام خانوادگی باید حداقل دو حرف داشته باشند.",
            "error"
        );

        return;
    }

    const formButton =
        studentForm.querySelector('button[type="submit"]');

    formButton.disabled = true;

    showStatus(
        "در حال اتصال به آزمون...",
        "info"
    );

    try {
        const { data, error } =
            await supabase.functions.invoke(
                "start-exam",
                {
                    body: {
                        firstName,
                        lastName
                    }
                }
            );

        if (error || !data?.success) {
            throw new Error(
                data?.error || error?.message || "شروع آزمون ناموفق بود."
            );
        }

        const sessionData = saveSession(
            data,
            firstName,
            lastName
        );

        await showExam(sessionData);

    } catch (error) {
        console.error(
            "Start exam error:",
            error
        );

        showStatus(
            error.message || "خطا در شروع آزمون.",
            "error"
        );

        formButton.disabled = false;
    }
});

// ======================================
// 17. Submit Button Event
// ======================================

submitButton.addEventListener("click", () => {
    submitFinalExam(false);
});

// ======================================
// 18. Initialize Application
// ======================================

restoreSession();
