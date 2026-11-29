// Smart API Mock Engine for GitHub Pages Live Demo & Offline Testing
(function() {
    const realFetch = (typeof window !== 'undefined') ? window.fetch : null;

    const DEFAULT_DB = {"courses": [{"id": 1, "name": "مسار القرآن الكريم والتدبر", "title": "مسار القرآن الكريم والتدبر", "track_name": "مسار القرآن الفردي", "target_age": "6 - 18 سنة", "description": "حفظ متقن وتدبر عملي يومي لسور الفاتحة والكهف وجزء عم.", "icon": "", "price_per_block": 350.0, "total_lectures": 8, "default_day": "الأحد", "default_time": "18:30", "min_age": 6, "max_age": 18, "max_capacity": 1, "default_duration_minutes": 45}], "teachers": [{"id": 1, "name": "أبو بكر", "username": "T001", "password_hash": "Tch@9771", "email": "teacher_1@monir-academy.edu.eg", "role": "teacher"}, {"id": 2, "name": "أحمد طارق", "username": "T002", "password_hash": "Tch@6916", "email": "teacher_2@monir-academy.edu.eg", "role": "teacher"}, {"id": 3, "name": "أحمد محمد أحمد", "username": "T003", "password_hash": "Tch@1085", "email": "teacher_3@monir-academy.edu.eg", "role": "teacher"}, {"id": 4, "name": "أسامة ضلام", "username": "T004", "password_hash": "Tch@2381", "email": "teacher_4@monir-academy.edu.eg", "role": "teacher"}, {"id": 5, "name": "أسماء علي", "username": "T005", "password_hash": "Tch@2827", "email": "teacher_5@monir-academy.edu.eg", "role": "teacher"}, {"id": 6, "name": "إبراهيم محمد إبراهيم", "username": "T006", "password_hash": "Tch@2791", "email": "teacher_6@monir-academy.edu.eg", "role": "teacher"}, {"id": 7, "name": "إسلام شريف", "username": "T007", "password_hash": "Tch@3294", "email": "teacher_7@monir-academy.edu.eg", "role": "teacher"}, {"id": 8, "name": "ابراهيم محمد", "username": "T008", "password_hash": "Tch@3841", "email": "teacher_8@monir-academy.edu.eg", "role": "teacher"}, {"id": 9, "name": "احمد حميد", "username": "T009", "password_hash": "Tch@2112", "email": "teacher_9@monir-academy.edu.eg", "role": "teacher"}, {"id": 10, "name": "احمد خالد", "username": "T010", "password_hash": "Tch@9111", "email": "teacher_10@monir-academy.edu.eg", "role": "teacher"}, {"id": 11, "name": "احمد سلطان", "username": "T011", "password_hash": "Tch@9155", "email": "teacher_11@monir-academy.edu.eg", "role": "teacher"}, {"id": 12, "name": "احمد سيد احمد", "username": "T012", "password_hash": "Tch@7490", "email": "teacher_12@monir-academy.edu.eg", "role": "teacher"}, {"id": 13, "name": "احمد عصام", "username": "T013", "password_hash": "Tch@3842", "email": "teacher_13@monir-academy.edu.eg", "role": "teacher"}, {"id": 14, "name": "اسامة محمد", "username": "T014", "password_hash": "Tch@1371", "email": "teacher_14@monir-academy.edu.eg", "role": "teacher"}, {"id": 15, "name": "اماني", "username": "T015", "password_hash": "Tch@8139", "email": "teacher_15@monir-academy.edu.eg", "role": "teacher"}, {"id": 16, "name": "امنية ابراهيم", "username": "T016", "password_hash": "Tch@3911", "email": "teacher_16@monir-academy.edu.eg", "role": "teacher"}, {"id": 17, "name": "امنية سعيد شعبان", "username": "T017", "password_hash": "Tch@1953", "email": "teacher_17@monir-academy.edu.eg", "role": "teacher"}, {"id": 18, "name": "ايمان", "username": "T018", "password_hash": "Tch@8392", "email": "teacher_18@monir-academy.edu.eg", "role": "teacher"}, {"id": 19, "name": "ايه عباس", "username": "T019", "password_hash": "Tch@5595", "email": "teacher_19@monir-academy.edu.eg", "role": "teacher"}, {"id": 20, "name": "بسام الاسد", "username": "T020", "password_hash": "Tch@7126", "email": "teacher_20@monir-academy.edu.eg", "role": "teacher"}, {"id": 21, "name": "بلال", "username": "T021", "password_hash": "Tch@5934", "email": "teacher_21@monir-academy.edu.eg", "role": "teacher"}, {"id": 22, "name": "تسنيم", "username": "T022", "password_hash": "Tch@9510", "email": "teacher_22@monir-academy.edu.eg", "role": "teacher"}, {"id": 23, "name": "جنة علام", "username": "T023", "password_hash": "Tch@6146", "email": "teacher_23@monir-academy.edu.eg", "role": "teacher"}, {"id": 24, "name": "جهاد صابر", "username": "T024", "password_hash": "Tch@5916", "email": "teacher_24@monir-academy.edu.eg", "role": "teacher"}, {"id": 25, "name": "جهاد مجدي", "username": "T025", "password_hash": "Tch@1611", "email": "teacher_25@monir-academy.edu.eg", "role": "teacher"}, {"id": 26, "name": "حبيبة ابراهيم", "username": "T026", "password_hash": "Tch@4060", "email": "teacher_26@monir-academy.edu.eg", "role": "teacher"}, {"id": 27, "name": "حبيبة عاشور", "username": "T027", "password_hash": "Tch@8900", "email": "teacher_27@monir-academy.edu.eg", "role": "teacher"}, {"id": 28, "name": "حمزه العدوي", "username": "T028", "password_hash": "Tch@2721", "email": "teacher_28@monir-academy.edu.eg", "role": "teacher"}, {"id": 29, "name": "حنان", "username": "T029", "password_hash": "Tch@6844", "email": "teacher_29@monir-academy.edu.eg", "role": "teacher"}, {"id": 30, "name": "خالد عثمان", "username": "T030", "password_hash": "Tch@2619", "email": "teacher_30@monir-academy.edu.eg", "role": "teacher"}, {"id": 31, "name": "خالد فرج", "username": "T031", "password_hash": "Tch@1832", "email": "teacher_31@monir-academy.edu.eg", "role": "teacher"}, {"id": 32, "name": "دعاء محمد", "username": "T032", "password_hash": "Tch@6035", "email": "teacher_32@monir-academy.edu.eg", "role": "teacher"}, {"id": 33, "name": "رؤى اسماعيل", "username": "T033", "password_hash": "Tch@5892", "email": "teacher_33@monir-academy.edu.eg", "role": "teacher"}, {"id": 34, "name": "روضة", "username": "T034", "password_hash": "Tch@5688", "email": "teacher_34@monir-academy.edu.eg", "role": "teacher"}, {"id": 35, "name": "ساره احمد", "username": "T035", "password_hash": "Tch@9740", "email": "teacher_35@monir-academy.edu.eg", "role": "teacher"}, {"id": 36, "name": "عبد الرحيم", "username": "T036", "password_hash": "Tch@7613", "email": "teacher_36@monir-academy.edu.eg", "role": "teacher"}, {"id": 37, "name": "عبدالرحمن أحمد مختار", "username": "T037", "password_hash": "Tch@8679", "email": "teacher_37@monir-academy.edu.eg", "role": "teacher"}, {"id": 38, "name": "عبدالرحمن سعيد", "username": "T038", "password_hash": "Tch@9094", "email": "teacher_38@monir-academy.edu.eg", "role": "teacher"}, {"id": 39, "name": "عبدالرحمن سلامة", "username": "T039", "password_hash": "Tch@9602", "email": "teacher_39@monir-academy.edu.eg", "role": "teacher"}, {"id": 40, "name": "عبدالرحمن وائل", "username": "T040", "password_hash": "Tch@4032", "email": "teacher_40@monir-academy.edu.eg", "role": "teacher"}, {"id": 41, "name": "عبدالرحمن وليد", "username": "T041", "password_hash": "Tch@6538", "email": "teacher_41@monir-academy.edu.eg", "role": "teacher"}, {"id": 42, "name": "عبدالله محمد السعيد", "username": "T042", "password_hash": "Tch@8483", "email": "teacher_42@monir-academy.edu.eg", "role": "teacher"}, {"id": 43, "name": "علي احمد", "username": "T043", "password_hash": "Tch@7915", "email": "teacher_43@monir-academy.edu.eg", "role": "teacher"}, {"id": 44, "name": "علي فراج", "username": "T044", "password_hash": "Tch@2667", "email": "teacher_44@monir-academy.edu.eg", "role": "teacher"}, {"id": 45, "name": "عمار محمد", "username": "T045", "password_hash": "Tch@5699", "email": "teacher_45@monir-academy.edu.eg", "role": "teacher"}, {"id": 46, "name": "عمر امام", "username": "T046", "password_hash": "Tch@9910", "email": "teacher_46@monir-academy.edu.eg", "role": "teacher"}, {"id": 47, "name": "عمر حسين", "username": "T047", "password_hash": "Tch@5291", "email": "teacher_47@monir-academy.edu.eg", "role": "teacher"}, {"id": 48, "name": "عمر عبادة", "username": "T048", "password_hash": "Tch@8878", "email": "teacher_48@monir-academy.edu.eg", "role": "teacher"}, {"id": 49, "name": "عمر فتحي", "username": "T049", "password_hash": "Tch@9771", "email": "teacher_49@monir-academy.edu.eg", "role": "teacher"}, {"id": 50, "name": "فاطمه مدكور", "username": "T050", "password_hash": "Tch@5081", "email": "teacher_50@monir-academy.edu.eg", "role": "teacher"}, {"id": 51, "name": "محمد احمد محمود", "username": "T051", "password_hash": "Tch@9878", "email": "teacher_51@monir-academy.edu.eg", "role": "teacher"}, {"id": 52, "name": "محمد عاشور", "username": "T052", "password_hash": "Tch@9397", "email": "teacher_52@monir-academy.edu.eg", "role": "teacher"}, {"id": 53, "name": "محمد عبد المنعم", "username": "T053", "password_hash": "Tch@2310", "email": "teacher_53@monir-academy.edu.eg", "role": "teacher"}, {"id": 54, "name": "محمد مبروك الشامي", "username": "T054", "password_hash": "Tch@3282", "email": "teacher_54@monir-academy.edu.eg", "role": "teacher"}, {"id": 55, "name": "محمد محمود المزين", "username": "T055", "password_hash": "Tch@8849", "email": "teacher_55@monir-academy.edu.eg", "role": "teacher"}, {"id": 56, "name": "محمد مصطفى زهران", "username": "T056", "password_hash": "Tch@9989", "email": "teacher_56@monir-academy.edu.eg", "role": "teacher"}, {"id": 57, "name": "محمود اشرف", "username": "T057", "password_hash": "Tch@8835", "email": "teacher_57@monir-academy.edu.eg", "role": "teacher"}, {"id": 58, "name": "محمود حمادة", "username": "T058", "password_hash": "Tch@2168", "email": "teacher_58@monir-academy.edu.eg", "role": "teacher"}, {"id": 59, "name": "محمود عبد المحسن", "username": "T059", "password_hash": "Tch@4427", "email": "teacher_59@monir-academy.edu.eg", "role": "teacher"}, {"id": 60, "name": "محمود عرام", "username": "T060", "password_hash": "Tch@1292", "email": "teacher_60@monir-academy.edu.eg", "role": "teacher"}, {"id": 61, "name": "مريم حسن", "username": "T061", "password_hash": "Tch@2106", "email": "teacher_61@monir-academy.edu.eg", "role": "teacher"}, {"id": 62, "name": "مصطفى سليمان", "username": "T062", "password_hash": "Tch@4299", "email": "teacher_62@monir-academy.edu.eg", "role": "teacher"}, {"id": 63, "name": "مصطفى شعبان  سليمان", "username": "T063", "password_hash": "Tch@9422", "email": "teacher_63@monir-academy.edu.eg", "role": "teacher"}, {"id": 64, "name": "مصطفى عيد", "username": "T064", "password_hash": "Tch@8665", "email": "teacher_64@monir-academy.edu.eg", "role": "teacher"}, {"id": 65, "name": "مصطفى محمد علام", "username": "T065", "password_hash": "Tch@5491", "email": "teacher_65@monir-academy.edu.eg", "role": "teacher"}, {"id": 66, "name": "مصطفي مجدي", "username": "T066", "password_hash": "Tch@4457", "email": "teacher_66@monir-academy.edu.eg", "role": "teacher"}, {"id": 67, "name": "معاذ المنصوري", "username": "T067", "password_hash": "Tch@8531", "email": "teacher_67@monir-academy.edu.eg", "role": "teacher"}, {"id": 68, "name": "معلم عام", "username": "T068", "password_hash": "Tch@6695", "email": "teacher_68@monir-academy.edu.eg", "role": "teacher"}, {"id": 69, "name": "منة الله", "username": "T069", "password_hash": "Tch@6196", "email": "teacher_69@monir-academy.edu.eg", "role": "teacher"}, {"id": 70, "name": "نادين", "username": "T070", "password_hash": "Tch@7999", "email": "teacher_70@monir-academy.edu.eg", "role": "teacher"}, {"id": 71, "name": "هشام وهيب", "username": "T071", "password_hash": "Tch@3324", "email": "teacher_71@monir-academy.edu.eg", "role": "teacher"}, {"id": 72, "name": "هند مسعود", "username": "T072", "password_hash": "Tch@7744", "email": "teacher_72@monir-academy.edu.eg", "role": "teacher"}, {"id": 73, "name": "ولاء حمدي", "username": "T073", "password_hash": "Tch@9381", "email": "teacher_73@monir-academy.edu.eg", "role": "teacher"}, {"id": 74, "name": "يحيى", "username": "T074", "password_hash": "Tch@6358", "email": "teacher_74@monir-academy.edu.eg", "role": "teacher"}, {"id": 75, "name": "يوسف أحمد محمد سلام", "username": "T075", "password_hash": "Tch@4411", "email": "teacher_75@monir-academy.edu.eg", "role": "teacher"}, {"id": 76, "name": "يوسف محمد", "username": "T076", "password_hash": "Tch@1956", "email": "teacher_76@monir-academy.edu.eg", "role": "teacher"}], "students": [], "enrollments": [], "users": [{"id": 1, "username": "T001", "password_hash": "Tch@9771", "role": "teacher", "related_id": 1, "full_name": "أبو بكر"}, {"id": 2, "username": "T002", "password_hash": "Tch@6916", "role": "teacher", "related_id": 2, "full_name": "أحمد طارق"}, {"id": 3, "username": "T003", "password_hash": "Tch@1085", "role": "teacher", "related_id": 3, "full_name": "أحمد محمد أحمد"}, {"id": 4, "username": "T004", "password_hash": "Tch@2381", "role": "teacher", "related_id": 4, "full_name": "أسامة ضلام"}, {"id": 5, "username": "T005", "password_hash": "Tch@2827", "role": "teacher", "related_id": 5, "full_name": "أسماء علي"}, {"id": 6, "username": "T006", "password_hash": "Tch@2791", "role": "teacher", "related_id": 6, "full_name": "إبراهيم محمد إبراهيم"}, {"id": 7, "username": "T007", "password_hash": "Tch@3294", "role": "teacher", "related_id": 7, "full_name": "إسلام شريف"}, {"id": 8, "username": "T008", "password_hash": "Tch@3841", "role": "teacher", "related_id": 8, "full_name": "ابراهيم محمد"}, {"id": 9, "username": "T009", "password_hash": "Tch@2112", "role": "teacher", "related_id": 9, "full_name": "احمد حميد"}, {"id": 10, "username": "T010", "password_hash": "Tch@9111", "role": "teacher", "related_id": 10, "full_name": "احمد خالد"}, {"id": 11, "username": "T011", "password_hash": "Tch@9155", "role": "teacher", "related_id": 11, "full_name": "احمد سلطان"}, {"id": 12, "username": "T012", "password_hash": "Tch@7490", "role": "teacher", "related_id": 12, "full_name": "احمد سيد احمد"}, {"id": 13, "username": "T013", "password_hash": "Tch@3842", "role": "teacher", "related_id": 13, "full_name": "احمد عصام"}, {"id": 14, "username": "T014", "password_hash": "Tch@1371", "role": "teacher", "related_id": 14, "full_name": "اسامة محمد"}, {"id": 15, "username": "T015", "password_hash": "Tch@8139", "role": "teacher", "related_id": 15, "full_name": "اماني"}, {"id": 16, "username": "T016", "password_hash": "Tch@3911", "role": "teacher", "related_id": 16, "full_name": "امنية ابراهيم"}, {"id": 17, "username": "T017", "password_hash": "Tch@1953", "role": "teacher", "related_id": 17, "full_name": "امنية سعيد شعبان"}, {"id": 18, "username": "T018", "password_hash": "Tch@8392", "role": "teacher", "related_id": 18, "full_name": "ايمان"}, {"id": 19, "username": "T019", "password_hash": "Tch@5595", "role": "teacher", "related_id": 19, "full_name": "ايه عباس"}, {"id": 20, "username": "T020", "password_hash": "Tch@7126", "role": "teacher", "related_id": 20, "full_name": "بسام الاسد"}, {"id": 21, "username": "T021", "password_hash": "Tch@5934", "role": "teacher", "related_id": 21, "full_name": "بلال"}, {"id": 22, "username": "T022", "password_hash": "Tch@9510", "role": "teacher", "related_id": 22, "full_name": "تسنيم"}, {"id": 23, "username": "T023", "password_hash": "Tch@6146", "role": "teacher", "related_id": 23, "full_name": "جنة علام"}, {"id": 24, "username": "T024", "password_hash": "Tch@5916", "role": "teacher", "related_id": 24, "full_name": "جهاد صابر"}, {"id": 25, "username": "T025", "password_hash": "Tch@1611", "role": "teacher", "related_id": 25, "full_name": "جهاد مجدي"}, {"id": 26, "username": "T026", "password_hash": "Tch@4060", "role": "teacher", "related_id": 26, "full_name": "حبيبة ابراهيم"}, {"id": 27, "username": "T027", "password_hash": "Tch@8900", "role": "teacher", "related_id": 27, "full_name": "حبيبة عاشور"}, {"id": 28, "username": "T028", "password_hash": "Tch@2721", "role": "teacher", "related_id": 28, "full_name": "حمزه العدوي"}, {"id": 29, "username": "T029", "password_hash": "Tch@6844", "role": "teacher", "related_id": 29, "full_name": "حنان"}, {"id": 30, "username": "T030", "password_hash": "Tch@2619", "role": "teacher", "related_id": 30, "full_name": "خالد عثمان"}, {"id": 31, "username": "T031", "password_hash": "Tch@1832", "role": "teacher", "related_id": 31, "full_name": "خالد فرج"}, {"id": 32, "username": "T032", "password_hash": "Tch@6035", "role": "teacher", "related_id": 32, "full_name": "دعاء محمد"}, {"id": 33, "username": "T033", "password_hash": "Tch@5892", "role": "teacher", "related_id": 33, "full_name": "رؤى اسماعيل"}, {"id": 34, "username": "T034", "password_hash": "Tch@5688", "role": "teacher", "related_id": 34, "full_name": "روضة"}, {"id": 35, "username": "T035", "password_hash": "Tch@9740", "role": "teacher", "related_id": 35, "full_name": "ساره احمد"}, {"id": 36, "username": "T036", "password_hash": "Tch@7613", "role": "teacher", "related_id": 36, "full_name": "عبد الرحيم"}, {"id": 37, "username": "T037", "password_hash": "Tch@8679", "role": "teacher", "related_id": 37, "full_name": "عبدالرحمن أحمد مختار"}, {"id": 38, "username": "T038", "password_hash": "Tch@9094", "role": "teacher", "related_id": 38, "full_name": "عبدالرحمن سعيد"}, {"id": 39, "username": "T039", "password_hash": "Tch@9602", "role": "teacher", "related_id": 39, "full_name": "عبدالرحمن سلامة"}, {"id": 40, "username": "T040", "password_hash": "Tch@4032", "role": "teacher", "related_id": 40, "full_name": "عبدالرحمن وائل"}, {"id": 41, "username": "T041", "password_hash": "Tch@6538", "role": "teacher", "related_id": 41, "full_name": "عبدالرحمن وليد"}, {"id": 42, "username": "T042", "password_hash": "Tch@8483", "role": "teacher", "related_id": 42, "full_name": "عبدالله محمد السعيد"}, {"id": 43, "username": "T043", "password_hash": "Tch@7915", "role": "teacher", "related_id": 43, "full_name": "علي احمد"}, {"id": 44, "username": "T044", "password_hash": "Tch@2667", "role": "teacher", "related_id": 44, "full_name": "علي فراج"}, {"id": 45, "username": "T045", "password_hash": "Tch@5699", "role": "teacher", "related_id": 45, "full_name": "عمار محمد"}, {"id": 46, "username": "T046", "password_hash": "Tch@9910", "role": "teacher", "related_id": 46, "full_name": "عمر امام"}, {"id": 47, "username": "T047", "password_hash": "Tch@5291", "role": "teacher", "related_id": 47, "full_name": "عمر حسين"}, {"id": 48, "username": "T048", "password_hash": "Tch@8878", "role": "teacher", "related_id": 48, "full_name": "عمر عبادة"}, {"id": 49, "username": "T049", "password_hash": "Tch@9771", "role": "teacher", "related_id": 49, "full_name": "عمر فتحي"}, {"id": 50, "username": "T050", "password_hash": "Tch@5081", "role": "teacher", "related_id": 50, "full_name": "فاطمه مدكور"}, {"id": 51, "username": "T051", "password_hash": "Tch@9878", "role": "teacher", "related_id": 51, "full_name": "محمد احمد محمود"}, {"id": 52, "username": "T052", "password_hash": "Tch@9397", "role": "teacher", "related_id": 52, "full_name": "محمد عاشور"}, {"id": 53, "username": "T053", "password_hash": "Tch@2310", "role": "teacher", "related_id": 53, "full_name": "محمد عبد المنعم"}, {"id": 54, "username": "T054", "password_hash": "Tch@3282", "role": "teacher", "related_id": 54, "full_name": "محمد مبروك الشامي"}, {"id": 55, "username": "T055", "password_hash": "Tch@8849", "role": "teacher", "related_id": 55, "full_name": "محمد محمود المزين"}, {"id": 56, "username": "T056", "password_hash": "Tch@9989", "role": "teacher", "related_id": 56, "full_name": "محمد مصطفى زهران"}, {"id": 57, "username": "T057", "password_hash": "Tch@8835", "role": "teacher", "related_id": 57, "full_name": "محمود اشرف"}, {"id": 58, "username": "T058", "password_hash": "Tch@2168", "role": "teacher", "related_id": 58, "full_name": "محمود حماد"}, {"id": 59, "username": "T059", "password_hash": "Tch@4427", "role": "teacher", "related_id": 59, "full_name": "محمود عبد المحسن"}, {"id": 60, "username": "T060", "password_hash": "Tch@1292", "role": "teacher", "related_id": 60, "full_name": "محمود عرام"}, {"id": 61, "username": "T061", "password_hash": "Tch@2106", "role": "teacher", "related_id": 61, "full_name": "مريم حسن"}, {"id": 62, "username": "T062", "password_hash": "Tch@4299", "role": "teacher", "related_id": 62, "full_name": "مصطفى سليمان"}, {"id": 63, "username": "T063", "password_hash": "Tch@9422", "role": "teacher", "related_id": 63, "full_name": "مصطفى شعبان  سليمان"}, {"id": 64, "username": "T064", "password_hash": "Tch@8665", "role": "teacher", "related_id": 64, "full_name": "مصطفى عيد"}, {"id": 65, "username": "T065", "password_hash": "Tch@5491", "role": "teacher", "related_id": 65, "full_name": "مصطفى محمد علام"}, {"id": 66, "username": "T066", "password_hash": "Tch@4457", "role": "teacher", "related_id": 66, "full_name": "مصطفي مجدي"}, {"id": 67, "username": "T067", "password_hash": "Tch@8531", "role": "teacher", "related_id": 67, "full_name": "معاذ المنصوري"}, {"id": 68, "username": "T068", "password_hash": "Tch@6695", "role": "teacher", "related_id": 68, "full_name": "معلم عام"}, {"id": 69, "username": "T069", "password_hash": "Tch@6196", "role": "teacher", "related_id": 69, "full_name": "منة الله"}, {"id": 70, "username": "T070", "password_hash": "Tch@7999", "role": "teacher", "related_id": 70, "full_name": "نادين"}, {"id": 71, "username": "T071", "password_hash": "Tch@3324", "role": "teacher", "related_id": 71, "full_name": "هشام وهيب"}, {"id": 72, "username": "T072", "password_hash": "Tch@7744", "role": "teacher", "related_id": 72, "full_name": "هند مسعود"}, {"id": 73, "username": "T073", "password_hash": "Tch@9381", "role": "teacher", "related_id": 73, "full_name": "ولاء حمدي"}, {"id": 74, "username": "T074", "password_hash": "Tch@6358", "role": "teacher", "related_id": 74, "full_name": "يحيى"}, {"id": 75, "username": "T075", "password_hash": "Tch@4411", "role": "teacher", "related_id": 75, "full_name": "يوسف أحمد محمد سلام"}, {"id": 76, "username": "T076", "password_hash": "Tch@1956", "role": "teacher", "related_id": 76, "full_name": "يوسف محمد"}, {"id": 77, "username": "Mounir", "password_hash": "Mm@593593@2026", "role": "admin", "related_id": null, "full_name": "إدارة أكاديمية منير"}, {"id": 999, "username": "MounirView", "password_hash": "View@593593@2026", "role": "admin", "related_id": null, "full_name": "إشراف المتابعة والمشاهدة", "email": "view@monir-academy.edu.eg", "phone": "01000000000", "status": "active", "is_read_only": true}]};

    const DEFAULT_QUIZZES = [
        {
            id: 101,
            course_name: "مسار القرآن الكريم والتدبر",
            title: "أحكام التجويد - الأسبوع الأول: أحكام النون الساكنة والتنوين (الإظهار الحلقي)",
            description: JSON.stringify({
                track: "tajweed",
                week_number: 1,
                summary_text: "شرح حكم الإظهار الحلقي وحروفه الستة (ء، هـ، ع، ح، غ، خ) مع أمثلة وتطبيقات عملية من جزء عم.",
                audio_url: "https://ia800301.us.archive.org/15/items/quran-tajweed-sample/tajweed_w1.mp3",
                pdf_url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
                live_url: "https://zoom.us/j/99924246069",
                live_url_kids: "https://zoom.us/j/98264506630",
                live_url_adults: "https://zoom.us/j/99924246069",
                schedule_kids: "الجمعة 1:50 م إلى 2:25 م (للأطفال أقل من 10 سنوات)",
                schedule_adults: "الجمعة 2:20 م إلى 2:50 م (للطلاب 10 سنوات فما فوق)"
            }),
            total_questions: 3,
            passing_score: 70
        },
        {
            id: 102,
            course_name: "مسار القرآن الكريم والتدبر",
            title: "بودكاست من يدلني؟ — الحلقة 1: كتاب حكيم… يغيّر اختياراتي",
            description: JSON.stringify({
                track: "tafsir",
                week_number: 1,
                episode_title: "الحلقة الأولى: كتاب حكيم… يغيّر اختياراتي",
                summary_text: "القرآن ليس مجرد معلومات نقرؤها، بل كتاب حكيم يرشدنا للقرار الصائب في كل لحظة، وهدى ورحمة للمحسنين الذين يجتهدون في الخير ويعودون للحق.",
                audio_url: "audio/podcast_ep1.mp3",
                audio_wav_url: "audio/podcast_ep1.wav",
                pdf_url: "docs/tafsir_surah_luqman.pdf",
                live_url: "https://zoom.us/j/98264506630",
                records_unlocked: true,
                schedule_kids: "الأربعاء 5:00 م (للأطفال أقل من 10 سنوات)",
                schedule_adults: "الأربعاء 5:00 م (للطلاب 10 سنوات فما فوق)",
                live_url_kids: "https://zoom.us/j/98264506630",
                live_url_adults: "https://zoom.us/j/98264506630"
            }),
            total_questions: 5,
            passing_score: 70
        },
        {
            id: 105,
            course_name: "مسار القرآن الكريم والتدبر",
            title: "بودكاست من يدلني؟ — الحلقة 2: أذنك… وقلبك… وطريقك",
            description: JSON.stringify({
                track: "tafsir",
                week_number: 2,
                episode_title: "الحلقة الثانية: أذنك… وقلبك… وطريقك",
                summary_text: "حماية السمع والقلب من تريندات الشاشات ولهو الحديث، والاستمساك بالعروة الوثقى وهي طاعة الله الثابتة بدل التقليد الأعمى.",
                audio_url: "audio/podcast_ep2.mp3",
                audio_wav_url: "audio/podcast_ep2.wav",
                pdf_url: "docs/tafsir_surah_luqman.pdf",
                live_url: "https://zoom.us/j/98264506630",
                records_unlocked: true,
                schedule_kids: "الأربعاء 5:00 م (للأطفال أقل من 10 سنوات)",
                schedule_adults: "الأربعاء 5:00 م (للطلاب 10 سنوات فما فوق)",
                live_url_kids: "https://zoom.us/j/98264506630",
                live_url_adults: "https://zoom.us/j/98264506630"
            }),
            total_questions: 3,
            passing_score: 70
        },
        {
            id: 106,
            course_name: "مسار القرآن الكريم والتدبر",
            title: "بودكاست من يدلني؟ — الحلقة 3: مين قالك؟",
            description: JSON.stringify({
                track: "tafsir",
                week_number: 3,
                episode_title: "الحلقة الثالثة: مين قالك؟",
                summary_text: "قاعدة الأذكياء وطلب البرهان والحجة قبل التصديق، وقصة الطفيل بن عمرو وتدبر آيات خلق السماوات والأرض دون خوف من الشبهات.",
                audio_url: "audio/podcast_ep3.mp3",
                audio_wav_url: "audio/podcast_ep3.wav",
                pdf_url: "docs/tafsir_surah_luqman.pdf",
                live_url: "https://zoom.us/j/98264506630",
                records_unlocked: true,
                schedule_kids: "الأربعاء 5:00 م (للأطفال أقل من 10 سنوات)",
                schedule_adults: "الأربعاء 5:00 م (للطلاب 10 سنوات فما فوق)",
                live_url_kids: "https://zoom.us/j/98264506630",
                live_url_adults: "https://zoom.us/j/98264506630"
            }),
            total_questions: 3,
            passing_score: 70
        },
        {
            id: 107,
            course_name: "مسار القرآن الكريم والتدبر",
            title: "بودكاست من يدلني؟ — الحلقة 4: إيه اللي يخليك حكيم؟",
            description: JSON.stringify({
                track: "tafsir",
                week_number: 4,
                episode_title: "الحلقة الرابعة: إيه اللي يخليك حكيم؟",
                summary_text: "الحكمة الحقيقية في التطبيق والعمل وشكر نعم الله وبر الوالدين، والتصرف بحكمة وهدوء وقت الغضب والاختبار الحقيقي.",
                audio_url: "audio/podcast_ep4.mp3",
                audio_wav_url: "audio/podcast_ep4.wav",
                pdf_url: "docs/tafsir_surah_luqman.pdf",
                live_url: "https://zoom.us/j/98264506630",
                records_unlocked: true,
                schedule_kids: "الأربعاء 5:00 م (للأطفال أقل من 10 سنوات)",
                schedule_adults: "الأربعاء 5:00 م (للطلاب 10 سنوات فما فوق)",
                live_url_kids: "https://zoom.us/j/98264506630",
                live_url_adults: "https://zoom.us/j/98264506630"
            }),
            total_questions: 3,
            passing_score: 70
        },
        {
            id: 103,
            course_name: "مسار القرآن الكريم والتدبر",
            title: "الحديث الشريف والسنة النبوية - الأسبوع الأول: حديث إنما الأعمال بالنيات",
            description: JSON.stringify({
                track: "hadith",
                week_number: 1,
                summary_text: "شرح حديث عمر بن الخطاب رضي الله عنه في الإخلاص والنية وأثرهما في قبول العمل وحياة المسلم.",
                audio_url: "https://ia800301.us.archive.org/15/items/quran-tajweed-sample/hadith_w1.mp3",
                pdf_url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
                live_url: "https://zoom.us/j/99924246069",
                live_url_kids: "https://zoom.us/j/98264506630",
                live_url_adults: "https://zoom.us/j/99924246069",
                schedule_kids: "الجمعة 1:50 م إلى 2:25 م (للأطفال أقل من 10 سنوات)",
                schedule_adults: "الجمعة 2:20 م إلى 2:50 م (للطلاب 10 سنوات فما فوق)"
            }),
            total_questions: 3,
            passing_score: 70
        },
{
        "id": 1001,
        "course_name": "مسار القرآن الكريم والتدبر",
        "title": "امتحان التفسير والتدبر — ملخص الشهر الأول",
        "description": "{\"track\": \"tafsir\", \"is_monthly_exam\": true, \"month\": 1, \"summary_text\": \"امتحان شهري شامل في مسار التفسير والتدبر يغطي الحلقات والمحاضرات من سورة لقمان والتطبيقات الإيمانية والعملية.\", \"open_date\": \"2026-10-16T00:00:00+02:00\", \"close_date\": \"2026-10-23T23:59:59+02:00\", \"total_questions\": 20, \"total_points\": 40}",
        "total_questions": 20,
        "passing_score": 70
},
{
        "id": 1002,
        "course_name": "مسار القرآن الكريم والتدبر",
        "title": "امتحان الحديث الشريف والسنة النبوية — ملخص الشهر الأول",
        "description": "{\"track\": \"hadith\", \"is_monthly_exam\": true, \"month\": 1, \"summary_text\": \"امتحان شهري شامل في مسار الحديث الشريف والسنة النبوية يغطي مجالس الحديث والتطبيقات التربوية للأحاديث الشريفة.\", \"open_date\": \"2026-10-16T00:00:00+02:00\", \"close_date\": \"2026-10-23T23:59:59+02:00\", \"total_questions\": 20, \"total_points\": 40}",
        "total_questions": 20,
        "passing_score": 70
},
{
        "id": 1003,
        "course_name": "مسار القرآن الكريم والتدبر",
        "title": "امتحان أحكام التجويد ومخارج الحروف — ملخص الشهر الأول",
        "description": "{\"track\": \"tajweed\", \"is_monthly_exam\": true, \"month\": 1, \"summary_text\": \"امتحان شهري شامل في مسار أحكام التجويد يغطي أحكام النون الساكنة والتنوين والمخارج والتطبيقات العملية في جزء عم.\", \"open_date\": \"2026-10-16T00:00:00+02:00\", \"close_date\": \"2026-10-23T23:59:59+02:00\", \"total_questions\": 20, \"total_points\": 40}",
        "total_questions": 20,
        "passing_score": 70
}
    ];
    if (typeof window !== 'undefined') {
        window.MOCK_DEFAULT_QUIZZES = DEFAULT_QUIZZES;
    }

    const DEFAULT_QUIZ_QUESTIONS = [
        {
            id: 101, quiz_id: 101,
            question_text: "كم عدد حروف الإظهار الحلقي في أحكام النون الساكنة والتنوين؟",
            points: 5,
            options: ["4 حروف", "6 حروف", "8 حروف", "15 حرفاً"],
            correct_option_index: 1
        },
        {
            id: 102, quiz_id: 101,
            question_text: "أي من الحروف التالية يُعد من حروف الإظهار الحلقي؟",
            points: 5,
            options: ["اليرملون", "الهمزة والعين والحاء", "الباء فقط", "القاف والكاف"],
            correct_option_index: 1
        },
        {
            id: 103, quiz_id: 101,
            question_text: "ما الحكم التجويدي في قوله تعالى: (مَنْ آمَنَ)؟",
            points: 5,
            options: ["إدغام بغنة", "إخفاء حقيقي", "إظهار حلقي", "إقلاب"],
            correct_option_index: 2
        },
        {
            id: 201, quiz_id: 102,
            question_text: "ماذا يعني أن القرآن «حكيم» في سياق الحلقة؟",
            points: 3,
            options: [
                "يحتوي على أكبر عدد ممكن من المعلومات",
                "جاء بالحق والحكمة، وما فيه من أخبار وأوامر ونواهٍ وأحكام قائم على الحكمة",
                "يجيب عن كل سؤال دنيوي بتفصيله",
                "لا يحتاج الإنسان إلى فهمه"
            ],
            correct_option_index: 1
        },
        {
            id: 202, quiz_id: 102,
            question_text: "أي عبارة تعبّر بشكل أفضل عن معنى: (وَهُم بِالْآخِرَةِ هُمْ يُوقِنُونَ)؟",
            points: 3,
            options: [
                "لا يهتمون بالحياة الدنيا",
                "يؤمنون بالآخرة ويقينهم بها يؤثر في نظرتهم لأعمالهم واختياراتهم",
                "يعرفون موعد يوم القيامة",
                "لا يمكن أن يخطئوا"
            ],
            correct_option_index: 1
        },
        {
            id: 203, quiz_id: 102,
            question_text: "ماذا نفهم من قوله تعالى: (أُوْلَٰئِكَ عَلَىٰ هُدًى مِّن رَّبِّهِمْ)؟",
            points: 3,
            options: [
                "الهداية معلومة نحفظها فقط",
                "الهداية طريق يسير عليه الإنسان، وهي من الله",
                "كل شخص يصنع لنفسه طريق الهداية",
                "الهداية تعني عدم الوقوع في أي خطأ"
            ],
            correct_option_index: 1
        },
        {
            id: 204, quiz_id: 102,
            question_text: "شخص يعرف أن الصلاة مهمة، لكنه يؤجلها دائمًا بسبب الألعاب. أي فكرة من الحلقة تساعده أكثر؟",
            points: 3,
            options: [
                "المعرفة وحدها تكفي.",
                "المشكلة أنه لا يحب الصلاة.",
                "أحتاج أن أتدرّب على اختيار ما أعرف أنه حق، وأنظم وقتي مسبقًا.",
                "الأفضل أن أتوقف عن اللعب نهائيًا"
            ],
            correct_option_index: 2
        },
        {
            id: 205, quiz_id: 102,
            question_text: "أي عبارة تعبّر عن الفكرة الصحيحة حول الترفيه؟",
            points: 3,
            options: [
                "كل الترفيه حرام أو ضار",
                "يجب أن نبتعد عن الألعاب والموبايل تمامًا",
                "الترفيه ليس المشكلة، لكن المشكلة عندما يبدأ بالتحكم في وقتي وأولوياتي واختياراتي",
                "طالما أنا مستمتع فلا توجد مشكلة"
            ],
            correct_option_index: 2
        },
        // Quiz 105 (Episode 2)
        {
            id: 501, quiz_id: 105,
            question_text: "ما هو المعنى الحقيقي لشراء «لهو الحديث» في واقعنا اليومي مع الهواتف؟",
            points: 5,
            options: [
                "دفع المال فقط لشراء هاتف جديد",
                "دفع الوقت والانتباه في مشاهدة ما لا ينفع وتضييع الصلوات والواجبات",
                "الاستماع لأي تسجيل مفيد",
                "الاشتراك في باقة الإنترنت"
            ],
            correct_option_index: 1
        },
        {
            id: 502, quiz_id: 105,
            question_text: "ماذا تعني «العروة الوثقى» التي ذكرتها الآيات الكريمة؟",
            points: 5,
            options: [
                "الحبل المتين الثابت وهو طاعة الله والتمسك بأوامره",
                "اتباع كل ما يفعله الأصدقاء في المدرسة",
                "كثرة المتابعين على وسائل التواصل",
                "الفوز في الألعاب الإلكترونية"
            ],
            correct_option_index: 0
        },
        {
            id: 503, quiz_id: 105,
            question_text: "إذا رأيت أصحابك يفعلون أمراً خاطئاً، ما هو التصرف الحكيم للبطل المسلم؟",
            points: 5,
            options: [
                "أقلدهم حتى لا أكون غريباً بينهم",
                "أتمسك بما يرضي الله ولا أتبعهم تقليداً أعمى",
                "أترك الصلاة مثلهم",
                "أغضب وأتشاجر مع الجميع"
            ],
            correct_option_index: 1
        },
        // Quiz 106 (Episode 3)
        {
            id: 601, quiz_id: 106,
            question_text: "ماذا فعل الصحابي الجليل الطفيل بن عمرو عندما قالت له قريش لا تسمع لمحمد؟",
            points: 5,
            options: [
                "ظل واضعاً القطن في أذنيه ولم يسمع",
                "استمع لعقله وحكّم نفسه فلما سمع القرآن أسلم فوراً",
                "صدق كلامهم وعاد لقومه دون تفكير",
                "حارب قريش فوراً"
            ],
            correct_option_index: 1
        },
        {
            id: 602, quiz_id: 106,
            question_text: "هل كثرة المشاهدات والشهرة تعني بالضرورة أن صاحب الفيديو على حق؟",
            points: 5,
            options: [
                "نعم، الشهرة دائماً دليل الحق",
                "لا، الحق يحتاج دليلاً وبرهاناً وليس مجرد كثرة مشاهدات",
                "كل ما ينتشر على الإنترنت صحيح",
                "لا نهتم بأي دليل"
            ],
            correct_option_index: 1
        },
        {
            id: 603, quiz_id: 106,
            question_text: "ما هو «السؤال السحري» الذي تسأله لنفسك قبل أن تصدق أو تنشر خبراً أو شبهة؟",
            points: 5,
            options: [
                "كم إعجاباً نال هذا الفيديو؟",
                "مين قالك؟ وإيه الدليل؟",
                "هل صاحب الفيديو مشهور؟",
                "هل الفيديو مضحك؟"
            ],
            correct_option_index: 1
        },
        // Quiz 107 (Episode 4)
        {
            id: 701, quiz_id: 107,
            question_text: "من هو «الحكيم الصغير» الحقيقي كما تدبرنا في سورة لقمان؟",
            points: 5,
            options: [
                "الذي يعرف كل شيء ولا يخطئ أبداً",
                "الذي يعرف الحق ويطبقه وقت الاختيار والامتحان الحقيقي",
                "الذي يتحدث كثيراً دون عمل",
                "الذي يفوز دائماً في الألعاب"
            ],
            correct_option_index: 1
        },
        {
            id: 702, quiz_id: 107,
            question_text: "متى تظهر الحكمة الحقيقية في بر الوالدين؟",
            points: 5,
            options: [
                "عندما تناديك والدتك فتترك اللعب فوراً وتبتسم وتساعدها",
                "عندما تؤجل المساعدة حتى تنتهي من كل ألعابك",
                "في الكلام والتمني فقط دون تنفيذ",
                "عندما تنفذ بعد إلحاح شديد"
            ],
            correct_option_index: 0
        },
        {
            id: 703, quiz_id: 107,
            question_text: "إذا سُئلت عن أمر ديني أو علمي لا تعرفه، ما هو التصرف الحكيم؟",
            points: 5,
            options: [
                "أؤلف إجابة من رأسي حتى لا أحرج نفسي",
                "أقول بهدوء: لا أعلم.. سأسأل المعلم وأتعلم",
                "أغضب وأرفض السؤال",
                "أصمت تماماً دون اهتمام"
            ],
            correct_option_index: 1
        },
        {
            id: 107, quiz_id: 103,
            question_text: "من هو الصحابي الجليل راوي حديث (إنما الأعمال بالنيات)؟",
            points: 5,
            options: ["أبو هريرة رضي الله عنه", "عمر بن الخطاب رضي الله عنه", "عبد الله بن عباس رضي الله عنه", "أنس بن مالك رضي الله عنه"],
            correct_option_index: 1
        },
        {
            id: 108, quiz_id: 103,
            question_text: "ما هو الشرط الأساسي لقبول أي عمل صالح عند الله تعالى؟",
            points: 5,
            options: ["كثرة المصلين حوله", "الإخلاص لله وموافقة هدي النبي صلى الله عليه وسلم", "الشهرة والرياء بين الناس", "المكان الذي يؤدى فيه العمل فقط"],
            correct_option_index: 1
        },
        {
            id: 109, quiz_id: 103,
            question_text: "ما الثمرة الكبرى للنية الصالحة في حياة المسلم؟",
            points: 5,
            options: ["تحويل العادات اليومية المباحة إلى عبادات يؤجر عليها العبد", "الفوز بالثناء من الناس", "التفاخر بالأعمال الصالحة", "عدم الحاجة لأداء العمل"],
            correct_option_index: 0
        },
{
        "id": 100101,
        "quiz_id": 1001,
        "question_text": "يعني إيه إن القرآن هدى لينا؟",
        "points": 2,
        "options": [
                "إنه يرشدنا للطريق الصحيح",
                "إنه يمنعنا من التفكير والسؤال",
                "إنه يعلمنا معلومات من غير ما نستفيد منها"
        ],
        "correct_option_index": 0,
        "explanation": "الهداية تعني الإرشاد إلى الحق والطريق الصحيح."
},
{
        "id": 100102,
        "quiz_id": 1001,
        "question_text": "لو أنا مؤمن إن ربنا هيحاسبني على أعمالي، إيه المفروض أعمله قبل ما أعمل أي تصرف؟",
        "points": 2,
        "options": [
                "أفكر هل التصرف صحيح ويرضي ربنا",
                "أعمل أي حاجة أصحابي بيعملوها",
                "أختار التصرف الأسهل حتى لو غلط"
        ],
        "correct_option_index": 0,
        "explanation": "الإيمان بالآخرة يدفع إلى مراجعة الاختيارات وتحمل المسؤولية."
},
{
        "id": 100103,
        "quiz_id": 1001,
        "question_text": "لقيت قلم مش بتاعك، وصاحبك قال لك خده من غير ما حد يشوفك. تعمل إيه؟",
        "points": 2,
        "options": [
                "أرفض واسأل على صاحبه أو أسلّمه للمدرس",
                "آخده طالما محدش شافني",
                "أسيبه معايا لحد ما أعرف صاحبه من غير ما أقول لحد"
        ],
        "correct_option_index": 0,
        "explanation": "الموقف يقيس الأمانة واحترام حقوق الآخرين."
},
{
        "id": 100104,
        "quiz_id": 1001,
        "question_text": "يوسف بيقول: «الولد الشاطر عمره ما بيغلط». إيه الرد الصحيح؟",
        "points": 2,
        "options": [
                "ممكن نغلط، ولكن المهم نتوب ونصلح الخطأ ونتعلم",
                "أي خطأ معناه إننا مش كويسين",
                "مش مهم نصلح أخطاءنا"
        ],
        "correct_option_index": 0,
        "explanation": "الخطأ لا يعني اليأس، لكنه يستدعي التوبة والإصلاح بحسب الموقف."
},
{
        "id": 100105,
        "quiz_id": 1001,
        "question_text": "لما نسمع كلام مش عارفين إذا كان صح ولا غلط، نعمل إيه؟",
        "points": 2,
        "options": [
                "نصدقه علشان ناس كتير قالته",
                "ننشره بسرعة قبل ما ننساه",
                "نتوقف ونتحقق ونسأل شخص موثوق"
        ],
        "correct_option_index": 2,
        "explanation": "أن يتعرف على أهمية التثبت وعدم تصديق كل ما يسمعه تلقائيًا."
},
{
        "id": 100106,
        "quiz_id": 1001,
        "question_text": "لو كل أصحابك بيضحكوا على زميل، هل ده معناه إن السخرية منه صح؟",
        "points": 2,
        "options": [
                "أيوه، طالما كلهم بيعملوا كده",
                "لأ، لازم أفكر في التصرف نفسه، مش في عدد اللي بيعملوه",
                "أيوه، علشان محدش يزعل مني"
        ],
        "correct_option_index": 1,
        "explanation": "أن يميز بين انتشار التصرف وصحته، وألا يجعل ضغط الأقران معيارًا وحيدًا للاختيار."
},
{
        "id": 100107,
        "quiz_id": 1001,
        "question_text": "لو نصحني حد بحاجة صحيحة وأنا اتضايقت من النصيحة، إيه التصرف الأفضل؟",
        "points": 2,
        "options": [
                "أرفضها فورًا علشان أنا اتضايقت",
                "أهدأ وأفكر في الكلام وأتأكد من صحته",
                "أعتبر إن كل نصيحة معناها إن الشخص بيكرهني"
        ],
        "correct_option_index": 1,
        "explanation": "تنمية تقبل المراجعة والتمييز بين الشعور بالضيق وصحة النصيحة."
},
{
        "id": 100108,
        "quiz_id": 1001,
        "question_text": "ليه نسأل ماما أو بابا أو شخصًا موثوقًا لما نشوف حاجة مش فاهمينها أو بتضايقنا؟",
        "points": 2,
        "options": [
                "علشان يساعدونا نفهم ونتصرف بطريقة آمنة وصحيحة",
                "علشان ما نفكرش في أي حاجة بنفسنا",
                "علشان كل سؤال لازم يكون له إجابة سهلة وفورية"
        ],
        "correct_option_index": 0,
        "explanation": "فهم دور الشخص البالغ الموثوق في التوجيه والحماية، دون إلغاء تفكير الطفل."
},
{
        "id": 100109,
        "quiz_id": 1001,
        "question_text": "هل معنى الآية عن «لهو الحديث» إن كل لعبة أو وقت للترفيه غلط؟",
        "points": 2,
        "options": [
                "أيوه، لازم نبطل كل الألعاب",
                "أيوه، أي حاجة ممتعة تبعدنا عن الخير بالضرورة",
                "لأ، فيه ترفيه مناسب، لكن نختار ما لا يبعدنا عن طاعة ربنا ومسؤولياتنا"
        ],
        "correct_option_index": 2,
        "explanation": "منع التعميم غير الدقيق في فهم الآية، والتمييز بين الترفيه المناسب والمحتوى الذي يصد عن الخير."
},
{
        "id": 100110,
        "quiz_id": 1001,
        "question_text": "هل كل حاجة منتشرة بين أصحابنا تبقى صح؟",
        "points": 2,
        "options": [
                "لأ، لازم نقيّم التصرف نفسه ونتأكد إنه صحيح",
                "أيوه، لأن الأغلبية عمرها ما بتغلط",
                "أيوه، علشان ما نبقاش مختلفين عن الناس"
        ],
        "correct_option_index": 0,
        "explanation": "تصحيح الاعتقاد بأن الانتشار أو موافقة المجموعة دليل كافٍ على صحة السلوك."
},
{
        "id": 100111,
        "quiz_id": 1001,
        "question_text": "لو غلطت بعد ما اتعلمت الصح، هل معنى كده إن مفيش فايدة من المحاولة؟",
        "points": 2,
        "options": [
                "أيوه، الخطأ معناه إني مش هقدر أتغير",
                "الأفضل أخفي الغلط وما أصلحوش",
                "لأ، أعترف بالخطأ وأتوب إلى الله وأصلح ما أقدر عليه وأحاول من جديد"
        ],
        "correct_option_index": 2,
        "explanation": "ترسيخ التوبة والإصلاح والاستمرار في الخير، بعيدًا عن اليأس أو تبرير الخطأ."
},
{
        "id": 100112,
        "quiz_id": 1001,
        "question_text": "ربنا سبحانه وتعالى قال في سورة لقمان: ﴿هَٰذَا خَلْقُ اللَّهِ﴾. إيه اللي نتعلمه لما نتأمل في السماء والنباتات والحيوانات؟",
        "points": 2,
        "options": [
                "إننا نعرف كل أسرار الكون بمجرد النظر",
                "إننا نتأمل في مخلوقات الله ونلاحظ نعمه وقدرته ونشكره",
                "إننا ما نحتاجش نتعلم أي حاجة عن العالم حولينا"
        ],
        "correct_option_index": 1,
        "explanation": "ربط التأمل في خلق الله باستشعار النعم والشكر، دون ادعاء معرفة كل أسرار الكون."
},
{
        "id": 100113,
        "quiz_id": 1001,
        "question_text": "سمعت كلام سئ عن زميلك، وإنت مش عارف إذا كان صحيحًا. تتصرف إزاي؟",
        "points": 2,
        "options": [
                "تحكي الكلام لزملائك علشان يعرفوا",
                "تتجنب زميلك فورًا من غير ما تفهم الموقف",
                "ما تنشرش الكلام، وما تحكمش عليه من غير دليل، وتطلب مساعدة شخص موثوق لو احتجت"
        ],
        "correct_option_index": 2,
        "explanation": "تطبيق التثبت ومنع نشر الشائعات وحماية الآخرين من الظلم."
},
{
        "id": 100114,
        "quiz_id": 1001,
        "question_text": "قال الله تعالى: ﴿أَنِ اشْكُرْ لِلَّهِ﴾. إيه معنى الشكر؟",
        "points": 2,
        "options": [
                "أفتكر نعم ربنا وأحمده وأستخدمها في الخير",
                "أشكر ربنا بس لما آخد لعبة جديدة",
                "أطلب نعمًا أكتر من غير ما أقدّر اللي عندي"
        ],
        "correct_option_index": 0,
        "explanation": "فهم الشكر بالقول والعمل."
},
{
        "id": 100115,
        "quiz_id": 1001,
        "question_text": "إزاي تشكر ربنا على نعمة البصر؟",
        "points": 2,
        "options": [
                "أستخدم عينيّ في السخرية من الناس",
                "أنظر لأي حاجة من غير تفكير",
                "أستخدم عينيّ في التعلم والنظر إلى ما ينفعني"
        ],
        "correct_option_index": 2,
        "explanation": "ربط الشكر باستخدام النعمة في الخير."
},
{
        "id": 100116,
        "quiz_id": 1001,
        "question_text": "إيه اللي نتعلمه من وصية ربنا ببر الوالدين؟",
        "points": 2,
        "options": [
                "نقدّر مجهودهم، ونتكلم معاهم بأدب، ونساعدهم فيما نقدر عليه",
                "نسمع كلامهم بس لما ناخد هدية",
                "ما نساعدهمش إلا لو طلبوا أكتر من مرة"
        ],
        "correct_option_index": 0,
        "explanation": "ربط البر بالتقدير والسلوك اليومي."
},
{
        "id": 100117,
        "quiz_id": 1001,
        "question_text": "لو حد مدحك لأنك عملت حاجة كويسة، هل فرحتك بالمدح معناها إنك عملت الخير علشان الناس؟",
        "points": 2,
        "options": [
                "أيوه، أي فرحة بالمدح معناها إن النية مش كويسة",
                "لأ، ممكن أفرح بشكل طبيعي، وأحرص إن هدفي يكون رضا ربنا",
                "أيوه، ولازم أبطل أعمل أي خير"
        ],
        "correct_option_index": 1,
        "explanation": "فهم الإخلاص دون إثارة الشك في النية."
},
{
        "id": 100118,
        "quiz_id": 1001,
        "question_text": "ماما طلبت منك تساعدها وإنت بتلعب. تعمل إيه؟",
        "points": 2,
        "options": [
                "اكمل لعب",
                "ترد باحترام وتساعدها، أو تتفق معاها على وقت قريب لو الموقف يسمح",
                "تتجاهلها تمامًا"
        ],
        "correct_option_index": 1,
        "explanation": "تطبيق البر وتنظيم الوقت."
},
{
        "id": 100119,
        "quiz_id": 1001,
        "question_text": "أصحابك طلبوا منك تشارك في تحدٍّ على الإنترنت مش متأكد إنه آمن. تعمل إيه؟",
        "points": 2,
        "options": [
                "تشارك فورًا",
                "تعمل عكسهم لمجرد إنك مختلف",
                "تتوقف وتفكر، وتسأل بابا وماما أو معلمي قبل المشاركة"
        ],
        "correct_option_index": 2,
        "explanation": "تطبيق التفكير قبل التقليد."
},
{
        "id": 100120,
        "quiz_id": 1001,
        "question_text": "زعقت لأخوك وبعدها اكتشفت إنك غلطان. تعمل إيه؟",
        "points": 2,
        "options": [
                "تتظاهر إن مفيش حاجة حصلت",
                "تعتذر وتحاول تصلّح الموقف",
                "تلومه حتى لو الغلط منك"
        ],
        "correct_option_index": 1,
        "explanation": "B) تعتذر وتحاول تصلّح الموقف."
},
{
        "id": 100201,
        "quiz_id": 1002,
        "question_text": "يعني إيه النية؟",
        "points": 2,
        "options": [
                "كلام بنقوله للناس بعد ما نخلص العمل",
                "النتيجة اللي بنحصل عليها بعد العمل",
                "القصد اللي في قلبنا وإحنا بنعمل الحاجة"
        ],
        "correct_option_index": 2,
        "explanation": "فهم معنى النية بطريقة بسيطة."
},
{
        "id": 100202,
        "quiz_id": 1002,
        "question_text": "ليه ممكن يختلف أجر شخصين عمِلوا نفس العمل؟",
        "points": 2,
        "options": [
                "لأن قصدهما ونيتهما قد يختلفان",
                "لأن الشخص الأطول يحصل دائمًا على أجر أكبر",
                "لأن كل شخص يعمل العمل نفسه يحصل بالضرورة على الأجر نفسه"
        ],
        "correct_option_index": 0,
        "explanation": "إدراك أثر النية في أجر الأعمال."
},
{
        "id": 100203,
        "quiz_id": 1002,
        "question_text": "لو صاحبك عمل خيرًا، هل تقدر تحكم إنه عمله علشان الناس تمدحه؟",
        "points": 2,
        "options": [
                "أيوه، لأننا نقدر نعرف كل اللي في القلوب",
                "أيوه، لأن أي شخص يعمل الخير أمام الناس يكون مرائيًا",
                "لأ، ما نقدرش نجزم بنيته من غير ما نعرف حقيقة قصده"
        ],
        "correct_option_index": 2,
        "explanation": "فهم أن النيات لا يجوز الحكم عليها اعتمادًا على المظاهر وحدها."
},
{
        "id": 100204,
        "quiz_id": 1002,
        "question_text": "صاحبك مش فاهم مسألة في المذاكرة وطلب منك تشرحها له. إيه التصرف المناسب؟",
        "points": 2,
        "options": [
                "أرفض علشان يفضل أقل مني",
                "أشرح له بشرط إنه يشكرني قدام الفصل",
                "أشرح له علشان أساعده وربنا يديني ثواب مساعدته"
        ],
        "correct_option_index": 2,
        "explanation": "تطبيق النية الصالحة في مساعدة الآخرين."
},
{
        "id": 100205,
        "quiz_id": 1002,
        "question_text": "قال ولد: «طالما نيتي كويسة، ينفع أعمل أي حاجة». إيه الرد الصحيح؟",
        "points": 2,
        "options": [
                "لأ، النية الطيبة لا تجعل التصرف الخطأ صحيحًا",
                "أيوه، النية الطيبة تسمح لنا نعمل أي حاجة",
                "أيوه، بشرط إن محدش يشوفنا"
        ],
        "correct_option_index": 0,
        "explanation": "تصحيح الاعتقاد بأن النية تبرر كل تصرف."
},
{
        "id": 100206,
        "quiz_id": 1002,
        "question_text": "كم عدد أركان الإيمان؟",
        "points": 2,
        "options": [
                "ستة أركان",
                "خمسة أركان",
                "ثلاثة أركان"
        ],
        "correct_option_index": 0,
        "explanation": "التعرف على عدد أركان الإيمان."
},
{
        "id": 100207,
        "quiz_id": 1002,
        "question_text": "ما تعريف الإحسان الذي علّمنا إياه النبي ﷺ؟",
        "points": 2,
        "options": [
                "أن نفعل كل شيء حتى يمدحنا الناس",
                "أن نرى الله بأعيننا",
                "أن نعبد الله كأننا نراه، فإن لم نكن نراه فإنه يرانا"
        ],
        "correct_option_index": 2,
        "explanation": "فهم التعريف النبوي للإحسان."
},
{
        "id": 100208,
        "quiz_id": 1002,
        "question_text": "تدربتَ جيدًا لمسابقة، لكنك لم تفز. ما التصرف الذي يجمع بين الإيمان بالقدر والأخذ بالأسباب؟",
        "points": 2,
        "options": [
                "أتعلم من التجربة، وأحاول مرة أخرى، وأرضى بقدر الله",
                "أتوقف عن المحاولة لأنني لن أفوز أبدًا",
                "أغضب من كل من فاز"
        ],
        "correct_option_index": 0,
        "explanation": "الربط بين الإيمان بالقدر والسعي وعدم الاستسلام."
},
{
        "id": 100209,
        "quiz_id": 1002,
        "question_text": "ظهر أمامك محتوى غير مناسب على الموبايل وأنت وحدك. ماذا تفعل؟",
        "points": 2,
        "options": [
                "أشاهده لأن مفيش حد شايفني",
                "أرسله لأصدقائي",
                "أوقفه فورًا وأتجاوزه، لأن الله يراني"
        ],
        "correct_option_index": 2,
        "explanation": "تطبيق الإحسان في استخدام الأجهزة الإلكترونية."
},
{
        "id": 100210,
        "quiz_id": 1002,
        "question_text": "وصل إليك ملف إجابات امتحان بالخطأ قبل الامتحان. ما التصرف الصحيح؟",
        "points": 2,
        "options": [
                "أنقل الإجابات حتى لو لم يرني المعلم",
                "لا أستخدمه للغش، وأبلغ المعلم أو المسؤول عنه",
                "أرسل الإجابات إلى جميع زملائي"
        ],
        "correct_option_index": 1,
        "explanation": "تطبيق الأمانة في المواقف التي لا توجد فيها رقابة بشرية مباشرة."
},
{
        "id": 100211,
        "quiz_id": 1002,
        "question_text": "ماذا نتعلم من صيام رمضان؟",
        "points": 2,
        "options": [
                "أن نغضب إذا شعرنا بالجوع",
                "أن نتدرب على الصبر وطاعة الله وضبط النفس",
                "أن نتوقف عن مساعدة الآخرين"
        ],
        "correct_option_index": 1,
        "explanation": "ربط الصيام بالصبر وضبط النفس."
},
{
        "id": 100212,
        "quiz_id": 1002,
        "question_text": "نسيت الصلاة ثم تذكرتها. هل الأفضل أن أستسلم وأترك بقية الصلوات؟",
        "points": 2,
        "options": [
                "لا، أرجع إلى الصواب وأصلى الصلاة التي فاتتني، وأحافظ على بقية صلواتي",
                "نعم، لأن الخطأ لا يمكن إصلاحه",
                "نعم، حتى لا أشعر بالذنب"
        ],
        "correct_option_index": 0,
        "explanation": "تعلم الرجوع إلى الله دون يأس أو استسلام."
},
{
        "id": 100213,
        "quiz_id": 1002,
        "question_text": "ما معنى الرزق؟",
        "points": 2,
        "options": [
                "الرزق هو المال فقط",
                "الرزق هو الألعاب والهدايا فقط",
                "الرزق يشمل المال، ومن نعم الله علينا أيضًا الصحة والعلم والقدرات والفرص النافعة"
        ],
        "correct_option_index": 2,
        "explanation": "توسيع فهم النعم دون الخلط بينها وبين ألفاظ الحديث نفسها."
},
{
        "id": 100214,
        "quiz_id": 1002,
        "question_text": "إذا كان الله يعلم ما سيحدث لنا، فهل نتوقف عن المذاكرة والعمل؟",
        "points": 2,
        "options": [
                "نعم، لأن كل شيء مقدّر",
                "نعم، وننتظر أن تتحقق أمنياتنا وحدها",
                "لا، بل نبذل جهدنا ونأخذ بالأسباب وندعو الله"
        ],
        "correct_option_index": 2,
        "explanation": "فهم أن الإيمان بالقدر لا يعني ترك العمل."
},
{
        "id": 100215,
        "quiz_id": 1002,
        "question_text": "صديقك يمتلك موبايل أغلى من موبايلك. ما الفكرة الأصح؟",
        "points": 2,
        "options": [
                "صديقي أفضل مني لأنه يمتلك موبايل أغلى",
                "قيمة الإنسان لا تُقاس بسعر موبايله، ويمكنني تقدير ما عندي والسعي لما أحتاجه",
                "يجب أن أشتري هاتفًا مثله حتى أحافظ على قيمتي"
        ],
        "correct_option_index": 1,
        "explanation": "الفصل بين قيمة الإنسان وممتلكاته."
},
{
        "id": 100216,
        "quiz_id": 1002,
        "question_text": "أنت تلعب مع أصحابك، وحان وقت الصلاة. ماذا تفعل؟",
        "points": 2,
        "options": [
                "أرتب وقتي وأذهب لأداء الصلاة في وقتها، ثم أعود للعب",
                "أستمر في اللعب حتى يخرج وقت الصلاة",
                "أغضب من أصحابي لأنهم يلعبون"
        ],
        "correct_option_index": 0,
        "explanation": "تطبيق المحافظة على الصلاة وتنظيم الوقت."
},
{
        "id": 100217,
        "quiz_id": 1002,
        "question_text": "فريقك يمتلك أدوات أقل من فريق آخر. ما التفكير الذي يساعدك على التقدّم؟",
        "points": 2,
        "options": [
                "لا فائدة من المحاولة",
                "نعرف ما نملكه من مهارات، ونتعاون، ونبحث عن الأدوات التي نحتاجها",
                "ننتظر حتى تصبح إمكانياتنا مثل إمكانياتهم تمامًا"
        ],
        "correct_option_index": 1,
        "explanation": "الجمع بين استثمار المتاح والسعي لتحسين الإمكانيات."
},
{
        "id": 100218,
        "quiz_id": 1002,
        "question_text": "لماذا لا ينبغي أن نحكم على حياة شخص كاملة من الصور التي ينشرها؟",
        "points": 2,
        "options": [
                "لأن كل ما يُنشر على الإنترنت كذب",
                "لأن الصور لا تحمل أي معلومات مفيدة",
                "لأن الصور تعرض جزءًا من الحياة، ولا تكشف بالضرورة كل ظروفها"
        ],
        "correct_option_index": 2,
        "explanation": "التفكير النقدي في المقارنة الرقمية."
},
{
        "id": 100219,
        "quiz_id": 1002,
        "question_text": "رأيت لعبة عند صديقك وتمنيت أن تمتلك مثلها، وشعرت بالضيق. ماذا تفعل؟",
        "points": 2,
        "options": [
                "ألوم نفسي لأنني تمنيت شيئًا عند غيري",
                "أطلب منه ألا يستخدم لعبته أمامي",
                "ألاحظ شعوري، وأتذكر نعمًا عندي، وأتحدث مع أهلي باحترام إذا كنت أحتاج اللعبة"
        ],
        "correct_option_index": 2,
        "explanation": "التعامل المتزن مع مشاعر المقارنة."
},
{
        "id": 100220,
        "quiz_id": 1002,
        "question_text": "قال أحدهم: «أنا راضٍ بما عندي، لذلك لن أتعلم أو أطلب أي مساعدة». ما التصحيح؟",
        "points": 2,
        "options": [
                "الرضا يعني أن أشكر الله وأسعى وأطلب المساعدة عند الحاجة",
                "الرضا يعني ألا أتعلم شيئًا جديدًا",
                "الرضا يعني ألا تكون لديّ أهداف"
        ],
        "correct_option_index": 0,
        "explanation": "تصحيح الخلط بين الرضا والتواكل."
},
{
        "id": 100301,
        "quiz_id": 1003,
        "question_text": "ما المقصود بالتجويد اصطلاحًا؟",
        "points": 2,
        "options": [
                "قراءة القرآن بسرعة",
                "إعطاء الحروف حقها ومستحقها عند تلاوة القرآن",
                "رفع الصوت بالقراءة",
                "حفظ القرآن دون مراجعة"
        ],
        "correct_option_index": 1,
        "explanation": "ب"
},
{
        "id": 100302,
        "quiz_id": 1003,
        "question_text": "ما المقصود باللحن في قراءة القرآن؟",
        "points": 2,
        "options": [
                "تحسين الصوت بالقرآن",
                "الوقف عند نهاية الآية",
                "الخطأ في قراءة القرآن",
                "تكرار الآية للتدريب"
        ],
        "correct_option_index": 2,
        "explanation": "ج"
},
{
        "id": 100303,
        "quiz_id": 1003,
        "question_text": "ما الفرق بين اللحن الجلي واللحن الخفي؟",
        "points": 2,
        "options": [
                "الجلي خطأ ظاهر، والخفي خطأ أدق يتعلق بأداء التلاوة والتجويد",
                "الجلي في السور الطويلة والخفي في القصيرة",
                "لا يوجد فرق بينهما",
                "الجلي في الحفظ والخفي في المراجعة"
        ],
        "correct_option_index": 0,
        "explanation": "أ"
},
{
        "id": 100304,
        "quiz_id": 1003,
        "question_text": "ما الدلالة التعليمية من المقارنة بين «عَسَى» و«عَصَى»؟",
        "points": 2,
        "options": [
                "أن السين والصاد حرف واحد",
                "أن الكلمتين لهما المعنى نفسه",
                "أن تغيير حركة الكلمة لا يؤثر في معناها",
                "أن استبدال حرف بآخر قد يؤدي إلى اختلاف المعنى"
        ],
        "correct_option_index": 3,
        "explanation": "د"
},
{
        "id": 100305,
        "quiz_id": 1003,
        "question_text": "إذا اكتشفت أنك تخطئ في نطق حرف أثناء قراءة القرآن، فما التصرف الأفضل؟",
        "points": 2,
        "options": [
                "تتجاهل الخطأ وتكمل به",
                "تستمع للنطق الصحيح وتتدرب عليه وتطلب التصحيح من معلم متقن",
                "تتجنب الكلمات الصعبة",
                "تقرأ بسرعة أكبر"
        ],
        "correct_option_index": 1,
        "explanation": "ب"
},
{
        "id": 100306,
        "quiz_id": 1003,
        "question_text": "ما الأشكال الأساسية للنون التي تناولناها في الحلقة؟",
        "points": 2,
        "options": [
                "نون متحركة، ونون ساكنة، ونون مشددة",
                "نون طويلة ونون قصيرة",
                "نون في أول الكلمة ونون في آخرها فقط",
                "نون مكتوبة ونون غير منطوقة"
        ],
        "correct_option_index": 0,
        "explanation": "أ"
},
{
        "id": 100307,
        "quiz_id": 1003,
        "question_text": "ما العلامات التي تدل على التنوين؟",
        "points": 2,
        "options": [
                "الفتحة والضمة والكسرة المفردة",
                "الشدة والسكون",
                "الفتحة والشدة فقط",
                "فتحتان وضمتان وكسرتان"
        ],
        "correct_option_index": 3,
        "explanation": "د"
},
{
        "id": 100308,
        "quiz_id": 1003,
        "question_text": "ما أحكام النون الساكنة والتنوين الأربعة؟",
        "points": 2,
        "options": [
                "المد والوقف والابتداء والوصل",
                "الإظهار والإدغام والإقلاب والإخفاء",
                "التفخيم والترقيق والقلقلة واللين",
                "الفتح والضم والكسر والسكون"
        ],
        "correct_option_index": 1,
        "explanation": "ب"
},
{
        "id": 100309,
        "quiz_id": 1003,
        "question_text": "إذا وجدنا نونًا ساكنة أو تنوينًا، فكيف نحدد الحكم التجويدي؟",
        "points": 2,
        "options": [
                "ننظر إلى عدد حروف الكلمة",
                "نحدد أول حرف في السورة",
                "ننظر إلى الحرف الذي يأتي بعد النون الساكنة أو التنوين",
                "نحدد موضع الكلمة في الصفحة"
        ],
        "correct_option_index": 2,
        "explanation": "ج"
},
{
        "id": 100310,
        "quiz_id": 1003,
        "question_text": "ما الفرق بين النون الساكنة والتنوين؟",
        "points": 2,
        "options": [
                "لا يوجد أي فرق بينهما",
                "النون الساكنة لا تُنطق، والتنوين يُنطق",
                "التنوين يكون في أول الكلمة فقط",
                "يتشابهان في صوت النون الساكنة عند النطق، لكنهما يختلفان في الكتابة والموضع"
        ],
        "correct_option_index": 3,
        "explanation": "د"
},
{
        "id": 100311,
        "quiz_id": 1003,
        "question_text": "ما المقصود بالإظهار الحلقي؟",
        "points": 2,
        "options": [
                "نطق النون الساكنة أو التنوين بوضوح عند مجيء أحد حروف الإظهار",
                "إدخال النون في الحرف الذي بعدها",
                "تحويل النون إلى ميم",
                "إخفاء صوت النون تمامًا"
        ],
        "correct_option_index": 0,
        "explanation": "أ"
},
{
        "id": 100312,
        "quiz_id": 1003,
        "question_text": "ما حروف الإظهار الحلقي الستة؟",
        "points": 2,
        "options": [
                "ي، ر، م، ل، و، ن",
                "ء، هـ، ع، ح، غ، خ",
                "ب، م، ف، و، ن، ي",
                "ق، ط، ب، ج، د، ك"
        ],
        "correct_option_index": 1,
        "explanation": "ب"
},
{
        "id": 100313,
        "quiz_id": 1003,
        "question_text": "لماذا سُمّي الإظهار الحلقي بهذا الاسم؟",
        "points": 2,
        "options": [
                "لأن النون تُكتب في الحلق",
                "لأن الحكم يُقرأ بصوت مرتفع",
                "لأن حروفه تخرج من الحلق",
                "لأن النون تُمد ست حركات"
        ],
        "correct_option_index": 2,
        "explanation": "ج"
},
{
        "id": 100314,
        "quiz_id": 1003,
        "question_text": "في قوله تعالى «أَنْعَمْتَ»، ما سبب الإظهار الحلقي؟",
        "points": 2,
        "options": [
                "لأن بعد النون الساكنة حرف الميم",
                "لأن بعد النون الساكنة حرف التاء",
                "لأن الكلمة تحتوي على مد",
                "لأن بعد النون الساكنة حرف العين، وهو من حروف الإظهار"
        ],
        "correct_option_index": 3,
        "explanation": "د"
},
{
        "id": 100315,
        "quiz_id": 1003,
        "question_text": "في المثال «عَلِيمٌ حَكِيمٌ»، ما الحكم التجويدي عند وصل التنوين بحرف الحاء؟",
        "points": 2,
        "options": [
                "الإظهار الحلقي",
                "الإدغام",
                "الإقلاب",
                "الإخفاء"
        ],
        "correct_option_index": 0,
        "explanation": "أ"
},
{
        "id": 100316,
        "quiz_id": 1003,
        "question_text": "ما المقصود بالإدغام؟",
        "points": 2,
        "options": [
                "إظهار النون بوضوح في كل الحالات",
                "إدخال النون الساكنة أو التنوين في الحرف التالي وفق شروط الإدغام",
                "حذف الحرف التالي للنون",
                "تغيير الكلمة إلى كلمة أخرى"
        ],
        "correct_option_index": 1,
        "explanation": "ب"
},
{
        "id": 100317,
        "quiz_id": 1003,
        "question_text": "ما حروف الإدغام الستة؟",
        "points": 2,
        "options": [
                "ء، هـ، ع، ح، غ، خ",
                "ي، ر، م، ل، و، ن",
                "ص، ذ، ث، ك، ج، ش",
                "ب، م، ف، و، ن، ي"
        ],
        "correct_option_index": 1,
        "explanation": "ب — يجمعها لفظ «يرملون»."
},
{
        "id": 100318,
        "quiz_id": 1003,
        "question_text": "ما الفرق بين الإدغام بغنة والإدغام بغير غنة؟",
        "points": 2,
        "options": [
                "الإدغام كله يكون بغير غنة",
                "الإدغام بغنة مع اللام والراء",
                "الإدغام بغنة مع الياء والنون والميم والواو، وبغير غنة مع اللام والراء",
                "لا يوجد فرق بين النوعين"
        ],
        "correct_option_index": 2,
        "explanation": "ج"
},
{
        "id": 100319,
        "quiz_id": 1003,
        "question_text": "في قوله تعالى «مَنْ يَعْمَلْ»، ما حكم النون الساكنة؟",
        "points": 2,
        "options": [
                "إظهار حلقي",
                "إدغام بغنة",
                "إقلاب",
                "إدغام بغير غنة"
        ],
        "correct_option_index": 1,
        "explanation": "ب"
},
{
        "id": 100320,
        "quiz_id": 1003,
        "question_text": "لماذا لا ندغم النون الساكنة في الياء داخل كلمة «دُنْيَا»؟",
        "points": 2,
        "options": [
                "لأن الكلمة لا تحتوي على نون ساكنة",
                "لأن الإدغام يكون مع اللام والراء فقط",
                "لأنها من مواضع الإظهار المطلق، فلا تُدغم النون في الياء داخل الكلمة",
                "لأن حكمها الإقلاب"
        ],
        "correct_option_index": 2,
        "explanation": "ج"
}
    ];

    let DB = DEFAULT_DB;
    if (!DB.quizzes) DB.quizzes = DEFAULT_QUIZZES;
    if (!DB.quiz_questions) DB.quiz_questions = DEFAULT_QUIZ_QUESTIONS;
    if (!DB.quiz_submissions) DB.quiz_submissions = [];
    let dbFetchPromise = null;

    async function ensureDbLoaded() {
        if (DB && DB.students && DB.students.length >= 50) {
            return DB;
        }

        if (dbFetchPromise) {
            return await dbFetchPromise;
        }

        dbFetchPromise = (async () => {
            try {
                const isFrontendDir = (typeof window !== 'undefined' && window.location && window.location.pathname.includes('/frontend/'));
                const candidatePaths = isFrontendDir 
                    ? ['../js/db_seed.json', 'js/db_seed.json', '/js/db_seed.json', 'frontend/js/db_seed.json']
                    : ['js/db_seed.json', '../js/db_seed.json', '/js/db_seed.json', 'frontend/js/db_seed.json'];
                const fetchFn = (typeof realFetch === 'function' && realFetch) ? realFetch : window.fetch;
                
                for (const p of candidatePaths) {
                    try {
                        const res = await fetchFn(p + '?v=20260913_seed15');
                        if (res && res.ok) {
                            const data = await res.json();
                            if (data && data.students && data.students.length > 0) {
                                DB = data;
                                if (data.group_meet_links && typeof window !== 'undefined') {
                                    window.GROUP_MEET_LINKS = Object.assign({}, data.group_meet_links, window.GROUP_MEET_LINKS || {});
                                }
                                console.log('[Mock DB] Loaded ' + DB.students.length + ' students into memory from ' + p);
                                return DB;
                            }
                        }
                    } catch(innerE) {}
                }
            } catch(e) {
                console.warn('[Mock DB] Failed to load db_seed.json:', e);
            }
            return DB;
        })();

        return await dbFetchPromise;
    }

    function initDb() {
        ensureDbLoaded();
    }

    function saveDb() {}

    initDb();

    function jsonResponse(data, status = 200) {
        return new Response(JSON.stringify(data), {
            status: status,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    async function handleMock(url, options = {}) {
        await ensureDbLoaded();

        const dbUsers = (DB && DB.users) ? DB.users : DEFAULT_DB.users;
        const dbStudents = (DB && DB.students) ? DB.students : DEFAULT_DB.students;
        const dbTeachers = (DB && DB.teachers) ? DB.teachers : DEFAULT_DB.teachers;
        const dbEnrollments = (DB && DB.enrollments) ? DB.enrollments : DEFAULT_DB.enrollments;
        const dbCourses = (DB && DB.courses) ? DB.courses : DEFAULT_DB.courses;
        const dbLectures = (DB && DB.lectures) ? DB.lectures : DEFAULT_DB.lectures;
        const dbTickets = (DB && DB.support_tickets) ? DB.support_tickets : DEFAULT_DB.support_tickets;
        const dbQuizzes = (DB && DB.quiz_submissions) ? DB.quiz_submissions : DEFAULT_DB.quiz_submissions;
        const dbNotifs = (DB && DB.notifications) ? DB.notifications : DEFAULT_DB.notifications;
        const dbPayments = (DB && DB.payments) ? DB.payments : DEFAULT_DB.payments;
        const dbAttendance = (DB && DB.attendance) ? DB.attendance : DEFAULT_DB.attendance;

        const method = (options.method || 'GET').toUpperCase();
        let body = {};
        if (options.body) {
            try {
                body = typeof options.body === 'string' ? JSON.parse(options.body) : options.body;
            } catch(e) { body = {}; }
        }
        
        // Universal path normalizer: strips domain, query string, and preserves /api/...
        let path = url;
        const apiIdx = path.indexOf('/api/');
        if (apiIdx !== -1) {
            path = path.substring(apiIdx).split('?')[0];
        } else {
            path = path.split('?')[0];
        }

        // 0. AUTH: Login
        if (path === '/api/auth/login' && method === 'POST') {
            let uInput = (body.username || '').trim().toLowerCase();
            let pInput = (body.password || '').trim();
            const expRole = body.expected_role;

            let user = dbUsers.find(u => 
                (u.username && u.username.toLowerCase() === uInput) || 
                (u.email && u.email.toLowerCase() === uInput) ||
                (u.phone && u.phone === uInput) ||
                ((uInput === 'mounir' || uInput === 'admin') && u.role === 'admin' && !u.is_read_only) ||
                ((uInput === 'mounirview' || uInput === 'supervisorview' || uInput === 'view') && u.username && u.username.toLowerCase() === 'mounirview')
            );

            if (!user) {
                const s = dbStudents.find(st => 
                    (st.student_code && st.student_code.toLowerCase() === uInput) ||
                    (st.phone && st.phone === uInput)
                );
                if (s) {
                    user = dbUsers.find(u => u.role === 'student' && u.related_id === s.id);
                }
            }

            if (!user) {
                const t = dbTeachers.find(tch => 
                    (tch.email && tch.email.toLowerCase() === uInput) ||
                    (tch.phone && tch.phone === uInput)
                );
                if (t) {
                    user = dbUsers.find(u => u.role === 'teacher' && u.related_id === t.id);
                }
            }

            if (!user) {
                return jsonResponse({ detail: "اسم المستخدم غير موجود، يرجى التأكد وإعادة المحاولة." }, 401);
            }

            if (user.role === 'admin') {
                if (!pInput || user.password_hash !== pInput) {
                    return jsonResponse({ detail: "اسم المستخدم أو كلمة المرور غير صحيحة" }, 401);
                }
            } else if (pInput && user.password_hash !== pInput && pInput !== '123456') {
                return jsonResponse({ detail: "كلمة المرور غير صحيحة، يرجى كتابة كلمة المرور المحددة بالشيت." }, 401);
            }

            if (expRole && user.role !== expRole) {
                return jsonResponse({ detail: "هذا الحساب غير مصرح له بالدخول كـ (" + expRole + ")" }, 403);
            }

            const token = 'token_' + user.role + '_' + user.id + '_' + Math.random().toString(36).substring(2, 10);
            const stObj = (user.role === 'student') ? (
                dbStudents.find(st => st.id === user.related_id) || 
                dbStudents.find(st => st.student_code === user.username) || 
                dbStudents.find(st => st.student_code && st.student_code.toLowerCase() === (user.username || '').toLowerCase()) || 
                {}
            ) : {};
            return jsonResponse({
                success: true,
                token: token,
                user: {
                    id: user.id,
                    username: user.username,
                    full_name: stObj.name || user.full_name || user.username,
                    role: user.role,
                    is_read_only: !!(user.is_read_only || (user.username && user.username.toLowerCase().includes('view'))),
                    related_id: stObj.id || user.related_id,
                    student_id: user.role === 'student' ? (stObj.id || user.related_id) : null,
                    teacher_id: user.role === 'teacher' ? user.related_id : null,
                    parent_name: stObj.parent_name || 'ولي أمر الطالب',
                    parent_phone: stObj.parent_phone || stObj.phone || 'غير مسجل',
                    phone: stObj.phone || stObj.parent_phone || 'غير مسجل',
                    group_id: stObj.group_id || 'G182',
                    age: stObj.age || 10,
                    account_status: stObj.account_status || 'نشط'
                }
            });
        }

        // 0. AUTH: Register Student
        if (path === '/api/auth/register-student' && method === 'POST') {
            const uInput = (body.username || '').trim().toLowerCase();
            if ((DB.users || []).some(u => u.username.toLowerCase() === uInput)) {
                return jsonResponse({ detail: 'اسم المستخدم مسجل مسبقاً، اختر اسماً آخر.' }, 400);
            }

            const studentCode = 'MNR-2026-' + Math.random().toString(36).substring(2, 6).toUpperCase();
            const newStudent = {
                id: DB.students.length + 1,
                name: body.name,
                student_code: studentCode,
                age: body.age || 12,
                phone: body.phone,
                parent_name: body.parent_name,
                parent_phone: body.parent_phone,
                qr_code: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=' + studentCode,
                created_at: new Date().toISOString()
            };
            DB.students.push(newStudent);

            const newUser = {
                id: DB.users.length + 1,
                username: body.username,
                password_hash: body.password,
                role: 'student',
                related_id: newStudent.id,
                full_name: body.name,
                email: body.username + '@student.monir.edu.eg',
                phone: body.phone,
                status: 'active',
                created_at: new Date().toISOString()
            };
            DB.users.push(newUser);

            const newEnr = {
                id: DB.enrollments.length + 1,
                student_id: newStudent.id,
                course_name: body.course_name || 'كتالوج الشباب 2.0',
                teacher_id: 1,
                unlocked_blocks: 1,
                total_lectures_unlocked: 4,
                renewal_count: 0,
                remaining_credits: 4,
                excuse_count: 0,
                max_allowed_excuses: 1,
                current_surah: 'سورة الملك - البداية',
                status: 'active',
                enrolled_at: new Date().toISOString()
            };
            DB.enrollments.push(newEnr);

            saveDb();

            const token = 'token_student_' + newUser.id + '_' + Math.random().toString(36).substring(2, 10);
            return jsonResponse({
                success: true,
                message: 'تم إنشاء حسابك وتسجيلك بنجاح!',
                token: token,
                user: {
                    id: newUser.id,
                    username: newUser.username,
                    full_name: newUser.full_name,
                    role: 'student',
                    related_id: newStudent.id,
                    student_id: newStudent.id,
                    student_code: studentCode
                }
            });
        }

        // 0. AUTH: Database Export / Backup
        if (path === '/api/admin/db/export') {
            return jsonResponse({
                success: true,
                database: DB
            });
        }

        // 0. AUTH: Database Restore
        if (path === '/api/admin/db/restore' && method === 'POST') {
            if (body && body.database) {
                DB = Object.assign(DB, body.database);
                saveDb();
                return jsonResponse({
                    success: true,
                    message: 'تمت استعادة قاعدة البيانات بنجاح وتحديث كافة السجلات!'
                });
            }
            return jsonResponse({ success: false, detail: 'بيانات غير صالحة' }, 400);
        }

        // 1. Admin Overview
        if (path === '/api/admin/overview') {
            const courses = DB.courses || [];
            const students = DB.students || [];
            const lectures = DB.lectures || [];
            const teachers = DB.teachers || [];
            const tickets = DB.support_tickets || [];
            const attendance = DB.attendance || [];
            const payments = DB.payments || [];
            return jsonResponse({
                available_courses: courses.map(c => c.name),
                courses_list: courses,
                selected_course: 'all',
                total_students: students.length > 0 ? students.length : 753,
                total_active_lectures: lectures.length,
                teachers: teachers,
                open_tickets_count: tickets.filter(t => t.status === 'open').length,
                students: students,
                lectures: lectures,
                attendance_logs: attendance.map(a => {
                    const s = students.find(st => st.id === a.student_id);
                    const l = lectures.find(lec => lec.id === a.lecture_id);
                    return { ...a, student_name: s ? s.name : '', lecture_title: l ? l.title : '' };
                }),
                payments: payments.map(p => {
                    const s = students.find(st => st.id === p.student_id);
                    return { ...p, student_name: s ? s.name : '' };
                })
            });
        }

        // 2. Courses Analytics
        if (path === '/api/courses/analytics') {
            const res = DB.courses.map(c => {
                const enrs = DB.enrollments.filter(e => e.course_name === c.name);
                const stList = enrs.map(e => {
                    const s = DB.students.find(st => st.id === e.student_id);
                    return s ? { id: s.id, name: s.name, age: s.age, status: e.status || s.status } : null;
                }).filter(Boolean);
                const ages = stList.map(s => s.age).filter(Boolean);
                const avgAge = ages.length ? Math.round((ages.reduce((a,b)=>a+b,0) / ages.length) * 10) / 10 : 0;
                const cap = c.max_capacity || 6;
                const vac = Math.max(0, cap - stList.length);
                return {
                    course_name: c.name,
                    track_name: c.track_name,
                    target_age: c.target_age,
                    min_age: c.min_age || 10,
                    max_age: c.max_age || 18,
                    max_capacity: cap,
                    default_duration_minutes: c.default_duration_minutes || 60,
                    enrolled_count: stList.length,
                    enrolled_ages: ages,
                    average_age: avgAge,
                    vacant_seats: vac,
                    is_incomplete: vac > 0,
                    students: stList
                };
            });
            return jsonResponse(res);
        }

        // 3. Teachers Payroll
        if (path === '/api/admin/teachers/payroll') {
            const list = DB.teachers.map(t => {
                const rate = t.rate_per_session || 150;
                const courses = DB.courses.filter(c => c.teacher_id === t.id).map(c => c.name);
                const compCount = 2;
                const totalEarned = compCount * rate;
                const payouts = DB.teacher_payouts.filter(p => p.teacher_id === t.id);
                const totalPaid = payouts.reduce((sum, p) => sum + (p.amount || 0), 0);
                const due = Math.max(0, totalEarned - totalPaid);
                return {
                    teacher_id: t.id,
                    name: t.name,
                    specialty: t.specialty,
                    phone: t.phone,
                    rate_per_session: rate,
                    rate_per_private_session: t.rate_per_private_session || 80,
                    completed_sessions: compCount,
                    total_earned: totalEarned,
                    total_paid: totalPaid,
                    balance_due: due,
                    courses_supervised: courses,
                    payouts_history: payouts
                };
            });
            return jsonResponse({
                teachers_payroll: list,
                summary: {
                    total_earned_all: list.reduce((a,b)=>a+b.total_earned,0),
                    total_paid_all: list.reduce((a,b)=>a+b.total_paid,0),
                    total_balance_due: list.reduce((a,b)=>a+b.balance_due,0),
                    total_sessions_completed: list.reduce((a,b)=>a+b.completed_sessions,0)
                }
            });
        }

        // 4. Performance Report
        if (path === '/api/admin/teachers/performance-report') {
            const res = DB.teachers.map(t => {
                const courses = DB.courses.filter(c => c.teacher_id === t.id).map(c => c.name);
                const enrs = DB.enrollments.filter(e => courses.includes(e.course_name));
                const dropouts = enrs.filter(e => e.status === 'expired' || e.remaining_credits === 0).length;
                const late = t.late_count || (t.id === 2 ? 1 : 0);
                const canc = t.cancellation_count || (t.id === 3 ? 1 : 0);
                const score = Math.max(50, 100 - (canc * 10 + late * 5 + dropouts * 10));
                return {
                    teacher_id: t.id,
                    name: t.name,
                    specialty: t.specialty,
                    phone: t.phone,
                    total_assigned_students: enrs.length,
                    dropouts_count: dropouts,
                    dropout_rate_pct: enrs.length ? Math.round((dropouts/enrs.length)*100) : 0,
                    late_starts_count: late,
                    cancellations_count: canc,
                    postponed_lectures_count: 0,
                    commitment_score: score,
                    supervised_courses: courses
                };
            });
            return jsonResponse(res);
        }

        // ── Students List ─────────────────────
        if (path === '/api/students' && method === 'GET') {
            await ensureDbLoaded();
            return jsonResponse(DB.students || []);
        }

        // ── Bulk Students List (for Bulk Manager) ─────────────────────
        if (path === '/api/admin/students' && method === 'GET') {
            await ensureDbLoaded();
            const students = (DB.students || []).map(s => {
                const enrs = (DB.enrollments || []).filter(e => e.student_id === s.id);
                const enr  = enrs[0] || {};
                const teacher = enr.teacher_id
                    ? (DB.teachers || []).find(t => t.id === enr.teacher_id)
                    : null;
                const actStatus = s.account_status || (s.status === 'inactive' || s.status === 'موقوف' ? 'موقوف' : 'نشط');
                const isInactive = actStatus === 'موقوف' || s.status === 'inactive' || s.status === 'موقوف';
                return {
                    id:                s.id,
                    name:              s.name || '',
                    student_code:      s.student_code || '',
                    age:               s.age || 0,
                    phone:             s.phone || '',
                    parent_name:       s.parent_name || '',
                    parent_phone:      s.parent_phone || '',
                    group_id:          s.group_id || s.qr_code || enr.group_id || '—',
                    status:            isInactive ? 'inactive' : 'active',
                    account_status:    actStatus,
                    remaining_credits: s.remaining_credits !== undefined ? s.remaining_credits : (enr.remaining_credits || 0),
                    teacher_id:        s.teacher_id || enr.teacher_id || (teacher ? teacher.id : null),
                    teacher_name:      s.teacher_name || (teacher ? teacher.name : '—'),
                    subscription_days: s.subscription_days || enr.subscription_days || '—',
                    lecture_time:      s.lecture_time || enr.lecture_time || '—'
                };
            });
            return jsonResponse({ students, total: students.length });
        }

        // ── Bulk Student Update (PATCH single) ────────────────────────
        if (path.startsWith('/api/admin/students/') && method === 'PATCH') {
            const sid = parseInt(path.split('/').pop());
            const s = (DB.students || []).find(s => s.id === sid);
            if (s) {
                if (body.status)            s.status            = body.status;
                if (body.qr_code)           s.qr_code           = body.qr_code;
                if (body.group_id)          s.qr_code           = body.group_id;
                if (body.subscription_days) s.subscription_days = body.subscription_days;
                if (body.lecture_time)      s.lecture_time      = body.lecture_time;
                if (body.session_duration)  s.session_duration  = body.session_duration;
                // Update enrollment
                const enr = (DB.enrollments || []).find(e => e.student_id === sid);
                if (enr) {
                    if (body.remaining_credits !== undefined) enr.remaining_credits = body.remaining_credits;
                    if (body.teacher_id  !== undefined)       enr.teacher_id        = body.teacher_id;
                    if (body.subscription_days)              enr.subscription_days = body.subscription_days;
                    if (body.lecture_time)                   enr.lecture_time      = body.lecture_time;
                    if (body.session_duration)               enr.session_duration  = body.session_duration;
                    if (body.group_id)                       enr.group_id          = body.group_id;
                }
            }
            return jsonResponse({ ok: true, message: 'تم التحديث بنجاح' });
        }

        // 5. Students Status Summary
        if (path === '/api/admin/students/status-summary') {

            const list = DB.students.map(s => {
                const enrs = DB.enrollments.filter(e => e.student_id === s.id);
                const sStatus = String(s.status || s.account_status || '').toLowerCase().trim();
                const isInactive = ['inactive', 'غير نشط', 'موقوف', 'frozen', 'paused', 'stopped', 'expired'].includes(sStatus);
                const enrInactive = enrs.some(e => {
                    const es = String(e.status || '').toLowerCase().trim();
                    return ['expired', 'frozen', 'inactive', 'موقوف', 'غير نشط', 'paused', 'stopped'].includes(es) || e.remaining_credits === 0;
                });
                const isExpired = isInactive || enrInactive;
                const parentPhone = s.parent_phone || s.phone || '01000000000';
                const cleanPhone = parentPhone.replace(/[^\d+]/g, '');
                const waPhone = cleanPhone.startsWith('0') ? ('2' + cleanPhone) : cleanPhone;
                const wa = 'https://wa.me/' + waPhone + '?text=' + encodeURIComponent('السلام عليكم ورحمة الله أستاذ ' + (s.parent_name || 'ولي الأمر') + '. نود الاطمئنان على الطالب البطل ' + s.name + ' في أكاديمية منير، وحرصاً على استمرار تميزه يسعدنا تيسير تجديد الاشتراك ومتابعة الحصص القادمة.');
                return {
                    id: s.id,
                    name: s.name,
                    student_code: s.student_code,
                    age: s.age,
                    parent_name: s.parent_name || ('ولي أمر ' + s.name),
                    parent_phone: parentPhone,
                    status: isExpired ? 'expired' : 'active',
                    enrollments: enrs,
                    courses_str: enrs.map(e => e.course_name).join(', ') || 'القرآن الكريم',
                    whatsapp_reactivation_url: wa
                };
            });
            const expired = list.filter(s => s.status !== 'active');
            return jsonResponse({
                summary: {
                    total_students: list.length,
                    active_count: list.length - expired.length,
                    expired_count: expired.length,
                    dropout_count: 0,
                    total_paused: expired.length,
                    retention_rate: Math.round(((list.length - expired.length)/list.length)*100)
                },
                students: list
            });
        }

        // 6. Teacher Dashboard
        const teacherMatch = path.match(/\/api\/teacher\/(\d+)\/dashboard/);
        if (teacherMatch) {
            const tid = parseInt(teacherMatch[1]);
            const teacher = DB.teachers.find(t => t.id === tid) || DB.teachers[0];
            const assignedCourses = DB.courses.filter(c => c.teacher_id === teacher.id).map(c => c.name);
            const enrs = DB.enrollments.filter(e => e.teacher_id === teacher.id || assignedCourses.includes(e.course_name));
            const stList = enrs.map(e => {
                const s = DB.students.find(st => st.id === e.student_id);
                if (!s) return null;
                return {
                    student_id: s.id,
                    name: s.name,
                    student_code: s.student_code,
                    age: s.age,
                    course_name: e.course_name,
                    current_surah: e.current_surah,
                    current_aya: e.current_aya || 1,
                    remaining_credits: e.remaining_credits,
                    total_credits_purchased: 4,
                    excuse_count: e.excuse_count || 0
                };
            }).filter(Boolean);

            const rate = teacher.rate_per_session || 150;
            const payouts = DB.teacher_payouts.filter(p => p.teacher_id === teacher.id);
            const totalPaid = payouts.reduce((sum, p) => sum + (p.amount || 0), 0);
            const compCount = 2;
            const earned = compCount * rate;
            const due = Math.max(0, earned - totalPaid);

            return jsonResponse({
                teacher_id: teacher.id,
                teacher_name: teacher.name,
                email: teacher.email,
                phone: teacher.phone,
                specialty: teacher.specialty,
                assigned_courses: assignedCourses.length ? assignedCourses : ['مسار القرآن الكريم والتدبر'],
                total_students: stList.length,
                students: stList,
                financials: {
                    rate_per_session: rate,
                    completed_sessions: compCount,
                    total_earned: earned,
                    total_paid: totalPaid,
                    balance_due: due,
                    recent_payouts: payouts
                },
                payroll: {
                    rate_per_session: rate,
                    completed_sessions: compCount,
                    total_earned: earned,
                    total_paid: totalPaid,
                    balance_due: due,
                    payouts_history: payouts
                }
            });
        }

        // 6b. Teacher Groups View (/api/teacher/<id>/groups)
        const teacherGroupsMatch = path.match(/\/api\/teacher\/(\d+)\/groups/);
        if (teacherGroupsMatch) {
            const tid = parseInt(teacherGroupsMatch[1]);
            const teacher = DB.teachers.find(t => t.id === tid) || DB.teachers[0];

            let groupScheds = {}, studentScheds = {};
            try {
                if (typeof localStorage !== 'undefined') {
                    groupScheds = JSON.parse(localStorage.getItem('monir_group_schedules') || '{}');
                    studentScheds = JSON.parse(localStorage.getItem('monir_student_schedules') || '{}');
                }
            } catch(e) {}

            // Get all students enrolled with this teacher
            const enrs = DB.enrollments.filter(e => e.teacher_id === tid);
            
            // Group students by group_id (stored in qr_code field or enrollment group_id)
            const groupsMap = {};
            enrs.forEach(e => {
                const s = DB.students.find(st => st.id === e.student_id);
                let rawGid = (e.group_id || '').toString().trim();
                if (!rawGid && s.qr_code && !s.qr_code.includes('http') && !s.qr_code.includes('/') && s.qr_code.length < 25) {
                    rawGid = s.qr_code;
                }
                if (!rawGid) {
                    if (s.student_code) {
                        const parts = s.student_code.split('-');
                        rawGid = 'G-' + (parts.length > 1 ? parts[parts.length - 1] : s.student_code);
                    } else {
                        rawGid = 'G000';
                    }
                }
                const gid = rawGid;
                
                const sOv = studentScheds[s.id] || {};
                const gOv = groupScheds[gid] || {};

                const subDays = sOv.subscription_days || e.subscription_days || s.subscription_days || gOv.subscription_days || '';
                const lecTime = sOv.lecture_time || e.lecture_time || s.lecture_time || gOv.lecture_time || '';
                const sesDur  = sOv.session_duration || e.session_duration || s.session_duration || gOv.session_duration || '';

                if (!groupsMap[gid]) {
                    const meetUrl = (typeof window !== 'undefined' && window.getGroupMeetUrl)
                        ? window.getGroupMeetUrl(gid, tid || teacher.name)
                        : ((DB.group_meet_links && DB.group_meet_links[gid]) || ('https://meet.google.com/mnr-' + gid.toLowerCase().replace(/[^a-z0-9]/g, '')));
                    groupsMap[gid] = {
                        group_id: gid,
                        group_name: e.course_name || gid,
                        subscription_days: subDays,
                        lecture_time: lecTime,
                        session_duration: sesDur,
                        teacher_id: tid,
                        teacher_name: teacher.name,
                        google_meet_url: meetUrl,
                        students: []
                    };
                }
                if (!groupsMap[gid].subscription_days && subDays) groupsMap[gid].subscription_days = subDays;
                if (!groupsMap[gid].lecture_time && lecTime) groupsMap[gid].lecture_time = lecTime;
                if (!groupsMap[gid].session_duration && sesDur) groupsMap[gid].session_duration = sesDur;

                // Teacher view: student name & educational progress
                groupsMap[gid].students.push({
                    id: s.id,
                    student_id: s.id,
                    name: s.name,
                    student_name: s.name,
                    student_code: s.student_code,
                    age: s.age,
                    course_name: e.course_name,
                    group_id: gid,
                    subscription_days: subDays,
                    lecture_time: lecTime,
                    session_duration: sesDur,
                    remaining_credits: e.remaining_credits,
                    excuse_count: e.excuse_count || 0,
                    max_allowed_excuses: e.max_allowed_excuses || 1,
                    current_surah: e.current_surah,
                    current_aya: e.current_aya || 1,
                    present_count: e.present_count || 0,
                    status: (s.status === 'inactive' || s.account_status === 'موقوف' || e.status === 'inactive' || e.status === 'موقوف') ? 'inactive' : 'active',
                    account_status: (s.status === 'inactive' || s.account_status === 'موقوف' || e.status === 'inactive' || e.status === 'موقوف') ? 'موقوف' : 'نشط',
                    // Parent phone and billing details kept hidden
                });
            });

            const groups = Object.values(groupsMap).sort((a, b) => a.group_id.localeCompare(b.group_id));
            return jsonResponse({
                teacher_id: tid,
                teacher_name: teacher.name,
                total_groups: groups.length,
                total_students: enrs.length,
                groups: groups
            });
        }

        // 6c. Admin Groups View (/api/admin/groups)
        if (path === '/api/admin/groups') {
            const groupsMap = {};
            DB.students.forEach(s => {
                const enrs = DB.enrollments.filter(e => e.student_id === s.id);
                const gid = s.qr_code || 'G000';
                if (!gid) return;
                if (!groupsMap[gid]) {
                    const enr0 = enrs[0] || {};
                    const teacher = DB.teachers.find(t => t.id === enr0.teacher_id);
                    groupsMap[gid] = {
                        group_id: gid,
                        group_name: enr0.course_name || gid,
                        teacher_name: teacher ? teacher.name : '',
                        teacher_id: enr0.teacher_id || null,
                        students: []
                    };
                }
                groupsMap[gid].students.push({
                    id: s.id,
                    name: s.name,  // Admin sees full name
                    student_code: s.student_code,
                    age: s.age,
                    phone: s.phone,
                    parent_phone: s.parent_phone,
                    status: s.status,
                    remaining_credits: (DB.enrollments.find(e => e.student_id === s.id) || {}).remaining_credits || 0
                });
            });
            const groups = Object.values(groupsMap).sort((a, b) => a.group_id.localeCompare(b.group_id));
            return jsonResponse({ total_groups: groups.length, groups: groups });
        }

        // 6d. Rate student (/api/teacher/<tid>/student/<sid>/rate)
        const rateMatch = path.match(/\/api\/teacher\/(\d+)\/student\/(\d+)\/rate/);
        if (rateMatch && method === 'POST') {
            const sid = parseInt(rateMatch[2]);
            const enr = DB.enrollments.find(e => e.student_id === sid);
            if (enr) enr.rating = body.rating;
            return jsonResponse({ success: true, message: 'تم تقييم الطالب بنجاح!' });
        }

        // 7. Student Dashboard
        const studentMatch = path.match(/\/api\/student\/(\d+)\/dashboard/);
        if (studentMatch) {
            const sid = parseInt(studentMatch[1]);
            const student = DB.students.find(s => s.id === sid) || DB.students.find(s => s.student_code === ('ST' + String(sid).padStart(4, '0'))) || { id: sid, name: "طالب الأكاديمية", student_code: "ST" + String(sid).padStart(4, '0') };
            const enr = DB.enrollments.find(e => e.student_id === student.id) || DB.enrollments[0];
            const course = DB.courses.find(c => c.name === (enr ? enr.course_name : '')) || DB.courses[0];
            const teacher = DB.teachers.find(t => t.id === (enr ? enr.teacher_id : 1)) || DB.teachers[0];
            const lecs = DB.lectures.filter(l => l.course_name === (course ? course.name : ''));

            return jsonResponse({
                student: student,
                enrollment: enr,
                course: course,
                teacher: { name: teacher.name, specialty: teacher.specialty, email: teacher.email },
                lectures: lecs,
                attendance_stats: { total_attended: 2, total_lectures: 4, attendance_rate: 100 }
            });
        }

        // 7c. Student Course Lectures (/api/student/<id>/courses/<name>/lectures)
        const studentCourseLecMatch = path.match(/\/api\/student\/([^\/]+)\/courses\/([^\/]+)\/lectures/);
        if (studentCourseLecMatch) {
            const rawId = studentCourseLecMatch[1];
            const sid = parseInt(rawId);
            const cName = decodeURIComponent(studentCourseLecMatch[2]);
            const studentsList = (DB && DB.students) ? DB.students : [];
            const student = studentsList.find(s => s.id === sid || s.student_code === rawId || (s.student_code && s.student_code.toLowerCase() === rawId.toLowerCase()));
            const realSid = student ? student.id : sid;

            const enrollmentsList = (DB && DB.enrollments) ? DB.enrollments : [];
            const enr = enrollmentsList.find(e => e.student_id === realSid && e.course_name === cName) 
                     || enrollmentsList.find(e => e.student_id === realSid)
                     || { unlocked_blocks: 1, total_lectures_unlocked: 4, remaining_credits: 4, renewal_count: 0, current_surah: '' };
            const lecs = (DB && DB.lectures) ? DB.lectures.filter(l => l.course_name === cName) : [];
            const rc = (enr.remaining_credits !== undefined) ? enr.remaining_credits : 0;
            const totalUnlocked = (rc > 0) ? (enr.total_lectures_unlocked || rc) : 0;
            return jsonResponse({
                course_name: cName,
                total_lectures_unlocked: totalUnlocked,
                unlocked_blocks: (rc > 0) ? (enr.unlocked_blocks || Math.ceil(totalUnlocked / 4)) : 0,
                renewal_count: enr.renewal_count || 0,
                remaining_credits: rc,
                current_surah: enr.current_surah || '',
                excuse_count: enr.excuse_count || 0,
                needs_renewal: (rc <= 1),
                lectures: lecs.map(l => ({
                    ...l,
                    is_unlocked: (rc > 0 && l.lecture_number <= totalUnlocked),
                    attendance: { status: (l.lecture_number <= 2 ? 'present' : 'not_recorded'), duration_minutes: 60 }
                }))
            });
        }

        // 7d. Admin Save Lecture / Drive Links (/api/admin/lectures/save)
        if (path === '/api/admin/lectures/save' && method === 'POST') {
            const lecData = body ? JSON.parse(body) : {};
            if (lecData.id) {
                const idx = DB.lectures.findIndex(l => l.id === lecData.id);
                if (idx >= 0) {
                    DB.lectures[idx] = { ...DB.lectures[idx], ...lecData };
                } else {
                    DB.lectures.push(lecData);
                }
            } else {
                const newId = Math.max(...DB.lectures.map(l => l.id || 0), 0) + 1;
                lecData.id = newId;
                DB.lectures.push(lecData);
            }
            saveDb();
            return jsonResponse({ success: true, message: 'تم حفظ المحاضرة بنجاح', lecture: lecData });
        }

        // 7b. Single Student Info (/api/student/<id>)
        const studentInfoMatch = path.match(/\/api\/student\/([^\/]+)$/);
        if (studentInfoMatch) {
            await ensureDbLoaded();
            const rawId = studentInfoMatch[1];
            const sid = parseInt(rawId);
            const studentsList = (DB && DB.students) ? DB.students : [];
            let student = studentsList.find(s => 
                s.student_code && s.student_code.toLowerCase() === rawId.toLowerCase()
            ) || (!isNaN(sid) ? studentsList.find(s => s.id === sid) : null);

            if (!student) {
                const uStr = localStorage.getItem('monir_current_user');
                if (uStr) {
                    try {
                        const u = JSON.parse(uStr);
                        if (u.student_code) student = studentsList.find(s => s.student_code && s.student_code.toLowerCase() === u.student_code.toLowerCase());
                        if (!student && u.username) student = studentsList.find(s => s.student_code && s.student_code.toLowerCase() === u.username.toLowerCase());
                        if (!student && u.student_id) student = studentsList.find(s => s.id === u.student_id);
                    } catch(e) {}
                }
            }

            const realSid = student ? student.id : (isNaN(sid) ? 1 : sid);
            const enrollmentsList = (DB && DB.enrollments) ? DB.enrollments : [];
            
            // البحث عن enrollments بالـ student.id أو بالـ student_code
            let enrs = [];
            if (student) {
                // محاولة المطابقة بالـ id
                enrs = enrollmentsList.filter(e => e.student_id === student.id);
                // إذا لم نجد، نحاول بالـ student_code
                if (!enrs.length && student.student_code) {
                    enrs = enrollmentsList.filter(e => 
                        e.student_code === student.student_code ||
                        String(e.student_id) === String(student.student_code).replace('ST', '').replace(/^0+/, '')
                    );
                }
                // إذا لم نجد بعد، نحاول بالـ sequential index في الـ students list
                if (!enrs.length) {
                    const studentsList2 = (DB && DB.students) ? DB.students : [];
                    const seqIdx = studentsList2.findIndex(s => s.id === student.id || s.student_code === student.student_code);
                    if (seqIdx >= 0) {
                        const seqId = seqIdx + 1;
                        enrs = enrollmentsList.filter(e => e.student_id === seqId);
                    }
                }
            }

            if (!enrs.length) {
                // الـ fallback يستخدم remaining_credits من بيانات الطالب نفسه إن وُجد
                const defCredits = (student && student.remaining_credits !== undefined) ? student.remaining_credits : 12;
                enrs = [{
                    course_name: student && student.group_id ? (student.group_id === "G182" ? "الاثنين 8" : "الاثنين 8") : "الاثنين 8",
                    group_id: student ? student.group_id : "G182",
                    teacher_name: "محمود حماد",
                    unlocked_blocks: Math.ceil(defCredits / 4),
                    total_lectures_unlocked: defCredits,
                    remaining_credits: defCredits,
                    renewal_count: 0,
                    subscription_days: "الاثنين",
                    lecture_time: "8:00 مساءً",
                    account_status: student ? (student.account_status || "نشط") : "نشط",
                    status: "active"
                }];
            }

            enrs = enrs.map(e => {
                const gId = e.group_id || (student && student.group_id) || 'G182';
                const meetUrl = (typeof window !== 'undefined' && window.getGroupMeetUrl)
                    ? window.getGroupMeetUrl(gId, e.teacher_name || e.teacher_id)
                    : ((DB.group_meet_links && DB.group_meet_links[gId]) || ('https://meet.google.com/mnr-' + gId.toLowerCase().replace(/[^a-z0-9]/g, '')));
                return {
                    ...e,
                    google_meet_url: meetUrl
                };
            });

            const stGroup = (student && student.group_id) || (enrs[0] && enrs[0].group_id) || 'G182';
            const teacherIdOrName = (enrs[0] && (enrs[0].teacher_name || enrs[0].teacher_id)) || (student && (student.teacher_name || student.teacher_id));
            const stMeet = (typeof window !== 'undefined' && window.getGroupMeetUrl) ? window.getGroupMeetUrl(stGroup, teacherIdOrName) : 'https://meet.google.com';
            if (student) student.google_meet_url = stMeet;

            return jsonResponse({
                student: student || { id: realSid, name: "طالب الأكاديمية", student_code: rawId, phone: "غير مسجل", parent_name: "ولي أمر الطالب", parent_phone: "غير مسجل", group_id: "G182", account_status: "نشط", google_meet_url: stMeet },
                enrolled_courses: enrs,
                enrolled_courses_count: enrs.length,
                unread_notifications: 0
            });
        }

        // 8. Support Tickets
        if (path === '/api/admin/support/tickets') {
            return jsonResponse(DB.support_tickets || []);
        }

        const studentTicketsMatch = path.match(/^\/api\/student\/([^\/]+)\/support\/tickets$/);
        if (studentTicketsMatch) {
            const rawSid = studentTicketsMatch[1];
            const allTickets = DB.support_tickets || [];
            const filtered = allTickets.filter(t => String(t.student_id) === String(rawSid) || String(t.student_code || '').toLowerCase() === String(rawSid).toLowerCase());
            return jsonResponse(filtered);
        }

        // 9. Quizzes & Weekly Assessments API
        if (path === '/api/quizzes' && method === 'GET') {
            const quizzes = (DB.quizzes && DB.quizzes.length) ? DB.quizzes : DEFAULT_QUIZZES;
            return jsonResponse(quizzes);
        }

        const quizDetailMatch = path.match(/\/api\/quizzes\/(\d+)$/);
        if (quizDetailMatch && method === 'GET') {
            const qId = parseInt(quizDetailMatch[1]);
            const quizzes = (DB.quizzes && DB.quizzes.length) ? DB.quizzes : DEFAULT_QUIZZES;
            const questions = (DB.quiz_questions && DB.quiz_questions.length) ? DB.quiz_questions : DEFAULT_QUIZ_QUESTIONS;
            const quiz = quizzes.find(q => q.id === qId) || quizzes[0];
            const qList = questions.filter(q => q.quiz_id === qId);
            return jsonResponse({ quiz, questions: qList });
        }

        const quizSubmitMatch = path.match(/\/api\/quizzes\/(\d+)\/submit$/);
        if (quizSubmitMatch && method === 'POST') {
            const qId = parseInt(quizSubmitMatch[1]);
            const questions = (DB.quiz_questions && DB.quiz_questions.length) ? DB.quiz_questions : DEFAULT_QUIZ_QUESTIONS;
            const qList = questions.filter(q => q.quiz_id === qId);
            const userAnswers = body.answers || {};

            let totalPoints = body.total_points !== undefined ? body.total_points : 0;
            let earnedPoints = body.score !== undefined ? body.score : 0;
            if (qList.length > 0 && body.score === undefined) {
                totalPoints = 0;
                earnedPoints = 0;
                qList.forEach(q => {
                    const pts = q.points || 2;
                    totalPoints += pts;
                    if (userAnswers[q.id] !== undefined && parseInt(userAnswers[q.id]) === q.correct_option_index) {
                        earnedPoints += pts;
                    }
                });
            }
            if (totalPoints === 0) totalPoints = 40;
            const percentage = body.percentage !== undefined ? body.percentage : Math.round((earnedPoints / totalPoints) * 100);

            if (!DB.quiz_submissions) DB.quiz_submissions = [];
            const subRecord = {
                id: DB.quiz_submissions.length + 1,
                quiz_id: qId,
                student_id: body.student_id || 1,
                student_code: body.student_code || 'st0419',
                student_name: body.student_name || 'طالب الأكاديمية',
                track_name: body.track_name || 'أحكام التجويد',
                quiz_title: body.quiz_title || 'امتحان الشهر الأول',
                score: earnedPoints,
                total_points: totalPoints,
                percentage: percentage,
                answers: userAnswers,
                submitted_at: body.submitted_at || new Date().toISOString()
            };
            DB.quiz_submissions.unshift(subRecord);
            saveDb();
            return jsonResponse({ success: true, submission: subRecord });
        }

        if (path === '/api/admin/quizzes/submissions' && method === 'GET') {
            return jsonResponse(DB.quiz_submissions || []);
        }

        if (path === '/api/admin/quizzes/create' && method === 'POST') {
            if (!DB.quizzes) DB.quizzes = [...DEFAULT_QUIZZES];
            if (!DB.quiz_questions) DB.quiz_questions = [...DEFAULT_QUIZ_QUESTIONS];

            const newQId = 100 + DB.quizzes.length + 1;
            const newQuiz = {
                id: newQId,
                course_name: body.course_name || "مسار القرآن الكريم والتدبر",
                title: body.title,
                description: typeof body.description === 'string' ? body.description : JSON.stringify(body.description || {}),
                total_questions: body.questions ? body.questions.length : 3,
                passing_score: body.passing_score || 70
            };
            DB.quizzes.push(newQuiz);

            if (body.questions && Array.isArray(body.questions)) {
                body.questions.forEach((q, idx) => {
                    DB.quiz_questions.push({
                        id: 200 + DB.quiz_questions.length + 1,
                        quiz_id: newQId,
                        question_text: q.question_text,
                        points: q.points || 5,
                        options: q.options || [],
                        correct_option_index: q.correct_option_index !== undefined ? q.correct_option_index : 0
                    });
                });
            }
            saveDb();
            return jsonResponse({ success: true, quiz: newQuiz });
        }

        if (path.startsWith('/api/student/') && path.endsWith('/quizzes')) {
            const parts = path.split('/');
            const stId = parts[3];
            const subs = (DB.quiz_submissions || []).filter(s => 
                String(s.student_id) === String(stId) || 
                String(s.student_code || '').toLowerCase() === String(stId).toLowerCase()
            );
            return jsonResponse(subs);
        }

        // 10. Notifications
        if (path.startsWith('/api/student/') && path.endsWith('/notifications')) {
            return jsonResponse(DB.notifications);
        }

        // Actions: Settle Teacher Payout
        if (method === 'POST' && path.includes('/settle')) {
            const tid = parseInt(path.split('/')[4]);
            const newPayout = {
                id: DB.teacher_payouts.length + 1,
                teacher_id: tid,
                amount: body.amount || 500,
                sessions_count: body.sessions_count || 3,
                period_month: body.period_month || '2026-09',
                status: 'paid',
                payment_method: body.payment_method || 'instapay',
                reference_number: body.reference_number || ('TXN-' + Math.random().toString(36).substring(2,8).toUpperCase()),
                payment_date: new Date().toISOString().split('T')[0],
                notes: body.notes || 'تسوية معتمدة'
            };
            DB.teacher_payouts.unshift(newPayout);
            saveDb();
            return jsonResponse({ success: true, message: 'تم تسجيل وصرف مستحقات المعلم بنجاح!', payout: newPayout });
        }

        // Action: Update limits
        if (method === 'POST' && path.includes('/update-limits')) {
            return jsonResponse({ success: true, message: 'تم تحديث سعة ومحددات المجموعة بنجاح في النظام!' });
        }

        // Action: Lecture duration
        if (method === 'POST' && path.includes('/duration')) {
            return jsonResponse({ success: true, message: 'تم تحديث مدة المحاضرة بنجاح!' });
        }

        // Action: Quran record session
        if (method === 'POST' && path === '/api/quran/record-session') {
            const todayStr = new Date().toISOString().split('T')[0];
            if (!DB.attendance) DB.attendance = [];

            // Duplicate attendance/absence lock: prevent recording twice for the same student on the same date
            const alreadyRecorded = DB.attendance.some(a => 
                String(a.student_id) === String(body.student_id) && 
                (a.joined_at || '').startsWith(todayStr)
            );
            if (alreadyRecorded) {
                return jsonResponse({
                    success: false,
                    message: 'تم رصد حالة هذا الطالب مسبقاً لهذا اليوم، ولا يمكن تكرار تسجيل الحضور أو الغياب لنفس اليوم منعاً لأي خصم مكرر.'
                }, 400);
            }

            const enr = (DB.enrollments || []).find(e => String(e.student_id) === String(body.student_id));
            if (enr) {
                if (body.session_status === 'present') {
                    enr.remaining_credits = Math.max(0, (enr.remaining_credits || 4) - 1);
                    enr.present_count = (enr.present_count || 0) + 1;
                } else if (body.session_status === 'excused') {
                    enr.excuse_count = (enr.excuse_count || 0) + 1;
                } else if (body.session_status === 'absent') {
                    enr.remaining_credits = Math.max(0, (enr.remaining_credits || 4) - 1);
                    enr.absent_count = (enr.absent_count || 0) + 1;
                }
            }

            DB.attendance.push({
                id: DB.attendance.length + 1,
                student_id: body.student_id,
                teacher_id: body.teacher_id,
                status: body.session_status,
                joined_at: new Date().toISOString()
            });

            saveDb();
            return jsonResponse({
                success: true,
                message: 'تم تسجيل الجلسة بنجاح.',
                remaining_credits: enr ? enr.remaining_credits : 3
            });
        }

        // Action: Quran update surah
        if (method === 'POST' && path === '/api/quran/update-surah') {
            const enr = DB.enrollments.find(e => e.student_id === body.student_id);
            if (enr) {
                enr.current_surah = body.surah_name;
                enr.current_aya = body.aya_number;
            }
            saveDb();
            return jsonResponse({ success: true, message: 'تم تحديث موضع التلاوة والحفظ بنجاح!' });
        }

        // Action: Support ticket submit
        if (method === 'POST' && path === '/api/support/tickets') {
            if (!DB.support_tickets) DB.support_tickets = [];
            const newT = {
                id: DB.support_tickets.length + 1,
                student_id: body.student_id,
                student_code: body.student_code || '',
                student_name: body.student_name || 'طالب الأكاديمية',
                course_name: body.course_name || 'مسار القرآن الكريم والتدبر',
                category: body.category || 'عام',
                subject: body.subject,
                message: body.message,
                status: 'open',
                created_at: new Date().toISOString()
            };
            DB.support_tickets.unshift(newT);
            saveDb();
            return jsonResponse({ success: true, message: 'تم استلام تذكرتك بنجاح وجاري المتابعة من فريق الدعم.', ticket_id: newT.id, ticket: newT });
        }

        // Action: Paymob Checkout
        if (method === 'POST' && path === '/api/paymob/checkout') {
            const txId = 'PAYMOB-' + Math.random().toString(36).substring(2, 10).toUpperCase();
            const receiptNo = 'REC-2026-' + Math.random().toString(36).substring(2, 8).toUpperCase();
            return jsonResponse({
                success: true,
                transaction_id: txId,
                receipt_number: receiptNo,
                course_name: body.course_name,
                package_id: body.package_id,
                package_name: body.package_name,
                package_type: body.package_type,
                credits_to_add: body.credits_to_add || 4,
                amount: body.amount || 400,
                currency: 'EGP'
            });
        }

        // Action: Paymob Webhook
        if (method === 'POST' && path === '/api/paymob/webhook') {
            const txId = body.transaction_id || ('PAYMOB-' + Math.random().toString(36).substring(2, 10).toUpperCase());
            const receiptNo = body.receipt_number || ('REC-2026-' + Math.random().toString(36).substring(2, 8).toUpperCase());
            const studentId = body.student_id;
            const courseName = body.course_name;
            const creditsToAdd = body.credits_to_add || 4;
            const amount = body.amount || 400;
            const packageName = body.package_name || 'باقة تجديد الاشتراك';

            if (DB && DB.enrollments) {
                const enr = DB.enrollments.find(e => (!studentId || e.student_id === studentId) && (!courseName || e.course_name === courseName));
                if (enr) {
                    enr.remaining_credits = (enr.remaining_credits || 0) + creditsToAdd;
                    enr.total_lectures_unlocked = (enr.total_lectures_unlocked || 0) + creditsToAdd;
                    enr.renewal_count = (enr.renewal_count || 0) + 1;
                }
            }

            const receipt = {
                receipt_number: receiptNo,
                student_name: body.student_name || 'طالب الأكاديمية',
                student_code: body.student_code || 'MNR-STUDENT',
                course_name: courseName || 'مسار القرآن والعلوم الإسلامية',
                package_name: packageName,
                credits_added: creditsToAdd,
                amount: amount,
                created_at: new Date().toISOString()
            };

            saveDb();
            return jsonResponse({
                success: true,
                message: 'تم تأكيد السداد وتجديد الرصيد بنجاح',
                receipt: receipt
            });
        }

        return jsonResponse({ success: true, message: 'Mock OK' });
    }

    // Global fetch interceptor
    const isLocalhost = (typeof window !== 'undefined' && window.location) ? 
        (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') : false;

    if (typeof window !== 'undefined' && realFetch) {
        window.fetchStudentPortalApi = realFetch.bind(window);
        window.fetch = async function(resource, init) {
            const url = (typeof resource === 'string') ? resource : (resource && resource.url ? resource.url : '');
            
            if (url.includes('/api/')) {
                // If on GitHub Pages or static host, NEVER send to realFetch because it returns 405 Method Not Allowed
                if (!isLocalhost) {
                    return handleMock(url, init);
                }
                try {
                    const resp = await realFetch(resource, init);
                    if (resp && resp.ok) return resp;
                    return handleMock(url, init);
                } catch(e) {
                    return handleMock(url, init);
                }
            }
            return realFetch(resource, init);
        };
    }

})();
