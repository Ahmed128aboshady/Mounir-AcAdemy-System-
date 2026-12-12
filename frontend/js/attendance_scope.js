(function () {
    const cairoDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' });
    const recordSuffix = /\s+\[(?:رصد آلي|معلم|بديل|إشراف|تأجيل)[^\]]*\].*$/;

    let serverOffsetMs = 0;
    let serverSyncPromise = null;

    function syncServerClock() {
        if (serverSyncPromise) return serverSyncPromise;
        serverSyncPromise = (async () => {
            try {
                const cfg = (typeof window !== 'undefined' && window.MONIR_SUPABASE_CONFIG) || {
                    url: 'https://chwhrxquvaiskdsthips.supabase.co',
                    anonKey: 'sb_publishable_EEpE3k9qqqWSpACYFD0wLw_77C-fYYP'
                };
                const res = await fetch(cfg.url + '/rest/v1/teachers?select=id&limit=1', {
                    method: 'HEAD',
                    headers: { 'apikey': cfg.anonKey }
                });
                const dateHdr = res.headers.get('Date');
                if (dateHdr) {
                    const serverMs = Date.parse(dateHdr);
                    if (!Number.isNaN(serverMs)) {
                        const diff = serverMs - Date.now();
                        // Apply offset whenever device clock differs by more than 60 seconds
                        if (Math.abs(diff) > 60000) {
                            serverOffsetMs = diff;
                        }
                    }
                }
            } catch (e) {}
            return serverOffsetMs;
        })();
        return serverSyncPromise;
    }

    function now() {
        return new Date(Date.now() + serverOffsetMs);
    }

    // Start syncing immediately on script load
    if (typeof window !== 'undefined' && typeof fetch === 'function') {
        syncServerClock();
    }

    function courseName(value) {
        return String(value || '').replace(recordSuffix, '').trim();
    }

    function key(studentId, course) {
        return JSON.stringify([String(studentId), courseName(course)]);
    }

    function date(value) {
        const instant = (value === undefined || value === null) ? now() : new Date(value);
        return Number.isNaN(instant.getTime()) ? '' : cairoDate.format(instant);
    }

    function storageKey(studentId, course, day) {
        return 'monir_course_attendance_' + key(studentId, course) + '_' + day;
    }

    function matches(record, course, day) {
        return Boolean(course && courseName(record.course_name) === courseName(course) && date(record.joined_at) === day);
    }

    function read(studentId, course, day) {
        try {
            return JSON.parse(localStorage.getItem(storageKey(studentId, course, day)) || 'null');
        } catch {
            return null;
        }
    }

    function save(studentId, course, day, record) {
        if (record) localStorage.setItem(storageKey(studentId, course, day), JSON.stringify(record));
        else localStorage.removeItem(storageKey(studentId, course, day));
    }

    window.MonirAttendance = { courseName, key, date, now, syncServerClock, matches, read, save };
})();
