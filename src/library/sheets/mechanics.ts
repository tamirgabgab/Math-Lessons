import { group, sheet } from "./types";

const r = String.raw;

/** Mechanics. The first five are the Bagrut, the last one is the first course at the university. */
export default [
  sheet("me-kinematics", "קינמטיקה וזריקה", ["mech"], "תאוצה קבועה, נפילה חופשית, טווח, מהירות, העתק", [
    group("תאוצה קבועה", [
      ["מהירות", r`v=v_0+at`],
      ["מקום", r`x=x_0+v_0t+\tfrac12at^2`],
      ["בלי זמן", r`v^2=v_0^2+2a\,\Delta x`],
      ["מהירות ממוצעת", r`\Delta x=\frac{v_0+v}{2}\,t`],
    ]),
    group("הגדרות", [
      ["מהירות ותאוצה", r`v=\frac{dx}{dt}\qquad a=\frac{dv}{dt}`],
      ["מהירות יחסית", r`\vec v_{AB}=\vec v_A-\vec v_B`],
      ["המרה", r`1\,\mathrm{m/s}=3.6\,\mathrm{km/h}`],
    ]),
    group("זריקה בזווית", [
      ["אופקי", r`x=v_0\cos\alpha\cdot t`],
      ["אנכי", r`y=y_0+v_0\sin\alpha\cdot t-\tfrac12gt^2`],
      ["מהירות אנכית", r`v_y=v_0\sin\alpha-gt`],
      ["גובה מרבי", r`h_{\max}=y_0+\frac{(v_0\sin\alpha)^2}{2g}`],
      ["טווח, אותו גובה", r`R=\frac{v_0^2\sin2\alpha}{g}`],
    ]),
  ]),
  sheet("me-forces", "כוחות ותנועה מעגלית", ["mech"], "ניוטון, חיכוך, קפיץ, מישור משופע, צנטריפטלי, תדירות", [
    group("כוחות", [
      ["החוק השני", r`\sum\vec F=m\vec a`],
      ["כובד", r`W=mg`],
      ["חוק הוק", r`F=k\,\Delta\ell`],
      ["חיכוך קינטי", r`f_k=\mu_kN`],
      ["חיכוך סטטי", r`f_s\le\mu_sN`],
      ["על מישור", r`mg\sin\alpha\,,\quad mg\cos\alpha`],
    ]),
    group("תנועה מעגלית", [
      ["תדירות", r`\omega=2\pi f=\frac{2\pi}{T}`],
      ["מהירות", r`v=\omega r`],
      ["תאוצה רדיאלית", r`a_r=\frac{v^2}{r}=\omega^2r`],
      ["הכוח למרכז", r`\sum F_r=\frac{mv^2}{r}`],
      ["ראש לולאה", r`v_{\min}=\sqrt{gr}`],
    ]),
  ]),
  sheet("me-energy", "אנרגיה ותנע", ["mech"], "עבודה, הספק, נצילות, מתקף, התנגשות, שימור", [
    group("עבודה ואנרגיה", [
      ["עבודה", r`W=F\,\Delta x\cos\theta`],
      ["קינטית", r`E_k=\tfrac12mv^2`],
      ["כובדית", r`U_g=mgh`],
      ["אלסטית", r`U_{el}=\tfrac12k(\Delta\ell)^2`],
      ["עבודה-אנרגיה", r`W_{tot}=\Delta E_k`],
      ["לא משמרים", r`W_{nc}=\Delta E`],
      ["הספק", r`P=\frac{\Delta W}{\Delta t}=Fv\cos\theta`],
      ["נצילות", r`\eta=\frac{P_{out}}{P_{in}}`],
    ]),
    group("תנע", [
      ["תנע", r`\vec p=m\vec v`],
      ["מתקף", r`\vec J=\vec F\,\Delta t=\Delta\vec p`],
      ["שימור", r`m_1v_1+m_2v_2=m_1u_1+m_2u_2`],
      ["פלסטית", r`u=\frac{m_1v_1+m_2v_2}{m_1+m_2}`],
      ["אלסטית", r`v_1+u_1=v_2+u_2`],
    ]),
  ]),
  sheet("me-oscillation", "תנודות, כבידה וגזים", ["mech"], "קפיץ, מטוטלת, לוויין, קפלר, מילוט, גז אידאלי, טמפרטורה", [
    group("תנועה הרמונית", [
      ["המשוואה", r`a=-\omega^2x`],
      ["מקום", r`x=A\cos(\omega t+\varphi)`],
      ["ערכים מרביים", r`v_{\max}=\omega A\quad a_{\max}=\omega^2A`],
      ["קפיץ", r`T=2\pi\sqrt{\frac mk}`],
      ["מטוטלת", r`T=2\pi\sqrt{\frac Lg}`],
    ]),
    group("כבידה", [
      ["הכוח", r`F=\frac{GMm}{r^2}`],
      ["השדה", r`g=\frac{GM}{r^2}`],
      ["לוויין", r`v=\sqrt{\frac{GM}{r}}`],
      ["קפלר", r`\frac{T^2}{r^3}=\frac{4\pi^2}{GM}`],
      ["אנרגיה", r`U=-\frac{GMm}{r}`],
      ["לוויין", r`E=-\frac{GMm}{2r}`],
      ["מילוט", r`v=\sqrt{\frac{2GM}{R}}`],
    ]),
    group("גז אידאלי", [
      ["משוואת המצב", r`pV=nRT=Nk_BT`],
      ["אנרגיה למולקולה", r`\overline{E_k}=\tfrac32k_BT`],
      ["טמפרטורה", r`T=t+273`],
    ]),
  ]),
  sheet("me-constants", "קבועים ויחידות במכניקה", ["mech"], "יחידות, ניוטון, ג'אול, וואט, רדיוס כדור הארץ, מסה", [
    group("קבועים", [
      ["תאוצת הכובד", r`g=9.8\,\mathrm{m/s^2}`],
      ["קבוע הכבידה", r`G=6.67\cdot10^{-11}\,\mathrm{N\cdot m^2/kg^2}`],
      ["רדיוס כדור הארץ", r`R=6.37\cdot10^6\,\mathrm m`],
      ["מסת כדור הארץ", r`M=5.97\cdot10^{24}\,\mathrm{kg}`],
      ["קבוע הגזים", r`R=8.31\,\mathrm{J/(mol\cdot K)}`],
      ["קבוע בולצמן", r`k_B=1.38\cdot10^{-23}\,\mathrm{J/K}`],
      ["מספר אבוגדרו", r`N_A=6.02\cdot10^{23}\,\mathrm{mol^{-1}}`],
    ]),
    group("יחידות", [
      ["ניוטון", r`1\,\mathrm N=1\,\mathrm{kg\cdot m/s^2}`],
      ["ג׳אול", r`1\,\mathrm J=1\,\mathrm{N\cdot m}`],
      ["וואט", r`1\,\mathrm W=1\,\mathrm{J/s}`],
      ["קילוואט-שעה", r`1\,\mathrm{kWh}=3.6\cdot10^6\,\mathrm J`],
    ]),
  ]),
  sheet("me-rotation", "גוף קשיח ומערכות (פיזיקה 1)", ["mech"], "מומנט, התמד, שטיינר, גלגול, תנע זוויתי, מרכז מסה, קוריוליס", [
    group("סיבוב", [
      ["מומנט", r`\vec\tau=\vec r\times\vec F`],
      ["החוק השני", r`\sum\tau=I\alpha`],
      ["מומנט התמד", r`I=\int r^2\,dm`],
      ["שטיינר", r`I=I_{cm}+Md^2`],
      ["תנע זוויתי", r`\vec L=\vec r\times\vec p\,,\quad L=I\omega`],
      ["גלגול", r`v_{cm}=\omega R`],
      ["אנרגיה", r`E_k=\tfrac12Mv_{cm}^2+\tfrac12I_{cm}\omega^2`],
      ["מטוטלת פיזיקלית", r`T=2\pi\sqrt{\frac{I}{Mgd}}`],
    ]),
    group("מומנטי התמד", [
      ["טבעת", r`MR^2`], ["דיסקה", r`\tfrac12MR^2`], ["כדור", r`\tfrac25MR^2`],
      ["מוט, מרכז", r`\tfrac1{12}ML^2`], ["מוט, קצה", r`\tfrac13ML^2`],
    ]),
    group("מערכות", [
      ["מרכז מסה", r`\vec r_{cm}=\frac{\sum m_i\vec r_i}{\sum m_i}`],
      ["מסה מצומצמת", r`\mu=\frac{m_1m_2}{m_1+m_2}`],
      ["רקטה", r`v-v_0=u\ln\frac{m_0}{m}`],
      ["גרר ליניארי", r`v=\frac{mg}{b}\left(1-e^{-bt/m}\right)`],
      ["כוח קוריוליס", r`\vec F=-2m\,\vec\omega\times\vec v`],
    ]),
  ]),
];
