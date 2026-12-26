<?php

$bad = 'مقدار :attribute درست نیست.';

return [
    'required' => ':attribute را وارد کن.', 'accepted' => 'بدون پذیرفتن :attribute نمی‌شود ادامه داد.', 'prohibited' => ':attribute را بعد از ساختن پروفایل نمی‌شود عوض کرد.',
    'max' => ['string' => ':attribute نباید بیشتر از :max حرف باشد.', 'array' => ':attribute نباید بیشتر از :max مورد باشد.', 'file' => 'حجم :attribute زیاد است.', 'numeric' => $bad],
    'min' => ['string' => ':attribute باید دست‌کم :min حرف باشد.', 'array' => 'دست‌کم :min مورد انتخاب کن.', 'file' => $bad, 'numeric' => $bad],
    'between' => ['numeric' => ':attribute باید بین :min و :max باشد.', 'string' => $bad, 'array' => $bad, 'file' => $bad],
    'gte' => ['numeric' => ':attribute باید دست‌کم :value باشد.', 'string' => $bad, 'array' => $bad, 'file' => $bad],
    'in' => $bad, 'uuid' => $bad, 'integer' => $bad, 'string' => $bad, 'boolean' => $bad, 'array' => $bad, 'distinct' => ':attribute تکراری است.', 'date_format' => $bad,
    'after' => $bad, 'before' => $bad, 'digits' => ':attribute باید :digits رقم باشد.', 'file' => $bad, 'uploaded' => 'فایل کامل نرسید. دوباره امتحان کن.', 'present' => $bad,
    'attributes' => ['identifier' => 'شماره‌ی موبایل یا ایمیل', 'code' => 'کد', 'name' => 'نام', 'birth_date' => 'تاریخ تولد', 'gender' => 'جنسیت', 'seeking' => 'اینکه با چه کسی می‌خواهی آشنا شوی',
        'intent' => 'هدف', 'city_id' => 'شهر', 'bio' => 'معرفی', 'job' => 'شغل', 'height' => 'قد', 'interests' => 'علاقه‌ها', 'prompts' => 'پرسش‌ها', 'prompts.*.answer' => 'جواب پرسش',
        'consent_terms' => 'قوانین', 'consent_sensitive' => 'رضایت پردازش داده‌های حساس', 'age_min' => 'کمترین سن', 'age_max' => 'بیشترین سن', 'photo' => 'عکس', 'selfie' => 'سلفی', 'image' => 'عکس',
        'body' => 'پیام', 'category' => 'دلیل گزارش', 'details' => 'توضیح'],
];
