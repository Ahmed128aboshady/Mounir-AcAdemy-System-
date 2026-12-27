// Mounir Smart LMS — Supabase PostgreSQL Cloud Client (v2.0 Production)
(function() {
    // Official Live Supabase Project Config for Mounir Academy
    window.MONIR_SUPABASE_CONFIG = window.MONIR_SUPABASE_CONFIG || {
        url: 'https://chwhrxquvaiskdsthips.supabase.co',
        anonKey: 'sb_publishable_EEpE3k9qqqWSpACYFD0wLw_77C-fYYP'
    };

    const CFG_KEY = 'monir_supabase_cfg';

    function getCfg() {
        if (window.MONIR_SUPABASE_CONFIG && window.MONIR_SUPABASE_CONFIG.url) {
            return window.MONIR_SUPABASE_CONFIG;
        }
        try {
            const stored = localStorage.getItem(CFG_KEY);
            if (stored) return JSON.parse(stored);
        } catch(e) {}
        return null;
    }

    let supabaseClient = null;


    // =========================================================================
    // Resilient Fallback for Supabase RPC Functions (when missing in DB cache)
    // =========================================================================
    async function handleRpcFallback(client, fnName, params) {
        params = params || {};
        console.warn(`[Supabase RPC Fallback] Handling ${fnName} via direct database API`, params);

        if (fnName === 'apply_staff_course_attendance' || fnName === 'supervisor_portal_record_attendance' || fnName === 'teacher_portal_record_attendance') {
            const studentId = params.p_student_id;
            const enrollmentId = params.p_enrollment_id;
            const dayStr = params.p_day || (new Date()).toLocaleDateString('en-CA');
            const status = params.p_status;
            const source = params.p_source || (fnName.includes('supervisor') ? 'supervisor' : 'teacher');
            const undoId = params.p_undo_id;
            const isComp = !!params.p_compensation;
            const subName = params.p_substitute_name;

            // 1. Undo Attendance Record
            if (undoId) {
                try {
                    await client.from('attendance').delete().eq('id', undoId);
                } catch (delErr) {
                    console.warn('[RPC Fallback] Delete attendance error:', delErr);
                }

                if (status !== 'postponed' && enrollmentId) {
                    const { data: enr } = await client.from('enrollments').select('*').eq('id', enrollmentId).single();
                    if (enr) {
                        const isCredit = ['present', 'absent'].includes(status);
                        const newRemaining = (enr.remaining_credits || 0) + (isCredit ? 1 : 0);
                        const newPresent = Math.max(0, (enr.present_count || 0) - (status === 'present' ? 1 : 0));
                        const newAbsent = Math.max(0, (enr.absent_count || 0) - (status === 'absent' ? 1 : 0));
                        const newExcuse = Math.max(0, (enr.excuse_count || 0) - (status === 'excused' ? 1 : 0));

                        await client.from('enrollments').update({
                            remaining_credits: newRemaining,
                            present_count: newPresent,
                            absent_count: newAbsent,
                            excuse_count: newExcuse
                        }).eq('id', enrollmentId);

                        return { data: { attendance_id: undoId, remaining_credits: newRemaining }, error: null };
                    }
                }
                return { data: { attendance_id: undoId, remaining_credits: 0 }, error: null };
            }

            // 2. New Attendance Record
            const { data: scope, error: scopeErr } = await client.from('enrollments')
                .select('*').eq('id', enrollmentId).single();
            if (scopeErr || !scope) {
                return { data: null, error: scopeErr || new Error('لم يتم العثور على اشتراك الطالب.') };
            }

            // Check duplicate attendance on this date for this course
            const dayStart = dayStr + 'T00:00:00.000Z';
            const dayEnd = dayStr + 'T23:59:59.999Z';
            const { data: dayRecords } = await client.from('attendance')
                .select('id, course_name, status, joined_at')
                .eq('student_id', studentId)
                .gte('joined_at', dayStart)
                .lte('joined_at', dayEnd);

            const courseSuffix = /\s+\[(رصد آلي|معلم|بديل|إشراف|تأجيل)[^\]]*\].*$/;
            const cleanCourse = (scope.course_name || '').replace(courseSuffix, '').trim();
            const duplicate = (dayRecords || []).find(r => {
                const c = (r.course_name || '').replace(courseSuffix, '').trim();
                return c === cleanCourse;
            });
            if (duplicate) {
                return { data: null, error: new Error('تم رصد الحضور مسبقاً لهذا المسار والتاريخ.') };
            }

            // Check credit sufficiency
            if (['present', 'absent'].includes(status) && (scope.remaining_credits || 0) <= 0) {
                return { data: null, error: new Error('رصيد الطالب في هذا المسار انتهى (0 حصص).') };
            }

            let newRemaining = scope.remaining_credits || 0;
            let newPresent = scope.present_count || 0;
            let newAbsent = scope.absent_count || 0;
            let newExcuse = scope.excuse_count || 0;

            if (status !== 'postponed') {
                if (['present', 'absent'].includes(status)) newRemaining = Math.max(0, newRemaining - 1);
                if (status === 'present') newPresent += 1;
                if (status === 'absent' || (status === 'excused' && source === 'teacher')) newAbsent += 1;
                if (status === 'excused') newExcuse += 1;

                await client.from('enrollments').update({
                    remaining_credits: newRemaining,
                    present_count: newPresent,
                    absent_count: newAbsent,
                    excuse_count: newExcuse
                }).eq('id', enrollmentId);
            }

            let label = ' [معلم]';
            if (status === 'postponed') {
                label = ' [معلم] [تأجيل معلم]';
            } else if (source === 'supervisor' && isComp) {
                label = ' [إشراف - تعويض]';
            } else if (subName) {
                label = ` [بديل: ${subName}]`;
            } else if (source === 'supervisor') {
                label = ' [إشراف]';
            }

            let dur = parseInt(scope.session_duration, 10) || 20;
            if (status === 'postponed') dur = 0;

            const now = new Date();
            let joinedAt = now.toISOString();
            if (!joinedAt.startsWith(dayStr)) {
                joinedAt = dayStr + 'T12:00:00.000Z';
            }

            const { data: inserted, error: insertErr } = await client.from('attendance').insert([{
                student_id: studentId,
                course_name: cleanCourse + label,
                status: status === 'postponed' ? 'excused' : status,
                joined_at: joinedAt,
                duration_minutes: dur
            }]).select().single();

            return {
                data: {
                    attendance_id: inserted?.id || Date.now(),
                    remaining_credits: newRemaining
                },
                error: insertErr || null
            };
        }

        if (fnName === 'record_student_classroom_entry' || fnName === 'student_portal_classroom_entry') {
            const courseName = params.p_course_name;
            const courseSuffix = /\s+\[(رصد آلي|معلم|بديل|إشراف|تأجيل)[^\]]*\].*$/;
            const cleanTarget = (courseName || '').replace(courseSuffix, '').trim();

            let studentId = params.p_student_id;
            if (!studentId && window.currentStudentData?.student?.id) {
                studentId = window.currentStudentData.student.id;
            }

            // Find enrollment
            let enrollment = null;
            if (studentId) {
                const { data: enrList } = await client.from('enrollments').select('*').eq('student_id', studentId);
                enrollment = (enrList || []).find(e => (e.course_name || '').replace(courseSuffix, '').trim() === cleanTarget);
            }

            if (!enrollment) {
                return { data: null, error: new Error('لم يتم العثور على اشتراك الطالب في هذا المسار.') };
            }

            const todayStr = (new Date()).toLocaleDateString('en-CA');
            const dayStart = todayStr + 'T00:00:00.000Z';
            const dayEnd = todayStr + 'T23:59:59.999Z';

            // Check if already attended today (re-entry)
            const { data: existingAtt } = await client.from('attendance')
                .select('id, course_name, status, joined_at')
                .eq('student_id', studentId)
                .gte('joined_at', dayStart)
                .lte('joined_at', dayEnd);

            const attendedToday = (existingAtt || []).find(r => {
                const c = (r.course_name || '').replace(courseSuffix, '').trim();
                return c === cleanTarget && ['present', 'attended', 'late'].includes(r.status);
            });

            if (attendedToday) {
                // Free re-entry on the same day without deduction
                return {
                    data: {
                        remaining_credits: enrollment.remaining_credits || 0,
                        present_count: enrollment.present_count || 0
                    },
                    error: null
                };
            }

            // Check credits
            if ((enrollment.remaining_credits || 0) <= 0) {
                return { data: null, error: new Error('رصيد الحصص في هذا المسار غير كافٍ.') };
            }

            const newCredits = Math.max(0, (enrollment.remaining_credits || 0) - 1);
            const newPresent = (enrollment.present_count || 0) + 1;

            await client.from('enrollments').update({
                remaining_credits: newCredits,
                present_count: newPresent
            }).eq('id', enrollment.id);

            const dur = parseInt(enrollment.session_duration, 10) || 20;
            const label = ' [رصد آلي - دخول الطالب]';

            await client.from('attendance').insert([{
                student_id: studentId,
                course_name: cleanTarget + label,
                status: 'present',
                duration_minutes: dur,
                joined_at: new Date().toISOString()
            }]);

            return {
                data: {
                    remaining_credits: newCredits,
                    present_count: newPresent
                },
                error: null
            };
        }

        if (fnName === 'postpone_teacher_course_group' || fnName === 'teacher_portal_postpone_group') {
            const ids = params.p_enrollment_ids || [];
            const day = params.p_day || (new Date()).toLocaleDateString('en-CA');
            for (const eid of ids) {
                const { data: enr } = await client.from('enrollments').select('student_id').eq('id', eid).single();
                if (enr?.student_id) {
                    await handleRpcFallback(client, 'apply_staff_course_attendance', {
                        p_student_id: enr.student_id,
                        p_enrollment_id: eid,
                        p_day: day,
                        p_status: 'postponed',
                        p_source: 'teacher'
                    });
                }
            }
            return { data: null, error: null };
        }

        return { data: null, error: new Error(`RPC function ${fnName} is not available in schema cache.`) };
    }

    function attachRpcFallback(client) {
        if (!client || client._hasRpcFallback) return;
        client._hasRpcFallback = true;
        const origRpc = client.rpc.bind(client);

        client.rpc = async function(fnName, params, options) {
            try {
                const res = await origRpc(fnName, params, options);
                if (!res.error) return res;

                const isMissingFunc = res.error.code === 'PGRST202' ||
                    (res.error.message && (
                        res.error.message.includes('schema cache') ||
                        res.error.message.includes('Could not find the function')
                    ));

                if (isMissingFunc) {
                    return await handleRpcFallback(client, fnName, params);
                }
                return res;
            } catch (err) {
                console.warn(`[Supabase RPC] Threw exception, attempting fallback:`, err);
                return await handleRpcFallback(client, fnName, params);
            }
        };
    }

    function initClient() {
        const cfg = getCfg();
        if (cfg && cfg.url && cfg.anonKey && window.supabase) {
            try {
                supabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey);
                attachRpcFallback(supabaseClient);
                console.log('[Supabase Cloud] Connected successfully to:', cfg.url);
                // Trigger background silent sync of database
                setTimeout(() => {
                    if (!cfg.teacherAuth && !cfg.scopedAttendanceAuth && window.MonirDB && window.MonirDB.syncFromCloud) {
                        window.MonirDB.syncFromCloud();
                    }
                }, 500);
            } catch(e) {
                console.error('[Supabase Cloud] Init error:', e);
            }
        }
    }

    window.MonirDB = {
        handleRpcFallback: handleRpcFallback,
        attachRpcFallback: attachRpcFallback,
        requiresTeacherAuth: function() {
            return getCfg()?.teacherAuth === true;
        },
        requiresAttendanceAuth: function() {
            return getCfg()?.scopedAttendanceAuth === true;
        },
        loginAttendanceAccount: async function(email, password, role) {
            const client = this.getClient();
            if (!client) throw new Error('خدمة تسجيل الدخول غير متاحة.');
            const { data: account, error: authError } = await client.auth.signInWithPassword({ email, password });
            if (authError || !account?.user) throw new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
            const { data: profile, error } = await client.rpc('attendance_portal_identity', { p_role: role });
            if (error || !profile) {
                await client.auth.signOut();
                throw new Error('حساب الدخول غير مربوط بالبوابة المطلوبة.');
            }
            return { ...profile, username: account.user.email, full_name: profile.full_name || 'مشرف الأكاديمية' };
        },

        getVerifiedTeacher: async function() {
            const client = this.getClient();
            if (!client) throw new Error('خدمة تسجيل الدخول غير متاحة.');
            const { data: account, error: authError } = await client.auth.getUser();
            if (authError || !account.user) throw new Error('سجّل دخولك بحساب المعلم.');
            const { data: teacherId, error: identityError } = await client.rpc('teacher_portal_identity');
            if (identityError || !teacherId) throw new Error('حساب الدخول غير مرتبط بمعلم.');
            const { data, error } = await client.from('teachers').select('id, name, email').eq('id', teacherId).single();
            if (error || !data) throw new Error('تعذّر تحميل حساب المعلم.');
            return { role: 'teacher', teacher_id: data.id, full_name: data.name, username: data.email || account.user.email };
        },

        loginVerifiedTeacher: async function(email, password) {
            const client = this.getClient();
            if (!client) return { error: 'خدمة تسجيل الدخول غير متاحة.' };
            const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
            if (error) return { error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' };
            try {
                return { success: true, user: await this.getVerifiedTeacher() };
            } catch (identityError) {
                await client.auth.signOut();
                return { error: identityError.message };
            }
        },

        isConfigured: function() {
            return !!(getCfg() && (supabaseClient || window.supabase));
        },

        saveConfig: function(url, anonKey) {
            const cleanUrl = (url || '').trim().replace(/\/+$/, '');
            const cleanKey = (anonKey || '').trim();
            localStorage.setItem(CFG_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
            window.MONIR_SUPABASE_CONFIG = { url: cleanUrl, anonKey: cleanKey };
            initClient();
            return !!supabaseClient;
        },

        getClient: function() {
            if (!supabaseClient) initClient();
            if (supabaseClient && !supabaseClient._hasRpcFallback) attachRpcFallback(supabaseClient);
            return supabaseClient;
        },

        // Helper to update local storage mock DB cache
        updateLocalCache: function(modifierFn) {
            try {
                const DB_KEY = 'monir_smart_lms_db_v3';
                let raw = localStorage.getItem(DB_KEY) || localStorage.getItem('monir_smart_lms_db_v2');
                let db = raw ? JSON.parse(raw) : {};
                modifierFn(db);
                localStorage.setItem(DB_KEY, JSON.stringify(db));
            } catch(e) {
                console.warn('[Supabase] Local cache sync warning:', e);
            }
        },

        // Silent background sync from Supabase into client memory
        fetchAll: async function(tableName, selectFields = '*', filterFn = null) {
            const client = this.getClient();
            if (!client) return [];
            let all = [];
            let page = 0;
            const pageSize = 1000;
            while (true) {
                const from = page * pageSize;
                const to = from + pageSize - 1;
                let q = client.from(tableName).select(selectFields).range(from, to);
                if (typeof filterFn === 'function') q = filterFn(q);
                const { data, error } = await q;
                if (error || !data || data.length === 0) break;
                all.push(...data);
                if (data.length < pageSize) break;
                page++;
            }
            return all;
        },

        syncFromCloud: async function() {
            const client = this.getClient();
            if (!client) return;
            try {
                const [stRes, enrRes, uRes, tcRes] = await Promise.all([
                    client.from('students').select('*'),
                    client.from('enrollments').select('*'),
                    client.from('users').select('*'),
                    client.from('teachers').select('*')
                ]);

                this.updateLocalCache(db => {
                    db.students = stRes.data || [];
                    db.enrollments = enrRes.data || [];
                    if (uRes.data) db.users = uRes.data;
                    if (tcRes.data) db.teachers = tcRes.data;
                });
            } catch(e) {
                console.log('[Supabase Sync]:', e);
            }
        },

        // --- AUTH: Cloud Login ---
        login: async function(username, password, expectedRole) {
            const client = this.getClient();
            if (!client) return { error: 'Supabase client not initialized' };

            const normalizeDigits = (val) => String(val || '')
                .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
                .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

            const rawU = normalizeDigits(username).trim().toLowerCase();
            const u = rawU.replace(/^([a-z]+)\s+(\d+)$/, '$1$2');
            const p = normalizeDigits(password).trim();
            const cleanDigits = u.replace(/\D/g, '');

            // Build teacher code variants (e.g. t5 / t05 -> t005, t79 -> t079)
            const teacherCodeMatch = u.match(/^t0*(\d+)$/);
            const paddedTeacherCode = teacherCodeMatch ? ('t' + teacherCodeMatch[1].padStart(3, '0')) : '';

            // Query users table for matching username, email, or phone
            let orCond = (u === 'admin' || u === 'mounir')
                ? 'username.ilike.mounir,username.ilike.admin,email.ilike.mounir@monir-academy.edu.eg,email.ilike.admin@monir-academy.edu.eg'
                : (u === 'mounirview' || u === 'supervisorview' || u === 'view')
                ? 'username.ilike.mounirview,username.ilike.supervisorview,email.ilike.view@monir-academy.edu.eg'
                : `username.ilike.${u},email.ilike.${u}`;
            if (paddedTeacherCode && paddedTeacherCode !== u) {
                orCond += `,username.ilike.${paddedTeacherCode}`;
            }
            if (cleanDigits.length >= 8) {
                orCond += `,phone.ilike.%${cleanDigits.slice(-9)}%`;
            }

            let query = client
                .from('users')
                .select('*')
                .or(orCond);

            // For admin and teacher, strictly enforce exact password check (no universal bypass allowed)
            if (expectedRole === 'teacher') {
                if (!p) return { error: 'يرجى إدخال كلمة المرور' };
                query = query.eq('role', 'teacher');
            } else if (expectedRole === 'admin' || u === 'admin' || u === 'mounir' || u === 'mounirview' || u === 'supervisorview' || u === 'view') {
                if (!p) return { error: 'يرجى إدخال كلمة المرور' };
                query = query.eq('password_hash', p);
            } else if (p !== '123456' && p !== '') {
                // If student did not enter universal default, match exact password
                query = query.eq('password_hash', p);
            }

            const { data, error } = await query.limit(5);

            if (error) {
                console.error('[Supabase Login Error]:', error);
                return { error: 'حدث خطأ أثناء الاتصال بقاعدة البيانات السحابية' };
            }

            let matchedUsers = Array.isArray(data) ? data : [];
            let user = null;

            // Fallback for teachers: match via teachers table (email or phone) when users table has '---' or different email domain
            if (matchedUsers.length === 0 && expectedRole === 'teacher') {
                let tOrCond = `email.ilike.${u}`;
                if (cleanDigits.length >= 8) {
                    tOrCond += `,phone.ilike.%${cleanDigits.slice(-9)}%`;
                }
                const { data: tFound } = await client.from('teachers').select('id').or(tOrCond).limit(5);
                if (tFound && tFound.length > 0) {
                    const tIds = tFound.map(t => t.id);
                    const { data: uByTid } = await client
                        .from('users')
                        .select('*')
                        .eq('role', 'teacher')
                        .or(`related_id.in.(${tIds.join(',')}),teacher_id.in.(${tIds.join(',')})`)
                        .limit(5);
                    if (uByTid && uByTid.length > 0) {
                        matchedUsers = uByTid;
                    }
                }
            }

            if (expectedRole === 'teacher') {
                if (matchedUsers.length > 0) {
                    user = matchedUsers.find(cand => normalizeDigits(cand.password_hash).trim() === p) || null;
                    if (!user) {
                        return { error: 'كلمة المرور غير صحيحة لحساب المعلم، يرجى التأكد من كلمة المرور أو التواصل مع الإشراف.' };
                    }
                }
            } else {
                user = matchedUsers.length > 0 ? matchedUsers[0] : null;
            }

            // Fallback: If not found in users table, search directly in students table by code or phone!
            if (!user && (expectedRole === 'student' || !expectedRole)) {
                let stOrCond = `student_code.ilike.${u}`;
                if (cleanDigits.length >= 8) {
                    stOrCond += `,phone.ilike.%${cleanDigits.slice(-9)}%,parent_phone.ilike.%${cleanDigits.slice(-9)}%`;
                }
                const { data: stFound } = await client.from('students').select('*').or(stOrCond).limit(1);
                if (stFound && stFound.length > 0) {
                    const st = stFound[0];
                    user = {
                        id: 9000 + st.id,
                        username: st.student_code || ('ST' + st.id),
                        password_hash: p || '123456',
                        role: 'student',
                        student_id: st.id,
                        related_id: st.id,
                        full_name: st.name,
                        email: (st.student_code ? st.student_code.toLowerCase() : 'student') + '@monir-academy.edu.eg',
                        phone: st.phone || st.parent_phone,
                        status: st.status || 'active'
                    };
                }
            }

            if (!user && expectedRole === 'teacher') {
                return { error: 'حساب المعلم غير مسجل، يرجى التأكد من كود المعلم (مثال: T001) أو البريد الإلكتروني.' };
            }
            if (!user) {
                return { notFound: true, fallback: true, error: 'اسم المستخدم أو كلمة المرور غير صحيحة' };
            }

            if (expectedRole && user.role !== expectedRole) {
                const roleNamesAr = { teacher: 'معلم', student: 'طالب', admin: 'إشراف' };
                const actualAr = roleNamesAr[user.role] || user.role;
                const expAr = roleNamesAr[expectedRole] || expectedRole;
                return { error: `هذا الحساب مسجل كـ (${actualAr}) — يرجى اختيار تبويب "${actualAr}" بالأعلى للدخول بدلاً من (${expAr}).` };
            }

            let studentData = null;
            if (user.role === 'student') {
                const sid = user.student_id || user.related_id;
                if (sid) {
                    const { data: st } = await client.from('students').select('*').eq('id', sid).limit(1);
                    if (st && st.length > 0) {
                        studentData = st[0];
                        // Cache student into local db
                        this.updateLocalCache(db => {
                            if (!db.students) db.students = [];
                            const idx = db.students.findIndex(x => x.id === studentData.id);
                            if (idx >= 0) db.students[idx] = studentData;
                            else db.students.push(studentData);

                            if (!db.users) db.users = [];
                            const uIdx = db.users.findIndex(x => x.id === user.id);
                            if (uIdx >= 0) db.users[uIdx] = user;
                            else db.users.push(user);
                        });
                    }
                }
            }

            if (user && user.username && user.username.toLowerCase().includes('view')) {
                user.is_read_only = true;
            }
            const token = 'sb_token_' + user.role + '_' + user.id + '_' + Date.now();
            const { password_hash: _password, ...profile } = user;
            if (profile.role === 'teacher' && !profile.teacher_id && profile.related_id) {
                profile.teacher_id = profile.related_id;
            }
            return { success: true, token: token, user: profile, student: studentData };
        },

        // --- STUDENT: Get single student profile from cloud ---
        getStudentProfile: async function(studentId) {
            const client = this.getClient();
            try {
                const idStr = String(studentId || '').trim();
                if (!idStr) return null;

                const scopedAttendance = this.requiresAttendanceAuth();
                const isPureNumber = /^\d+$/.test(idStr);
                const numId = isPureNumber ? parseInt(idStr, 10) : null;
                
                let localSt = null;
                let localEnrs = [];
                
                // 1. Resolve local record if available
                if (!scopedAttendance && window.DEFAULT_DB && window.DEFAULT_DB.students) {
                    localSt = window.DEFAULT_DB.students.find(s => 
                        (s.student_code && s.student_code.toLowerCase() === idStr.toLowerCase()) ||
                        (numId !== null && s.id === numId)
                    );
                }

                // If not found in local DB yet, check active session
                if (!scopedAttendance && !localSt) {
                    try {
                        const uStr = localStorage.getItem('monir_current_user');
                        if (uStr) {
                            const u = JSON.parse(uStr);
                            const uCode = u.student_code || u.username;
                            if (uCode && uCode.toLowerCase() === idStr.toLowerCase() && window.DEFAULT_DB && window.DEFAULT_DB.students) {
                                localSt = window.DEFAULT_DB.students.find(s => s.student_code && s.student_code.toLowerCase() === uCode.toLowerCase());
                            }
                        }
                    } catch(e) {}
                }
                
                let stData = null;
                let enrData = null;

                if (client && scopedAttendance) {
                    const { data, error } = await client.rpc('student_portal_attendance_profile');
                    if (error || !data?.student) return null;
                    stData = data.student;
                    enrData = data.enrollments;
                } else if (client) {
                    // Try student_code (case-insensitive)
                    try {
                        const { data: byCode, error: cErr } = await client
                            .from('students')
                            .select('*')
                            .ilike('student_code', idStr)
                            .limit(1);
                        if (!cErr && byCode && byCode.length > 0) {
                            stData = byCode[0];
                        }
                    } catch(e) {}

                    // If not found and it's a numeric ID, try searching by numeric id
                    if (!stData && numId !== null) {
                        try {
                            const { data: byId, error: idErr } = await client
                                .from('students')
                                .select('*')
                                .eq('id', numId)
                                .limit(1);
                            if (!idErr && byId && byId.length > 0) {
                                stData = byId[0];
                            }
                        } catch(e) {}
                    }

                    // If still not found, check users table for matching username to retrieve student_id
                    if (!stData) {
                        try {
                            const { data: uData } = await client
                                .from('users')
                                .select('student_id, related_id')
                                .ilike('username', idStr)
                                .limit(1);
                            if (uData && uData.length > 0) {
                                const relId = uData[0].student_id || uData[0].related_id;
                                if (relId) {
                                    const { data: stRel } = await client
                                        .from('students')
                                        .select('*')
                                        .eq('id', relId)
                                        .limit(1);
                                    if (stRel && stRel.length > 0) {
                                        stData = stRel[0];
                                    }
                                }
                            }
                        } catch(e) {}
                    }

                    // Load enrollments ONLY if student was found
                    if (stData && stData.id) {
                        const { data: enr } = await client
                            .from('enrollments')
                            .select('*, teachers(id, name, bio)')
                            .eq('student_id', stData.id);
                        if (enr) enrData = enr;
                    }
                }

                if (!stData && localSt) {
                    stData = { ...localSt };
                }

                // If student was NOT found anywhere, NEVER return a random student!
                if (!stData) return null;

                // Sync local enrollments for fallback
                const resolvedLocalId = localSt ? localSt.id : null;
                if (window.DEFAULT_DB && window.DEFAULT_DB.enrollments && resolvedLocalId) {
                    localEnrs = window.DEFAULT_DB.enrollments.filter(e => e.student_id === resolvedLocalId);
                }

                // group_id is stored in qr_code field of students table
                const groupIdFromDB = stData.qr_code || localSt?.group_id || 'G000';

                if (localSt) {
                    stData.group_id = groupIdFromDB;
                    stData.age = stData.age || localSt.age || 12;
                    stData.phone = stData.phone || localSt.phone;
                    stData.parent_phone = stData.parent_phone || localSt.parent_phone || stData.phone;
                    stData.parent_name = localSt.parent_name || stData.parent_name;
                    stData.account_status = stData.status === 'active' ? 'نشط' : (stData.status === 'inactive' ? 'موقوف' : (stData.account_status || 'نشط'));
                } else {
                    stData.group_id = groupIdFromDB;
                    stData.account_status = stData.status === 'active' ? 'نشط' : (stData.status === 'inactive' ? 'موقوف' : (stData.account_status || 'نشط'));
                }

                let enrichedEnr = [];
                if (enrData && enrData.length > 0) {
                    enrichedEnr = enrData.map(e => {
                        const locE = localEnrs.find(le => le.course_name === e.course_name) || localEnrs[0] || {};
                        // Teacher name: from DB JOIN only — no hardcoded fallback
                        const teacherName = (e.teachers && e.teachers.name) ? e.teachers.name : (locE.teacher_name || '');
                        const rawTeacherBio = (e.teachers && e.teachers.bio) ? String(e.teachers.bio).trim() : '';
                        const teacherBio = /^https?:\/\//i.test(rawTeacherBio) ? rawTeacherBio.replace(/^http:\/\//i, 'https://') : '';
                        if (teacherBio) {
                            if (!window.TEACHER_MEET_LINKS) window.TEACHER_MEET_LINKS = {};
                            if (e.teacher_id) window.TEACHER_MEET_LINKS[String(e.teacher_id)] = teacherBio;
                            if (teacherName) {
                                window.TEACHER_MEET_LINKS[teacherName] = teacherBio;
                                if (typeof window.normalizeTeacherName === 'function') {
                                    const normT = window.normalizeTeacherName(teacherName);
                                    if (normT) {
                                        for (const k of Object.keys(window.TEACHER_MEET_LINKS)) {
                                            if (window.normalizeTeacherName(k) === normT) {
                                                window.TEACHER_MEET_LINKS[k] = teacherBio;
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        const rc = (e.remaining_credits !== undefined) ? e.remaining_credits : (locE.remaining_credits !== undefined ? locE.remaining_credits : 0);
                        const enrGid = e.group_id || groupIdFromDB;
                        const isCompEnr = String(enrGid || '').startsWith('CMP-') || String(e.course_name || '').includes('مسابقة');
                        return {
                            ...locE,
                            ...e,
                            group_id: enrGid,
                            teacher_name: teacherName,
                            teacher_id: e.teacher_id,
                            // Days/time from DB columns (set by upload script), fallback to empty
                            subscription_days: e.subscription_days || locE.subscription_days || '',
                            lecture_time: e.lecture_time || locE.lecture_time || '',
                            session_duration: e.session_duration || locE.session_duration || '',
                            google_meet_url: (!isCompEnr && teacherBio)
                                ? teacherBio
                                : ((typeof window !== 'undefined' && window.getGroupMeetUrl) ? window.getGroupMeetUrl(enrGid, e.teacher_id || teacherName) : (teacherBio || e.google_meet_url || locE.google_meet_url || 'https://meet.google.com')),
                            account_status: stData.account_status,
                            remaining_credits: rc,
                            total_lectures_unlocked: (rc > 0) ? Math.max(e.total_lectures_unlocked || 0, rc) : 0,
                            excuse_count: e.excuse_count || 0,
                            present_count: e.present_count || 0,
                            absent_count: e.absent_count || 0,
                            status: (rc > 0 && stData.status === 'active') ? 'active' : (e.status || 'active'),
                        };
                    });
                    const enrWithSurah = enrData.find(e => e.current_surah) || enrData[0];
                    if (enrWithSurah) {
                        stData.current_surah = enrWithSurah.current_surah;
                        stData.current_aya = enrWithSurah.current_aya;
                    }
                } else if (localEnrs.length > 0) {
                    enrichedEnr = localEnrs.map(le => ({
                        ...le,
                        google_meet_url: (typeof window !== 'undefined' && window.getGroupMeetUrl) ? window.getGroupMeetUrl(le.group_id || groupIdFromDB, le.teacher_id || le.teacher_name) : (le.google_meet_url || 'https://meet.google.com')
                    }));
                }

                return {
                    student: stData,
                    enrolled_courses: enrichedEnr,
                    enrolled_courses_count: enrichedEnr.length,
                    unread_notifications: 0
                };
            } catch(e) {
                console.warn('[Supabase] Error fetching student profile:', e);
                return null;
            }
        },

        // --- LECTURES: Get course lectures from cloud ---
        getCourseLectures: async function(courseName) {
            const client = this.getClient();
            if (!client) return null;
            try {
                const { data, error } = await client
                    .from('lectures')
                    .select('*')
                    .eq('course_name', courseName)
                    .order('lecture_number', { ascending: true });
                if (error) throw error;
                return data;
            } catch(e) {
                console.warn('[Supabase] Error fetching course lectures:', e);
                return null;
            }
        },

        // --- LECTURES: Save or update lecture in cloud ---
        saveLecture: async function(lecData) {
            const client = this.getClient();
            if (!client) return { error: 'Supabase not initialized' };
            try {
                let savedRecord = null;
                if (lecData.id) {
                    const { data, error } = await client
                        .from('lectures')
                        .update(lecData)
                        .eq('id', lecData.id)
                        .select()
                        .single();
                    if (error) throw error;
                    savedRecord = data || lecData;
                } else {
                    const { data: maxLec } = await client
                        .from('lectures')
                        .select('id')
                        .order('id', { ascending: false })
                        .limit(1);
                    const nextId = (maxLec && maxLec[0] ? maxLec[0].id : 0) + 1;
                    const recordWithId = { ...lecData, id: nextId };
                    const { data, error } = await client
                        .from('lectures')
                        .insert([recordWithId])
                        .select()
                        .single();
                    if (error) throw error;
                    savedRecord = data || recordWithId;
                }

                // Update local storage cache
                this.updateLocalCache(db => {
                    if (!db.lectures) db.lectures = [];
                    const idx = db.lectures.findIndex(l => l.id === savedRecord.id);
                    if (idx >= 0) db.lectures[idx] = savedRecord;
                    else db.lectures.push(savedRecord);
                });

                return { success: true, lecture: savedRecord };
            } catch(e) {
                console.error('[Supabase Save Lecture Error]:', e);
                return { error: e.message || 'تعذر حفظ المحاضرة سحابياً' };
            }
        },

        // --- LECTURES: Save batch of lectures for a course ---
        saveCourseLecturesBatch: async function(courseName, lecturesList) {
            const client = this.getClient();
            if (!client) return { error: 'Supabase not initialized' };
            try {
                const results = [];
                for (const lec of lecturesList) {
                    const res = await this.saveLecture(lec);
                    if (res.error) throw new Error(res.error);
                    results.push(res.lecture);
                }
                return { success: true, lectures: results };
            } catch(e) {
                console.error('[Supabase Batch Save Error]:', e);
                return { error: e.message || 'حدث خطأ أثناء حفظ المحاضرات' };
            }
        },

        // --- AUTH: Cloud Register Student ---
        registerStudent: async function(payload) {
            const client = this.getClient();
            if (!client) return { error: 'Supabase client not initialized' };

            const u = (payload.username || '').trim().toLowerCase();

            // Check if username already exists in Supabase users table
            const { data: existing } = await client
                .from('users')
                .select('id')
                .eq('username', u)
                .limit(1);

            if (existing && existing.length > 0) {
                return { error: 'اسم المستخدم مسجل مسبقاً، يرجى اختيار اسم مستخدم آخر' };
            }

            // Generate unique student code
            const code = 'MNR-2026-' + Math.random().toString(36).substring(2, 6).toUpperCase();
            const qr = 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=' + code;

            // Fetch max IDs to prevent PostgreSQL identity conflicts
            const [{ data: maxSt }, { data: maxUsr }, { data: maxEnr }] = await Promise.all([
                client.from('students').select('id').order('id', { ascending: false }).limit(1),
                client.from('users').select('id').order('id', { ascending: false }).limit(1),
                client.from('enrollments').select('id').order('id', { ascending: false }).limit(1)
            ]);

            const nextStudentId = ((maxSt && maxSt[0]) ? maxSt[0].id : 0) + 1;
            const nextUserId = ((maxUsr && maxUsr[0]) ? maxUsr[0].id : 0) + 1;
            const nextEnrollmentId = ((maxEnr && maxEnr[0]) ? maxEnr[0].id : 0) + 1;

            const studentRecord = {
                id: nextStudentId,
                name: payload.name.trim(),
                student_code: code,
                age: parseInt(payload.age) || 12,
                phone: payload.phone || payload.parent_phone,
                parent_name: payload.parent_name,
                parent_phone: payload.parent_phone,
                qr_code: qr,
                status: 'active'
            };

            // 1. Insert into students table
            const { data: stData, error: stErr } = await client
                .from('students')
                .insert([studentRecord])
                .select()
                .single();

            if (stErr) {
                console.error('[Supabase Insert Student Error]:', stErr);
                return { error: 'تعذر إنشاء سجل الطالب في قاعدة البيانات السحابية: ' + (stErr.message || '') };
            }

            const activeStudent = stData || studentRecord;

            // 2. Insert into users table
            const userRecord = {
                id: nextUserId,
                username: u,
                password_hash: payload.password.trim(),
                role: 'student',
                related_id: activeStudent.id,
                student_id: activeStudent.id,
                full_name: payload.name.trim(),
                email: u + '@student.monir.edu.eg',
                phone: payload.phone || payload.parent_phone,
                status: 'active'
            };

            const { data: uData, error: uErr } = await client
                .from('users')
                .insert([userRecord])
                .select()
                .single();

            if (uErr) {
                console.error('[Supabase Insert User Error]:', uErr);
            }

            const activeUser = uData || userRecord;

            // 3. Insert into enrollments table
            const enrollmentRecord = {
                id: nextEnrollmentId,
                student_id: activeStudent.id,
                course_name: payload.course_name || 'مسار القرآن الكريم والتدبر',
                teacher_id: 1,
                unlocked_blocks: 1,
                total_lectures_unlocked: 4,
                remaining_credits: 4,
                status: 'active'
            };

            await client.from('enrollments').insert([enrollmentRecord]);

            // 4. Update local cache immediately
            this.updateLocalCache(db => {
                if (!db.students) db.students = [];
                db.students.push(activeStudent);

                if (!db.users) db.users = [];
                db.users.push(activeUser);

                if (!db.enrollments) db.enrollments = [];
                db.enrollments.push(enrollmentRecord);
            });

            const token = 'sb_token_student_' + activeUser.id + '_' + Date.now();
            return {
                success: true,
                student_code: code,
                student: activeStudent,
                user: activeUser,
                token: token
            };
        },

        // --- GENERAL LECTURES & QUIZZES CLOUD METHODS ---
        getQuizzes: async function() {
            const client = this.getClient();
            if (!client) return { data: [], error: 'Supabase client not initialized' };
            try {
                const { data, error } = await client.from('quizzes').select('*').order('id', { ascending: true });
                return { data: data || [], error };
            } catch(e) {
                return { data: [], error: e.message };
            }
        },

        getQuizQuestions: async function(quizId) {
            const client = this.getClient();
            if (!client) return { data: [], error: 'Supabase client not initialized' };
            try {
                const { data, error } = await client.from('quiz_questions').select('*').eq('quiz_id', quizId).order('id', { ascending: true });
                return { data: data || [], error };
            } catch(e) {
                return { data: [], error: e.message };
            }
        },

                submitQuizResult: async function(submission) {
            const client = this.getClient();
            if (!client) return { data: null, error: 'Supabase client not initialized' };
            try {
                let validStudentId = Number(submission.student_id);
                if (isNaN(validStudentId) || validStudentId <= 0) {
                    if (submission.student_code) {
                        try {
                            const { data: stData } = await client
                                .from('students')
                                .select('id')
                                .eq('student_code', submission.student_code)
                                .limit(1);
                            if (stData && stData.length > 0) {
                                validStudentId = Number(stData[0].id);
                            }
                        } catch(e) {}
                    }
                }
                if (isNaN(validStudentId) || validStudentId <= 0) {
                    try {
                        const { data: stFirst } = await client.from('students').select('id').limit(1);
                        if (stFirst && stFirst.length > 0) validStudentId = Number(stFirst[0].id);
                    } catch(e) {}
                }
                if (!validStudentId || isNaN(validStudentId)) validStudentId = 10;
                const qId = Number(submission.quiz_id) || 1001;

                // 1. Primary insert attempt with all rich fields
                const record = {
                    quiz_id: qId,
                    student_id: validStudentId,
                    student_code: String(submission.student_code || ''),
                    student_name: String(submission.student_name || 'طالب الأكاديمية'),
                    track_name: String(submission.track_name || ''),
                    quiz_title: String(submission.quiz_title || 'الامتحان الشهري'),
                    score: Number(submission.score) || 0,
                    total_points: Number(submission.total_points) || 40,
                    percentage: Number(submission.percentage) || 0,
                    answers: submission.answers || {},
                    submitted_at: submission.submitted_at || new Date().toISOString()
                };

                let { data, error } = await client.from('quiz_submissions').insert([record]).select().single();
                
                // 2. If table uses the base schema (max_score, answers_json), fallback safely
                if (error) {
                    const fallbackRecord = {
                        quiz_id: qId,
                        student_id: validStudentId,
                        score: Number(submission.score) || 0,
                        max_score: Number(submission.total_points) || 40,
                        percentage: Number(submission.percentage) || 0,
                        status: (submission.percentage >= 70) ? 'passed' : 'failed',
                        answers_json: submission.answers || {},
                        submitted_at: submission.submitted_at || new Date().toISOString()
                    };
                    const fallbackRes = await client.from('quiz_submissions').insert([fallbackRecord]).select().single();
                    if (!fallbackRes.error) {
                        return fallbackRes;
                    }
                }
                return { data, error };
            } catch(e) {
                return { data: null, error: e.message };
            }
        },

        getStudentQuizSubmissions: async function(studentIdentifier) {
            const client = this.getClient();
            if (!client) return { data: [], error: 'Supabase client not initialized' };
            try {
                let query = client.from('quiz_submissions').select('*');
                const num = Number(studentIdentifier);
                if (!isNaN(num) && num > 0) {
                    query = query.or(`student_id.eq.${num},student_code.eq.${studentIdentifier}`);
                } else {
                    query = query.eq('student_code', String(studentIdentifier));
                }
                const { data, error } = await query.order('submitted_at', { ascending: false });
                return { data: data || [], error };
            } catch(e) {
                return { data: [], error: e.message };
            }
        },

        getAllQuizSubmissions: async function() {
            const client = this.getClient();
            if (!client) return { data: [], error: 'Supabase client not initialized' };
            try {
                const MONTHLY_QUIZ_META = {
                    1001: { title: 'اختبار التفسير «من يدلّني؟» — أقل من 10 سنوات', track_name: 'tafsir', total_points: 40 },
                    1002: { title: 'اختبار الحديث «من يدلني؟» — أقل من 10 سنوات', track_name: 'hadith', total_points: 40 },
                    1003: { title: 'اختبار محققي التجويد — أحكام النون الساكنة والتنوين', track_name: 'tajweed', total_points: 40 },
                    1004: { title: 'اختبار حفظ القرآن الكريم الشهري', track_name: 'quran', total_points: 20 },
                    1005: { title: 'اختبار التفسير «من يدلّني؟» — من 10 إلى 16 سنة', track_name: 'tafsir', total_points: 40 },
                    1006: { title: 'اختبار الحديث «من يدلني؟» — من 10 إلى 16 سنة', track_name: 'hadith', total_points: 40 },
                    1007: { title: 'اختبار حفظ القرآن الكريم — أكتوبر', track_name: 'quran', total_points: 20 },
                    1008: { title: 'اختبار حفظ القرآن الكريم — نوفمبر', track_name: 'quran', total_points: 20 }
                };

                const [{ data, error }, { data: quizzesData }] = await Promise.all([
                    client.from('quiz_submissions').select('*').order('submitted_at', { ascending: false }).limit(2000),
                    Promise.resolve(client.from('quizzes').select('id, title').limit(500)).catch(() => ({ data: [] }))
                ]);
                if (error) return { data: [], error };
                const subs = data || [];
                const quizMap = {};
                (quizzesData || []).forEach(q => { quizMap[q.id] = q; });

                // Fetch student names & codes in chunks so leaderboard/submissions never show "طالب مجهول"
                const uniqueStudentIds = [...new Set(subs.map(s => s.student_id).filter(Boolean))];
                const studentMap = {};
                for (let i = 0; i < uniqueStudentIds.length; i += 300) {
                    const chunk = uniqueStudentIds.slice(i, i + 300);
                    const { data: stRows } = await client
                        .from('students')
                        .select('id, name, student_code')
                        .in('id', chunk);
                    (stRows || []).forEach(st => { studentMap[st.id] = st; });
                }

                const enriched = subs.map(sub => {
                    const st = studentMap[sub.student_id] || {};
                    const qz = quizMap[sub.quiz_id] || {};
                    const meta = MONTHLY_QUIZ_META[Number(sub.quiz_id)] || {};
                    const ans = sub.answers_json || sub.answers || {};
                    const resolvedTitle = sub.quiz_title || meta.title || qz.title || ans.exam_title || '';
                    let resolvedTrack = sub.track_name || meta.track_name || qz.track_name || ans.track_name || '';
                    if (!resolvedTrack && resolvedTitle) {
                        if (resolvedTitle.includes('تجويد')) resolvedTrack = 'tajweed';
                        else if (resolvedTitle.includes('تفسير')) resolvedTrack = 'tafsir';
                        else if (resolvedTitle.includes('حديث')) resolvedTrack = 'hadith';
                        else if (resolvedTitle.includes('قرآن')) resolvedTrack = 'quran';
                    }
                    return {
                        ...sub,
                        student_name: sub.student_name || st.name || ans.student_name || ('طالب #' + sub.student_id),
                        student_code: sub.student_code || st.student_code || ans.student_code || ('ST' + sub.student_id),
                        quiz_title: resolvedTitle,
                        track_name: resolvedTrack,
                        total_points: sub.total_points || sub.max_score || meta.total_points || ans.max_score || 15
                    };
                });
                return { data: enriched, error: null };
            } catch(e) {
                return { data: [], error: e.message };
            }
        },

        createQuizWithQuestions: async function(quizData, questionsList) {
            const client = this.getClient();
            if (!client) return { error: 'Supabase client not initialized' };
            try {
                const payload = { ...quizData };
                if (!payload.id) {
                    const { data: maxRow } = await client
                        .from('quizzes')
                        .select('id')
                        .order('id', { ascending: false })
                        .limit(1)
                        .maybeSingle();
                    payload.id = (Number(maxRow?.id) || 0) + 1;
                }
                const { data: qData, error: qErr } = await client.from('quizzes').insert([payload]).select().single();
                if (qErr) return { error: qErr.message };

                if (questionsList && questionsList.length > 0) {
                    const qFormatted = questionsList.map((q, idx) => ({
                        quiz_id: qData.id,
                        question_text: q.question_text,
                        question_type: q.question_type || 'mcq',
                        points: q.points || 5,
                        options: q.options || [],
                        correct_option_index: q.correct_option_index !== undefined ? q.correct_option_index : 0
                    }));
                    await client.from('quiz_questions').insert(qFormatted);
                }
                return { success: true, quiz: qData };
            } catch(e) {
                return { error: e.message };
            }
        }
    };

    // Load Supabase JS library dynamically if not present
    if (typeof window !== 'undefined') {
        if (!window.supabase) {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
            script.onload = () => {
                initClient();
            };
            document.head.appendChild(script);
        } else {
            initClient();
        }
    }
})();
