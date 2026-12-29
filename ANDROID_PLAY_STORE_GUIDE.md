# रास्ता रश (Rasta Rush) — Google Play Store & Android App Bundle (AAB) गाइड

यह प्रोजेक्ट अब **Android मोबाइल** के लिए पूरी तरह तैयार है — गेम का नाम (**रास्ता रश**), डिज़ाइन, आवाज़, लेवल सिस्टम, सिक्के और लोकल हाई-स्कोर सेविंग सब सुरक्षित हैं। साथ ही:
- **Safe Area Support**: Android नॉच, कैमरा कटआउट और जेस्चर बार से UI को सुरक्षित रखने के लिए `env(safe-area-inset-*)` जोड़ा गया है।
- **Auto-Pause**: जब कोई कॉल आए या ऐप बैकग्राउंड में जाए तो गेम अपने आप रुक (Pause) जाएगा।
- **Offline Ready**: गेम पूरी तरह डिवाइस पर चलता है और किसी सर्वर या API key की ज़रूरत नहीं है।
- **Capacitor Config & Manifest**: `capacitor.config.json` और `public/manifest.json` पहले से तैयार हैं।

---

## 1. प्रोजेक्ट फ़ाइल सूची (Source Code Structure)

- `index.html` — मुख्य HTML एंट्री, हिंदी टाइटल, मेटा टैग्स और आइकन लिंक
- `metadata.json` — ऐप का नाम (`रास्ता रश`) और विवरण
- `package.json` — डिपेंडेंसी और बिल्ड स्क्रिप्ट्स (`npm run build`)
- `tsconfig.json` — TypeScript कॉन्फ़िगरेशन
- `vite.config.ts` — Vite प्रोडक्शन बिल्ड सेटअप (`dist/` बनाता है)
- `capacitor.config.json` — Android पैकेज कॉन्फ़िगरेशन (`com.rastarush.game`)
- `public/manifest.json` — फुलस्क्रीन मोबाइल ऐप मेनिफ़ेस्ट
- `src/main.tsx` — React एंट्री पॉइंट
- `src/index.css` — Tailwind v4 स्टाइल्स, हिंदी फ़ॉन्ट्स और Safe Area यूटिलिटी
- `src/App.tsx` — पूरा गेम UI, HUD, टच/कीबोर्ड कंट्रोल, ऑटो-पॉज़ और ओवरले
- `src/game/types.ts` — गेम के TypeScript टाइप्स
- `src/game/storage.ts` — हाई-स्कोर, बेस्ट लेवल और साउंड सेटिंग (`localStorage`)
- `src/game/audio.ts` — Web Audio API साउंड इफ़ेक्ट्स (कूद, सिक्का, लेवल-अप, गेम ओवर)
- `src/game/themes.ts` — हर लेवल पर बदलने वाले सुबह से रात तक के रंग
- `src/game/engine.ts` — पूरा HTML5 Canvas गेम इंजन, एनिमेटेड धावक, गड्ढे, सिक्के और फ़िज़िक्स
- `src/assets/images/rasta_rush_icon_1798518386507.jpg` — ऐप आइकन इमेज

---

## 2. अपने कंप्यूटर पर प्रोजेक्ट लाकर Android बिल्ड तैयार करें

### ज़रूरी सॉफ्टवेयर
1. **Node.js** (v20 या नया)
2. **Android Studio** (नया वर्ज़न — इसमें Java/JDK और Android SDK अपने आप शामिल होते हैं)

### चरण 1: प्रोजेक्ट डाउनलोड करें
AI Studio से इस प्रोजेक्ट की फ़ाइलें **GitHub पर export** या **Download** करके अपने कंप्यूटर पर किसी फ़ोल्डर में खोलें।

### चरण 2: डिपेंडेंसी इंस्टॉल करें और वेब बिल्ड बनाएं
टर्मिनल (Command Prompt / Terminal) में उस फ़ोल्डर के अंदर चलाएं:

```bash
npm install
npm run build
```

इससे `dist/` फ़ोल्डर में गेम का पूरा प्रोडक्शन वर्ज़न बन जाएगा।

