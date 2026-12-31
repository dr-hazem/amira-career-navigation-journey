<div dir="rtl">

# فيديوهات 3D بالكود

| النسخة | الملف | المدة | القصة |
|---|---|---|---|
| ملونة | `career-doctor-promo.mp4` | 15 ثانية | The Career Doctor، ابدأ رحلتك |
| أشعة X-Ray | `xray-promo.mp4` | 21.3 ثانية | تايه في شغلك؟ ثم اللي تحت السطح، ثم نكشف اللي جواك، ثم البوصلة، ثم تابع X-Ray |
| مبهج (دهبي وكحلي ولبني) | `xray-bright-promo.mp4` | 28.8 ثانية | تايه في شغلك؟ ثم 3 طبقات (الوسائل، طرق الشغل، تحقيق ذاتك)، ثم بكشف لك اللي جواك، ثم عشان تقرر بنفسك، ثم وبساعدك في خطوتك الجاية، ثم توصل لهدفك، ثم تابع X-Ray. الأشعة جوه اللوح بس |
| قصير (غموض ثم بهجة) | `xray-short-promo.mp4` | 22.5 ثانية | تايه في شغلك؟ وكل الطرق شبه بعض بالليل، ثم الفجر يطلع ورا بكشف لك اللي جواك (آخر كلمة: وأكتر)، ثم الشروق الكامل مع عشان تقرر بنفسك، ثم وبساعدك في خطواتك الجاية، ثم توصل لهدفك، ثم تابع X-Ray |
| Carousel لينكدإن | `xray-linkedin-carousel.pdf` | 8 صفحات | قصة النسخة المبهجة بعناوين كبيرة، وآخر صفحة: تقييم أولويات 2027، ابعت لي كلمة "بوصلة". |
| ملف الـ5 أسئلة | `xray-5-questions.pdf` | صفحة A4 | ملف إضافي: 5 أسئلة ثم أولوياته في 2027. كلمة "بوصلة" بقى ردها تقييم الأولويات. الكلام في `carousel/sheet.json`. |

المقاس 1080×1920 و30 فريم في الثانية. المشاهد بـThree.js، والحروف العربي بـHarfBuzz، والموسيقى والمؤثرات بـPython.

في نسخة الأشعة كل مجسم بيتصوّر حسب سُمكه وكثافته، فاللي جواه بيبان زي فيلم الأشعة الحقيقي.

## تعدّل إيه وفين

| عايز تغيّر | الملف |
|---|---|
| الجمل | `LINES` في أول `build_text.py` |
| ترتيب المشاهد | `KEY` في أول `scene.js` |
| ألوان النسخة الملونة | `NAVY` و`ORANGE` و`moods` في `scene.js` |
| ألوان الأشعة | دالة `film` في `scene.js` |
| مكان الكلام وحجمه | سطور `line(...)` في `scene.js` |
| الموسيقى والمؤثرات | `score_colour` و`score_xray` و`score_bright` و`score_short` في `audio.py` |

المشهد الأساسي 2.5 ثانية، يعني مازورة واحدة على سرعة 96 BPM. في نسخة الأشعة مشهد الإنسان 5 ثواني والأخير 3.75 (`LEN` في `scene.js`).

## التشغيل

محتاج Node وPython 3 وffmpeg.

</div>

```bash
npm install && npx playwright install chromium
pip install -r requirements.txt
bash build.sh        # الملونة
bash build.sh xray   # الأشعة
bash build.sh bright # المبهج
bash build.sh short  # القصير
bash carousel/build.sh # ملف لينكدإن
```

<div dir="rtl">

لو عدّلت حاجة، امسح فولدر `frames-colour` أو `frames-xray` أو `frames-bright` أو `frames-short` قبل ما تشغّل `build.sh`، لأنه بيكمّل على الفريمات الموجودة.

لصورة سريعة من غير رندر كامل، بعد ما `text.json` يتعمل:

</div>

```bash
LOOK=xray node render.js stills stills 1080 8 50,130,214,500
```

<div dir="rtl">

الخط Baloo Bhaijaan 2 برخصة OFL (في `fonts/OFL.txt`).

</div>
