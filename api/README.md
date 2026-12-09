# שרת הפרסומות המשותפות

פונקציות Vercel שמחזיקות את רשימת הפרסומות המשותפת ב-MongoDB Atlas.

| נתיב | מה עושה |
|---|---|
| `GET /api/ads` | פרסומות שסומנו בשני מכשירים שונים לפחות (`MIN_DEVICES`) ולא הוצבע נגדן |
| `POST /api/ads` | `{device, fp, st, name}`: שומר פרסומת, או מוסיף את המכשיר לפרסומת זהה שכבר קיימת |
| `POST /api/vote` | `{device, id}`: המכשיר אומר שזו בעצם מוזיקה |

הגבלות: 40 סימונים ביום לכל מכשיר ו-150 לכל כתובת IP.

## משתני סביבה ב-Vercel

| משתנה | חובה | ערך |
|---|---|---|
| `MONGODB_URI` | כן | מחרוזת החיבור מ-Atlas |
| `MONGODB_DB` | לא | שם מסד הנתונים, ברירת מחדל `rakmuzika` |
| `MIN_DEVICES` | לא | כמה מכשירים צריכים לסמן פרסומת לפני שהיא משותפת, ברירת מחדל 2 |
| `ALLOWED_ORIGIN` | לא | למשל `https://shirancohen86.github.io`, ברירת מחדל `*` |

## הקמה

1. **MongoDB Atlas:** יוצרים Cluster בתוכנית M0 החינמית, באזור Frankfurt.
2. **משתמש:** ב-Database Access מוסיפים משתמש עם סיסמה.
3. **גישה:** ב-Network Access מוסיפים `0.0.0.0/0`. ל-Vercel אין כתובות IP קבועות.
4. **מחרוזת חיבור:** Connect ← Drivers ← מעתיקים את המחרוזת `mongodb+srv://…` ומחליפים בה את `<db_password>` בסיסמה.
5. **Vercel:** Add New ← Project ← מייבאים את ה-repo ‏`radio` ← מוסיפים את `MONGODB_URI` תחת Environment Variables ← Deploy.
6. **חיבור האפליקציה:** כותבים את הכתובת שמתקבלת, למשל `https://radio-xxxx.vercel.app/api`, ב-`SHARE_API` בקובץ `src/app.html`, ומריצים `python3 build.py`.
