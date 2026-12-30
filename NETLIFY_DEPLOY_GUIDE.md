# PlayDock — GitHub → Netlify Deploy Guide (বাংলা গাইড)

## ১. GitHub-এ পুশ করুন
- AI Studio চ্যাটে দেওয়া **GitHub** বাটনে ক্লিক করে আপনার GitHub রিপোজিটরিতে প্রজেক্টটি পুশ/সিঙ্ক করুন।

## ২. Netlify-এ Deploy করুন
1. [app.netlify.com](https://app.netlify.com) এ লগইন করুন।
2. **Add new site → Import an existing project → GitHub** সিলেক্ট করে আপনার রিপোজিটরি বেছে নিন।
3. `netlify.toml` ফাইলটি স্বয়ংক্রিয়ভাবে সব সেটিংস নিয়ে নেবে:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
4. **Deploy site** বাটনে ক্লিক করুন। কয়েক সেকেন্ডের মধ্যে আপনার পাবলিক URL (যেমন `https://playdock-games.netlify.app`) চালু হবে!

## ৩. Admin Google Login চালু রাখতে (অত্যন্ত জরুরি!)
আপনার Netlify ডোমেইনটি Firebase-এ যোগ না করলে লাইভ সাইটে Google Admin Login (`gameghor45@gmail.com`) কাজ করবে না:
1. [Firebase Console](https://console.firebase.google.com/project/gen-lang-client-0471985658/authentication/settings) খুলুন।
2. **Authentication → Settings → Authorized domains → Add domain**-এ গিয়ে আপনার Netlify ডোমেইনটি (যেমন `playdock-games.netlify.app`) যোগ করুন।

## ৪. অন্য ক্যাসিনো সাইটে গেম এম্বেড করুন (Demo ও Real Balance মোড)
1. আপনার নতুন Netlify সাইটের **`/?admin=1`** লিংকে গিয়ে Google দিয়ে লগইন করুন।
2. **API Keys** ট্যাবে গিয়ে **Published Public App URL** ঘরে আপনার Netlify URL (`https://playdock-games.netlify.app`) বসান।
3. নতুন **API Key** তৈরি করে জেনারেট হওয়া `<iframe>` কোডটি অন্য যেকোনো ক্যাসিনো সাইটে বসিয়ে দিন — এখন কোনো Google **403** এরর আসবে না!
4. **Real Balance মোড (`mode=real`) চালু রাখতে আলাদা Node সার্ভার লাগবে না:** `netlify/functions/embed-wallet.mjs` ফাংশনটি Netlify-তে স্বয়ংক্রিয়ভাবে `POST /api/embed/wallet` হ্যান্ডেল করবে এবং `firebase-applet-config.json` স্বয়ংক্রিয়ভাবে বান্ডেল হয়ে যাবে।
   - নিরাপত্তার জন্য অপারেটরের `callbackUrl` অবশ্যই **`https://`** হতে হবে।
   - ডেমো/ফ্রি প্লে মোডে (`mode=demo` বা `demo=1`) কোনো কলব্যাক যাবে না এবং **FREE PLAY** ব্যাজ দেখাবে।
   - চাইলে Netlify **Site configuration → Environment variables**-এ `FIREBASE_PROJECT_ID` এবং `FIREBASE_DATABASE_ID` সেট করে অন্য Firebase প্রজেক্টেও পয়েন্ট করা যাবে (সাধারণ ক্ষেত্রে প্রয়োজন নেই)।
