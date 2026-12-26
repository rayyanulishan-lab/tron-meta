# KYC Verification System

ইউজাররা পরিচয়পত্রের ছবি জমা দেবে, অ্যাডমিন রিভিউ করে Approve/Reject করবে। KYC ছাড়া trade আর withdrawal বন্ধ থাকবে — deposit খোলা থাকবে।

## ইউজার সাইড

নতুন পেজ: **Profile → Verification (KYC)**

- ডকুমেন্ট টাইপ বেছে নেওয়া: NID / Passport / Driving License / Visa
- ছবি আপলোড:
  - NID ও Driving License → সামনের ছবি + পেছনের ছবি + সেলফি (মোট ৩টি)
  - Passport ও Visa → মূল পাতার ছবি + সেলফি (মোট ২টি)
- নাম, ডকুমেন্ট নম্বর, জন্মতারিখ, দেশ — এই তথ্যগুলো লিখতে হবে
- আপলোডের আগে পরিষ্কার নির্দেশনা দেখানো হবে: আলো ভালো থাকতে হবে, চার কোণা দেখা যেতে হবে, ঝাপসা/ফ্ল্যাশ-গ্লেয়ার চলবে না, সেলফিতে ডকুমেন্ট হাতে ধরা থাকতে হবে
- ফোন-ফ্রেন্ডলি: ক্যামেরা সরাসরি খুলবে (ব্যাক ক্যামেরা ডকুমেন্টে, ফ্রন্ট ক্যামেরা সেলফিতে), গ্যালারি থেকেও নেওয়া যাবে। HEIC/JPG/PNG সাপোর্ট, ব্রাউজারেই ছবি কমপ্রেস হবে যাতে ধীর নেটেও আপলোড হয়। প্রতিটি ছবির প্রিভিউ ও "আবার তুলুন" অপশন।
- স্ট্যাটাস দেখানো: Not submitted / Pending review / Verified / Rejected (রিজেক্ট হলে কারণসহ, আবার জমা দেওয়া যাবে)

## অ্যাক্সেস কন্ট্রোল

- Deposit → সবসময় খোলা
- AI Trade, Investment plan, Withdrawal → KYC Verified না হলে ব্লক, সাথে "Verify now" বাটন
- ব্লকিং শুধু স্ক্রিনে নয়, সার্ভারেও — verified না হলে ট্রেড/উইথড্র রিকোয়েস্ট সার্ভার রিজেক্ট করবে
- Dashboard ও Profile-এ ভেরিফিকেশন ব্যাজ / রিমাইন্ডার ব্যানার

## অ্যাডমিন সাইড

গোপন অ্যাডমিন প্যানেলে নতুন **KYC** ট্যাব:

- পেন্ডিং / অ্যাপ্রুভড / রিজেক্টেড লিস্ট, ইউজারের ইমেইল-নাম সহ
- প্রতিটি সাবমিশন খুলে ছবিগুলো বড় করে দেখা (জুম), সাথে লেখা তথ্য
- Approve অথবা Reject (কারণ লিখে) — সিদ্ধান্তের সাথে সাথেই ইউজারের স্ট্যাটাস আপডেট হবে ও অ্যাক্টিভিটি লগে যাবে

## Technical details

- **Storage**: private bucket `kyc-documents`, path `{user_id}/{submission_id}/{front|back|selfie}.jpg`. RLS: ইউজার শুধু নিজের ফোল্ডারে আপলোড/পড়তে পারবে; অ্যাডমিন প্যানেল service-role signed URL দিয়ে দেখবে।
- **Table** `kyc_submissions`: user_id, document_type, document_number, full_name, date_of_birth, country, front_path, back_path, selfie_path, status (pending/approved/rejected), rejection_reason, reviewed_at, reviewed_by, timestamps. RLS: own-row select/insert, pending থাকলে আর ইনসার্ট নয়; grants + updated_at trigger.
- **profiles**: `kyc_status` কলাম (unverified/pending/verified/rejected) — approve/reject-এ trigger দিয়ে সিঙ্ক।
- **Server enforcement**: `start-bot-trade`, `request-withdrawal`, `start-investment-plan` edge functions-এ kyc_status চেক; withdrawals/bot_trades ইনসার্ট RLS-এও verified শর্ত।
- **admin-api**: নতুন actions `kyc_list`, `kyc_detail` (signed URLs), `kyc_decide`।
- **Frontend**: `src/pages/KycVerification.tsx` + route, `useKycStatus` hook, ছবির জন্য `capture` attribute সহ input, canvas-এ রিসাইজ/কমপ্রেস (max ~1600px, JPEG), `AdminKyc.tsx` কম্পোনেন্ট ControlPanel-এ।