### चरण 3: Capacitor जोड़ें और Android प्रोजेक्ट बनाएं
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
```

> **टिप (ऐप आइकन और ओरिएंटेशन):**
> - अगर आप गेम को सिर्फ **Landscape** (आड़ा) रखना चाहते हैं, तो `android/app/src/main/AndroidManifest.xml` में `<activity>` टैग के अंदर यह जोड़ें:
>   `android:screenOrientation="sensorLandscape"`
> - गेम Portrait (सीधा) और Landscape (आड़ा) दोनों में रिस्पॉन्सिव चलता है, इसलिए आप अपनी पसंद से रख सकते हैं।

### चरण 4: Android Studio में प्रोजेक्ट खोलें
```bash
npx cap open android
```

---

## 3. ऐप आइकन और नाम जांचें (Android Studio में)

1. `android/app/src/main/res` पर राइट-क्लिक करें → **New → Image Asset**।
2. **Foreground Layer** में `src/assets/images/rasta_rush_icon_1798518386507.jpg` चुनें।
3. **Resize** स्लाइडर को थोड़ा ज़ूम करके सेट करें ताकि आइकन का आसमानी बैकग्राउंड किनारे तक पूरा भर जाए (सफ़ेद कोने न दिखें)।
4. **Next → Finish** दबाएं।
5. `android/app/src/main/res/values/strings.xml` में चेक करें कि `app_name` का मान `रास्ता रश` (या `Rasta Rush`) हो।

---

## 4. Signed Android App Bundle (`.aab`) कैसे बनाएं

Google Play Store पर अपलोड करने के लिए **`.aab` (Android App Bundle)** फ़ाइल चाहिए होती है।

### तरीका A: Android Studio से (सबसे आसान)
1. ऊपर मेनू में जाएं: **Build → Generate Signed Bundle / APK...**
2. **Android App Bundle** चुनें और **Next** दबाएं।
3. अगर पहली बार बना रहे हैं, तो **Create new...** पर क्लिक करके नया **Keystore (`.jks`)** बनाएं:
   - Keystore पाथ और मज़बूत पासवर्ड सुरक्षित जगह सेव रखें (भविष्य के अपडेट के लिए वही keystore ज़रूरी होता है!)
   - Alias और Alias Password भी सेव रखें।
4. Build Variant में **release** चुनें और **Create** दबाएं।
5. कुछ सेकंड में आपकी `.aab` फ़ाइल यहाँ बन जाएगी:
   ```
   android/app/release/app-release.aab
   ```

### तरीका B: कमांड लाइन से (Gradle)
`android/` फ़ोल्डर में `keystore.properties` सेट करके चलाएं:
```bash
cd android
./gradlew bundleRelease
```
आउटपुट: `android/app/build/outputs/bundle/release/app-release.aab`

---

## 5. Google Play Console पर पब्लिश करने की चेकलिस्ट

1. **Google Play Console** अकाउंट में लॉगिन करें और **Create app** चुनें।
2. ऐप का नाम: `रास्ता रश` (या `Rasta Rush`), भाषा: `Hindi` / `English`, टाइप: `Game`, Free/Paid चुनें।
3. **App Content** पूरा करें:
   - **Privacy Policy**: एक सरल URL दें (यह गेम कोई पर्सनल डेटा इकट्ठा नहीं करता — सिर्फ लोकल डिवाइस पर हाई-स्कोर सेव करता है)।
   - **Data Safety**: "No data collected" और "No data shared"।
   - **Content Rating**: प्रश्नावली भरें (साफ़-सुथरा कैज़ुअल गेम — सभी उम्र के लिए उपयुक्त)।
   - **Target Audience**: अपनी पसंद के अनुसार उम्र वर्ग चुनें।
4. **Store Listing** में अपलोड करें:
   - 512×512 PNG ऐप आइकन
   - 1024×500 Feature Graphic
   - कम से कम 2 मोबाइल स्क्रीनशॉट (गेम खेलते समय लिए हुए)
5. **Production → Create new release** में अपनी `app-release.aab` फ़ाइल अपलोड करें।
6. **Release Name** (जैसे `1.0 (1)`) डालकर **Save → Next → Start rollout to Production** करें।

हर नए अपडेट के समय `android/app/build.gradle` में `versionCode` (+1 बढ़ाएं, जैसे `2`) और `versionName` (जैसे `"1.1"`) अपडेट करें, फिर दोबारा `npm run build && npx cap sync android` करके नया `.aab` बनाएं।
