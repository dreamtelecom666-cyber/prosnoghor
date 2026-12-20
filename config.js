// প্রশ্নঘর সেটিংস
window.APP_CONFIG = {
  firebase: {
    apiKey: "AIzaSyDR0kMUptZPm0T5lvFUHQ8uARFoswxXiAg",
    authDomain: "prosnoghor-6e37d.firebaseapp.com",
    projectId: "prosnoghor-6e37d",
    storageBucket: "prosnoghor-6e37d.firebasestorage.app",
    messagingSenderId: "156408158657",
    appId: "1:156408158657:web:241d7f4556fbab0aebf740"
  },

  // অ্যাডমিন ইমেইল: এই ইমেইলে লগইন করলেই #admin পাতা খুলবে
  adminEmails: ['youbay001@gmail.com'],

  // reCAPTCHA Enterprise site key (পরে যোগ হবে)
  recaptchaSiteKey: '',

  // ডাউনলোডের পেমেন্ট। দাম ও পদ্ধতি সাইটের #admin পাতা থেকেও বদলানো যায়।
  payment: {
    number: '01301015751',   // বিকাশ/নগদ নম্বর
    mode: 'auto',            // 'auto' = আইডি দিলেই ডাউনলোড, 'approval' = আপনার অনুমোদনের পর
    perQuestion: 1,          // প্রতি প্রশ্ন (টাকা)
    minimum: 10,             // সর্বনিম্ন টাকা
    subjects: {}             // আলাদা দাম, যেমন { 'গণিত': 2 }
  }
  // সতর্কতা: Google AI Studio-র API key এই ফাইলে কখনো বসাবেন না।
};
