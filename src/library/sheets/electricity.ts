import { group, sheet } from "./types";

const r = String.raw;

/** Electricity and magnetism. The first four are the Bagrut, the last two are circuits for engineers and Maxwell's equations. */
export default [
  sheet("em-static", "אלקטרוסטטיקה וקבלים", ["elec"], "קולון, שדה, פוטנציאל, גאוס, קיבול, אנרגיה", [
    group("מטענים ושדה", [
      ["חוק קולון", r`F=\frac{k|q_1q_2|}{r^2}`],
      ["השדה", r`\vec E=\frac{\vec F}{q}`],
      ["מטען נקודתי", r`E=\frac{k|q|}{r^2}`],
      ["חוק גאוס", r`\oint\vec E\cdot d\vec A=\frac{q_{in}}{\varepsilon_0}`],
      ["לוח אינסופי", r`E=\frac{\sigma}{2\varepsilon_0}`],
      ["תיל אינסופי", r`E=\frac{\lambda}{2\pi\varepsilon_0r}`],
    ]),
    group("פוטנציאל", [
      ["מטען נקודתי", r`V=\frac{kq}{r}`],
      ["אנרגיה", r`U=qV`],
      ["שני מטענים", r`U=\frac{kq_1q_2}{r}`],
      ["עבודה", r`W_{A\to B}=q(V_A-V_B)`],
      ["שדה אחיד", r`E=\frac Vd`],
    ]),
    group("קבלים", [
      ["קיבול", r`C=\frac QV`],
      ["קבל לוחות", r`C=\frac{\varepsilon_r\varepsilon_0A}{d}`],
      ["אנרגיה", r`U=\tfrac12CV^2=\frac{Q^2}{2C}`],
      ["בטור", r`\frac1C=\frac1{C_1}+\frac1{C_2}`],
      ["במקביל", r`C=C_1+C_2`],
    ]),
  ]),
  sheet("em-dc", "זרם ישר", ["elec"], "אוהם, הספק, כא״מ, קירכהוף, טעינה, פריקה", [
    group("זרם והתנגדות", [
      ["זרם", r`I=\frac{\Delta q}{\Delta t}`],
      ["חוק אוהם", r`V=IR`],
      ["תיל", r`R=\frac{\rho L}{A}`],
      ["הספק", r`P=VI=I^2R=\frac{V^2}{R}`],
      ["בטור", r`R=R_1+R_2`],
      ["במקביל", r`\frac1R=\frac1{R_1}+\frac1{R_2}`],
    ]),
    group("מעגלים", [
      ["מתח הדקים", r`V=\varepsilon-Ir`],
      ["הזרם", r`I=\frac{\varepsilon}{R+r}`],
      ["צומת", r`\sum I_{in}=\sum I_{out}`],
      ["לולאה", r`\sum\varepsilon=\sum IR`],
      ["נצילות", r`\eta=\frac{V}{\varepsilon}`],
    ]),
    group("מעגל RC", [
      ["קבוע הזמן", r`\tau=RC`],
      ["טעינה", r`V_C=\varepsilon\left(1-e^{-t/RC}\right)`],
      ["פריקה", r`V_C=V_0e^{-t/RC}`],
      ["הזרם", r`I=I_0e^{-t/RC}`],
    ]),
  ]),
  sheet("em-magnetic", "מגנטיות והשראה", ["elec"], "לורנץ, תיל, סילונית, פאראדיי, לנץ, שנאי, חילופין", [
    group("השדה והכוח", [
      ["תיל ארוך", r`B=\frac{\mu_0I}{2\pi r}`],
      ["כריכה", r`B=\frac{\mu_0NI}{2R}`],
      ["סילונית", r`B=\frac{\mu_0NI}{L}`],
      ["חוק אמפר", r`\oint\vec B\cdot d\vec\ell=\mu_0I_{in}`],
      ["כוח על תיל", r`F=BIL\sin\alpha`],
      ["כוח על מטען", r`F=|q|vB\sin\alpha`],
      ["שני תילים", r`\frac FL=\frac{\mu_0I_1I_2}{2\pi d}`],
    ]),
    group("חלקיקים", [
      ["רדיוס", r`R=\frac{mv}{|q|B}`],
      ["זמן מחזור", r`T=\frac{2\pi m}{|q|B}`],
      ["בורר מהירויות", r`v=\frac EB`],
      ["האצה במתח", r`\tfrac12mv^2=|q|V`],
    ]),
    group("השראה וחילופין", [
      ["שטף", r`\Phi=BA\cos\theta`],
      ["פאראדיי", r`\varepsilon=-N\frac{d\Phi}{dt}`],
      ["מוט נע", r`\varepsilon=BLv`],
      ["השראות", r`\varepsilon=-L\frac{dI}{dt}`],
      ["מחולל", r`\varepsilon=NBA\omega\sin\omega t`],
      ["אפקטיבי", r`V_{eff}=\frac{V_{\max}}{\sqrt2}`],
      ["שנאי", r`\frac{V_1}{V_2}=\frac{N_1}{N_2}=\frac{I_2}{I_1}`],
    ]),
  ]),
  sheet("em-constants", "קבועים ויחידות בחשמל", ["elec"], "מטען האלקטרון, מסות, אפסילון, מיו, קידומות", [
    group("קבועים", [
      ["קבוע קולון", r`k=9\cdot10^9\,\mathrm{N\cdot m^2/C^2}`],
      ["המקדם הדיאלקטרי", r`\varepsilon_0=8.85\cdot10^{-12}\,\mathrm{F/m}`],
      ["הפרמביליות", r`\mu_0=4\pi\cdot10^{-7}\,\mathrm{T\cdot m/A}`],
      ["המטען היסודי", r`e=1.6\cdot10^{-19}\,\mathrm C`],
      ["מסת האלקטרון", r`m_e=9.11\cdot10^{-31}\,\mathrm{kg}`],
      ["מסת הפרוטון", r`m_p=1.67\cdot10^{-27}\,\mathrm{kg}`],
      ["מהירות האור", r`c=3\cdot10^8\,\mathrm{m/s}`],
    ]),
    group("יחידות", [
      ["וולט", r`1\,\mathrm V=1\,\mathrm{J/C}`],
      ["אוהם", r`1\,\mathrm\Omega=1\,\mathrm{V/A}`],
      ["פאראד", r`1\,\mathrm F=1\,\mathrm{C/V}`],
      ["טסלה", r`1\,\mathrm T=1\,\mathrm{N/(A\cdot m)}`],
      ["אלקטרון-וולט", r`1\,\mathrm{eV}=1.6\cdot10^{-19}\,\mathrm J`],
      ["קידומות", r`\mathrm m=10^{-3},\ \mathrm\mu=10^{-6},\ \mathrm n=10^{-9}`],
    ]),
  ]),
  sheet("em-circuits", "מעגלי חשמל להנדסה", ["elec"], "תוונן, נורטון, פאזורים, עכבה, תהודה, הספק מרוכב, RL, RLC", [
    group("שקולים", [
      ["תוונן ונורטון", r`I_N=\frac{V_{th}}{R_{th}}`],
      ["הספק מרבי", r`P_{\max}=\frac{V_{th}^2}{4R_{th}}`],
      ["סדר ראשון", r`x=x_\infty+(x_0-x_\infty)e^{-t/\tau}`],
      ["קבועי זמן", r`\tau=R_{th}C\,,\quad\tau=\frac{L}{R_{th}}`],
    ]),
    group("פאזורים", [
      ["סליל", r`Z_L=j\omega L`],
      ["קבל", r`Z_C=\frac{1}{j\omega C}`],
      ["RLC בטור", r`Z=R+j\left(\omega L-\tfrac{1}{\omega C}\right)`],
      ["המופע", r`\tan\varphi=\frac{X_L-X_C}{R}`],
      ["תהודה", r`\omega_0=\frac{1}{\sqrt{LC}}`],
      ["גורם טיב", r`Q=\frac{\omega_0L}{R}`],
      ["רוחב סרט", r`\Delta\omega=\frac RL`],
    ]),
    group("הספק", [
      ["פעיל", r`P=VI\cos\varphi`],
      ["היגבי", r`Q=VI\sin\varphi`],
      ["מרוכב", r`\mathbf S=\mathbf V\mathbf I^{*}=P+jQ`],
      ["תיאום", r`Z_L=Z_{th}^{*}`],
    ]),
    group("RLC בלי מקור", [
      ["ריסון", r`\alpha=\frac{R}{2L}`],
      ["אופייני", r`s^2+2\alpha s+\omega_0^2=0`],
      ["תנודות", r`\omega_d=\sqrt{\omega_0^2-\alpha^2}`],
      ["קריטי", r`R=2\sqrt{\frac LC}`],
    ]),
  ]),
  sheet("em-maxwell", "משוואות מקסוול", ["elec"], "גאוס, פאראדיי, אמפר, צורה אינטגרלית ודיפרנציאלית", [
    group("אינטגרלית", [
      ["גאוס", r`\oint\vec E\cdot d\vec A=\frac{q_{in}}{\varepsilon_0}`],
      ["גאוס, מגנטי", r`\oint\vec B\cdot d\vec A=0`],
      ["פאראדיי", r`\oint\vec E\cdot d\vec\ell=-\frac{d\Phi_B}{dt}`],
      ["אמפר-מקסוול", r`\oint\vec B\cdot d\vec\ell=\mu_0I+\mu_0\varepsilon_0\frac{d\Phi_E}{dt}`],
    ]),
    group("דיפרנציאלית", [
      ["גאוס", r`\nabla\cdot\vec E=\frac{\rho}{\varepsilon_0}`],
      ["גאוס, מגנטי", r`\nabla\cdot\vec B=0`],
      ["פאראדיי", r`\nabla\times\vec E=-\frac{\partial\vec B}{\partial t}`],
      ["אמפר-מקסוול", r`\nabla\times\vec B=\mu_0\vec J+\mu_0\varepsilon_0\frac{\partial\vec E}{\partial t}`],
      ["אור", r`c=\frac{1}{\sqrt{\mu_0\varepsilon_0}}`],
    ]),
  ]),
];
