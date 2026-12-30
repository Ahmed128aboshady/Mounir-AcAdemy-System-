let currentStudentId = 1;
let selectedCourseName = "";
let renewalCourseName = '';
let pendingRenewalRequest = null;
const confirmedClassroomPasses = new Map();
let confirmedPassStudentId;
let classroomEntryPending = false;
let enrolledCoursesList = [];
window.enrolledCoursesList = enrolledCoursesList;
let activeQuizId = null;
let activeQuizQuestions = [];
let activeQuizAnswers = {};
// Dynamically default track based on day of week (Friday -> tajweed, Sunday -> tafsir, Monday -> hadith)
const initialDay = (new Date()).getDay();
let currentGeneralTrack = (initialDay === 1) ? 'hadith' : ((initialDay === 0) ? 'tafsir' : 'tajweed');
let cachedGeneralQuizzes = [];
let cachedStudentSubmissions = [];

// Strict Academy LMS Session Enforcement:
const urlParams = new URLSearchParams(window.location.search);
const userStr = localStorage.getItem('monir_current_user');

if (!userStr) {
    window.location.replace('login.html');
}

let activeUser = null;
if (userStr) {
    try {
        activeUser = JSON.parse(userStr);
    } catch(e) {}
}

if (activeUser && activeUser.role === 'student') {
    // If the active logged-in user is a student, ALWAYS bind strictly to their student_code / username
    currentStudentId = activeUser.student_code || activeUser.username || activeUser.student_id || activeUser.related_id || currentStudentId;
} else if (activeUser && (activeUser.role === 'admin' || activeUser.role === 'teacher')) {
    if (urlParams.has('code')) {
        currentStudentId = urlParams.get('code');
    } else if (urlParams.has('id')) {
        const pId = urlParams.get('id');
        currentStudentId = String(pId).startsWith('ST') ? pId : (parseInt(pId) || currentStudentId);
    }
}
window.currentStudentId = currentStudentId;

function initStudentPage() {
    const sel = document.getElementById('studentSelectDropdown');
    if (sel) sel.value = currentStudentId;

    if (userStr) {
        try {
            const u = JSON.parse(userStr);
            const authBtn = document.getElementById('studentAuthBtn');
            if (authBtn) {
                const name = (u.full_name ? u.full_name.split(' ')[0] : u.username);
                authBtn.innerHTML = `<span class="hidden sm:inline">تسجيل الخروج (${name})</span><span class="sm:hidden text-[11px]">خروج</span>`;
                authBtn.title = 'تسجيل الخروج (' + name + ')';
                authBtn.className = 'text-xs bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-2 sm:px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer flex items-center gap-1 shrink-0';
                authBtn.onclick = async (e) => {
                    e.preventDefault();
                    const confirmed = window.MonirPopup
                        ? await window.MonirPopup.confirm('هل ترغب في تسجيل الخروج من حسابك؟', 'تسجيل الخروج', 'question', 'نعم، تسجيل الخروج', 'إلغاء')
                        : confirm('هل ترغب في تسجيل الخروج؟');
                    if (!confirmed) return;
                    if (window.MonirDB?.requiresAttendanceAuth?.()) {
                        const { error } = await window.MonirDB.getClient().auth.signOut();
                        if (error) return alert('تعذّر إنهاء جلسة الدخول. حاول مرة أخرى.');
                    }
                    localStorage.removeItem('monir_current_user');
                    localStorage.removeItem('monir_auth_token');
                    window.location.href = 'login.html';
                };
            }
        } catch(e) {}
    }
    
    if (activeUser && (activeUser.role === 'admin' || activeUser.role === 'teacher')) {
        const bar = document.getElementById('adminStudentSupervisorBar');
        if (bar) bar.classList.remove('hidden');
        initAdminStudentSupervisor(currentStudentId);
    }

    loadStudentProfile();
    loadNotifications();
    loadSupportTickets();
    loadGeneralLectures();
}

let __cachedSupervisorStudents = [];

async function initAdminStudentSupervisor(activeId) {
    const sel = document.getElementById('adminStudentQuickSelect');
    if (!sel) return;
    try {
        if (window.MonirDB && window.MonirDB.isConfigured()) {
            const client = window.MonirDB.getClient();
            const { data } = await client.from('students').select('id, name, student_code, qr_code, age, parent_name').order('name', { ascending: true }).limit(1000);
            if (data && data.length > 0) __cachedSupervisorStudents = data;
        }
        if (__cachedSupervisorStudents.length === 0) {
            const res = await fetch('/api/students');
            __cachedSupervisorStudents = await res.json();
        }
        sel.innerHTML = __cachedSupervisorStudents.map(s => {
            const isSel = (s.id == activeId || s.student_code == activeId) ? 'selected' : '';
            const grp = s.qr_code ? ` [${s.qr_code}]` : '';
            const name = s.name || ('طالب ' + (s.student_code || s.id));
            return `<option value="${s.id}" ${isSel}>${name} (${s.student_code || s.id})${grp}</option>`;
        }).join('');
    } catch(e) {
        console.error('Error populating admin student switcher:', e);
    }
}

function switchAdminStudentView(newStudentId) {
    if (!newStudentId) return;
    window.location.href = 'student.html?id=' + newStudentId;
}

function openStudentSearchModal() {
    const modal = document.getElementById('studentSearchModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    const input = document.getElementById('studentModalSearchInput');
    if (input) { input.value = ''; input.focus(); }
    renderModalStudentsList(__cachedSupervisorStudents);
}

function closeStudentSearchModal() {
    const modal = document.getElementById('studentSearchModal');
    if (modal) modal.classList.add('hidden');
}

function filterModalStudents(query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) {
        renderModalStudentsList(__cachedSupervisorStudents);
        return;
    }
    const filtered = __cachedSupervisorStudents.filter(s =>
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.student_code && s.student_code.toLowerCase().includes(q)) ||
        (s.qr_code && s.qr_code.toLowerCase().includes(q)) ||
        (s.parent_name && s.parent_name.toLowerCase().includes(q)) ||
        (s.id && String(s.id).includes(q))
    );
    renderModalStudentsList(filtered);
}

function renderModalStudentsList(list) {
    const container = document.getElementById('modalStudentsResultsList');
    const countLabel = document.getElementById('studentSearchModalCount');
    if (!container) return;

    if (countLabel) {
        countLabel.innerText = `${Math.min(list.length, 30)} من ${list.length} طالب`;
    }

    if (!list || list.length === 0) {
        container.innerHTML = '<div class="text-center py-6 text-slate-400 font-bold">لا يوجد طلاب مطابقين للبحث</div>';
        return;
    }

    const displayList = list.slice(0, 30);
    container.innerHTML = displayList.map(s => {
        const isCurrent = (s.id == currentStudentId || s.student_code == currentStudentId);
        const sName = s.name || ('طالب ' + (s.student_code || s.id));
        const stCode = s.student_code || ('ST' + s.id);
        const sGender = (typeof window.getStudentGender === 'function')
            ? window.getStudentGender(stCode, sName, s.gender || s.parent_name)
            : 'm';
        const genderBadge = (sGender === 'f')
            ? '<span class="bg-pink-100 text-pink-700 text-[10px] font-bold px-1.5 py-0.5 rounded">بنت</span>'
            : '<span class="bg-blue-100 text-blue-700 text-[10px] font-bold px-1.5 py-0.5 rounded">ولد</span>';

        return `
            <div class="p-2.5 rounded-xl border ${isCurrent ? 'bg-indigo-50 border-indigo-300' : 'bg-slate-50 hover:bg-slate-100 border-slate-200'} flex items-center justify-between gap-2 transition">
                <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <strong class="text-slate-900 text-xs truncate">${sName}</strong>
                        <span class="bg-[#41519C] text-white text-[10px] font-mono px-1.5 py-0.5 rounded">${stCode}</span>
                        ${genderBadge}
                        ${s.qr_code ? `<span class="bg-[#57BA9E] text-slate-950 text-[10px] font-mono px-1.5 py-0.5 rounded">${s.qr_code}</span>` : ''}
                    </div>
                    <div class="text-[11px] text-slate-500 truncate">${s.parent_name ? 'ولي الأمر: ' + s.parent_name : ''}</div>
                </div>
                <button type="button" onclick="switchAdminStudentView(${s.id})" class="bg-[#41519C] hover:bg-[#2D396E] text-white text-xs font-bold px-3 py-1.5 rounded-lg transition shrink-0 cursor-pointer">
                    ${isCurrent ? 'الحالي' : 'اختيار'}
                </button>
            </div>
        `;
    }).join('');
}

function syncCompetitionLinksTarget(s, finalName) {
    if (!s) return;
    const compBtn = document.querySelector('#floatingCompetitionLinksContainer a');
    const stCode = s.student_code || ('ST' + String(s.id || '').padStart(4, '0'));
    const sName = finalName || window.currentStudentName || s.name || '';
    const sExplicitGender = window.currentStudentGender || s.gender || s.student_gender || s.parent_name || '';
    const sGender = (typeof guessStudentGender === 'function')
        ? guessStudentGender(sName, sExplicitGender, stCode)
        : (sExplicitGender === 'f' || sExplicitGender === 'أنثى' ? 'f' : 'm');
    const loadedAge = (window.currentStudentAge !== undefined && window.currentStudentAge !== null)
        ? window.currentStudentAge
        : (s.age ? parseInt(s.age, 10) : 9);

    const url = `competition-links.html?code=${encodeURIComponent(stCode)}&age=${loadedAge}&gender=${sGender}&name=${encodeURIComponent(sName)}`;
    if (compBtn) compBtn.href = url;
    document.querySelectorAll('a[href*="competition-links.html"]').forEach(a => a.href = url);
    try {
        localStorage.setItem('monir_competition_target_student', JSON.stringify({
            code: stCode,
            name: sName,
            age: loadedAge,
            gender: sGender
        }));
    } catch(e) {}
}

function openCompetitionLinks(e) {
    if (e && e.preventDefault) e.preventDefault();
    const s = window.curStudent || activeUser || {};
    const stCode = s.student_code || ('ST' + String(s.id || '').padStart(4, '0'));
    const sName = window.currentStudentName || s.full_name || s.name || '';
    const sExplicitGender = window.currentStudentGender || s.gender || s.student_gender || '';
    const sGender = (typeof guessStudentGender === 'function')
        ? guessStudentGender(sName, sExplicitGender, stCode)
        : (sExplicitGender === 'f' || sExplicitGender === 'أنثى' ? 'f' : 'm');
    const loadedAge = (window.currentStudentAge !== undefined && window.currentStudentAge !== null)
        ? window.currentStudentAge
        : (s.age ? parseInt(s.age, 10) : 9);

    const targetUrl = `competition-links.html?code=${encodeURIComponent(stCode)}&age=${loadedAge}&gender=${encodeURIComponent(sGender)}&name=${encodeURIComponent(sName)}`;
    try {
        localStorage.setItem('monir_competition_target_student', JSON.stringify({
            code: stCode,
            name: sName,
            age: loadedAge,
            gender: sGender
        }));
    } catch(err) {}
    window.open(targetUrl, '_blank');
}
window.openCompetitionLinks = openCompetitionLinks;

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStudentPage);
} else {
    initStudentPage();
}

function switchStudent(newId) {
    currentStudentId = parseInt(newId);
    selectedCourseName = "";
    
    const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname + '?id=' + currentStudentId;
    window.history.pushState({path:newUrl},'',newUrl);
    
    loadStudentProfile();
    loadNotifications();
    loadSupportTickets();
}

async function loadStudentProfile() {
    try {
        // Read viewer role
        let viewerRole = 'student';
        const uStr = localStorage.getItem('monir_current_user');
        let initialUser = null;
        if (uStr) {
            try {
                initialUser = JSON.parse(uStr);
                viewerRole = initialUser.role || 'student';
            } catch(e) {}
        }

        // Determine exact unique lookup key (prefer student_code over numeric id)
        const lookupKey = (viewerRole === 'student' && initialUser) 
            ? (initialUser.student_code || initialUser.username || currentStudentId) 
            : currentStudentId;

        const nameEl = document.getElementById('studentName');
        const codeEl = document.getElementById('studentCode');
        const qrImg = document.getElementById('studentQrImg');

        if (initialUser && viewerRole === 'student') {
            const userCode = initialUser.student_code || initialUser.username || (String(lookupKey).startsWith('ST') ? lookupKey : ('ST' + String(lookupKey).padStart(4, '0')));
            if (nameEl) nameEl.innerText = initialUser.full_name || initialUser.username;
            if (codeEl) codeEl.innerText = userCode;
            if (qrImg) qrImg.src = 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=' + encodeURIComponent(userCode);
        } else {
            const fallbackCode = String(lookupKey).startsWith('ST') ? lookupKey : ('ST' + String(lookupKey).padStart(4, '0'));
            if (nameEl && nameEl.innerText.includes('جاري')) nameEl.innerText = 'طالب الأكاديمية';
            if (codeEl && (codeEl.innerText === '---' || !codeEl.innerText)) codeEl.innerText = fallbackCode;
            if (qrImg) qrImg.src = 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=' + encodeURIComponent(fallbackCode);
        }

        let data = {};
        if (window.MonirDB && window.MonirDB.isConfigured()) {
            try {
                const sbData = await window.MonirDB.getStudentProfile(lookupKey);
                if (sbData && sbData.student) {
                    data = sbData;
                }
            } catch(e) {
                console.warn('[Supabase Cloud Profile]: Fallback to API mock.', e);
            }
        }

        if (!data || !data.student) {
            if (window.MonirDB?.requiresAttendanceAuth?.()) throw new Error('تعذّر تحميل حساب الطالب.');
            const res = await fetch('/api/student/' + encodeURIComponent(lookupKey));
            data = await res.json();
        }
        
        const s = data.student || {};
        window.currentStudentData = data;
        window.curStudent = s;
        if (s.id || s.student_code) {
            window.currentStudentId = s.id || s.student_code;
        }
        let loadedAge = (s.age !== undefined && s.age !== null) ? parseInt(s.age) : 9;
        const pageParams = new URLSearchParams(window.location.search);
        if (pageParams.has('sim_age')) {
            loadedAge = parseInt(pageParams.get('sim_age'), 10);
        }
        window.currentStudentAge = loadedAge;

        const passDate = getMonirLocalDateStr();
        if (confirmedPassStudentId !== s.id) confirmedClassroomPasses.clear();
        confirmedPassStudentId = s.id;
        if (window.MonirDB?.isConfigured() && s.id) {
            try {
                const { data: attendance, error } = await window.MonirDB.getClient()
                    .from('attendance')
                    .select('course_name, joined_at')
                    .eq('student_id', s.id)
                    .in('status', ['present', 'attended', 'late'])
                    .gte('joined_at', new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString());
                if (error) throw error;
                for (const record of attendance || []) {
                    if (getMonirLocalDateStr(new Date(record.joined_at)) === passDate) {
                        confirmedClassroomPasses.set(record.course_name.split(' [رصد آلي')[0], passDate);
                    }
                }
            } catch (error) {
                console.warn('[Student attendance lookup]', error);
            }
        }
        if (typeof updateFridayScheduleNoticeByAge === 'function') {
            updateFridayScheduleNoticeByAge(loadedAge);
        }

        // Privacy Shield for Teachers
        if (viewerRole === 'teacher') {
            let shield = document.getElementById('teacherPrivacyShieldBanner');
            if (!shield) {
                shield = document.createElement('div');
                shield.id = 'teacherPrivacyShieldBanner';
                shield.className = 'bg-[#1F274B] border-2 border-[#57BA9E] text-white p-3.5 rounded-2xl mb-5 shadow-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs font-bold';
                shield.innerHTML = `
                    <div class="flex items-center gap-2.5">
                        <span class="bg-[#57BA9E] text-slate-950 px-2.5 py-1 rounded-lg font-black text-[11px]">درع الخصوصية مفعّل</span>
                        <span>أنت تتصفح كمعلم: تم حجب رقم هاتف واسم ولي الأمر والبيانات المالية لضمان خصوصية عائلة الطالب.</span>
                    </div>
                    <a href="teacher.html" class="bg-[#57BA9E] hover:bg-[#43A68A] text-slate-950 font-black px-3 py-1.5 rounded-xl transition whitespace-nowrap">
                        ← العودة لبوابة المعلمين
                    </a>
                `;
                const mainEl = document.querySelector('main');
                if (mainEl) mainEl.insertBefore(shield, mainEl.firstChild);
            }

            // Hide Paymob renewal banner from teacher
            const renBanner = document.getElementById('renewalBanner');
            if (renBanner) renBanner.classList.add('hidden');

            // Hide switch dropdown container
            const selDropdown = document.getElementById('studentSelectDropdown');
            if (selDropdown) selDropdown.disabled = true;

            const displayName = s.name || (s.student_code ? ('طالب ' + s.student_code) : 'طالب الأكاديمية');
            document.getElementById('studentName').innerText = displayName;
            document.getElementById('studentDetails').innerText = (s.age || 9) + ' سنوات';
            document.getElementById('studentCode').innerText = s.student_code || ('ST' + String(s.id || currentStudentId).padStart(4, '0'));
            document.getElementById('parentName').innerText = 'ولي أمر معتمد (محجوب)';
            const parentPhoneEl = document.getElementById('parentPhone');
            if (parentPhoneEl) parentPhoneEl.innerText = 'محجوب للخصوصية';
            document.getElementById('enrolledCoursesCount').innerText = (data.enrolled_courses_count || 1) + ' مسار تدريبي';
        } else if (viewerRole === 'admin') {
            // Admin sees EVERYTHING unmasked - supervisor toolbar is already fixed at top
            const existingBanner = document.getElementById('adminSupervisorBanner');
            if (existingBanner) existingBanner.remove();

            const displayName = s.name || (s.student_code ? ('طالب ' + s.student_code) : 'طالب الأكاديمية');
            document.getElementById('studentName').innerText = displayName;
            document.getElementById('studentDetails').innerText = (s.age || 9) + ' سنوات';
            document.getElementById('studentCode').innerText = s.student_code || ('ST' + String(s.id || currentStudentId).padStart(4, '0'));
            document.getElementById('parentName').innerText = s.parent_name || 'ولي أمر الطالب';
            const parentPhoneEl = document.getElementById('parentPhone');
            if (parentPhoneEl) parentPhoneEl.innerText = s.parent_phone || s.phone || 'غير مسجل';
            document.getElementById('enrolledCoursesCount').innerText = (data.enrolled_courses_count || 1) + ' مسار تدريبي';
        } else {
            // Normal Student View
            const selDropdown = document.getElementById('studentSelectDropdown');
            if (selDropdown) selDropdown.classList.add('hidden');

            let fallbackName = 'طالب الأكاديمية';
            if (uStr) {
                try {
                    const u = JSON.parse(uStr);
                    if (u.full_name) fallbackName = u.full_name;
                } catch(e) {}
            }
            const finalName = s.name || fallbackName;

            const safeId = s.id || currentStudentId;
            const firstEnr = (data.enrolled_courses && data.enrolled_courses[0]) ? data.enrolled_courses[0] : {};
            const grpId = s.group_id || firstEnr.group_id || 'G182';
            const phoneVal = s.parent_phone || s.phone || (initialUser && (initialUser.parent_phone || initialUser.phone)) || 'غير مسجل';

            document.getElementById('studentName').innerText = finalName;
            document.getElementById('studentDetails').innerText = (s.age || 9) + ' سنوات';
            document.getElementById('studentCode').innerText = s.student_code || ('ST' + String(safeId).padStart(4, '0'));
            
            const groupCodeEl = document.getElementById('groupCode');
            if (groupCodeEl) groupCodeEl.innerText = grpId;


            // Clean Parent Name Extraction for Compound Arabic Names
            let safeParentName = s.parent_name;
            if (!safeParentName || safeParentName.includes('أ. بالله')) {
                const compoundPrefixes = [
                    'معتصم بالله', 'عبد الله', 'عبدالله', 'عبد الرحمن', 'عبدالرحمن', 'عبد الرحيم', 'عبدالرحيم',
                    'عبد القادر', 'عبدالقادر', 'عبد العزيز', 'عبدالعزيز', 'عبد الوهاب', 'عبدالوهاب',
                    'عز الدين', 'سيف الدين', 'نور الدين', 'زين الدين', 'تقى الله', 'حسام الدين'
                ];
                let foundMatch = false;
                for (const prefix of compoundPrefixes) {
                    if (finalName.startsWith(prefix + ' ')) {
                        const father = finalName.substring(prefix.length).trim();
                        if (father) {
                            safeParentName = 'أ. ' + father + ' (ولي الأمر)';
                            foundMatch = true;
                            break;
                        }
                    }
                }
                if (!foundMatch) {
                    const parts = finalName.split(/\s+/);
                    if (parts.length >= 2) {
                        safeParentName = 'أ. ' + parts.slice(1).join(' ') + ' (ولي الأمر)';
                    } else {
                        safeParentName = 'ولي أمر ' + finalName;
                    }
                }
            }

            document.getElementById('parentName').innerText = safeParentName;
            const parentPhoneEl = document.getElementById('parentPhone');
            if (parentPhoneEl) parentPhoneEl.innerText = phoneVal;
            document.getElementById('enrolledCoursesCount').innerText = ((data && data.enrolled_courses_count) || (enrolledCoursesList ? enrolledCoursesList.length : 1)) + ' مسار تدريبي';
            syncCompetitionLinksTarget(s, finalName);
        }
        
        const safeId = s.id || currentStudentId;
        const qrCodeData = s.student_code || ('ST' + String(safeId).padStart(4, '0'));
        const qrImgEl = document.getElementById('studentQrImg');
        if (qrImgEl) {
            qrImgEl.src = 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=' + encodeURIComponent(qrCodeData);
        }
        
        if (data && data.enrolled_courses && data.enrolled_courses.length) {
            enrolledCoursesList = data.enrolled_courses
                .filter(c => classifyCourseTrack(c) !== 'courses')
                .map(c => {
                    const rem = (c.remaining_credits !== undefined) ? c.remaining_credits : (s.remaining_credits !== undefined ? s.remaining_credits : 0);
                    return {
                        ...c,
                        remaining_credits: rem,
                        total_lectures_unlocked: (rem > 0) ? Math.max(c.total_lectures_unlocked || 0, rem) : 0
                    };
                });
            window.enrolledCoursesList = enrolledCoursesList;
        } else {
            // No enrolled courses found — don't show fake data
            enrolledCoursesList = [];
        }
        
        if (!selectedCourseName && enrolledCoursesList.length > 0) {
            const firstQuran = enrolledCoursesList.find(c => classifyCourseTrack(c) === 'quran');
            selectedCourseName = (firstQuran || enrolledCoursesList[0]).course_name;
        }
        
        const curCourseForBottom = (enrolledCoursesList && enrolledCoursesList.find(c => c.course_name === selectedCourseName)) || (enrolledCoursesList && enrolledCoursesList[0]) || {};
        updateBottomMeetButtonState(curCourseForBottom.remaining_credits ?? s.remaining_credits ?? 0, curCourseForBottom.course_name);

        // Update Track counts in UI
        const quranCourses = enrolledCoursesList.filter(c => classifyCourseTrack(c) === 'quran');
        const academicCourses = enrolledCoursesList.filter(c => classifyCourseTrack(c) === 'courses');

        const bQuran = document.getElementById('badgeCountQuranTrack');
        const bCourses = document.getElementById('badgeCountCoursesTrack');
        const bComp = document.getElementById('badgeCountCompetitionTrack');

        if (bQuran) bQuran.innerText = quranCourses.length;
        if (bCourses) bCourses.innerText = academicCourses.length;
        if (bComp) bComp.innerText = 'متاح';

        // Platform is dedicated to Quran track (+ competition lectures)
        currentPortalTrack = 'quran';

        switchPortalTrack(currentPortalTrack);
        checkAndRenderQuranWidget(enrolledCoursesList);
        if (typeof syncZoomLiveStatusAll === 'function') {
            syncZoomLiveStatusAll();
        } else if (typeof renderGeneralTrackView === 'function') {
            renderGeneralTrackView();
        }
        
        const badge = document.getElementById('notifBadge');
        
        // ── Reference Modern EdTech Layout Synchronization ─────────────
        const finalStudentName = (s.name || (initialUser && (initialUser.full_name || initialUser.username)) || 'طالب الأكاديمية').trim();
        const nameTokens = finalStudentName.split(/\s+/);
        const stInitials = nameTokens.length >= 2 ? (nameTokens[0][0] + ' ' + nameTokens[1][0]) : (nameTokens[0] ? nameTokens[0][0] : 'ط');
        
        const avatarInitialsEl = document.getElementById('profileAvatarInitials');
        if (avatarInitialsEl) avatarInitialsEl.innerText = stInitials;
        const topUserInitialsEl = document.getElementById('topUserInitials');
        if (topUserInitialsEl) topUserInitialsEl.innerText = stInitials;
        const topUserNameEl = document.getElementById('topUserName');
        if (topUserNameEl) topUserNameEl.innerText = finalStudentName;

        // Details Panel Fields
        const dName = document.getElementById('detailsStudentName');
        if (dName) dName.innerText = finalStudentName;
        const dCode = document.getElementById('detailsStudentCode');
        if (dCode) dCode.innerText = s.student_code || ('ST' + String(safeId).padStart(4, '0'));
        const dParent = document.getElementById('detailsParentName');
        if (dParent) dParent.innerText = document.getElementById('parentName') ? document.getElementById('parentName').textContent : 'ولي أمر الطالب';
        const dPhone = document.getElementById('detailsParentPhone');
        const pPhoneElem = document.getElementById('parentPhone');
        if (dPhone) dPhone.innerText = (pPhoneElem && pPhoneElem.textContent) ? pPhoneElem.textContent : 'غير مسجل';
        const dTrack = document.getElementById('detailsTrackName');
        if (dTrack) {
            dTrack.innerText = (quranCourses.length > 0 && academicCourses.length > 0)
                ? 'مسار مشترك (قرآن كريم وبرامج تعليمية)'
                : (quranCourses.length > 0 ? 'مسار تحفيظ القرآن الكريم والعلوم الشرعية' : 'مسار البرامج التعليمية والكورسات');
        }

        // Subtitle under Student Name in Profile Card
        const subTitleEl = document.getElementById('studentTrackSubtitle');
        if (subTitleEl) {
            subTitleEl.innerText = (quranCourses.length > 0 && academicCourses.length > 0)
                ? 'متدرب في المسار المشترك: القرآن الكريم والبرامج التعليمية'
                : (quranCourses.length > 0 ? 'متدرب في مسار القرآن الكريم والحديث الشريف' : 'متدرب في مسار البرامج التعليمية والكورسات');
        }

        // KPI Stats
        const statEnrolledEl = document.getElementById('statEnrolledCourses');
        if (statEnrolledEl) statEnrolledEl.innerText = enrolledCoursesList.length || 1;
        const activeCourse = (enrolledCoursesList && enrolledCoursesList.find(c => c.course_name === selectedCourseName)) || (enrolledCoursesList && enrolledCoursesList[0]) || {};
        const curRemCredits = (activeCourse.remaining_credits !== undefined) ? activeCourse.remaining_credits : (s.remaining_credits !== undefined ? s.remaining_credits : 0);
        const statRemEl = document.getElementById('statRemainingCredits');
        if (statRemEl) statRemEl.innerText = curRemCredits;
        const goalRemEl = document.getElementById('goalRemainingCreditsDisplay');
        if (goalRemEl) goalRemEl.innerText = curRemCredits;
        const goalBar = document.getElementById('goalProgressBar');
        if (goalBar) {
            const totPkg = Math.max(4, curRemCredits);
            const pct = Math.min(100, Math.round((curRemCredits / totPkg) * 100));
            goalBar.style.width = pct + '%';
        }
    
// ── Render Dynamic Upcoming Schedule, Certificates & Details ──
        renderUpcomingScheduleList();
        renderCertificatesPanel();
        renderDetailsPanel();

        // Proactive Low Balance Notification - managed cleanly inside top notifications center
        const topBanner = document.getElementById('topNotificationBanner');
        if (topBanner) topBanner.classList.add('hidden');

        if (data.unread_notifications > 0) {
            badge.innerText = data.unread_notifications;
            badge.classList.remove('hidden');
        } else {
            badge.classList.add('hidden');
        }
    } catch (err) {
        console.error("Error loading student profile:", err);
    }
}

// ═════════════════════════════════════════════════════════════════════
// DYNAMIC UPCOMING SCHEDULE & CERTIFICATES & DETAILS LINKAGE (UX / الربط)
// ═════════════════════════════════════════════════════════════════════

function getUpcomingCourseDate(subscriptionDays, lectureTime) {
    const today = new Date(getMonirLocalDateStr() + 'T00:00:00');
    const time = String(lectureTime || '').replace(/[٠-٩]/g, digit => digit.charCodeAt(0) - 1632);
    const match = time.match(/(\d{1,2}):(\d{2})\s*([صم])?/);
    const [, hours, minutes, period] = match || [];
    if (Number(hours) < 24 && Number(minutes) < 60) {
        const hour = period ? Number(hours) % 12 + (period === 'م' ? 12 : 0) : Number(hours);
        const cairoTime = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        }).format(new Date());
        const [currentHour, currentMinute] = cairoTime.split(':').map(Number);
        if (currentHour * 60 + currentMinute > hour * 60 + Number(minutes)) {
            today.setDate(today.getDate() + 1);
        }
    }
    return calculateGroupUpcomingDates(subscriptionDays, 1, today, null)[0]?.dateFormatted || '';
}

function renderUpcomingScheduleList() {
    const container = document.getElementById('upcomingScheduleList');
    if (!container) return;

    const curStudent = (window.currentStudentData && window.currentStudentData.student) ? window.currentStudentData.student : {};
    const courses = (enrolledCoursesList && enrolledCoursesList.length > 0)
        ? enrolledCoursesList
        : (curStudent.course_name ? [{
            course_name: curStudent.course_name,
            group_id: curStudent.group_id,
            teacher_name: curStudent.teacher_name,
            lecture_time: curStudent.lecture_time,
            subscription_days: curStudent.subscription_days,
            remaining_credits: curStudent.remaining_credits,
            session_duration: curStudent.session_duration
        }] : []);

    if (courses.length === 0) {
        container.innerHTML = `
            <div class="text-center py-4 bg-slate-50 rounded-xl border border-slate-200 text-slate-400">
                <p class="font-bold">لا توجد محاضرات مجدولة حالياً</p>
                <button type="button" onclick="openPaymobModal()" class="mt-2 text-xs font-black text-indigo-700 underline">
                    اشترك الآن في الباقات المتاحة ←
                </button>
            </div>
        `;
        return;
    }

    let html = '';

    // Render next sessions for enrolled courses
    courses.forEach((c, idx) => {
        const cName = c.course_name || c.name || 'مسار القرآن الكريم والتدبر';
        const teacher = c.teacher_name || 'معلم معتمد';
        const timeVal = c.lecture_time || 'محدد مع المعلم';
        const dur = c.session_duration ? String(c.session_duration).replace(/\s*دقيقة\s*$/, '') + ' دقيقة' : '30 دقيقة';
        const rc = (c.remaining_credits !== undefined) ? c.remaining_credits : (curStudent.remaining_credits !== undefined ? curStudent.remaining_credits : 0);
        const gid = c.group_id || curStudent.group_id || 'G000';

        const isStrictTajweedTrack = (gid === 'CMP-T01' || gid === 'CMP-TAJWEED' || cName === 'مسار أحكام التجويد ومخارج الحروف' || cName === 'أحكام التجويد ومخارج الحروف');
        let meetUrl = isStrictTajweedTrack
            ? 'https://zoom.us/j/98264506630'
            : ((typeof window !== 'undefined' && window.getGroupMeetUrl)
                ? window.getGroupMeetUrl(gid, c.teacher_id || teacher, cName)
                : (c.google_meet_url || 'https://meet.google.com'));

        const nextDateStr = getUpcomingCourseDate(c.subscription_days, c.lecture_time) || 'اليوم غير محدد';

        const borderColor = idx === 0 ? '#57BA9E' : '#41519C';
        const tagBg = idx === 0 ? '#e8f8f4' : '#eaf0f8';
        const tagColor = idx === 0 ? '#236E58' : '#2D396E';
        const tagLabel = idx === 0 ? 'المحاضرة القادمة' : 'جلسة متابعة';

        html += `
            <div class="schedule-item" style="border-color:${borderColor}">
                <div class="flex items-center justify-between gap-1 mb-1">
                    <span class="schedule-tag" style="background:${tagBg};color:${tagColor}">${tagLabel} • ${nextDateStr}</span>
                    <span class="font-mono text-[10px] text-slate-400 font-bold">${gid}</span>
                </div>
                <strong class="font-black text-slate-900 block">${cName}</strong>
                <p class="text-slate-500 text-[11px] mt-0.5">المعلم: أ. ${teacher} • مدة الحصة: ${dur}</p>
                <div class="flex items-center justify-between text-[11px] mt-2 pt-1 border-t border-slate-100 flex-wrap gap-2">
                    <span class="font-bold text-slate-700">${timeVal}</span>
                    ${(() => {
                        const hasPass = (typeof hasActiveSessionPassToday === 'function') ? hasActiveSessionPassToday(cName) : false;
                        if (isStudentAccountPaused(curStudent)) {
                            return '<span class="text-red-800 font-bold">الحساب موقوف</span>';
                        } else if (rc <= 0 && !hasPass) {
                            return `<button type="button" data-renewal-course="${encodeURIComponent(cName)}" onclick="openPaymobModal(decodeURIComponent(this.dataset.renewalCourse))" class="text-amber-800 bg-amber-100 hover:bg-amber-200 px-2 py-0.5 rounded-md font-black text-[10px] transition cursor-pointer">رصيد 0 • تجديد</button>`;
                        } else if (rc <= 0 && hasPass) {
                            return `<button type="button" onclick="selectCourseTab('${cName}'); joinMeet(null, '${meetUrl}', '${cName}')" class="text-emerald-950 bg-emerald-100 hover:bg-emerald-200 border border-emerald-500 px-2 py-0.5 rounded-md font-black text-[10px] transition cursor-pointer flex items-center gap-1 shadow-xs">
                                <span class="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                                <span>إعادة الدخول (مجاني حتى 12:00) ←</span>
                               </button>`;
                        } else {
                            return `<button type="button" onclick="selectCourseTab('${cName}'); joinMeet(null, '${meetUrl}', '${cName}')" class="text-emerald-700 hover:text-emerald-800 font-black flex items-center gap-1 cursor-pointer">
                                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                <span>دخول القاعة الذكية ←</span>
                               </button>`;
                        }
                    })()}
                </div>
            </div>
        `;
    });

    // Add Friday General Broadcast
    html += `
        <div class="schedule-item" style="border-color:#b68d49">
            <div class="flex items-center justify-between gap-1 mb-1">
                <span class="schedule-tag" style="background:#fff4e4;color:#b68d49">الجمعة الأسبوعي</span>
                <span class="bg-red-100 text-red-700 text-[9px] font-black px-1.5 py-0.5 rounded-full">بث عام</span>
            </div>
            <strong class="font-black text-slate-900 block">مجلس التجويد والتدبر الأسبوعي</strong>
            <p class="text-slate-500 text-[11px] mt-0.5">محاضرة تفاعلية أسبوعية مفتوحة لجميع الطلاب والأهالي</p>
            <div class="flex items-center justify-between text-[11px] mt-2 pt-1 border-t border-slate-100 flex-wrap gap-2">
                <span class="font-bold text-slate-700">1:50 م للأطفال / 2:20 م للطلاب</span>
                <a href="https://zoom.us/j/98264506630" target="_blank" rel="noopener noreferrer" class="text-indigo-700 hover:text-indigo-900 font-black hover:underline">
                    دخول Zoom ←
                </a>
            </div>
        </div>
    `;

    container.innerHTML = html;
}

function renderCertificatesPanel() {
    const curStudent = (window.currentStudentData && window.currentStudentData.student) ? window.currentStudentData.student : {};
    const curCourse = (enrolledCoursesList && enrolledCoursesList.find(c => c.course_name === selectedCourseName)) || (enrolledCoursesList && enrolledCoursesList[0]) || {};
    
    const hifzTitleEl = document.getElementById('certHifzTitle');
    const hifzSubtitleEl = document.getElementById('certHifzSubtitle');
    const courseStatusEl = document.getElementById('certCourseStatus');
    const quizzesSummaryEl = document.getElementById('certQuizzesSummary');
    const quizzesScoreEl = document.getElementById('certQuizzesScore');

    const courseTitle = curCourse.course_name || curStudent.course_name || 'مسار القرآن الكريم والتجويد';
    const presentCount = (curCourse.present_count !== undefined) ? curCourse.present_count : (curStudent.present_count || 0);
    const absentCount = (curCourse.absent_count !== undefined) ? curCourse.absent_count : (curStudent.absent_count || 0);
    const rate = formatAttendanceRate(presentCount, absentCount);

    if (hifzTitleEl) hifzTitleEl.innerText = courseTitle;
    if (hifzSubtitleEl) {
        hifzSubtitleEl.innerText = `حضور مؤكد: ${presentCount} حصص • نسبة الالتزام: ${rate} • المعلم: أ. ${curCourse.teacher_name || curStudent.teacher_name || 'معتمد'}`;
    }
    if (courseStatusEl) {
        courseStatusEl.innerText = 'مقفولة حالياً';
        courseStatusEl.className = 'inline-block text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md';
    }

    // Quizzes Performance
    if (cachedStudentSubmissions && cachedStudentSubmissions.length > 0) {
        const total = cachedStudentSubmissions.reduce((acc, sub) => acc + (Number(sub.score) || 0), 0);
        const avg = Math.round(total / cachedStudentSubmissions.length);
        let rank = 'ممتاز مع مرتبة الشرف';
        if (avg < 60) rank = 'يحتاج لمتابعة';
        else if (avg < 75) rank = 'جيد';
        else if (avg < 85) rank = 'جيد جداً';

        if (quizzesSummaryEl) quizzesSummaryEl.innerText = `التقدير التراكمي: ${rank} (المعدل ${avg}%)`;
        if (quizzesScoreEl) quizzesScoreEl.innerText = `المحصل: ${avg}% (${cachedStudentSubmissions.length} اختبارات)`;
    } else {
        if (quizzesSummaryEl) quizzesSummaryEl.innerText = 'التقدير العام: ممتاز ومواظب على الحلقات';
        if (quizzesScoreEl) quizzesScoreEl.innerText = 'المجموع: 100% (تقييم الحفظ والالتزام)';
    }
}

function renderDetailsPanel() {
    const curStudent = (window.currentStudentData && window.currentStudentData.student) ? window.currentStudentData.student : {};
    const curCourse = (enrolledCoursesList && enrolledCoursesList.find(c => c.course_name === selectedCourseName)) || (enrolledCoursesList && enrolledCoursesList[0]) || {};

    const dName = document.getElementById('detailsStudentName');
    if (dName) dName.innerText = (curStudent.name || (window.__PRELOADED_USER__ && (window.__PRELOADED_USER__.full_name || window.__PRELOADED_USER__.username)) || 'طالب الأكاديمية').trim();
    
    const dCode = document.getElementById('detailsStudentCode');
    if (dCode) dCode.innerText = curStudent.student_code || ('ST' + String(curStudent.id || currentStudentId).padStart(4, '0'));
    
    const dParent = document.getElementById('detailsParentName');
    if (dParent) dParent.innerText = curStudent.parent_name || (document.getElementById('parentName') ? document.getElementById('parentName').textContent : 'ولي أمر الطالب');
    
    const dPhone = document.getElementById('detailsParentPhone');
    if (dPhone) dPhone.innerText = curStudent.parent_phone || (document.getElementById('parentPhone') ? document.getElementById('parentPhone').textContent : 'غير مسجل');
    

    const dTeacher = document.getElementById('detailsTeacherName');
    if (dTeacher) dTeacher.innerText = 'أ. ' + (curCourse.teacher_name || curStudent.teacher_name || 'مصطفى عيد');

    const dGroup = document.getElementById('detailsGroupInfo');
    if (dGroup) {
        const gid = curCourse.group_id || curStudent.group_id || 'G182';
        const time = curCourse.lecture_time || curStudent.lecture_time || '5:30 م';
        const days = curCourse.subscription_days || curStudent.subscription_days || 'أسبوعياً';
        dGroup.innerText = `${gid} • ${days} (${time})`;
    }

    const dCredits = document.getElementById('detailsRemainingCredits');
    if (dCredits) {
        const rc = (curCourse.remaining_credits !== undefined) ? curCourse.remaining_credits : (curStudent.remaining_credits || 0);
        dCredits.innerText = rc + ' حصص متبقية';
    }

    const dSurah = document.getElementById('detailsCurrentSurah');
    if (dSurah) {
        let sName = 'سورة الفاتحة';
        const raw = curCourse.current_surah || curStudent.current_surah;
        if (raw) {
            const trimmed = String(raw).trim();
            if (trimmed.startsWith('{')) {
                try {
                    const p = JSON.parse(trimmed);
                    sName = p.hifz || p.surah || '—';
                } catch(e) { sName = trimmed; }
            } else {
                sName = trimmed;
            }
        }
        dSurah.innerText = sName;
    }
}

function populateCertificateModalData() {
    const curStudent = (window.currentStudentData && window.currentStudentData.student) ? window.currentStudentData.student : {};
    const curCourse = (enrolledCoursesList && enrolledCoursesList.find(c => c.course_name === selectedCourseName)) || (enrolledCoursesList && enrolledCoursesList[0]) || {};

    const studentName = (curStudent.name || (window.__PRELOADED_USER__ && (window.__PRELOADED_USER__.full_name || window.__PRELOADED_USER__.username)) || 'طالب الأكاديمية').trim();
    const courseName = curCourse.course_name || curStudent.course_name || 'مسار تحفيظ القرآن الكريم والتدبر';
    const teacherName = curCourse.teacher_name || curStudent.teacher_name || 'مصطفى عيد';
    const studentCode = curStudent.student_code || ('ST' + String(curStudent.id || currentStudentId).padStart(4, '0'));

    const presentCount = (curCourse.present_count !== undefined) ? curCourse.present_count : (curStudent.present_count || 0);
    const absentCount = (curCourse.absent_count !== undefined) ? curCourse.absent_count : (curStudent.absent_count || 0);
    const rate = formatAttendanceRate(presentCount, absentCount);

    let grade = 'امتياز مع مرتبة الشرف';
    if (cachedStudentSubmissions && cachedStudentSubmissions.length > 0) {
        const total = cachedStudentSubmissions.reduce((acc, sub) => acc + (Number(sub.score) || 0), 0);
        const avg = Math.round(total / cachedStudentSubmissions.length);
        if (avg < 60) grade = 'مقبول';
        else if (avg < 75) grade = 'جيد مرتفع';
        else if (avg < 85) grade = 'جيد جداً';
        else grade = 'امتياز مع مرتبة الشرف';
    }

    const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const now = new Date();
    const dateFormatted = months[now.getMonth()] + ' ' + now.getFullYear();

    const nameEl = document.getElementById('certModalStudentName');
    if (nameEl) nameEl.innerText = studentName;
    const courseEl = document.getElementById('certModalCourseName');
    if (courseEl) courseEl.innerText = courseName;
    const teacherEl = document.getElementById('certModalTeacherName');
    if (teacherEl) teacherEl.innerText = 'أ. ' + teacherName;
    const attEl = document.getElementById('certModalAttendance');
    if (attEl) attEl.innerText = rate;
    const gradeEl = document.getElementById('certModalGrade');
    if (gradeEl) gradeEl.innerText = grade;
    const dateEl = document.getElementById('certModalDate');
    if (dateEl) dateEl.innerText = dateFormatted;
    const codeEl = document.getElementById('certModalCode');
    if (codeEl) codeEl.innerText = studentCode + '-CERT-' + now.getFullYear();
}

window.renderUpcomingScheduleList = renderUpcomingScheduleList;
window.renderCertificatesPanel = renderCertificatesPanel;
window.renderDetailsPanel = renderDetailsPanel;
window.populateCertificateModalData = populateCertificateModalData;

function extractQuranPlan(rawSurah, rawAya, studentId, studentCode) {
    let plan = {
        hifz: '',
        madi_qareeb: '',
        madi_baeed: '',
        notes: '',
        updated_at: ''
    };

    if (rawSurah && typeof rawSurah === 'string') {
        const trimmed = rawSurah.trim();
        if (trimmed.startsWith('{')) {
            try {
                const parsed = JSON.parse(trimmed);
                plan.hifz = parsed.hifz || parsed.surah || '';
                plan.madi_qareeb = parsed.madi_qareeb || parsed.madiQareeb || '';
                plan.madi_baeed = parsed.madi_baeed || parsed.madiBaeed || '';
                plan.notes = parsed.notes || '';
                plan.updated_at = parsed.updated_at || '';
            } catch(e) {
                plan.hifz = trimmed;
            }
        } else {
            plan.hifz = trimmed;
            if (rawAya && rawAya > 1 && !plan.hifz.includes('آية') && !plan.hifz.includes('اية')) {
                plan.hifz += ` (الآية ${rawAya})`;
            }
        }
    }

    // Check localStorage cache if any fields are empty
    const cacheKeys = enrolledCoursesList.length > 1 ? [] : [
        studentId ? ('monir_quran_plan_' + studentId) : null,
        studentCode ? ('monir_quran_plan_' + studentCode) : null,
        studentId ? ('monir_surah_progress_' + studentId) : null,
        studentCode ? ('monir_surah_progress_' + studentCode) : null
    ].filter(Boolean);

    for (const k of cacheKeys) {
        try {
            const raw = localStorage.getItem(k);
            if (raw) {
                const p = JSON.parse(raw);
                if (!plan.hifz && (p.hifz || p.surah)) plan.hifz = p.hifz || p.surah;
                if (!plan.madi_qareeb && (p.madi_qareeb || p.madiQareeb)) plan.madi_qareeb = p.madi_qareeb || p.madiQareeb;
                if (!plan.madi_baeed && (p.madi_baeed || p.madiBaeed)) plan.madi_baeed = p.madi_baeed || p.madiBaeed;
                if (!plan.notes && p.notes) plan.notes = p.notes;
                if (!plan.updated_at && p.updated_at) plan.updated_at = p.updated_at;
            }
        } catch(e) {}
    }

    return plan;
}

function checkAndRenderQuranWidget(courses) {
    const curStudent = (window.currentStudentData && window.currentStudentData.student) ? window.currentStudentData.student : {};
    const sId = curStudent.id || currentStudentId;
    const sCode = curStudent.student_code;

    let rawSurah = '';
    let rawAya = 1;

    if (Array.isArray(courses) && courses.length > 0) {
        const c = courses.find(x => x.course_name === selectedCourseName) || courses[0];
        if (c && c.current_surah) {
            rawSurah = c.current_surah;
            rawAya = c.current_aya;
        }
    }
    if (!rawSurah && enrolledCoursesList.length <= 1 && curStudent.current_surah) {
        rawSurah = curStudent.current_surah;
        rawAya = curStudent.current_aya;
    }

    const plan = extractQuranPlan(rawSurah, rawAya, sId, sCode);

    const hifzEl = document.getElementById('planHifzDisplay');
    const qareebEl = document.getElementById('planMadiQareebDisplay');
    const baeedEl = document.getElementById('planMadiBaeedDisplay');
    const notesEl = document.getElementById('planNotesDisplay');
    const notesContainer = document.getElementById('planNotesContainer');
    const badgeEl = document.getElementById('quranPlanUpdatedBadge');

    if (hifzEl) {
        hifzEl.innerText = plan.hifz || 'يُحدد بالحلقة القادمة مع المعلم';
        hifzEl.title = plan.hifz || '';
    }
    if (qareebEl) {
        qareebEl.innerText = plan.madi_qareeb || 'لا يوجد ماضي قريب مسجل';
        qareebEl.title = plan.madi_qareeb || '';
    }
    if (baeedEl) {
        baeedEl.innerText = plan.madi_baeed || 'لا يوجد ماضي بعيد مسجل';
        baeedEl.title = plan.madi_baeed || '';
    }
    if (notesEl && notesContainer) {
        if (plan.notes) {
            notesEl.innerText = plan.notes;
            notesContainer.classList.remove('hidden');
        } else {
            notesContainer.classList.add('hidden');
        }
    }
    if (badgeEl) {
        if (plan.updated_at) {
            try {
                const d = new Date(plan.updated_at);
                badgeEl.innerText = 'آخر اعتماد: ' + d.toLocaleDateString('ar-EG');
            } catch(e) {
                badgeEl.innerText = 'معتمد من المعلم';
            }
        } else {
            badgeEl.innerText = 'معتمد من المعلم';
        }
    }

    // Pass latest plan to notifications
    loadNotifications(sId, sCode, plan);
}

let currentPortalTrack = 'quran'; // 'quran' | 'courses' | 'competition'

function classifyCourseTrack(c) {
    if (!c) return 'quran';
    const cName = (c.course_name || c.name || c.title || '').trim().toLowerCase();
    const tName = (c.track_name || '').trim().toLowerCase();

    if (tName.includes('كورس') || tName.includes('لغات') || tName.includes('علوم') || tName.includes('برمج') || tName.includes('تأسيس') || tName.includes('مهارات') || tName.includes('أكاديم')) {
        return 'courses';
    }
    if (tName.includes('قرآن') || tName.includes('قران') || tName.includes('تجويد') || tName.includes('تفسير') || tName.includes('حديث')) {
        return 'quran';
    }

    const courseKeywords = [
        'كورس', 'course', 'برمج', 'scratch', 'python', 'ai', 'ذكاء اصطناعي', 'روبوت', 'robot',
        'إنجليز', 'انجليز', 'english', 'phonics', 'speakup', 'لغة', 'لغات',
        'تأسيس', 'نور البيان', 'قراءة وكتابة', 'عربي', 'إملاء', 'املاء', 'خط',
        'حاسب', 'كمبيوتر', 'فوتوشوب', 'تصميم', 'جرافيك',
        'سلوك', 'تعديل سلوك', 'تنمية مهارات', 'صعوبات تعلم',
        'عقيدة', 'فقه', 'أخلاق', 'سيرة', 'رياضيات', 'math', 'علوم', 'science'
    ];

    for (const kw of courseKeywords) {
        if (cName.includes(kw)) {
            return 'courses';
        }
    }

    return 'quran';
}
window.classifyCourseTrack = classifyCourseTrack;

function getCourseCategoryMeta(c) {
    const cName = (c.course_name || c.name || c.title || '').trim().toLowerCase();
    const trackType = classifyCourseTrack(c);

    if (cName.includes('حديث')) {
        return {
            type: 'hadith',
            badgeText: 'مسار الحديث الشريف',
            badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300',
            icon: ''
        };
    }
    if (cName.includes('تجويد')) {
        return {
            type: 'tajweed',
            badgeText: 'مسار أحكام التجويد',
            badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
            icon: ''
        };
    }
    if (cName.includes('تفسير')) {
        return {
            type: 'tafsir',
            badgeText: 'مسار التفسير والتدبر',
            badgeClass: 'bg-purple-100 text-purple-800 border-purple-300',
            icon: ''
        };
    }

    if (trackType === 'quran') {
        return {
            type: 'quran',
            badgeText: 'مسار القرآن الكريم والتدبر',
            badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
            icon: ''
        };
    }

    if (cName.includes('برمج') || cName.includes('scratch') || cName.includes('python') || cName.includes('ai') || cName.includes('ذكاء')) {
        return {
            type: 'programming',
            badgeText: 'برمجة وذكاء اصطناعي',
            badgeClass: 'bg-purple-100 text-purple-800 border-purple-300',
            icon: ''
        };
    }

    if (cName.includes('إنجليز') || cName.includes('انجليز') || cName.includes('english') || cName.includes('phonics') || cName.includes('لغة')) {
        return {
            type: 'languages',
            badgeText: 'محادثة ولغة إنجليزية',
            badgeClass: 'bg-blue-100 text-blue-800 border-blue-300',
            icon: ''
        };
    }

    if (cName.includes('تأسيس') || cName.includes('نور البيان') || cName.includes('عربي') || cName.includes('قراءة')) {
        return {
            type: 'foundation',
            badgeText: 'تأسيس ونور البيان',
            badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
            icon: ''
        };
    }

    if (cName.includes('عقيدة') || cName.includes('فقه') || cName.includes('سلوك') || cName.includes('أخلاق')) {
        return {
            type: 'values',
            badgeText: 'علوم شرعية وتعديل سلوك',
            badgeClass: 'bg-teal-100 text-teal-800 border-teal-300',
            icon: ''
        };
    }

    return {
        type: 'courses',
        badgeText: 'كورس تدريبي معتمد',
        badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300',
        icon: ''
    };
}
window.getCourseCategoryMeta = getCourseCategoryMeta;

// ═════════════════════════════════════════════════════════════════════
// Central General Live Broadcast & Competition Tracks Config
// ═════════════════════════════════════════════════════════════════════
const ZOOM_CONFIG = {
    kids: {
        url: "https://zoom.us/j/98264506630",
        label: "فئة الأطفال (أقل من 10 سنوات)",
        timeLabel: "الجمعة 1:50 م - 2:25 م",
        startMins: 830, // 13:50
        endMins: 865    // 14:25
    },
    adults: {
        url: "https://zoom.us/j/98264506630",
        label: "فئة الطلاب (10 سنوات فما فوق)",
        timeLabel: "الجمعة 2:20 م - 2:50 م",
        startMins: 860, // 14:20
        endMins: 890    // 14:50
    }
};
window.ZOOM_CONFIG = ZOOM_CONFIG;

const SUNDAY_TAFSIR_CONFIG = {
    url: "https://zoom.us/j/98264506630",
    label: "محاضرة التفسير والتدبر (مجانية)",
    timeLabel: "الأحد 8:00 م - 9:00 م (تفتح 7:50 م)",
    minAge: 10,
    openMins: 1190,  // 19:50 (7:50 PM)
    startMins: 1200, // 20:00 (8:00 PM)
    endMins: 1260    // 21:00 (9:00 PM)
};
window.SUNDAY_TAFSIR_CONFIG = SUNDAY_TAFSIR_CONFIG;

const TUESDAY_GIRLS_TAFSIR_CONFIG = {
    url: "https://zoom.us/j/98264506630",
    label: "جلسة التفسير والتدبر — الحلقة 2: ماذا يدخل أذني… وإلى أين يأخذ قلبي؟",
    episodeTitle: "الحلقة الثانية: ماذا يدخل أذني… وإلى أين يأخذ قلبي؟",
    timeLabel: "الثلاثاء 8:30 م - 9:30 م (تفتح 8:20 م)",
    maxAge: 9, // strictly < 10
    openMins: 1220, // 20:20 (8:20 PM)
    startMins: 1230, // 20:30 (8:30 PM)
    endMins: 1295   // 21:35 (9:35 PM)
};
window.TUESDAY_GIRLS_TAFSIR_CONFIG = TUESDAY_GIRLS_TAFSIR_CONFIG;

const WEDNESDAY_TAFSIR_CONFIG = {
    girls_10_and_up: {
        url: "https://zoom.us/j/98264506630",
        label: "فئة البنات (10 سنوات فيما فوق)",
        episodeTitle: "الحلقة الثانية: «ماذا يدخل أذني… وإلى أين يأخذ قلبي؟»",
        timeLabel: "كل أربعاء الساعة 5:00 م (الرابط مفتوح ومتاح)",
        minAge: 10,
        gender: "f",
        openMins: 0,
        startMins: 1020, // 17:00 (5:00 PM)
        endMins: 1440
    },
    boys_under_10: {
        url: "https://zoom.us/j/98264506630",
        label: "فئة الأولاد (أقل من 10 سنوات)",
        episodeTitle: "الحلقة الثانية: «ماذا يدخل أذني… وإلى أين يأخذ قلبي؟»",
        timeLabel: "كل أربعاء الساعة 6:30 م (الرابط مفتوح ومتاح)",
        maxAge: 9,
        gender: "m",
        openMins: 0,
        startMins: 1110, // 18:30 (6:30 PM)
        endMins: 1440
    }
};
window.WEDNESDAY_TAFSIR_CONFIG = WEDNESDAY_TAFSIR_CONFIG;

const MONDAY_HADITH_CONFIG = {
    girls_under_10: {
        url: "https://zoom.us/j/98264506630",
        label: "بنات أقل من 10 سنوات",
        timeLabel: "الإثنين 6:30 م - 7:25 م (تفتح 6:20 م)",
        openMins: 1100,  // 18:20 (6:20 PM)
        startMins: 1110, // 18:30 (6:30 PM)
        endMins: 1165,   // 19:25 (7:25 PM)
        platform: "Zoom"
    },
    girls_10_and_up: {
        url: "https://zoom.us/j/99924246069",
        label: "بنات 10 سنوات وأكبر",
        timeLabel: "الإثنين 7:30 م - 8:30 م (تفتح 7:20 م)",
        openMins: 1160,  // 19:20 (7:20 PM)
        startMins: 1170, // 19:30 (7:30 PM)
        endMins: 1230,   // 20:30 (8:30 PM)
        platform: "Zoom"
    },
    boys_under_10: {
        url: "https://meet.google.com/che-nnub-mxf",
        label: "أولاد أقل من 10 سنوات",
        timeLabel: "الإثنين 8:00 م (أولاد أقل من 10 سنوات)",
        openMins: 1160,  // 19:20 (7:20 PM)
        startMins: 1200, // 20:00 (8:00 PM)
        endMins: 1260,   // 21:00 (9:00 PM)
        platform: "Google Meet"
    },
    boys_10_and_up: {
        url: "https://zoom.us/j/98264506630",
        label: "أولاد 10 سنوات وأكبر",
        timeLabel: "الإثنين 7:30 م - 8:30 م (تفتح 7:20 م)",
        openMins: 1160,  // 19:20 (7:20 PM)
        startMins: 1170, // 19:30 (7:30 PM)
        endMins: 1230,   // 20:30 (8:30 PM)
        platform: "Zoom"
    }
};
window.MONDAY_HADITH_CONFIG = MONDAY_HADITH_CONFIG;

const COMPETITION_COURSES = [
    {
        course_name: 'مسار الحديث الشريف',
        track_name: 'competition',
        teacher_name: 'معلم معتمد',
        group_id: 'CMP-H01',
        remaining_credits: 4,
        total_lectures_unlocked: 4,
        present_count: 2,
        subscription_days: 'الإثنين',
        lecture_time: '6:30 م - 8:30 م',
        session_duration: 'جلسة أسبوعية تفاعلية',
        account_status: 'متاح مجاناً',
        google_meet_url: 'https://zoom.us/j/98264506630'
    },
    {
        course_name: 'مسار أحكام التجويد ومخارج الحروف',
        track_name: 'competition',
        teacher_name: 'معلم معتمد',
        group_id: 'CMP-T01',
        remaining_credits: 4,
        total_lectures_unlocked: 4,
        present_count: 2,
        subscription_days: 'الجمعة',
        lecture_time: '1:50 م - 2:50 م',
        session_duration: 'جلسة أسبوعية تفاعلية',
        account_status: 'متاح مجاناً',
        google_meet_url: 'https://zoom.us/j/98264506630'
    },
    {
        course_name: 'مسار التفسير والتدبر',
        track_name: 'competition',
        teacher_name: 'معلم معتمد',
        group_id: 'CMP-F01',
        remaining_credits: 4,
        total_lectures_unlocked: 4,
        present_count: 2,
        subscription_days: 'الأحد والأربعاء',
        lecture_time: '5:00 م - 8:00 م',
        session_duration: 'جلسة أسبوعية تفاعلية',
        account_status: 'متاح مجاناً',
        google_meet_url: 'https://zoom.us/j/98264506630'
    }
];
window.COMPETITION_COURSES = COMPETITION_COURSES;

function getFilteredCoursesList() {
    if (currentPortalTrack === 'competition') {
        const student = (window.currentStudentData && window.currentStudentData.student) || {};
        const age = (window.currentStudentAge !== undefined) ? window.currentStudentAge : (parseInt(student.age) || 9);
        const sName = student.name || '';
        const sCode = student.student_code || student.id || currentStudentId;
        const sExplicit = student.gender || student.parent_name;
        const gender = typeof guessStudentGender === 'function' ? guessStudentGender(sName, sExplicit, sCode) : 'f';

        return COMPETITION_COURSES.map(c => {
            // 1. مسار التفسير والتدبر
            if (c.course_name.includes('التفسير والتدبر')) {
                let tafsirMeetUrl = 'https://zoom.us/j/98264506630';
                if (gender === 'f') {
                    if (age < 10) {
                        tafsirMeetUrl = TUESDAY_GIRLS_TAFSIR_CONFIG.url;
                        return {
                            ...c,
                            subscription_days: 'الثلاثاء',
                            lecture_time: 'الثلاثاء 8:30 م (بنات من 6 إلى 10 سنوات)',
                            session_duration: 'جلسة أسبوعية تفاعلية',
                            google_meet_url: tafsirMeetUrl
                        };
                    } else {
                        tafsirMeetUrl = WEDNESDAY_TAFSIR_CONFIG.girls_10_and_up.url;
                        return {
                            ...c,
                            subscription_days: 'الأربعاء',
                            lecture_time: 'الأربعاء 5:00 م (بنات 11 سنة فيما فوق)',
                            session_duration: 'جلسة أسبوعية تفاعلية',
                            google_meet_url: tafsirMeetUrl
                        };
                    }
                } else {
                    if (age < 10) {
                        tafsirMeetUrl = WEDNESDAY_TAFSIR_CONFIG.boys_under_10.url;
                        return {
                            ...c,
                            subscription_days: 'الأربعاء',
                            lecture_time: 'الأربعاء 6:30 م (أولاد من 6 إلى 10 سنوات)',
                            session_duration: 'جلسة أسبوعية تفاعلية',
                            google_meet_url: tafsirMeetUrl
                        };
                    } else {
                        tafsirMeetUrl = SUNDAY_TAFSIR_CONFIG.url;
                        return {
                            ...c,
                            subscription_days: 'الأحد',
                            lecture_time: 'الأحد 8:00 م (أولاد 11 سنة فيما فوق)',
                            session_duration: 'جلسة أسبوعية تفاعلية',
                            google_meet_url: tafsirMeetUrl
                        };
                    }
                }
            }
            // 2. مسار أحكام التجويد ومخارج الحروف
            if (c.course_name.includes('التجويد') || c.course_name.includes('تجويد')) {
                const tajweedMeetUrl = 'https://zoom.us/j/98264506630';
                return {
                    ...c,
                    subscription_days: 'الجمعة',
                    lecture_time: (age < 10) ? 'الجمعة 2:00 م (من 6 إلى 10 سنوات)' : 'الجمعة 2:30 م (11 سنة فيما فوق)',
                    session_duration: 'جلسة أسبوعية تفاعلية',
                    google_meet_url: tajweedMeetUrl
                };
            }
            // 3. مسار الحديث الشريف
            if (c.course_name.includes('الحديث')) {
                let hadithMeetUrl = 'https://zoom.us/j/98264506630';
                if (gender === 'm') {
                    hadithMeetUrl = (age < 10) ? MONDAY_HADITH_CONFIG.boys_under_10.url : MONDAY_HADITH_CONFIG.boys_10_and_up.url;
                    return {
                        ...c,
                        subscription_days: 'الإثنين',
                        lecture_time: (age < 10) ? 'الإثنين 8:00 م (أولاد أقل من 10 سنوات)' : 'الإثنين 8:00 م (أولاد 10 سنوات وأكبر)',
                        session_duration: 'جلسة أسبوعية تفاعلية',
                        google_meet_url: hadithMeetUrl
                    };
                } else {
                    if (age < 10) {
                        hadithMeetUrl = MONDAY_HADITH_CONFIG.girls_under_10.url;
                        return {
                            ...c,
                            subscription_days: 'الإثنين',
                            lecture_time: 'الإثنين 6:30 م (بنات من 6 إلى 10 سنوات)',
                            session_duration: 'جلسة أسبوعية تفاعلية',
                            google_meet_url: hadithMeetUrl
                        };
                    } else {
                        hadithMeetUrl = MONDAY_HADITH_CONFIG.girls_10_and_up.url;
                        return {
                            ...c,
                            subscription_days: 'الإثنين',
                            lecture_time: 'الإثنين 7:30 م (بنات 11 سنة فيما فوق)',
                            session_duration: 'جلسة أسبوعية تفاعلية',
                            google_meet_url: hadithMeetUrl
                        };
                    }
                }
            }
            return c;
        });
    }
    if (!Array.isArray(enrolledCoursesList) || enrolledCoursesList.length === 0) return [];
    if (currentPortalTrack === 'courses') {
        return enrolledCoursesList.filter(c => classifyCourseTrack(c) === 'courses');
    }
    return enrolledCoursesList.filter(c => classifyCourseTrack(c) === 'quran');
}

function switchPortalTrack(track) {
    currentPortalTrack = (!track || track === 'courses') ? 'quran' : track;

    const tabQuran = document.getElementById('tabBtnQuranTrack');
    const tabCourses = document.getElementById('tabBtnCoursesTrack');
    const tabComp = document.getElementById('tabBtnCompetitionTrack');

    const activeClasses = ['bg-[#1F274B]', 'text-white', 'shadow-xs', 'font-black'];
    const inactiveClasses = ['text-slate-600', 'hover:bg-slate-100', 'font-bold'];

    [tabQuran, tabCourses, tabComp].forEach(t => {
        if (!t) return;
        activeClasses.forEach(c => t.classList.remove(c));
        inactiveClasses.forEach(c => t.classList.remove(c));
    });

    if (currentPortalTrack === 'quran' && tabQuran) {
        activeClasses.forEach(c => tabQuran.classList.add(c));
        if (tabCourses) inactiveClasses.forEach(c => tabCourses.classList.add(c));
        if (tabComp) inactiveClasses.forEach(c => tabComp.classList.add(c));
    } else if (currentPortalTrack === 'courses' && tabCourses) {
        activeClasses.forEach(c => tabCourses.classList.add(c));
        if (tabQuran) inactiveClasses.forEach(c => tabQuran.classList.add(c));
        if (tabComp) inactiveClasses.forEach(c => tabComp.classList.add(c));
    } else if (currentPortalTrack === 'competition' && tabComp) {
        activeClasses.forEach(c => tabComp.classList.add(c));
        if (tabQuran) inactiveClasses.forEach(c => tabQuran.classList.add(c));
        if (tabCourses) inactiveClasses.forEach(c => tabCourses.classList.add(c));
    }

    const filterLabel = document.getElementById('activeTrackFilterLabel');
    const sectionIcon = document.getElementById('enrolledSectionIcon');
    const quranPlanSection = document.getElementById('quranPlanSection');
    const enrolledCoursesSection = document.getElementById('enrolledCoursesMainSection');
    const lecturesSection = document.getElementById('lecturesSection');

    const quranCourses = enrolledCoursesList.filter(c => classifyCourseTrack(c) === 'quran');
    const academicCourses = enrolledCoursesList.filter(c => classifyCourseTrack(c) === 'courses');

    const bQuran = document.getElementById('badgeCountQuranTrack');
    const bCourses = document.getElementById('badgeCountCoursesTrack');
    const bComp = document.getElementById('badgeCountCompetitionTrack');
    if (bQuran) bQuran.innerText = quranCourses.length;
    if (bCourses) bCourses.innerText = academicCourses.length;
    if (bComp) bComp.innerText = COMPETITION_COURSES.length;

    if (sectionIcon) sectionIcon.innerText = '';

    const coursesTabs = document.getElementById('enrolledCoursesTabs');

    if (currentPortalTrack === 'quran') {
        if (filterLabel) filterLabel.innerText = 'مسار القرآن الكريم والتدبر (' + quranCourses.length + ')';
        if (enrolledCoursesSection) enrolledCoursesSection.classList.remove('hidden');
        if (quranPlanSection) quranPlanSection.classList.remove('hidden');
        if (coursesTabs) coursesTabs.className = "flex flex-col gap-3.5";
    } else if (currentPortalTrack === 'courses') {
        if (filterLabel) filterLabel.innerText = 'الكورسات والبرامج التعليمية (' + academicCourses.length + ')';
        if (enrolledCoursesSection) enrolledCoursesSection.classList.remove('hidden');
        if (quranPlanSection) quranPlanSection.classList.add('hidden');
        if (coursesTabs) coursesTabs.className = "grid grid-cols-1 md:grid-cols-2 gap-3.5 col-span-full";
    } else if (currentPortalTrack === 'competition') {
        if (filterLabel) filterLabel.innerText = 'محاضرات المسابقة (' + COMPETITION_COURSES.length + ')';
        if (enrolledCoursesSection) enrolledCoursesSection.classList.remove('hidden');
        if (quranPlanSection) quranPlanSection.classList.add('hidden');
        if (coursesTabs) coursesTabs.className = "flex flex-col gap-2.5 col-span-full";
    }

    const filtered = getFilteredCoursesList();
    if (filtered.length > 0) {
        const stillSelected = filtered.find(c => c.course_name === selectedCourseName);
        if (!stillSelected) {
            selectedCourseName = filtered[0].course_name;
        }
    }

    renderEnrolledCoursesTabs(filtered);
    loadSelectedCourseLectures();
}
window.switchPortalTrack = switchPortalTrack;

function requestCourseEnrollmentPrompt(courseName) {
    const student = (window.currentStudentData && window.currentStudentData.student) ? window.currentStudentData.student : {};
    const sName = student.name || document.getElementById('studentName')?.innerText || 'طالب بالأكاديمية';
    const sCode = student.student_code || document.getElementById('studentCode')?.textContent || 'ST0000';
    
    const msg = `السلام عليكم ورحمة الله وبركاته،\nأرغب في تسجيل الطالب: (${sName}) - كود الطالب: (${sCode})\nفي (${courseName}).\nيرجى تزويدي بالمواعيد المتاحة وأسعار الباقات وتفاصيل الحصص.`;
    const waUrl = 'https://wa.me/201118599442?text=' + encodeURIComponent(msg);
    window.open(waUrl, '_blank');
}
window.requestCourseEnrollmentPrompt = requestCourseEnrollmentPrompt;

function scrollToLectures() {
    if (typeof window.setPortalView === 'function') {
        window.setPortalView('schedule');
    }
    const el = document.getElementById('lecturesSection');
    if (el) {
        setTimeout(() => {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
    }
}
window.scrollToLectures = scrollToLectures;

function renderInlineCourseLecturesHtml(cName) {
    if (!COMPETITION_LECTURES_MAP) return '';
    let lectures = COMPETITION_LECTURES_MAP[cName];
    if (!lectures && cName.includes('التفسير')) {
        lectures = COMPETITION_LECTURES_MAP['مسار التفسير والتدبر'];
    }
    if (!lectures || lectures.length === 0) return '';

    const student = (window.currentStudentData && window.currentStudentData.student) || {};
    const stAge = (window.currentStudentAge !== undefined) ? window.currentStudentAge : (parseInt(student.age) || 9);
    const sName = student.name || '';
    const sCode = student.student_code || student.id || currentStudentId;
    const sExplicit = student.gender || student.parent_name;
    const gender = typeof guessStudentGender === 'function' ? guessStudentGender(sName, sExplicit, sCode) : 'f';

    const isTafsir = cName.includes('التفسير');

    const cardsHtml = lectures.map((l) => {
        let sTime = l.scheduled_time || '';
        if (isTafsir) {
            if (gender === 'f') {
                sTime = (stAge <= 10) ? 'الثلاثاء 8:30 م (بنات من 6 إلى 10 سنوات)' : 'الأربعاء 5:00 م (بنات 11 سنة فما فوق)';
            } else {
                sTime = (stAge <= 10) ? 'الأربعاء 6:30 م (أولاد من 6 إلى 10 سنوات)' : 'الأحد 8:00 م (أولاد 11 سنة فما فوق)';
            }
        }

        const audioPlayerHtml = l.audio_url ? `
            <div class="bg-white p-3 rounded-xl border border-slate-200 space-y-1.5 shadow-2xs">
                <div class="flex items-center justify-between text-xs font-black text-slate-800">
                    <span class="flex items-center gap-1.5 text-emerald-800">
                        <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span>تسجيل ريكورد الحلقة (استماع مباشر):</span>
                    </span>
                    <span class="text-[10px] font-mono text-emerald-900 bg-emerald-100 px-2 py-0.5 rounded-full font-bold">${l.duration || 'استماع'}</span>
                </div>
                <audio controls class="w-full h-10 rounded-xl" style="accent-color: #059669;" preload="none">
                    <source src="${l.audio_url}" type="audio/mpeg">
                    ${l.audio_wav_url ? `<source src="${l.audio_wav_url}" type="audio/wav">` : ''}
                    متصفحك لا يدعم مشغل الصوت المدمج.
                </audio>
            </div>
        ` : '';

        const quizBtnHtml = l.quiz_id ? `
            <button type="button" onclick="event.stopPropagation(); openQuizModalForId(${l.quiz_id});" class="bg-indigo-900 hover:bg-indigo-800 text-white font-black text-xs py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer shrink-0">
                <span>حل اختبار الحلقة</span>
                <span class="bg-indigo-700 text-amber-300 text-[10px] font-mono px-1.5 py-0.5 rounded-md">15 درجة</span>
            </button>
        ` : '';

        return `
            <div class="bg-gradient-to-br from-slate-50 via-white to-indigo-50/20 border border-slate-200/90 hover:border-indigo-300 rounded-2xl p-3.5 sm:p-4 space-y-2.5 transition shadow-2xs text-right">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                    <div class="space-y-0.5">
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="bg-[#1F274B] text-white text-[10px] font-mono font-black px-2 py-0.5 rounded-md">المحاضرة ${l.lecture_number}</span>
                            <span class="bg-emerald-100 text-emerald-900 text-[10px] font-black px-2 py-0.5 rounded-full">مكتملة ومتاحة</span>
                            <span class="text-[10px] text-slate-500 font-bold bg-white border border-slate-200 px-2 py-0.5 rounded-md">${sTime}</span>
                        </div>
                        <h6 class="text-xs sm:text-sm font-black text-slate-900 mt-1">${l.title}</h6>
                    </div>
                    ${quizBtnHtml}
                </div>

                ${l.quran_verse ? `
                    <div class="text-xs sm:text-sm font-serif font-bold text-amber-950 bg-amber-50/90 border border-amber-200/80 p-2.5 rounded-xl text-center leading-relaxed">
                        ${l.quran_verse}
                    </div>
                ` : ''}

                ${l.summary_text ? `
                    <p class="text-[11px] sm:text-xs text-slate-600 leading-relaxed font-medium">
                        ${l.summary_text}
                    </p>
                ` : ''}

                ${l.key_message ? `
                    <div class="text-[10px] sm:text-[11px] text-emerald-950 bg-emerald-50/80 border border-emerald-200/80 p-2.5 rounded-xl font-bold flex items-start gap-1.5">
                        <span class="text-emerald-800 shrink-0 font-black"> رسالة الحلقة:</span>
                        <span>${l.key_message}</span>
                    </div>
                ` : ''}

                ${audioPlayerHtml}
            </div>
        `;
    }).join('');

    return `
        <div class="mt-4 pt-3.5 border-t border-slate-200 space-y-3">
            <div class="flex items-center justify-between flex-wrap gap-2">
                <div class="flex items-center gap-2">
                    <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <h5 class="text-xs sm:text-sm font-black text-slate-900">محاضرات وتسجيلات ${cName} (${lectures.length} محاضرات)</h5>
                </div>
                ${isTafsir ? '<span class="text-[10px] sm:text-[11px] font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full">بودكاست «من يدلني؟»</span>' : ''}
            </div>
            <div class="space-y-3">
                ${cardsHtml}
            </div>
        </div>
    `;
}

function renderEnrolledCoursesTabs(courses) {
    const container = document.getElementById('enrolledCoursesTabs');
    if (!container) return;
    container.innerHTML = '';
    
    let activeSessUser = null;
    const uStr = localStorage.getItem('monir_current_user');
    if (uStr) {
        try { activeSessUser = JSON.parse(uStr); } catch(e) {}
    }

    const curStudent = (window.currentStudentData && window.currentStudentData.student) ? window.currentStudentData.student : {};
    const parentPhoneNum = curStudent.parent_phone || curStudent.phone || (activeSessUser && (activeSessUser.parent_phone || activeSessUser.phone)) || 'غير مسجل';

    const safeCourses = (Array.isArray(courses)) ? courses : [];

    // Empty state when filtered courses is empty
    if (safeCourses.length === 0) {
        if (currentPortalTrack === 'courses') {
            container.innerHTML = `
                <div class="col-span-full bg-gradient-to-br from-indigo-50/80 via-white to-purple-50/80 border-2 border-indigo-200/90 rounded-2xl sm:rounded-3xl p-6 text-center space-y-3.5 shadow-sm">
                    <div class="w-14 h-14 mx-auto rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center text-3xl shadow-xs">
                        
                    </div>
                    <div>
                        <h4 class="text-base sm:text-lg font-black text-slate-900">أنت لست مسجلاً في مسار الكورسات بعد</h4>
                        <p class="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto mt-1 leading-relaxed">
                            حسابك مسجل حالياً في مسار القرآن الكريم والتدبر. للتسجيل في أحد الكورسات التعليمية يرجى التواصل مع إدارة الأكاديمية.
                        </p>
                    </div>
                    <div class="flex items-center justify-center gap-2 pt-1 flex-wrap">
                        <button onclick="switchPortalTrack('quran')" class="bg-[#1F274B] hover:bg-slate-900 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow transition">
                            ← عرض مسار القرآن الكريم
                        </button>
                    </div>
                </div>
            `;
            return;
        } else {
            container.innerHTML = '<div class="text-center py-8 text-slate-400 col-span-full font-bold text-xs">لا توجد مسارات مسجلة لهذا القسم حالياً.</div>';
            return;
        }
    }

    const isAccordionMode = safeCourses.length > 1;

    if (typeof currentPortalTrack !== 'undefined' && currentPortalTrack === 'competition') {
        const compLinksBanner = document.createElement('div');
        compLinksBanner.className = 'bg-emerald-50/90 border-2 border-emerald-200 rounded-2xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs';
        compLinksBanner.innerHTML = `
            <div class="space-y-0.5">
                <h4 class="font-black text-emerald-950 text-xs sm:text-sm">اختصارات وروابط محاضرات المسابقة حسب الفئة والسن</h4>
                <p class="text-[11px] text-emerald-800 font-medium">تصفح وانسخ روابط غرف Google Meet لمحاضرات الحديث والتفسير والقرآن والآداب والتجويد (بنين وبنات).</p>
            </div>
            <a href="competition-links.html" target="_blank" rel="noopener noreferrer" class="w-full sm:w-auto shrink-0 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center justify-center whitespace-nowrap shadow-xs transition">
                فتح صفحة روابط المسابقة المختصرة
            </a>
        `;
        container.appendChild(compLinksBanner);
    }

    safeCourses.forEach((c, idx) => {
        if (!c) return;
        const cName = c.course_name || c.name || c.title || 'مسار القرآن الكريم والتدبر';
        const isSelected = (selectedCourseName ? (cName === selectedCourseName) : (idx === 0));
        const isExpanded = isAccordionMode ? isSelected : true;
        const card = document.createElement('div');
        
        const meta = getCourseCategoryMeta(c);
        const teacherName = c.teacher_name || 'معلم معتمد';
        const groupId = c.group_id || curStudent.group_id || 'G000';
        const remCredits = Math.max(
            (c.remaining_credits !== undefined && c.remaining_credits !== null) ? Number(c.remaining_credits) : 0,
            (curStudent.remaining_credits !== undefined && curStudent.remaining_credits !== null) ? Number(curStudent.remaining_credits) : 0
        );
        const presentCount = (c.present_count !== undefined) ? c.present_count : 0;
        const totalUnlocked = (c.total_lectures_unlocked !== undefined && c.total_lectures_unlocked >= remCredits) ? c.total_lectures_unlocked : (remCredits + presentCount);
        const totalToShow = Math.max(1, totalUnlocked);
        const progressPercent = Math.min(100, Math.round((presentCount / totalToShow) * 100)) || 0;

        const daysText = c.subscription_days || '';
        let rawTimeVal = c.lecture_time || '';
        let timeText = rawTimeVal.replace(/\(ساعة\s*\d+(\.\d+)?\)/g, '').replace(/\(ساعة\s*كاملة\)/g, '').trim();

        const isStudentAdminPaused = isStudentAccountPaused(curStudent);
        let statusText = 'نشط';
        if (isStudentAdminPaused) {
            statusText = 'موقوف';
        } else if (remCredits <= 0) {
            statusText = 'منتهي الرصيد';
        } else {
            statusText = 'نشط';
        }
        const statusColor = (statusText === 'نشط' || statusText.includes('ساري')) ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-red-100 text-red-800 border-red-300';

        let durationText = c.session_duration || c.duration;
        if (!durationText) {
            if (groupId === "G182" || (curStudent && curStudent.student_code === "ST0419") || (cName && cName.includes("20"))) {
                durationText = "20 دقيقة (جلسة فردية)";
            } else if (cName) {
                if (cName.includes("30") || cName.includes("نصف") || cName.includes("30د")) {
                    durationText = "30 دقيقة (جلسة فردية)";
                } else if (cName.includes("40") || cName.includes("40د")) {
                    durationText = "40 دقيقة (جلسة فردية)";
                } else if (cName.includes("45") || cName.includes("45د")) {
                    durationText = "45 دقيقة (جلسة فردية)";
                } else if (cName.includes("برايفت") || cName.includes("خاص")) {
                    durationText = "30 - 45 دقيقة (جلسة فردية)";
                } else {
                    durationText = "20 - 60 دقيقة";
                }
            } else {
                durationText = "20 دقيقة (جلسة فردية)";
            }
        }

        const isCompetitionCard = (
            String(groupId).startsWith('CMP-') ||
            (c && c.track_name === 'competition') ||
            (typeof currentPortalTrack !== 'undefined' && currentPortalTrack === 'competition') ||
            cName.includes('الحديث') || cName.includes('التجويد') || cName.includes('التفسير والتدبر')
        );
        let meetUrl = '';
        if (isCompetitionCard) {
            meetUrl = (c.google_meet_url && !c.google_meet_url.includes('meet.jit.si'))
                ? c.google_meet_url
                : ((typeof window !== 'undefined' && window.getGroupMeetUrl)
                    ? window.getGroupMeetUrl(groupId, c.teacher_id || teacherName, cName)
                    : 'https://zoom.us/j/98264506630');
        } else {
            meetUrl = (typeof window !== 'undefined' && window.getGroupMeetUrl)
                ? window.getGroupMeetUrl(groupId, c.teacher_id || teacherName, cName)
                : (c.google_meet_url || 'https://meet.google.com');
        }

        const activeBorderClass = isSelected 
            ? 'border-2 border-indigo-600 shadow-md ring-2 ring-indigo-200/80' 
            : 'border-2 border-slate-200/90 hover:border-indigo-300 shadow-xs';

        card.className = `rounded-2xl sm:rounded-3xl bg-white overflow-hidden transition-all duration-300 ${activeBorderClass}`;

        const teacherInitial = teacherName ? teacherName.trim().charAt(0) : 'م';

        if (isAccordionMode) {
            // Dropdown / Accordion Card Layout
            card.innerHTML = `
                <!-- Dropdown Header (Always visible) -->
                <div onclick="toggleCourseAccordion('${cName}', ${idx})" class="p-3.5 sm:p-4 flex items-center justify-between text-right cursor-pointer gap-2 select-none transition ${isSelected ? 'bg-gradient-to-r from-[#1F274B] via-indigo-900 to-indigo-800 text-white' : 'bg-slate-50 hover:bg-slate-100 text-slate-900'}">
                    <div class="flex items-center gap-2 flex-wrap min-w-0 flex-1">
                        <span class="${isSelected ? 'bg-white/20 text-white border-white/30' : 'bg-slate-900 text-amber-300 border-slate-700'} font-mono text-[10px] font-bold px-2 py-0.5 rounded-md border">ID: ${groupId}</span>
                        <span class="${isSelected ? 'bg-emerald-400 text-slate-950 font-black' : statusColor + ' border'} px-2 py-0.5 rounded-full text-[10px]">${statusText}</span>
                        ${isSelected ? '<span class="bg-indigo-500 text-white font-black text-[10px] px-2 py-0.5 rounded-full">النشط حالياً</span>' : ''}
                        <h4 class="font-black text-sm sm:text-base truncate w-full sm:w-auto mt-0.5 ${isSelected ? 'text-white' : 'text-slate-900'}">
                            ${cName}
                        </h4>
                        <span class="text-xs ${isSelected ? 'text-indigo-200' : 'text-slate-500'}">(${daysText || 'أسبوعياً'} • ${timeText || 'محدد مع المعلم'})</span>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0 bg-black/10 hover:bg-black/20 px-2.5 py-1 rounded-lg">
                        <span class="text-[11px] font-bold ${isSelected ? 'text-white' : 'text-slate-600'}">${isExpanded ? 'طي' : 'عرض'}</span>
                        <svg id="courseCardIcon_${idx}" class="w-4 h-4 transition-transform duration-300 transform ${isExpanded ? 'rotate-180' : ''} ${isSelected ? 'text-white' : 'text-slate-600'}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"></path>
                        </svg>
                    </div>
                </div>

                <!-- Dropdown Body (Collapsible content) -->
                <div id="courseCardBody_${idx}" class="${isExpanded ? '' : 'hidden'} p-4 sm:p-5 space-y-3 border-t border-slate-100 bg-white">
                    <div class="flex items-center gap-2">
                        <div class="w-7 h-7 rounded-full bg-indigo-100 text-indigo-900 font-black text-xs flex items-center justify-center shrink-0 border border-indigo-200">
                            ${teacherInitial}
                        </div>
                        <div class="text-xs">
                            <span class="font-extrabold text-slate-800">أ. ${teacherName}</span>
                            <span class="text-slate-400 text-[10px] mr-1">• مدرب معتمد بالأكاديمية</span>
                        </div>
                    </div>

                    <!-- Progress Bar -->
                    <div class="bg-slate-50/90 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5">
                        <div class="flex justify-between items-center text-xs">
                            <span class="text-slate-600 font-bold">نسبة إنجاز المنهج:</span>
                            <span class="font-black text-indigo-900 font-mono">${progressPercent}%</span>
                        </div>
                        <div class="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                            <div class="bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-500 h-full rounded-full transition-all duration-500" style="width: ${progressPercent}%"></div>
                        </div>
                        <div class="flex justify-between items-center text-[10px] sm:text-[11px] text-slate-500 font-medium">
                            <span>حضور مؤكد: <strong class="text-emerald-700 font-bold">${presentCount} حصص</strong></span>
                            <span>المتبقي بالرصيد: <strong class="text-blue-900 font-bold">${remCredits} حصص</strong></span>
                        </div>
                    </div>

                    <!-- Timings -->
                    <div class="bg-slate-100/70 p-2.5 rounded-xl text-xs border border-slate-200/80">
                        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-slate-800 font-bold">
                            <div>
                                <span class="text-slate-400 block text-[10px]">الموعد</span>
                                <strong class="text-blue-900 truncate block text-[11px] sm:text-xs">${timeText || 'محدد مع المعلم'}</strong>
                            </div>
                            <div>
                                <span class="text-slate-400 block text-[10px]">مدة السيشن</span>
                                <strong class="text-emerald-800 truncate block text-[11px] sm:text-xs">${durationText}</strong>
                            </div>
                            <div class="col-span-2 sm:col-span-1">
                                <span class="text-slate-400 block text-[10px]">أيام الاشتراك</span>
                                <strong class="text-slate-950 truncate block text-[11px] sm:text-xs">${daysText || 'أسبوعياً'}</strong>
                            </div>
                        </div>
                    </div>

                    <!-- Actions -->
                    <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 pt-1">
                        <button type="button" onclick="selectCourseTab('${cName}'); joinMeet(null, '${meetUrl}', '${cName}')" class="w-full sm:flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 active:scale-95 text-white font-black text-xs py-2.5 px-3 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 text-center cursor-pointer">
                            <span class="w-2 h-2 rounded-full bg-white animate-pulse"></span>
                            <span>دخول القاعة الذكية</span>
                        </button>
                        <div class="flex items-center gap-1.5 w-full sm:w-auto sm:flex-1">
                            <button type="button" onclick="selectCourseTab('${cName}'); scrollToLectures();" class="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-xs py-2.5 px-2 rounded-xl transition flex items-center justify-center gap-1 border border-slate-200 text-center">
                                <span>المنهج والمحاضرات</span>
                            </button>
                            ${(() => {
                                const qId = (cName.includes('تفسير') || cName.includes('تدبر')) ? 1001 :
                                            ((cName.includes('حديث') || cName.includes('سنة')) ? 1002 :
                                            ((cName.includes('تجويد') || cName.includes('مخارج')) ? 1003 : null));
                                const act = qId ? `openQuizModalForId(${qId})` : `openQuizzesModal()`;
                                return `<button type="button" onclick="${act};" class="bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-extrabold text-xs py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-1 border border-indigo-200 shrink-0" title="اختبارات المسار"><span>اختبارات</span></button>`;
                            })()}
                        </div>
                    </div>
                    ${renderInlineCourseLecturesHtml(cName)}
                </div>
            `;
        } else {
            // Standard Single Card Layout
            card.className = 'p-4 sm:p-5 rounded-2xl sm:rounded-3xl cursor-pointer transition space-y-3 relative h-full flex flex-col justify-between ' + activeBorderClass;
            card.onclick = () => selectCourseTab(cName);
            card.innerHTML = `
                <div class="flex justify-between items-start flex-wrap gap-2">
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 mb-1.5 flex-wrap">
                            <span class="bg-slate-900 text-amber-300 font-mono text-[10px] font-bold px-2 py-0.5 rounded-md border border-slate-700">ID: ${groupId}</span>
                            <span class="${statusColor} border font-black px-2 py-0.5 rounded-full text-[10px]">${statusText}</span>
                            ${isSelected ? '<span class="bg-indigo-600 text-white font-black text-[10px] px-2 py-0.5 rounded-full shadow-2xs">النشط حالياً</span>' : ''}
                        </div>
                        <h4 class="font-black text-base sm:text-lg text-slate-900 leading-tight">
                            ${cName}
                        </h4>
                        <div class="flex items-center gap-2 mt-1.5">
                            <div class="w-6 h-6 rounded-full bg-indigo-100 text-indigo-900 font-black text-[11px] flex items-center justify-center shrink-0 border border-indigo-200">
                                ${teacherInitial}
                            </div>
                            <div class="text-xs">
                                <span class="font-extrabold text-slate-800">أ. ${teacherName}</span>
                                <span class="text-slate-400 text-[10px] mr-1">• مدرب معتمد بالأكاديمية</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Real-time Progress Bar -->
                <div class="bg-slate-50/90 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5">
                    <div class="flex justify-between items-center text-xs">
                        <span class="text-slate-600 font-bold">نسبة إنجاز المنهج:</span>
                        <span class="font-black text-indigo-900 font-mono">${progressPercent}%</span>
                    </div>
                    <div class="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                        <div class="bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-500 h-full rounded-full transition-all duration-500" style="width: ${progressPercent}%"></div>
                    </div>
                    <div class="flex justify-between items-center text-[10px] sm:text-[11px] text-slate-500 font-medium">
                        <span>حضور مؤكد: <strong class="text-emerald-700 font-bold">${presentCount} حصص</strong></span>
                        <span>المتبقي بالرصيد: <strong class="text-blue-900 font-bold">${remCredits} حصص</strong></span>
                    </div>
                </div>

                <!-- Schedule & Timings Grid -->
                <div class="bg-slate-100/70 p-2.5 rounded-xl text-xs border border-slate-200/80">
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-slate-800 font-bold">
                        <div>
                            <span class="text-slate-400 block text-[10px]">الموعد</span>
                            <strong class="text-blue-900 truncate block text-[11px] sm:text-xs">${timeText || 'محدد مع المعلم'}</strong>
                        </div>
                        <div>
                            <span class="text-slate-400 block text-[10px]">مدة السيشن</span>
                            <strong class="text-emerald-800 truncate block text-[11px] sm:text-xs">${durationText}</strong>
                        </div>
                        <div class="col-span-2 sm:col-span-1">
                            <span class="text-slate-400 block text-[10px]">أيام الاشتراك</span>
                            <strong class="text-slate-950 truncate block text-[11px] sm:text-xs">${daysText || 'أسبوعياً'}</strong>
                        </div>
                    </div>
                </div>

                <!-- Action Toolbar Buttons -->
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 pt-1">
                    ${(() => {
                        const hasPass = (typeof hasActiveSessionPassToday === 'function') ? hasActiveSessionPassToday(cName) : false;
                        if (isStudentAdminPaused) {
                            return `<button type="button" class="w-full sm:flex-1 bg-slate-500 text-white font-black text-xs py-2.5 px-3 rounded-xl shadow-xs opacity-60 cursor-not-allowed flex items-center justify-center gap-1.5">
                                <span>الحساب موقوف إدارياً</span>
                            </button>`;
                        } else if (remCredits <= 0 && !hasPass) {
                            return `<button type="button" data-renewal-course="${encodeURIComponent(cName)}" onclick="event.stopPropagation(); openPaymobModal(decodeURIComponent(this.dataset.renewalCourse));" class="w-full sm:flex-1 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 active:scale-95 text-slate-950 font-black text-xs py-2.5 px-3 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 text-center cursor-pointer">
                                <svg class="w-3.5 h-3.5"><use href="#clock"/></svg>
                                <span>رصيدك منتهي (0) — تجديد الآن</span>
                            </button>`;
                        } else if (remCredits <= 0 && hasPass) {
                            return `<button type="button" onclick="event.stopPropagation(); selectCourseTab('${cName}'); joinMeet(null, '${meetUrl}', '${cName}');" class="w-full sm:flex-1 bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-800 active:scale-95 text-white font-black text-xs py-2.5 px-3 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 text-center cursor-pointer ring-2 ring-emerald-400">
                                <span class="w-2 h-2 rounded-full bg-white animate-pulse"></span>
                                <span>إعادة دخول القاعة الذكية (ساري اليوم)</span>
                            </button>`;
                        } else {
                            return `<button type="button" onclick="event.stopPropagation(); selectCourseTab('${cName}'); joinMeet(null, '${meetUrl}', '${cName}');" class="w-full sm:flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 active:scale-95 text-white font-black text-xs py-2.5 px-3 rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 text-center cursor-pointer">
                                <span class="w-2 h-2 rounded-full bg-white animate-pulse"></span>
                                <span>دخول القاعة الذكية</span>
                            </button>`;
                        }
                    })()}
                    <div class="flex items-center gap-1.5 w-full sm:w-auto sm:flex-1">
                        <button type="button" onclick="event.stopPropagation(); selectCourseTab('${cName}'); scrollToLectures();" class="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-xs py-2.5 px-2 rounded-xl transition flex items-center justify-center gap-1 border border-slate-200 text-center">
                            <span>المنهج والمحاضرات</span>
                        </button>
                        ${(() => {
                            const qId = (cName.includes('تفسير') || cName.includes('تدبر')) ? 1001 :
                                        ((cName.includes('حديث') || cName.includes('سنة')) ? 1002 :
                                        ((cName.includes('تجويد') || cName.includes('مخارج')) ? 1003 : null));
                            const act = qId ? `openQuizModalForId(${qId})` : `openQuizzesModal()`;
                            return `<button type="button" onclick="event.stopPropagation(); ${act};" class="bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-extrabold text-xs py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-1 border border-indigo-200 shrink-0" title="اختبارات المسار"><span>اختبارات</span></button>`;
                        })()}
                    </div>
                </div>
                ${renderInlineCourseLecturesHtml(cName)}
            `;
        }
        container.appendChild(card);
    });
}

function toggleCourseAccordion(courseName, idx) {
    if (selectedCourseName !== courseName) {
        selectCourseTab(courseName);
    } else {
        const bodyEl = document.getElementById(`courseCardBody_${idx}`);
        const iconEl = document.getElementById(`courseCardIcon_${idx}`);
        if (bodyEl) {
            const isHidden = bodyEl.classList.contains('hidden');
            if (isHidden) {
                bodyEl.classList.remove('hidden');
                if (iconEl) iconEl.classList.add('rotate-180');
            } else {
                bodyEl.classList.add('hidden');
                if (iconEl) iconEl.classList.remove('rotate-180');
            }
        }
    }
}
window.toggleCourseAccordion = toggleCourseAccordion;

function selectCourseTab(cName) {
    selectedCourseName = cName;
    checkAndRenderQuranWidget(enrolledCoursesList);
    if (cName.includes('تفسير') || cName.includes('تدبر')) {
        currentGeneralTrack = 'tafsir';
    } else if (cName.includes('حديث') || cName.includes('سنة')) {
        currentGeneralTrack = 'hadith';
    } else if (cName.includes('تجويد') || cName.includes('مخارج')) {
        currentGeneralTrack = 'tajweed';
    }
    renderEnrolledCoursesTabs(getFilteredCoursesList());
    loadSelectedCourseLectures();
}

function calculateGroupUpcomingDates(dayName, count, startDate = null, fallbackDay = 1) {
    const dates = [];
    const baseDate = startDate ? new Date(startDate) : new Date();
    baseDate.setHours(0, 0, 0, 0);
    
    const dayMap = [
        { name: 'الأحد', regex: /أحد|احد/, day: 0 },
        { name: 'الإثنين', regex: /اثنين|إثنين|اتنين/, day: 1 },
        { name: 'الثلاثاء', regex: /ثلاثاء|تلات/, day: 2 },
        { name: 'الأربعاء', regex: /أربعاء|اربعاء|اربع/, day: 3 },
        { name: 'الخميس', regex: /خميس/, day: 4 },
        { name: 'الجمعة', regex: /جمعة|جمعه/, day: 5 },
        { name: 'السبت', regex: /سبت/, day: 6 }
    ];

    const targetDays = [];
    dayMap.forEach(item => {
        if (item.regex.test(dayName)) {
            targetDays.push(item.day);
        }
    });

    if (targetDays.length === 0) {
        if (fallbackDay === null) return dates;
        targetDays.push(fallbackDay);
    }

    const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

    let current = new Date(baseDate);

    while (dates.length < count) {
        const d = current.getDay();
        if (targetDays.includes(d)) {
            const dFormatted = dayNames[d] + ' ' + current.getDate() + ' ' + monthNames[current.getMonth()] + ' ' + current.getFullYear();
            dates.push({
                day: d,
                dayName: dayNames[d],
                dateFormatted: dFormatted,
                shortDate: current.getDate() + '/' + (current.getMonth() + 1) + '/' + current.getFullYear()
            });
        }
        current.setDate(current.getDate() + 1);
    }
    return dates;
}

function calculateGroupPastDates(dayName, count, startDate = null) {
    const dates = [];
    const baseDate = startDate ? new Date(startDate) : new Date();
    baseDate.setHours(0, 0, 0, 0);

    if (!dayName) dayName = 'الاثنين';
    
    const dayMap = [
        { name: 'الأحد', regex: /أحد|احد/, day: 0 },
        { name: 'الإثنين', regex: /اثنين|إثنين|اتنين/, day: 1 },
        { name: 'الثلاثاء', regex: /ثلاثاء|تلات/, day: 2 },
        { name: 'الأربعاء', regex: /أربعاء|اربعاء|اربع/, day: 3 },
        { name: 'الخميس', regex: /خميس/, day: 4 },
        { name: 'الجمعة', regex: /جمعة|جمعه/, day: 5 },
        { name: 'السبت', regex: /سبت/, day: 6 }
    ];

    const targetDays = [];
    dayMap.forEach(item => {
        if (item.regex.test(dayName)) {
            targetDays.push(item.day);
        }
    });

    if (targetDays.length === 0) {
        targetDays.push(1);
    }

    const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

    let current = new Date(baseDate);
    current.setDate(current.getDate() - 1);

    while (dates.length < count) {
        const d = current.getDay();
        if (targetDays.includes(d)) {
            const dFormatted = dayNames[d] + ' ' + current.getDate() + ' ' + monthNames[current.getMonth()] + ' ' + current.getFullYear();
            dates.unshift({
                day: d,
                dayName: dayNames[d],
                dateFormatted: dFormatted,
                shortDate: current.getDate() + '/' + (current.getMonth() + 1) + '/' + current.getFullYear()
            });
        }
        current.setDate(current.getDate() - 1);
    }
    return dates;
}


const COMPETITION_LECTURES_MAP = {
    'مسار الحديث الشريف': [
        { id: 901, block_number: 1, lecture_number: 1, title: 'مدخل إلى الأربعين النووية ومكانة السنة', scheduled_time: 'الإثنين 6:30 م', status: 'completed', is_unlocked: true, meet_url: 'https://zoom.us/j/98264506630', quiz_id: 1002 },
        { id: 902, block_number: 1, lecture_number: 2, title: 'حديث «إنما الأعمال بالنيات» وقواعد الإخلاص', scheduled_time: 'الإثنين 6:30 م', status: 'completed', is_unlocked: true, meet_url: 'https://zoom.us/j/98264506630', quiz_id: 1002 },
        { id: 903, block_number: 1, lecture_number: 3, title: 'مجلس الحديث: «لو محدش شايفك… من ستكون؟»', scheduled_time: 'الإثنين 6:30 م', status: 'active', is_unlocked: true, meet_url: 'https://zoom.us/j/98264506630', quiz_id: 1002 },
        { id: 904, block_number: 1, lecture_number: 4, title: 'آداب طالب العلم وتطبيق السنة في الحياة اليومية', scheduled_time: 'الإثنين 6:30 م', status: 'pending', is_unlocked: true, meet_url: 'https://zoom.us/j/98264506630', quiz_id: 1002 }
    ],
    'مسار أحكام التجويد ومخارج الحروف': [
        { id: 911, block_number: 1, lecture_number: 1, title: 'مخارج الحروف العامة والخاصة (الحلق واللسان)', scheduled_time: 'الجمعة 1:50 م', status: 'completed', is_unlocked: true, meet_url: 'https://zoom.us/j/98264506630', quiz_id: 1003 },
        { id: 912, block_number: 1, lecture_number: 2, title: 'أحكام النون الساكنة والتنوين (الإظهار الحلقي والإدغام)', scheduled_time: 'الجمعة 1:50 م', status: 'completed', is_unlocked: true, meet_url: 'https://zoom.us/j/98264506630', quiz_id: 1003 },
        { id: 913, block_number: 1, lecture_number: 3, title: 'أحكام الإقلاب والإخفاء الحقيقي وتطبيقات عملية', scheduled_time: 'الجمعة 1:50 م', status: 'active', is_unlocked: true, meet_url: 'https://zoom.us/j/98264506630', quiz_id: 1003 },
        { id: 914, block_number: 1, lecture_number: 4, title: 'أحكام الميم الساكنة وأقسام المدود', scheduled_time: 'الجمعة 1:50 م', status: 'pending', is_unlocked: true, meet_url: 'https://zoom.us/j/98264506630', quiz_id: 1003 }
    ],
    'مسار التفسير والتدبر': [
        {
            id: 921,
            block_number: 1,
            lecture_number: 1,
            title: 'الحلقة الأولى: «كتاب حكيم… يغيّر اختياراتي»',
            subtitle: 'سورة لقمان • بودكاست «من يدلني؟»',
            quran_verse: '﴿تِلْكَ آيَاتُ الْكِتَابِ الْحَكِيمِ * هُدًى وَرَحْمَةً لِّلْمُحْسِنِينَ﴾',
            summary_text: 'القرآن ليس مجرد معلومات نقرؤها، بل كتاب حكيم يرشدنا للقرار الصائب في كل لحظة، وهدى ورحمة للمحسنين الذين يجتهدون في الخير ويعودون سريعاً إلى الحق.',
            key_message: 'السؤال الحقيقي ليس فقط: "أنا حافظ كام آية؟" بل: "الآيات اللي أنا حافظها بتخليني أختار إيه لما أكون محتار؟"',
            audio_url: 'audio/podcast_ep1.mp3',
            audio_wav_url: 'audio/podcast_ep1.wav',
            duration: '2:51 دقيقة',
            scheduled_time: 'الأربعاء 5:00 م',
            status: 'completed',
            is_unlocked: true,
            meet_url: 'https://zoom.us/j/98264506630',
            quiz_id: 1001
        },
        {
            id: 922,
            block_number: 1,
            lecture_number: 2,
            title: 'الحلقة الثانية: «أذنك… وقلبك… وطريقك»',
            subtitle: 'سورة لقمان • بودكاست «من يدلني؟»',
            quran_verse: '﴿وَمِنَ النَّاسِ مَن يَشْتَرِي لَهْوَ الْحَدِيثِ لِيُضِلَّ عَن سَبِيلِ اللَّهِ﴾ • ﴿فَقَدِ اسْتَمْسَكَ بِالْعُرْوَةِ الْوُثْقَىٰ﴾',
            summary_text: 'حماية السمع والقلب من تريندات الشاشات ولهو الحديث، والاستمساك بالعروة الوثقى وهي طاعة الله الثابتة بدل التقليد الأعمى.',
            key_message: 'مش كل حاجة بتشدني تستحقني… ومش كل الناس ماشية في طريق يبقى لازم أمشي معاهم.',
            audio_url: 'audio/podcast_ep2.mp3',
            audio_wav_url: 'audio/podcast_ep2.wav',
            duration: '3:14 دقيقة',
            scheduled_time: 'الأربعاء 5:00 م',
            status: 'completed',
            is_unlocked: true,
            meet_url: 'https://zoom.us/j/98264506630',
            quiz_id: 1001
        },
        {
            id: 923,
            block_number: 1,
            lecture_number: 3,
            title: 'الحلقة الثالثة: «مين قالك؟»',
            subtitle: 'سورة لقمان • بودكاست «من يدلني؟»',
            quran_verse: '﴿خَلَقَ السَّمَاوَاتِ بِغَيْرِ عَمَدٍ تَرَوْنَهَا﴾ • ﴿هَٰذَا خَلْقُ اللَّهِ فَأَرُونِي مَاذَا خَلَقَ الَّذِينَ مِن دُونِهِ﴾',
            summary_text: 'قاعدة الأذكياء وطلب البرهان والحجة قبل التصديق، وقصة الطفيل بن عمرو وتدبر آيات خلق السماوات والأرض دون خوف من الشبهات.',
            key_message: 'مش كل فيديو جاب ملايين المشاهدات يبقى كلامه صح.. الحق يحتاج دليل وبرهان. قبل ما أصدق أسأل: مين قالك؟ وإيه الدليل؟',
            audio_url: 'audio/podcast_ep3.mp3',
            audio_wav_url: 'audio/podcast_ep3.wav',
            duration: '3:05 دقيقة',
            scheduled_time: 'الأربعاء 5:00 م',
            status: 'completed',
            is_unlocked: true,
            meet_url: 'https://zoom.us/j/98264506630',
            quiz_id: 1001
        },
        {
            id: 924,
            block_number: 1,
            lecture_number: 4,
            title: 'الحلقة الرابعة: «إيه اللي يخليك حكيم؟»',
            subtitle: 'سورة لقمان • بودكاست «من يدلني؟»',
            quran_verse: '﴿وَلَقَدْ آتَيْنَا لُقْمَانَ الْحِكْمَةَ أَنِ اشْكُرْ لِلَّهِ﴾ • ﴿وَوَصَّيْنَا الْإِنسَانَ بِوَالِدَيْهِ﴾',
            summary_text: 'الحكمة الحقيقية في التطبيق والعمل وشكر نعم الله وبر الوالدين، والتصرف بحكمة وهدوء وقت الغضب والاختبار الحقيقي.',
            key_message: 'الحكيم مش اللي يعرف كل حاجة.. الحكيم اللي يعرف الحق ويحاول يعمل بيه لما ييجي وقت الاختيار الصعب.',
            audio_url: 'audio/podcast_ep4.mp3',
            audio_wav_url: 'audio/podcast_ep4.wav',
            duration: '2:52 دقيقة',
            scheduled_time: 'الأربعاء 5:00 م',
            status: 'completed',
            is_unlocked: true,
            meet_url: 'https://zoom.us/j/98264506630',
            quiz_id: 1001
        }
    ]
};
window.COMPETITION_LECTURES_MAP = COMPETITION_LECTURES_MAP;

function formatAttendanceRate(present, absent) {
    const attended = Number(present) || 0;
    const total = attended + (Number(absent) || 0);
    return total > 0 ? Math.round(100 * attended / total) + '%' : '—';
}

async function loadSelectedCourseLectures() {
    if (!selectedCourseName) return;
    const requestedCourseName = selectedCourseName;
    
    try {
        let data = null;
        const currentCourseInfo = enrolledCoursesList.find(c => c.course_name === selectedCourseName) || enrolledCoursesList[0] || {};
        const remainingCredits = (currentCourseInfo.remaining_credits !== undefined) ? currentCourseInfo.remaining_credits : (currentCourseInfo.total_lectures_unlocked || 12);
        const accountCredits = currentCourseInfo.remaining_credits ?? window.currentStudentData?.student?.remaining_credits ?? 0;
        updateBottomMeetButtonState(accountCredits, requestedCourseName);

        if (COMPETITION_LECTURES_MAP && COMPETITION_LECTURES_MAP[selectedCourseName]) {
            const student = (window.currentStudentData && window.currentStudentData.student) || {};
            const stAge = (window.currentStudentAge !== undefined) ? window.currentStudentAge : (parseInt(student.age) || 9);
            const sName = student.name || '';
            const sCode = student.student_code || student.id || currentStudentId;
            const sExplicit = student.gender || student.parent_name;
            const gender = typeof guessStudentGender === 'function' ? guessStudentGender(sName, sExplicit, sCode) : 'f';

            const lecs = COMPETITION_LECTURES_MAP[selectedCourseName].map(l => {
                let sTime = l.scheduled_time;
                let meetUrl = l.meet_url;
                if (selectedCourseName.includes('التفسير')) {
                    if (gender === 'f') {
                        sTime = (stAge <= 10) ? 'الثلاثاء 8:30 م (بنات من 6 إلى 10 سنوات)' : 'الأربعاء 5:00 م (بنات 11 سنة فما فوق)';
                        meetUrl = (stAge <= 10) ? TUESDAY_GIRLS_TAFSIR_CONFIG.url : WEDNESDAY_TAFSIR_CONFIG.girls_10_and_up.url;
                    } else {
                        sTime = (stAge <= 10) ? 'الأربعاء 6:30 م (أولاد من 6 إلى 10 سنوات)' : 'الأحد 8:00 م (أولاد 11 سنة فما فوق)';
                        meetUrl = (stAge <= 10) ? WEDNESDAY_TAFSIR_CONFIG.boys_under_10.url : SUNDAY_TAFSIR_CONFIG.url;
                    }
                } else if (selectedCourseName.includes('التجويد') || selectedCourseName.includes('تجويد')) {
                    sTime = (stAge <= 10) ? 'الجمعة 2:00 م (من 6 إلى 10 سنوات)' : 'الجمعة 2:30 م (11 سنة فما فوق)';
                    meetUrl = 'https://zoom.us/j/98264506630';
                } else if (selectedCourseName.includes('الحديث')) {
                    if (gender === 'm') {
                        sTime = 'الإثنين 8:00 م (أولاد)';
                        meetUrl = (stAge < 10) ? MONDAY_HADITH_CONFIG.boys_under_10.url : MONDAY_HADITH_CONFIG.boys_10_and_up.url;
                    } else {
                        sTime = (stAge <= 10) ? 'الإثنين 6:30 م (بنات من 6 إلى 10 سنوات)' : 'الإثنين 7:30 م (بنات 11 سنة فما فوق)';
                        meetUrl = (stAge < 10) ? MONDAY_HADITH_CONFIG.girls_under_10.url : MONDAY_HADITH_CONFIG.girls_10_and_up.url;
                    }
                }
                return { ...l, scheduled_time: sTime, meet_url: meetUrl };
            });
            data = {
                course_name: selectedCourseName,
                total_lectures_unlocked: 4,
                unlocked_blocks: 1,
                remaining_credits: 4,
                renewal_count: 0,
                lectures: lecs
            };
        } else if (window.MonirDB && window.MonirDB.isConfigured()) {
            try {
                const sbLecs = await window.MonirDB.getCourseLectures(selectedCourseName);
                if (sbLecs && sbLecs.length > 0) {
                    data = {
                        course_name: selectedCourseName,
                        total_lectures_unlocked: remainingCredits,
                        unlocked_blocks: Math.ceil(remainingCredits / 4),
                        renewal_count: currentCourseInfo.renewal_count || 0,
                        remaining_credits: remainingCredits,
                        lectures: sbLecs.map(l => ({
                            ...l,
                            is_unlocked: (remainingCredits > 0 && l.lecture_number <= remainingCredits)
                        }))
                    };
                }
            } catch(e) {
                console.warn('[Supabase] Failed to fetch lectures directly, falling back:', e);
            }
        }

        if (!data) {
            try {
                const res = await fetch('/api/student/' + currentStudentId + '/courses/' + encodeURIComponent(selectedCourseName) + '/lectures');
                if (res.ok) data = await res.json();
            } catch(e) {}
        }

        if (!data) {
            data = {
                course_name: selectedCourseName,
                total_lectures_unlocked: remainingCredits,
                unlocked_blocks: Math.ceil(remainingCredits / 4),
                remaining_credits: remainingCredits,
                lectures: []
            };
        }
        
        if (requestedCourseName !== selectedCourseName) return;
        document.getElementById('selectedCourseTitle').innerText = 'جدول محاضرات: ' + (data.course_name || selectedCourseName);
        if (typeof renderUpcomingScheduleList === "function") renderUpcomingScheduleList();
        if (typeof renderCertificatesPanel === "function") renderCertificatesPanel();
        if (typeof renderDetailsPanel === "function") renderDetailsPanel();
        
        if (currentCourseInfo) {
            const present = Number(currentCourseInfo.present_count) || 0;
            const absent = Number(currentCourseInfo.absent_count) || 0;
            document.getElementById('presentCount').innerText = present;
            document.getElementById('absentCount').innerText = absent;
            document.getElementById('statAttendanceRate').textContent = formatAttendanceRate(present, absent);

            // Trigger 3rd Absence Warning Banner if absent_count >= 3
            const curAbsCount = (currentCourseInfo.absent_count !== undefined) ? Number(currentCourseInfo.absent_count) : 0;
            const absBanner = document.getElementById('absenceWarningBanner');
            if (absBanner) {
                if (curAbsCount >= 3) {
                    absBanner.classList.remove('hidden');
                    absBanner.classList.add('flex');
                    const titleEl = document.getElementById('absenceWarningTitle');
                    if (titleEl) {
                        titleEl.innerText = `تنبيه هام لولي الأمر: تسجيل ${curAbsCount} حصص غياب لطالبكم`;
                    }
                    const subEl = document.getElementById('absenceWarningSubtitle');
                    if (subEl) {
                        subEl.innerText = `تم تسجيل ${curAbsCount} حصص غياب. يُرجى مراجعة إدارة الأكاديمية فوراً لتسوية الموقف وترتيب تعويض الحصص لضمان عدم إيقاف الاشتراك.`;
                    }
                } else {
                    absBanner.classList.add('hidden');
                    absBanner.classList.remove('flex');
                }
            }
            document.getElementById('renewalCountBadge').innerText = currentCourseInfo.renewal_count > 0 
                ? currentCourseInfo.renewal_count + ' مرة' 
                : 'المرحلة الأولى';

            // Sync remaining credits KPI card and package widget in real-time
            const remVal = (currentCourseInfo.remaining_credits !== undefined) ? currentCourseInfo.remaining_credits : 0;
            const statRemEl = document.getElementById('statRemainingCredits');
            if (statRemEl) statRemEl.innerText = remVal;
            const goalRem = document.getElementById('goalRemainingCreditsDisplay');
            if (goalRem) goalRem.innerText = remVal;
            const goalBar = document.getElementById('goalProgressBar');
            if (goalBar) {
                const totPkg = Math.max(4, remVal);
                const pct = Math.min(100, Math.round((remVal / totPkg) * 100));
                goalBar.style.width = pct + '%';
            }
        }
        
        const cBadge = document.getElementById('paymobCourseNameBadge');
        if (cBadge) cBadge.innerText = data.course_name || selectedCourseName;
        const sInfo = document.getElementById('paymobStudentInfo');
        if (sInfo && document.getElementById('studentName')) {
            sInfo.innerText = document.getElementById('studentName').innerText + ' (' + (document.getElementById('studentCode') ? document.getElementById('studentCode').textContent : '') + ')';
        }

        // ════════════════════════════════════════════════
        // DYNAMIC BLOCK & ATTENDANCE CALCULATION
        // Total package = total_lectures_unlocked or (attendedCount + remaining_credits)
        // Attended lectures (1 .. attendedCount) are marked COMPLETED
        // Remaining lectures are scheduled & unlocked
        const rc = (currentCourseInfo.remaining_credits !== undefined) ? currentCourseInfo.remaining_credits : 0;
        const presentCount = (currentCourseInfo.present_count !== undefined) ? currentCourseInfo.present_count : 0;
        const absentCount = (currentCourseInfo.absent_count !== undefined) ? currentCourseInfo.absent_count : 0;
        const attendedCount = presentCount + absentCount;

        // Total package lectures to display in the block (e.g. 4 for monthly plan)
        let totalToShow = currentCourseInfo.total_lectures_unlocked || (attendedCount + rc);
        if (totalToShow < (attendedCount + rc)) {
            totalToShow = attendedCount + rc;
        }
        if (totalToShow < 1) totalToShow = Math.max(1, rc);
        const numBlocks = Math.ceil(totalToShow / 4);
        
        const durVal = currentCourseInfo.session_duration || '20';
        let durLabel = '20 دقيقة';
        const durNum = parseInt(durVal) || 20;
        durLabel = durNum + ' دقيقة';
        
        const subDays = currentCourseInfo.subscription_days || currentCourseInfo.days || 'الاثنين';
        const pastDates = calculateGroupPastDates(subDays, attendedCount);
        const upcomingDates = calculateGroupUpcomingDates(subDays, Math.max(1, totalToShow - attendedCount) + 4);
        const timeText = currentCourseInfo.lecture_time || '8:00 مساءً';
        const curGid = currentCourseInfo.group_id || (window.currentStudentData && window.currentStudentData.student && window.currentStudentData.student.group_id);
        const meetUrl = (typeof window !== 'undefined' && window.getGroupMeetUrl)
            ? window.getGroupMeetUrl(curGid, currentCourseInfo.teacher_id || currentCourseInfo.teacher_name)
            : (currentCourseInfo.google_meet_url || 'https://meet.google.com');

        // Build the full list of lectures (existing + generated)
        if (!data.lectures || !Array.isArray(data.lectures)) {
            data.lectures = [];
        }
        while (data.lectures.length < totalToShow) {
            const num = data.lectures.length + 1;
            data.lectures.push({
                id: 100 + num,
                lecture_number: num,
                block_number: Math.ceil(num / 4),
                title: 'المحاضرة ' + num,
                scheduled_time: '',
                is_unlocked: (rc > 0 && num <= attendedCount + rc),
                status: (num <= attendedCount) ? 'completed' : 'scheduled',
                google_meet_url: meetUrl
            });
        }

        const isCompTrack = (COMPETITION_LECTURES_MAP && !!COMPETITION_LECTURES_MAP[selectedCourseName]);

        // Assign dates, attendance status, and properties
        data.lectures.forEach((l, idx) => {
            const num = idx + 1;
            l.lecture_number = num;
            l.block_number = Math.ceil(num / 4);
            if (!isCompTrack || !l.title) {
                l.title = 'المحاضرة ' + num;
            }
            const isStrictTajweedSync = (selectedCourseName === 'مسار أحكام التجويد ومخارج الحروف' || selectedCourseName === 'أحكام التجويد ومخارج الحروف');
            if (isStrictTajweedSync) {
                l.google_meet_url = 'https://zoom.us/j/98264506630';
                l.meet_url = 'https://zoom.us/j/98264506630';
            } else {
                l.google_meet_url = meetUrl; // Always sync with official teacher/group Google Meet URL
            }

            const isAttended = (num <= attendedCount);
            const isUnlocked = isCompTrack ? true : ((rc > 0) && (num <= attendedCount + rc));
            l.is_unlocked = isUnlocked;

            if (isCompTrack) {
                l.status = l.status || 'completed';
            } else if (isAttended) {
                l.status = 'completed';
                l.attendance = {
                    status: (num <= presentCount ? 'present' : 'absent'),
                    duration_minutes: durNum
                };
            } else if (isUnlocked) {
                l.status = 'scheduled';
            } else {
                l.status = 'locked';
            }

            if (!isCompTrack) {
                let assignedDateObj = null;
                if (num <= attendedCount) {
                    // Completed lecture -> assigned from pastDates
                    assignedDateObj = pastDates[num - 1];
                } else {
                    // Scheduled / upcoming lecture -> assigned from upcomingDates starting from today
                    const upIdx = num - attendedCount - 1;
                    assignedDateObj = upcomingDates[upIdx];
                }

                if (assignedDateObj) {
                    let slotTime = timeText;
                    if (timeText && timeText.includes('|')) {
                        const parts = timeText.split('|').map(p => p.trim());
                        const match = parts.find(p => p.includes(assignedDateObj.dayName) || (assignedDateObj.dayName === 'الإثنين' && p.includes('الاثنين')));
                        if (match) {
                            slotTime = match.replace(/^(السبت|الأحد|الاحد|الإثنين|الاثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة)\s*/, '').trim();
                        }
                    }
                    l.scheduled_time = assignedDateObj.dateFormatted + ' • ' + slotTime + ' (' + durLabel + ')';
                } else {
                    l.scheduled_time = timeText + ' (' + durLabel + ')';
                }
            }
        });

        // Subtitle removed per user request
        const subtitleEl = document.getElementById('selectedCourseSubtitle');
        if (subtitleEl) {
            subtitleEl.innerText = '';
            subtitleEl.classList.add('hidden');
        }

        // Show/hide renewal banner
        const renBannerEl = document.getElementById('renewalBanner');
        const renTitle = document.getElementById('renewalBannerTitle');
        const renSub = document.getElementById('renewalBannerSubtitle');
        const hasActivePass = (typeof hasActiveSessionPassToday === 'function') ? hasActiveSessionPassToday(selectedCourseName) : false;

        if (renBannerEl) {
            if (rc <= 0 && hasActivePass) {
                renBannerEl.classList.remove('hidden');
                if (renTitle) renTitle.innerText = 'رصيدك الحالي (0) • جلسة اليوم نشطة ومتاحة حتى 12:00 منتصف الليل';
                if (renSub) renSub.innerText = 'يمكنك متابعة حصة اليوم والدخول مجاناً، ويُرجى تجديد الاشتراك لضمان استمرار الحصص القادمة.';
            } else if (rc <= 1) {
                renBannerEl.classList.remove('hidden');
                if (renTitle) renTitle.innerText = 'رصيدك على وشك الانتهاء — جدد الآن!';
                if (renSub) renSub.innerText = 'اختر الباقة المناسبة بضغطة زر وسيتم شحن الرصيد وفتح المحاضرات فوراً.';
            } else {
                renBannerEl.classList.add('hidden');
            }
        }

        // Clear old static blocks and render new dynamic blocks
        const lecSection = document.getElementById('block1Lectures') ? 
            document.getElementById('block1Lectures').parentElement : null;
        
        // Find the lectures section container
        const lecturesSection = document.querySelector('#lectureBlocksContainer') || 
            (() => {
                // Create new container if not found
                const b1 = document.getElementById('block1Lectures');
                if (b1) {
                    // Replace the old section with our new container
                    const newContainer = document.createElement('div');
                    newContainer.id = 'lectureBlocksContainer';
                    newContainer.className = 'space-y-5';
                    // Find the entire section and replace its dynamic content
                    const sectionEl = document.querySelector('section.space-y-4') || b1.closest('section');
                    if (sectionEl) {
                        // Keep the header, replace the dynamic content
                        const header = sectionEl.querySelector('div.flex.justify-between');
                        const renBanner = document.getElementById('renewalBanner');
                        sectionEl.innerHTML = '';
                        if (header) sectionEl.appendChild(header);
                        if (renBanner) sectionEl.appendChild(renBanner);
                        sectionEl.appendChild(newContainer);
                        return newContainer;
                    }
                }
                return null;
            })();

        // Find the best container to render into
        let renderTarget = document.getElementById('lectureBlocksContainer');
        if (!renderTarget) {
            // Fallback: clear and repurpose block1Lectures
            const b1El = document.getElementById('block1Lectures');
            const b2El = document.getElementById('block2Lectures');
            if (b1El) b1El.innerHTML = '';
            if (b2El) b2El.innerHTML = '';
        }

        if (renderTarget) {
            renderTarget.innerHTML = '';
        }

        // Determine today's date in local Cairo/browser time
        const now = new Date();
        const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
        const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        const todayDayName = dayNames[now.getDay()];
        const todayDateNum = now.getDate();
        const todayMonthName = monthNames[now.getMonth()];
        const todayDateStr = `${todayDateNum} ${todayMonthName}`; // e.g. "22 سبتمبر"

        // Helper to check if a lecture is scheduled for today (exact date, never next week's same weekday)
        const isLectureScheduledToday = (l) => {
            if (!l || !l.scheduled_time) return false;
            const st = String(l.scheduled_time).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
            if (st.includes(todayDateStr)) return true;
            const hasExactDayNum = new RegExp(`(?:^|\\D)${todayDateNum}(?:\\D|$)`).test(st);
            return st.includes(todayDayName) && hasExactDayNum && st.includes(todayMonthName);
        };

        // If any unlocked lecture is scheduled for today and not completed, it takes highest priority as due!
        const todayDueLecture = (rc > 0) ? data.lectures.find(l => l.is_unlocked && l.status !== 'completed' && isLectureScheduledToday(l)) : null;

        // Determine which lecture is currently due (today's lecture if matches, otherwise first unlocked lecture not completed)
        const dueLecture = (rc > 0)
            ? (todayDueLecture 
                || data.lectures.find(l => l.is_unlocked && l.status !== 'completed') 
                || data.lectures.find(l => l.is_unlocked) 
                || null)
            : null;
        const dueLectureNumber = dueLecture ? dueLecture.lecture_number : null;

        // Render each block
        for (let blockNum = 1; blockNum <= numBlocks; blockNum++) {
            const blockLectures = data.lectures.filter(l => l.block_number === blockNum);
            if (blockLectures.length === 0) continue;

            const blockStart = (blockNum - 1) * 4 + 1;
            const blockEnd = blockStart + blockLectures.length - 1;
            const allUnlocked = blockLectures.every(l => l.is_unlocked);
            const someUnlocked = blockLectures.some(l => l.is_unlocked);

            // Skip locked future stages if user only wants active/unlocked stages
            if (blockNum > 1 && !someUnlocked) continue;

            // Block header (accordion)
            let badgeText = '';
            let badgeClass = '';
            if (allUnlocked) {
                badgeText = 'مفعلة بالكامل';
                badgeClass = 'bg-emerald-500 text-white text-[10px] px-2.5 py-0.5 rounded-full font-bold';
            } else if (someUnlocked) {
                const unlockedCount = blockLectures.filter(l => l.is_unlocked).length;
                badgeText = unlockedCount + ' مفعلة • الباقي مقفل';
                badgeClass = 'bg-amber-400 text-slate-950 text-[10px] px-2.5 py-0.5 rounded-full font-black';
            } else {
                badgeText = 'مغلقة • تتطلب التجديد';
                badgeClass = 'bg-red-400 text-white text-[10px] px-2.5 py-0.5 rounded-full font-bold';
            }

            const arabicOrdinals = {
                1: 'المرحلة الأولى',
                2: 'المرحلة الثانية',
                3: 'المرحلة الثالثة',
                4: 'المرحلة الرابعة',
                5: 'المرحلة الخامسة',
                6: 'المرحلة السادسة'
            };
            const stageTitle = arabicOrdinals[blockNum] || `المرحلة ${blockNum}`;

            // Default: block 1 open, rest closed
            const isOpenByDefault = (blockNum === 1);

            // Accordion wrapper
            const accordionWrapper = document.createElement('div');
            accordionWrapper.className = 'rounded-xl overflow-hidden shadow-sm';

            const blockHeader = document.createElement('div');
            blockHeader.className = 'bg-[#1F274B] text-white px-4 py-3 flex items-center justify-between text-xs font-bold cursor-pointer select-none';
            blockHeader.innerHTML = `
                <div class="flex items-center gap-2.5 flex-wrap">
                    <span class="text-sm font-black">${stageTitle}</span>
                    <span class="${badgeClass}">${badgeText}</span>
                </div>
                <svg class="accordion-chevron w-4 h-4 transition-transform duration-300 flex-shrink-0 ${isOpenByDefault ? 'rotate-180' : ''}" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/>
                </svg>
            `;

            // Block lectures container
            const blockContainer = document.createElement('div');
            blockContainer.className = 'space-y-3 px-1 pt-2 pb-1 bg-transparent overflow-hidden transition-all duration-300';
            if (!isOpenByDefault) {
                blockContainer.style.maxHeight = '0px';
                blockContainer.style.paddingTop = '0';
                blockContainer.style.paddingBottom = '0';
            } else {
                blockContainer.style.maxHeight = '2000px';
            }

            blockLectures.forEach(l => {
                const isScheduledToday = isLectureScheduledToday(l);
                const isCurrentDue = (rc > 0) && (((l.lecture_number === dueLectureNumber && l.is_unlocked && l.status !== 'completed')) || (isScheduledToday && l.is_unlocked && l.status !== 'completed'));
                const card = renderLectureCard(l, isCurrentDue, isScheduledToday);
                blockContainer.appendChild(card);
            });

            // Toggle logic
            blockHeader.addEventListener('click', () => {
                const isOpen = blockContainer.style.maxHeight !== '0px';
                const chevron = blockHeader.querySelector('.accordion-chevron');
                if (isOpen) {
                    blockContainer.style.maxHeight = '0px';
                    blockContainer.style.paddingTop = '0';
                    blockContainer.style.paddingBottom = '0';
                    if (chevron) chevron.classList.remove('rotate-180');
                } else {
                    blockContainer.style.maxHeight = '2000px';
                    blockContainer.style.paddingTop = '';
                    blockContainer.style.paddingBottom = '';
                    if (chevron) chevron.classList.add('rotate-180');
                }
            });

            accordionWrapper.appendChild(blockHeader);
            accordionWrapper.appendChild(blockContainer);

            if (renderTarget) {
                renderTarget.appendChild(accordionWrapper);
            } else {
                // Fallback to old containers
                const b1El = document.getElementById('block1Lectures');
                const b2El = document.getElementById('block2Lectures');
                if (blockNum === 1 && b1El) {
                    b1El.before(blockHeader);
                    blockLectures.forEach(l => {
                        const isScheduledToday = isLectureScheduledToday(l);
                        const isCurrentDue = (rc > 0) && (((l.lecture_number === dueLectureNumber && l.is_unlocked && l.status !== 'completed')) || (isScheduledToday && l.is_unlocked && l.status !== 'completed'));
                        b1El.appendChild(renderLectureCard(l, isCurrentDue, isScheduledToday));
                    });
                } else if (b2El) {
                    b2El.before(blockHeader);
                    blockLectures.forEach(l => {
                        const isScheduledToday = isLectureScheduledToday(l);
                        const isCurrentDue = (rc > 0) && (((l.lecture_number === dueLectureNumber && l.is_unlocked && l.status !== 'completed')) || (isScheduledToday && l.is_unlocked && l.status !== 'completed'));
                        b2El.appendChild(renderLectureCard(l, isCurrentDue, isScheduledToday));
                    });
                }
            }
        }

        // Sync bottom bar action button state (locked vs enter meet)
        if (requestedCourseName === selectedCourseName) {
            updateBottomMeetButtonState(accountCredits, requestedCourseName);
        }

    } catch (err) {
        console.error("Error loading course lectures:", err);
    }
}





function renderLectureCard(l, isCurrentDue = false, isScheduledToday = false) {
    // Never mark a future-dated lecture as "today" (e.g. next week's Friday lecture)
    if (isScheduledToday && l && l.scheduled_date && typeof getMonirLocalDateStr === 'function') {
        const todayIso = getMonirLocalDateStr();
        const lecDateIso = String(l.scheduled_date).slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(lecDateIso) && lecDateIso !== todayIso) {
            isScheduledToday = false;
        }
    }
    const div = document.createElement('div');
    
    let statusBadge = '';
    let actionBtn = '';
    let cardClass = 'lecture-card p-4 rounded-xl border transition-all';

    const currentCourseInfo = (enrolledCoursesList && enrolledCoursesList.find(c => c.course_name === selectedCourseName)) || (enrolledCoursesList && enrolledCoursesList[0]) || {};
    const curStudent = (window.currentStudentData && window.currentStudentData.student) ? window.currentStudentData.student : {};
    const curGid = currentCourseInfo.group_id || curStudent.group_id;
    const rc = Math.max(
        (currentCourseInfo.remaining_credits !== undefined && currentCourseInfo.remaining_credits !== null) ? Number(currentCourseInfo.remaining_credits) : 0,
        (curStudent.remaining_credits !== undefined && curStudent.remaining_credits !== null) ? Number(curStudent.remaining_credits) : 0
    );
    const isStudentAdminPaused = isStudentAccountPaused(curStudent);
    const isCourseStopped = (['inactive', 'موقوف', 'غير نشط', 'frozen', 'paused', 'stopped', 'expired'].includes(String(currentCourseInfo.status || '').toLowerCase().trim()));
    const isStopped = isStudentAdminPaused || (rc <= 0 && isCourseStopped);

    const isStrictTajweedLec = (selectedCourseName === 'مسار أحكام التجويد ومخارج الحروف' || selectedCourseName === 'أحكام التجويد ومخارج الحروف' || (curGid && curGid === 'CMP-T01'));
    let meetLink = isStrictTajweedLec
        ? 'https://zoom.us/j/98264506630'
        : ((typeof window !== 'undefined' && window.getGroupMeetUrl) 
            ? window.getGroupMeetUrl(curGid, currentCourseInfo.teacher_id || currentCourseInfo.teacher_name, selectedCourseName) 
            : (currentCourseInfo.google_meet_url || 'https://meet.google.com'));

    // Extract Quran Progress (الورد وموضع التلاوة والحفظ والماضي)
    const legacyPlan = enrolledCoursesList.length <= 1 ? curStudent : {};
    let rawLectureSurah = (l.current_surah || currentCourseInfo.current_surah || legacyPlan.current_surah || '').trim();
    let rawLectureAya = l.current_aya || currentCourseInfo.current_aya || legacyPlan.current_aya || null;
    const sId = curStudent.id || currentStudentId;
    const sCode = curStudent.student_code;

    const plan = extractQuranPlan(rawLectureSurah, rawLectureAya, sId, sCode);

    let quranBadge = '';
    if (plan.hifz || plan.madi_qareeb) {
        quranBadge = `
            <div class="flex items-center gap-1.5 flex-wrap">
                ${plan.hifz ? `
                <span class="inline-flex items-center gap-1 text-[11px] font-black text-emerald-950 bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 rounded-md shadow-2xs">
                    <span>الورد:</span>
                    <strong>${plan.hifz}</strong>
                </span>` : ''}
                ${plan.madi_qareeb ? `
                <span class="inline-flex items-center gap-1 text-[10px] font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                    <span>الماضي:</span>
                    <span>${plan.madi_qareeb}</span>
                </span>` : ''}
            </div>
        `;
    } else if (isCurrentDue || isScheduledToday || l.status === 'live') {
        quranBadge = `
            <span class="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                <span>الورد: يُحدد بالحلقة</span>
            </span>
        `;
    }

    // The single video room button - only shown for current due lecture or live
    const meetBtn = `
        <div class="mt-3 pt-3 border-t border-emerald-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div class="flex items-center gap-2 w-full sm:w-auto">
                <button type="button" onclick="joinMeet(${l.id}, '${meetLink}')" class="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-extrabold px-5 py-3 rounded-xl text-xs sm:text-sm shadow-md transition cursor-pointer">
                    <span>دخول الحصة المباشرة (Google Meet)</span>
                </button>
            </div>
            <span class="text-[10px] sm:text-[11px] text-emerald-800 font-semibold bg-emerald-100/70 px-2.5 py-1 rounded-lg text-center sm:text-right">قاعة تفاعلية مباشرة مع المعلم</span>
        </div>
    `;
    
    const hasPassForLec = (typeof hasActiveSessionPassToday === 'function') ? hasActiveSessionPassToday(currentCourseInfo.course_name) : false;
    const isLockedForZeroOrUnl = (!l.is_unlocked || (rc <= 0 && !hasPassForLec) || isStopped) && (l.status !== 'completed');

    if (isLockedForZeroOrUnl) {
        cardClass += ' locked bg-slate-50/70 border-slate-200 opacity-80';
        statusBadge = (rc <= 0 && !hasPassForLec) 
            ? '<span class="badge-status bg-red-100 text-red-800 border border-red-200 text-[11px] font-bold">مغلقة • الرصيد (0) حصص</span>'
            : '<span class="badge-status badge-locked">مغلقة • تتطلب تجديد الاشتراك</span>';
        actionBtn = `
            <button onclick="openPaymobModal()" class="w-full bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-black text-xs py-3 rounded-xl transition flex items-center justify-center gap-1.5 shadow-sm cursor-pointer">
                <span>تجديد الاشتراك وشحن الحصص لفتح المحاضرة</span>
            </button>
        `;
    } else {
        if (rc <= 0 && hasPassForLec) {
            statusBadge = '<span class="badge-status bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold">جلسة اليوم نشطة • إعادة الدخول متاحة حتى 12:00</span>';
        }
        cardClass += ' unlocked';
        
        if (l.status === 'completed') {
            cardClass += ' bg-white border-slate-200';
            const isPresent = (l.attendance && l.attendance.status === 'present');
            const isAbsent = (l.attendance && l.attendance.status === 'absent');
            
            let attBadge = '';
            if (isPresent) {
                attBadge = '<span class="text-emerald-600 font-bold text-xs flex items-center gap-1"><span>تم تسجيل حضورك (' + (l.attendance.duration_minutes || 60) + ' دقيقة)</span></span>';
            } else if (isAbsent) {
                attBadge = '<span class="text-red-600 font-bold text-xs flex items-center gap-1"><span>لم يتم الحضور (غياب مسجل)</span></span>';
            } else {
                attBadge = '<span class="text-slate-600 font-medium text-xs">تمت المحاضرة</span>';
            }
                
            statusBadge = '<span class="badge-status badge-completed">مكتملة</span>';
            actionBtn = `
                <div class="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs space-y-1.5">
                    <div>${attBadge}</div>
                    ${(plan.hifz || plan.madi_qareeb) ? `
                        <div class="bg-emerald-50/60 p-2 rounded-lg border border-emerald-100 text-[11px] text-emerald-950">
                            <strong>الورد المنجز:</strong> ${plan.hifz || '—'} ${plan.madi_qareeb ? ` | <strong>مراجعة:</strong> ${plan.madi_qareeb}` : ''}
                        </div>
                    ` : ''}
                </div>
            `;
        } else if (l.status === 'postponed') {
            cardClass += ' bg-amber-50/40 border-amber-200';
            statusBadge = '<span class="badge-status badge-postponed">تم التأجيل لموعد جديد</span>';
            actionBtn = `
                <div class="bg-amber-50 p-2.5 rounded-xl border border-amber-200 text-xs text-amber-900">
                    <strong>الموعد الجديد:</strong> ${l.rescheduled_to || l.scheduled_time} <br>
                    <span class="text-[11px] text-amber-700">السبب: ${l.postpone_reason || 'تنسيق المواعيد'} • لا يتم احتساب أي غياب.</span>
                </div>
            `;
        } else if (isCurrentDue || isScheduledToday || l.status === 'live') {
            cardClass += ' border-2 border-emerald-500 bg-emerald-50/30 shadow-sm ring-2 ring-emerald-400/20';
            const badgeLabel = isScheduledToday ? 'موعدها اليوم • جاهزة للدخول' : 'الحصة الحالية • جاهزة للدخول';
            statusBadge = `
                <span class="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 text-[11px] font-extrabold px-3 py-1 rounded-full border border-emerald-300">
                    <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    ${badgeLabel}
                </span>
            `;

            const quranBox = (plan.hifz || plan.madi_qareeb || plan.madi_baeed) ? `
                <div class="bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border border-emerald-300/90 rounded-2xl p-3 text-xs mb-2.5 shadow-2xs space-y-2">
                    <div class="flex items-center justify-between flex-wrap gap-2 pb-1.5 border-b border-emerald-200/60">
                        <div class="flex items-center gap-1.5">
                            <strong class="text-xs font-black text-emerald-950">خطة الحفظ والمراجعة المقررة لهذه الحصة</strong>
                        </div>
                        <span class="text-[10px] font-bold text-emerald-800 bg-white/90 border border-emerald-200 px-2 py-0.5 rounded-full">مسار القرآن الكريم</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div class="bg-white/95 p-2 rounded-xl border border-emerald-200 shadow-2xs">
                            <span class="text-[10px] text-emerald-800 font-black block mb-0.5">الحفظ الجديد:</span>
                            <strong class="text-xs text-slate-900 block">${plan.hifz || 'يُحدد بالحلقة'}</strong>
                        </div>
                        <div class="bg-white/95 p-2 rounded-xl border border-blue-200 shadow-2xs">
                            <span class="text-[10px] text-blue-800 font-black block mb-0.5">الماضي القريب:</span>
                            <div class="text-xs text-slate-800 font-bold break-words leading-snug" title="${plan.madi_qareeb || ''}">${plan.madi_qareeb || '—'}</div>
                        </div>
                        <div class="bg-white/95 p-2 rounded-xl border border-purple-200 shadow-2xs">
                            <span class="text-[10px] text-purple-800 font-black block mb-0.5">الماضي البعيد:</span>
                            <div class="text-xs text-slate-800 font-bold break-words leading-snug" title="${plan.madi_baeed || ''}">${plan.madi_baeed || '—'}</div>
                        </div>
                    </div>
                    ${plan.notes ? `
                        <div class="text-[11px] text-emerald-950 bg-emerald-100/70 p-2 rounded-xl border border-emerald-200 font-medium flex items-start gap-1.5">
                            <div><strong>توجيهات المعلم:</strong> ${plan.notes}</div>
                        </div>
                    ` : ''}
                </div>
            ` : '';

            const subNotice = isScheduledToday 
                ? 'هذه هي المحاضرة المقررة اليوم في جدولك. يمكنك الدخول المباشر للقاعة الآن.'
                : 'هذه هي المحاضرة التي عليها الدور الآن في خطتك. يمكنك الدخول المباشر للقاعة.';

            actionBtn = `
                ${quranBox}
                <div class="bg-white p-3 rounded-xl border border-emerald-200 text-xs text-slate-700">
                    <div class="mb-1 font-bold text-slate-900">موعد الحصة: <strong class="text-emerald-700">${l.scheduled_time || 'حسب جدول المجموعة'}</strong></div>
                    <p class="text-[11px] text-slate-600">${subNotice}</p>
                </div>
                ${meetBtn}
            `;
        } else {
            cardClass += ' bg-white border-slate-200';
            statusBadge = '<span class="badge-status bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-medium">مجدولة • قادمة</span>';
            actionBtn = `
                <div class="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600">
                    <div class="mb-1 font-bold text-slate-800">موعد المحاضرة: <strong class="text-indigo-800">${l.scheduled_time || 'حسب جدول المجموعة'}</strong></div>
                    <div class="text-[11px] text-slate-500 flex items-center gap-1.5 mt-1 font-medium">
                        <svg class="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                        <span>موعد الحصة القادمة حسب جدولك</span>
                    </div>
                </div>
                ${meetBtn}
            `;
        }
    }
    
    const audioSummaryBox = l.audio_url ? `
        <div class="my-2.5 bg-gradient-to-r from-emerald-50 via-teal-50/80 to-cyan-50 border border-emerald-200/90 p-3.5 sm:p-4 rounded-2xl space-y-2.5 text-right shadow-2xs">
            <div class="flex items-center justify-between gap-2 flex-wrap pb-1 border-b border-emerald-200/50">
                <div class="flex items-center gap-1.5">
                    <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <strong class="text-xs sm:text-sm font-black text-emerald-950">ملخص الحلقة والريكورد الصوتي</strong>
                    <span class="text-[10px] font-bold text-emerald-800 bg-white border border-emerald-200 px-2 py-0.5 rounded-md">بودكاست «من يدلني؟»</span>
                </div>
                <span class="text-[10px] font-mono font-black text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">${l.duration || 'استماع'}</span>
            </div>
            ${l.quran_verse ? `
                <div class="text-xs sm:text-sm font-serif font-bold text-amber-950 bg-amber-50/90 border border-amber-200 p-2.5 rounded-xl text-center leading-relaxed">
                    ${l.quran_verse}
                </div>
            ` : ''}
            <p class="text-[11px] sm:text-xs text-slate-700 leading-relaxed font-medium">
                ${l.summary_text || ''}
            </p>
            ${l.key_message ? `
                <div class="text-[10px] sm:text-[11px] text-emerald-950 bg-white/90 border border-emerald-200/70 p-2.5 rounded-xl font-bold flex items-start gap-1.5">
                    <span class="text-emerald-700 shrink-0 font-black"> رسالة الحلقة:</span>
                    <span>${l.key_message}</span>
                </div>
            ` : ''}
            <div class="pt-1">
                <audio controls class="w-full h-10 rounded-xl" style="accent-color: #059669;" preload="none">
                    <source src="${l.audio_url}" type="audio/mpeg">
                    ${l.audio_wav_url ? `<source src="${l.audio_wav_url}" type="audio/wav">` : ''}
                    متصفحك لا يدعم مشغل الصوت المدمج.
                </audio>
            </div>
            <div class="flex items-center justify-between gap-2 pt-1 flex-wrap">
                <a href="podcast.html" class="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-800 hover:text-emerald-900 bg-white hover:bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 transition shadow-2xs">
                    <span>مكتبة البودكاست الكاملة ↗</span>
                </a>
                ${l.quiz_id ? `
                    <button type="button" onclick="openQuizModalForId(${l.quiz_id})" class="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 rounded-xl transition shadow-2xs cursor-pointer active:scale-95">
                        <span>حل أسئلة وتدريب الحلقة</span>
                    </button>
                ` : ''}
            </div>
        </div>
    ` : '';

    div.className = cardClass;
    div.innerHTML = `
        <div class="flex justify-between items-start mb-2 gap-2">
            <div>
                <div class="flex items-center gap-2 flex-wrap mb-1">
                    <span class="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">حصة #${l.lecture_number}</span>
                    ${quranBadge}
                </div>
                <h4 class="font-extrabold text-sm text-slate-900 mt-0.5">${l.title}</h4>
            </div>
            <div>${statusBadge}</div>
        </div>
        ${audioSummaryBox}
        <div class="mt-2">
            ${actionBtn}
        </div>
    `;
    return div;
}

function getMonirLocalDateStr(now = new Date()) {
    try {
        const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' });
        return formatter.format(now);
    } catch(e) {
        const d = now;
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
}

function hasActiveSessionPassToday(courseName = selectedCourseName) {
    return confirmedClassroomPasses.get(courseName) === getMonirLocalDateStr();
}

function isStudentAccountPaused(student) {
    const pausedStatuses = ['inactive', 'موقوف', 'غير نشط', 'frozen', 'paused', 'stopped', 'expired'];
    return pausedStatuses.includes(String(student.status || student.account_status || '').trim().toLowerCase());
}

function renderStudentNextSession(student, courseName, isReentry) {
    const summary = document.getElementById('studentNextSession');
    if (!summary) return;
    const course = enrolledCoursesList.find(item => item.course_name === courseName)
        || enrolledCoursesList[0] || student;
    const title = course.course_name || course.name;
    summary.hidden = !title;
    if (!title) return;

    const headingEl = document.getElementById('studentNextSessionHeading');
    if (headingEl) headingEl.textContent = isReentry ? 'حصة النهارده' : 'الحصة الجاية';
    const date = getUpcomingCourseDate(course.subscription_days, course.lecture_time);
    const courseEl = document.getElementById('studentNextSessionCourse');
    if (courseEl) courseEl.textContent = title;
    const timeEl = document.getElementById('studentNextSessionTime');
    if (timeEl) timeEl.textContent = isReentry
        ? 'تقدر ترجع للحصة من غير خصم حصة إضافية.'
        : [date || 'اليوم غير محدد', course.lecture_time || 'الساعة تُحدد مع المعلم'].join(' · ');
}

function updateBottomMeetButtonState(rc, courseName) {
    const btn = document.getElementById('bottomNavMeetBtn');
    const icon = document.getElementById('bottomNavMeetIcon');
    const label = document.getElementById('bottomNavMeetLabel');
    if (!btn) return;

    const student = window.currentStudentData?.student;
    if (!student) return;
    const paused = isStudentAccountPaused(student);
    const goalBadge = document.getElementById('goalSubscriptionBadge');
    if (goalBadge) {
        goalBadge.textContent = paused ? 'موقوف مؤقتاً' : 'ساري';
        goalBadge.className = paused
            ? 'bg-red-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full'
            : 'bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full';
    }
    const detailsStatus = document.getElementById('detailsAccountStatus');
    if (detailsStatus) {
        detailsStatus.textContent = paused ? 'موقوف مؤقتاً' : 'نشط وساري';
        detailsStatus.className = paused
            ? 'text-sm font-bold text-red-700 block'
            : 'text-sm font-bold text-emerald-700 block';
    }
    const noCredits = Number(rc) <= 0;
    const hasActivePass = noCredits && hasActiveSessionPassToday(courseName);
    renderStudentNextSession(student, courseName, !paused && hasActivePass);
    const status = paused ? 'paused' : noCredits ? 'empty' : 'active';
    const statusText = {
        paused: 'الحساب موقوف',
        empty: 'انتهى رصيد الحصص',
        active: 'الاشتراك نشط',
    }[status];
    for (const id of ['accountStatusBadge', 'goalAccountStatus', 'detailsAccountStatus']) {
        const statusLabel = document.getElementById(id);
        if (!statusLabel) continue;
        statusLabel.textContent = statusText;
        statusLabel.dataset.status = status;
    }

    const packageAction = document.getElementById('goalAccountAction');
    if (packageAction) {
        packageAction.disabled = false;
        packageAction.onclick = paused ? openSupportModal : () => openPaymobModal();
        const actionLabel = document.getElementById('goalAccountActionLabel');
        if (actionLabel) actionLabel.textContent = paused ? 'تواصل مع الدعم' : 'تجديد الباقة';
        const msgEl = document.getElementById('goalAccountMessage');
        if (msgEl) msgEl.textContent = paused
            ? 'تواصل مع الدعم لمعرفة خطوات إعادة تفعيل الحساب.'
            : hasActivePass
                ? 'تقدر ترجع لحصة اليوم من غير خصم حصة إضافية.'
                : 'تقدر تجدّد الباقة لإضافة حصص لرصيدك.';
    }
    document.getElementById('studentProfileRenewBtn')?.classList.toggle('hidden', paused || (noCredits && !hasActivePass));

    btn.disabled = false;
    if (paused) {
        btn.className = "flex items-center justify-center bg-red-50 text-red-800 border border-red-200 rounded-xl px-3 cursor-pointer";
        btn.onclick = openSupportModal;
        if (icon) icon.innerHTML = '<svg class="w-4 h-4"><use href="#user"/></svg>';
        if (label) label.textContent = 'تواصل مع الدعم';
        btn.removeAttribute('title');
    } else if (noCredits && !hasActivePass) {
        btn.className = "flex-1 flex flex-col items-center justify-center gap-0.5 text-amber-700 active:scale-95 py-1 px-1 bg-amber-50 border border-amber-300 rounded-xl transition shadow-xs cursor-pointer";
        btn.onclick = () => { if (typeof openPaymobModal === 'function') openPaymobModal(); };
        if (icon) icon.innerHTML = '<svg class="w-4 h-4"><use href="#award"/></svg>';
        if (label) label.textContent = 'تجديد الباقة';
        btn.removeAttribute('title');
    } else if (hasActivePass) {
        btn.className = "flex-1 flex flex-col items-center justify-center gap-0.5 text-emerald-900 active:scale-95 py-1 px-1 bg-emerald-100 border-2 border-emerald-500 rounded-xl transition shadow-xs cursor-pointer ring-2 ring-emerald-300/60";
        btn.onclick = () => { joinNextDueMeet(); };
        if (icon) icon.innerHTML = '<svg class="w-4 h-4 text-emerald-700 animate-pulse"><use href="#clock"/></svg>';
        if (label) label.innerHTML = '<span class="font-black text-emerald-950">إعادة الدخول (ساري)</span>';
        btn.title = "تم خصم الحصة مسبقاً لهذا اليوم • إعادة الدخول متاحة بدون خصم حتى 12:00 منتصف الليل";
    } else {
        btn.className = "flex-1 flex flex-col items-center justify-center gap-0.5 text-emerald-700 active:scale-95 py-1 px-1 bg-emerald-50 border border-emerald-300/80 rounded-xl transition shadow-xs cursor-pointer";
        btn.onclick = () => { joinNextDueMeet(); };
        if (icon) icon.innerHTML = '<svg class="w-4 h-4"><use href="#clock"/></svg>';
        if (label) label.innerText = 'دخول الحصة';
        btn.removeAttribute('title');
    }
}


// ═══════════════════════════════════════════════════════════
// SMART CLASSROOM ENTRY AUDIT SYSTEM (توثيق دخول القاعة الذكية)
// ═══════════════════════════════════════════════════════════
let pendingClassroomTarget = null;

function requestClassroomJoin(targetUrl, courseName) {
    if (classroomEntryPending) return;
    let room;
    try {
        const normalizedTarget = /^http:\/\//i.test(String(targetUrl || '').trim())
            ? String(targetUrl).trim().replace(/^http:\/\//i, 'https://')
            : targetUrl;
        room = new URL(normalizedTarget);
        if (room.protocol !== 'https:' || room.username || room.password) throw new Error('Invalid classroom URL');
    } catch {
        alert('رابط القاعة غير متاح. تواصل مع الدعم.');
        return;
    }

    const modal = document.getElementById('confirmClassroomEntryModal');
    if (!modal) return;
    pendingClassroomTarget = {
        url: room.href,
        courseName: courseName || selectedCourseName || 'حلقة القرآن الكريم والتدبر'
    };
    const student = window.currentStudentData?.student;
    document.getElementById('confirmClassroomCourseName').textContent = pendingClassroomTarget.courseName;
    document.getElementById('confirmClassroomStudentName').textContent = 'الطالب: ' + (student?.name || 'طالب الأكاديمية');
    const returning = hasActiveSessionPassToday(pendingClassroomTarget.courseName);
    document.getElementById('confirmClassroomExplanation').textContent = returning
        ? 'فيه تسجيل للحصة النهارده. يمكنك إعادة فتح القاعة من غير خصم إضافي.'
        : 'أكد تسجيل الحصة لعرض رابط القاعة. التسجيل لأول مرة اليوم يخصم حصة واحدة من رصيد المسار.';
    document.getElementById('classroomEntryStatus').textContent = '';
    document.getElementById('classroomJoinOptions').classList.add('hidden');
    document.getElementById('classroomLinkFallback').classList.add('hidden');
    document.getElementById('classroomMeetHelp').classList.toggle('hidden', room.hostname !== 'meet.google.com');
    document.getElementById('classroomJoinLink').removeAttribute('href');

    const sibBox = document.getElementById('classroomSiblingsBox');
    const sibList = document.getElementById('classroomSiblingsList');
    if (sibBox) sibBox.classList.add('hidden');
    if (sibList) sibList.innerHTML = '';
    pendingClassroomTarget.siblings = [];
    pendingClassroomTarget.siblingsReadyPromise = loadSameGroupSiblingsForEntry(student, pendingClassroomTarget);

    const proceed = document.getElementById('confirmClassroomProceedBtn');
    proceed.textContent = returning ? 'متابعة بدون خصم إضافي' : 'تأكيد تسجيل الحصة';
    proceed.classList.remove('hidden');
    modal.classList.remove('hidden');
    proceed.focus();
}

function closeConfirmClassroomEntryModal() {
    document.getElementById('confirmClassroomEntryModal')?.classList.add('hidden');
    pendingClassroomTarget = null;
}

async function loadSameGroupSiblingsForEntry(student, targetObj) {
    try {
        if (!student?.id || !window.MonirDB?.isConfigured()) return;
        const rawPhone = String(student.parent_phone || student.phone || '').replace(/\D/g, '');
        if (rawPhone.length < 9) return;
        const phoneTail = rawPhone.slice(-10);

        const allEnrs = [
            ...(Array.isArray(enrolledCoursesList) ? enrolledCoursesList : []),
            ...(Array.isArray(window.currentStudentData?.enrolled_courses) ? window.currentStudentData.enrolled_courses : [])
        ];
        const matchedCourse = allEnrs.find(c => c.course_name === targetObj.courseName) || allEnrs[0];
        const groupId = String(matchedCourse?.group_id || student.group_id || '').trim();
        if (!groupId || groupId.startsWith('CMP-') || groupId === '—') return;

        const client = window.MonirDB.getClient();
        const { data: groupEnrs, error } = await client
            .from('enrollments')
            .select('id, student_id, course_name, group_id, remaining_credits, status, students(id, name, student_code, parent_phone, phone, status)')
            .eq('group_id', groupId);
        if (error || !Array.isArray(groupEnrs) || groupEnrs.length <= 1) return;

        const siblings = [];
        const seenIds = new Set([Number(student.id)]);
        for (const enr of groupEnrs) {
            const st = enr.students;
            if (!st || !st.id || seenIds.has(Number(st.id))) continue;
            if (String(st.status || '').toLowerCase() !== 'active') continue;
            const sPhone = String(st.parent_phone || st.phone || '').replace(/\D/g, '');
            if (sPhone.length < 9 || sPhone.slice(-10) !== phoneTail) continue;
            seenIds.add(Number(st.id));
            siblings.push({
                id: Number(st.id),
                name: st.name || ('طالب #' + st.id),
                student_code: st.student_code || '',
                course_name: enr.course_name || targetObj.courseName,
                remaining_credits: Number(enr.remaining_credits || 0),
                already_today: false
            });
        }
        if (!siblings.length || pendingClassroomTarget !== targetObj) return;

        // Check if any sibling already attended today
        const todayStr = getMonirLocalDateStr();
        const dayStart = new Date(`${todayStr}T00:00:00+02:00`).toISOString();
        const dayEnd = new Date(`${todayStr}T23:59:59+02:00`).toISOString();
        const { data: attRows } = await client
            .from('attendance')
            .select('student_id, status')
            .in('student_id', siblings.map(s => s.id))
            .gte('joined_at', dayStart)
            .lte('joined_at', dayEnd);
        const attendedSet = new Set((attRows || []).filter(r => ['present', 'attended', 'late'].includes(r.status)).map(r => Number(r.student_id)));
        siblings.forEach(s => { s.already_today = attendedSet.has(s.id); });

        if (pendingClassroomTarget !== targetObj) return;
        targetObj.siblings = siblings;

        const sibBox = document.getElementById('classroomSiblingsBox');
        const sibList = document.getElementById('classroomSiblingsList');
        if (!sibBox || !sibList) return;

        const escSib = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        sibList.innerHTML = siblings.map(s => {
            const disabled = s.already_today || s.remaining_credits <= 0;
            const note = s.already_today
                ? '<span class="text-emerald-700 font-bold">(تم تسجيل حضوره اليوم بالفعل)</span>'
                : s.remaining_credits <= 0
                    ? '<span class="text-red-700 font-bold">(الرصيد 0 — يحتاج تجديد)</span>'
                    : `<span class="text-slate-600">(الرصيد المتبقي: <strong>${s.remaining_credits}</strong>)</span>`;
            return `
                <label class="flex items-center gap-2 p-2 rounded-lg border ${disabled ? 'bg-slate-100 border-slate-200 opacity-75' : 'bg-white border-indigo-300 hover:border-indigo-500 cursor-pointer'}">
                    <input type="checkbox" class="classroom-sibling-checkbox w-4 h-4 accent-indigo-600 rounded" value="${s.id}" ${disabled ? 'disabled' : 'checked'}>
                    <span class="text-xs font-bold text-slate-900">${escSib(s.name)}</span>
                    <span class="text-[11px]">${note}</span>
                </label>
            `;
        }).join('');
        sibBox.classList.remove('hidden');
    } catch (e) {
        console.warn('[loadSameGroupSiblingsForEntry]', e);
    }
}

async function proceedClassroomEntry() {
    const target = pendingClassroomTarget;
    const student = window.currentStudentData?.student;
    if (!target || classroomEntryPending || !student?.id || isStudentAccountPaused(student)) return;

    const proceed = document.getElementById('confirmClassroomProceedBtn');
    const status = document.getElementById('classroomEntryStatus');
    classroomEntryPending = true;
    proceed.disabled = true;
    status.textContent = 'جاري تأكيد تسجيل الحصة…';
    try {
        if (!window.MonirDB?.isConfigured()) throw new Error('Attendance service unavailable');
        const client = window.MonirDB.getClient();
        const invokeEntryRpc = async (courseNameToUse) => {
            return window.MonirDB.requiresAttendanceAuth?.()
                ? await client.rpc('student_portal_classroom_entry', { p_course_name: courseNameToUse })
                : await client.rpc('record_student_classroom_entry', { p_student_id: student.id, p_course_name: courseNameToUse });
        };

        let resolvedCourseName = target.courseName;
        let { data, error } = await invokeEntryRpc(resolvedCourseName);

        // Fallback: if local/seed course_name (e.g. schedule string like "السبت و الثلاثاء 8") didn't match DB enrollments.course_name,
        // fetch the student's real enrollment course_name from Supabase and retry automatically!
        if ((error || !data) && !String(error?.message || '').includes('No remaining credits') && !String(error?.message || '').includes('already recorded')) {
            try {
                const { data: realEnrs } = await client
                    .from('enrollments')
                    .select('id, course_name, group_id, remaining_credits')
                    .eq('student_id', student.id);
                if (Array.isArray(realEnrs) && realEnrs.length > 0) {
                    const wantsCourse = String(target.courseName || '').includes('صلاة') || String(target.courseName || '').includes('كورس');
                    const picked = wantsCourse
                        ? (realEnrs.find(e => String(e.course_name || '').includes('صلاة') || /^C/i.test(String(e.group_id || ''))) || realEnrs[0])
                        : (realEnrs.find(e => String(e.course_name || '').includes('قرآن') || /^G/i.test(String(e.group_id || ''))) || realEnrs[0]);
                    if (picked && picked.course_name && picked.course_name !== resolvedCourseName) {
                        resolvedCourseName = picked.course_name;
                        const retryRes = await invokeEntryRpc(resolvedCourseName);
                        data = retryRes.data;
                        error = retryRes.error;
                    }
                }
            } catch (resolveErr) {
                console.warn('[Student attendance course_name fallback]', resolveErr);
            }
        }

        if (error || !data) throw error || new Error('Attendance was not confirmed');
        if (window.currentStudentData?.student?.id !== student.id) return;

        confirmedClassroomPasses.set(target.courseName, getMonirLocalDateStr());
        confirmedClassroomPasses.set(resolvedCourseName, getMonirLocalDateStr());
        const balance = data.remaining_credits;
        if (Number.isInteger(balance) && balance >= 0) {
            for (const courses of [enrolledCoursesList, window.currentStudentData.enrolled_courses || []]) {
                for (const course of courses) {
                    if (course.course_name !== target.courseName) continue;
                    course.remaining_credits = balance;
                    if (Number.isInteger(data.present_count)) course.present_count = data.present_count;
                }
            }
            const activeCourse = selectedCourseName || enrolledCoursesList[0]?.course_name;
            if (activeCourse === target.courseName) {
                for (const id of ['statRemainingCredits', 'goalRemainingCreditsDisplay']) {
                    const field = document.getElementById(id);
                    if (field) field.textContent = balance;
                }
            }
            renderEnrolledCoursesTabs(getFilteredCoursesList());
        }

        if (pendingClassroomTarget !== target) return;

        // Wait for siblings lookup to finish if user clicked Proceed very fast
        if (target.siblingsReadyPromise) {
            try { await target.siblingsReadyPromise; } catch (e) {}
        }

        // Also record attendance & deduct 1 credit for any checked siblings attending from the same device
        const siblingResults = [];
        const checkedSibIds = Array.from(document.querySelectorAll('#classroomSiblingsList .classroom-sibling-checkbox:checked'))
            .map(el => Number(el.value))
            .filter(Boolean);
        if (checkedSibIds.length > 0 && Array.isArray(target.siblings)) {
            for (const sibId of checkedSibIds) {
                const sib = target.siblings.find(s => s.id === sibId);
                if (!sib || sib.already_today) continue;
                try {
                    const sibRes = await client.rpc('record_student_classroom_entry', {
                        p_student_id: sib.id,
                        p_course_name: sib.course_name
                    });
                    if (!sibRes.error && sibRes.data) {
                        const sbBal = sibRes.data.remaining_credits;
                        siblingResults.push(Number.isInteger(sbBal) ? `${sib.name} (المتبقي: ${sbBal})` : sib.name);
                    } else {
                        siblingResults.push(`${sib.name} (تعذّر التسجيل)`);
                    }
                } catch (sibErr) {
                    console.warn('[Sibling classroom entry]', sibErr);
                    siblingResults.push(`${sib.name} (تعذّر التسجيل)`);
                }
            }
        }

        const link = document.getElementById('classroomJoinLink');
        link.href = target.url;
        const sibSuffix = siblingResults.length > 0 ? ` · تم تسجيل حضور الإخوة: ${siblingResults.join('، ')}.` : '';
        status.textContent = (Number.isInteger(balance)
            ? `تم تسجيل الحصة بنجاح. الرصيد المتبقي في المسار: ${balance}.`
            : 'تم تسجيل الحصة بنجاح.') + sibSuffix + ' اضغط "فتح القاعة" إذا لم تفتح تلقائياً.';
        document.getElementById('classroomSiblingsBox')?.classList.add('hidden');
        proceed.classList.add('hidden');
        document.getElementById('classroomJoinOptions').classList.remove('hidden');
        link.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        link.focus();
        // Auto-open the classroom immediately so students enter without extra clicks (link stays visible as fallback)
        try { window.open(target.url, '_blank', 'noopener,noreferrer'); } catch (openErr) {}
    } catch (error) {
        console.warn('[Student attendance]', error);
        const errMsg = String(error?.message || error || '');
        const alreadyRecorded = errMsg.includes('Attendance already recorded') || errMsg.includes('already recorded');
        if (pendingClassroomTarget === target) {
            if (alreadyRecorded) {
                // Allow student to enter their compensation / re-entry session without being locked out
                const link = document.getElementById('classroomJoinLink');
                link.href = target.url;
                status.textContent = 'يوجد رصد سابق لهذا اليوم — يمكنك فتح رابط القاعة للانضمام للحصة الآن.';
                proceed.classList.add('hidden');
                document.getElementById('classroomJoinOptions').classList.remove('hidden');
                link.focus();
                try { window.open(target.url, '_blank', 'noopener,noreferrer'); } catch (openErr) {}
            } else if (errMsg.includes('No remaining credits')) {
                status.textContent = 'عفواً، رصيد الحصص لهذا المسار هو 0. يرجى تجديد الاشتراك للمتابعة.';
            } else {
                status.textContent = 'تعذّر تأكيد الحصة تلقائياً. حاول مرة أخرى أو تواصل مع الدعم.';
            }
        }
    } finally {
        classroomEntryPending = false;
        proceed.disabled = false;
    }
}

async function copyConfirmedClassroomLink() {
    const link = document.getElementById('classroomJoinLink');
    const url = link.getAttribute('href');
    if (!url) return;
    const fallback = document.getElementById('classroomLinkFallback');
    try {
        await navigator.clipboard.writeText(url);
        fallback.classList.add('hidden');
        document.getElementById('classroomEntryStatus').textContent = 'تم نسخ رابط القاعة.';
    } catch {
        fallback.value = url;
        fallback.classList.remove('hidden');
        fallback.select();
        document.getElementById('classroomEntryStatus').textContent = 'انسخ الرابط من الحقل الظاهر.';
    }
}

function joinMeet(lectureId, meetUrl, explicitCourseName = null) {
    const activeCourseName = explicitCourseName || (typeof selectedCourseName !== 'undefined' && selectedCourseName) || 'مسار القرآن الكريم والتدبر';
    if (explicitCourseName && typeof selectedCourseName !== 'undefined') {
        selectedCourseName = explicitCourseName;
    }

    // Strict Competition Track check FIRST (Tajweed, Hadith, Tafsir — ALWAYS Free, NEVER deduct credits, open directly!)
    const curCourseInfoForJoin = (enrolledCoursesList && enrolledCoursesList.find(c => c.course_name === activeCourseName)) || (enrolledCoursesList && enrolledCoursesList[0]) || {};
    const curGidForJoin = curCourseInfoForJoin.group_id || '';
    const isCompTrackContext = (
        (meetUrl && (meetUrl.includes('CMP-') || meetUrl.includes('98264506630') || meetUrl.includes('99924246069') || meetUrl.includes('che-nnub-mxf'))) ||
        String(curGidForJoin).startsWith('CMP-') ||
        (curCourseInfoForJoin && curCourseInfoForJoin.track_name === 'competition') ||
        (typeof currentPortalTrack !== 'undefined' && currentPortalTrack === 'competition') ||
        (activeCourseName && (activeCourseName.includes('الحديث') || activeCourseName.includes('التجويد') || activeCourseName.includes('التفسير والتدبر') || activeCourseName.includes('المسار التنافسي')))
    );

    if (isCompTrackContext) {
        let compTarget = meetUrl;
        if (!compTarget || compTarget.includes('meet.jit.si') || compTarget === 'https://meet.google.com') {
            if (curCourseInfoForJoin && curCourseInfoForJoin.google_meet_url && !curCourseInfoForJoin.google_meet_url.includes('meet.jit.si')) {
                compTarget = curCourseInfoForJoin.google_meet_url;
            } else if (typeof window !== 'undefined' && window.getGroupMeetUrl) {
                compTarget = window.getGroupMeetUrl(curGidForJoin || 'CMP-H01', curCourseInfoForJoin.teacher_id, activeCourseName);
            } else {
                compTarget = 'https://zoom.us/j/98264506630';
            }
        }
        // Free competition broadcast — open directly without credit deduction RPC!
        const opened = window.open(compTarget, '_blank', 'noopener,noreferrer');
        if (!opened) {
            window.location.href = compTarget;
        }
        return;
    }

    // If meetUrl is an official Google Meet link for a paid circle, confirm attendance first
    if (meetUrl && meetUrl.includes('meet.google.com')) {
        requestClassroomJoin(meetUrl, activeCourseName, lectureId);
        return;
    }
    const curCourse = (enrolledCoursesList && enrolledCoursesList.find(c => c.course_name === selectedCourseName)) || (enrolledCoursesList && enrolledCoursesList[0]) || {};
    const curStudent = (window.currentStudentData && window.currentStudentData.student) ? window.currentStudentData.student : {};
    const rc = Math.max(
        (curCourse.remaining_credits !== undefined && curCourse.remaining_credits !== null) ? Number(curCourse.remaining_credits) : 0,
        (curStudent.remaining_credits !== undefined && curStudent.remaining_credits !== null) ? Number(curStudent.remaining_credits) : 0
    );
    const isStudentAdminPaused = isStudentAccountPaused(curStudent);
    const hasActivePass = (typeof hasActiveSessionPassToday === 'function') ? hasActiveSessionPassToday(curCourse.course_name) : false;
    const isStopped = isStudentAdminPaused || (rc <= 0 && !hasActivePass);

    if (isStudentAdminPaused) {
        const pausedMsg = 'عفواً، حساب الطالب موقوف حالياً من قبل الإدارة. يرجى التواصل مع إدارة الأكاديمية لإعادة تفعيل الحساب.';
        if (window.MonirPopup && window.MonirPopup.alert) {
            window.MonirPopup.alert(pausedMsg, 'الحساب موقوف');
        } else {
            alert(pausedMsg);
        }
        return;
    }

    if (rc <= 0 && !hasActivePass) {
        if (isStudentAdminPaused) {
            const pausedMsg = 'عفواً، حساب الطالب موقوف حالياً من قبل الإدارة. يرجى التواصل مع إدارة الأكاديمية لإعادة تفعيل الحساب.';
            if (window.MonirPopup && window.MonirPopup.alert) {
                window.MonirPopup.alert(pausedMsg, 'الحساب موقوف');
            } else {
                alert(pausedMsg);
            }
            return;
        }
        if (window.MonirPopup && window.MonirPopup.alert) {
            window.MonirPopup.alert(
                'عفواً، لا يمكن الدخول لقاعة الحصة المباشرة لأن رصيد الحصص المتاح لديك حالياً هو (0) حصص. يرجى تجديد الاشتراك وشحن باقتك لمتابعة الحضور مع المعلم.',
                'تجديد الاشتراك مطلوب',
                () => { if (typeof openPaymobModal === 'function') openPaymobModal(); }
            );
        } else {
            alert('عفواً، لا يمكن الدخول للحصة لأن رصيدك 0 حصص. يرجى تجديد الاشتراك وشحن الباقة.');
            if (typeof openPaymobModal === 'function') openPaymobModal();
        }
        return;
    }

    let targetUrl = meetUrl;
    if (!targetUrl || targetUrl.trim() === '' || targetUrl === 'https://meet.google.com') {
        if (curCourse && curCourse.google_meet_url && (curCourse.google_meet_url.includes('zoom.us') || (curCourse.group_id && String(curCourse.group_id).startsWith('CMP-')))) {
            targetUrl = curCourse.google_meet_url;
        } else {
            const curGid = curCourse.group_id || curStudent.group_id;
            targetUrl = (typeof window !== 'undefined' && window.getGroupMeetUrl)
                ? window.getGroupMeetUrl(curGid, curCourse.teacher_id || curCourse.teacher_name)
                : (curCourse.google_meet_url || 'https://meet.google.com');
        }
    }
    if (!targetUrl || targetUrl.trim() === '') targetUrl = 'https://meet.google.com';
    // Final safety: if URL is jitsi but course is any competition track, redirect to Zoom/Meet
    if (targetUrl.includes('meet.jit.si')) {
        const isComp = (
            (selectedCourseName && (selectedCourseName.includes('الحديث') || selectedCourseName.includes('التجويد') || selectedCourseName.includes('التفسير والتدبر'))) ||
            (curCourse && (String(curCourse.group_id).startsWith('CMP-') || curCourse.track_name === 'competition'))
        );
        if (isComp) {
            targetUrl = (curCourse && curCourse.google_meet_url && !curCourse.google_meet_url.includes('meet.jit.si'))
                ? curCourse.google_meet_url
                : 'https://zoom.us/j/98264506630';
        }
    }
    requestClassroomJoin(targetUrl, activeCourseName, lectureId);
    return;
    window.open(targetUrl, '_blank');
    try {
        if (lectureId) {
            fetch('/api/lectures/' + lectureId + '/join', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ student_id: currentStudentId, duration_minutes: 60 })
            }).catch(() => {});
        }
    } catch (err) {
        console.warn("Error joining meet:", err);
    }
}

function getNextDueMeetUrl() {
    const isStrictTajweed = (selectedCourseName === 'مسار أحكام التجويد ومخارج الحروف' || selectedCourseName === 'أحكام التجويد ومخارج الحروف');
    if (isStrictTajweed) {
        return 'https://zoom.us/j/98264506630';
    }
    const currentCourseInfo = (enrolledCoursesList && enrolledCoursesList.find(c => c.course_name === selectedCourseName)) || (enrolledCoursesList && enrolledCoursesList[0]) || {};
    if (currentCourseInfo.google_meet_url && (currentCourseInfo.google_meet_url.includes('zoom.us') || (currentCourseInfo.group_id && String(currentCourseInfo.group_id).startsWith('CMP-')))) {
        return currentCourseInfo.google_meet_url;
    }
    const curStudent = (window.currentStudentData && window.currentStudentData.student) ? window.currentStudentData.student : {};
    const curGid = currentCourseInfo.group_id || curStudent.group_id;
    return (typeof window !== 'undefined' && window.getGroupMeetUrl) 
        ? window.getGroupMeetUrl(curGid, currentCourseInfo.teacher_id || currentCourseInfo.teacher_name) 
        : (currentCourseInfo.google_meet_url || 'https://meet.google.com');
}

function joinNextDueMeet() {
    const curCourse = (enrolledCoursesList && enrolledCoursesList.find(c => c.course_name === selectedCourseName)) || (enrolledCoursesList && enrolledCoursesList[0]) || {};
    const curStudent = (window.currentStudentData && window.currentStudentData.student) ? window.currentStudentData.student : {};
    const rc = Math.max(
        (curCourse.remaining_credits !== undefined && curCourse.remaining_credits !== null) ? Number(curCourse.remaining_credits) : 0,
        (curStudent.remaining_credits !== undefined && curStudent.remaining_credits !== null) ? Number(curStudent.remaining_credits) : 0
    );
    const isStudentAdminPaused = isStudentAccountPaused(curStudent);
    const hasActivePass = (typeof hasActiveSessionPassToday === 'function') ? hasActiveSessionPassToday(curCourse.course_name) : false;
    const isStopped = isStudentAdminPaused || (rc <= 0 && !hasActivePass);

    if (isStudentAdminPaused) {
        const pausedMsg = 'عفواً، حساب الطالب موقوف حالياً من قبل الإدارة. يرجى التواصل مع إدارة الأكاديمية لإعادة تفعيل الحساب.';
        if (window.MonirPopup && window.MonirPopup.alert) {
            window.MonirPopup.alert(pausedMsg, 'الحساب موقوف');
        } else {
            alert(pausedMsg);
        }
        return;
    }

    if (rc <= 0 && !hasActivePass) {
        if (isStudentAdminPaused) {
            const pausedMsg = 'عفواً، حساب الطالب موقوف حالياً من قبل الإدارة. يرجى التواصل مع إدارة الأكاديمية لإعادة تفعيل الحساب.';
            if (window.MonirPopup && window.MonirPopup.alert) {
                window.MonirPopup.alert(pausedMsg, 'الحساب موقوف');
            } else {
                alert(pausedMsg);
            }
            return;
        }
        if (window.MonirPopup && window.MonirPopup.alert) {
            window.MonirPopup.alert(
                'عفواً، لا يمكن دخول الحصة المباشرة لأن رصيدك الحالي هو (0) حصص. اضغط على تجديد الاشتراك لشحن باقتك الآن.',
                'تجديد الاشتراك مطلوب',
                () => { if (typeof openPaymobModal === 'function') openPaymobModal(); }
            );
        } else {
            alert('عفواً، لا يمكن الدخول للحصة لأن رصيدك 0 حصص. يرجى تجديد الاشتراك.');
            if (typeof openPaymobModal === 'function') openPaymobModal();
        }
        return;
    }

    const url = getNextDueMeetUrl();
    joinMeet(null, url);
}

function copyNextDueMeet() {
    //  Direct join only — link copying is disabled for classroom privacy
    joinMeet();
}

// ---------------- Quizzes System ----------------
function closeQuizzesModal() {
    const m = document.getElementById('quizzesModal');
    if (m) m.classList.add('hidden');
    const bNav = document.getElementById('mobileBottomNav');
    if (bNav) bNav.classList.remove('hidden');
}

// Note: startQuiz and openQuizzesModal are unified below for monthly & track exams

// Note: submitActiveQuiz is unified below for all quizzes
function backToQuizList() {
    openQuizzesModal();
}

// ---------------- Support & Tickets System ----------------
function openSupportModal() {
    const modal = document.getElementById('supportModal');
    if (modal) modal.classList.remove('hidden');
    loadSupportTickets();
}

function closeSupportModal() {
    const modal = document.getElementById('supportModal');
    if (modal) modal.classList.add('hidden');
}

function switchSupportTab(tab) {
    const btnNew = document.getElementById('tabSupportNew');
    const btnList = document.getElementById('tabSupportList');
    const formTab = document.getElementById('supportFormTab');
    const listTab = document.getElementById('supportListTab');
    
    if (tab === 'new') {
        if (btnNew) btnNew.className = 'py-2 px-4 border-b-2 border-blue-900 text-blue-900 font-bold';
        if (btnList) btnList.className = 'py-2 px-4 border-b-2 border-transparent text-slate-500 hover:text-slate-800 font-bold';
        if (formTab) formTab.classList.remove('hidden');
        if (listTab) listTab.classList.add('hidden');
    } else {
        if (btnList) btnList.className = 'py-2 px-4 border-b-2 border-blue-900 text-blue-900 font-bold';
        if (btnNew) btnNew.className = 'py-2 px-4 border-b-2 border-transparent text-slate-500 hover:text-slate-800 font-bold';
        if (formTab) formTab.classList.add('hidden');
        if (listTab) listTab.classList.remove('hidden');
        loadSupportTickets();
    }
}

async function resolveSupportStudentRecord() {
    const u = activeUser || {};
    const curSt = (window.currentStudentData && window.currentStudentData.student) || {};
    const stName = curSt.name || u.full_name || u.name || u.username || 'طالب الأكاديمية';
    const stCode = String(curSt.student_code || u.student_code || u.username || '').trim().toUpperCase();
    let numericId = null;

    const candidates = [curSt.id, u.student_id, currentStudentId];
    for (const c of candidates) {
        if (c !== undefined && c !== null && /^\d+$/.test(String(c).trim())) {
            numericId = parseInt(String(c).trim(), 10);
            break;
        }
    }

    // Verify or look up real Supabase students.id by student_code to prevent 23503 FK errors
    if (window.MonirDB?.isConfigured()) {
        try {
            const client = window.MonirDB.getClient();
            if (stCode && /^ST\d+/i.test(stCode)) {
                const { data: rows } = await client
                    .from('students')
                    .select('id, name, student_code')
                    .eq('student_code', stCode)
                    .limit(1);
                if (rows && rows[0] && rows[0].id) {
                    numericId = rows[0].id;
                    return {
                        id: numericId,
                        name: rows[0].name || stName,
                        code: rows[0].student_code || stCode
                    };
                }
            }
            if (numericId) {
                const { data: rows } = await client
                    .from('students')
                    .select('id, name, student_code')
                    .eq('id', numericId)
                    .limit(1);
                if (rows && rows[0] && rows[0].id) {
                    return {
                        id: rows[0].id,
                        name: rows[0].name || stName,
                        code: rows[0].student_code || stCode
                    };
                }
                numericId = null;
            }
        } catch (lookupErr) {
            console.warn('Support student lookup warning:', lookupErr);
        }
    }

    return { id: numericId, name: stName, code: stCode };
}

async function submitSupportTicket() {
    const catEl = document.getElementById('ticketCategory');
    const subEl = document.getElementById('ticketSubject');
    const msgEl = document.getElementById('ticketMessage');
    
    const category = catEl ? catEl.value : 'عام';
    const subject = subEl ? subEl.value.trim() : '';
    const message = msgEl ? msgEl.value.trim() : '';
    
    if (!subject || !message) {
        alert("يرجى إدخال عنوان الموضوع وتفاصيل الرسالة.");
        return;
    }
    
    const btn = document.getElementById('btnSubmitTicket');
    const oldText = btn ? btn.innerText : 'إرسال التذكرة الآن';
    if (btn) {
        btn.disabled = true;
        btn.innerText = 'جاري إرسال التذكرة...';
    }
    
    try {
        const resolved = await resolveSupportStudentRecord();
        const displayStudentName = resolved.code && !resolved.name.includes(resolved.code)
            ? `${resolved.name} (${resolved.code})`
            : resolved.name;
        const ticket = {
            student_id: resolved.id || null,
            student_name: displayStudentName,
            course_name: selectedCourseName || 'عام',
            category,
            subject,
            message,
            status: 'open'
        };

        if (window.MonirDB?.isConfigured()) {
            const client = window.MonirDB.getClient();
            let { error } = await client.from('support_tickets').insert(ticket);
            // If FK constraint fails on student_id (23503), retry safely with student_id = null so ticket is never lost
            if (error && (error.code === '23503' || String(error.message || '').includes('student_id'))) {
                const retryTicket = { ...ticket, student_id: null };
                const retryRes = await client.from('support_tickets').insert(retryTicket);
                error = retryRes.error;
            }
            if (error) throw error;
        } else {
            const fetchApi = window.fetchStudentPortalApi || window.fetch.bind(window);
            const response = await fetchApi('/api/support/tickets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(ticket)
            });
            if (!response.ok || !(await response.json()).success) {
                throw new Error('Support ticket was not confirmed');
            }
        }

        alert("تم إرسال تذكرتك بنجاح، وسيتم الرد والمتابعة معك من إدارة الأكاديمية.");
        if (subEl) subEl.value = '';
        if (msgEl) msgEl.value = '';
        
        switchSupportTab('list');
    } catch (err) {
        console.error("Error submitting ticket:", err);
        alert("حدث خطأ أثناء إرسال التذكرة، يرجى المحاولة مرة أخرى.");
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerText = oldText;
        }
    }
}

async function loadSupportTickets() {
    const list = document.getElementById('supportListTab');
    if (!list) return;

    try {
        const resolved = await resolveSupportStudentRecord();
        const studentId = resolved.id;
        let combined = [];
        if (window.MonirDB?.isConfigured()) {
            const client = window.MonirDB.getClient();
            if (studentId) {
                const { data, error } = await client
                    .from('support_tickets').select('*').eq('student_id', studentId);
                if (error) throw error;
                combined = data || [];
            } else if (resolved.code || resolved.name) {
                const searchTerm = resolved.code || resolved.name;
                const { data, error } = await client
                    .from('support_tickets').select('*').ilike('student_name', `%${searchTerm}%`);
                if (error) throw error;
                combined = data || [];
            }
        } else if (studentId) {
            const fetchApi = window.fetchStudentPortalApi || window.fetch.bind(window);
            const response = await fetchApi('/api/student/' + encodeURIComponent(studentId) + '/support/tickets');
            if (!response.ok) throw new Error('Support tickets could not be loaded');
            combined = await response.json();
        }

        // Sort chronologically (oldest -> newest) for continuous chat thread
        combined.sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));

        const badge = document.getElementById('ticketCountBadge');
        if (badge) badge.innerText = combined.length;

        list.innerHTML = '';

        if (combined.length === 0) {
            list.innerHTML = '<p class="text-center py-6 text-slate-400 font-medium">لا توجد رسائل سابقة بعد. ابدأ محادثة متواصلة مع فريق الإشراف.</p>';
            return;
        }

        const chatWrap = document.createElement('div');
        chatWrap.className = 'bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-3 max-h-[380px] overflow-y-auto';

        combined.forEach(t => {
            const isReplied = (t.status === 'replied' || t.status === 'closed' || Boolean(t.admin_reply));
            const dateStr = t.created_at ? t.created_at.slice(0, 16).replace('T', ' ') : 'اليوم';
            const replyDateStr = t.updated_at ? t.updated_at.slice(0, 16).replace('T', ' ') : '';

            // Student / Parent outgoing bubble (right-aligned in RTL)
            const msgBubble = document.createElement('div');
            msgBubble.className = 'flex flex-col items-start';
            msgBubble.innerHTML = `
                <div class="max-w-[88%] bg-white border border-slate-200 rounded-2xl rounded-tr-sm p-3 shadow-xs space-y-1">
                    <div class="flex items-center justify-between gap-2">
                        <span class="bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded text-[10px]">${t.category || 'عام'}</span>
                        <span class="text-[10px] text-slate-400 font-mono">${dateStr}</span>
                    </div>
                    ${t.subject ? `<div class="font-extrabold text-xs text-slate-900">${t.subject}</div>` : ''}
                    <p class="text-slate-700 text-xs leading-relaxed whitespace-pre-line">${t.message || ''}</p>
                    ${!isReplied ? `<span class="inline-block text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-bold">قيد المراجعة والرد</span>` : ''}
                </div>
            `;
            chatWrap.appendChild(msgBubble);

            // Supervisor reply bubble (left-aligned in RTL)
            if (isReplied) {
                const replyBubble = document.createElement('div');
                replyBubble.className = 'flex flex-col items-end';
                replyBubble.innerHTML = `
                    <div class="max-w-[88%] bg-blue-50 border border-blue-200 rounded-2xl rounded-tl-sm p-3 shadow-xs space-y-1">
                        <div class="flex items-center justify-between gap-3">
                            <strong class="text-blue-900 font-extrabold text-[11px]">رد إدارة الأكاديمية</strong>
                            ${replyDateStr ? `<span class="text-[10px] text-blue-600/70 font-mono">${replyDateStr}</span>` : ''}
                        </div>
                        <p class="text-blue-950 text-xs leading-relaxed whitespace-pre-line">${t.admin_reply || 'تمت متابعة طلبك من فريق الإشراف.'}</p>
                    </div>
                `;
                chatWrap.appendChild(replyBubble);
            }
        });

        list.appendChild(chatWrap);
        // Auto-scroll to latest message
        chatWrap.scrollTop = chatWrap.scrollHeight;
    } catch (err) {
        console.error("Error loading tickets:", err);
        list.textContent = 'تعذّر تحميل تذاكر الدعم. حاول فتح القائمة مرة أخرى.';
    }
}

// ---------------- Notifications ----------------
async function loadNotifications(overrideId = null, overrideCode = null, preloadedPlan = null) {
    try {
        const curStudent = (window.currentStudentData && window.currentStudentData.student) ? window.currentStudentData.student : {};
        const sId = overrideId || curStudent.id || currentStudentId;
        const sCode = overrideCode || curStudent.student_code;

        let notifs = [];

        // 1. Try Supabase notifications table
        if (window.MonirDB && window.MonirDB.isConfigured()) {
            try {
                const client = window.MonirDB.getClient();
                const { data } = await client.from('notifications')
                    .select('*')
                    .eq('student_id', sId)
                    .order('created_at', { ascending: false })
                    .limit(15);
                if (data && data.length > 0) notifs = data;
            } catch(e) {
                console.warn('[Notifications] Supabase fetch error:', e);
            }
        }

        // 2. Load from local storage cache
        const notifKeys = [
            sId ? ('monir_student_notifs_' + sId) : null,
            sCode ? ('monir_student_notifs_' + sCode) : null
        ].filter(Boolean);

        for (const nk of notifKeys) {
            try {
                const raw = localStorage.getItem(nk);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed)) {
                        parsed.forEach(pn => {
                            if (!notifs.some(n => n.id === pn.id || (n.title === pn.title && n.created_at === pn.created_at))) {
                                notifs.push(pn);
                            }
                        });
                    }
                }
            } catch(e) {}
        }

        // 3. Fallback to API mock if notifs still empty
        if (notifs.length === 0) {
            try {
                const res = await fetch('/api/student/' + sId + '/notifications');
                if (res.ok) {
                    const apiNotifs = await res.json();
                    if (Array.isArray(apiNotifs)) notifs.push(...apiNotifs);
                }
            } catch(e) {}
        }

        // 4. Ensure the active Quran plan has a top-priority notification
        const planCourse = enrolledCoursesList.find(course => course.course_name === selectedCourseName)
            || (enrolledCoursesList.length <= 1 ? enrolledCoursesList[0] || curStudent : {});
        const plan = preloadedPlan || extractQuranPlan(
            planCourse.current_surah,
            planCourse.current_aya,
            sId,
            sCode
        );

        if (plan && (plan.hifz || plan.madi_qareeb || plan.madi_baeed)) {
            const hasPlanNotif = notifs.some(n => n.type === 'quran_plan');
            if (!hasPlanNotif) {
                notifs.unshift({
                    id: 'quran_plan_pinned',
                    type: 'quran_plan',
                    title: 'إشعار خطة الحفظ والمراجعة القرآنية',
                    message: `الحفظ الجديد: ${plan.hifz || '—'}\nالماضي القريب: ${plan.madi_qareeb || '—'}\nالماضي البعيد: ${plan.madi_baeed || '—'}${plan.notes ? '\nتوجيهات: ' + plan.notes : ''}`,
                    is_read: 0,
                    created_at: plan.updated_at || new Date().toISOString()
                });
            }
        }

        // 4.1 Ensure active Zoom live broadcast has the HIGHEST priority notification during the student's scheduled window
        const studentAgeForNotif = (window.currentStudentAge !== undefined) ? window.currentStudentAge : 
                                   ((curStudent && curStudent.age !== undefined && curStudent.age !== null) ? parseInt(curStudent.age) : 9);
        if (typeof getZoomLiveLinkStatus === 'function') {
            const zStatus = getZoomLiveLinkStatus("https://zoom.us/j/98264506630", studentAgeForNotif);
            if (zStatus && zStatus.isWithinWindow) {
                notifs.unshift({
                    id: 'zoom_live_pinned',
                    type: 'zoom_live',
                    title: (studentAgeForNotif < 10) ? 'بث مباشر (Zoom): حلقة الأطفال والناشئة' : 'بث مباشر (Zoom): محاضرة الطلاب والكبار',
                    message: `بدأت الآن المحاضرة التفاعلية المباشرة عبر Zoom (${studentAgeForNotif < 10 ? 'فئة أقل من 10 سنوات • 1:50 م إلى 2:25 م' : 'فئة 10 سنوات فما فوق • 2:20 م إلى 2:50 م'}). انقر على الزر بالأسفل للدخول مباشرة للقاعة والتواصل مع المعلم.`,
                    action_url: 'https://zoom.us/j/98264506630',
                    is_read: 0,
                    created_at: new Date().toISOString()
                });
            }
        }
        if (typeof getSundayTafsirStatus === 'function') {
            const sunStatus = getSundayTafsirStatus(studentAgeForNotif);
            if (sunStatus && sunStatus.isWithinWindow) {
                notifs.unshift({
                    id: 'zoom_sunday_live_pinned',
                    type: 'zoom_live',
                    title: 'بث مباشر مجاني (Zoom): محاضرة التفسير والتدبر',
                    message: 'بدأت الآن محاضرة التفسير والتدبر الأسبوعية المجانية (الأحد من 8:00 م إلى 9:00 م). انقر على الزر للدخول مباشرة للقاعة دون أي خصم من رصيدك.',
                    action_url: 'https://zoom.us/j/98264506630',
                    is_read: 0,
                    created_at: new Date().toISOString()
                });
            }
        }

        // 5. Render to UI
        const list = document.getElementById('notificationsList');
        const badge = document.getElementById('notifBadge');
        
        const unreadCount = notifs.filter(n => !n.is_read).length;
        if (badge) {
            if (unreadCount > 0) {
                badge.innerText = unreadCount;
                badge.classList.remove('hidden');
            } else {
                badge.classList.add('hidden');
            }
        }

        if (list) {
            list.innerHTML = '';
            if (notifs.length === 0) {
                list.innerHTML = '<p class="text-center text-xs text-slate-400 py-6">لا توجد إشعارات حالياً.</p>';
            } else {
                notifs.forEach(n => {
                    const div = document.createElement('div');
                    const isUnread = !n.is_read;
                    if (n.type === 'zoom_live') {
                        div.className = 'p-3.5 rounded-2xl border-2 border-blue-400 bg-gradient-to-r from-blue-50 to-indigo-50 text-xs text-blue-950 font-bold shadow-md';
                        div.innerHTML = `
                            <div class="flex justify-between items-center mb-1.5">
                                <span class="font-black flex items-center gap-1.5 text-blue-900">
                                    <span>${n.title}</span>
                                    <span class="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping"></span>
                                </span>
                                <span class="text-[10px] bg-red-100 text-red-700 font-black px-2 py-0.5 rounded-full">مباشر الآن</span>
                            </div>
                            <p class="font-medium text-[11px] leading-relaxed text-slate-700 mb-2.5">${n.message}</p>
                            <a href="${n.action_url || 'https://zoom.us/j/98264506630'}" target="_blank" rel="noopener noreferrer" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-black text-xs py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 shadow-sm active:scale-95">
                                <span>انضم للبث المباشر (Zoom)</span>
                            </a>
                        `;
                    } else if (n.type === 'quran_plan') {
                        div.className = 'p-3.5 rounded-2xl border border-emerald-300 bg-gradient-to-br from-emerald-50 via-teal-50/40 to-slate-50 text-xs text-emerald-950 font-bold shadow-2xs';
                        div.innerHTML = `
                            <div class="flex justify-between items-center mb-1.5 pb-1 border-b border-emerald-200/80">
                                <span class="font-black flex items-center gap-1.5 text-emerald-900">
                                    <svg class="w-4 h-4 text-emerald-700 shrink-0"><use href="#book"/></svg>
                                    <span>${n.title}</span>
                                </span>
                                <span class="text-[10px] bg-emerald-200/90 text-emerald-900 font-black px-2 py-0.5 rounded-full">خطة معتمدة</span>
                            </div>
                            <p class="font-normal text-[11px] leading-relaxed whitespace-pre-line text-emerald-950 mt-1">${n.message}</p>
                        `;
                    } else {
                        div.className = 'p-3 rounded-2xl border text-xs transition ' + 
                            (isUnread ? 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-300 text-emerald-950 font-bold shadow-2xs' : 'bg-slate-50 border-slate-200 text-slate-700');
                        div.innerHTML = `
                            <div class="flex justify-between items-center mb-1">
                                <span class="font-extrabold flex items-center gap-1.5">
                                    <span>${n.title}</span>
                                    ${isUnread ? '<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>' : ''}
                                </span>
                                <span class="text-[10px] text-slate-400 font-mono">${(n.created_at || '').slice(0, 10)}</span>
                            </div>
                            <p class="font-normal text-[11px] leading-relaxed whitespace-pre-line text-slate-700 mt-1">${n.message}</p>
                        `;
                    }
                    list.appendChild(div);
                });
            }
        }

        // 6. Keep top banner hidden - all notifications reside cleanly in the top header notifications bell
        const topBanner = document.getElementById('topNotificationBanner');
        if (topBanner) {
            topBanner.classList.add('hidden');
        }
    } catch (err) {
        console.error("Error loading notifications:", err);
    }
}

function toggleNotifications() {
    const modal = document.getElementById('notificationsModal');
    modal.classList.toggle('hidden');
}

function closeTopBanner() {
    document.getElementById('topNotificationBanner').classList.add('hidden');
}

// ---------------- Paymob & Dynamic Renewal Packages by Duration ----------------
const RENEWAL_PACKAGES_MAP = {
    '15min': [
        {
            id: 'pkg_15_1m',
            type: 'group',
            typeName: 'اشتراك شهري (15 دقيقة)',
            name: 'باقة شهر (8 حصص)',
            subtitle: '15 دقيقة للحصة — يومين أسبوعياً (8 حصص شهرياً)',
            credits: 8,
            duration: '15 دقيقة',
            price: 500,
            badge: 'شهري'
        },
        {
            id: 'pkg_15_2m',
            type: 'group',
            typeName: 'اشتراك شهرين (15 دقيقة)',
            name: 'باقة شهرين (16 حصة)',
            subtitle: '15 دقيقة للحصة — يومين أسبوعياً (16 حصة)',
            credits: 16,
            duration: '15 دقيقة',
            price: 950,
            badge: 'توفير'
        },
        {
            id: 'pkg_15_3m',
            type: 'group',
            typeName: 'اشتراك 3 أشهر (15 دقيقة)',
            name: 'باقة 3 أشهر (24 حصة)',
            subtitle: '15 دقيقة للحصة — يومين أسبوعياً (24 حصة)',
            credits: 24,
            duration: '15 دقيقة',
            price: 1400,
            badge: 'الأكثر طلباً'
        },
        {
            id: 'pkg_15_6m',
            type: 'group',
            typeName: 'اشتراك 6 أشهر (15 دقيقة)',
            name: 'باقة 6 أشهر (48 حصة)',
            subtitle: '15 دقيقة للحصة — يومين أسبوعياً (48 حصة)',
            credits: 48,
            duration: '15 دقيقة',
            price: 2800,
            badge: 'نصف سنوي'
        },
        {
            id: 'pkg_15_1y',
            type: 'group',
            typeName: 'اشتراك سنوي (15 دقيقة)',
            name: 'باقة سنوية (96 حصة)',
            subtitle: '15 دقيقة للحصة — يومين أسبوعياً (96 حصة كاملة)',
            credits: 96,
            duration: '15 دقيقة',
            price: 5600,
            badge: 'أفضل قيمة'
        }
    ],
    '20min': [
        {
            id: 'pkg_20_1m',
            type: 'group',
            typeName: 'اشتراك شهري (20 دقيقة)',
            name: 'باقة شهر (4 حصص)',
            subtitle: '20 دقيقة للحصة — 4 حصص شهرياً',
            credits: 4,
            duration: '20 دقيقة',
            price: 400,
            badge: 'شهري'
        },
        {
            id: 'pkg_20_2m',
            type: 'group',
            typeName: 'اشتراك شهرين (20 دقيقة)',
            name: 'باقة شهرين (8 حصص)',
            subtitle: '20 دقيقة للحصة — 8 حصص',
            credits: 8,
            duration: '20 دقيقة',
            price: 750,
            badge: 'توفير'
        },
        {
            id: 'pkg_20_3m',
            type: 'group',
            typeName: 'اشتراك 3 أشهر (20 دقيقة)',
            name: 'باقة 3 أشهر (12 حصة)',
            subtitle: '20 دقيقة للحصة — 12 حصة',
            credits: 12,
            duration: '20 دقيقة',
            price: 1100,
            badge: 'الأكثر طلباً'
        },
        {
            id: 'pkg_20_6m',
            type: 'group',
            typeName: 'اشتراك 6 أشهر (20 دقيقة)',
            name: 'باقة 6 أشهر (24 حصة)',
            subtitle: '20 دقيقة للحصة — 24 حصة',
            credits: 24,
            duration: '20 دقيقة',
            price: 2200,
            badge: 'نصف سنوي'
        },
        {
            id: 'pkg_20_1y',
            type: 'group',
            typeName: 'اشتراك سنوي (20 دقيقة)',
            name: 'باقة سنوية (48 حصة)',
            subtitle: '20 دقيقة للحصة — 48 حصة كاملة',
            credits: 48,
            duration: '20 دقيقة',
            price: 4200,
            badge: 'أفضل قيمة'
        }
    ],
    'other': [
        {
            id: 'pkg_priv_1h',
            type: 'private',
            typeName: 'برايفت شهري (ساعة)',
            name: 'اشتراك VIP فردي خاص (ساعة كاملة)',
            subtitle: '60 دقيقة للحصة — 4 حصص خاصة شهرياً (1:1)',
            credits: 4,
            duration: '60 دقيقة',
            price: 1000,
            badge: 'VIP ساعة'
        },
        {
            id: 'pkg_priv_30m',
            type: 'private',
            typeName: 'برايفت شهري (نصف ساعة)',
            name: 'اشتراك VIP فردي خاص (نصف ساعة)',
            subtitle: '30 دقيقة للحصة — 4 حصص خاصة شهرياً (1:1)',
            credits: 4,
            duration: '30 دقيقة',
            price: 666,
            badge: 'VIP نصف ساعة'
        }
    ]
};

const ALL_RENEWAL_PACKAGES = [
    ...RENEWAL_PACKAGES_MAP['15min'],
    ...RENEWAL_PACKAGES_MAP['20min'],
    ...RENEWAL_PACKAGES_MAP['other']
];

// Compatibility alias for existing references
const RENEWAL_PACKAGES = ALL_RENEWAL_PACKAGES;

let currentRenewalCategory = '20min';
let selectedRenewalPackageId = 'pkg_20_1m';

function getStudentPackagesCategory(courseName) {
    let dur = '';
    const courses = (typeof window !== 'undefined' && Array.isArray(window.enrolledCoursesList) && window.enrolledCoursesList.length > 0)
        ? window.enrolledCoursesList
        : ((typeof enrolledCoursesList !== 'undefined' && Array.isArray(enrolledCoursesList) && enrolledCoursesList.length > 0)
            ? enrolledCoursesList
            : (window.currentStudentData?.enrolled_courses || []));
    const matched = courses.find(c => (c.course_name === courseName || c.name === courseName));
    if (matched && matched.session_duration) {
        dur = String(matched.session_duration);
    } else if (matched && matched.duration) {
        dur = String(matched.duration);
    } else if (courses.length > 0 && courses[0].session_duration) {
        dur = String(courses[0].session_duration);
    } else if (window.currentStudentData?.student?.session_duration) {
        dur = String(window.currentStudentData.student.session_duration);
    } else if (courseName) {
        dur = String(courseName);
    }
    dur = dur.toLowerCase().trim();
    if (dur.includes('15')) return '15min';
    if (dur.includes('20')) return '20min';
    return 'other';
}

function formatEgpPrice(price) {
    const num = Number(price) || 0;
    return Number.isInteger(num) ? num.toLocaleString('en-US') : num.toFixed(2);
}

function renderRenewalPackageCards(category) {
    const container = document.getElementById('paymobPackageOptions');
    if (!container) return;
    currentRenewalCategory = category || '20min';
    const pkgs = RENEWAL_PACKAGES_MAP[currentRenewalCategory] || RENEWAL_PACKAGES_MAP['other'];
    
    // Ensure active selected package belongs to current category
    if (!pkgs.some(p => p.id === selectedRenewalPackageId)) {
        selectedRenewalPackageId = pkgs[0].id;
    }

    container.className = (pkgs.length > 2)
        ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-4 text-xs'
        : 'grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 text-xs';

    container.innerHTML = pkgs.map(p => {
        const isSelected = (p.id === selectedRenewalPackageId);
        const isGroup = (p.type === 'group');
        const badgeCls = isGroup
            ? 'bg-[#14263d] text-white'
            : 'bg-amber-100 text-amber-950 border border-amber-300';
        const badgeHtml = p.badge
            ? `<span class="${badgeCls} text-[10px] font-black px-2.5 py-0.5 rounded-full whitespace-nowrap">${p.badge}</span>`
            : '<span></span>';
        const cardStateClass = isSelected
            ? 'border-2 border-[#0f766e] bg-emerald-50/50 ring-2 ring-teal-500/15 shadow-sm'
            : 'border border-slate-200 hover:border-teal-400/70 bg-white shadow-2xs';
        const indClass = isSelected
            ? 'pkg-indicator inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-[#0f766e] text-white whitespace-nowrap'
            : 'pkg-indicator inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 whitespace-nowrap';
        const indText = isSelected ? '✓ مُحدد' : 'اختيار';
        const perSession = (p.credits > 0) ? Math.round(p.price / p.credits) : p.price;

        return `
            <label id="pkgCard_${p.id}" class="pkg-card cursor-pointer ${cardStateClass} p-4 rounded-2xl flex flex-col justify-between gap-3 transition text-right" onclick="selectRenewalPackage('${p.id}')">
                <input type="radio" name="paymobPkg" value="${p.id}" ${isSelected ? 'checked' : ''} class="hidden" onchange="selectRenewalPackage('${p.id}')">

                <div class="flex items-center justify-between gap-2">
                    ${badgeHtml}
                    <span class="${indClass}">${indText}</span>
                </div>

                <div class="space-y-1">
                    <strong class="block text-[#14263d] font-black text-sm sm:text-[15px] leading-snug">${p.name}</strong>
                    <span class="text-slate-500 text-[11px] font-medium block leading-relaxed">${p.subtitle}</span>
                </div>

                <div class="mt-auto bg-slate-50/90 border border-slate-200/70 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2">
                    <div class="flex items-baseline gap-1">
                        <span class="text-[#14263d] font-black text-lg leading-none">${formatEgpPrice(p.price)}</span>
                        <small class="text-[11px] font-bold text-slate-500">ج.م</small>
                    </div>
                    <span class="text-[11px] font-black text-teal-900 bg-teal-50 border border-teal-200/80 px-2.5 py-0.5 rounded-lg whitespace-nowrap">${formatEgpPrice(perSession)} ج.م / حصة</span>
                </div>
            </label>
        `;
    }).join('');
}

function copyTransferText(text, btn) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
            showCopySuccess(btn);
        }).catch(() => {
            fallbackCopyText(text, btn);
        });
    } else {
        fallbackCopyText(text, btn);
    }
}

function fallbackCopyText(text, btn) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
        showCopySuccess(btn);
    } catch(e) {
        prompt('انسخ الرقم:', text);
    }
    document.body.removeChild(ta);
}

function showCopySuccess(btn) {
    if (!btn) return;
    const oldHtml = btn.innerHTML;
    btn.innerHTML = '<span>تم النسخ</span>';
    btn.classList.add('bg-emerald-200', 'text-emerald-950');
    setTimeout(() => {
        btn.innerHTML = oldHtml;
        btn.classList.remove('bg-emerald-200', 'text-emerald-950');
    }, 2000);
}

function updateWhatsAppTransferLink() {
    const pkg = ALL_RENEWAL_PACKAGES.find(p => p.id === selectedRenewalPackageId) || ALL_RENEWAL_PACKAGES[0];
    const sNameElem = document.getElementById('studentName');
    const sCodeElem = document.getElementById('studentCode');
    const sName = sNameElem ? sNameElem.innerText.trim() : 'طالب الأكاديمية';
    const sCode = sCodeElem ? sCodeElem.textContent.trim() : 'MNR';
    
    const payMethodRadio = document.querySelector('input[name="payMethod"]:checked');
    const methodVal = payMethodRadio ? payMethodRadio.value : 'instapay';
    const methodTitle = (methodVal === 'vodafone_cash') 
        ? 'فودافون كاش (01002530197)' 
        : 'إنستا باي (009348060001 - First Abu Dhabi Bank Misr - TRAINER X FOR TRAINING)';
    
    const msg = 
        'السلام عليكم، تم تحويل رسوم تجديد الاشتراك بأكاديمية منير:\n' +
        '• اسم الطالب: ' + sName + ' (' + sCode + ')\n' +
        '• المسار التدريبي: ' + renewalCourseName + '\n' +
        '• الباقة المختارة: ' + pkg.name + ' (' + pkg.typeName + ')\n' +
        '• الرصيد المطلوب إضافته: +' + pkg.credits + ' حصص (' + pkg.duration + ')\n' +
        '• المبلغ المحول: ' + pkg.price + ' ج.م\n' +
        '• طريقة التحويل: ' + methodTitle + '\n' +
        'مرفق لسيادتكم صورة إشعار التحويل (سكرين شوت) لتأكيد وتفعيل الحصص فوراً.';
        
    const waBtn = document.getElementById('btnSendWhatsAppTransfer');
    if (waBtn) {
        waBtn.href = 'https://wa.me/201025969295?text=' + encodeURIComponent(msg);
    }
}

function selectPaymobPackage(pkgType, price, name) {
    if (pkgType === 'private') {
        selectRenewalPackage('pkg_priv_1h');
    } else {
        const defaultGroup = (currentRenewalCategory === '15min') ? 'pkg_15_1m' : 'pkg_20_1m';
        selectRenewalPackage(defaultGroup);
    }
}
window.selectPaymobPackage = selectPaymobPackage;

function selectRenewalPackage(pkgId) {
    if (pkgId === 'group') pkgId = (currentRenewalCategory === '15min' ? 'pkg_15_1m' : (currentRenewalCategory === '20min' ? 'pkg_20_1m' : 'pkg_priv_1h'));
    if (pkgId === 'private') pkgId = 'pkg_priv_1h';
    if (pkgId === 'group_4') pkgId = (currentRenewalCategory === '15min' ? 'pkg_15_1m' : 'pkg_20_1m');
    if (pkgId === 'private_4_60') pkgId = 'pkg_priv_1h';

    const pkg = ALL_RENEWAL_PACKAGES.find(p => p.id === pkgId) || ALL_RENEWAL_PACKAGES[0];
    selectedRenewalPackageId = pkg.id;

    // Update Visual State on Cards
    ALL_RENEWAL_PACKAGES.forEach(p => {
        const card = document.getElementById('pkgCard_' + p.id);
        if (!card) return;
        const ind = card.querySelector('.pkg-indicator');
        const rad = card.querySelector('input[type="radio"]');
        const isSelected = (p.id === pkg.id);
        if (rad) rad.checked = isSelected;

        if (isSelected) {
            card.className = 'pkg-card cursor-pointer border-2 border-[#0f766e] bg-emerald-50/50 ring-2 ring-teal-500/15 shadow-sm p-4 rounded-2xl flex flex-col justify-between gap-3 transition text-right';
            if (ind) {
                ind.className = 'pkg-indicator inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-[#0f766e] text-white whitespace-nowrap';
                ind.innerText = '✓ مُحدد';
            }
        } else {
            card.className = 'pkg-card cursor-pointer border border-slate-200 hover:border-teal-400/70 bg-white shadow-2xs p-4 rounded-2xl flex flex-col justify-between gap-3 transition text-right';
            if (ind) {
                ind.className = 'pkg-indicator inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 whitespace-nowrap';
                ind.innerText = 'اختيار';
            }
        }
    });

    // Update Summary Details
    const formattedPrice = formatEgpPrice(pkg.price) + ' ج.م';
    const sName = document.getElementById('paymobServiceName');
    if (sName) sName.innerText = pkg.name + ' (' + pkg.typeName + ')';
    
    const credAdd = document.getElementById('paymobCreditsToAdd');
    if (credAdd) credAdd.innerText = '+' + pkg.credits + ' حصص جديدة (' + pkg.duration + ')';

    const amt = document.getElementById('paymobAmountText');
    if (amt) amt.innerText = formattedPrice;

    const howTo = document.getElementById('howToAmount');
    if (howTo) howTo.innerText = formattedPrice;

    const instapayAmt = document.getElementById('instapayAmountDisplay');
    if (instapayAmt) instapayAmt.innerText = formattedPrice;

    const vodafoneAmt = document.getElementById('vodafoneAmountDisplay');
    if (vodafoneAmt) vodafoneAmt.innerText = formattedPrice;

    const btnTxt = document.getElementById('btnPaymobSubmitText');
    if (btnTxt) btnTxt.innerText = 'تسجيل إشعار سداد (' + formattedPrice + ') - قيد المراجعة';

    updateWhatsAppTransferLink();
}
window.selectRenewalPackage = selectRenewalPackage;
window.openPaymobModal = openPaymobModal;


function updatePayMethodVisual(radioInput) {
    const val = radioInput ? radioInput.value : 'instapay';
    const instapayTab = document.getElementById('payMethodTab_instapay');
    const vodafoneTab = document.getElementById('payMethodTab_vodafone_cash');
    const instapayBox = document.getElementById('instapayDetailsBox');
    const vodafoneBox = document.getElementById('vodafoneDetailsBox');

    if (val === 'vodafone_cash') {
        if (vodafoneTab) {
            vodafoneTab.className = 'pay-method-opt border-2 border-rose-600 bg-rose-50/70 p-3 rounded-2xl text-center cursor-pointer flex flex-col items-center gap-1 font-bold text-rose-950 transition shadow-xs';
        }
        if (instapayTab) {
            instapayTab.className = 'pay-method-opt border-2 border-slate-200 hover:border-slate-300 p-3 rounded-2xl text-center cursor-pointer flex flex-col items-center gap-1 font-semibold text-slate-700 transition';
        }
        if (instapayBox) instapayBox.classList.add('hidden');
        if (vodafoneBox) vodafoneBox.classList.remove('hidden');
    } else {
        if (instapayTab) {
            instapayTab.className = 'pay-method-opt border-2 border-indigo-600 bg-indigo-50/70 p-3 rounded-2xl text-center cursor-pointer flex flex-col items-center gap-1 font-bold text-indigo-950 transition shadow-xs';
        }
        if (vodafoneTab) {
            vodafoneTab.className = 'pay-method-opt border-2 border-slate-200 hover:border-slate-300 p-3 rounded-2xl text-center cursor-pointer flex flex-col items-center gap-1 font-semibold text-slate-700 transition';
        }
        if (instapayBox) instapayBox.classList.remove('hidden');
        if (vodafoneBox) vodafoneBox.classList.add('hidden');
    }

    updateWhatsAppTransferLink();
}

function openPaymobModal(courseName = selectedCourseName) {
    renewalCourseName = courseName || 'مسار القرآن الكريم والتدبر';
    const cBadge = document.getElementById('paymobCourseNameBadge');
    if (cBadge) cBadge.innerText = renewalCourseName;
    
    const sInfo = document.getElementById('paymobStudentInfo');
    const sNameElem = document.getElementById('studentName');
    const sCodeElem = document.getElementById('studentCode');
    if (sInfo && sNameElem) {
        sInfo.innerText = sNameElem.innerText + (sCodeElem ? ' (' + sCodeElem.textContent + ')' : '');
    }

    const cat = getStudentPackagesCategory(renewalCourseName);
    renderRenewalPackageCards(cat);
    selectRenewalPackage(selectedRenewalPackageId);
    updateWhatsAppTransferLink();
    document.getElementById('paymobModal').classList.remove('hidden');
}

function closePaymobModal() {
    document.getElementById('paymobModal').classList.add('hidden');
}

function openReceiptModal(receipt) {
    if (!receipt) return;
    document.getElementById('receiptNumber').innerText = receipt.receipt_number || ('REQ-' + Date.now());
    document.getElementById('receiptStudentName').innerText = receipt.student_name || (document.getElementById('studentName') ? document.getElementById('studentName').innerText : 'طالب الأكاديمية');
    document.getElementById('receiptStudentCode').innerText = receipt.student_code || (document.getElementById('studentCode') ? document.getElementById('studentCode').textContent : 'MNR');
    document.getElementById('receiptCourseName').innerText = receipt.course_name || selectedCourseName;
    
    const rPkg = document.getElementById('receiptPackageName');
    if (rPkg) rPkg.innerText = receipt.package_name || 'باقة تجديد الاشتراك';
    
    const rCred = document.getElementById('receiptCreditsAdded');
    if (rCred) rCred.innerText = '+' + (receipt.credits_added || 4) + ' حصص';

    document.getElementById('receiptAmount').innerText = (receipt.amount !== undefined ? Number(receipt.amount).toFixed(2) : '400.00') + ' ج.م';
    document.getElementById('receiptDate').innerText = (receipt.created_at || new Date().toISOString()).slice(0, 10);
    
    const waText = encodeURIComponent(
        'طلب تجديد اشتراك — أكاديمية منير\n' +
        'رقم الطلب: ' + (receipt.receipt_number || '') + '\n' +
        'اسم الطالب: ' + (receipt.student_name || '') + ' (' + (receipt.student_code || '') + ')\n' +
        'المسار: ' + (receipt.course_name || selectedCourseName) + '\n' +
        'الباقة المطلوبة: ' + (receipt.package_name || '') + '\n' +
        'الحصص المطلوب شحنها: +' + (receipt.credits_added || 4) + ' حصص\n' +
        'المبلغ المحول: ' + (receipt.amount || '') + ' ج.م\n' +
        'طريقة التحويل: ' + (receipt.pay_method_title || 'تحويل بنكي / محفظة') + '\n' +
        'حالة الطلب: قيد المراجعة والاعتماد\n' +
        '------------------------------------\n' +
        'مرفق لسيادتكم صورة إشعار التحويل من التطبيق للاعتماد والشحن فوراً.'
    );
    document.getElementById('btnWhatsAppReceipt').href = 'https://wa.me/201025969295?text=' + waText;
    
    document.getElementById('receiptModal').classList.remove('hidden');
}

function closeReceiptModal() {
    document.getElementById('receiptModal').classList.add('hidden');
}

async function submitPaymobPayment() {
    const pkg = ALL_RENEWAL_PACKAGES.find(p => p.id === selectedRenewalPackageId) || ALL_RENEWAL_PACKAGES[0];
    const btn = document.getElementById('btnPaymobSubmit');
    if (btn.disabled) return;
    const oldTxt = btn.innerHTML;
    btn.innerHTML = '<span>جاري تسجيل الطلب...</span>';
    btn.disabled = true;

    const sName = document.getElementById('studentName') ? document.getElementById('studentName').innerText.trim() : 'طالب الأكاديمية';
    const sCode = document.getElementById('studentCode') ? document.getElementById('studentCode').textContent.trim() : 'MNR';
    const payMethodRadio = document.querySelector('input[name="payMethod"]:checked');
    const payMethod = payMethodRadio ? payMethodRadio.value : 'instapay';
    const methodTitle = (payMethod === 'vodafone_cash') ? 'فودافون كاش (01002530197)' : 'إنستا باي (009348060001)';

    try {
        const studentId = window.currentStudentData?.student?.id;
        if (!window.MonirDB?.isConfigured() || !studentId) {
            throw new Error('Renewal service unavailable');
        }
        const requestKey = JSON.stringify([studentId, renewalCourseName, pkg.id, payMethod]);
        if (pendingRenewalRequest?.key !== requestKey) {
            pendingRenewalRequest = { key: requestKey, number: 'REQ-' + crypto.randomUUID().toUpperCase() };
        }
        const receipt = {
            receipt_number: pendingRenewalRequest.number,
            student_name: sName,
            student_code: sCode,
            course_name: renewalCourseName,
            package_name: pkg.name + ' (' + pkg.typeName + ')',
            credits_added: pkg.credits,
            amount: pkg.price,
            pay_method_title: methodTitle,
            created_at: new Date().toISOString()
        };

        const { error } = await window.MonirDB.getClient().from('notifications').upsert({
            renewal_request_id: receipt.receipt_number,
            student_id: studentId,
            course_name: receipt.course_name,
            title: 'طلب تجديد اشتراك قيد المراجعة (' + pkg.name + ')',
            message: 'تم تسجيل طلب التجديد بقيمة ' + pkg.price + ' ج.م برقم #' + receipt.receipt_number + '. يرجى إرسال صورة إشعار التحويل عبر واتساب ليتم تفعيل الحصص.',
            type: 'renewal_pending',
            action_url: '/student.html'
        }, { onConflict: 'renewal_request_id', ignoreDuplicates: true });
        if (error) throw error;

        pendingRenewalRequest = null;
        closePaymobModal();
        openReceiptModal(receipt);
        void loadNotifications();
    } catch (error) {
        console.warn('[Student renewal]', error);
        alert('تعذّر تأكيد تسجيل طلب التجديد. يمكنك إعادة المحاولة أو التواصل عبر واتساب.');
    } finally {
        btn.innerHTML = oldTxt;
        btn.disabled = false;
    }
}

function refreshData() {
    loadStudentProfile();
    loadNotifications();
    loadGeneralLectures();
}

// ==========================================
// GENERAL ACADEMY LECTURES & QUIZZES SYSTEM
// ==========================================

async function loadGeneralLectures() {
    try {
        let quizzes = [];
        if (window.MonirDB && window.MonirDB.isConfigured()) {
            try {
                const res = await window.MonirDB.getQuizzes();
                if (res.data && res.data.length > 0) quizzes = res.data;
            } catch(e) {
                console.warn('[Supabase load quizzes failed]', e);
            }
        }
        if (!quizzes || quizzes.length === 0) {
            try {
                const res = await fetch('/api/quizzes');
                if (res.ok) {
                    quizzes = await res.json();
                }
            } catch(e) {}
        }
        if (!quizzes || quizzes.length === 0) {
            if (window.MOCK_DEFAULT_QUIZZES && window.MOCK_DEFAULT_QUIZZES.length > 0) {
                quizzes = window.MOCK_DEFAULT_QUIZZES;
            } else if (window.MOCK_DATA && window.MOCK_DATA.quizzes && window.MOCK_DATA.quizzes.length > 0) {
                quizzes = window.MOCK_DATA.quizzes;
            }
        }
        cachedGeneralQuizzes = quizzes || [];

        // Load student submissions
        let subs = [];
        // 1. Load from localStorage first
        const storageKey = 'monir_student_quiz_submissions_' + currentStudentId;
        try {
            subs = JSON.parse(localStorage.getItem(storageKey) || '[]');
        } catch(e) { subs = []; }

        // 2. Merge with Supabase
        if (window.MonirDB && window.MonirDB.isConfigured()) {
            try {
                const subRes = await window.MonirDB.getStudentQuizSubmissions(currentStudentId);
                if (subRes && subRes.data && subRes.data.length > 0) {
                    subRes.data.forEach(r => {
                        if (!subs.some(s => Number(s.quiz_id) === Number(r.quiz_id))) subs.push(r);
                    });
                }
            } catch(e) {}
        }

        // 3. Merge with API Mock
        if (!subs || subs.length === 0) {
            try {
                const subRes = await fetch('/api/student/' + currentStudentId + '/quizzes');
                if (subRes.ok) {
                    const apiSubs = await subRes.json();
                    if (Array.isArray(apiSubs)) {
                        apiSubs.forEach(r => {
                            if (!subs.some(s => Number(s.quiz_id) === Number(r.quiz_id))) subs.push(r);
                        });
                    }
                }
            } catch(e) {}
        }
        cachedStudentSubmissions = subs || [];

        renderGeneralTrackView();
        renderGradebookTranscript();
        if (typeof syncZoomLiveStatusAll === 'function') {
            syncZoomLiveStatusAll();
        }
    } catch(err) {
        console.error('[General Lectures Load Error]:', err);
    }
}

function selectGeneralTrack(trackKey) {
    currentGeneralTrack = trackKey;
    
    // Sync dropdown menu if present
    const sel = document.getElementById('selectStudentGeneralTrack');
    if (sel && sel.value !== trackKey) {
        sel.value = trackKey;
    }

    renderGeneralTrackView();
}

function parseQuizMeta(quiz) {
    if (!quiz) return {};
    try {
        return typeof quiz.description === 'string' ? JSON.parse(quiz.description) : (quiz.description || {});
    } catch(e) {
        return { summary_text: quiz.description || '' };
    }
}

// ==========================================
// Zoom Live Link & Age/Time Gating Engine
// ==========================================

function getCairoTimeInfo() {
    const urlParams = new URLSearchParams(window.location.search);
    
    let simDay = null;
    if (urlParams.has('sim_day')) {
        simDay = parseInt(urlParams.get('sim_day'), 10);
    }

    // Support simulation for testing via URL: ?sim_time=14:05 (HH:MM in 24h format)
    if (urlParams.has('sim_time')) {
        const parts = urlParams.get('sim_time').split(':');
        const h = parseInt(parts[0], 10);
        const m = parseInt(parts[1] || '0', 10);
        let dayOfWeek = (simDay !== null && !isNaN(simDay)) ? simDay : 1;
        if (simDay === null) {
            try {
                const now = new Date();
                const cairoStr = now.toLocaleString('en-US', { timeZone: 'Africa/Cairo', hour12: false });
                dayOfWeek = new Date(cairoStr).getDay();
            } catch(e) {
                dayOfWeek = new Date().getDay();
            }
        }
        return {
            hours: h,
            minutes: m,
            totalMinutes: h * 60 + m,
            localHours: h,
            localMinutes: m,
            localTotalMinutes: h * 60 + m,
            dayOfWeek: dayOfWeek,
            isSimulated: true
        };
    }

    try {
        const now = new Date();
        const cairoStr = now.toLocaleString('en-US', { timeZone: 'Africa/Cairo', hour12: false });
        const cairoDate = new Date(cairoStr);
        const ch = cairoDate.getHours();
        const cm = cairoDate.getMinutes();

        const lh = now.getHours();
        const lm = now.getMinutes();

        let dayOfWeek = (simDay !== null && !isNaN(simDay)) ? simDay : cairoDate.getDay();

        return {
            hours: ch,
            minutes: cm,
            totalMinutes: ch * 60 + cm,
            localHours: lh,
            localMinutes: lm,
            localTotalMinutes: lh * 60 + lm,
            dayOfWeek: dayOfWeek,
            isSimulated: (simDay !== null)
        };
    } catch(e) {
        const now = new Date();
        const h = now.getHours();
        const m = now.getMinutes();
        let dayOfWeek = (simDay !== null && !isNaN(simDay)) ? simDay : now.getDay();
        return {
            hours: h,
            minutes: m,
            totalMinutes: h * 60 + m,
            localHours: h,
            localMinutes: m,
            localTotalMinutes: h * 60 + m,
            dayOfWeek: dayOfWeek,
            isSimulated: (simDay !== null)
        };
    }
}

function getSundayTafsirStatus(studentAge) {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('sim_age')) {
        studentAge = parseInt(urlParams.get('sim_age'), 10);
    }
    const age = (studentAge !== undefined && studentAge !== null && !isNaN(studentAge)) ? parseInt(studentAge, 10) : 9;
    
    // Strictly for 10 years and older
    if (age < SUNDAY_TAFSIR_CONFIG.minAge) {
        return {
            isEligible: false,
            isVisible: false,
            isWithinWindow: false,
            zoomUrl: SUNDAY_TAFSIR_CONFIG.url,
            label: SUNDAY_TAFSIR_CONFIG.label,
            timeLabel: SUNDAY_TAFSIR_CONFIG.timeLabel
        };
    }

    // Testing simulation flags
    if (urlParams.has('test_sunday') || urlParams.has('sim_sunday') || urlParams.get('force_live') === 'sunday') {
        return {
            isEligible: true,
            isVisible: true,
            isWithinWindow: true,
            zoomUrl: SUNDAY_TAFSIR_CONFIG.url,
            label: SUNDAY_TAFSIR_CONFIG.label,
            timeLabel: SUNDAY_TAFSIR_CONFIG.timeLabel
        };
    }

    const timeInfo = getCairoTimeInfo();
    const day = timeInfo.dayOfWeek;
    const cairoMins = timeInfo.totalMinutes;
    const localMins = (timeInfo.localTotalMinutes !== undefined) ? timeInfo.localTotalMinutes : cairoMins;

    // Day 0 = Sunday
    const isSunday = (day === 0);
    const inWindowCairo = isSunday && (cairoMins >= SUNDAY_TAFSIR_CONFIG.openMins && cairoMins <= SUNDAY_TAFSIR_CONFIG.endMins);
    const inWindowLocal = isSunday && (localMins >= SUNDAY_TAFSIR_CONFIG.openMins && localMins <= SUNDAY_TAFSIR_CONFIG.endMins);
    const isWithinWindow = inWindowCairo || inWindowLocal;

    return {
        isEligible: true,
        isVisible: true,
        isWithinWindow: isWithinWindow,
        zoomUrl: SUNDAY_TAFSIR_CONFIG.url,
        label: SUNDAY_TAFSIR_CONFIG.label,
        timeLabel: SUNDAY_TAFSIR_CONFIG.timeLabel
    };
}


function getTuesdayGirlsTafsirStatus(studentAge, studentGender) {
    const urlParams = new URLSearchParams(window.location.search);
    let age = (studentAge !== undefined && studentAge !== null && !isNaN(studentAge)) ? parseInt(studentAge, 10) : 9;
    if (urlParams.has('sim_age')) {
        age = parseInt(urlParams.get('sim_age'), 10);
    }
    let gender = studentGender;
    if (urlParams.has('sim_gender')) {
        gender = urlParams.get('sim_gender');
    }
    if (!gender || (gender !== 'f' && gender !== 'm')) {
        const s = (window.currentStudentData && window.currentStudentData.student) || {};
        const sName = s.name || '';
        const sCode = s.student_code || s.id || currentStudentId;
        const sExplicit = s.gender || s.parent_name;
        gender = guessStudentGender(sName, sExplicit, sCode);
    }

    const userRole = (window.currentLoggedInUser && window.currentLoggedInUser.role) || 
                     (window.currentSessionUser && window.currentSessionUser.role) || 
                     urlParams.get('role');
    const isAdminOrSupervisor = (userRole === 'admin' || userRole === 'teacher' || urlParams.has('supervisor') || urlParams.has('all_cohorts'));

    // Strictly for girls under 10
    const isTargetAudience = (gender === 'f' && age < 10);

    if (!isTargetAudience && !isAdminOrSupervisor) {
        return {
            isEligible: false,
            isVisible: false,
            isWithinWindow: false,
            zoomUrl: TUESDAY_GIRLS_TAFSIR_CONFIG.url,
            label: TUESDAY_GIRLS_TAFSIR_CONFIG.label,
            timeLabel: TUESDAY_GIRLS_TAFSIR_CONFIG.timeLabel
        };
    }

    // Testing simulation flags
    if (urlParams.has('test_tuesday') || urlParams.has('sim_tuesday') || urlParams.get('force_live') === 'tuesday') {
        return {
            isEligible: true,
            isVisible: true,
            isWithinWindow: true,
            zoomUrl: TUESDAY_GIRLS_TAFSIR_CONFIG.url,
            label: TUESDAY_GIRLS_TAFSIR_CONFIG.label,
            timeLabel: TUESDAY_GIRLS_TAFSIR_CONFIG.timeLabel
        };
    }

    const timeInfo = getCairoTimeInfo();
    const day = timeInfo.dayOfWeek;
    const cairoMins = timeInfo.totalMinutes;
    const localMins = (timeInfo.localTotalMinutes !== undefined) ? timeInfo.localTotalMinutes : cairoMins;

    // Day 2 = Tuesday
    const isTuesday = (day === 2);
    const inWindowCairo = isTuesday && (cairoMins >= TUESDAY_GIRLS_TAFSIR_CONFIG.openMins && cairoMins <= TUESDAY_GIRLS_TAFSIR_CONFIG.endMins);
    const inWindowLocal = isTuesday && (localMins >= TUESDAY_GIRLS_TAFSIR_CONFIG.openMins && localMins <= TUESDAY_GIRLS_TAFSIR_CONFIG.endMins);
    const isWithinWindow = inWindowCairo || inWindowLocal;

    return {
        isEligible: true,
        isVisible: true,
        isWithinWindow: isWithinWindow,
        isEnded: isTuesday && (cairoMins > TUESDAY_GIRLS_TAFSIR_CONFIG.endMins),
        zoomUrl: TUESDAY_GIRLS_TAFSIR_CONFIG.url,
        label: TUESDAY_GIRLS_TAFSIR_CONFIG.label,
        timeLabel: TUESDAY_GIRLS_TAFSIR_CONFIG.timeLabel
    };
}


function getWednesdayTafsirStatus(studentAge, studentGender) {
    const urlParams = new URLSearchParams(window.location.search);
    let age = (studentAge !== undefined && studentAge !== null && !isNaN(studentAge)) ? parseInt(studentAge, 10) : 9;
    if (urlParams.has('sim_age')) {
        age = parseInt(urlParams.get('sim_age'), 10);
    }
    let gender = studentGender;
    if (urlParams.has('sim_gender')) {
        gender = urlParams.get('sim_gender');
    }
    if (!gender || (gender !== 'f' && gender !== 'm')) {
        const s = (window.currentStudentData && window.currentStudentData.student) || {};
        const sName = s.name || '';
        const sCode = s.student_code || s.id || currentStudentId;
        const sExplicit = s.gender || s.parent_name;
        gender = guessStudentGender(sName, sExplicit, sCode);
    }

    const userRole = (window.currentLoggedInUser && window.currentLoggedInUser.role) || 
                     (window.currentSessionUser && window.currentSessionUser.role) || 
                     urlParams.get('role');
    const isAdminOrSupervisor = (userRole === 'admin' || userRole === 'teacher' || urlParams.has('supervisor') || urlParams.has('all_cohorts'));

    let matchedKey = null;
    if (gender === 'f') {
        matchedKey = 'girls_10_and_up';
    } else {
        matchedKey = 'boys_under_10';
    }

    const cfg = WEDNESDAY_TAFSIR_CONFIG[matchedKey];
    const isTargetGirl = (gender === 'f' && age >= 10);
    const isTargetBoy = (gender === 'm' && age < 10);
    const isEligible = isTargetGirl || isTargetBoy || isAdminOrSupervisor;

    return {
        isEligible: isEligible,
        isVisible: true,
        isWithinWindow: true, // Link is always open as requested
        isEnded: false,
        cohortKey: matchedKey,
        cfg: cfg,
        zoomUrl: cfg.url,
        label: cfg.label,
        timeLabel: cfg.timeLabel
    };
}


const STUDENT_GENDER_OVERRIDES = {
    'ST1088': 'f',
    '1088': 'f',
    'ST0893': 'f',
    '0893': 'f',
    '893': 'f',
    '585': 'f'
};

function guessStudentGender(name, explicitGender, studentCode) {
    const sObj = (window.currentStudentData && window.currentStudentData.student) || {};
    const effectiveCode = studentCode || sObj.student_code || sObj.id || (typeof currentStudentId !== 'undefined' ? currentStudentId : '');
    const effectiveName = name || sObj.name || '';
    const effectiveExplicit = explicitGender || sObj.gender || sObj.parent_name || '';

    // 1. Check explicit gender or parent_name keyword first
    if (effectiveExplicit) {
        const g = String(effectiveExplicit).toLowerCase().trim();
        if (g === 'f' || g === 'female' || g === 'بنت' || g === 'أنثى' || g === 'انثى' || g.includes('female') || g.includes('أنثى') || g.includes('بنت')) return 'f';
        if (g === 'm' || g === 'male' || g === 'ولد' || g === 'ذكر' || g.includes('male') || g.includes('ذكر') || g.includes('ولد')) return 'm';
    }

    // 2. Check student code override
    const code = String(effectiveCode).trim().toUpperCase();
    if (code) {
        if (STUDENT_GENDER_OVERRIDES[code] || STUDENT_GENDER_OVERRIDES[code.replace(/\D/g, '')]) {
            return STUDENT_GENDER_OVERRIDES[code] || STUDENT_GENDER_OVERRIDES[code.replace(/\D/g, '')];
        }
        try {
            const stored = JSON.parse(localStorage.getItem('monir_students_gender_overrides') || '{}');
            if (stored[code]) return stored[code];
            if (stored[code.replace(/\D/g, '')]) return stored[code.replace(/\D/g, '')];
        } catch(e) {}
    }

    // 3. Check central verified registry (master: العمر.xlsx)
    if (typeof window.getStudentGender === 'function') {
        const resolved = window.getStudentGender(effectiveCode, effectiveName, effectiveExplicit);
        if (resolved) return resolved;
    }

    if (!effectiveName) return 'm';
    const trimmed = effectiveName.trim();
    const parts = trimmed.split(/\s+/);
    const firstName = parts[0] || '';

    // Exception: common male Arabic names ending with Ta Marbuta
    const maleNamesWithTa = ['حمزة', 'أسامة', 'طلحة', 'قتادة', 'عبيدة', 'معاوية', 'عكرمة', 'حذيفة', 'عتبة', 'قتيبة', 'سلامة', 'جمعة', 'عطية', 'عرفة', 'شحاتة'];
    if (maleNamesWithTa.includes(firstName)) return 'm';

    const femaleNames = [
        'مريم', 'فاطمة', 'عائشة', 'خديجة', 'زينب', 'سارة', 'نور', 'هدى', 'آلاء', 'دنيا', 'تسنيم',
        'ياسمين', 'سهيلة', 'أميرة', 'منة', 'حبيبة', 'جنى', 'ملك', 'روان', 'رودينا', 'فريدة',
        'كارما', 'ليان', 'ريماس', 'سدرة', 'تالية', 'ريتاج', 'جود', 'حلا', 'ريناد', 'مايا',
        'ندى', 'شهد', 'مروة', 'آية', 'إسراء', 'شيماء', 'إيمان', 'أسماء', 'سلمى', 'هند', 'لين', 'دارين',
        'ريمان', 'رغد', 'رهف', 'لينا', 'تيا', 'تاليا', 'صبا', 'لمى', 'ميرال', 'وتين', 'بسملة', 'بسنت'
    ];
    if (femaleNames.includes(firstName)) return 'f';
    if (firstName.endsWith('ة') || firstName.endsWith('اء') || firstName.endsWith('ى')) return 'f';
    return 'm';
}

function updateGenderBadgeUI(gender) {
    const labelEl = document.getElementById('studentGenderLabel');
    if (!labelEl) return;
    if (gender === 'f') {
        labelEl.innerText = 'طالبة (بنت)';
        labelEl.className = 'inline-block bg-pink-50 border border-pink-200 text-pink-800 text-[10px] font-black px-2 py-0.5 rounded-md';
    } else {
        labelEl.innerText = 'طالب (ولد)';
        labelEl.className = 'inline-block bg-blue-50 border border-blue-200 text-blue-900 text-[10px] font-black px-2 py-0.5 rounded-md';
    }
}

async function toggleStudentGenderFromPortal() {
    const s = (window.currentStudentData && window.currentStudentData.student) || {};
    const code = String(s.student_code || s.id || (typeof currentStudentId !== 'undefined' ? currentStudentId : '') || 'ST1088').trim().toUpperCase();
    const currentGender = guessStudentGender(s.name, s.gender || s.parent_name, code);
    const newGender = (currentGender === 'f') ? 'm' : 'f';

    // 1. Update in-memory
    STUDENT_GENDER_OVERRIDES[code] = newGender;
    if (window.STUDENT_GENDER_MAP) {
        window.STUDENT_GENDER_MAP[code] = newGender;
        const digits = code.replace(/\D/g, '');
        if (digits) window.STUDENT_GENDER_MAP[digits] = newGender;
    }
    if (s) {
        s.gender = newGender;
        s.parent_name = (newGender === 'f') ? 'female' : 'male';
    }

    // 2. Persist to localStorage
    try {
        const stored = JSON.parse(localStorage.getItem('monir_students_gender_overrides') || '{}');
        stored[code] = newGender;
        localStorage.setItem('monir_students_gender_overrides', JSON.stringify(stored));
    } catch(e) {}

    // 3. Persist to Supabase if available
    if (window.MonirDB && window.MonirDB.isConfigured()) {
        try {
            const client = window.MonirDB.getClient();
            const sid = s.id || null;
            if (sid) {
                await client.from('students').update({ parent_name: (newGender === 'f' ? 'female' : 'male') }).eq('id', sid);
            } else if (code) {
                await client.from('students').update({ parent_name: (newGender === 'f' ? 'female' : 'male') }).eq('student_code', code);
            }
        } catch(e) {
            console.warn('[Supabase Gender Update Error]:', e);
        }
    }

    // 4. Update UI
    updateGenderBadgeUI(newGender);
    if (typeof syncZoomLiveStatusAll === 'function') {
        syncZoomLiveStatusAll();
    }

    // Toast feedback
    const label = (newGender === 'f') ? 'طالبة (بنت)' : 'طالب (ولد)';
    if (window.MonirPopup && window.MonirPopup.toast) {
        window.MonirPopup.toast(`تم تغيير تصنيف الطالب إلى ${label} بنجاح!`, 'success');
    } else {
        alert(`تم تغيير تصنيف الطالب إلى ${label} بنجاح!`);
    }
}
window.toggleStudentGenderFromPortal = toggleStudentGenderFromPortal;
window.updateGenderBadgeUI = updateGenderBadgeUI;

function getMondayHadithStatus(studentAge, studentGender) {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('sim_age')) {
        studentAge = parseInt(urlParams.get('sim_age'), 10);
    }
    const age = (studentAge !== undefined && studentAge !== null && !isNaN(studentAge)) ? parseInt(studentAge, 10) : 9;

    let gender = studentGender;
    if (urlParams.has('sim_gender')) {
        gender = urlParams.get('sim_gender');
    }
    if (!gender || (gender !== 'f' && gender !== 'm')) {
        const s = (window.currentStudentData && window.currentStudentData.student) || {};
        const sName = s.name || '';
        const sCode = s.student_code || s.id || currentStudentId;
        const sExplicit = s.gender || s.parent_name;
        gender = guessStudentGender(sName, sExplicit, sCode);
    }

    let cohortKey = 'boys_10_and_up';
    if (gender === 'f') {
        cohortKey = (age < 10) ? 'girls_under_10' : 'girls_10_and_up';
    } else {
        cohortKey = (age < 10) ? 'boys_under_10' : 'boys_10_and_up';
    }

    const cfg = MONDAY_HADITH_CONFIG[cohortKey];

    // Testing simulation flags
    if (urlParams.has('test_hadith') || urlParams.has('sim_hadith') || urlParams.get('force_live') === 'hadith') {
        return {
            isEligible: true,
            isVisible: true,
            isWithinWindow: true,
            zoomUrl: cfg.url,
            label: cfg.label,
            timeLabel: cfg.timeLabel,
            cfg: cfg
        };
    }

    const timeInfo = getCairoTimeInfo();
    const day = timeInfo.dayOfWeek;
    const cairoMins = timeInfo.totalMinutes;
    const localMins = (timeInfo.localTotalMinutes !== undefined) ? timeInfo.localTotalMinutes : cairoMins;

    // Day 1 = Monday
    const isMonday = (day === 1);
    const inWindowCairo = isMonday && (cairoMins >= cfg.openMins && cairoMins <= cfg.endMins);
    const inWindowLocal = isMonday && (localMins >= cfg.openMins && localMins <= cfg.endMins);
    const isWithinWindow = inWindowCairo || inWindowLocal;

    return {
        isEligible: true,
        isVisible: true,
        isWithinWindow: isWithinWindow,
        zoomUrl: cfg.url,
        label: cfg.label,
        timeLabel: cfg.timeLabel,
        cfg: cfg
    };
}

function getZoomLiveLinkStatus(liveUrl, studentAge) {
    const urlParams = new URLSearchParams(window.location.search);
    
    // Age override for testing: ?sim_age=8 or ?sim_age=14
    if (urlParams.has('sim_age')) {
        studentAge = parseInt(urlParams.get('sim_age'), 10);
    }
    const age = (studentAge !== undefined && studentAge !== null && !isNaN(studentAge)) ? parseInt(studentAge, 10) : 9;

    const isKid = (age < 10);
    const cfg = isKid ? ZOOM_CONFIG.kids : ZOOM_CONFIG.adults;
    const targetZoomUrl = cfg.url;
    const groupLabel = cfg.label;
    const timeLabel = cfg.timeLabel;

    // Supervisor check
    const userRole = (window.currentLoggedInUser && window.currentLoggedInUser.role) || 
                     (window.currentSessionUser && window.currentSessionUser.role) || 
                     urlParams.get('role');
    const isAdminOrTeacher = (userRole === 'admin' || userRole === 'teacher' || urlParams.has('supervisor'));

    if (urlParams.has('test_friday') || urlParams.has('sim_friday') || urlParams.has('test_zoom') || (isAdminOrTeacher && urlParams.get('force_live') === '1') || urlParams.get('force_live') === 'friday') {
        return {
            isVisible: true,
            isWithinWindow: true,
            zoomUrl: targetZoomUrl,
            groupLabel: groupLabel,
            timeLabel: timeLabel,
            html: `
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <span class="bg-indigo-900 text-indigo-100 text-[10px] font-black px-2.5 py-1 rounded-lg text-center">وضع المعاينة الفورية (تجريبي)</span>
                    <a href="${targetZoomUrl}" target="_blank" rel="noopener noreferrer" class="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-black px-4 py-2.5 rounded-xl transition shadow flex items-center justify-center gap-2 shrink-0">
                        <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
                        <span>دخول البث المباشر (${isKid ? 'قاعة الأطفال' : 'قاعة الطلاب'})</span>
                    </a>
                </div>
            `
        };
    }

    const timeInfo = getCairoTimeInfo();
    const isFriday = (timeInfo.dayOfWeek === 5);
    const cairoMins = timeInfo.totalMinutes;
    const localMins = (timeInfo.localTotalMinutes !== undefined) ? timeInfo.localTotalMinutes : cairoMins;

    // Strictly enforce age-based schedule ONLY on Friday (Day 5):
    // Kids (<10): 1:50 PM (830) to 2:25 PM (865)
    // Older (>=10): 2:20 PM (860) to 2:50 PM (890)
    function isMinsInWindow(m) {
        if (isKid) {
            return (m >= ZOOM_CONFIG.kids.startMins && m <= ZOOM_CONFIG.kids.endMins);
        } else {
            return (m >= ZOOM_CONFIG.adults.startMins && m <= ZOOM_CONFIG.adults.endMins);
        }
    }

    const isWithinWindow = isFriday && (isMinsInWindow(cairoMins) || isMinsInWindow(localMins));

    if (isWithinWindow) {
        return {
            isVisible: true,
            isWithinWindow: true,
            zoomUrl: targetZoomUrl,
            groupLabel: groupLabel,
            timeLabel: timeLabel,
            html: `
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div class="text-right sm:text-left">
                        <span class="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 text-[11px] font-black px-3 py-1 rounded-full border border-emerald-300">
                            <span class="w-2 h-2 rounded-full bg-emerald-600 animate-ping"></span>
                            <span>البث المباشر متاح الآن لـ ${isKid ? 'الأطفال' : 'الطلاب'} (${timeLabel})</span>
                        </span>
                    </div>
                    <a href="${targetZoomUrl}" target="_blank" rel="noopener noreferrer" class="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-black px-4 py-2.5 rounded-xl transition shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 shrink-0 active:scale-95">
                        <span>دخول محاضرة الزووم المباشرة (${isKid ? 'قاعة الأطفال' : 'قاعة الطلاب'})</span>
                    </a>
                </div>
            `
        };
    }

    if (isAdminOrTeacher) {
        return {
            isVisible: false,
            isWithinWindow: false,
            isSupervisor: true,
            zoomUrl: targetZoomUrl,
            groupLabel: groupLabel,
            timeLabel: timeLabel,
            html: `
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div class="bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1.5 rounded-xl text-[11px] font-bold">
                        <span>مقفل للطلاب (${groupLabel} | الموعد: ${timeLabel})</span>
                    </div>
                    <a href="${targetZoomUrl}" target="_blank" rel="noopener noreferrer" class="bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-black px-3 py-2 rounded-xl transition flex items-center justify-center gap-1.5">
                        <span>دخول كمعلم/مشرف (Zoom)</span>
                    </a>
                </div>
            `
        };
    }

    return {
        isVisible: false,
        isWithinWindow: false,
        zoomUrl: targetZoomUrl,
        groupLabel: groupLabel,
        timeLabel: timeLabel,
        html: `
            <div class="bg-slate-100 border border-slate-200 text-slate-600 px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-not-allowed">
                <div>
                    <span class="block text-[11px] text-slate-700 font-black">مقفول — يفتح الجمعة (${timeLabel})</span>
                    <span class="text-[10px] text-indigo-700 font-extrabold">${groupLabel}</span>
                </div>
            </div>
        `
    };
}

function updateFridayScheduleNoticeByAge(studentAge) {
    const slotKids = document.getElementById('slotNoticeKids');
    const slotAdults = document.getElementById('slotNoticeAdults');
    if (!slotKids || !slotAdults) return;

    const age = (studentAge !== undefined && studentAge !== null && !isNaN(studentAge)) ? parseInt(studentAge, 10) : 9;

    // Show ONLY the matching slot for the student (Kids vs Adults)
    if (age < 10) {
        slotKids.classList.remove('hidden');
        slotAdults.classList.add('hidden');
    } else {
        slotKids.classList.add('hidden');
        slotAdults.classList.remove('hidden');
    }
}

function updateMondayHadithNoticeByStudent(studentAge, studentGender) {
    const slotG1 = document.getElementById('hadithSlotGirlsUnder10');
    const slotG2 = document.getElementById('hadithSlotGirls10AndUp');
    const slotB1 = document.getElementById('hadithSlotBoysUnder10');
    const slotB2 = document.getElementById('hadithSlotBoys10AndUp');

    if (!slotG1 || !slotG2 || !slotB1 || !slotB2) return;

    const urlParams = new URLSearchParams(window.location.search);
    const userRole = (window.currentLoggedInUser && window.currentLoggedInUser.role) || 
                     (window.currentSessionUser && window.currentSessionUser.role) || 
                     urlParams.get('role');
    const isAdminOrTeacher = (userRole === 'admin' || userRole === 'teacher' || urlParams.has('supervisor') || urlParams.has('all_cohorts'));

    if (isAdminOrTeacher) {
        slotG1.classList.remove('hidden');
        slotG2.classList.remove('hidden');
        slotB1.classList.remove('hidden');
        slotB2.classList.remove('hidden');
        return;
    }

    const age = (studentAge !== undefined && studentAge !== null && !isNaN(studentAge)) ? parseInt(studentAge, 10) : 9;
    let gender = studentGender;
    if (!gender || (gender !== 'f' && gender !== 'm')) {
        const s = (window.currentStudentData && window.currentStudentData.student) || {};
        const sName = s.name || '';
        const sExplicit = s.gender || s.parent_name || '';
        const sCode = s.student_code || s.id || currentStudentId;
        gender = guessStudentGender(sName, sExplicit, sCode);
    }

    // Hide all cohorts first
    slotG1.classList.add('hidden');
    slotG2.classList.add('hidden');
    slotB1.classList.add('hidden');
    slotB2.classList.add('hidden');

    // Show ONLY the single cohort dedicated to this student
    if (gender === 'f') {
        if (age < 10) {
            slotG1.classList.remove('hidden');
        } else {
            slotG2.classList.remove('hidden');
        }
    } else {
        if (age < 10) {
            slotB1.classList.remove('hidden');
        } else {
            slotB2.classList.remove('hidden');
        }
    }
}

function updateWednesdayTafsirNoticeByStudent(studentAge, studentGender) {
    const slotG = document.getElementById('wednesdaySlotGirls10AndUp');
    const slotB = document.getElementById('wednesdaySlotBoysUnder10');
    const notTargeted = document.getElementById('wednesdaySlotNotTargeted');
    const badgeG = document.getElementById('wednesdayTargetBadgeGirls');
    const badgeB = document.getElementById('wednesdayTargetBadgeBoys');

    if (!slotG || !slotB) return;

    const urlParams = new URLSearchParams(window.location.search);
    const userRole = (window.currentLoggedInUser && window.currentLoggedInUser.role) || 
                     (window.currentSessionUser && window.currentSessionUser.role) || 
                     urlParams.get('role');
    const isAdminOrTeacher = (userRole === 'admin' || userRole === 'teacher' || urlParams.has('supervisor') || urlParams.has('all_cohorts'));

    if (isAdminOrTeacher) {
        slotG.classList.remove('hidden');
        slotB.classList.remove('hidden');
        if (badgeG) badgeG.classList.remove('hidden');
        if (badgeB) badgeB.classList.remove('hidden');
        if (notTargeted) notTargeted.classList.add('hidden');
        return;
    }

    const age = (studentAge !== undefined && studentAge !== null && !isNaN(studentAge)) ? parseInt(studentAge, 10) : 9;
    let gender = studentGender;
    if (!gender || (gender !== 'f' && gender !== 'm')) {
        const s = (window.currentStudentData && window.currentStudentData.student) || {};
        const sName = s.name || '';
        const sExplicit = s.gender || s.parent_name || '';
        const sCode = s.student_code || s.id || currentStudentId;
        gender = guessStudentGender(sName, sExplicit, sCode);
    }

    // Hide both slots initially
    slotG.classList.add('hidden');
    slotB.classList.add('hidden');
    if (badgeG) badgeG.classList.add('hidden');
    if (badgeB) badgeB.classList.add('hidden');
    if (notTargeted) notTargeted.classList.add('hidden');

    // Girls NEVER see Boys, and Boys NEVER see Girls!
    if (gender === 'f') {
        if (age >= 10) {
            slotG.classList.remove('hidden');
            slotG.classList.add('ring-2', 'ring-pink-500', 'bg-pink-50/60');
            if (badgeG) badgeG.classList.remove('hidden');
        } else {
            if (notTargeted) {
                notTargeted.classList.remove('hidden');
                notTargeted.innerText = 'هذه الحلقة مخصصة لفئة البنات (10 سنوات فما فوق). موعد حلقتكِ كان أمس الثلاثاء.';
            }
        }
    } else {
        if (age < 10) {
            slotB.classList.remove('hidden');
            slotB.classList.add('ring-2', 'ring-blue-500', 'bg-blue-50/60');
            if (badgeB) badgeB.classList.remove('hidden');
        } else {
            if (notTargeted) {
                notTargeted.classList.remove('hidden');
                notTargeted.innerText = 'هذه الحلقة مخصصة لفئة الأولاد (أقل من 10 سنوات). موعد فئتك في جدول المسابقة.';
            }
        }
    }
}

function syncZoomLiveStatusAll() {
    let studentAge = (window.currentStudentAge !== undefined) ? window.currentStudentAge : 
                       ((window.currentStudentData && window.currentStudentData.student && window.currentStudentData.student.age) ? parseInt(window.currentStudentData.student.age) : 9);
    
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('sim_age')) {
        studentAge = parseInt(urlParams.get('sim_age'), 10);
        window.currentStudentAge = studentAge;
    }

    const s = (window.currentStudentData && window.currentStudentData.student) || {};
    const sName = s.name || '';
    const sExplicitGender = s.gender || s.parent_name || '';
    const sCode = s.student_code || s.id || currentStudentId;
    let sGender = guessStudentGender(sName, sExplicitGender, sCode);
    if (urlParams.has('sim_gender')) {
        sGender = urlParams.get('sim_gender');
    }

    const timeInfo = getCairoTimeInfo();

    // 1. Filter Friday, Monday, and Wednesday notices strictly for the student's cohort
    updateFridayScheduleNoticeByAge(studentAge);
    updateMondayHadithNoticeByStudent(studentAge, sGender);
    updateWednesdayTafsirNoticeByStudent(studentAge, sGender);
    if (typeof updateGenderBadgeUI === 'function') { updateGenderBadgeUI(sGender); }

    const isKid = (studentAge < 10);
    const cfg = isKid ? ZOOM_CONFIG.kids : ZOOM_CONFIG.adults;
    const zoomUrl = cfg.url;
    const status = getZoomLiveLinkStatus(zoomUrl, studentAge);

    // 1.1 Friday Header Live Badge
    const fridayBadge = document.getElementById('fridayLiveBadgeSlot');
    if (fridayBadge) {
        if (status.isWithinWindow) {
            fridayBadge.innerHTML = `
                <a href="${zoomUrl}" target="_blank" rel="noopener noreferrer" class="bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs px-4 py-2 rounded-xl shadow transition flex items-center justify-center gap-1.5 animate-pulse text-center w-full sm:w-auto">
                    <span class="w-2 h-2 rounded-full bg-white animate-ping"></span>
                    <span>دخول البث المباشر (${isKid ? 'الأطفال' : 'الطلاب'})</span>
                </a>
            `;
        } else {
            fridayBadge.innerHTML = `
                <span class="text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg block text-center whitespace-nowrap shadow-2xs">
                    مقفول — يفتح الجمعة ${isKid ? '1:50 م' : '2:20 م'}
                </span>
            `;
        }
    }

    // 1.2 Friday Cohort Slot Action Buttons
    const slotKidsAction = document.getElementById('slotNoticeKidsAction');
    const slotAdultsAction = document.getElementById('slotNoticeAdultsAction');

    if (slotKidsAction) {
        if (isKid && status.isWithinWindow) {
            slotKidsAction.innerHTML = `
                <a href="${ZOOM_CONFIG.kids.url}" target="_blank" rel="noopener noreferrer" class="w-full sm:w-auto bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs px-4 py-2 rounded-xl shadow transition flex items-center justify-center gap-1.5 animate-pulse text-center">
                    <span class="w-2 h-2 rounded-full bg-white animate-ping"></span>
                    <span>دخول البث المباشر (Zoom)</span>
                </a>
            `;
        } else {
            slotKidsAction.innerHTML = `
                <span class="w-full sm:w-auto bg-slate-100 text-slate-500 border border-slate-200 font-bold text-xs px-3.5 py-2 rounded-xl block text-center whitespace-nowrap cursor-not-allowed">
                    مقفول — يفتح الجمعة 1:50 م
                </span>
            `;
        }
    }

    if (slotAdultsAction) {
        if (!isKid && status.isWithinWindow) {
            slotAdultsAction.innerHTML = `
                <a href="${ZOOM_CONFIG.adults.url}" target="_blank" rel="noopener noreferrer" class="w-full sm:w-auto bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs px-4 py-2 rounded-xl shadow transition flex items-center justify-center gap-1.5 animate-pulse text-center">
                    <span class="w-2 h-2 rounded-full bg-white animate-ping"></span>
                    <span>دخول البث المباشر (Zoom)</span>
                </a>
            `;
        } else {
            slotAdultsAction.innerHTML = `
                <span class="w-full sm:w-auto bg-slate-100 text-slate-500 border border-slate-200 font-bold text-xs px-3.5 py-2 rounded-xl block text-center whitespace-nowrap cursor-not-allowed">
                    مقفول — يفتح الجمعة 2:20 م
                </span>
            `;
        }
    }

    // 2. Sunday Tafsir Lecture Notice & Action Handling (الأحد - فئة 10 سنوات فما فوق فقط)
    const sundayCard = document.getElementById('sundayTafsirNoticeCard');
    const sundayAction = document.getElementById('sundayTafsirActionContainer');
    const sundaySlot = document.getElementById('sundayTafsirActionSlot');
    const sundayStatus = getSundayTafsirStatus(studentAge);

    if (sundayCard) {
        if (studentAge >= 10) {
            sundayCard.classList.remove('hidden');
            if (sundayAction) {
                if (sundayStatus.isWithinWindow) {
                    sundayAction.innerHTML = `
                        <a href="${SUNDAY_TAFSIR_CONFIG.url}" target="_blank" rel="noopener noreferrer" class="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-4 py-2 rounded-xl shadow transition flex items-center justify-center gap-1.5 animate-pulse text-center w-full sm:w-auto">
                            <span class="w-2 h-2 rounded-full bg-white animate-ping"></span>
                            <span>انضم لمحاضرة التفسير الآن (Zoom)</span>
                        </a>
                    `;
                } else {
                    sundayAction.innerHTML = `
                        <span class="text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg block text-center whitespace-nowrap shadow-2xs">
                            مقفول — يفتح الأحد 7:50 م
                        </span>
                    `;
                }
            }
            if (sundaySlot) {
                if (sundayStatus.isWithinWindow) {
                    sundaySlot.innerHTML = `
                        <a href="${SUNDAY_TAFSIR_CONFIG.url}" target="_blank" rel="noopener noreferrer" class="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-4 py-2 rounded-xl shadow transition flex items-center justify-center gap-1.5 animate-pulse text-center">
                            <span class="w-2 h-2 rounded-full bg-white animate-ping"></span>
                            <span>دخول المحاضرة الآن (Zoom)</span>
                        </a>
                    `;
                } else {
                    sundaySlot.innerHTML = `
                        <span class="w-full sm:w-auto bg-slate-100 text-slate-500 border border-slate-200 font-bold text-xs px-3.5 py-2 rounded-xl block text-center whitespace-nowrap cursor-not-allowed">
                            مقفول — يفتح الأحد 7:50 م
                        </span>
                    `;
                }
            }
        } else {
            sundayCard.classList.add('hidden');
        }
    }

    // 2.1 Tuesday Girls Tafsir Lecture (جلسة التفسير والتدبر للبنات أقل من 10 سنوات - الثلاثاء)
    const tuesdayCard = document.getElementById('tuesdayGirlsTafsirNoticeCard');
    const tuesdayAction = document.getElementById('tuesdayGirlsTafsirActionContainer');
    const tuesdaySlot = document.getElementById('tuesdayGirlsTafsirActionSlot');
    const tuesdayStatus = getTuesdayGirlsTafsirStatus(studentAge, sGender);

    if (tuesdayCard) {
        if (tuesdayStatus.isVisible) {
            tuesdayCard.classList.remove('hidden');
            if (tuesdayStatus.isWithinWindow) {
                const activeBtnHtml = `
                    <a href="${TUESDAY_GIRLS_TAFSIR_CONFIG.url}" target="_blank" rel="noopener noreferrer" class="bg-pink-600 hover:bg-pink-700 text-white font-black text-xs px-4 py-2 rounded-xl shadow transition flex items-center justify-center gap-1.5 animate-pulse text-center w-full sm:w-auto">
                        <span class="w-2 h-2 rounded-full bg-white animate-ping"></span>
                        <span>دخول الحلقة 2 الآن (Zoom)</span>
                    </a>
                `;
                if (tuesdayAction) tuesdayAction.innerHTML = activeBtnHtml;
                if (tuesdaySlot) tuesdaySlot.innerHTML = activeBtnHtml;
            } else if (tuesdayStatus.isEnded) {
                const endedHtml = `
                    <span class="text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg block text-center whitespace-nowrap">
                        انتهت جلسة اليوم
                    </span>
                `;
                if (tuesdayAction) tuesdayAction.innerHTML = endedHtml;
                if (tuesdaySlot) tuesdaySlot.innerHTML = endedHtml;
            } else {
                const dayPrefix = (timeInfo.dayOfWeek === 2) ? 'اليوم ' : 'الثلاثاء ';
                const lockedHtml = `
                    <span class="text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg block text-center whitespace-nowrap">
                        مقفول — يفتح ${dayPrefix}8:20 م
                    </span>
                `;
                if (tuesdayAction) tuesdayAction.innerHTML = lockedHtml;
                if (tuesdaySlot) tuesdaySlot.innerHTML = lockedHtml;
            }
        } else {
            tuesdayCard.classList.add('hidden');
        }
    }

    // 2.2 Wednesday Tafsir Lecture Notice & Action Handling (جلسة التفسير والتدبر - الأربعاء)
    const wednesdayCard = document.getElementById('wednesdayTafsirNoticeCard');
    const wednesdayAction = document.getElementById('wednesdayTafsirActionContainer');
    const wednesdayActionGirls = document.getElementById('wednesdayActionSlotGirls10AndUp');
    const wednesdayActionBoys = document.getElementById('wednesdayActionSlotBoysUnder10');
    const wednesdayBadgeGirls = document.getElementById('wednesdayTargetBadgeGirls');
    const wednesdayBadgeBoys = document.getElementById('wednesdayTargetBadgeBoys');
    const wednesdaySlotGirls = document.getElementById('wednesdaySlotGirls10AndUp');
    const wednesdaySlotBoys = document.getElementById('wednesdaySlotBoysUnder10');

    const wednesdayStatus = getWednesdayTafsirStatus(studentAge, sGender);
    const isTargetGirl = (sGender === 'f' && studentAge >= 10);
    const isTargetBoy = (sGender === 'm' && studentAge < 10);

    if (wednesdayCard) {
        // Active Zoom button for Girls (always open)
        if (wednesdayActionGirls) {
            wednesdayActionGirls.innerHTML = `
                <a href="${WEDNESDAY_TAFSIR_CONFIG.girls_10_and_up.url}" target="_blank" rel="noopener noreferrer" class="w-full sm:w-auto bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-700 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow transition flex items-center justify-center gap-1.5 text-center">
                    <span>دخول حلقة البنات الآن (Zoom)</span>
                </a>
            `;
        }

        // Active Zoom button for Boys (always open)
        if (wednesdayActionBoys) {
            wednesdayActionBoys.innerHTML = `
                <a href="${WEDNESDAY_TAFSIR_CONFIG.boys_under_10.url}" target="_blank" rel="noopener noreferrer" class="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow transition flex items-center justify-center gap-1.5 text-center">
                    <span>دخول حلقة الأولاد الآن (Zoom)</span>
                </a>
            `;
        }

        // Header Action for Wednesday card (always active link for the student's cohort)
        if (wednesdayAction) {
            const isGirl = (sGender === 'f');
            const targetUrl = (isGirl && studentAge >= 10) ? WEDNESDAY_TAFSIR_CONFIG.girls_10_and_up.url : WEDNESDAY_TAFSIR_CONFIG.boys_under_10.url;
            const targetLabel = (isGirl && studentAge >= 10) ? 'دخول حلقة البنات (Zoom)' : ((!isGirl && studentAge < 10) ? 'دخول حلقة الأولاد (Zoom)' : 'دخول حلقة التفسير (Zoom)');
            wednesdayAction.innerHTML = `
                <a href="${targetUrl}" target="_blank" rel="noopener noreferrer" class="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs px-4 py-2 rounded-xl shadow transition flex items-center justify-center gap-1.5 text-center w-full sm:w-auto">
                    <span>${targetLabel}</span>
                </a>
            `;
        }
    }

    // 3. Monday Hadith Lecture Notice & Action Handling (مجلس الحديث - الإثنين)
    const hadithCard = document.getElementById('mondayHadithNoticeCard');
    const hadithAction = document.getElementById('mondayHadithActionContainer');
    const hadithStatus = getMondayHadithStatus(studentAge, sGender);

    if (hadithCard) {
        hadithCard.classList.remove('hidden');
        const openTimeLabel = (hadithStatus && hadithStatus.cfg && hadithStatus.cfg.openMins === 1100) ? '6:20 م' : '7:20 م';
        const dayPrefix = (timeInfo.dayOfWeek === 1) ? 'اليوم ' : 'الإثنين ';

        if (hadithAction && hadithStatus) {
            if (hadithStatus.isWithinWindow) {
                hadithAction.innerHTML = `
                    <a href="${hadithStatus.zoomUrl}" target="_blank" rel="noopener noreferrer" class="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs px-4 py-2 rounded-xl shadow transition flex items-center justify-center gap-1.5 animate-pulse text-center w-full sm:w-auto">
                        <span class="w-2 h-2 rounded-full bg-white animate-ping"></span>
                        <span>دخول المجلس الآن (${hadithStatus.label})</span>
                    </a>
                `;
            } else {
                hadithAction.innerHTML = `
                    <span class="text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg block text-center whitespace-nowrap shadow-2xs">
                        مقفول — يفتح ${dayPrefix}${openTimeLabel}
                    </span>
                `;
            }
        }

        // Cohort slots
        const cohortActions = [
            { id: 'hadithActionSlotGirlsUnder10', key: 'girls_under_10', time: '6:20 م' },
            { id: 'hadithActionSlotGirls10AndUp', key: 'girls_10_and_up', time: '7:20 م' },
            { id: 'hadithActionSlotBoysUnder10', key: 'boys_under_10', time: '7:20 م' },
            { id: 'hadithActionSlotBoys10AndUp', key: 'boys_10_and_up', time: '7:20 م' }
        ];

        cohortActions.forEach(item => {
            const el = document.getElementById(item.id);
            if (!el) return;
            const cfg = MONDAY_HADITH_CONFIG[item.key];
            const userRole = (window.currentLoggedInUser && window.currentLoggedInUser.role) || 
                             (window.currentSessionUser && window.currentSessionUser.role) || 
                             urlParams.get('role');
            const isSupervisor = (userRole === 'admin' || userRole === 'teacher' || urlParams.has('supervisor') || urlParams.has('test') || urlParams.has('preview'));
            const isThisCohortActive = (hadithStatus && hadithStatus.isWithinWindow && (hadithStatus.cfg === cfg || (urlParams.has('all_cohorts') || urlParams.has('supervisor'))));

            if (isThisCohortActive || isSupervisor) {
                el.innerHTML = `
                    <a href="${cfg.url}" target="_blank" rel="noopener noreferrer" class="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs px-4 py-2 rounded-xl shadow transition flex items-center justify-center gap-1.5 animate-pulse text-center">
                        <span class="w-2 h-2 rounded-full bg-white animate-ping"></span>
                        <span>دخول المجلس الآن (${cfg.platform})</span>
                    </a>
                `;
            } else {
                el.innerHTML = `
                    <span class="w-full sm:w-auto bg-slate-100 text-slate-500 border border-slate-200 font-bold text-xs px-3.5 py-2 rounded-xl block text-center whitespace-nowrap cursor-not-allowed">
                        مقفول — يفتح ${dayPrefix}${item.time}
                    </span>
                `;
            }
        });
    }

    // 4. Top Real-time Zoom Live Notification Banner (Permanently disabled per request to avoid confusion)
    const banner = document.getElementById('liveZoomBroadcastBanner');
    if (banner) {
        banner.classList.add('hidden');
        banner.classList.remove('flex');
        banner.style.display = 'none';
    }
    if (false && banner) {
        // Wednesday Tafsir: بنات >= 10 أو أولاد < 10
        const isWednesdayTarget = (sGender === 'f' && studentAge >= 10) || (sGender === 'm' && studentAge < 10);
        if (wednesdayStatus && wednesdayStatus.isWithinWindow && isWednesdayTarget) {
            banner.classList.remove('hidden');
            banner.classList.add('flex');
            if (bannerLink) bannerLink.href = wednesdayStatus.zoomUrl;
            const isGirls = (sGender === 'f' && studentAge >= 10);
            if (titleEl) {
                titleEl.innerText = isGirls 
                    ? 'جلسة التفسير والتدبر (الحلقة الثانية) متاحة الآن للبنات (10 سنوات فما فوق)!' 
                    : 'جلسة التفسير والتدبر (الحلقة الثانية) متاحة الآن للأولاد (أقل من 10 سنوات)!';
            }
            if (subEl) {
                subEl.innerText = '"ماذا يدخل أذني… وإلى أين يأخذ قلبي؟" • انضم الآن للقاعة عبر Zoom';
            }
        } else if (tuesdayStatus && tuesdayStatus.isWithinWindow && tuesdayStatus.isVisible) {
            banner.classList.remove('hidden');
            banner.classList.add('flex');
            if (bannerLink) bannerLink.href = TUESDAY_GIRLS_TAFSIR_CONFIG.url;
            if (titleEl) {
                titleEl.innerText = 'جلسة التفسير والتدبر (الحلقة الثانية) متاحة الآن للبنات!';
            }
            if (subEl) {
                subEl.innerText = '"ماذا يدخل أذني… وإلى أين يأخذ قلبي؟" • انضمي الآن للقاعة مع المعلمة عبر Zoom';
            }
        } else if (hadithStatus && hadithStatus.isWithinWindow) {
            banner.classList.remove('hidden');
            banner.classList.add('flex');
            if (bannerLink) bannerLink.href = hadithStatus.zoomUrl;
            if (titleEl) {
                titleEl.innerText = `مجلس الحديث الشريف المباشر (${hadithStatus.label}) متاح الآن!`;
            }
            if (subEl) {
                subEl.innerText = `حلقة الحديث النبوية بدأت الآن • انضم للقاعة مع المعلم والمشرفين عبر (${hadithStatus.cfg.platform})`;
            }
        } else if (sundayStatus && sundayStatus.isWithinWindow && studentAge >= 10) {
            banner.classList.remove('hidden');
            banner.classList.add('flex');
            if (bannerLink) bannerLink.href = SUNDAY_TAFSIR_CONFIG.url;
            if (titleEl) {
                titleEl.innerText = 'محاضرة التفسير والتدبر (Zoom) مفتوحة ومتاحة الآن!';
            }
            if (subEl) {
                subEl.innerText = 'المحاضرة العامة المجانية للطلاب (10 سنوات فما فوق) بدأت الآن • انضم الآن للقاعة مجاناً دون خصم أي رصيد';
            }
        } else if (status.isWithinWindow) {
            banner.classList.remove('hidden');
            banner.classList.add('flex');
            if (bannerLink) bannerLink.href = zoomUrl;
            if (titleEl) {
                titleEl.innerText = (studentAge < 10) 
                    ? 'حلقة البث المباشر (Zoom) للأطفال والناشئة بدأت الآن!' 
                    : 'محاضرة البث المباشر (Zoom) للطلاب بدأت الآن!';
            }
            if (subEl) {
                subEl.innerText = (studentAge < 10)
                    ? 'الموعد المخصص لفئتك (أقل من 10 سنوات): الجمعة من 1:50 م إلى 2:25 م • انضم الآن للقاعة مع المعلم'
                    : 'الموعد المخصص لفئتك (10 سنوات فأكثر): الجمعة من 2:20 م إلى 2:50 م • انضم الآن للقاعة مع المعلم';
            }
        } else {
            banner.classList.add('hidden');
            banner.classList.remove('flex');
        }
    }

    // 4.1 Schedule Notices Dropdown Active Badge & Today's Indicator
    const schedBadge = document.getElementById('schedActiveBadge');
    const isLiveActive = (status && status.isWithinWindow) || 
                         (sundayStatus && sundayStatus.isWithinWindow && studentAge >= 10) || 
                         (hadithStatus && hadithStatus.isWithinWindow) ||
                         (tuesdayStatus && tuesdayStatus.isWithinWindow && tuesdayStatus.isVisible) ||
                         (wednesdayStatus && wednesdayStatus.isWithinWindow);
    if (schedBadge) {
        if (isLiveActive) {
            schedBadge.classList.remove('hidden');
            if (typeof toggleScheduleNoticesDropdown === 'function') {
                toggleScheduleNoticesDropdown(true);
            }
        } else {
            schedBadge.classList.add('hidden');
        }
    }

    const todayBadge = document.getElementById('todayLectureBadge');
    if (todayBadge) {
        const isTodayTarget = (timeInfo.dayOfWeek === 3 && (isTargetGirl || isTargetBoy)) ||
                              (timeInfo.dayOfWeek === 2 && tuesdayStatus && tuesdayStatus.isVisible) ||
                              (timeInfo.dayOfWeek === 1) ||
                              (timeInfo.dayOfWeek === 0 && studentAge >= 10) ||
                              (timeInfo.dayOfWeek === 5);
        if (isTodayTarget) {
            todayBadge.classList.remove('hidden');
        } else {
            todayBadge.classList.add('hidden');
        }
    }

    // 5. Refresh General Track Card
    if (typeof renderGeneralTrackView === 'function') {
        const c = document.getElementById('generalTrackCardContainer');
        if (c) renderGeneralTrackView();
    }

    // 6. Update Tafsir & Hadith Video Summary Card UI
    if (typeof updateTafsirVideoCardUI === 'function') {
        updateTafsirVideoCardUI();
    }
    if (typeof updateHadithVideoCardUI === 'function') {
        updateHadithVideoCardUI();
    }
    if (typeof updateTajweedVideoCardUI === 'function') {
        updateTajweedVideoCardUI();
    }
}

if (!window.__zoomLiveTimerStarted) {
    window.__zoomLiveTimerStarted = true;
    setTimeout(() => {
        if (typeof syncZoomLiveStatusAll === 'function') {
            syncZoomLiveStatusAll();
        }
    }, 100);
    setInterval(() => {
        if (typeof syncZoomLiveStatusAll === 'function') {
            syncZoomLiveStatusAll();
        }
    }, 5000);
}

function renderGeneralTrackView() {
    const container = document.getElementById('generalTrackCardContainer');
    if (!container) return;

    const curStudentAge = (window.currentStudentAge !== undefined)
        ? Number(window.currentStudentAge)
        : ((window.currentStudentData?.student?.age) ? parseInt(window.currentStudentData.student.age, 10) : 9);

    // Find quiz/summary matching trackKey & student's age cohort (excluding monthly exams)
    let matchingQuizzes = (cachedGeneralQuizzes || []).filter(q => {
        const meta = parseQuizMeta(q);
        if (meta.is_monthly_exam) return false;
        const trackMatch = meta.track
            ? (meta.track === currentGeneralTrack)
            : (currentGeneralTrack === 'tajweed' ? (q.title && q.title.includes('تجويد'))
                : currentGeneralTrack === 'tafsir' ? (q.title && q.title.includes('تفسير'))
                : currentGeneralTrack === 'hadith' ? (q.title && q.title.includes('حديث'))
                : false);
        if (!trackMatch) return false;
        if (meta.age_group === 'under_10' && curStudentAge >= 10) return false;
        if (meta.age_group === '10_plus' && curStudentAge < 10) return false;
        return true;
    }).sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));

    // High quality built-in fallback so the card is never blank or stuck on loading
    let quiz;
    if (currentGeneralTrack === 'tafsir') {
        const targetQid = window.__selectedTafsirQuizId || 102;
        quiz = matchingQuizzes.find(q => q.id === targetQid);
        if (!quiz && matchingQuizzes.length > 0) {
            quiz = matchingQuizzes[0];
        }
    } else if (matchingQuizzes.length > 0) {
        quiz = matchingQuizzes[0];
    }

    if (!quiz) {
        if (currentGeneralTrack === 'hadith') {
            quiz = {
                id: 104,
                title: "مجلس الحديث — الحلقة الثانية: «لو محدش شايفك… من ستكون؟»",
                course: "الحديث الشريف والسنة النبوية",
                block: 2,
                total_points: 15,
                description: JSON.stringify({
                    track: "hadith",
                    week_number: 2,
                    summary_text: "مجلس الحديث النبوي الشريف — الحلقة الثانية بعنوان: «لو محدش شايفك… من ستكون؟» في مدارسة أحاديث المراقبة والإخلاص وتزكية النفس.",
                    records_unlocked: false
                })
            };
        } else if (currentGeneralTrack === 'tafsir') {
            const epFallbacks = {
                102: {
                    id: 102,
                    title: "مسار التفسير والتدبر — الحلقة الأولى: «كتاب حكيم… يغيّر اختياراتي»",
                    audio_url: "audio/podcast_ep1.mp3",
                    summary_text: "الحلقة الأولى من بودكاست «من يدلني؟» بعنوان «كتاب حكيم… يغيّر اختياراتي». تتناول كيف يجعلنا القرآن نميز بين الخير والشر ونختار الأفضل دائماً."
                },
                105: {
                    id: 105,
                    title: "مسار التفسير والتدبر — الحلقة الثانية: «أذنك… وقلبك… وطريقك»",
                    audio_url: "audio/podcast_ep2.mp3",
                    summary_text: "الحلقة الثانية من بودكاست «من يدلني؟» بعنوان «أذنك… وقلبك… وطريقك». تتناول حماية الأذن مما نسمعه لأن ما يدخل الأذن يستقر في القلب ويحدد طريقنا."
                },
                106: {
                    id: 106,
                    title: "مسار التفسير والتدبر — الحلقة الثالثة: «مين قالك؟»",
                    audio_url: "audio/podcast_ep3.mp3",
                    summary_text: "الحلقة الثالثة من بودكاست «من يدلني؟» بعنوان «مين قالك؟». تتناول التثبت من الكلام وعدم تصديق الشائعات أو نشرها دون بينة عملاً بهدي القرآن."
                },
                107: {
                    id: 107,
                    title: "مسار التفسير والتدبر — الحلقة الرابعة: «إيه اللي يخليك حكيم؟»",
                    audio_url: "audio/podcast_ep4.mp3",
                    summary_text: "الحلقة الرابعة من بودكاست «من يدلني؟» بعنوان «إيه اللي يخليك حكيم؟». تتناول معنى الحكمة القرآنية ووضع كل شيء في موضعه الصحيح بحسن الفهم والتصرف."
                }
            };
            const targetQid = window.__selectedTafsirQuizId || 102;
            const chosen = epFallbacks[targetQid] || epFallbacks[102];
            quiz = {
                id: chosen.id,
                title: chosen.title,
                course: "التفسير والتدبر",
                block: 1,
                total_points: 15,
                description: JSON.stringify({
                    track: "tafsir",
                    week_number: 1,
                    summary_text: chosen.summary_text,
                    records_unlocked: true,
                    audio_url: chosen.audio_url
                })
            };
        } else {
            quiz = {
                id: 101,
                title: "محاضرة التجويد ومخارج الحروف — الأسبوع الثاني",
                course: "أحكام التجويد",
                block: 2,
                total_points: 15,
                description: JSON.stringify({
                    track: "tajweed",
                    week_number: 2,
                    summary_text: "محاضرة التجويد الأسبوعية يوم الجمعة مع تطبيق عملي للأحكام.",
                    records_unlocked: false
                })
            };
        }
    }

    const meta = parseQuizMeta(quiz);
    if (currentGeneralTrack === 'tafsir') {
        meta.records_unlocked = true;
        if (!meta.audio_url) {
            const audioMap = {
                102: 'audio/podcast_ep1.mp3',
                105: 'audio/podcast_ep2.mp3',
                106: 'audio/podcast_ep3.mp3',
                107: 'audio/podcast_ep4.mp3'
            };
            meta.audio_url = audioMap[quiz.id] || 'audio/podcast_ep1.mp3';
        }
    }
    const sub = (cachedStudentSubmissions || []).find(s => s.quiz_id === quiz.id);

    const studentAge = (window.currentStudentAge !== undefined) ? window.currentStudentAge : 
                       ((window.currentStudentData && window.currentStudentData.student && window.currentStudentData.student.age) ? parseInt(window.currentStudentData.student.age) : 9);
    const s = (window.currentStudentData && window.currentStudentData.student) || {};
    const sName = s.name || '';
    const sCode = s.student_code || s.id || currentStudentId;
    const sExplicit = s.gender || s.parent_name || '';
    const sGender = guessStudentGender(sName, sExplicit, sCode);

    const zoomStatus = getZoomLiveLinkStatus(meta.live_url, studentAge);
    const sundayStatus = getSundayTafsirStatus(studentAge);
    const hadithStatus = getMondayHadithStatus(studentAge, sGender);
    const wednesdayStatus = (typeof getWednesdayTafsirStatus === 'function') ? getWednesdayTafsirStatus(studentAge, sGender) : null;

    const trackTitles = {
        'tajweed': 'مسار أحكام التجويد ومخارج الحروف',
        'tafsir': 'مسار التفسير وتدبر آيات القرآن الكريم',
        'hadith': 'مسار الحديث الشريف والسنة النبوية'
    };

    const trackBadge = trackTitles[currentGeneralTrack] || quiz.title;

    let submissionBadgeHtml = '';
    if (sub) {
        const isPerfect = (sub.score >= (sub.total_points || 15));
        submissionBadgeHtml = `
            <div class="bg-emerald-50 border border-emerald-300 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs">
                <div class="flex items-center gap-2.5">
                    <span class="w-9 h-9 rounded-xl ${isPerfect ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'} flex items-center justify-center font-black text-xs shrink-0">
                        ${isPerfect ? 'امتياز' : 'ناجح'}
                    </span>
                    <div>
                        <strong class="font-black text-slate-900 block">تم حل الاختبار الأسبوعي بنجاح!</strong>
                        <span class="text-slate-600 text-[11px]">الدرجة المحققة: <strong class="text-emerald-700 font-black">${sub.score} من ${sub.total_points || 15} درجة</strong> (${sub.percentage}%)</span>
                    </div>
                </div>
                <button onclick="openQuizModalForId(${quiz.id})" class="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold px-3 py-1.5 rounded-xl transition text-[11px] shrink-0 cursor-pointer">
                    إعادة المحاولة
                </button>
            </div>
        `;
    }

    // Dynamic Live Button Header based on track
    let headerLiveActionHtml = '';
    if (currentGeneralTrack === 'hadith') {
        if (hadithStatus && hadithStatus.isWithinWindow) {
            headerLiveActionHtml = `
                <a href="${hadithStatus.zoomUrl}" target="_blank" rel="noopener noreferrer" class="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs px-4 py-2 rounded-xl transition shadow flex items-center justify-center gap-1.5 animate-pulse">
                    <span class="w-2 h-2 rounded-full bg-white animate-ping"></span>
                    <span>دخول المجلس الآن (${hadithStatus.label}) ↗</span>
                </a>
            `;
        } else {
            const openTimeLabel = (hadithStatus && hadithStatus.cfg && hadithStatus.cfg.openMins === 1100) ? '6:20 م' : '7:20 م';
            const dayPrefix = (timeInfo.dayOfWeek === 1) ? 'اليوم ' : 'الإثنين ';
            headerLiveActionHtml = `
                <span class="bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold px-3 py-1.5 rounded-xl cursor-not-allowed">
                    مقفول — يفتح ${dayPrefix}${openTimeLabel}
                </span>
            `;
        }
    } else if (currentGeneralTrack === 'tafsir') {
        const isBoyTarget = (sGender === 'm' && studentAge < 10);
        const isGirlTarget = (sGender === 'f' && studentAge >= 10);
        const tafsirUrl = (wednesdayStatus && wednesdayStatus.zoomUrl) ? wednesdayStatus.zoomUrl : (isBoyTarget ? WEDNESDAY_TAFSIR_CONFIG.boys_under_10.url : WEDNESDAY_TAFSIR_CONFIG.girls_10_and_up.url);
        const btnLabel = isBoyTarget ? 'دخول حلقة الأولاد (Zoom)' : (isGirlTarget ? 'دخول حلقة البنات (Zoom)' : 'دخول حلقة التفسير (Zoom)');
        headerLiveActionHtml = `
            <a href="${tafsirUrl}" target="_blank" rel="noopener noreferrer" class="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs px-4 py-2 rounded-xl transition shadow flex items-center justify-center gap-1.5">
                <span>${btnLabel} ↗</span>
            </a>
        `;
    } else {
        headerLiveActionHtml = zoomStatus.html || '';
    }

    // Schedule Row based on track
    let scheduleRowHtml = '';
    if (currentGeneralTrack === 'hadith') {
        scheduleRowHtml = `
            <div class="bg-indigo-50/60 p-3 rounded-xl border border-indigo-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div>
                    <span class="text-[10px] font-bold text-indigo-800 block">موعد مجلس الحديث لفئتك (${hadithStatus.label}):</span>
                    <strong class="text-indigo-950 font-black text-xs sm:text-sm">${hadithStatus.cfg.timeLabel}</strong>
                </div>
                <div class="text-[11px] font-bold text-indigo-700">
                    المنصة: <span class="font-extrabold underline">${hadithStatus.cfg.platform}</span>
                </div>
            </div>
        `;
    } else if (currentGeneralTrack === 'tafsir') {
        let wedText = '';
        if (sGender === 'f') {
            wedText = (studentAge <= 10) 
                ? 'كل ثلاثاء الساعة 8:30 م (بنات من 6 إلى 10 سنوات)' 
                : 'كل أربعاء الساعة 5:00 م (بنات 11 سنة فيما فوق)';
        } else {
            wedText = (studentAge <= 10) 
                ? 'كل أربعاء الساعة 6:30 م (أولاد من 6 إلى 10 سنوات)' 
                : 'كل أحد الساعة 8:00 م (أولاد 11 سنة فيما فوق)';
        }
        scheduleRowHtml = `
            <div class="bg-emerald-50/60 p-3 rounded-xl border border-emerald-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div>
                    <span class="text-[10px] font-bold text-emerald-800 block">موعد مسار التفسير والتدبر — الحلقة الثانية:</span>
                    <strong class="text-emerald-950 font-black text-xs sm:text-sm">${wedText}</strong>
                </div>
                <div class="text-[11px] font-bold text-emerald-700">
                    المنصة: <span class="font-extrabold underline">Zoom</span>
                </div>
            </div>
        `;
    } else {
        scheduleRowHtml = `
            <div class="bg-white p-2.5 rounded-xl border border-slate-200">
                ${(studentAge < 10) ? `
                    <span class="text-[10px] font-bold text-slate-400 block">موعد فئة الأطفال (أقل من 10 سنوات):</span>
                    <strong class="text-slate-800 font-extrabold text-[11px]">الجمعة 1:50 م - 2:25 م</strong>
                ` : `
                    <span class="text-[10px] font-bold text-slate-400 block">موعد فئة الطلاب (10 سنوات فما فوق):</span>
                    <strong class="text-slate-800 font-extrabold text-[11px]">الجمعة 2:20 م - 2:50 م</strong>
                `}
            </div>
        `;
    }

    // Voice note lock text
    let voiceNoteLockText = 'موعد المحاضرة كل جمعة.. التسجيلات الصوتية (الريكوردات) مقفولة وتفتح فور انتهاء المحاضرة وإضافتها.';
    if (currentGeneralTrack === 'hadith') {
        voiceNoteLockText = 'موعد مجلس الحديث اليوم الإثنين.. التسجيلات الصوتية (الريكوردات) مقفولة حالياً وتفتح فور انتهاء المجلس وإضافتها بواسطة المشرفين.';
    } else if (currentGeneralTrack === 'tafsir') {
        voiceNoteLockText = 'موعد المحاضرة كل أحد.. التسجيلات الصوتية (الريكوردات) مقفولة وتفتح فور انتهاء المحاضرة وإضافتها.';
    }

    const tafsirEpisodesBar = (currentGeneralTrack === 'tafsir') ? `
        <div class="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div class="flex items-center gap-2">
                <span class="text-xs font-black text-indigo-950">حلقات بودكاست التفسير («من يدلني؟»):</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="selectTafsirEpisode(102)" class="px-3 py-1.5 text-xs font-black rounded-xl transition cursor-pointer ${quiz.id === 102 ? 'bg-indigo-900 text-white shadow-xs' : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'}">الحلقة 1</button>
                <button type="button" onclick="selectTafsirEpisode(105)" class="px-3 py-1.5 text-xs font-black rounded-xl transition cursor-pointer ${quiz.id === 105 ? 'bg-indigo-900 text-white shadow-xs' : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'}">الحلقة 2</button>
                <button type="button" onclick="selectTafsirEpisode(106)" class="px-3 py-1.5 text-xs font-black rounded-xl transition cursor-pointer ${quiz.id === 106 ? 'bg-indigo-900 text-white shadow-xs' : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'}">الحلقة 3</button>
                <button type="button" onclick="selectTafsirEpisode(107)" class="px-3 py-1.5 text-xs font-black rounded-xl transition cursor-pointer ${quiz.id === 107 ? 'bg-indigo-900 text-white shadow-xs' : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'}">الحلقة 4</button>
                <button type="button" onclick="openTafsirVideoModal()" class="px-3 py-1.5 text-xs font-black rounded-xl bg-[#1F274B] hover:bg-[#2D396E] text-white transition flex items-center gap-1 shadow-xs ml-1 cursor-pointer">
                    <span>مشاهدة المرئي ملخص الشهر الأول</span>
                </button>
                <a href="podcast.html" class="px-3 py-1.5 text-xs font-black rounded-xl bg-amber-500 hover:bg-amber-600 text-white transition flex items-center gap-1 shadow-xs ml-1">
                    <span>المكتبة الصوتية كاملة</span>
                </a>
            </div>
        </div>
    ` : '';

    const hadithEpisodesBar = (currentGeneralTrack === 'hadith') ? `
        <div class="bg-teal-50/70 border border-teal-100 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div class="flex items-center gap-2">
                <span class="text-xs font-black text-teal-950">مجلس الحديث الشريف:</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="openHadithVideoModal()" class="px-3 py-1.5 text-xs font-black rounded-xl bg-[#134E4A] hover:bg-[#115E59] text-white transition flex items-center gap-1 shadow-xs cursor-pointer">
                    <span>مشاهدة المرئي ملخص الشهر الأول</span>
                </button>
            </div>
        </div>
    ` : '';

    const tajweedEpisodesBar = (currentGeneralTrack === 'tajweed') ? `
        <div class="bg-purple-50/70 border border-purple-100 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div class="flex items-center gap-2">
                <span class="text-xs font-black text-purple-950">مسار أحكام التجويد ومخارج الحروف:</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="openTajweedVideoModal()" class="px-3 py-1.5 text-xs font-black rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] text-white transition flex items-center gap-1 shadow-xs cursor-pointer">
                    <span>مشاهدة المرئي ملخص الشهر الأول</span>
                </button>
            </div>
        </div>
    ` : '';

    container.innerHTML = `
        <div class="bg-gradient-to-br from-slate-50 via-indigo-50/20 to-white border border-indigo-100 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
            ${tafsirEpisodesBar}
            ${hadithEpisodesBar}
            ${tajweedEpisodesBar}
            <!-- Header Row -->
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-indigo-100/60 pb-3">
                <div>
                    <div class="flex items-center gap-2 mb-1">
                        <span class="text-[11px] font-black text-indigo-900 bg-indigo-100/80 px-2.5 py-0.5 rounded-full">${trackBadge}</span>
                        <span class="text-[10px] font-bold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-md">الأسبوع ${meta.week_number || 2}</span>
                    </div>
                    <h4 class="text-sm sm:text-base font-black text-slate-900">${quiz.title}</h4>
                </div>
                ${headerLiveActionHtml}
            </div>

            <!-- Schedules Info -->
            <div class="text-xs">
                ${scheduleRowHtml}
            </div>

            <!-- Voice Summary & Player -->
            ${(meta.records_unlocked && meta.audio_url) ? `
                <div class="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2">
                            <strong class="text-xs sm:text-sm font-extrabold text-slate-900">الملخص الصوتي للمحاضرة (Voice Note)</strong>
                        </div>
                        <span class="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">مشغل مدمج</span>
                    </div>
                    <p class="text-[11px] text-slate-600 leading-relaxed">${meta.summary_text || 'استمع إلى تلخيص المعلم المباشر لأهم نقاط المحاضرة وتطبيقاتها العملية.'}</p>
                    <div class="pt-1">
                        <audio controls class="w-full h-10 rounded-xl" style="accent-color: #1F274B;">
                            <source src="${meta.audio_url}" type="audio/mpeg">
                            متصفحك لا يدعم مشغل الصوت المدمج.
                        </audio>
                    </div>
                </div>
            ` : `
                <div class="bg-slate-50/90 p-4 rounded-2xl border-2 border-dashed border-slate-200 text-center space-y-2">
                    <div class="flex items-center justify-center gap-2 text-slate-700 font-black text-xs sm:text-sm">
                        <span>التسجيل الصوتي للمحاضرة (الريكورد) مقفول حالياً</span>
                    </div>
                    <p class="text-[11px] text-slate-500 font-bold leading-relaxed max-w-lg mx-auto">
                        ${voiceNoteLockText}
                    </p>
                </div>
            `}

            <!-- Monthly Comprehensive Exam ( ملخص الشهر الأول - 40 درجة ) -->
            ${(() => {
                const stAge = getStudentAgeForExams();
                const tafsirQuizInfo = (stAge >= 10)
                    ? { id: 1005, title: 'اختبار التفسير «من يدلّني؟» — من 10 إلى 16 سنة', desc: 'اختبار شامل للفئة العمرية (10 – 16 سنة): 10 أسئلة اختر الإجابة الأدق + 10 أسئلة صح وخطأ.' }
                    : { id: 1001, title: 'اختبار التفسير «من يدلّني؟» — أقل من 10 سنوات', desc: 'اختبار شامل للفئة العمرية (أقل من 10 سنوات): 10 أسئلة اختيار من متعدد + 10 أسئلة صح وخطأ.' };
                const hadithQuizInfo = (stAge >= 10)
                    ? { id: 1006, title: 'اختبار الحديث «من يدلني؟» — من 10 إلى 16 سنة', desc: 'اختبار شامل للأحاديث (5 – 8 من الأربعين النووية) للفئة العمرية (10 – 16 سنة): 10 أسئلة اختر الإجابة الأدق + 10 أسئلة صح وخطأ.' }
                    : { id: 1002, title: 'اختبار الحديث «من يدلني؟» — أقل من 10 سنوات', desc: 'اختبار شامل للأحاديث (5 – 8 من الأربعين النووية) للفئة العمرية (أقل من 10 سنوات): 10 أسئلة اختيار من متعدد + 10 أسئلة صح وخطأ.' };
                const trackMonthlyMap = {
                    'tafsir': tafsirQuizInfo,
                    'hadith': hadithQuizInfo,
                    'tajweed': { id: 1003, title: 'اختبار محققي التجويد — أحكام النون الساكنة والتنوين', desc: 'اختبار شامل (10 أسئلة اختيار من متعدد + 10 أسئلة صح وخطأ) في أحكام النون الساكنة والتنوين والنون والميم المشددتين واللحن الجلي.' }
                };
                const mInfo = trackMonthlyMap[currentGeneralTrack];
                if (!mInfo) return '';

                const mSub = (cachedStudentSubmissions || []).find(s => s.quiz_id === mInfo.id || (s.quiz_title || '').includes(mInfo.title));
                const now = new Date();
                const startWindow = new Date('2026-10-16T00:00:00');
                const endWindow = new Date('2026-11-30T23:59:59+02:00');

                return `
                    <div class="bg-gradient-to-r from-[#171D3B] via-[#1F274B] to-[#2B3564] text-white p-4 sm:p-4.5 rounded-2xl shadow-md border border-indigo-900/60 mt-3 space-y-3">
                        <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-indigo-700/50 pb-2.5">
                            <div>
                                <div class="flex items-center gap-2 mb-1">
                                    <span class="text-[10px] font-black text-amber-300 bg-amber-400/20 px-2.5 py-0.5 rounded-full border border-amber-300/30">الامتحان الشهري الشامل</span>
                                    <span class="text-[10px] text-indigo-200 font-bold">20 سؤالاً • 40 درجة</span>
                                </div>
                                <strong class="text-sm sm:text-base font-black text-white block">${mInfo.title}</strong>
                            </div>
                            <span class="text-[11px] font-bold text-amber-200 bg-amber-950/50 px-3 py-1 rounded-xl border border-amber-400/30">
                                ${(mInfo.id === 1001 || mInfo.id === 1002 || mInfo.id === 1003 || mInfo.id === 1005 || mInfo.id === 1006) ? 'متاح الآن للحل • تصحيح ومراجعة فورية' : 'متاح في فترة الامتحان الشهري'}
                            </span>
                        </div>

                        <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                            <p class="text-xs text-indigo-100 leading-relaxed max-w-xl">
                                ${mSub ? `تم أداء الامتحان بنجاح. نتيجتك المعتمدة: <strong class="text-amber-300 font-black">${mSub.score} من ${mSub.total_points || 40} درجة</strong> (${mSub.percentage || Math.round((mSub.score / 40) * 100)}%). يمكنك مراجعة الإجابات النموذجية وأخطائك في أي وقت.` : mInfo.desc}
                            </p>
                            <div class="w-full sm:w-auto shrink-0">
                                ${mSub ? `
                                    <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                        <button type="button" onclick="viewQuizReview(${mInfo.id})" class="w-full sm:w-auto bg-[#1F274B] hover:bg-[#2D396E] text-white font-black text-xs px-4 py-2.5 rounded-xl transition shadow cursor-pointer">
                                            عرض النتيجة السابقة
                                        </button>
                                        <button type="button" onclick="startQuiz(${mInfo.id})" class="w-full sm:w-auto bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-5 py-2.5 rounded-xl transition shadow cursor-pointer">
                                            بدء الامتحان (متاح حتى 12:00 منتصف الليل)
                                        </button>
                                    </div>
                                ` : `
                                    <button type="button" onclick="startQuiz(${mInfo.id})" class="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-5 py-2.5 rounded-xl transition shadow cursor-pointer">
                                        بدء الامتحان الشهري (40 درجة)
                                    </button>
                                `}
                            </div>
                        </div>
                    </div>
                `;
            })()}

            <!-- Download Video / PDF Summary & Launch Quiz Row -->
            ${meta.video_url ? `
                <a href="${meta.video_url}" target="_blank" rel="noopener noreferrer" class="bg-purple-700 hover:bg-purple-800 text-white font-black text-xs p-3.5 rounded-2xl transition flex items-center justify-center gap-2 shadow-sm">
                    <div class="text-center">
                        <div class="font-black text-white text-xs">مشاهدة ملخص الفيديو ${meta.age_group === 'under_10' ? '(أقل من 10 سنوات)' : (meta.age_group === '10_plus' ? '(10 سنوات فأكثر)' : '')}</div>
                        <div class="text-[10px] text-purple-100 font-normal">اضغط لفتح فيديو الشرح والملخص مباشرةً</div>
                    </div>
                </a>
            ` : ''}
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <!-- PDF Section -->
                ${(meta.records_unlocked && meta.pdf_url) ? `
                    <a href="${meta.pdf_url}" target="_blank" class="bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-extrabold text-xs p-3 rounded-2xl transition flex items-center justify-center gap-2 shadow-xs group">
                        <div class="text-right">
                            <div class="font-black text-slate-900 text-xs">تحميل ملخص المحاضرة (PDF)</div>
                            <div class="text-[10px] text-slate-500 font-normal">جاهز للقراءة والطباعة والمراجعة</div>
                        </div>
                    </a>
                ` : `
                    <div class="bg-slate-50 border-2 border-dashed border-slate-200 p-3.5 rounded-2xl flex items-center justify-center gap-2 text-slate-500 text-xs font-black shadow-2xs">
                        <span>ملف التلخيص (PDF) مقفول (سيفتحه المشرفون قريباً)</span>
                    </div>
                `}

                <!-- Quiz Launcher Button -->
                ${sub ? `
                    <button type="button" onclick="openQuizModalForId(${quiz.id})" class="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs p-3.5 rounded-2xl transition shadow flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]">
                        <div class="text-right">
                            <div class="font-black text-white text-xs">مراجعة درجات الاختبار الأسبوعي</div>
                            <div class="text-[10px] text-emerald-100 font-normal">تم الحل بنجاح (${sub.score} من ${sub.total_points || 15} درجة)</div>
                        </div>
                    </button>
                ` : `
                    <button type="button" onclick="openQuizModalForId(${quiz.id})" class="bg-indigo-900 hover:bg-indigo-800 text-white font-black text-xs p-3.5 rounded-2xl transition shadow flex items-center justify-center gap-2 cursor-pointer">
                        <div class="text-right">
                            <div class="font-black text-white text-xs">بدء الاختبار الأسبوعي (15 درجة)</div>
                            <div class="text-[10px] text-indigo-200 font-normal">انقر للإجابة وحساب النقاط الفورية</div>
                        </div>
                    </button>
                `}
            </div>

            <!-- Existing Submission Status (if solved) -->
            ${submissionBadgeHtml}
        </div>
    `;
}

window.selectTafsirEpisode = function(quizId) {
    window.__selectedTafsirQuizId = quizId;
    if (typeof renderGeneralTrackView === 'function') {
        renderGeneralTrackView();
    }
};

// ==========================================
// TAFSIR MONTHLY VIDEO SUMMARY & PROTECTED MODAL
// ==========================================

const TAFSIR_SUMMARY_VIDEOS = {
    boys_under_10: {
        title: 'ملخص الشهر الثاني — فئة الأولاد (9 سنوات فأصغر)',
        id: '1a5iu5DN1h8mnwcZRpQ4Xov7UZXLWZMSo',
        url: 'https://drive.google.com/file/d/1a5iu5DN1h8mnwcZRpQ4Xov7UZXLWZMSo/preview'
    },
    boys_10_and_up: {
        title: 'ملخص الشهر الثاني — فئة الأولاد (10 سنوات فأكبر)',
        id: '11DUclBOnNeWJL4P4WaRiHbTCw5KEfgIL',
        url: 'https://drive.google.com/file/d/11DUclBOnNeWJL4P4WaRiHbTCw5KEfgIL/preview'
    },
    girls_under_10: {
        title: 'ملخص الشهر الثاني — فئة البنات (9 سنوات فأصغر)',
        id: '1f0ve9z3550InsT4tufSz8tVCGj3lLx4r',
        url: 'https://drive.google.com/file/d/1f0ve9z3550InsT4tufSz8tVCGj3lLx4r/preview'
    },
    girls_10_and_up: {
        title: 'ملخص الشهر الثاني — فئة البنات (10 سنوات فأكبر)',
        id: '1d_iyWjHaKKuA0bXFNcG92FbF80z_nHTN',
        url: 'https://drive.google.com/file/d/1d_iyWjHaKKuA0bXFNcG92FbF80z_nHTN/preview'
    }
};

window.getStudentTafsirVideoInfo = function() {
    const s = (window.currentStudentData && window.currentStudentData.student) || window.curStudent || {};
    const sName = window.currentStudentName || s.name || '';
    const sExplicitGender = window.currentStudentGender || s.gender || s.student_gender || s.parent_name || '';
    const sCode = window.currentStudentCode || s.student_code || s.code || s.id || currentStudentId || '';
    const sGender = (typeof guessStudentGender === 'function') 
        ? guessStudentGender(sName, sExplicitGender, sCode) 
        : (sExplicitGender === 'f' || sExplicitGender === 'أنثى' ? 'f' : 'm');
    const studentAge = (window.currentStudentAge !== undefined) ? window.currentStudentAge : (s.age ? parseInt(s.age, 10) : 8);

    const cohortKey = (sGender === 'f') 
        ? ((studentAge >= 10) ? 'girls_10_and_up' : 'girls_under_10')
        : ((studentAge >= 10) ? 'boys_10_and_up' : 'boys_under_10');

    const info = TAFSIR_SUMMARY_VIDEOS[cohortKey] || TAFSIR_SUMMARY_VIDEOS.boys_under_10;
    return { ...info, cohortKey };
};

window.updateTafsirVideoCardUI = function() {
    const card = document.getElementById('tafsirVideoSummaryCard');
    const badge = document.getElementById('tafsirVideoCohortBadge');
    if (!card) return;

    const videoInfo = window.getStudentTafsirVideoInfo();
    if (badge && videoInfo) {
        badge.textContent = videoInfo.title;
    }
};

window.openTafsirVideoModal = function() {
    const modal = document.getElementById('tafsirVideoModal');
    const iframe = document.getElementById('tafsirVideoIframe');
    const titleEl = document.getElementById('tafsirModalCohortTitle');
    const videoInfo = window.getStudentTafsirVideoInfo();
    if (!modal || !iframe || !videoInfo) return;

    if (titleEl) {
        titleEl.textContent = videoInfo.title;
    }
    iframe.src = videoInfo.url;
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
};

window.closeTafsirVideoModal = function() {
    const modal = document.getElementById('tafsirVideoModal');
    const iframe = document.getElementById('tafsirVideoIframe');
    if (iframe) iframe.src = 'about:blank';
    if (modal) {
        modal.classList.remove('video-rotate-landscape');
        modal.classList.add('hidden');
        const indicator = modal.querySelector('.btn-rotate-indicator');
        if (indicator) indicator.textContent = 'تدوير';
    }
    if (document.fullscreenElement) {
        try { document.exitFullscreen(); } catch(e) {}
    }
    if (screen.orientation && typeof screen.orientation.unlock === 'function') {
        try { screen.orientation.unlock(); } catch(e) {}
    }
    document.body.classList.remove('overflow-hidden');
};

// ==========================================
// HADITH MONTHLY VIDEO SUMMARY & PROTECTED MODAL
// ==========================================

const HADITH_SUMMARY_VIDEOS = {
    boys_under_10: {
        title: 'ملخص الشهر الثاني — فئة الأولاد (9 سنوات فأصغر)',
        id: '1EGnLz3VkAY5ei4gffDYzcZDfFDMmy34h',
        url: 'https://drive.google.com/file/d/1EGnLz3VkAY5ei4gffDYzcZDfFDMmy34h/preview'
    },
    boys_10_and_up: {
        title: 'ملخص الشهر الثاني — فئة الأولاد (10 سنوات فأكبر)',
        id: '1Am4H_nENi5s1kA-NwhKMSoyedWLRUxoG',
        url: 'https://drive.google.com/file/d/1Am4H_nENi5s1kA-NwhKMSoyedWLRUxoG/preview'
    },
    girls_under_10: {
        title: 'ملخص الشهر الثاني — فئة البنات (جميع الأعمار)',
        id: '1hYztVFquLsu_5KQVndtsL8lmrkiT5HRO',
        url: 'https://drive.google.com/file/d/1hYztVFquLsu_5KQVndtsL8lmrkiT5HRO/preview'
    },
    girls_10_and_up: {
        title: 'ملخص الشهر الثاني — فئة البنات (جميع الأعمار)',
        id: '1hYztVFquLsu_5KQVndtsL8lmrkiT5HRO',
        url: 'https://drive.google.com/file/d/1hYztVFquLsu_5KQVndtsL8lmrkiT5HRO/preview'
    }
};

window.getStudentHadithVideoInfo = function() {
    const s = (window.currentStudentData && window.currentStudentData.student) || window.curStudent || {};
    const sName = window.currentStudentName || s.name || '';
    const sExplicitGender = window.currentStudentGender || s.gender || s.student_gender || s.parent_name || '';
    const sCode = window.currentStudentCode || s.student_code || s.code || s.id || currentStudentId || '';
    const sGender = (typeof guessStudentGender === 'function') 
        ? guessStudentGender(sName, sExplicitGender, sCode) 
        : (sExplicitGender === 'f' || sExplicitGender === 'أنثى' ? 'f' : 'm');
    const studentAge = (window.currentStudentAge !== undefined) ? window.currentStudentAge : (s.age ? parseInt(s.age, 10) : 8);

    const cohortKey = (sGender === 'f') 
        ? ((studentAge >= 10) ? 'girls_10_and_up' : 'girls_under_10')
        : ((studentAge >= 10) ? 'boys_10_and_up' : 'boys_under_10');

    const info = HADITH_SUMMARY_VIDEOS[cohortKey] || HADITH_SUMMARY_VIDEOS.boys_under_10;
    return { ...info, cohortKey };
};

window.updateHadithVideoCardUI = function() {
    const card = document.getElementById('hadithVideoSummaryCard');
    const badge = document.getElementById('hadithVideoCohortBadge');
    if (!card) return;

    const videoInfo = window.getStudentHadithVideoInfo();
    if (badge && videoInfo) {
        badge.textContent = videoInfo.title;
    }
};

window.openHadithVideoModal = function() {
    const modal = document.getElementById('hadithVideoModal');
    const iframe = document.getElementById('hadithVideoIframe');
    const titleEl = document.getElementById('hadithModalCohortTitle');
    const videoInfo = window.getStudentHadithVideoInfo();
    if (!modal || !iframe || !videoInfo) return;

    if (titleEl) {
        titleEl.textContent = videoInfo.title;
    }
    iframe.src = videoInfo.url;
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
};

window.closeHadithVideoModal = function() {
    const modal = document.getElementById('hadithVideoModal');
    const iframe = document.getElementById('hadithVideoIframe');
    if (iframe) iframe.src = 'about:blank';
    if (modal) {
        modal.classList.remove('video-rotate-landscape');
        modal.classList.add('hidden');
        const indicator = modal.querySelector('.btn-rotate-indicator');
        if (indicator) indicator.textContent = 'تدوير';
    }
    if (document.fullscreenElement) {
        try { document.exitFullscreen(); } catch(e) {}
    }
    if (screen.orientation && typeof screen.orientation.unlock === 'function') {
        try { screen.orientation.unlock(); } catch(e) {}
    }
    document.body.classList.remove('overflow-hidden');
};

// ==========================================
// TAJWEED MONTHLY VIDEO SUMMARY & PROTECTED MODAL
// ==========================================

const TAJWEED_SUMMARY_VIDEO = {
    title: 'ملخص الشهر الثاني — جميع الأعمار (بنين وبنات)',
    id: '1pFin986mklxAnuDO7d6dHmbmMw3NvRxz',
    url: 'https://drive.google.com/file/d/1pFin986mklxAnuDO7d6dHmbmMw3NvRxz/preview'
};

window.getStudentTajweedVideoInfo = function() {
    return (typeof TAJWEED_SUMMARY_VIDEO !== 'undefined') ? { ...TAJWEED_SUMMARY_VIDEO } : {
        title: 'المرئي لأحكام التجويد - ملخص الشهر الثاني',
        url: 'https://drive.google.com/file/d/1pFin986mklxAnuDO7d6dHmbmMw3NvRxz/preview'
    };
};

window.updateTajweedVideoCardUI = function() {
    const card = document.getElementById('tajweedVideoSummaryCard');
    const badge = document.getElementById('tajweedVideoCohortBadge');
    if (!card) return;
    if (badge) {
        badge.textContent = 'مسار أحكام التجويد';
    }
};

window.openTajweedVideoModal = function() {
    const modal = document.getElementById('tajweedVideoModal');
    const iframe = document.getElementById('tajweedVideoIframe');
    const titleEl = document.getElementById('tajweedModalCohortTitle');
    const videoInfo = window.getStudentTajweedVideoInfo();
    if (!modal || !iframe || !videoInfo) return;

    if (titleEl) {
        titleEl.textContent = videoInfo.title;
    }
    iframe.src = videoInfo.url;
    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
};

window.closeTajweedVideoModal = function() {
    const modal = document.getElementById('tajweedVideoModal');
    const iframe = document.getElementById('tajweedVideoIframe');
    if (iframe) iframe.src = 'about:blank';
    if (modal) {
        modal.classList.remove('video-rotate-landscape');
        modal.classList.add('hidden');
        const indicator = modal.querySelector('.btn-rotate-indicator');
        if (indicator) indicator.textContent = 'تدوير';
    }
    if (document.fullscreenElement) {
        try { document.exitFullscreen(); } catch(e) {}
    }
    if (screen.orientation && typeof screen.orientation.unlock === 'function') {
        try { screen.orientation.unlock(); } catch(e) {}
    }
    document.body.classList.remove('overflow-hidden');
};

// ==========================================
// CINEMA VIDEO FULLSCREEN & LANDSCAPE CONTROLLERS
// ==========================================

window.requestVideoLandscape = async function(track) {
    const modalId = track + 'VideoModal';
    const iframeId = track + 'VideoIframe';
    const modal = document.getElementById(modalId);
    const iframe = document.getElementById(iframeId);
    if (!modal || !iframe) return;

    const wrapper = iframe.closest('.video-player-box') || iframe.parentElement || iframe;
    
    // 1. Try native Element Fullscreen
    let fsSuccess = false;
    const requestFs = wrapper.requestFullscreen || 
                      wrapper.webkitRequestFullscreen || 
                      wrapper.mozRequestFullScreen || 
                      wrapper.msRequestFullscreen ||
                      iframe.requestFullscreen || 
                      iframe.webkitRequestFullscreen;

    if (requestFs) {
        try {
            await requestFs.call(wrapper);
            fsSuccess = true;
        } catch(e) {
            try {
                if (iframe.requestFullscreen) {
                    await iframe.requestFullscreen();
                    fsSuccess = true;
                }
            } catch(e2) {}
        }
    }

    // 2. Try locking orientation to landscape
    if (screen.orientation && typeof screen.orientation.lock === 'function') {
        try {
            await screen.orientation.lock('landscape');
            return;
        } catch(e) {
            console.log('Orientation lock to landscape notice:', e);
        }
    }

    // 3. Fallback: toggle CSS rotated landscape for instant wide viewing
    if (!fsSuccess || (window.innerWidth < window.innerHeight)) {
        window.toggleRotateVideo(track);
    }
};

window.toggleRotateVideo = function(track) {
    const modalId = track + 'VideoModal';
    const modal = document.getElementById(modalId);
    if (!modal) return;
    const isRotated = modal.classList.toggle('video-rotate-landscape');
    const indicator = modal.querySelector('.btn-rotate-indicator');
    if (indicator) {
        indicator.textContent = isRotated ? 'إلغاء التدوير' : 'تدوير';
    }
};

// Global Fullscreen Change Listener for Automatic Landscape Orientation Lock
(function() {
    async function handleVideoFullscreenChange() {
        const isFs = !!(document.fullscreenElement || 
                        document.webkitFullscreenElement || 
                        document.mozFullScreenElement || 
                        document.msFullscreenElement);
        if (isFs) {
            if (screen.orientation && typeof screen.orientation.lock === 'function') {
                try {
                    await screen.orientation.lock('landscape');
                } catch(e) {}
            }
        } else {
            if (screen.orientation && typeof screen.orientation.unlock === 'function') {
                try {
                    screen.orientation.unlock();
                } catch(e) {}
            }
            ['tafsirVideoModal', 'hadithVideoModal', 'tajweedVideoModal'].forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    el.classList.remove('video-rotate-landscape');
                    const indicator = el.querySelector('.btn-rotate-indicator');
                    if (indicator) indicator.textContent = 'تدوير';
                }
            });
        }
    }

    document.addEventListener('fullscreenchange', handleVideoFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleVideoFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleVideoFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleVideoFullscreenChange);
})();


// ==========================================
// INTERACTIVE QUIZ MODAL CONTROLLER
// ==========================================

function openQuizzesModal() {
    const modal = document.getElementById('quizzesModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    loadQuizzesList();
}

// Built-in Monthly Comprehensive Exams Data (20 questions per track, 40 points total)
window.MONTHLY_EXAMS_DATA = {
  "quizzes": [
    {
      "id": 1001,
      "course_name": "مسار القرآن الكريم والتدبر",
      "title": "اختبار التفسير «من يدلني» — أقل من 10 سنوات",
      "description": "{\"track\": \"tafsir\", \"age_group\": \"under_10\", \"is_monthly_exam\": true, \"month\": 2, \"summary_text\": \"اختبار التفسير «من يدلني» — الفئة العمرية أقل من 10 سنوات: 20 سؤالاً (10 اختيار من متعدد + 10 صح وخطأ).\", \"open_date\": \"2026-11-01T00:00:00+02:00\", \"close_date\": \"2026-12-31T23:59:59+02:00\", \"total_questions\": 20, \"total_points\": 40}",
      "total_questions": 20,
      "passing_score": 70
    },
    {
      "id": 1002,
      "course_name": "مسار القرآن الكريم والتدبر",
      "title": "اختبار الحديث «من يدلني؟» — أقل من 10 سنوات",
      "description": "{\"track\": \"hadith\", \"age_group\": \"under_10\", \"is_monthly_exam\": true, \"month\": 2, \"summary_text\": \"اختبار الحديث «من يدلني؟» (الأحاديث 5 – 8 من الأربعين النووية) — أقل من 10 سنوات: 20 سؤالاً (10 اختيار من متعدد + 10 صح وخطأ).\", \"open_date\": \"2026-11-01T00:00:00+02:00\", \"close_date\": \"2026-12-31T23:59:59+02:00\", \"total_questions\": 20, \"total_points\": 40}",
      "total_questions": 20,
      "passing_score": 70
    },
    {
      "id": 1003,
      "course_name": "مسار القرآن الكريم والتدبر",
      "title": "اختبار محققي التجويد — أحكام النون الساكنة والتنوين",
      "description": "{\"track\": \"tajweed\", \"is_monthly_exam\": true, \"month\": 2, \"summary_text\": \"اختبار محققي التجويد: 20 سؤالاً (10 اختيار من متعدد + 10 صح وخطأ) في أحكام النون الساكنة والتنوين والنون والميم المشددتين واللحن الجلي.\", \"open_date\": \"2026-11-01T00:00:00+02:00\", \"close_date\": \"2026-12-31T23:59:59+02:00\", \"total_questions\": 20, \"total_points\": 40}",
      "total_questions": 20,
      "passing_score": 70
    },
    {
      "id": 1005,
      "course_name": "مسار القرآن الكريم والتدبر",
      "title": "اختبار التفسير «من يدلّني؟» — من 10 إلى 16 سنة",
      "description": "{\"track\": \"tafsir\", \"age_group\": \"10_to_16\", \"is_monthly_exam\": true, \"month\": 2, \"summary_text\": \"اختبار التفسير «من يدلّني؟» — الفئة العمرية من 10 إلى 16 سنة: 20 سؤالاً (10 اختر الإجابة الأدق + 10 صح وخطأ).\", \"open_date\": \"2026-11-01T00:00:00+02:00\", \"close_date\": \"2026-12-31T23:59:59+02:00\", \"total_questions\": 20, \"total_points\": 40}",
      "total_questions": 20,
      "passing_score": 70
    },
    {
      "id": 1006,
      "course_name": "مسار القرآن الكريم والتدبر",
      "title": "اختبار الحديث «من يدلني؟» — من 10 إلى 16 سنة",
      "description": "{\"track\": \"hadith\", \"age_group\": \"10_to_16\", \"is_monthly_exam\": true, \"month\": 2, \"summary_text\": \"اختبار الحديث «من يدلني؟» (الأحاديث 5 – 8 من الأربعين النووية) — من 10 إلى 16 سنة: 20 سؤالاً (10 اختر الإجابة الأدق + 10 صح وخطأ).\", \"open_date\": \"2026-11-01T00:00:00+02:00\", \"close_date\": \"2026-12-31T23:59:59+02:00\", \"total_questions\": 20, \"total_points\": 40}",
      "total_questions": 20,
      "passing_score": 70
    }
  ],
  "questions": [
    {
        "id": 100101,
        "quiz_id": 1001,
        "question_text": "طلبت منك والدتك أن تترك اللعب لتساعدها في شيء، وأنت لا تريد التوقف. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أرفض وأصرخ",
          "أساعدها بأدب، ثم أعود للعب عندما أنتهي",
          "أتظاهر أنني لم أسمع"
        ],
        "correct_option_index": 1,
        "explanation": "بر الوالدين وطاعتهما بأدب مقدّمان على اللعب، ويمكنك العودة للعب بعد المساعدة."
      },
      {
        "id": 100102,
        "quiz_id": 1001,
        "question_text": "رأيت زميلك يغش في الامتحان، فطلب منك أن تساعده. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أساعده حتى لا يغضب مني",
          "أرفض الغش بأدب، وأشجعه أن يعتمد على نفسه",
          "أغش مثله"
        ],
        "correct_option_index": 1,
        "explanation": "المساعدة الحقيقية للصديق تكون برفض الغش بأدب وتشجيعه على الصدق والاعتماد على نفسه."
      },
      {
        "id": 100103,
        "quiz_id": 1001,
        "question_text": "وجدت نقودًا ليست لك في الفصل. ما التصرف الصحيح؟",
        "points": 2,
        "options": [
          "آخذها لأنها على الأرض",
          "أخفيها",
          "أبحث عن صاحبها أو أسلمها للمعلم"
        ],
        "correct_option_index": 2,
        "explanation": "الأمانة تقتضي ردّ الحقوق لأصحابها أو تسليمها للمعلم حتى تعود لصاحبها."
      },
      {
        "id": 100104,
        "quiz_id": 1001,
        "question_text": "صديقك يسخر من طفل آخر، ويطلب منك أن تضحك معه. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أضحك حتى لا يسخروا مني",
          "لا أشارك في السخرية وأساند الطفل أو أطلب مساعدة المعلم",
          "أصور الموقف وأنشره"
        ],
        "correct_option_index": 1,
        "explanation": "نهى الله عن السخرية بالآخرين، والبطل يساند المظلوم ولا يشارك في الأذى."
      },
      {
        "id": 100105,
        "quiz_id": 1001,
        "question_text": "رأيت فيديو يقول إن كل الأطفال يفعلون تحديًا خطيرًا. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أجربه فورًا",
          "أرسله لكل أصحابي",
          "أرفض المشاركة وأخبر ماما أو بابا أثق به"
        ],
        "correct_option_index": 2,
        "explanation": "العقل والوعي يحمياننا من التقليد الخطير، وإخبار الوالدين تصرف حكيم وشجاع."
      },
      {
        "id": 100106,
        "quiz_id": 1001,
        "question_text": "أعطاك الله نعمة العقل والقدرة على التعلم. كيف تشكره على هذه النعمة؟",
        "points": 2,
        "options": [
          "أستخدمها في التعلم والعمل النافع",
          "أستخدمها في السخرية من الآخرين",
          "لا أهتم بها"
        ],
        "correct_option_index": 0,
        "explanation": "شكر النعمة يكون باستعمالها فيما يرضي الله من التعلم والعمل النافع."
      },
      {
        "id": 100107,
        "quiz_id": 1001,
        "question_text": "أخذت وقتًا طويلًا في اللعب، وكادت الصلاة تفوتك. ماذا تفعل في المرة القادمة؟",
        "points": 2,
        "options": [
          "أؤجل الصلاة دائمًا",
          "أرتب وقت اللعب حتى أحافظ على الصلاة",
          "أترك الصلاة إذا كنت مستمتعًا"
        ],
        "correct_option_index": 1,
        "explanation": "تنظيم الوقت يجعلنا نستمتع باللعب ونحافظ على الصلاة في وقتها."
      },
      {
        "id": 100108,
        "quiz_id": 1001,
        "question_text": "فاز صديقك بجائزة كبيرة، وأنت لم تفز. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أقلل من جائزته",
          "أفرح له وأحاول أن أتعلم وأتحسن",
          "أتوقف عن المحاولة"
        ],
        "correct_option_index": 1,
        "explanation": "الفرح بنجاح الآخرين علامة سلامة القلب، والتعلم المستمر يقودنا للنجاح."
      },
      {
        "id": 100109,
        "quiz_id": 1001,
        "question_text": "اعتنيت بحيوان أليف عندك. أي تصرف يدل على شكر نعمة القدرة على رعايته؟",
        "points": 2,
        "options": [
          "أطعمه وأرحمه ولا أؤذيه",
          "أهمله عندما أنشغل",
          "أزعجه للعب معه"
        ],
        "correct_option_index": 0,
        "explanation": "الرحمة بالحيوان وإطعامه وعدم إيذائه من أجمل صور شكر الله والرفق بمخلوقاته."
      },
      {
        "id": 100110,
        "quiz_id": 1001,
        "question_text": "أخطأت في حق أخيك، ثم شعرت بالندم. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أنكر أنني أخطأت",
          "أعتذر وأحاول إصلاح ما أفسدته",
          "أقول إنني لن أتغير أبدًا"
        ],
        "correct_option_index": 1,
        "explanation": "الاعتراف بالخطأ والاعتذار وإصلاحه من أخلاق الشجعان الصادقين."
      },
      {
        "id": 100111,
        "quiz_id": 1001,
        "question_text": "إذا طلب مني أحد والديّ فعل شيء لا أحبه، أستطيع أن أرفضه.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة حسب نموذج الإجابة المعتمد."
      },
      {
        "id": 100112,
        "quiz_id": 1001,
        "question_text": "يمكن أن تكون هناك نعم لا أراها بعيني، مثل العقل والهداية.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: نعم الله منها الظاهر ومنها الباطن كالعقل والهداية والأمان."
      },
      {
        "id": 100113,
        "quiz_id": 1001,
        "question_text": "إذا فعل جميع أصدقائي شيئًا، فهذا دليل أنه صحيح.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "عبارة خاطئة: الكثرة ليست دليلًا على الصواب؛ بل نقيس الأفعال بالحق والشرع والعقل."
      },
      {
        "id": 100114,
        "quiz_id": 1001,
        "question_text": "أستطيع أن أفرح بنجاحي دون أن أحتقر من لم ينجح.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: نفرح بنجاحنا بتواضع ونحترم الآخرين ونشجعهم."
      },
      {
        "id": 100115,
        "quiz_id": 1001,
        "question_text": "إذا نصحت صديقي ولم يستجب، فهذا يعني أنني فشلت.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "عبارة خاطئة: علينا النصيحة بالرفق والحكمة، وأما الهداية والاستجابة فبيد الله."
      },
      {
        "id": 100116,
        "quiz_id": 1001,
        "question_text": "التوكل على الله يعني أن أبذل جهدي وأطلب عون الله.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: التوكل الصحيح يجمع بين الأخذ بالأسباب وبذل الجهد مع الاعتماد على الله."
      },
      {
        "id": 100117,
        "quiz_id": 1001,
        "question_text": "من حقنا أن نحكم على نيات الناس من شكلهم أو كلامهم.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "عبارة خاطئة: النيات في القلوب لا يعلمها إلا الله، وعلينا حسن الظن بالناس."
      },
      {
        "id": 100118,
        "quiz_id": 1001,
        "question_text": "إذا أخطأت، يمكنني أن أستغفر وأعتذر وأحاول إصلاح الخطأ.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: الاستغفار والاعتذار وإصلاح الخطأ طريق التصحيح والنمو."
      },
      {
        "id": 100119,
        "quiz_id": 1001,
        "question_text": "خفض الصوت يعني ألا أرفع صوتي أبدًا حتى لو كنت أحذر شخصًا من خطر.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "عبارة خاطئة: خفض الصوت أدب عام في الحديث، لكن عند الضرورة والتحذير من خطر نرفع الصوت لحماية الآخرين."
      },
      {
        "id": 100120,
        "quiz_id": 1001,
        "question_text": "يمكن أن أشكر الله على نعمة المال بأن أستخدمه في الخير وأساعد المحتاج.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: الإنفاق في الخير ومساعدة المحتاج من أعظم صور شكر نعمة المال."
      },
    {
        "id": 100201,
        "quiz_id": 1002,
        "question_text": "أراد صديقك أن يصلي المغرب 4 ركعات، وقال: «أنا نيتي أتقرب من ربنا». ماذا تعلمت من الحلقة الخامسة؟",
        "points": 2,
        "options": [
          "أي حاجة نعملها بنية طيبة تبقى صحيحة.",
          "العبادة لازم تكون على هدي النبي ﷺ، مش بمجرد النية الطيبة.",
          "كل واحد يعمل العبادة بالطريقة اللي تعجبه."
        ],
        "correct_option_index": 1,
        "explanation": "العبادة تكون على هدي النبي ﷺ، وليس بمجرد النية الطيبة."
      },
      {
        "id": 100202,
        "quiz_id": 1002,
        "question_text": "شاهدت صديقك يخصص دعاءً بعدد معين، ويقول إن هذا العدد يضمن النجاح في الامتحان. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أصدقه لأن كلامه منتشر بين أصحابي.",
          "أجربه حتى لو مش عارف دليله.",
          "أسأل شخصًا موثوقًا عنده علم قبل ما أنسب الكلام ده للدين."
        ],
        "correct_option_index": 2,
        "explanation": "لا ننسب للدين عددًا أو فضلًا خاصًا دون دليل."
      },
      {
        "id": 100203,
        "quiz_id": 1002,
        "question_text": "وجدت رابطًا غريبًا في جروب الأصدقاء، وقالوا لك: «افتحه بسرعة، كل الناس جربته». ماذا تفعل؟",
        "points": 2,
        "options": [
          "أتأكد منه قبل ما أفتحه أو أشارك فيه.",
          "أفتحه فورًا حتى لا أكون مختلفًا عن أصحابي.",
          "أرسله لكل أصحابي."
        ],
        "correct_option_index": 0,
        "explanation": "نتأكد قبل المشاركة في أي رابط أو تحدٍ مجهول."
      },
      {
        "id": 100204,
        "quiz_id": 1002,
        "question_text": "رأيت أصحابك يسخرون من زميل لكم في الجروب. ما التصرف الأفضل؟",
        "points": 2,
        "options": [
          "أشاركهم الضحك علشان ميزعلوش مني.",
          "أرفض المشاركة في السخرية، وأطلب المساعدة لو استمر الأذى.",
          "أصور المحادثة وأنشرها في جروب آخر."
        ],
        "correct_option_index": 1,
        "explanation": "لا نشارك في السخرية، ونطلب المساعدة عند استمرار الأذى."
      },
      {
        "id": 100205,
        "quiz_id": 1002,
        "question_text": "اكتشفت أن صديقك غش في مسابقة، وتسبب في خسارة الفريق. ما التصرف الأفضل؟",
        "points": 2,
        "options": [
          "أفضحه أمام كل الناس.",
          "أتجاهل المشكلة تمامًا حتى لا أخسره.",
          "أتكلم معه باحترام، وأساعد في إصلاح الضرر، وأرجع للمسؤول عند الحاجة."
        ],
        "correct_option_index": 2,
        "explanation": "نحفظ كرامة الصديق ونحمي حقوق الفريق في الوقت نفسه."
      },
      {
        "id": 100206,
        "quiz_id": 1002,
        "question_text": "قال لك صديقك: «أنا آسف إني زعلتك»، لكنك شعرت أنه لم يكن صادقًا. ماذا تتذكر من الحلقة الثامنة؟",
        "points": 2,
        "options": [
          "مش لازم أحكم على نيته من إحساسي وحده، وأتعامل مع الموقف بعدل.",
          "أكيد هو بيكدب طالما أنا حاسس بكده.",
          "لازم أصدقه وأرجع أثق فيه فورًا."
        ],
        "correct_option_index": 0,
        "explanation": "لا نحكم على نية الشخص من إحساسنا وحده."
      },
      {
        "id": 100207,
        "quiz_id": 1002,
        "question_text": "خرج صديقك من اللعبة فجأة، فظننت أنه لا يحب اللعب معك. ما التصرف الأفضل؟",
        "points": 2,
        "options": [
          "أحذفه من الفريق فورًا.",
          "أسأله بهدوء عن سبب خروجه قبل ما أحكم عليه.",
          "أقول لأصحابي إنه لا يحبنا."
        ],
        "correct_option_index": 1,
        "explanation": "نسأل ونتأكد قبل إصدار الأحكام."
      },
      {
        "id": 100208,
        "quiz_id": 1002,
        "question_text": "قال لك أحد أصدقائك: «أنا مش عارف إذا كانت الحاجة دي حلال ولا حرام». ماذا تنصحه؟",
        "points": 2,
        "options": [
          "أقول له إنها حرام طالما مش عارفين حكمها.",
          "أطلب منه ألا يفكر فيها أبدًا.",
          "نسأل شخصًا موثوقًا عنده علم بدل ما نخمن."
        ],
        "correct_option_index": 2,
        "explanation": "نسأل أهل العلم بدل التخمين."
      },
      {
        "id": 100209,
        "quiz_id": 1002,
        "question_text": "أي تصرف يُعتبر من النصيحة كما تعلمنا في الحلقة السابعة؟",
        "points": 2,
        "options": [
          "أساعد صديقي وأحب له الخير وأتكلم معه باحترام.",
          "أبحث عن أخطاء أصحابي حتى أصححها لهم.",
          "أحرج صديقي أمام الناس حتى لا يكرر الخطأ."
        ],
        "correct_option_index": 0,
        "explanation": "النصيحة هي حب الخير للآخرين ومساعدتهم."
      },
      {
        "id": 100210,
        "quiz_id": 1002,
        "question_text": "اعتذر صديقك عن خطأ كرره أكثر من مرة. ما التصرف الصحيح؟",
        "points": 2,
        "options": [
          "أتهمه بأنه يتعمد إيذائي دون دليل.",
          "أقبل الاعتذار، وألاحظ أفعاله، وأحافظ على حقي إذا تكرر الأذى.",
          "أرجع أثق فيه فورًا مهما فعل."
        ],
        "correct_option_index": 1,
        "explanation": "الاعتذار مهم، لكن الأفعال أيضًا مهمة، ومن حقنا حماية أنفسنا."
      },
      {
        "id": 100211,
        "quiz_id": 1002,
        "question_text": "النية الطيبة وحدها تكفي لجعل أي عبادة صحيحة، حتى لو خالفت هدي النبي ﷺ.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "النية الطيبة لا تكفي وحدها، بل لا بد من اتباع هدي النبي ﷺ."
      },
      {
        "id": 100212,
        "quiz_id": 1002,
        "question_text": "يمكننا الابتكار في وسائل تعليم الخير، مثل الألعاب والتطبيقات، دون اختراع عبادة جديدة.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "الابتكار في الوسائل التعليمية النافعة يختلف عن اختراع عبادة جديدة."
      },
      {
        "id": 100213,
        "quiz_id": 1002,
        "question_text": "إذا لم أفهم حكم مسألة شرعية، فمن الأفضل أن أخمن الحكم بنفسي.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "نسأل أهل العلم ولا نخمن الحكم."
      },
      {
        "id": 100214,
        "quiz_id": 1002,
        "question_text": "الابتعاد عن شيء قد يسبب لي مشكلة لا يعني بالضرورة أن هذا الشيء حرام.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "قد يكون الشيء مباحًا، لكن الابتعاد عنه مناسب لمصلحتنا."
      },
      {
        "id": 100215,
        "quiz_id": 1002,
        "question_text": "إذا رأيت صديقي يخطئ، فلازم أفضحه أمام الجميع حتى يتعلم.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "ننصح برفق ونحفظ الكرامة، ولا نشهّر بالآخرين."
      },
      {
        "id": 100216,
        "quiz_id": 1002,
        "question_text": "من النصيحة أن أساعد الآخرين وأحب لهم الخير، وليس فقط أن أصحح أخطاءهم.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "النصيحة تشمل المساعدة والتشجيع وحب الخير."
      },
      {
        "id": 100217,
        "quiz_id": 1002,
        "question_text": "يجب أن أتأكد من صحة الخبر قبل أن أشاركه مع أصدقائي.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "التثبت يحمي الآخرين من الظلم والشائعات."
      },
      {
        "id": 100218,
        "quiz_id": 1002,
        "question_text": "إذا اعتذر لي شخص، فهذا يعني أنني يجب أن أثق فيه فورًا مهما كانت تصرفاته.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "الاعتذار لا يعني بالضرورة عودة الثقة فورًا."
      },
      {
        "id": 100219,
        "quiz_id": 1002,
        "question_text": "لا أستطيع معرفة نية شخص من مجرد تصرف واحد أو من إحساسي الشخصي.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "الله وحده يعلم حقيقة ما في القلوب."
      },
      {
        "id": 100220,
        "quiz_id": 1002,
        "question_text": "من حقي أن أحافظ على نفسي وأطلب المساعدة إذا استمر شخص في إيذائي، دون أن أتهمه بنية لا أعرفها.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "نحافظ على حقوقنا ونطلب المساعدة دون اتهام بلا دليل."
      },
    {
        "id": 100301,
        "quiz_id": 1003,
        "question_text": "كم عدد أحكام النون الساكنة والتنوين؟",
        "points": 2,
        "options": [
          "حكمان",
          "أربعة أحكام",
          "ستة أحكام"
        ],
        "correct_option_index": 1,
        "explanation": "أحكام النون الساكنة والتنوين أربعة: الإظهار الحلقي، والإدغام، والإقلاب، والإخفاء الحقيقي."
      },
      {
        "id": 100302,
        "quiz_id": 1003,
        "question_text": "كم عدد حروف الإظهار الحلقي؟",
        "points": 2,
        "options": [
          "6 حروف",
          "4 حروف",
          "حرفان"
        ],
        "correct_option_index": 0,
        "explanation": "حروف الإظهار الحلقي 6 حروف: الهمزة والهاء والعين والحاء والغين والخاء."
      },
      {
        "id": 100303,
        "quiz_id": 1003,
        "question_text": "ما حروف الإدغام؟",
        "points": 2,
        "options": [
          "يرملون",
          "قطب جد",
          "خص ضغط قظ"
        ],
        "correct_option_index": 0,
        "explanation": "حروف الإدغام مجموعة في كلمة «يرملون» (ي، ر، م، ل، و، ن)."
      },
      {
        "id": 100304,
        "quiz_id": 1003,
        "question_text": "ما الحرف الذي يأتي معه حكم الإقلاب؟",
        "points": 2,
        "options": [
          "الباء",
          "الميم",
          "اللام"
        ],
        "correct_option_index": 0,
        "explanation": "الإقلاب له حرف واحد فقط وهو حرف الباء."
      },
      {
        "id": 100305,
        "quiz_id": 1003,
        "question_text": "كم عدد حروف الإدغام؟",
        "points": 2,
        "options": [
          "6 حروف",
          "15 حرفًا",
          "4 حروف"
        ],
        "correct_option_index": 0,
        "explanation": "عدد حروف الإدغام 6 حروف مجموعة في كلمة «يرملون»."
      },
      {
        "id": 100306,
        "quiz_id": 1003,
        "question_text": "ما حكم النون المشددة؟",
        "points": 2,
        "options": [
          "الإظهار",
          "الغنة",
          "الإقلاب"
        ],
        "correct_option_index": 1,
        "explanation": "حكم النون المشددة والميم المشددة وجوب الغنة بمقدار حركتين."
      },
      {
        "id": 100307,
        "quiz_id": 1003,
        "question_text": "كم مقدار الغنة في النون والميم المشددتين؟",
        "points": 2,
        "options": [
          "حركتان",
          "حركة واحدة",
          "أربع حركات"
        ],
        "correct_option_index": 0,
        "explanation": "مقدار الغنة في النون والميم المشددتين حركتان."
      },
      {
        "id": 100308,
        "quiz_id": 1003,
        "question_text": "ما حروف الإدغام بغير غنة؟",
        "points": 2,
        "options": [
          "ينمو",
          "اللام والراء",
          "الهمزة والهاء"
        ],
        "correct_option_index": 1,
        "explanation": "الإدغام بغير غنة يكون في حرفين فقط هما اللام والراء."
      },
      {
        "id": 100309,
        "quiz_id": 1003,
        "question_text": "لماذا سُمّي الإظهار حلقيًا؟",
        "points": 2,
        "options": [
          "لأن حروفه تخرج من الحلق",
          "لأنه يُكتب في أول الكلمة",
          "لأنه خاص بالميم"
        ],
        "correct_option_index": 0,
        "explanation": "سُمّي الإظهار حلقيًا لأن حروفه الستة تخرج من الحلق."
      },
      {
        "id": 100310,
        "quiz_id": 1003,
        "question_text": "كم عدد حروف الإخفاء الحقيقي؟",
        "points": 2,
        "options": [
          "6 حروف",
          "15 حرفًا",
          "10 حروف"
        ],
        "correct_option_index": 1,
        "explanation": "عدد حروف الإخفاء الحقيقي 15 حرفًا هي باقي حروف الهجاء بعد الإظهار والإدغام والإقلاب."
      },
      {
        "id": 100311,
        "quiz_id": 1003,
        "question_text": "الإظهار الحلقي له ستة حروف.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: حروف الإظهار الحلقي ستة (ء، هـ، ع، ح، غ، خ)."
      },
      {
        "id": 100312,
        "quiz_id": 1003,
        "question_text": "حروف الإدغام مجموعة في كلمة يرملون.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: حروف الإدغام ستة مجموعة في كلمة «يرملون»."
      },
      {
        "id": 100313,
        "quiz_id": 1003,
        "question_text": "الإقلاب يكون عند حرف الباء.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: للإقلاب حرف واحد وهو الباء."
      },
      {
        "id": 100314,
        "quiz_id": 1003,
        "question_text": "الإخفاء الحقيقي له 15 حرفًا.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: حروف الإخفاء الحقيقي 15 حرفًا."
      },
      {
        "id": 100315,
        "quiz_id": 1003,
        "question_text": "النون المشددة ليس فيها غنة.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "عبارة خاطئة: النون المشددة فيها غنة واجبة بمقدار حركتين."
      },
      {
        "id": 100316,
        "quiz_id": 1003,
        "question_text": "الميم المشددة لها غنة بمقدار حركتين.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: الميم المشددة تُغن بمقدار حركتين."
      },
      {
        "id": 100317,
        "quiz_id": 1003,
        "question_text": "الإدغام ينقسم إلى إدغام بغنة وإدغام بغير غنة.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: ينقسم إلى إدغام بغنة (ينمو) وإدغام بغير غنة (ل، ر)."
      },
      {
        "id": 100318,
        "quiz_id": 1003,
        "question_text": "اللحن الجلي هو الخطأ الظاهر في قراءة القرآن.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: اللحن الجلي هو الخطأ الظاهر الذي يخل بمبنى الكلمة أو معناها."
      },
      {
        "id": 100319,
        "quiz_id": 1003,
        "question_text": "حرفا الإدغام بغير غنة هما اللام والراء.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: الإدغام بغير غنة يكون مع اللام والراء."
      },
      {
        "id": 100320,
        "quiz_id": 1003,
        "question_text": "الإظهار الحلقي يكون عند حروف الحلق.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: الإظهار الحلقي يكون عند مجيء أحد حروف الحلق الستة."
      }
  ]
};
window.MONTHLY_EXAMS_QUESTIONS = {
  "1001": [
    {
        "id": 100101,
        "quiz_id": 1001,
        "question_text": "طلبت منك والدتك أن تترك اللعب لتساعدها في شيء، وأنت لا تريد التوقف. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أرفض وأصرخ",
          "أساعدها بأدب، ثم أعود للعب عندما أنتهي",
          "أتظاهر أنني لم أسمع"
        ],
        "correct_option_index": 1,
        "explanation": "بر الوالدين وطاعتهما بأدب مقدّمان على اللعب، ويمكنك العودة للعب بعد المساعدة."
      },
      {
        "id": 100102,
        "quiz_id": 1001,
        "question_text": "رأيت زميلك يغش في الامتحان، فطلب منك أن تساعده. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أساعده حتى لا يغضب مني",
          "أرفض الغش بأدب، وأشجعه أن يعتمد على نفسه",
          "أغش مثله"
        ],
        "correct_option_index": 1,
        "explanation": "المساعدة الحقيقية للصديق تكون برفض الغش بأدب وتشجيعه على الصدق والاعتماد على نفسه."
      },
      {
        "id": 100103,
        "quiz_id": 1001,
        "question_text": "وجدت نقودًا ليست لك في الفصل. ما التصرف الصحيح؟",
        "points": 2,
        "options": [
          "آخذها لأنها على الأرض",
          "أخفيها",
          "أبحث عن صاحبها أو أسلمها للمعلم"
        ],
        "correct_option_index": 2,
        "explanation": "الأمانة تقتضي ردّ الحقوق لأصحابها أو تسليمها للمعلم حتى تعود لصاحبها."
      },
      {
        "id": 100104,
        "quiz_id": 1001,
        "question_text": "صديقك يسخر من طفل آخر، ويطلب منك أن تضحك معه. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أضحك حتى لا يسخروا مني",
          "لا أشارك في السخرية وأساند الطفل أو أطلب مساعدة المعلم",
          "أصور الموقف وأنشره"
        ],
        "correct_option_index": 1,
        "explanation": "نهى الله عن السخرية بالآخرين، والبطل يساند المظلوم ولا يشارك في الأذى."
      },
      {
        "id": 100105,
        "quiz_id": 1001,
        "question_text": "رأيت فيديو يقول إن كل الأطفال يفعلون تحديًا خطيرًا. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أجربه فورًا",
          "أرسله لكل أصحابي",
          "أرفض المشاركة وأخبر ماما أو بابا أثق به"
        ],
        "correct_option_index": 2,
        "explanation": "العقل والوعي يحمياننا من التقليد الخطير، وإخبار الوالدين تصرف حكيم وشجاع."
      },
      {
        "id": 100106,
        "quiz_id": 1001,
        "question_text": "أعطاك الله نعمة العقل والقدرة على التعلم. كيف تشكره على هذه النعمة؟",
        "points": 2,
        "options": [
          "أستخدمها في التعلم والعمل النافع",
          "أستخدمها في السخرية من الآخرين",
          "لا أهتم بها"
        ],
        "correct_option_index": 0,
        "explanation": "شكر النعمة يكون باستعمالها فيما يرضي الله من التعلم والعمل النافع."
      },
      {
        "id": 100107,
        "quiz_id": 1001,
        "question_text": "أخذت وقتًا طويلًا في اللعب، وكادت الصلاة تفوتك. ماذا تفعل في المرة القادمة؟",
        "points": 2,
        "options": [
          "أؤجل الصلاة دائمًا",
          "أرتب وقت اللعب حتى أحافظ على الصلاة",
          "أترك الصلاة إذا كنت مستمتعًا"
        ],
        "correct_option_index": 1,
        "explanation": "تنظيم الوقت يجعلنا نستمتع باللعب ونحافظ على الصلاة في وقتها."
      },
      {
        "id": 100108,
        "quiz_id": 1001,
        "question_text": "فاز صديقك بجائزة كبيرة، وأنت لم تفز. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أقلل من جائزته",
          "أفرح له وأحاول أن أتعلم وأتحسن",
          "أتوقف عن المحاولة"
        ],
        "correct_option_index": 1,
        "explanation": "الفرح بنجاح الآخرين علامة سلامة القلب، والتعلم المستمر يقودنا للنجاح."
      },
      {
        "id": 100109,
        "quiz_id": 1001,
        "question_text": "اعتنيت بحيوان أليف عندك. أي تصرف يدل على شكر نعمة القدرة على رعايته؟",
        "points": 2,
        "options": [
          "أطعمه وأرحمه ولا أؤذيه",
          "أهمله عندما أنشغل",
          "أزعجه للعب معه"
        ],
        "correct_option_index": 0,
        "explanation": "الرحمة بالحيوان وإطعامه وعدم إيذائه من أجمل صور شكر الله والرفق بمخلوقاته."
      },
      {
        "id": 100110,
        "quiz_id": 1001,
        "question_text": "أخطأت في حق أخيك، ثم شعرت بالندم. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أنكر أنني أخطأت",
          "أعتذر وأحاول إصلاح ما أفسدته",
          "أقول إنني لن أتغير أبدًا"
        ],
        "correct_option_index": 1,
        "explanation": "الاعتراف بالخطأ والاعتذار وإصلاحه من أخلاق الشجعان الصادقين."
      },
      {
        "id": 100111,
        "quiz_id": 1001,
        "question_text": "إذا طلب مني أحد والديّ فعل شيء لا أحبه، أستطيع أن أرفضه.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة حسب نموذج الإجابة المعتمد."
      },
      {
        "id": 100112,
        "quiz_id": 1001,
        "question_text": "يمكن أن تكون هناك نعم لا أراها بعيني، مثل العقل والهداية.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: نعم الله منها الظاهر ومنها الباطن كالعقل والهداية والأمان."
      },
      {
        "id": 100113,
        "quiz_id": 1001,
        "question_text": "إذا فعل جميع أصدقائي شيئًا، فهذا دليل أنه صحيح.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "عبارة خاطئة: الكثرة ليست دليلًا على الصواب؛ بل نقيس الأفعال بالحق والشرع والعقل."
      },
      {
        "id": 100114,
        "quiz_id": 1001,
        "question_text": "أستطيع أن أفرح بنجاحي دون أن أحتقر من لم ينجح.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: نفرح بنجاحنا بتواضع ونحترم الآخرين ونشجعهم."
      },
      {
        "id": 100115,
        "quiz_id": 1001,
        "question_text": "إذا نصحت صديقي ولم يستجب، فهذا يعني أنني فشلت.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "عبارة خاطئة: علينا النصيحة بالرفق والحكمة، وأما الهداية والاستجابة فبيد الله."
      },
      {
        "id": 100116,
        "quiz_id": 1001,
        "question_text": "التوكل على الله يعني أن أبذل جهدي وأطلب عون الله.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: التوكل الصحيح يجمع بين الأخذ بالأسباب وبذل الجهد مع الاعتماد على الله."
      },
      {
        "id": 100117,
        "quiz_id": 1001,
        "question_text": "من حقنا أن نحكم على نيات الناس من شكلهم أو كلامهم.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "عبارة خاطئة: النيات في القلوب لا يعلمها إلا الله، وعلينا حسن الظن بالناس."
      },
      {
        "id": 100118,
        "quiz_id": 1001,
        "question_text": "إذا أخطأت، يمكنني أن أستغفر وأعتذر وأحاول إصلاح الخطأ.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: الاستغفار والاعتذار وإصلاح الخطأ طريق التصحيح والنمو."
      },
      {
        "id": 100119,
        "quiz_id": 1001,
        "question_text": "خفض الصوت يعني ألا أرفع صوتي أبدًا حتى لو كنت أحذر شخصًا من خطر.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "عبارة خاطئة: خفض الصوت أدب عام في الحديث، لكن عند الضرورة والتحذير من خطر نرفع الصوت لحماية الآخرين."
      },
      {
        "id": 100120,
        "quiz_id": 1001,
        "question_text": "يمكن أن أشكر الله على نعمة المال بأن أستخدمه في الخير وأساعد المحتاج.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: الإنفاق في الخير ومساعدة المحتاج من أعظم صور شكر نعمة المال."
      }
  ],
  "1002": [
    {
        "id": 100201,
        "quiz_id": 1002,
        "question_text": "أراد صديقك أن يصلي المغرب 4 ركعات، وقال: «أنا نيتي أتقرب من ربنا». ماذا تعلمت من الحلقة الخامسة؟",
        "points": 2,
        "options": [
          "أي حاجة نعملها بنية طيبة تبقى صحيحة.",
          "العبادة لازم تكون على هدي النبي ﷺ، مش بمجرد النية الطيبة.",
          "كل واحد يعمل العبادة بالطريقة اللي تعجبه."
        ],
        "correct_option_index": 1,
        "explanation": "العبادة تكون على هدي النبي ﷺ، وليس بمجرد النية الطيبة."
      },
      {
        "id": 100202,
        "quiz_id": 1002,
        "question_text": "شاهدت صديقك يخصص دعاءً بعدد معين، ويقول إن هذا العدد يضمن النجاح في الامتحان. ماذا تفعل؟",
        "points": 2,
        "options": [
          "أصدقه لأن كلامه منتشر بين أصحابي.",
          "أجربه حتى لو مش عارف دليله.",
          "أسأل شخصًا موثوقًا عنده علم قبل ما أنسب الكلام ده للدين."
        ],
        "correct_option_index": 2,
        "explanation": "لا ننسب للدين عددًا أو فضلًا خاصًا دون دليل."
      },
      {
        "id": 100203,
        "quiz_id": 1002,
        "question_text": "وجدت رابطًا غريبًا في جروب الأصدقاء، وقالوا لك: «افتحه بسرعة، كل الناس جربته». ماذا تفعل؟",
        "points": 2,
        "options": [
          "أتأكد منه قبل ما أفتحه أو أشارك فيه.",
          "أفتحه فورًا حتى لا أكون مختلفًا عن أصحابي.",
          "أرسله لكل أصحابي."
        ],
        "correct_option_index": 0,
        "explanation": "نتأكد قبل المشاركة في أي رابط أو تحدٍ مجهول."
      },
      {
        "id": 100204,
        "quiz_id": 1002,
        "question_text": "رأيت أصحابك يسخرون من زميل لكم في الجروب. ما التصرف الأفضل؟",
        "points": 2,
        "options": [
          "أشاركهم الضحك علشان ميزعلوش مني.",
          "أرفض المشاركة في السخرية، وأطلب المساعدة لو استمر الأذى.",
          "أصور المحادثة وأنشرها في جروب آخر."
        ],
        "correct_option_index": 1,
        "explanation": "لا نشارك في السخرية، ونطلب المساعدة عند استمرار الأذى."
      },
      {
        "id": 100205,
        "quiz_id": 1002,
        "question_text": "اكتشفت أن صديقك غش في مسابقة، وتسبب في خسارة الفريق. ما التصرف الأفضل؟",
        "points": 2,
        "options": [
          "أفضحه أمام كل الناس.",
          "أتجاهل المشكلة تمامًا حتى لا أخسره.",
          "أتكلم معه باحترام، وأساعد في إصلاح الضرر، وأرجع للمسؤول عند الحاجة."
        ],
        "correct_option_index": 2,
        "explanation": "نحفظ كرامة الصديق ونحمي حقوق الفريق في الوقت نفسه."
      },
      {
        "id": 100206,
        "quiz_id": 1002,
        "question_text": "قال لك صديقك: «أنا آسف إني زعلتك»، لكنك شعرت أنه لم يكن صادقًا. ماذا تتذكر من الحلقة الثامنة؟",
        "points": 2,
        "options": [
          "مش لازم أحكم على نيته من إحساسي وحده، وأتعامل مع الموقف بعدل.",
          "أكيد هو بيكدب طالما أنا حاسس بكده.",
          "لازم أصدقه وأرجع أثق فيه فورًا."
        ],
        "correct_option_index": 0,
        "explanation": "لا نحكم على نية الشخص من إحساسنا وحده."
      },
      {
        "id": 100207,
        "quiz_id": 1002,
        "question_text": "خرج صديقك من اللعبة فجأة، فظننت أنه لا يحب اللعب معك. ما التصرف الأفضل؟",
        "points": 2,
        "options": [
          "أحذفه من الفريق فورًا.",
          "أسأله بهدوء عن سبب خروجه قبل ما أحكم عليه.",
          "أقول لأصحابي إنه لا يحبنا."
        ],
        "correct_option_index": 1,
        "explanation": "نسأل ونتأكد قبل إصدار الأحكام."
      },
      {
        "id": 100208,
        "quiz_id": 1002,
        "question_text": "قال لك أحد أصدقائك: «أنا مش عارف إذا كانت الحاجة دي حلال ولا حرام». ماذا تنصحه؟",
        "points": 2,
        "options": [
          "أقول له إنها حرام طالما مش عارفين حكمها.",
          "أطلب منه ألا يفكر فيها أبدًا.",
          "نسأل شخصًا موثوقًا عنده علم بدل ما نخمن."
        ],
        "correct_option_index": 2,
        "explanation": "نسأل أهل العلم بدل التخمين."
      },
      {
        "id": 100209,
        "quiz_id": 1002,
        "question_text": "أي تصرف يُعتبر من النصيحة كما تعلمنا في الحلقة السابعة؟",
        "points": 2,
        "options": [
          "أساعد صديقي وأحب له الخير وأتكلم معه باحترام.",
          "أبحث عن أخطاء أصحابي حتى أصححها لهم.",
          "أحرج صديقي أمام الناس حتى لا يكرر الخطأ."
        ],
        "correct_option_index": 0,
        "explanation": "النصيحة هي حب الخير للآخرين ومساعدتهم."
      },
      {
        "id": 100210,
        "quiz_id": 1002,
        "question_text": "اعتذر صديقك عن خطأ كرره أكثر من مرة. ما التصرف الصحيح؟",
        "points": 2,
        "options": [
          "أتهمه بأنه يتعمد إيذائي دون دليل.",
          "أقبل الاعتذار، وألاحظ أفعاله، وأحافظ على حقي إذا تكرر الأذى.",
          "أرجع أثق فيه فورًا مهما فعل."
        ],
        "correct_option_index": 1,
        "explanation": "الاعتذار مهم، لكن الأفعال أيضًا مهمة، ومن حقنا حماية أنفسنا."
      },
      {
        "id": 100211,
        "quiz_id": 1002,
        "question_text": "النية الطيبة وحدها تكفي لجعل أي عبادة صحيحة، حتى لو خالفت هدي النبي ﷺ.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "النية الطيبة لا تكفي وحدها، بل لا بد من اتباع هدي النبي ﷺ."
      },
      {
        "id": 100212,
        "quiz_id": 1002,
        "question_text": "يمكننا الابتكار في وسائل تعليم الخير، مثل الألعاب والتطبيقات، دون اختراع عبادة جديدة.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "الابتكار في الوسائل التعليمية النافعة يختلف عن اختراع عبادة جديدة."
      },
      {
        "id": 100213,
        "quiz_id": 1002,
        "question_text": "إذا لم أفهم حكم مسألة شرعية، فمن الأفضل أن أخمن الحكم بنفسي.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "نسأل أهل العلم ولا نخمن الحكم."
      },
      {
        "id": 100214,
        "quiz_id": 1002,
        "question_text": "الابتعاد عن شيء قد يسبب لي مشكلة لا يعني بالضرورة أن هذا الشيء حرام.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "قد يكون الشيء مباحًا، لكن الابتعاد عنه مناسب لمصلحتنا."
      },
      {
        "id": 100215,
        "quiz_id": 1002,
        "question_text": "إذا رأيت صديقي يخطئ، فلازم أفضحه أمام الجميع حتى يتعلم.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "ننصح برفق ونحفظ الكرامة، ولا نشهّر بالآخرين."
      },
      {
        "id": 100216,
        "quiz_id": 1002,
        "question_text": "من النصيحة أن أساعد الآخرين وأحب لهم الخير، وليس فقط أن أصحح أخطاءهم.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "النصيحة تشمل المساعدة والتشجيع وحب الخير."
      },
      {
        "id": 100217,
        "quiz_id": 1002,
        "question_text": "يجب أن أتأكد من صحة الخبر قبل أن أشاركه مع أصدقائي.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "التثبت يحمي الآخرين من الظلم والشائعات."
      },
      {
        "id": 100218,
        "quiz_id": 1002,
        "question_text": "إذا اعتذر لي شخص، فهذا يعني أنني يجب أن أثق فيه فورًا مهما كانت تصرفاته.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "الاعتذار لا يعني بالضرورة عودة الثقة فورًا."
      },
      {
        "id": 100219,
        "quiz_id": 1002,
        "question_text": "لا أستطيع معرفة نية شخص من مجرد تصرف واحد أو من إحساسي الشخصي.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "الله وحده يعلم حقيقة ما في القلوب."
      },
      {
        "id": 100220,
        "quiz_id": 1002,
        "question_text": "من حقي أن أحافظ على نفسي وأطلب المساعدة إذا استمر شخص في إيذائي، دون أن أتهمه بنية لا أعرفها.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "نحافظ على حقوقنا ونطلب المساعدة دون اتهام بلا دليل."
      }
  ],
  "1003": [
    {
        "id": 100301,
        "quiz_id": 1003,
        "question_text": "كم عدد أحكام النون الساكنة والتنوين؟",
        "points": 2,
        "options": [
          "حكمان",
          "أربعة أحكام",
          "ستة أحكام"
        ],
        "correct_option_index": 1,
        "explanation": "أحكام النون الساكنة والتنوين أربعة: الإظهار الحلقي، والإدغام، والإقلاب، والإخفاء الحقيقي."
      },
      {
        "id": 100302,
        "quiz_id": 1003,
        "question_text": "كم عدد حروف الإظهار الحلقي؟",
        "points": 2,
        "options": [
          "6 حروف",
          "4 حروف",
          "حرفان"
        ],
        "correct_option_index": 0,
        "explanation": "حروف الإظهار الحلقي 6 حروف: الهمزة والهاء والعين والحاء والغين والخاء."
      },
      {
        "id": 100303,
        "quiz_id": 1003,
        "question_text": "ما حروف الإدغام؟",
        "points": 2,
        "options": [
          "يرملون",
          "قطب جد",
          "خص ضغط قظ"
        ],
        "correct_option_index": 0,
        "explanation": "حروف الإدغام مجموعة في كلمة «يرملون» (ي، ر، م، ل، و، ن)."
      },
      {
        "id": 100304,
        "quiz_id": 1003,
        "question_text": "ما الحرف الذي يأتي معه حكم الإقلاب؟",
        "points": 2,
        "options": [
          "الباء",
          "الميم",
          "اللام"
        ],
        "correct_option_index": 0,
        "explanation": "الإقلاب له حرف واحد فقط وهو حرف الباء."
      },
      {
        "id": 100305,
        "quiz_id": 1003,
        "question_text": "كم عدد حروف الإدغام؟",
        "points": 2,
        "options": [
          "6 حروف",
          "15 حرفًا",
          "4 حروف"
        ],
        "correct_option_index": 0,
        "explanation": "عدد حروف الإدغام 6 حروف مجموعة في كلمة «يرملون»."
      },
      {
        "id": 100306,
        "quiz_id": 1003,
        "question_text": "ما حكم النون المشددة؟",
        "points": 2,
        "options": [
          "الإظهار",
          "الغنة",
          "الإقلاب"
        ],
        "correct_option_index": 1,
        "explanation": "حكم النون المشددة والميم المشددة وجوب الغنة بمقدار حركتين."
      },
      {
        "id": 100307,
        "quiz_id": 1003,
        "question_text": "كم مقدار الغنة في النون والميم المشددتين؟",
        "points": 2,
        "options": [
          "حركتان",
          "حركة واحدة",
          "أربع حركات"
        ],
        "correct_option_index": 0,
        "explanation": "مقدار الغنة في النون والميم المشددتين حركتان."
      },
      {
        "id": 100308,
        "quiz_id": 1003,
        "question_text": "ما حروف الإدغام بغير غنة؟",
        "points": 2,
        "options": [
          "ينمو",
          "اللام والراء",
          "الهمزة والهاء"
        ],
        "correct_option_index": 1,
        "explanation": "الإدغام بغير غنة يكون في حرفين فقط هما اللام والراء."
      },
      {
        "id": 100309,
        "quiz_id": 1003,
        "question_text": "لماذا سُمّي الإظهار حلقيًا؟",
        "points": 2,
        "options": [
          "لأن حروفه تخرج من الحلق",
          "لأنه يُكتب في أول الكلمة",
          "لأنه خاص بالميم"
        ],
        "correct_option_index": 0,
        "explanation": "سُمّي الإظهار حلقيًا لأن حروفه الستة تخرج من الحلق."
      },
      {
        "id": 100310,
        "quiz_id": 1003,
        "question_text": "كم عدد حروف الإخفاء الحقيقي؟",
        "points": 2,
        "options": [
          "6 حروف",
          "15 حرفًا",
          "10 حروف"
        ],
        "correct_option_index": 1,
        "explanation": "عدد حروف الإخفاء الحقيقي 15 حرفًا هي باقي حروف الهجاء بعد الإظهار والإدغام والإقلاب."
      },
      {
        "id": 100311,
        "quiz_id": 1003,
        "question_text": "الإظهار الحلقي له ستة حروف.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: حروف الإظهار الحلقي ستة (ء، هـ، ع، ح، غ، خ)."
      },
      {
        "id": 100312,
        "quiz_id": 1003,
        "question_text": "حروف الإدغام مجموعة في كلمة يرملون.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: حروف الإدغام ستة مجموعة في كلمة «يرملون»."
      },
      {
        "id": 100313,
        "quiz_id": 1003,
        "question_text": "الإقلاب يكون عند حرف الباء.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: للإقلاب حرف واحد وهو الباء."
      },
      {
        "id": 100314,
        "quiz_id": 1003,
        "question_text": "الإخفاء الحقيقي له 15 حرفًا.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: حروف الإخفاء الحقيقي 15 حرفًا."
      },
      {
        "id": 100315,
        "quiz_id": 1003,
        "question_text": "النون المشددة ليس فيها غنة.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 1,
        "explanation": "عبارة خاطئة: النون المشددة فيها غنة واجبة بمقدار حركتين."
      },
      {
        "id": 100316,
        "quiz_id": 1003,
        "question_text": "الميم المشددة لها غنة بمقدار حركتين.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: الميم المشددة تُغن بمقدار حركتين."
      },
      {
        "id": 100317,
        "quiz_id": 1003,
        "question_text": "الإدغام ينقسم إلى إدغام بغنة وإدغام بغير غنة.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: ينقسم إلى إدغام بغنة (ينمو) وإدغام بغير غنة (ل، ر)."
      },
      {
        "id": 100318,
        "quiz_id": 1003,
        "question_text": "اللحن الجلي هو الخطأ الظاهر في قراءة القرآن.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: اللحن الجلي هو الخطأ الظاهر الذي يخل بمبنى الكلمة أو معناها."
      },
      {
        "id": 100319,
        "quiz_id": 1003,
        "question_text": "حرفا الإدغام بغير غنة هما اللام والراء.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: الإدغام بغير غنة يكون مع اللام والراء."
      },
      {
        "id": 100320,
        "quiz_id": 1003,
        "question_text": "الإظهار الحلقي يكون عند حروف الحلق.",
        "points": 2,
        "options": [
          "صح",
          "خطأ"
        ],
        "correct_option_index": 0,
        "explanation": "عبارة صحيحة: الإظهار الحلقي يكون عند مجيء أحد حروف الحلق الستة."
      }
  ],
  "1005": [
    {
      "id": 100501,
      "quiz_id": 1005,
      "question_text": "أصرّ والداك على رأي تراه غير مناسب، لكنه ليس معصية ولا ضررًا واضحًا. ما التصرف الأقرب لمعنى الآيات؟",
      "points": 2,
      "options": [
        "أعتبر كل اختلاف معهما ظلمًا لي.",
        "أسمع وجهة نظرهما وأناقش بأدب، وأحافظ على الإحسان إليهما.",
        "أنفذ كل شيء دون تفكير مهما كان."
      ],
      "correct_option_index": 1,
      "explanation": "البرّ يجمع بين الحوار الهادئ بأدب والاستماع للوالدين مع الحفاظ على الإحسان إليهما."
    },
    {
      "id": 100502,
      "quiz_id": 1005,
      "question_text": "صديقك يضغط عليك لتشارك في الغش، ويقول إن الجميع يفعل ذلك. أي رد يجمع الثبات والرفق؟",
      "points": 2,
      "options": [
        "أفضحه أمام الجميع وأهينه.",
        "أوافق حتى لا أخسره.",
        "أرفض بهدوء، وأوضح أن انتشار الغش لا يجعله صحيحًا."
      ],
      "correct_option_index": 2,
      "explanation": "الثبات على المبدأ يكون برفق ووضوح؛ فانتشار الخطأ لا يجعله صوابًا."
    },
    {
      "id": 100503,
      "quiz_id": 1005,
      "question_text": "نشرت صفحة مشهورة حديثًا دون مصدر، وطلب منك صديقك نشره لعل الناس تنتفع. ما القرار الأصح؟",
      "points": 2,
      "options": [
        "أنشره لأن النية طيبة.",
        "أتحقق من صحته ومصدره قبل النشر، وأسأل أهل الاختصاص إن احتجت.",
        "أرفض كل ما تنشره الصفحات المشهورة."
      ],
      "correct_option_index": 1,
      "explanation": "التثبت من صحة الأخبار والأحاديث ومصادرها واجب قبل النشر، فالنية الطيبة لا تكفي لنشر غير الموثوق."
    },
    {
      "id": 100504,
      "quiz_id": 1005,
      "question_text": "أحرزت درجة مرتفعة، وبدأ زملاؤك يطلبون منك مساعدتهم في المذاكرة. أي تصرف يعبر عن التواضع؟",
      "points": 2,
      "options": [
        "أساعدهم بما أستطيع دون أن أتعالى عليهم.",
        "أخبرهم أنني أفضل منهم.",
        "أرفض مساعدتهم حتى يظلوا أقل مني."
      ],
      "correct_option_index": 0,
      "explanation": "التواضع الحقيقي يظهر في بذل الخير ومساعدة الآخرين بلا كبر ولا منّ."
    },
    {
      "id": 100505,
      "quiz_id": 1005,
      "question_text": "خططت للعب مباراة طويلة، وتعلم أن وقت الصلاة سيأتي خلالها. ما القرار الذي يجمع التخطيط وإقامة الصلاة؟",
      "points": 2,
      "options": [
        "أترك الصلاة حتى تنتهي المباراة.",
        "أنظم وقت المباراة بحيث أحافظ على الصلاة في وقتها.",
        "أنتظر أن يذكرني أحد دائمًا."
      ],
      "correct_option_index": 1,
      "explanation": "التخطيط الواعي يوازن بين الترفيه المباح والمحافظة على الصلاة في وقتها."
    },
    {
      "id": 100506,
      "quiz_id": 1005,
      "question_text": "رأيت شخصًا غنيًا مشهورًا، وآخر بسيطًا أمينًا يساعد الناس. ما الاستنتاج الأكثر دقة؟",
      "points": 2,
      "options": [
        "الغني أفضل بالضرورة.",
        "البسيط أفضل عند الله قطعًا لأن ماله قليل.",
        "لا تكفي المظاهر للحكم على منزلة الأشخاص، والله أعلم بالقلوب والأعمال."
      ],
      "correct_option_index": 2,
      "explanation": "المفاضلة عند الله بالتقوى وصلاح القلوب والأعمال، وليست بالمظاهر ولا بالفقر أو الغنى وحدهما."
    },
    {
      "id": 100507,
      "quiz_id": 1005,
      "question_text": "نصحت زميلًا بترك التنمر، لكنه استمر. ما التصرف الذي يوازن بين المسؤولية وحدودها؟",
      "points": 2,
      "options": [
        "أواصل إهانته حتى يتغير.",
        "أستمر في رفض المشاركة، وأساند المتضرر، وأطلب تدخل مسؤول عند الحاجة.",
        "أتجاهل أذى الآخرين تمامًا."
      ],
      "correct_option_index": 1,
      "explanation": "نرفض الأذى ونساند المتضرر ونستعين بالمسؤول عند الحاجة دون مقابلة الإساءة بإهانة."
    },
    {
      "id": 100508,
      "quiz_id": 1005,
      "question_text": "ذاكرت جيدًا ولم تحصل على الدرجة التي توقعتها. أي موقف يعبّر عن التوكل؟",
      "points": 2,
      "options": [
        "أراجع طريقة مذاكرتي وأطلب المساعدة وأدعو الله وأحاول مجددًا.",
        "أعتبر أن الدعاء لم ينفع.",
        "أتوقف عن المذاكرة لأن النتيجة بيد الله."
      ],
      "correct_option_index": 0,
      "explanation": "التوكل يجمع بين تحسين الأخذ بالأسباب والدعاء والاستمرار في المحاولة بحسن ظن بالله."
    },
    {
      "id": 100509,
      "quiz_id": 1005,
      "question_text": "اكتشفت أنك نشرت معلومة خاطئة وأثرت في الآخرين. ما الخطوة الأصح؟",
      "points": 2,
      "options": [
        "أحذفها بصمت وأتظاهر أن شيئًا لم يحدث.",
        "أوضح التصحيح لمن وصلتهم المعلومة، وأعتذر إن لزم، وأتحقق مستقبلًا.",
        "ألوم الشخص الذي أرسلها لي فقط."
      ],
      "correct_option_index": 1,
      "explanation": "تحمل المسؤولية يقتضي تصحيح الخطأ لمن وصله والاعتذار عند اللزوم والتثبت مستقبلًا."
    },
    {
      "id": 100510,
      "quiz_id": 1005,
      "question_text": "صديقك لا يقتنع بنصيحتك رغم محاولاتك. أي عبارة تلخص حدود مسؤوليتك؟",
      "points": 2,
      "options": [
        "أنا مسؤول عن إقناعه مهما كلف الأمر.",
        "إذا لم يتغير فمعنى ذلك أنني شخص سيئ.",
        "أنا مسؤول عن النصيحة الحكيمة وسلوكي، أما اختياره فمسؤوليته."
      ],
      "correct_option_index": 2,
      "explanation": "مسؤوليتنا البلاغ والنصح بالحكمة وحسن القدوة، أما الهداية والاختيار فمسؤولية كل إنسان."
    },
    {
      "id": 100511,
      "quiz_id": 1005,
      "question_text": "إذا رفض شخص نصيحتي، فهذا دليل قاطع على أنني لم أؤدِّ واجبي كما ينبغي.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 1,
      "explanation": "عبارة خاطئة: قد نؤدي النصيحة بأفضل أسلوب ولا يستجيب المنصوح، فالعبرة بصدق البلاغ وحكمته."
    },
    {
      "id": 100512,
      "quiz_id": 1005,
      "question_text": "يمكن أن أرفض معصية يطلبها مني والداي، مع الاستمرار في معاملتهما بالمعروف.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 0,
      "explanation": "عبارة صحيحة: قال تعالى ﴿فَلَا تُطِعْهُمَا وَصَاحِبْهُمَا فِي الدُّنْيَا مَعْرُوفًا﴾."
    },
    {
      "id": 100513,
      "quiz_id": 1005,
      "question_text": "معرفة أن الله هو خالق السماوات والأرض ينبغي أن تقود إلى عبادته وشكره، لا أن تبقى مجرد معلومة.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 0,
      "explanation": "عبارة صحيحة: المعرفة الحقيقية بالله تثمر العبادة والشكر والعمل الصالح."
    },
    {
      "id": 100514,
      "quiz_id": 1005,
      "question_text": "إذا كان شخص ما غنيًا، فهذا دليل كافٍ على أنه ناجح عند الله.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 1,
      "explanation": "عبارة خاطئة: الغنى ابتلاء ورزق وليس وحده مقياسًا للمنزلة والنجاح عند الله."
    },
    {
      "id": 100515,
      "quiz_id": 1005,
      "question_text": "قولنا إن الله يعلم ما في الصدور يعني أننا نستطيع معرفة نيات الآخرين من تصرف واحد.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 1,
      "explanation": "عبارة خاطئة: علم ما في الصدور خاص بالله وحده، ولا يحق لنا الجزم بنيات الناس."
    },
    {
      "id": 100516,
      "quiz_id": 1005,
      "question_text": "الصبر على الأذى يعني أن أكتم حزني وأرفض طلب المساعدة مهما كان الموقف.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 1,
      "explanation": "عبارة خاطئة: الصبر لا يمنع التعبير الصحي عن المشاعر ولا طلب المساعدة لحماية النفس."
    },
    {
      "id": 100517,
      "quiz_id": 1005,
      "question_text": "إذا أخطأت في حق شخص، فقد تحتاج توبتي إلى الاعتذار أو رد الحق، وليس الاستغفار وحده.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 0,
      "explanation": "عبارة صحيحة: حقوق العباد تحتاج مع الاستغفار إلى ردّ الحق أو الاستسماح والاعتذار."
    },
    {
      "id": 100518,
      "quiz_id": 1005,
      "question_text": "اختيار القدوة الصالحة يعني أن أتبع الشخص في كل تصرفاته حتى لو أخطأ.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 1,
      "explanation": "عبارة خاطئة: القدوة الصالحة يُقتدى بها في الخير والصواب، ولا يُتبع أحد في الخطأ."
    },
    {
      "id": 100519,
      "quiz_id": 1005,
      "question_text": "يمكن أن أكون واثقًا من نفسي وأفرح بنجاحي دون أن أرى نفسي أفضل من الآخرين.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 0,
      "explanation": "عبارة صحيحة: الثقة المتوازنة والفرح بالنجاح يجتمعان مع التواضع واحترام الآخرين."
    },
    {
      "id": 100520,
      "quiz_id": 1005,
      "question_text": "إذا لم تظهر نتيجة اجتهادي سريعًا، فهذا يعني أن جهدي ضاع ولا داعي للاستمرار.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 1,
      "explanation": "عبارة خاطئة: الجهد الصادق لا يضيع عند الله، وكثير من الثمار يحتاج صبرًا واستمرارًا."
    }
  ],
  "1006": [
    {
      "id": 100601,
      "quiz_id": 1006,
      "question_text": "اقترح صديقك إضافة ركعة إلى صلاة الفجر، وقال: «إحنا كده هنكسب ثواب أكتر، ونيتنا كويسة». ما الموقف الأقرب لمعنى الحديث الخامس؟",
      "points": 2,
      "options": [
        "نوافقه؛ لأن زيادة العبادة دليل على قوة الإيمان.",
        "نرفض الفكرة ونتعلم أن العبادة لا تُخترع كيفما نشاء، بل تُؤدى وفق هدي النبي ﷺ.",
        "نوافقه إذا كان باقي الأصدقاء موافقين."
      ],
      "correct_option_index": 1,
      "explanation": "العبادة توقيفية، ولا تُشرع الزيادة في هيئتها من عند أنفسنا."
    },
    {
      "id": 100602,
      "quiz_id": 1006,
      "question_text": "وجدت مجموعة من أصدقائك يكررون دعاءً بعدد محدد، ويؤكدون أن هذا العدد له فضل خاص في تحقيق النجاح، دون معرفة دليل. ما التصرف الأدق؟",
      "points": 2,
      "options": [
        "أنشر الدعاء؛ لأن تكراره بين الناس دليل على صحته.",
        "أرفض الدعاء نفسه؛ لأن تخصيص العدد غير معروف لي.",
        "أفرق بين مشروعية الدعاء عمومًا، وبين تخصيص عدد وفضل معين يحتاج إلى دليل وأسأل أهل العلم."
      ],
      "correct_option_index": 2,
      "explanation": "الدعاء مشروع، لكن تخصيص عدد وفضل معين يحتاج إلى دليل."
    },
    {
      "id": 100603,
      "quiz_id": 1006,
      "question_text": "عرض عليك أصدقاؤك تحديًا إلكترونيًا لا تعرف مصدره، وقالوا إن رفضك معناه أنك جبان. ما التصرف الأكثر وعيًا؟",
      "points": 2,
      "options": [
        "أتوقف وأتحقق من مصدره ومحتواه قبل المشاركة، ولا أجعل ضغط الأصدقاء يقرر بدلًا مني.",
        "أشارك حتى لا أفقد مكانتي بينهم.",
        "أشارك بشرط ألا يعرف أهلي."
      ],
      "correct_option_index": 0,
      "explanation": "التثبت ومقاومة ضغط الأقران من صور الوعي والورع."
    },
    {
      "id": 100604,
      "quiz_id": 1006,
      "question_text": "صديقك يشارك في جروب يسخر من زميل، وأنت لا تريد خسارة صداقته. ما التصرف الأكثر حكمة؟",
      "points": 2,
      "options": [
        "أشاركه السخرية حتى أحافظ على صداقتي.",
        "أرفض المشاركة في الإساءة، وأتحدث معه بهدوء إن كان ذلك مناسبًا، وأستعين بمسؤول موثوق إذا استمر الضرر.",
        "أنشر رسائله في جروبات أخرى حتى يتعلم."
      ],
      "correct_option_index": 1,
      "explanation": "نرفض الإساءة ونختار طريقة تدخل آمنة ومناسبة."
    },
    {
      "id": 100605,
      "quiz_id": 1006,
      "question_text": "اكتشفت أن زميلك غش في مسابقة، وأدى ذلك إلى خسارة حقوق بقية الفريق. أي تصرف يجمع بين الرفق والعدل؟",
      "points": 2,
      "options": [
        "أستر عليه تمامًا، حتى لو ضاعت حقوق الآخرين.",
        "أفضحه أمام الفريق حتى يكون عبرة.",
        "أتحدث معه باحترام وأشجعه على الاعتراف والإصلاح، وأرجع للمسؤول لحماية حقوق الفريق."
      ],
      "correct_option_index": 2,
      "explanation": "النصيحة تجمع بين الرفق والإصلاح وعدم تضييع الحقوق."
    },
    {
      "id": 100606,
      "quiz_id": 1006,
      "question_text": "تأخر صديقك عن الرد على رسالتك، فاستنتجت أنه يتعمد تجاهلك ولا يهتم بك. ما التحليل الأدق؟",
      "points": 2,
      "options": [
        "التأخر حقيقة يمكن ملاحظتها، أما تعمد التجاهل وعدم الاهتمام فهما تفسيران يحتاجان إلى دليل.",
        "تأخره دليل كافٍ على أنه لا يحبني.",
        "إحساسي بالضيق يثبت أن نيته سيئة."
      ],
      "correct_option_index": 0,
      "explanation": "نفرق بين الحدث المشاهد والتفسير الشخصي للنية."
    },
    {
      "id": 100607,
      "quiz_id": 1006,
      "question_text": "اعتذر لك صديقك عن تصرف مؤذٍ، لكنه كرره أكثر من مرة. ما التصرف الأكثر اتزانًا؟",
      "points": 2,
      "options": [
        "أتهمه بأنه يتعمد إيذائي وأحكم على نيته.",
        "أتجاهل ما حدث لأن الاعتذار يكفي دائمًا.",
        "أقبل الاعتذار دون أن أتنازل عن حقي، وأقيّم سلوكه وأضع حدودًا مناسبة إذا استمر الأذى."
      ],
      "correct_option_index": 2,
      "explanation": "قبول الاعتذار لا يلغي حقنا في وضع الحدود عند تكرار الأذى."
    },
    {
      "id": 100608,
      "quiz_id": 1006,
      "question_text": "سمعت أن شخصًا ارتكب خطأ، لكنك لا تعرف التفاصيل أو مدى صحة الخبر. كيف تطبق معنى النصيحة؟",
      "points": 2,
      "options": [
        "أنشر الخبر حتى أحذر الناس منه.",
        "أتوقف عن نشره، وأتحقق من المعلومات، ولا أتهم أحدًا دون دليل.",
        "أضيف بعض التفاصيل التي تجعل الناس ينتبهون."
      ],
      "correct_option_index": 1,
      "explanation": "لا ننشر خبرًا غير متحقق منه ولا نتهم بلا دليل."
    },
    {
      "id": 100609,
      "quiz_id": 1006,
      "question_text": "أي عبارة تعبّر بدقة عن العلاقة بين الستر وحفظ الحقوق؟",
      "points": 2,
      "options": [
        "الستر يعني إخفاء كل خطأ مهما ترتب عليه من ضرر.",
        "حفظ الحقوق يقتضي دائمًا فضح المخطئ أمام الجميع.",
        "نحفظ كرامة المخطئ ونتجنب التشهير، لكننا لا نترك الضرر مستمرًا ونرجع للمسؤول عند الحاجة."
      ],
      "correct_option_index": 2,
      "explanation": "الستر لا يعني التستر على الضرر أو تضييع حقوق الآخرين."
    },
    {
      "id": 100610,
      "quiz_id": 1006,
      "question_text": "قال لك صديقك إنه اعتذر فقط حتى لا يعاقبه المعلم. أنت لا تملك دليلًا على ذلك. ما الموقف الأقرب لمعنى «وحسابهم على الله»؟",
      "points": 2,
      "options": [
        "لا أجزم بنيته، وأتعامل مع الاعتذار والسلوك الظاهر، مع الاحتفاظ بحقي وحدودي.",
        "أرفض اعتذاره لأنني أعرف ما كان يقصده.",
        "أصدقه وأعيد الثقة إليه فورًا حتى لو تكرر الأذى."
      ],
      "correct_option_index": 0,
      "explanation": "لا ندعي معرفة السرائر، ونتعامل مع الظاهر والأدلة."
    },
    {
      "id": 100611,
      "quiz_id": 1006,
      "question_text": "لا يكفي أن تكون نية الإنسان طيبة حتى تصبح الطريقة التي اختارها للعبادة صحيحة؛ فلا بد من موافقة هدي النبي ﷺ.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 0,
      "explanation": "العبادة تحتاج إلى الإخلاص والمتابعة."
    },
    {
      "id": 100612,
      "quiz_id": 1006,
      "question_text": "كل وسيلة جديدة تُستخدم في تعليم الدين تعتبر بدعة محرمة.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 1,
      "explanation": "الوسائل الجديدة ليست كلها بدعًا؛ فهناك فرق بين الوسيلة والعبادة."
    },
    {
      "id": 100613,
      "quiz_id": 1006,
      "question_text": "الأمور المشتبهة تعني بالضرورة أن الشيء حرام، حتى لو لم نعرف حكمه.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 1,
      "explanation": "الاشتباه لا يعني أن الشيء حرام بالضرورة؛ بل نسأل أهل العلم."
    },
    {
      "id": 100614,
      "quiz_id": 1006,
      "question_text": "الورع يعني أن أتعلم وأتثبت وأبتعد عن أسباب الخطأ الواضحة، دون أن أحول حياتي إلى شك ووسوسة.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 0,
      "explanation": "الورع وعي ووقاية، وليس شكًا ووسوسة."
    },
    {
      "id": 100615,
      "quiz_id": 1006,
      "question_text": "إذا أخطأ صديقي، فإن النصيحة الناجحة تتطلب أن أواجهه أمام الآخرين حتى يشعر بخطورة خطئه.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 1,
      "explanation": "النصيحة لا تتطلب التشهير، ويمكن أن تكون بالرفق والخصوصية."
    },
    {
      "id": 100616,
      "quiz_id": 1006,
      "question_text": "قد تكون الاستعانة بشخص مسؤول أو كبير موثوق أفضل من محاولة حل المشكلة بمفردي، خصوصًا إذا تعلق الأمر بحقوق الآخرين أو باستمرار الضرر.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 0,
      "explanation": "الاستعانة بمسؤول موثوق تصرف حكيم عند الحاجة."
    },
    {
      "id": 100617,
      "quiz_id": 1006,
      "question_text": "إذا شعرت أن شخصًا اعتذر بدافع الخوف، فهذا الشعور وحده يكفي للحكم على نيته.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 1,
      "explanation": "الشعور وحده لا يثبت نية الشخص."
    },
    {
      "id": 100618,
      "quiz_id": 1006,
      "question_text": "حسن الظن لا يعني تجاهل السلوك المؤذي المتكرر أو التنازل عن الحقوق.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 0,
      "explanation": "حسن الظن لا يلغي التعامل مع الأذى الواضح."
    },
    {
      "id": 100619,
      "quiz_id": 1006,
      "question_text": "يمكن أن أسامح شخصًا، ومع ذلك أحتاج إلى وقت قبل أن أستعيد ثقتي به.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 0,
      "explanation": "المسامحة والثقة أمران مختلفان."
    },
    {
      "id": 100620,
      "quiz_id": 1006,
      "question_text": "من العدل أن أفرق بين ما رأيته أو سمعته بالفعل، وبين التفسير الذي افترضته عن نية الشخص.",
      "points": 2,
      "options": [
        "صح",
        "خطأ"
      ],
      "correct_option_index": 0,
      "explanation": "العدل يقتضي التمييز بين الوقائع والتفسيرات الشخصية."
    }
  ]
};


function getStudentAgeForExams() {
    if (window.currentStudentAge !== undefined && window.currentStudentAge !== null && !isNaN(Number(window.currentStudentAge))) {
        return Number(window.currentStudentAge);
    }
    const curSt = (window.currentStudentData && window.currentStudentData.student) || {};
    if (curSt.age !== undefined && curSt.age !== null && !isNaN(Number(curSt.age))) {
        return Number(curSt.age);
    }
    if (typeof activeUser !== 'undefined' && activeUser && activeUser.age !== undefined && !isNaN(Number(activeUser.age))) {
        return Number(activeUser.age);
    }
    return 9;
}

function openQuizzesModal(targetTrackOrId) {
    const modal = document.getElementById('quizzesModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    const bNav = document.getElementById('mobileBottomNav');
    if (bNav) bNav.classList.add('hidden');

    // If an explicit quizId or track was passed, open it directly:
    if (targetTrackOrId) {
        if (typeof targetTrackOrId === 'number' || (!isNaN(Number(targetTrackOrId)) && Number(targetTrackOrId) > 0)) {
            openQuizModalForId(Number(targetTrackOrId));
            return;
        }
        const trackMonthlyMap = { 'tafsir': 1001, 'hadith': 1002, 'tajweed': 1003 };
        if (trackMonthlyMap[targetTrackOrId]) {
            openQuizModalForId(trackMonthlyMap[targetTrackOrId]);
            return;
        }
    }

    // Default: Always show the 3 monthly exams so student selects their track!
    loadQuizzesList();
}

function openQuizModalForId(quizId) {
    const modal = document.getElementById('quizzesModal');
    if (!modal) return;
    modal.classList.remove('hidden');

    const numId = Number(quizId);
    // Automatically map any weekly or old ID directly to its 20-question monthly exam:
    const trackWeeklyToMonthly = {
        101: 1003, // Tajweed
        102: 1001, // Tafsir
        103: 1002, // Hadith
        104: 1002, // Hadith
        105: 1001, // Tafsir
        106: 1001, // Tafsir
        107: 1001  // Tafsir
    };
    if (trackWeeklyToMonthly[numId]) {
        quizId = trackWeeklyToMonthly[numId];
    } else {
        quizId = numId || quizId;
    }

    // Open the quiz questions immediately so students can solve or retake
    startQuiz(quizId);
}

function closeQuizzesModal() {
    const modal = document.getElementById('quizzesModal');
    if (modal) modal.classList.add('hidden');
}

function loadQuizzesList() {
    const selView = document.getElementById('quizSelectionView');
    const actView = document.getElementById('quizActiveView');
    const resView = document.getElementById('quizResultView');
    if (selView) selView.classList.remove('hidden');
    if (actView) {
        actView.classList.add('hidden');
        actView.classList.remove('flex');
    }
    if (resView) resView.classList.add('hidden');

    const container = document.getElementById('quizzesListContainer');
    if (!container) return;

    // Strictly the Monthly Exams (automatically routes Tafsir & Hadith by student age: <10 -> 1001/1002, 10-16 -> 1005/1006)
    const studentAgeForTafsir = getStudentAgeForExams();
    const tafsirAgeQuiz = (studentAgeForTafsir >= 10)
        ? { id: 1005, title: 'اختبار التفسير «من يدلّني؟» — من 10 إلى 16 سنة', track: 'tafsir', total_questions: 20, total_points: 40, close_date: '2026-12-31T23:59:59+02:00' }
        : { id: 1001, title: 'اختبار التفسير «من يدلّني؟» — أقل من 10 سنوات', track: 'tafsir', total_questions: 20, total_points: 40, close_date: '2026-12-31T23:59:59+02:00' };
    const hadithAgeQuiz = (studentAgeForTafsir >= 10)
        ? { id: 1006, title: 'اختبار الحديث «من يدلني؟» — من 10 إلى 16 سنة', track: 'hadith', total_questions: 20, total_points: 40, close_date: '2026-12-31T23:59:59+02:00' }
        : { id: 1002, title: 'اختبار الحديث «من يدلني؟» — أقل من 10 سنوات', track: 'hadith', total_questions: 20, total_points: 40, close_date: '2026-12-31T23:59:59+02:00' };

    const monthlyQuizzes = [
        { id: 1004, title: 'اختبار حفاظ القرآن الكريم والتقييم الشهري — دورة سبتمبر 2026', track: 'quran', total_questions: 'تقييم الحفظ والتجويد', total_points: 20 },
        { id: 1003, title: 'اختبار محققي التجويد — أحكام النون الساكنة والتنوين', track: 'tajweed', total_questions: 20, total_points: 40, close_date: '2026-12-31T23:59:59+02:00' },
        tafsirAgeQuiz,
        hadithAgeQuiz
    ];

    const now = new Date();
    const defaultDeadline = new Date('2026-10-24T00:59:59+02:00');

    const trackThemeMap = {
        quran:   { label: 'حفظ القرآن',      pill: 'bg-amber-50 text-amber-900 border-amber-200',     accent: 'border-t-amber-500' },
        tajweed: { label: 'أحكام التجويد',   pill: 'bg-teal-50 text-teal-900 border-teal-200',        accent: 'border-t-teal-600' },
        tafsir:  { label: 'التفسير والتدبر', pill: 'bg-sky-50 text-sky-900 border-sky-200',           accent: 'border-t-sky-600' },
        hadith:  { label: 'الحديث الشريف',   pill: 'bg-violet-50 text-violet-900 border-violet-200',  accent: 'border-t-violet-600' }
    };

    container.innerHTML = monthlyQuizzes.map(q => {
        const sub = (cachedStudentSubmissions || []).find(s => Number(s.quiz_id) === Number(q.id) || (s.quiz_title || '').includes(q.title));
        const qDeadline = q.close_date ? new Date(q.close_date) : defaultDeadline;
        const isQuranEval = Number(q.id) === 1004;
        const isExpired = !isQuranEval && (now > qDeadline);
        const theme = trackThemeMap[q.track] || trackThemeMap.tajweed;
        const maxPts = isQuranEval ? 20 : (sub?.total_points || q.total_points || 40);

        let statusBadge = '';
        let actionBtn = '';

        if (sub) {
            statusBadge = `
                <span class="inline-flex items-center gap-1 text-[11px] font-black text-emerald-900 bg-emerald-100/90 border border-emerald-300 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                    <span>✓</span>
                    <span>${sub.score} / ${maxPts}</span>
                </span>
            `;
            actionBtn = `
                <div class="grid ${(!isExpired && !isQuranEval) ? 'grid-cols-2' : 'grid-cols-1'} gap-2 w-full">
                    <button type="button" onclick="viewQuizReview(${q.id})" class="w-full bg-[#14263d] hover:bg-[#1e3a5f] text-white text-xs sm:text-sm font-black px-3.5 py-2.5 rounded-xl transition cursor-pointer text-center whitespace-nowrap">
                        مراجعة النتيجة
                    </button>
                    ${(!isExpired && !isQuranEval) ? `
                        <button type="button" onclick="startQuiz(${q.id})" class="w-full bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs sm:text-sm font-black px-3.5 py-2.5 rounded-xl transition cursor-pointer text-center whitespace-nowrap">
                            إعادة الاختبار
                        </button>
                    ` : ''}
                </div>
            `;
        } else if (isQuranEval) {
            statusBadge = `
                <span class="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                    تقييم المعلم
                </span>
            `;
            actionBtn = `
                <button type="button" disabled class="w-full bg-slate-100 text-slate-500 border border-slate-200 text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl cursor-not-allowed text-center">
                    في انتظار رصد تقييم المعلم
                </button>
            `;
        } else if (isExpired) {
            statusBadge = `
                <span class="inline-flex items-center text-[11px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                    مغلق
                </span>
            `;
            actionBtn = `
                <button type="button" disabled class="w-full bg-slate-100 text-slate-500 border border-slate-200 text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl cursor-not-allowed text-center">
                    انتهت فترة الامتحان
                </button>
            `;
        } else {
            statusBadge = `
                <span class="inline-flex items-center gap-1.5 text-[11px] font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                    <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span>متاح الآن</span>
                </span>
            `;
            actionBtn = `
                <button type="button" onclick="startQuiz(${q.id})" class="w-full bg-[#0f766e] hover:bg-[#115e59] active:scale-[0.99] text-white text-xs sm:text-sm font-black px-5 py-2.5 rounded-xl transition shadow-xs cursor-pointer text-center">
                    بدء الامتحان
                </button>
            `;
        }

        return `
            <article class="quiz-select-card bg-white border border-slate-200/90 border-t-[3px] ${theme.accent} hover:border-teal-400/80 hover:shadow-md rounded-2xl p-4 flex flex-col justify-between gap-3.5 transition ${isExpired ? 'opacity-80 bg-slate-50/60' : ''}">
                <div class="space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-[11px] font-black border px-2.5 py-0.5 rounded-full whitespace-nowrap ${theme.pill}">
                            ${theme.label}
                        </span>
                        ${statusBadge}
                    </div>
                    <h4 class="text-sm sm:text-[15px] font-black text-[#14263d] leading-relaxed">
                        ${q.title}
                    </h4>
                </div>
                <div class="pt-1 mt-auto">
                    ${actionBtn}
                </div>
            </article>
        `;
    }).join('');
}

async function startQuiz(quizId) {
    activeQuizId = quizId;
    activeQuizAnswers = {};

    const selView = document.getElementById('quizSelectionView');
    const actView = document.getElementById('quizActiveView');
    const resView = document.getElementById('quizResultView');
    if (selView) selView.classList.add('hidden');
    if (resView) resView.classList.add('hidden');
    if (actView) {
        actView.classList.remove('hidden');
        actView.classList.add('flex');
    }

    let quiz = (cachedGeneralQuizzes || []).find(q => q.id === quizId);
    if (!quiz && window.MONTHLY_EXAMS_DATA && window.MONTHLY_EXAMS_DATA.quizzes) {
        quiz = window.MONTHLY_EXAMS_DATA.quizzes.find(q => q.id === quizId);
    }
    if (!quiz) {
        quiz = { id: quizId, title: 'الامتحان الشهري الشامل' };
    }

    const isMonthly = quizId === 1001 || quizId === 1002 || quizId === 1003 || quizId === 1005 || quizId === 1006 || (quiz.title && quiz.title.includes('الشهري'));

    // Check Date Availability for Monthly Exam
    if (isMonthly) {
        const now = new Date();
        const startWindow = new Date('2026-10-16T00:00:00');
        const endWindow = (Number(quizId) === 1003 || Number(quizId) === 1001 || Number(quizId) === 1002 || Number(quizId) === 1005 || Number(quizId) === 1006)
            ? new Date('2026-12-31T23:59:59+02:00')
            : new Date('2026-10-24T00:59:59+02:00');
        if (now < startWindow) {
            alert('عذراً، لم تبدأ فترة هذا الامتحان بعد.');
            backToQuizList();
            return;
        }
        if (now > endWindow) {
            const existingSub = (cachedStudentSubmissions || []).find(s => Number(s.quiz_id) === Number(quizId));
            if (existingSub) {
                viewQuizReview(quizId);
                return;
            } else {
                alert('عذراً، انتهت فترة أداء هذا الامتحان.');
                backToQuizList();
                return;
            }
        }
    }

    const qTitleEl = document.getElementById('activeQuizTitle');
    const qMetaEl = document.getElementById('activeQuizMeta');
    const quizTitlesById = {
        1001: 'اختبار التفسير «من يدلّني؟» — أقل من 10 سنوات',
        1002: 'اختبار الحديث «من يدلني؟» — أقل من 10 سنوات',
        1003: 'اختبار محققي التجويد — أحكام النون الساكنة والتنوين',
        1005: 'اختبار التفسير «من يدلّني؟» — من 10 إلى 16 سنة',
        1006: 'اختبار الحديث «من يدلني؟» — من 10 إلى 16 سنة'
    };
    if (qTitleEl) qTitleEl.textContent = quizTitlesById[Number(quizId)] || quiz.title;
    if (qMetaEl) {
        qMetaEl.textContent = '20 سؤالاً • 40 درجة إجمالية (درجتان لكل سؤال)';
    }

    const container = document.getElementById('quizQuestionsContainer');
    if (container) {
        container.innerHTML = `<div class="text-center py-10 text-slate-400 font-bold text-xs sm:text-sm">جاري تحميل أسئلة الاختبار الـ 20...</div>`;
    }

    try {
        let questions = [];
        // 1. Check Supabase Cloud first for live published questions (e.g. from Admin Excel upload)
        if (window.MonirDB && window.MonirDB.isConfigured()) {
            try {
                const client = window.MonirDB.getClient();
                const { data: dbRows } = await client
                    .from('quiz_questions')
                    .select('*')
                    .eq('quiz_id', quizId)
                    .order('id', { ascending: true });
                if (dbRows && dbRows.length > 0) {
                    questions = dbRows.map(row => ({
                        id: row.id,
                        quiz_id: row.quiz_id,
                        question_text: row.question_text,
                        options: [row.option_a, row.option_b, row.option_c, row.option_d].filter(Boolean),
                        correct_option_index: (row.correct_option === 'B' ? 1 : row.correct_option === 'C' ? 2 : row.correct_option === 'D' ? 3 : 0),
                        points: row.points || 2
                    }));
                }
            } catch(dbErr) {
                console.warn('[Quiz Questions Live Fetch]:', dbErr);
            }
        }

        // 2. Direct local fallback for monthly exams
        if (questions.length === 0) {
            const qKey = String(quizId);
            if (window.MONTHLY_EXAMS_QUESTIONS && (window.MONTHLY_EXAMS_QUESTIONS[qKey] || window.MONTHLY_EXAMS_QUESTIONS[quizId])) {
                questions = window.MONTHLY_EXAMS_QUESTIONS[qKey] || window.MONTHLY_EXAMS_QUESTIONS[quizId];
            }
        }
        if (questions.length === 0 && window.MONTHLY_EXAMS_DATA && window.MONTHLY_EXAMS_DATA.questions) {
            questions = window.MONTHLY_EXAMS_DATA.questions.filter(q => Number(q.quiz_id) === Number(quizId));
        }
        // 2. MonirDB
        if (questions.length === 0 && window.MonirDB && window.MonirDB.isConfigured()) {
            try {
                const qRes = await window.MonirDB.getQuizQuestions(quizId);
                if (qRes.data && qRes.data.length > 0) questions = qRes.data;
            } catch(e) {}
        }
        // 3. API
        if (questions.length === 0) {
            try {
                const qRes = await fetch('/api/quizzes/' + quizId);
                const d = await qRes.json();
                questions = d.questions || [];
            } catch(e) {}
        }

        activeQuizQuestions = questions;
        renderActiveQuestions();
    } catch(err) {
        console.error('[Load Quiz Questions Error]:', err);
    }
}

function isTrueFalseQuestion(options) {
    if (!Array.isArray(options) || options.length !== 2) return false;
    const a = String(options[0] || '').trim();
    const b = String(options[1] || '').trim();
    return /^(صح|صواب|صحيح)$/i.test(a) && /^(خطأ|خطا|غلط)$/i.test(b);
}

function scrollToQuizQuestion(qIdx) {
    const card = document.getElementById('quizCard_' + qIdx);
    if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

function updateQuizProgressUI() {
    const totalCount = activeQuizQuestions.length;
    const answeredCount = activeQuizQuestions.filter(q => activeQuizAnswers[q.id] !== undefined).length;
    const pct = totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0;
    const isCompleted = (answeredCount === totalCount && totalCount > 0);
    const totalPoints = activeQuizQuestions.reduce((acc, q) => acc + (q.points || 2), 0) || 40;

    const badge = document.getElementById('quizProgressBadge');
    if (badge) {
        badge.textContent = `${answeredCount} / ${totalCount}`;
        badge.className = isCompleted
            ? 'text-xs font-black text-white bg-emerald-600 border border-emerald-700 px-3 py-1 rounded-xl shadow-xs'
            : 'text-xs font-black text-emerald-900 bg-emerald-100 border border-emerald-300 px-3 py-1 rounded-xl';
    }

    const bar = document.getElementById('quizProgressBarFill');
    if (bar) bar.style.width = `${pct}%`;

    // Update quick navigator pills
    activeQuizQuestions.forEach((q, idx) => {
        const pill = document.getElementById('quizNavPill_' + idx);
        if (pill) {
            pill.classList.toggle('is-answered', activeQuizAnswers[q.id] !== undefined);
        }
    });

    // Update end-of-questions summary card
    const endTitle = document.getElementById('quizEndSummaryTitle');
    const endBadge = document.getElementById('quizEndSummaryBadge');
    if (endTitle) endTitle.textContent = `نهاية أسئلة الامتحان (${answeredCount} من ${totalCount} مُجاب)`;
    if (endBadge) {
        endBadge.textContent = isCompleted ? 'اكتملت جميع الإجابات' : `متبقي ${totalCount - answeredCount} أسئلة`;
        endBadge.className = `text-[11px] font-bold px-2.5 py-0.5 rounded-md ${isCompleted ? 'text-emerald-800 bg-emerald-100 border border-emerald-300' : 'text-amber-800 bg-amber-100 border border-amber-300'}`;
    }

    // Update sticky submit button text
    const btnSticky = document.getElementById('btnSubmitQuiz');
    if (btnSticky) {
        if (isCompleted) {
            btnSticky.textContent = `إرسال الإجابات واعتماد النتيجة (${totalPoints} درجة) — اكتملت جميع الأسئلة`;
        } else if (answeredCount > 0) {
            btnSticky.textContent = `إرسال الإجابات واعتماد النتيجة (${answeredCount} من ${totalCount} مُجاب)`;
        } else {
            btnSticky.textContent = `إرسال الإجابات واعتماد النتيجة (${totalPoints} درجة)`;
        }
    }
}

function renderActiveQuestions() {
    const container = document.getElementById('quizQuestionsContainer');
    const navEl = document.getElementById('quizQuestionNav');
    if (!container) return;

    if (activeQuizQuestions.length === 0) {
        container.innerHTML = `<div class="text-center py-8 text-slate-500 font-bold text-xs sm:text-sm">لا توجد أسئلة مضافة لهذا الاختبار حالياً.</div>`;
        if (navEl) navEl.innerHTML = '';
        return;
    }

    const totalPoints = activeQuizQuestions.reduce((acc, q) => acc + (q.points || 2), 0) || 40;
    const letterLabels = ['أ', 'ب', 'ج', 'د'];

    // Render quick question navigator pills
    if (navEl) {
        navEl.innerHTML = activeQuizQuestions.map((q, idx) => {
            const answered = activeQuizAnswers[q.id] !== undefined;
            return `<button type="button" id="quizNavPill_${idx}" onclick="scrollToQuizQuestion(${idx})" class="quiz-nav-pill ${answered ? 'is-answered' : ''}" title="انتقال للسؤال ${idx + 1}">${idx + 1}</button>`;
        }).join('');
    }

    let renderedMcqHeader = false;
    let renderedTfHeader = false;
    const hasMixedTypes = activeQuizQuestions.some(q => {
        const opts = Array.isArray(q.options) ? q.options : (typeof q.options === 'string' ? JSON.parse(q.options) : []);
        return isTrueFalseQuestion(opts);
    });

    container.innerHTML = activeQuizQuestions.map((q, qIdx) => {
        const options = Array.isArray(q.options) ? q.options : (typeof q.options === 'string' ? JSON.parse(q.options) : []);
        const selectedIdx = activeQuizAnswers[q.id];
        const pts = q.points || 2;
        const isTF = isTrueFalseQuestion(options);

        let sectionBannerHtml = '';
        if (hasMixedTypes && !isTF && !renderedMcqHeader) {
            renderedMcqHeader = true;
            sectionBannerHtml = `
                <div class="quiz-section-banner bg-[#14263d] text-white px-4 py-2.5 rounded-xl flex items-center justify-between gap-2 shadow-xs">
                    <span class="font-black text-xs sm:text-sm">أولًا: اختيار الإجابة الصحيحة</span>
                    <span class="text-[11px] text-emerald-300 font-bold">اختر إجابة واحدة لكل سؤال</span>
                </div>
            `;
        } else if (hasMixedTypes && isTF && !renderedTfHeader) {
            renderedTfHeader = true;
            sectionBannerHtml = `
                <div class="quiz-section-banner bg-teal-800 text-white px-4 py-2.5 rounded-xl flex items-center justify-between gap-2 shadow-xs mt-2">
                    <span class="font-black text-xs sm:text-sm">ثانيًا: ضع علامة (صح) أو (خطأ)</span>
                    <span class="text-[11px] text-emerald-200 font-bold">حدّد صواب أو خطأ العبارة</span>
                </div>
            `;
        }

        let optionsHtml = '';
        if (isTF) {
            optionsHtml = `
                <div class="quiz-tf-grid grid grid-cols-2 gap-2.5 sm:gap-3 pt-1">
                    ${options.map((opt, optIdx) => {
                        const isSelected = (selectedIdx === optIdx);
                        const isTrueOpt = optIdx === 0;
                        const activeCls = isTrueOpt
                            ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/20 text-emerald-950 font-black'
                            : 'bg-rose-50 border-rose-500 ring-2 ring-rose-500/20 text-rose-950 font-black';
                        const badgeCls = isSelected
                            ? (isTrueOpt ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-rose-600 text-white border-rose-600')
                            : 'bg-slate-100 text-slate-600 border-slate-300';
                        return `
                            <label data-q-opt="${q.id}_${optIdx}" data-is-tf="1" data-is-true="${isTrueOpt ? '1' : '0'}" onclick="selectQuizOption(${q.id}, ${optIdx}, ${qIdx})" class="quiz-tf-card flex items-center justify-center gap-2.5 p-3 sm:p-4 rounded-xl border-2 transition cursor-pointer select-none ${isSelected ? activeCls : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-800 font-bold'}">
                                <input type="radio" name="question_${q.id}" value="${optIdx}" ${isSelected ? 'checked' : ''} class="hidden">
                                <span data-opt-badge class="w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 text-sm font-black transition ${badgeCls}">
                                    ${isTrueOpt ? '✓' : '✕'}
                                </span>
                                <span class="text-sm sm:text-base leading-snug">${opt}</span>
                            </label>
                        `;
                    }).join('')}
                </div>
            `;
        } else {
            optionsHtml = `
                <div class="space-y-2 sm:space-y-2.5 pt-1">
                    ${options.map((opt, optIdx) => {
                        const isSelected = (selectedIdx === optIdx);
                        const letter = letterLabels[optIdx] || String(optIdx + 1);
                        return `
                            <label data-q-opt="${q.id}_${optIdx}" data-is-tf="0" onclick="selectQuizOption(${q.id}, ${optIdx}, ${qIdx})" class="quiz-option-card flex items-center gap-3 p-3 sm:p-3.5 rounded-xl border-2 transition cursor-pointer select-none ${isSelected ? 'bg-teal-50/90 border-teal-600 ring-2 ring-teal-500/20 text-teal-950 font-black' : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-800 font-medium'}">
                                <input type="radio" name="question_${q.id}" value="${optIdx}" ${isSelected ? 'checked' : ''} class="hidden">
                                <span data-opt-badge class="w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 text-xs font-black transition ${isSelected ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 bg-slate-50 text-slate-600'}">
                                    ${letter}
                                </span>
                                <span class="text-xs sm:text-sm leading-relaxed flex-1">${opt}</span>
                            </label>
                        `;
                    }).join('')}
                </div>
            `;
        }

        return `
            ${sectionBannerHtml}
            <div id="quizCard_${qIdx}" class="quiz-question-card ${selectedIdx !== undefined ? 'is-answered' : ''} bg-slate-50/70 p-3.5 sm:p-4 lg:p-5 rounded-2xl border border-slate-200 space-y-2.5 shadow-2xs">
                <div class="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2">
                    <div class="flex items-center gap-2">
                        <span class="text-[11px] font-black text-[#14263d] bg-slate-200/80 px-2.5 py-0.5 rounded-lg">السؤال ${qIdx + 1} من ${activeQuizQuestions.length}</span>
                        <span class="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-md ${isTF ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-slate-100 text-slate-600 border border-slate-200'}">${isTF ? 'صح / خطأ' : 'اختيار من متعدد'}</span>
                    </div>
                    <span class="text-[10px] sm:text-[11px] font-black text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-md border border-emerald-300">${pts} ${pts === 2 ? 'درجتان' : 'درجات'}</span>
                </div>
                <h5 class="text-sm sm:text-base font-black text-slate-900 leading-relaxed pt-0.5">${q.question_text}</h5>
                ${optionsHtml}
            </div>
        `;
    }).join('');

    // End-of-Questions Prominent Submit Card directly underneath the last question
    const answeredCount = activeQuizQuestions.filter(q => activeQuizAnswers[q.id] !== undefined).length;
    const totalCount = activeQuizQuestions.length;
    const isCompleted = (answeredCount === totalCount && totalCount > 0);

    const submitFooterHtml = `
        <div class="mt-4 pt-3 pb-8 text-center space-y-3">
            <div class="bg-gradient-to-b from-emerald-50/90 to-white border-2 border-emerald-400 rounded-2xl p-4 sm:p-5 shadow-sm text-right space-y-3">
                <div class="flex items-center justify-between gap-2 flex-wrap border-b border-emerald-100 pb-2">
                    <span id="quizEndSummaryTitle" class="text-xs sm:text-sm font-black text-emerald-950">
                        نهاية أسئلة الامتحان (${answeredCount} من ${totalCount} مُجاب)
                    </span>
                    <span id="quizEndSummaryBadge" class="text-[11px] font-bold ${isCompleted ? 'text-emerald-800 bg-emerald-100 border border-emerald-300' : 'text-amber-800 bg-amber-100 border border-amber-300'} px-2.5 py-0.5 rounded-md">
                        ${isCompleted ? 'اكتملت جميع الإجابات' : `متبقي ${totalCount - answeredCount} أسئلة`}
                    </span>
                </div>
                <p class="text-[11px] sm:text-xs text-slate-600 leading-relaxed font-medium">
                    اضغط على الزر الأخضر بالأسفل لتسليم إجاباتك واعتماد نتيجتك رسمياً في سجل درجات الأكاديمية ومراجعة التصحيح النموذجي فوراً:
                </p>
                <button type="button" onclick="submitActiveQuiz()" class="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-black text-xs sm:text-sm py-3.5 px-6 rounded-xl shadow-lg transition cursor-pointer text-center block">
                    إرسال الإجابات واعتماد النتيجة (${totalPoints} درجة)
                </button>
            </div>
            <button type="button" onclick="backToQuizList()" class="text-xs text-slate-500 hover:text-slate-800 underline font-bold py-1">
                العودة لقائمة الامتحانات
            </button>
        </div>
    `;
    container.innerHTML += submitFooterHtml;

    updateQuizProgressUI();
}

function selectQuizOption(questionId, optionIndex, qIdx) {
    activeQuizAnswers[questionId] = optionIndex;

    // Zero-flicker targeted DOM update for the clicked question card
    const cardIdx = (typeof qIdx === 'number')
        ? qIdx
        : activeQuizQuestions.findIndex(q => Number(q.id) === Number(questionId));
    const card = document.getElementById('quizCard_' + cardIdx);
    if (card) {
        card.classList.add('is-answered');
        const labels = card.querySelectorAll('label[data-q-opt]');
        labels.forEach((lbl, idx) => {
            const isSelected = (idx === optionIndex);
            const isTF = lbl.getAttribute('data-is-tf') === '1';
            const isTrueOpt = lbl.getAttribute('data-is-true') === '1';
            const badge = lbl.querySelector('[data-opt-badge]');
            const radio = lbl.querySelector('input[type="radio"]');
            if (radio) radio.checked = isSelected;

            if (isTF) {
                const activeCls = isTrueOpt
                    ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/20 text-emerald-950 font-black'
                    : 'bg-rose-50 border-rose-500 ring-2 ring-rose-500/20 text-rose-950 font-black';
                lbl.className = `quiz-tf-card flex items-center justify-center gap-2.5 p-3 sm:p-4 rounded-xl border-2 transition cursor-pointer select-none ${isSelected ? activeCls : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-800 font-bold'}`;
                if (badge) {
                    const badgeCls = isSelected
                        ? (isTrueOpt ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-rose-600 text-white border-rose-600')
                        : 'bg-slate-100 text-slate-600 border-slate-300';
                    badge.className = `w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 text-sm font-black transition ${badgeCls}`;
                }
            } else {
                lbl.className = `quiz-option-card flex items-center gap-3 p-3 sm:p-3.5 rounded-xl border-2 transition cursor-pointer select-none ${isSelected ? 'bg-teal-50/90 border-teal-600 ring-2 ring-teal-500/20 text-teal-950 font-black' : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-800 font-medium'}`;
                if (badge) {
                    badge.className = `w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 text-xs font-black transition ${isSelected ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 bg-slate-50 text-slate-600'}`;
                }
            }
        });
    }

    updateQuizProgressUI();
}

async function submitActiveQuiz() {
    if (!activeQuizId) return;

    // Verify all answered
    const unanswered = activeQuizQuestions.filter(q => activeQuizAnswers[q.id] === undefined);
    if (unanswered.length > 0) {
        if (!confirm(`يوجد ${unanswered.length} سؤال لم تقم بالإجابة عليه بعد، هل ترغب في تسليم الإجابات الآن؟`)) {
            return;
        }
    }

    const btn = document.getElementById('btnSubmitQuiz');
    const oldTxt = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = 'جاري التصحيح واعتماد النتيجة...';
    }

    try {
        let quiz = (cachedGeneralQuizzes || []).find(q => q.id === activeQuizId);
        if (!quiz && window.MONTHLY_EXAMS_DATA && window.MONTHLY_EXAMS_DATA.quizzes) {
            quiz = window.MONTHLY_EXAMS_DATA.quizzes.find(q => q.id === activeQuizId);
        }
        if (!quiz) quiz = { id: activeQuizId, title: 'الامتحان الشهري الشامل' };
        const meta = parseQuizMeta(quiz);

        let earnedScore = 0;
        let totalScore = 0;
        activeQuizQuestions.forEach(q => {
            const pts = q.points || 2;
            totalScore += pts;
            if (activeQuizAnswers[q.id] !== undefined && parseInt(activeQuizAnswers[q.id]) === q.correct_option_index) {
                earnedScore += pts;
            }
        });
        if (totalScore === 0) totalScore = (activeQuizQuestions.length * 2) || 40;
        const percentage = Math.round((earnedScore / totalScore) * 100);

        // Get student info
        let stName = 'طالب الأكاديمية';
        let stCode = String(currentStudentId);
        let numericStudentId = null;

        const curSt = (window.currentStudentData && window.currentStudentData.student) || {};
        if (curSt.id && !isNaN(Number(curSt.id))) numericStudentId = Number(curSt.id);
        if (curSt.student_code) stCode = curSt.student_code;
        if (curSt.name) stName = curSt.name;

        const u = activeUser;
        if (u) {
            stName = u.full_name || u.name || u.username || stName;
            stCode = u.student_code || u.username || stCode;
            if (u.student_id && !isNaN(Number(u.student_id))) numericStudentId = Number(u.student_id);
            else if (u.id && !isNaN(Number(u.id))) numericStudentId = Number(u.id);
        }
        if (!numericStudentId && !isNaN(Number(currentStudentId))) {
            numericStudentId = Number(currentStudentId);
        }

        const submissionData = {
            quiz_id: activeQuizId,
            student_id: numericStudentId || currentStudentId,
            student_code: stCode,
            student_name: stName,
            track_name: meta.track || currentGeneralTrack,
            quiz_title: quiz.title || 'الامتحان الشهري',
            score: earnedScore,
            total_points: totalScore,
            percentage: percentage,
            answers: { ...activeQuizAnswers },
            submitted_at: new Date().toISOString()
        };

        // 1. Immediately save to localStorage (guaranteed persistence even offline)
        const storageKey = 'monir_student_quiz_submissions_' + currentStudentId;
        try {
            let localList = JSON.parse(localStorage.getItem(storageKey) || '[]');
            const idx = localList.findIndex(s => Number(s.quiz_id) === Number(activeQuizId));
            if (idx !== -1) localList[idx] = submissionData;
            else localList.unshift(submissionData);
            localStorage.setItem(storageKey, JSON.stringify(localList));
        } catch(e) {}

        // 2. Submit to Supabase Cloud safely
        try {
            if (window.MonirDB && window.MonirDB.isConfigured()) {
                await window.MonirDB.submitQuizResult(submissionData);
            }
        } catch(supaErr) {
            console.warn('[Quiz Supabase Submit Notice]:', supaErr);
        }

        // 3. Submit to Mock/API fallback safely
        try {
            await fetch('/api/quizzes/' + activeQuizId + '/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(submissionData)
            });
        } catch(apiErr) {}

        // 4. Update in-memory state
        const existingIdx = cachedStudentSubmissions.findIndex(s => Number(s.quiz_id) === Number(activeQuizId));
        if (existingIdx !== -1) {
            cachedStudentSubmissions[existingIdx] = submissionData;
        } else {
            cachedStudentSubmissions.unshift(submissionData);
        }

        // 5. Render Results View with detailed review
        renderQuizResultReview(submissionData, activeQuizQuestions);

        // Refresh views
        renderGeneralTrackView();
        renderGradebookTranscript();

    } catch(err) {
        console.error('[Quiz Submit Error]:', err);
        alert('حدث خطأ أثناء حفظ الإجابات، يرجى إعادة المحاولة.');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = oldTxt;
        }
    }
}

function renderQuizResultReview(sub, questions) {
    if (!questions || questions.length === 0) questions = activeQuizQuestions || [];

    const actView = document.getElementById('quizActiveView');
    const resView = document.getElementById('quizResultView');
    if (actView) actView.classList.add('hidden');
    if (resView) resView.classList.remove('hidden');

    const resIcon = document.getElementById('quizResultIcon');
    const resTitle = document.getElementById('quizResultTitle');
    const resScore = document.getElementById('quizResultScore');
    const revContainer = document.getElementById('quizResultReviewContainer');
    const revSummary = document.getElementById('quizResultReviewSummary');
    const revList = document.getElementById('quizResultReviewList');

    const maxScore = (Number(sub.quiz_id) === 1004 ? 20 : (sub.max_score || sub.total_points || 40));
    const percentage = sub.percentage !== undefined ? sub.percentage : Math.round((sub.score / maxScore) * 100);
    const isSuccess = percentage >= 70;

    if (resIcon) {
        resIcon.innerHTML = `${percentage}%`;
        resIcon.className = `w-16 h-16 sm:w-20 sm:h-20 ${isSuccess ? 'bg-emerald-100 text-emerald-900 border-2 border-emerald-300' : 'bg-amber-100 text-amber-900 border-2 border-amber-300'} rounded-full flex items-center justify-center mx-auto text-xl sm:text-2xl font-black shadow-inner`;
    }

    if (resTitle) {
        resTitle.textContent = isSuccess ? 'ما شاء الله! أحسنت وأبدعت يا بطل' : 'تم تسليم الامتحان واعتماد النتيجة، راجع أخطاءك لتعلم الصواب';
    }

    if (resScore) {
        resScore.innerHTML = `حصلت على <strong class="text-emerald-700 font-black text-xs sm:text-sm">${sub.score} من ${maxScore} درجة</strong> (${percentage}%) وتم تسجيل نتيجتك في سجل الدرجات فوراً.`;
    }

    if (Number(sub.quiz_id) === 1004) {
        const qAns = sub.answers_json || sub.answers || {};
        if (revSummary) {
            revSummary.innerHTML = `
                <div class="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4 space-y-3 text-right">
                    <div class="flex justify-between items-center font-bold text-xs text-indigo-950 border-b border-indigo-100 pb-2">
                        <span>مسار حفظ القرآن الكريم — اختبار الحفاظ والتقييم الشهري</span>
                        <span class="bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-black">الدرجة النهائية: ${sub.score} / 20 (${percentage}%)</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                        <div class="bg-white p-3 rounded-xl border border-indigo-100 shadow-2xs">
                            <div class="text-slate-500 text-[11px] font-bold">الحفظ الجديد</div>
                            <div class="font-black text-slate-800 text-sm mt-0.5">${qAns.hifz_part || 'الفجر (9 آية)'}</div>
                            <div class="text-emerald-700 font-bold text-xs mt-1">${qAns.hifz_score !== null && qAns.hifz_score !== undefined ? qAns.hifz_score : '10'} / 10</div>
                        </div>
                        <div class="bg-white p-3 rounded-xl border border-indigo-100 shadow-2xs">
                            <div class="text-slate-500 text-[11px] font-bold">مراجعة الماضي القريب</div>
                            <div class="font-black text-slate-800 text-sm mt-0.5">${qAns.madi_qareeb_part || 'البينة'}</div>
                            <div class="text-emerald-700 font-bold text-xs mt-1">${qAns.madi_qareeb_score !== null && qAns.madi_qareeb_score !== undefined ? qAns.madi_qareeb_score : '9'} / 10</div>
                        </div>
                        <div class="bg-white p-3 rounded-xl border border-indigo-100 shadow-2xs">
                            <div class="text-slate-500 text-[11px] font-bold">الماضي البعيد والمشرف</div>
                            <div class="font-black text-slate-800 text-sm mt-0.5">${qAns.madi_baeed_part || 'الشرح'}</div>
                            <div class="text-slate-600 font-bold text-xs mt-1">المعلمة: ${qAns.teacher_name || 'روضة'}</div>
                        </div>
                    </div>
                </div>
            `;
        }
        if (revList) revList.innerHTML = '';
        if (revContainer) revContainer.classList.remove('hidden');
        return;
    }

    if (!revContainer || !revList) return;
    revContainer.classList.remove('hidden');

    const answers = sub.answers || {};
    let correctCount = 0;
    let wrongCount = 0;

    const cardsHtml = questions.map((q, idx) => {
        const options = Array.isArray(q.options) ? q.options : (typeof q.options === 'string' ? JSON.parse(q.options) : []);
        const userAnsIdx = answers[q.id];
        const isAnswered = (userAnsIdx !== undefined && userAnsIdx !== null && userAnsIdx !== -1);
        const isCorrect = isAnswered && (parseInt(userAnsIdx) === q.correct_option_index);

        if (isCorrect) correctCount++;
        else wrongCount++;

        const userAnsText = isAnswered ? (options[userAnsIdx] || 'إجابة غير معروفة') : 'لم تقم بتحديد إجابة لهذا السؤال';
        const correctAnsText = options[q.correct_option_index] || '';

        return `
            <div class="p-3 sm:p-4 rounded-2xl border-2 transition text-right ${isCorrect ? 'bg-emerald-50/50 border-emerald-200' : 'bg-rose-50/50 border-rose-200'}">
                <div class="flex items-center justify-between gap-2 mb-2 flex-wrap">
                    <span class="text-[11px] font-black ${isCorrect ? 'text-emerald-900 bg-emerald-100' : 'text-rose-900 bg-rose-100'} px-2.5 py-0.5 rounded-lg">
                        السؤال ${idx + 1}
                    </span>
                    <span class="text-[10px] sm:text-[11px] font-black px-2.5 py-0.5 rounded-md ${isCorrect ? 'text-emerald-800 bg-emerald-100/90 border border-emerald-300' : 'text-rose-800 bg-rose-100/90 border border-rose-300'}">
                        ${isCorrect ? `إجابة صحيحة (+${q.points || 2} درجات)` : `إجابة خاطئة (0 من ${q.points || 2})`}
                    </span>
                </div>
                <h6 class="text-xs sm:text-sm font-black text-slate-900 leading-relaxed mb-2.5">${q.question_text}</h6>

                ${isCorrect ? `
                    <div class="p-2.5 sm:p-3 rounded-xl bg-white border border-emerald-200 text-emerald-950 text-xs sm:text-[13px] flex items-start gap-2 shadow-2xs">
                        <span class="text-emerald-700 font-bold shrink-0">إجابتك الصحيحة:</span>
                        <span class="font-bold">${userAnsText}</span>
                    </div>
                ` : `
                    <div class="space-y-1.5 text-xs sm:text-[13px]">
                        <div class="p-2.5 sm:p-3 rounded-xl bg-white border border-rose-200 text-rose-950 flex items-start gap-2 shadow-2xs">
                            <span class="text-rose-700 font-bold shrink-0">إجابتك التي اخترتها:</span>
                            <span class="font-medium line-through decoration-rose-500 text-rose-800">${userAnsText}</span>
                        </div>
                        <div class="p-2.5 sm:p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex items-start gap-2 shadow-2xs">
                            <span class="text-emerald-800 font-black shrink-0">الإجابة الصحيحة النموذجية:</span>
                            <span class="font-black text-emerald-900">${correctAnsText}</span>
                        </div>
                    </div>
                `}

                ${q.explanation ? `
                    <div class="mt-2.5 pt-2 border-t border-slate-200/60 text-[11px] sm:text-xs text-slate-600 flex items-start gap-1.5 leading-relaxed">
                        <strong class="text-slate-700 shrink-0 font-bold">التوضيح والهدف:</strong>
                        <span class="font-medium">${q.explanation}</span>
                    </div>
                ` : ''}
            </div>
        `;
    }).join('');

    if (revSummary) {
        revSummary.innerHTML = `
            <span class="text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md font-bold">${correctCount} إجابة صحيحة</span>
            ${wrongCount > 0 ? `<span class="text-rose-800 bg-rose-100 px-2 py-0.5 rounded-md font-bold mr-1">${wrongCount} إجابة خاطئة</span>` : ''}
        `;
    }

    revList.innerHTML = cardsHtml;
}

async function viewQuizReview(quizId) {
    activeQuizId = quizId;
    const sub = (cachedStudentSubmissions || []).find(s => Number(s.quiz_id) === Number(quizId));
    if (!sub) {
        startQuiz(quizId);
        return;
    }

    const qKey = String(quizId);
    let questions = [];
    if (window.MONTHLY_EXAMS_QUESTIONS && (window.MONTHLY_EXAMS_QUESTIONS[qKey] || window.MONTHLY_EXAMS_QUESTIONS[quizId])) {
        questions = window.MONTHLY_EXAMS_QUESTIONS[qKey] || window.MONTHLY_EXAMS_QUESTIONS[quizId];
    }
    if (questions.length === 0 && window.MONTHLY_EXAMS_DATA && window.MONTHLY_EXAMS_DATA.questions) {
        questions = window.MONTHLY_EXAMS_DATA.questions.filter(q => Number(q.quiz_id) === Number(quizId));
    }
    if (questions.length === 0) {
        try {
            const res = await fetch('/api/quizzes/' + quizId);
            const d = await res.json();
            questions = d.questions || [];
        } catch(e) {}
    }
    activeQuizQuestions = questions;
    activeQuizAnswers = sub.answers || {};

    const selView = document.getElementById('quizSelectionView');
    const actView = document.getElementById('quizActiveView');
    const resView = document.getElementById('quizResultView');
    if (selView) selView.classList.add('hidden');
    if (actView) actView.classList.add('hidden');
    if (resView) resView.classList.remove('hidden');

    renderQuizResultReview(sub, questions);
}

function backToQuizList() {
    loadQuizzesList();
}

// ==========================================
// CUMULATIVE GRADEBOOK TRANSCRIPT MODAL
// ==========================================

async function toggleGradebookModal() {
    const modal = document.getElementById('gradebookModal');
    if (!modal) return;
    modal.classList.toggle('hidden');
    if (!modal.classList.contains('hidden')) {
        renderGradebookTranscript();
        try {
            let sid = window.currentStudentData?.student?.id || window.currentStudentData?.id || currentStudentId;
            if (sid && !/^\d+$/.test(String(sid)) && window.MonirDB && window.MonirDB.isConfigured()) {
                const { data: stRow } = await window.MonirDB.getClient()
                    .from('students')
                    .select('id')
                    .eq('student_code', String(sid))
                    .maybeSingle();
                if (stRow && stRow.id) sid = stRow.id;
            }
            if (sid && /^\d+$/.test(String(sid)) && window.MonirDB && window.MonirDB.isConfigured()) {
                const client = window.MonirDB.getClient();
                const { data: subs } = await client
                    .from('quiz_submissions')
                    .select('*')
                    .eq('student_id', Number(sid))
                    .order('submitted_at', { ascending: false });
                if (Array.isArray(subs) && subs.length > 0) {
                    cachedStudentSubmissions = subs;
                    renderGradebookTranscript();
                }
            }
        } catch (e) {
            console.warn('[toggleGradebookModal fetch subs]', e);
        }
    }
}

let activeGradebookFilter = 'all';

function setGradebookMonthFilter(monthKey) {
    activeGradebookFilter = monthKey;
    renderGradebookTranscript();
}

function renderGradebookTranscript() {
    const totalScoreEl = document.getElementById('gradebookTotalScore');
    const percentageEl = document.getElementById('gradebookPercentage');
    const rankEl = document.getElementById('gradebookRankBadge');
    const detailsEl = document.getElementById('gradebookDetailsContainer');
    if (!detailsEl) return;

    let totalEarned = 0;
    let totalMax = 0;
    let completedExamsCount = 0;

    // Month 1 Submissions & Track Data
    // 1. Quran Track (Month 1: 1007 October or 1004 September)
    const quranSub = (cachedStudentSubmissions || []).find(s => Number(s.quiz_id) === 1007)
        || (cachedStudentSubmissions || []).find(s =>
            Number(s.quiz_id) === 1004 ||
            ((s.quiz_title || '').includes('حفاظ القرآن') && !(s.quiz_title || '').includes('الشهر الثاني')) ||
            (((s.answers_json || s.answers || {}).exam_title || '').includes('حفاظ القرآن') && !((s.answers_json || s.answers || {}).exam_title || '').includes('الشهر الثاني'))
        );
    const qAns = quranSub ? (quranSub.answers_json || quranSub.answers || {}) : {};
    const qScore = quranSub ? Number(qAns.exact_total_score || qAns.total_score || quranSub.score || 0) : null;
    const qMax = 20;
    const qHifzPart = qAns.hifz_part || 'محدد في الحلقة';
    const qHifzScore = (qAns.hifz_score !== null && qAns.hifz_score !== undefined) ? qAns.hifz_score : 'معتمد';
    const qMqPart = qAns.madi_qareeb_part || 'مقرر المراجعة';
    const qMqScore = (qAns.madi_qareeb_score !== null && qAns.madi_qareeb_score !== undefined) ? qAns.madi_qareeb_score : 'معتمد';
    const qMbPart = qAns.madi_baeed_part || 'معتمد';
    const qTeacher = qAns.teacher_name || 'المعلم المعتمد';

    if (qScore !== null) {
        totalEarned += qScore;
        totalMax += qMax;
        completedExamsCount++;
    }

    // 2. Tajweed Track
    const tajweedSub = (cachedStudentSubmissions || []).find(s => 
        Number(s.quiz_id) === 1003 || (s.quiz_title || '').includes('تجويد')
    );
    const tajweedScore = tajweedSub ? Number(tajweedSub.score || 0) : null;
    const tajweedMax = tajweedSub ? Number(tajweedSub.total_points || tajweedSub.max_score || 40) : 40;
    if (tajweedScore !== null) {
        totalEarned += tajweedScore;
        totalMax += tajweedMax;
        completedExamsCount++;
    }

    // 3. Tafsir Track
    const tafsirSub = (cachedStudentSubmissions || []).find(s => 
        Number(s.quiz_id) === 1001 || Number(s.quiz_id) === 1005 || (s.quiz_title || '').includes('تفسير')
    );
    const tafsirScore = tafsirSub ? Number(tafsirSub.score || 0) : null;
    const tafsirMax = tafsirSub ? Number(tafsirSub.total_points || tafsirSub.max_score || 40) : 40;
    if (tafsirScore !== null) {
        totalEarned += tafsirScore;
        totalMax += tafsirMax;
        completedExamsCount++;
    }

    // 4. Hadith Track
    const hadithSub = (cachedStudentSubmissions || []).find(s => 
        Number(s.quiz_id) === 1002 || Number(s.quiz_id) === 1006 || (s.quiz_title || '').includes('حديث')
    );
    const hadithScore = hadithSub ? Number(hadithSub.score || 0) : null;
    const hadithMax = hadithSub ? Number(hadithSub.total_points || hadithSub.max_score || 40) : 40;
    if (hadithScore !== null) {
        totalEarned += hadithScore;
        totalMax += hadithMax;
        completedExamsCount++;
    }

    // Month 2 Submissions (Upcoming / Continuous Track — 1008 November Quran)
    const m2QuranSub = (cachedStudentSubmissions || []).find(s =>
        Number(s.quiz_id) === 1008 || Number(s.quiz_id) === 1014 ||
        (s.quiz_title || '').includes('الشهر الثاني') ||
        ((s.answers_json || s.answers || {}).exam_title || '').includes('الشهر الثاني')
    );
    if (m2QuranSub) {
        const m2Ans = m2QuranSub.answers_json || m2QuranSub.answers || {};
        totalEarned += Number(m2Ans.exact_total_score || m2Ans.total_score || m2QuranSub.score || 0);
        totalMax += 20;
        completedExamsCount++;
    }
    const m2TajweedSub = (cachedStudentSubmissions || []).find(s => Number(s.quiz_id) === 1013);
    const m2TafsirSub = (cachedStudentSubmissions || []).find(s => Number(s.quiz_id) === 1011);
    const m2HadithSub = (cachedStudentSubmissions || []).find(s => Number(s.quiz_id) === 1012);

    let html = `
        <!-- Month Filter Tabs -->
        <div class="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-2xl mb-4 border border-slate-200">
            <button type="button" onclick="setGradebookMonthFilter('all')" class="py-2 px-2 rounded-xl text-xs font-black transition cursor-pointer text-center flex items-center justify-center ${activeGradebookFilter === 'all' ? 'bg-white text-[#14263d] shadow-xs' : 'text-slate-600 hover:text-slate-900'}">
                كافة الشهور
            </button>
            <button type="button" onclick="setGradebookMonthFilter('m1')" class="py-2 px-2 rounded-xl text-xs font-black transition cursor-pointer text-center flex items-center justify-center ${activeGradebookFilter === 'm1' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'}">
                أكتوبر
            </button>
            <button type="button" onclick="setGradebookMonthFilter('m2')" class="py-2 px-2 rounded-xl text-xs font-black transition cursor-pointer text-center flex items-center justify-center ${activeGradebookFilter === 'm2' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'}">
                نوفمبر
            </button>
        </div>
    `;

    // Render Month 1 Section (4 Squares: Quran, Tajweed, Tafsir, Hadith)
    if (activeGradebookFilter === 'all' || activeGradebookFilter === 'm1') {
        html += `
            <div class="mb-5 space-y-3.5 text-center">
                <div class="pb-2.5 border-b border-slate-200/90 flex flex-col items-center justify-center gap-1.5 text-center">
                    <h4 class="font-black text-[#14263d] text-sm sm:text-base">دورة شهر أكتوبر — السجل الرباعي المعتمد</h4>
                    <span class="text-[11px] font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-0.5 rounded-full whitespace-nowrap">
                        4 مربعات تقييم
                    </span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <!-- 1. Quran Square -->
                    <div class="bg-gradient-to-b from-emerald-50/70 to-white border border-emerald-200 border-t-[3px] border-t-emerald-600 rounded-2xl p-4 flex flex-col items-center justify-between gap-3 text-center shadow-2xs">
                        <div class="w-full space-y-2 flex flex-col items-center">
                            <div class="flex items-center justify-center gap-2 flex-wrap">
                                <span class="text-[11px] font-black text-emerald-900 bg-emerald-100/90 border border-emerald-200 px-2.5 py-0.5 rounded-full">المربع 1 · القرآن الكريم</span>
                                <span class="text-[11px] font-black px-2.5 py-0.5 rounded-full ${qScore !== null ? 'bg-emerald-600 text-white' : 'bg-rose-50 text-rose-700 border border-rose-200'}">
                                    ${qScore !== null ? `${qScore} / ${qMax}` : 'لم يختبر'}
                                </span>
                            </div>
                            <h5 class="font-black text-[#14263d] text-sm leading-snug">حفظ القرآن والتقييم الشهري</h5>
                        </div>
                        <div class="w-full grid grid-cols-2 gap-2 text-[11px] bg-white p-2.5 rounded-xl border border-emerald-100 text-center">
                            <div class="flex flex-col items-center justify-center">
                                <span class="text-slate-500 text-[10px] font-bold">الحفظ الجديد</span>
                                <strong class="text-slate-900 font-black mt-0.5">${qHifzPart}</strong>
                            </div>
                            <div class="flex flex-col items-center justify-center border-r border-emerald-100 pr-2">
                                <span class="text-slate-500 text-[10px] font-bold">الماضي القريب</span>
                                <strong class="text-slate-900 font-black mt-0.5">${qMqPart}</strong>
                            </div>
                        </div>
                        <div class="w-full pt-1 flex items-center justify-center gap-2 flex-wrap text-[11px] text-slate-500">
                            <span>المعلم: <strong class="text-slate-700">${qTeacher}</strong></span>
                            <span class="text-slate-300">•</span>
                            <span class="font-bold ${qScore !== null ? 'text-emerald-700' : 'text-rose-600'}">${qScore !== null ? 'معتمد' : 'لم يختبر'}</span>
                        </div>
                    </div>

                    <!-- 2. Tajweed Square (October Archive) -->
                    <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col items-center justify-center gap-2 text-center">
                        <div class="flex items-center justify-center gap-2 flex-wrap">
                            <span class="text-[10px] font-bold text-slate-600 bg-slate-200/80 px-2.5 py-0.5 rounded-full">المربع 2 · أحكام التجويد</span>
                            <span class="text-[10px] font-bold text-slate-500 bg-white border border-slate-200 px-2.5 py-0.5 rounded-full">دورة سابقة</span>
                        </div>
                        <h5 class="font-black text-[#14263d] text-xs sm:text-sm">أحكام التجويد — أكتوبر</h5>
                        <p class="text-[11px] text-slate-500 leading-relaxed">درجات الامتحانات الإلكترونية الحالية مُرحّلة لدورة شهر نوفمبر.</p>
                    </div>

                    <!-- 3. Tafsir Square (October Archive) -->
                    <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col items-center justify-center gap-2 text-center">
                        <div class="flex items-center justify-center gap-2 flex-wrap">
                            <span class="text-[10px] font-bold text-slate-600 bg-slate-200/80 px-2.5 py-0.5 rounded-full">المربع 3 · التفسير والتدبر</span>
                            <span class="text-[10px] font-bold text-slate-500 bg-white border border-slate-200 px-2.5 py-0.5 rounded-full">دورة سابقة</span>
                        </div>
                        <h5 class="font-black text-[#14263d] text-xs sm:text-sm">التفسير والتدبر — أكتوبر</h5>
                        <p class="text-[11px] text-slate-500 leading-relaxed">درجات الامتحانات الإلكترونية الحالية مُرحّلة لدورة شهر نوفمبر.</p>
                    </div>

                    <!-- 4. Hadith Square (October Archive) -->
                    <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col items-center justify-center gap-2 text-center">
                        <div class="flex items-center justify-center gap-2 flex-wrap">
                            <span class="text-[10px] font-bold text-slate-600 bg-slate-200/80 px-2.5 py-0.5 rounded-full">المربع 4 · الحديث الشريف</span>
                            <span class="text-[10px] font-bold text-slate-500 bg-white border border-slate-200 px-2.5 py-0.5 rounded-full">دورة سابقة</span>
                        </div>
                        <h5 class="font-black text-[#14263d] text-xs sm:text-sm">الحديث الشريف — أكتوبر</h5>
                        <p class="text-[11px] text-slate-500 leading-relaxed">درجات الامتحانات الإلكترونية الحالية مُرحّلة لدورة شهر نوفمبر.</p>
                    </div>
                </div>
            </div>
        `;
    }

    // Render Month 2 Section (November — Second Cycle: Quran + Tajweed + Tafsir + Hadith)
    if (activeGradebookFilter === 'all' || activeGradebookFilter === 'm2') {
        const m2Ans = m2QuranSub ? (m2QuranSub.answers_json || m2QuranSub.answers || {}) : {};
        const m2QScore = m2QuranSub ? Number(m2Ans.exact_total_score || m2Ans.total_score || m2QuranSub.score || 0) : null;
        const m2Hifz = m2Ans.hifz_part || 'محدد في الحلقة';
        const m2GradeLbl = m2Ans.grade_label || (m2QScore !== null ? (m2QScore >= 18 ? 'ممتاز' : (m2QScore >= 15 ? 'جيد جداً' : 'جيد')) : '');
        const m2Note = m2Ans.question_note || '';
        html += `
            <div class="mb-2 space-y-3.5 pt-2 text-center">
                <div class="pb-2.5 border-b border-slate-200/90 flex flex-col items-center justify-center gap-1.5 text-center">
                    <h4 class="font-black text-[#14263d] text-sm sm:text-base">دورة شهر نوفمبر — السجل الرباعي المعتمد</h4>
                    <span class="text-[11px] font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-0.5 rounded-full whitespace-nowrap">
                        4 مربعات تقييم
                    </span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <!-- Month 2 Box 1: Quran -->
                    <div class="${m2QScore !== null ? 'bg-gradient-to-b from-emerald-50/70 to-white border-emerald-200 border-t-[3px] border-t-emerald-600' : 'bg-slate-50 border-slate-200'} border rounded-2xl p-4 flex flex-col items-center justify-center gap-2 text-center shadow-2xs">
                        <div class="flex items-center justify-center gap-2 flex-wrap">
                            <span class="text-[11px] font-black ${m2QScore !== null ? 'text-emerald-900 bg-emerald-100/90 border border-emerald-200' : 'text-slate-600 bg-slate-200/80'} px-2.5 py-0.5 rounded-full">المربع 1 · القرآن الكريم</span>
                            <span class="text-[11px] font-black px-2.5 py-0.5 rounded-full ${m2QScore !== null ? 'bg-emerald-700 text-white' : 'text-rose-700 bg-rose-50 border border-rose-200'}">
                                ${m2QScore !== null ? `${m2QScore} / 20` : 'لم يختبر'}
                            </span>
                        </div>
                        <h5 class="font-black text-[#14263d] text-sm">اختبار حفاظ القرآن الكريم — نوفمبر</h5>
                        ${m2QScore !== null ? `
                            <div class="text-[11px] text-slate-700 space-y-1">
                                <div><strong>الحفظ:</strong> ${m2Hifz}${m2GradeLbl ? ` · <strong>التقدير:</strong> <span class="text-emerald-700 font-black">${m2GradeLbl}</span>` : ''}</div>
                                ${m2Note ? `<div class="text-[10px] text-slate-500">${m2Note}</div>` : ''}
                            </div>
                        ` : `
                            <p class="text-[11px] text-rose-600 font-bold leading-relaxed">لم يختبر في دورة شهر نوفمبر.</p>
                        `}
                    </div>

                    <!-- Month 2 Box 2: Tajweed -->
                    <div class="bg-gradient-to-b from-teal-50/60 to-white border border-teal-200 border-t-[3px] border-t-teal-600 rounded-2xl p-4 flex flex-col items-center justify-between gap-3 text-center shadow-2xs">
                        <div class="w-full space-y-2 flex flex-col items-center">
                            <div class="flex items-center justify-center gap-2 flex-wrap">
                                <span class="text-[11px] font-black text-teal-900 bg-teal-100/90 border border-teal-200 px-2.5 py-0.5 rounded-full">المربع 2 · أحكام التجويد</span>
                                <span class="text-[11px] font-black px-2.5 py-0.5 rounded-full ${tajweedScore !== null ? 'bg-teal-700 text-white' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}">
                                    ${tajweedScore !== null ? `${tajweedScore} / ${tajweedMax}` : 'متاح للحل'}
                                </span>
                            </div>
                            <h5 class="font-black text-[#14263d] text-sm leading-snug">مخارج الحروف والساكنة والتنوين</h5>
                            <p class="text-[11px] text-slate-600 leading-relaxed">
                                امتحان شامل على أحكام النون الساكنة والتنوين والمخارج العامة.
                            </p>
                        </div>
                        <div class="w-full pt-1 mt-auto">
                            ${tajweedSub ? `
                                <button type="button" onclick="viewQuizReview(1003)" class="w-full text-xs font-black text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 py-2.5 px-4 rounded-xl transition cursor-pointer">
                                    مراجعة الإجابات
                                </button>
                            ` : `
                                <button type="button" onclick="toggleGradebookModal(); startQuiz(1003);" class="w-full text-xs font-black text-white bg-[#0f766e] hover:bg-[#115e59] py-2.5 px-4 rounded-xl transition cursor-pointer">
                                    بدء الامتحان
                                </button>
                            `}
                        </div>
                    </div>

                    <!-- Month 2 Box 3: Tafsir -->
                    <div class="bg-gradient-to-b from-sky-50/60 to-white border border-sky-200 border-t-[3px] border-t-sky-600 rounded-2xl p-4 flex flex-col items-center justify-between gap-3 text-center shadow-2xs">
                        <div class="w-full space-y-2 flex flex-col items-center">
                            <div class="flex items-center justify-center gap-2 flex-wrap">
                                <span class="text-[11px] font-black text-sky-900 bg-sky-100/90 border border-sky-200 px-2.5 py-0.5 rounded-full">المربع 3 · التفسير والتدبر</span>
                                <span class="text-[11px] font-black px-2.5 py-0.5 rounded-full ${tafsirScore !== null ? 'bg-sky-700 text-white' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}">
                                    ${tafsirScore !== null ? `${tafsirScore} / ${tafsirMax}` : 'متاح للحل'}
                                </span>
                            </div>
                            <h5 class="font-black text-[#14263d] text-sm leading-snug">سورة القيامة وبودكاست «من يدلّني؟»</h5>
                            <p class="text-[11px] text-slate-600 leading-relaxed">
                                تقييم تدبر الآيات والمعاني والمفاهيم الإيمانية للمسابقة.
                            </p>
                        </div>
                        <div class="w-full pt-1 mt-auto">
                            ${tafsirSub ? `
                                <button type="button" onclick="viewQuizReview(${tafsirSub.quiz_id || 1001})" class="w-full text-xs font-black text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 py-2.5 px-4 rounded-xl transition cursor-pointer">
                                    مراجعة الإجابات
                                </button>
                            ` : `
                                <button type="button" onclick="toggleGradebookModal(); openQuizzesModal('tafsir');" class="w-full text-xs font-black text-white bg-[#0f766e] hover:bg-[#115e59] py-2.5 px-4 rounded-xl transition cursor-pointer">
                                    بدء الامتحان
                                </button>
                            `}
                        </div>
                    </div>

                    <!-- Month 2 Box 4: Hadith -->
                    <div class="bg-gradient-to-b from-amber-50/60 to-white border border-amber-200 border-t-[3px] border-t-amber-500 rounded-2xl p-4 flex flex-col items-center justify-between gap-3 text-center shadow-2xs">
                        <div class="w-full space-y-2 flex flex-col items-center">
                            <div class="flex items-center justify-center gap-2 flex-wrap">
                                <span class="text-[11px] font-black text-amber-900 bg-amber-100/90 border border-amber-200 px-2.5 py-0.5 rounded-full">المربع 4 · الحديث الشريف</span>
                                <span class="text-[11px] font-black px-2.5 py-0.5 rounded-full ${hadithScore !== null ? 'bg-amber-600 text-white' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}">
                                    ${hadithScore !== null ? `${hadithScore} / ${hadithMax}` : 'متاح للحل'}
                                </span>
                            </div>
                            <h5 class="font-black text-[#14263d] text-sm leading-snug">الأربعين النووية ومجلس الحديث</h5>
                            <p class="text-[11px] text-slate-600 leading-relaxed">
                                اختبار حفظ وفهم الأحاديث الشريفة المقررة وتطبيقاتها العملية.
                            </p>
                        </div>
                        <div class="w-full pt-1 mt-auto">
                            ${hadithSub ? `
                                <button type="button" onclick="viewQuizReview(${hadithSub.quiz_id || 1002})" class="w-full text-xs font-black text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 py-2.5 px-4 rounded-xl transition cursor-pointer">
                                    مراجعة الإجابات
                                </button>
                            ` : `
                                <button type="button" onclick="toggleGradebookModal(); openQuizzesModal('hadith');" class="w-full text-xs font-black text-white bg-[#0f766e] hover:bg-[#115e59] py-2.5 px-4 rounded-xl transition cursor-pointer">
                                    بدء الامتحان
                                </button>
                            `}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    detailsEl.innerHTML = html;

    const grandPercentage = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;
    if (totalScoreEl) totalScoreEl.textContent = `${totalEarned} / ${totalMax > 0 ? totalMax : 100}`;
    if (percentageEl) percentageEl.textContent = `${grandPercentage}%`;
    if (rankEl) {
        if (grandPercentage >= 90) {
            rankEl.textContent = 'ممتاز';
            rankEl.className = 'text-xs sm:text-sm font-black text-amber-700 leading-snug';
        } else if (grandPercentage >= 75) {
            rankEl.textContent = 'جيد جداً';
            rankEl.className = 'text-xs sm:text-sm font-black text-emerald-700 leading-snug';
        } else if (grandPercentage > 0) {
            rankEl.textContent = 'جاري التحصيل';
            rankEl.className = 'text-xs sm:text-sm font-black text-teal-700 leading-snug';
        } else {
            rankEl.textContent = 'قيد الانتظار';
            rankEl.className = 'text-xs sm:text-sm font-bold text-slate-500 leading-snug';
        }
    }
}


// ==========================================
// MONTHLY QURAN COMPETITION POPUP (DEC 2026 / JAN 1 2027)
// ==========================================
window.closeQuranCompDec2026Modal = function() {
    const m = document.getElementById('quranCompDec2026Modal');
    if (m) {
        m.classList.add('hidden');
        m.classList.remove('flex');
    }
    try { sessionStorage.setItem('monir_quran_comp_dec2026_seen', '1'); } catch (e) {}
};

window.showQuranCompDec2026Modal = function(force = false) {
    const m = document.getElementById('quranCompDec2026Modal');
    if (!m) return;
    if (!force) {
        try {
            if (sessionStorage.getItem('monir_quran_comp_dec2026_seen') === '1') return;
        } catch (e) {}
        // Auto-expire after Jan 1, 2027
        if (Date.now() > new Date('2027-01-02T00:00:00+02:00').getTime()) return;
    }

    const s = (window.currentStudentData && window.currentStudentData.student) || window.curStudent || {};
    const sName = window.currentStudentName || s.name || '';
    const sExplicitGender = window.currentStudentGender || s.gender || s.student_gender || s.parent_name || '';
    const sCode = window.currentStudentCode || s.student_code || s.code || s.id || (typeof currentStudentId !== 'undefined' ? currentStudentId : '');
    const sGender = (typeof guessStudentGender === 'function')
        ? guessStudentGender(sName, sExplicitGender, sCode)
        : (sExplicitGender === 'f' || sExplicitGender === 'أنثى' ? 'f' : 'm');
    const rawAge = (window.currentStudentAge !== undefined && window.currentStudentAge !== null)
        ? parseInt(window.currentStudentAge, 10)
        : (s.age ? parseInt(s.age, 10) : 8);
    const studentAge = isNaN(rawAge) ? 8 : rawAge;

    let label = 'الأولاد (6–9 سنوات)';
    let url = 'https://meet.google.com/che-nnub-mxf';
    let platform = 'Google Meet';

    if (sGender === 'f') {
        if (studentAge >= 10) {
            label = 'البنات (10 سنوات فأكبر)';
            url = 'https://meet.google.com/wwx-iqiq-afv';
            platform = 'Google Meet';
        } else {
            label = 'البنات (6–9 سنوات)';
            url = 'https://zoom.us/j/98264506630';
            platform = 'Zoom';
        }
    } else {
        if (studentAge >= 10) {
            label = 'الأولاد (10 سنوات فأكبر)';
            url = 'https://zoom.us/j/99924246069';
            platform = 'Zoom';
        } else {
            label = 'الأولاد (6–9 سنوات)';
            url = 'https://meet.google.com/che-nnub-mxf';
            platform = 'Google Meet';
        }
    }

    const badgeEl = document.getElementById('quranCompCohortBadge');
    const linkEl = document.getElementById('quranCompCohortLink');
    const hintEl = document.getElementById('quranCompPlatformHint');
    if (badgeEl) badgeEl.textContent = label;
    if (linkEl) linkEl.href = url;
    if (hintEl) hintEl.textContent = `الرابط المخصص لفئتك عبر ${platform} (صالح للموعدين الأول والبديل)`;

    m.classList.remove('hidden');
    m.classList.add('flex');
};

(function initQuranCompDec2026AutoPopup() {
    let tries = 0;
    const timer = setInterval(() => {
        tries++;
        const hasData = !!(window.currentStudentData && window.currentStudentData.student && window.currentStudentData.student.name) || !!window.currentStudentName;
        if (hasData || tries >= 20) {
            clearInterval(timer);
            setTimeout(() => window.showQuranCompDec2026Modal(false), 700);
        }
    }, 350);
})();
