<div dir="rtl">

# فيديو The Career Doctor (نسخة تجريبية، 15 ثانية)

فيديو 3D بمقاس 1080×1920 و30 فريم في الثانية، كله معمول بالكود: Three.js للمشاهد، HarfBuzz للحروف العربي، وPython للموسيقى والمؤثرات.

## تعدّل إيه وفين

| عايز تغيّر | الملف |
|---|---|
| الجمل | `LINES` في أول `build_text.py` |
| الألوان | `NAVY` و`ORANGE` و`moods` في `scene.js` |
| مكان الكلام وحجمه | سطور `line(...)` في `scene.js` |
| الموسيقى والمؤثرات | `audio.py` |

كل مشهد مدته 2.5 ثانية، يعني مازورة واحدة على سرعة 96 BPM.

## التشغيل

محتاج Node وPython 3 وffmpeg.

</div>

```bash
npm install && npx playwright install chromium
pip install -r requirements.txt
bash build.sh
```

<div dir="rtl">

لو عدّلت حاجة، امسح فولدر `frames` قبل ما تشغّل `build.sh`، لأنه بيكمّل على الفريمات الموجودة.

لصورة سريعة من غير رندر كامل، بعد ما `text.json` يتعمل:

</div>

```bash
node render.js stills stills 1080 8 50,195,435
```

<div dir="rtl">

الخط Baloo Bhaijaan 2 برخصة OFL (في `fonts/OFL.txt`).

</div>
